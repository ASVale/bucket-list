/**
 * Runs the real migrations in PGlite (Postgres compiled to WebAssembly) and
 * lets tests act as different signed-in people.
 *
 * What stands in for Supabase: the `auth` schema, `auth.uid()`, and the roles.
 * The migrations run as an ordinary role, not a superuser, because that is what
 * a hosted project gives you; and Supabase's older, generous default grants are
 * in place first, so the migrations have to take them away.
 */
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS = join(__dirname, '..', 'migrations');

const SUPABASE_STAND_IN = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  create role supabase_auth_admin nologin noinherit;
  create role migrator nologin;

  create schema auth authorization supabase_auth_admin;
  set role supabase_auth_admin;
  create table auth.users (
    id uuid primary key,
    email text unique,
    email_confirmed_at timestamptz,
    last_sign_in_at timestamptz,
    raw_user_meta_data jsonb,
    created_at timestamptz not null default now()
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade
  );
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role, migrator;
  grant select, delete, references on auth.users to migrator;
  reset role;

  grant usage, create on schema public to migrator;
  grant create on database postgres to migrator;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges for role migrator in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges for role migrator in schema public
    grant all on functions to anon, authenticated, service_role;
  alter default privileges for role migrator in schema public
    grant all on sequences to anon, authenticated, service_role;
`;

export type Row = Record<string, any>;

export interface Actor {
  id: string;
  /** Run one statement as this person, in its own transaction like the API. */
  run(sql: string, params?: unknown[]): Promise<{ rows: Row[]; count: number }>;
  rows(sql: string, params?: unknown[]): Promise<Row[]>;
  /** The single value of a one-row, one-column answer. */
  value(sql: string, params?: unknown[]): Promise<any>;
}

export interface TestDatabase {
  pg: PGlite;
  /** Superuser: for arranging and checking, never for proving access. */
  admin: Actor;
  anon: Actor;
  service: Actor;
  user(id: string): Actor;
  reset(): Promise<void>;
  close(): Promise<void>;
}

/** A project as Supabase hands it over, with nothing of ours in it. */
export async function startEmpty(): Promise<PGlite> {
  const pg = await PGlite.create();
  await pg.exec(SUPABASE_STAND_IN);
  return pg;
}

export async function startDatabase(): Promise<TestDatabase> {
  const pg = await startEmpty();
  await pg.exec('set role migrator');
  for (const file of readdirSync(MIGRATIONS).sort()) {
    try {
      await pg.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`);
    }
  }
  await pg.exec('reset role');

  const actor = (role: string | null, id: string): Actor => {
    const run = (sql: string, params: unknown[] = []) =>
      pg.transaction(async (tx) => {
        if (role) {
          const claims = role === 'authenticated' ? { sub: id, role } : { role };
          await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
            JSON.stringify(claims),
          ]);
          await tx.exec(`set local role ${role}`);
        }
        const result = await tx.query<Row>(sql, params);
        return { rows: result.rows, count: result.affectedRows ?? 0 };
      });
    return {
      id,
      run,
      rows: async (sql, params) => (await run(sql, params)).rows,
      value: async (sql, params) => Object.values((await run(sql, params)).rows[0] ?? {})[0],
    };
  };

  return {
    pg,
    admin: actor(null, ''),
    anon: actor('anon', ''),
    service: actor('service_role', ''),
    user: (id) => actor('authenticated', id),
    reset: async () => {
      await pg.exec('truncate auth.users, public.collections, public.interests, public.reports cascade');
    },
    close: () => pg.close(),
  };
}

/** Ids that read well in a failure message. */
export const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const NOBODY = uuid(999999);

const ITEMS = JSON.stringify([
  { id: 'one', title: 'Item one', group: 'First', tags: ['x'], facts: { year: 1999 } },
  { id: 'two', title: 'Item two', lat: 51.5, lng: -0.1 },
  { id: 'three', title: 'Item three' },
]);

export interface World {
  /** Owns the lists below. Shares activity with friends. */
  olive: Actor;
  /** Olive's friend. */
  fern: Actor;
  /** Signed in, no connection to Olive. */
  sid: Actor;
  /** Blocked by Olive (they were friends before). */
  blake: Actor;
  /** In Olive's group, but not her friend. */
  gemma: Actor;
  /** Has signed in but not finished signing up. */
  newt: Actor;
  /** What Newt was sent: good for one account. */
  invitation: string;
  /** Olive's lists (tracker ids), one of each visibility. */
  lists: { private: string; friends: string; public: string; group: string };
  group: string;
  /** Community lists: Olive's, and an official one. */
  community: string;
  official: string;
}

/** An invitation from nobody, as the owner makes one in the dashboard. Good until the next one is made. */
export const foundersCode = (db: TestDatabase): Promise<string> =>
  db.admin.value('select private.make_founder_invitation()');

export async function addPerson(db: TestDatabase, n: number, username: string): Promise<Actor> {
  const person = db.user(uuid(n));
  await db.admin.run(
    'insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())',
    [person.id, `${username}@example.test`],
  );
  const answer = await person.value(`select complete_sign_up($1, $2, 'fox', true, 'terms-1', 'privacy-1', $3)`, [
    username,
    `${username[0]!.toUpperCase()}${username.slice(1)}`,
    await foundersCode(db),
  ]);
  if (answer !== 'ok') throw new Error(`${username}: ${answer}`);
  return person;
}

export async function befriend(a: Actor, b: Actor): Promise<void> {
  await a.run('select send_friend_request($1)', [b.id]);
  await b.run('select accept_friend_request($1)', [a.id]);
}

export async function createList(who: Actor, title: string, group?: string): Promise<string> {
  return who.value(
    `select create_list(p_title => $1, p_kind => 'set', p_form_id => 'plain', p_items => $2, p_group => $3)`,
    [title, ITEMS, group ?? null],
  );
}

/** Everything is arranged through the functions and tables the app itself uses. */
export async function buildWorld(db: TestDatabase): Promise<World> {
  await db.reset();
  await db.admin.run(
    `insert into interests (id, label) values ('films', 'Films'), ('walking', 'Walking and hills')`,
  );
  const olive = await addPerson(db, 1, 'olive');
  const fern = await addPerson(db, 2, 'fern');
  const sid = await addPerson(db, 3, 'sid');
  const blake = await addPerson(db, 4, 'blake');
  const gemma = await addPerson(db, 5, 'gemma');
  const newt = db.user(uuid(6));
  await db.admin.run(
    `insert into auth.users (id, email, email_confirmed_at) values ($1, 'newt@example.test', now())`,
    [newt.id],
  );

  await olive.run(
    `select update_profile('{"bio":"OLIVE-BIO","profileVisibility":"friends","shareActivity":true,"interests":["films"]}')`,
  );
  await befriend(olive, fern);
  await befriend(olive, blake);
  await befriend(olive, gemma);

  const group: string = await olive.value(`select create_group('Sunday walkers')`);
  await olive.run('select invite_to_group($1, $2)', [group, gemma.id]);
  await gemma.run('select accept_group_invite($1)', [group]);
  await gemma.run('delete from friendships where requester_id = $1', [olive.id]);

  const lists = {
    private: await createList(olive, 'OLIVE-PRIVATE'),
    friends: await createList(olive, 'OLIVE-FRIENDS'),
    public: await createList(olive, 'OLIVE-PUBLIC'),
    group: await createList(olive, 'OLIVE-GROUP', group),
  };
  // A new list is for its owner's groups.
  await olive.run(`update trackers set visibility = 'private' where id = $1`, [lists.private]);
  await olive.run(`update trackers set visibility = 'friends' where id = $1`, [lists.friends]);
  await olive.run(`update trackers set visibility = 'public' where id = $1`, [lists.public]);
  for (const [name, id] of Object.entries(lists)) {
    await olive.run(
      `insert into entries (tracker_id, item_id, status, sentiment) values ($1, 'one', 'done', 'loved')`,
      [id],
    );
    await olive.run(
      `insert into entries (tracker_id, item_id, due_on, due_at) values ($1, 'two', '2027-03-01', '10:30')`,
      [id],
    );
    await olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'one', $2)`, [
      id,
      `OLIVE-NOTE-${name}`,
    ]);
  }
  await olive.run(`insert into reward_events (kind, ref, points) values ('badge', 'groundhopper', 10)`);

  const community: string = await olive.value(
    `select publish_list($1, p_description => 'Olive made this', p_interests => '{films}')`,
    [lists.public],
  );
  const official: string = await db.service.value(
    `insert into collections (scope, title, kind, form_id, is_official, source_name, source_url, licence, published_at)
     values ('community', 'Official peaks', 'set', 'plain', true, 'Wikidata', 'https://www.wikidata.org', 'CC0', now())
     returning id`,
  );
  await db.service.run(
    `insert into items (collection_id, id, title, is_custom) values ($1, 'ben', 'Ben Nevis', false)`,
    [official],
  );

  await olive.run('select block_user($1)', [blake.id]);
  const invitation = await foundersCode(db);
  return { olive, fern, sid, blake, gemma, newt, invitation, lists, group, community, official };
}

/** Refused: a permission error, a policy violation, or one of our own codes. */
export async function refused(attempt: Promise<unknown>, pattern: RegExp | string = REFUSAL): Promise<void> {
  await expect(attempt).rejects.toThrow(pattern);
}

export const REFUSAL = /permission denied|violates row-level security/;
