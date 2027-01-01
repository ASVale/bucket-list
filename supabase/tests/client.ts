/**
 * Stands in for `createClient()` of supabase-js, so that the app's own code can be run
 * against the real migrations as a given person. It answers as PostgREST does: rows as
 * JSON, a single value for a function that returns one, errors with Postgres's own code
 * and message. Only what the app uses is here; anything else is not a function.
 *
 * It says nothing about the network, the hosted project's settings, or signing in.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { TestDatabase } from './harness';

interface Answer {
  data: any;
  error: { message: string; code: string; details: string | null } | null;
  status: number;
}

export interface StandIn {
  client: SupabaseClient;
  /** While true nothing gets through. */
  cut: boolean;
  /** While true nothing is answered at all. */
  silent: boolean;
  /** Everything that was asked, by the name of the function or table. */
  asked: string[];
}

const name = (word: string): string => {
  if (!/^[a-z_]+$/.test(word)) throw new Error(`Not a name: ${word}`);
  return `"${word}"`;
};
const columns = (list: string): string => list.split(',').map((one) => (one.trim() === '*' ? '*' : name(one.trim()))).join(', ');

/** @param userId null for a visitor who is not signed in */
export function standIn(db: TestDatabase, userId: string | null): StandIn {
  const who = userId === null ? db.anon : db.user(userId);
  const functions = new Map<string, { set: boolean; void: boolean; args: Record<string, string> }>();
  const types = new Map<string, Record<string, string>>();
  const state: StandIn = { client: null as unknown as SupabaseClient, cut: false, silent: false, asked: [] };

  async function signature(fn: string) {
    let known = functions.get(fn);
    if (!known) {
      const row = (await db.admin.rows(
        `select p.proretset as "set", p.prorettype = 'void'::regtype as "void",
           (select coalesce(json_object_agg(n, format_type(p.proargtypes[i - 1], null)), '{}')
            from unnest(p.proargnames) with ordinality as x (n, i) where i <= p.pronargs) as args
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [fn]))[0];
      if (!row) throw Object.assign(new Error(`Could not find the function public.${fn}`), { code: 'PGRST202' });
      known = row as typeof known & object;
      functions.set(fn, known);
    }
    return known;
  }
  async function columnTypes(table: string) {
    let known = types.get(table);
    if (!known) {
      const rows = await db.admin.rows(
        `select attname, format_type(atttypid, null) as type from pg_attribute where attrelid = $1::regclass and attnum > 0`, [`public.${table}`]);
      known = Object.fromEntries(rows.map((row) => [row.attname, row.type]));
      types.set(table, known);
    }
    return known;
  }

  /** As PostgREST: the answer is put into JSON by the database, so that times are text and nothing is lost. */
  async function answer(what: string, make: () => Promise<{ sql: string; params: unknown[]; read: 'rows' | 'value' | 'nothing' }>): Promise<Answer> {
    state.asked.push(what);
    if (state.silent) await new Promise(() => {});
    if (state.cut) return { data: null, error: { message: 'TypeError: fetch failed', code: '', details: null }, status: 0 };
    try {
      const { sql, params, read } = await make();
      const [row] = await who.rows(sql, params);
      return { data: read === 'nothing' ? null : JSON.parse(row!.answer ?? 'null'), error: null, status: 200 };
    } catch (error) {
      const { message, code = '', detail = null } = error as { message: string; code?: string; detail?: string };
      return { data: null, error: { message, code, details: detail }, status: code === '42501' ? (userId ? 403 : 401) : 400 };
    }
  }

  const question = (ask: () => Promise<Answer>) => {
    const one = {
      abortSignal: () => one,
      retry: () => one,
      then: (done: (value: Answer) => unknown, failed?: (reason: unknown) => unknown) => ask().then(done, failed),
    };
    return one;
  };

  const rpc = (fn: string, args: Record<string, unknown> = {}) =>
    question(() => answer(fn, async () => {
      const { set, void: nothing, args: known } = await signature(fn);
      const given = Object.keys(args).filter((key) => args[key] !== undefined);
      for (const key of given) if (!known[key]) throw Object.assign(new Error(`${fn} has no argument ${key}`), { code: 'PGRST202' });
      const call = `public.${name(fn)}(${given.map((key, i) => `${name(key)} => $${i + 1}::${known[key]}`).join(', ')})`;
      const params = given.map((key) => (known[key] === 'jsonb' && args[key] !== null ? JSON.stringify(args[key]) : args[key]));
      if (nothing) return { sql: `select null as answer from ${call}`, params, read: 'nothing' };
      if (set) return { sql: `select coalesce(json_agg(x), '[]')::text as answer from ${call} x`, params, read: 'rows' };
      return { sql: `select to_json(x.x)::text as answer from ${call} as x (x)`, params, read: 'value' };
    }));

  const from = (table: string) => {
    const wheres: ((param: (value: unknown, type: string) => string, types: Record<string, string>) => string)[] = [];
    let does: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
    let values: Record<string, unknown>[] = [];
    let returns: string | null = null;
    let conflict: { on?: string; ignore?: boolean } = {};
    let orders: string[] = [];
    let most: number | null = null;
    let skip = 0;

    const run = () => answer(table, async () => {
      const kinds = await columnTypes(table);
      const params: unknown[] = [];
      const param = (value: unknown, type: string) => {
        params.push(type === 'jsonb' && value !== null ? JSON.stringify(value) : value);
        return `$${params.length}::${type}`;
      };
      const at = `public.${name(table)}`;
      const put = (key: string, value: unknown) => param(value, kinds[key] ?? 'text');
      const keys = [...new Set(values.flatMap(Object.keys))];
      let sql: string;
      if (does === 'insert' || does === 'upsert') {
        sql = `insert into ${at} (${keys.map(name).join(', ')}) values ${values.map((row) => `(${keys.map((key) => put(key, row[key] ?? null)).join(', ')})`).join(', ')}`;
        if (does === 'upsert') {
          sql += ` on conflict (${columns(conflict.on ?? 'id')}) do ${conflict.ignore ? 'nothing' : `update set ${keys.map((key) => `${name(key)} = excluded.${name(key)}`).join(', ')}`}`;
        }
      } else if (does === 'update') sql = `update ${at} set ${keys.map((key) => `${name(key)} = ${put(key, values[0]![key])}`).join(', ')}`;
      else if (does === 'delete') sql = `delete from ${at}`;
      else sql = `select ${columns(returns ?? '*')} from ${at}`;
      if (wheres.length > 0) sql += ` where ${wheres.map((where) => where(param, kinds)).join(' and ')}`;
      if (does === 'select') {
        if (orders.length > 0) sql += ` order by ${orders.join(', ')}`;
        sql += ` limit ${Math.min(most ?? 1000, 1000)} offset ${skip}`;
        return { sql: `select coalesce(json_agg(x), '[]')::text as answer from (${sql}) x`, params, read: 'rows' };
      }
      if (returns === null) return { sql, params, read: 'nothing' };
      return { sql: `with x as (${sql} returning ${columns(returns)}) select coalesce(json_agg(x), '[]')::text as answer from x`, params, read: 'rows' };
    });

    const compare = (key: string, sign: string, value: unknown) => {
      wheres.push((param, kinds) => `${name(key)} ${sign} ${param(value, kinds[key]!)}`);
      return builder;
    };
    const change = (what: typeof does) => (rows: Record<string, unknown> | Record<string, unknown>[], options: { onConflict?: string; ignoreDuplicates?: boolean } = {}) => {
      does = what;
      values = [rows].flat();
      conflict = { on: options.onConflict, ignore: options.ignoreDuplicates };
      return builder;
    };
    const builder: any = {
      ...question(run),
      select: (list = '*') => { returns = list; return builder; },
      insert: change('insert'),
      upsert: change('upsert'),
      update: change('update'),
      delete: () => { does = 'delete'; return builder; },
      eq: (key: string, value: unknown) => compare(key, '=', value),
      neq: (key: string, value: unknown) => compare(key, '<>', value),
      gt: (key: string, value: unknown) => compare(key, '>', value),
      gte: (key: string, value: unknown) => compare(key, '>=', value),
      lt: (key: string, value: unknown) => compare(key, '<', value),
      in: (key: string, list: unknown[]) => { wheres.push((param, kinds) => `${name(key)} = any (${param(list, `${kinds[key]}[]`)})`); return builder; },
      is: (key: string, value: null) => { wheres.push(() => `${name(key)} is ${value}`); return builder; },
      not: (key: string, sign: 'is', value: null) => { wheres.push(() => `${name(key)} ${sign} not ${value}`); return builder; },
      order: (key: string, { ascending = true } = {}) => { orders.push(`${name(key)} ${ascending ? 'asc' : 'desc'}`); return builder; },
      limit: (count: number) => { most = count; return builder; },
      range: (first: number, last: number) => { skip = first; most = last - first + 1; return builder; },
    };
    builder.abortSignal = () => builder;
    builder.retry = () => builder;
    return builder;
  };

  state.client = { rpc, from } as unknown as SupabaseClient;
  return state;
}
