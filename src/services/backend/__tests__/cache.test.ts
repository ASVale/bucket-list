import { ResourceCache } from '../cache';
import type { Result } from '../types';

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const offline: Result<never> = { ok: false, error: { kind: 'offline' } };

function deferred<T>() {
  let resolve!: (value: Result<T>) => void;
  const promise = new Promise<Result<T>>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

let now = 1000;
let cache: ResourceCache;
beforeEach(() => {
  now = 1000;
  cache = new ResourceCache({ now: () => now, staleMs: 100, maxUnused: 2 });
});

describe('loading', () => {
  it('goes from nothing, to loading, to data', async () => {
    expect(cache.read('a')).toEqual({ data: undefined, error: null, loading: false });
    const request = cache.load('a', async () => ok(1));
    expect(cache.read('a').loading).toBe(true);
    await request;
    expect(cache.read('a')).toEqual({ data: 1, error: null, loading: false });
  });

  it('asks once when two screens want the same thing', async () => {
    const load = jest.fn(async () => ok(1));
    await Promise.all([cache.load('a', load), cache.load('a', load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('asks again only when the answer is old, showing the old one meanwhile', async () => {
    await cache.load('a', async () => ok(1));
    const again = jest.fn(async () => ok(2));
    now += 99;
    await cache.load('a', again);
    expect(again).not.toHaveBeenCalled();
    now += 1;
    const request = cache.load('a', again);
    expect(cache.read('a')).toEqual({ data: 1, error: null, loading: true });
    await request;
    expect(cache.read('a').data).toBe(2);
  });

  it('asks again at once when forced', async () => {
    await cache.load('a', async () => ok(1));
    await cache.load('a', async () => ok(2), { force: true });
    expect(cache.read('a').data).toBe(2);
  });

  it('keeps old data when a refresh fails, and clears the error on success', async () => {
    await cache.load('a', async () => ok(1));
    await cache.load('a', async () => offline, { force: true });
    expect(cache.read('a')).toEqual({ data: 1, error: { kind: 'offline' }, loading: false });
    await cache.load('a', async () => ok(3), { force: true });
    expect(cache.read('a').error).toBeNull();
  });

  it('turns a thrown error into a failure', async () => {
    await cache.load('a', () => Promise.reject(new Error('no')));
    expect(cache.read('a').error).toEqual({ kind: 'failed' });
  });

  it('gives React the same object until something changes', async () => {
    await cache.load('a', async () => ok(1));
    expect(cache.read('a')).toBe(cache.read('a'));
    expect(cache.read('none')).toBe(cache.read('other'));
  });
});

describe('optimistic changes', () => {
  it('shows a change at once and can undo it', async () => {
    await cache.load('a', async () => ok([1]));
    const undo = cache.mutate<number[]>('a', (data) => [...data, 2]);
    expect(cache.read('a').data).toEqual([1, 2]);
    undo();
    expect(cache.read('a').data).toEqual([1]);
  });

  it('does not undo over something newer', async () => {
    await cache.load('a', async () => ok(1));
    const undo = cache.mutate<number>('a', () => 2);
    cache.mutate<number>('a', () => 3);
    undo();
    expect(cache.read('a').data).toBe(3);
  });

  it('is not overwritten by a request that was already on its way', async () => {
    await cache.load('a', async () => ok('old'));
    cache.subscribe('a', () => {});
    const first = deferred<string>();
    const load = jest.fn().mockReturnValueOnce(first.promise).mockResolvedValue(ok('newest'));
    const request = cache.load('a', load, { force: true });
    cache.mutate('a', () => 'changed here');
    const shown: unknown[] = [];
    cache.subscribe('a', () => shown.push(cache.read('a').data));
    first.resolve(ok('out of date'));
    await request;
    expect(shown).not.toContain('out of date');
    expect(load).toHaveBeenCalledTimes(2);
    expect(cache.read('a').data).toBe('newest');
  });

  it('ignores a change to something not loaded', () => {
    cache.mutate('a', () => 1)();
    expect(cache.read('a').data).toBeUndefined();
  });
});

describe('invalidating and clearing', () => {
  it('reloads what is on screen and marks the rest as old', async () => {
    const seen = jest.fn(async () => ok(1));
    const unseen = jest.fn(async () => ok(1));
    await cache.load('list/seen', seen);
    await cache.load('list/unseen', unseen);
    await cache.load('other', unseen);
    cache.subscribe('list/seen', () => {});
    cache.invalidate('list/');
    expect(seen).toHaveBeenCalledTimes(2);
    expect(unseen).toHaveBeenCalledTimes(2);
    await cache.load('list/unseen', unseen);
    expect(unseen).toHaveBeenCalledTimes(3);
  });

  it("never shows one person's data to the next", async () => {
    const slow = deferred<string>();
    const listener = jest.fn();
    cache.subscribe('a', listener);
    const request = cache.load('a', () => slow.promise);
    cache.clear();
    expect(cache.read('a')).toEqual({ data: undefined, error: null, loading: false });
    slow.resolve(ok('for the last person'));
    await request;
    expect(cache.read('a').data).toBeUndefined();
    await cache.load('a', async () => ok('for me'));
    expect(cache.read('a').data).toBe('for me');
    expect(listener).toHaveBeenCalled();
  });

  it('stops telling a screen that has gone, and forgets the oldest unused entries', async () => {
    const listener = jest.fn();
    for (const key of ['a', 'b', 'c']) await cache.load(key, async () => ok(key));
    const stop = cache.subscribe('d', listener);
    stop();
    expect(cache.read('a').data).toBeUndefined();
    expect(cache.read('c').data).toBe('c');
    await cache.load('d', async () => ok(1));
    expect(listener).not.toHaveBeenCalled();
  });
});
