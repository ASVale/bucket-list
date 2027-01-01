import type { SupabaseClient } from '@supabase/supabase-js';

import { Ask, refusalFor, run } from '../ask';
import { createDraft } from '../draft';

/** What the tests against the database cannot reach: answers from in front of it, and none at all. */
describe('what comes back when it does not work', () => {
  it.each([
    ['no connection', { message: 'TypeError: fetch failed' }, 0, { kind: 'offline' }],
    ['a session that has ended', { message: 'JWT expired', code: 'PGRST301' }, 401, { kind: 'not-signed-in' }],
    ['too much from one address', { message: 'slow down' }, 429, { kind: 'rate-limited', retryAfterMs: 60_000 }],
    ['the limit of one person, with the seconds left', { message: 'too_many_requests', details: '42' }, 400, { kind: 'rate-limited', retryAfterMs: 42_000 }],
    ['the same without them', { message: 'too_many_requests' }, 400, { kind: 'rate-limited', retryAfterMs: 60_000 }],
    ['an account that is not finished', { message: 'not_signed_in', code: '42501' }, 403, { kind: 'not-allowed', reason: 'finish-sign-up' }],
    ['something hidden', { message: 'new row violates row-level security policy', code: '42501' }, 403, { kind: 'not-found' }],
    ['something not there', { message: 'group_not_found', code: 'P0001' }, 400, { kind: 'not-found' }],
    ['a name every object has', { message: 'constructor', code: 'P0001' }, 400, { kind: 'failed' }],
    ['a server that has fallen over', { message: 'upstream' }, 503, { kind: 'failed' }],
  ])('%s', (_name, trouble, status, error) => {
    expect(refusalFor(trouble, status).error).toEqual(error);
  });

  it('blames the field that was asked about when a check on a table says no', () => {
    const trouble = { message: 'violates check constraint', code: '23514' };
    expect(refusalFor(trouble, 400, 'title').error).toEqual({ kind: 'invalid', fields: { title: 'malformed' } });
    expect(refusalFor(trouble, 400).error).toEqual({ kind: 'failed' });
  });
});

const answering = (then: () => PromiseLike<unknown>) => {
  let signal: AbortSignal | undefined;
  const question = {
    abortSignal: (one: AbortSignal) => { signal = one; return question; },
    retry: () => question,
    then: (done: (value: unknown) => unknown, failed: (reason: unknown) => unknown) => then().then(done, failed),
  };
  return { client: { rpc: () => question } as unknown as SupabaseClient, stopped: () => signal?.aborted };
};

it('gives up on an answer that never comes, and calls it back', async () => {
  const { client, stopped } = answering(() => new Promise(() => {}));
  expect(await run(() => new Ask(client, 20).call('anything'))).toEqual({ ok: false, error: { kind: 'offline' } });
  expect(stopped()).toBe(true);
});

it('says there is no connection when the library itself throws, and never throws itself', async () => {
  const { client } = answering(() => Promise.reject(new Error('Network request failed')));
  expect(await run(() => new Ask(client).call('anything'))).toEqual({ ok: false, error: { kind: 'offline' } });
  expect(await run(() => { throw new Error('a mistake that quotes somebody'); })).toEqual({ ok: false, error: { kind: 'failed' } });
});

describe('the answers of signing up', () => {
  const storage = (saved: string | null = null) => {
    let kept = saved;
    return {
      getItem: async () => kept,
      setItem: async (_key: string, value: string) => { kept = value; },
      removeItem: async () => { kept = null; },
      kept: () => kept,
    };
  };

  it('are not overwritten by older ones that are read late, and go when they are cleared', async () => {
    const place = storage(JSON.stringify({ of: 'me', answers: { username: 'older' } }));
    const draft = createDraft(place);
    draft.add('me', { username: 'newer' });
    await draft.ready();
    expect(draft.get('me')).toEqual({ username: 'newer' });
    draft.clear();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(place.kept()).toBeNull();
  });

  it('are none when what was saved cannot be read', async () => {
    const draft = createDraft(storage('{"of":'));
    await draft.ready();
    expect(draft.get('me')).toEqual({});
  });
});
