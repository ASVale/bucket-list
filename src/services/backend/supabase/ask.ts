/**
 * Asking the database: one place for the time limit, and for turning what it refuses
 * into the interface's own errors. Nothing here is logged: an error can quote somebody.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { invalid, notAllowed, notFound, Refusal } from '../local/refusal';
import type { Field, NotAllowedReason, Result } from '../types';

/** Longer than this and it is treated as no connection. */
export const TIME_LIMIT_MS = 15_000;

export const offline = () => new Refusal({ kind: 'offline' });

interface Trouble {
  message?: string;
  code?: string;
  details?: string | null;
}
type Answer = { data: unknown; error: Trouble | null; status: number };
/** What every question to PostgREST has in common. */
interface Question extends PromiseLike<Answer> {
  abortSignal(signal: AbortSignal): Question;
  retry(enabled: boolean): Question;
}

/** The database's own words for "you may not", from `raise exception` in the migrations. */
const NOT_ALLOWED: Record<string, NotAllowedReason> = {
  not_signed_in: 'finish-sign-up',
  invitation_needed: 'needs-invitation',
  invitation_not_valid: 'needs-invitation',
  own_invitation: 'own-invitation',
  too_many_invitations: 'too-many-invitations',
  already_signed_up: 'already-signed-up',
  already_friends: 'already-friends',
  already_sent: 'already-sent',
  asked_recently: 'asked-recently',
  cannot_befriend_yourself: 'yourself',
  cannot_block_yourself: 'yourself',
  use_leave_group: 'yourself',
  you_blocked_them: 'you-blocked-them',
  request_not_found: 'no-request',
  not_friends: 'friends-only',
  already_a_member: 'already-a-member',
  already_invited: 'already-invited',
  group_full: 'group-full',
  nothing_in_common: 'nothing-in-common',
  too_many_lists: 'too-many-lists',
};
const INVALID: Record<string, () => Refusal> = {
  unsafe_text: () => invalid('items', 'bad-characters'),
  list_is_empty: () => invalid('items', 'empty'),
  list_too_big: () => invalid('items', 'too-long'),
  too_many_items: () => invalid('items', 'too-long'),
  too_many_removed: () => invalid('items', 'too-long'),
  too_many_interests: () => invalid('interests', 'too-long'),
  name_looks_official: () => invalid('displayName', 'looks-official'),
  username_unavailable: () => invalid('username', 'taken'),
};
/** Hidden by row-level security, not there, or not an id at all: all the same to whoever asked. */
const NOT_THERE = new Set(['42501', '23503', '22P02', 'PGRST116']);

/** @param field what to blame when a check on a table says no */
export function refusalFor({ message = '', code = '', details }: Trouble, status: number, field?: Field): Refusal {
  if (message === 'too_many_requests') {
    const seconds = Number(details);
    return new Refusal({ kind: 'rate-limited', retryAfterMs: (seconds > 0 ? seconds : 60) * 1000 });
  }
  if (Object.hasOwn(NOT_ALLOWED, message)) return notAllowed(NOT_ALLOWED[message]!);
  if (Object.hasOwn(INVALID, message)) return INVALID[message]!();
  if (message.endsWith('_not_found') || message === 'list_was_removed') return notFound();
  if (status === 401) return new Refusal({ kind: 'not-signed-in' });
  if (status === 429) return new Refusal({ kind: 'rate-limited', retryAfterMs: 60_000 });
  if (NOT_THERE.has(code)) return notFound();
  if (code === '23514' && field) return invalid(field, 'malformed');
  // No answer at all: the request never got there.
  if (!status) return offline();
  return new Refusal({ kind: 'failed' });
}

/** Something was there already. */
export class AlreadyThere extends Refusal {
  constructor() {
    super({ kind: 'failed' });
  }
}

export class Ask {
  constructor(private readonly client: SupabaseClient, private readonly limitMs = TIME_LIMIT_MS) {}

  /** Call one of the database's functions. */
  call<T>(name: string, args: Record<string, unknown> = {}, field?: Field): Promise<T> {
    return this.wait<T>(this.client.rpc(name, args) as unknown as Question, field);
  }

  /** Read or change a table directly: `ask.rows((from) => from('groups').update(…).select('id'))`. */
  rows<T>(build: (from: SupabaseClient['from']) => unknown, field?: Field): Promise<T[]> {
    return this.wait<T[]>(build(this.client.from.bind(this.client) as SupabaseClient['from']) as Question, field);
  }

  private async wait<T>(question: Question, field?: Field): Promise<T> {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLong = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        stop.abort();
        reject(offline());
      }, this.limitMs);
    });
    // Not only the request: a session being renewed has no time limit of its own.
    const answer = Promise.resolve(question.abortSignal(stop.signal).retry(false)).catch(() => { throw offline(); });
    try {
      const { data, error, status } = await Promise.race([answer, tooLong]);
      if (error?.code === '23505') throw new AlreadyThere();
      if (error) throw refusalFor(error, status, field);
      return data as T;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** One operation of the interface: it never throws. */
export async function run<T>(operation: () => Promise<T> | T): Promise<Result<T>> {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    // Deliberately not logged: an unexpected error could quote personal data.
    return { ok: false, error: error instanceof Refusal ? error.error : { kind: 'failed' } };
  }
}

/** Wait for this, but not for ever: null when it takes longer. */
export async function within<T>(ms: number, wanted: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  try {
    return await Promise.race([wanted, late]);
  } finally {
    clearTimeout(timer);
  }
}
