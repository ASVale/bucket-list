import { createTracker } from '../../tracker';
import type { Collection } from '../../types';
import { overlap, overlapLines } from '../overlap';
import { paginate } from '../paginate';
import { RATE_LIMITS, recordUse, waitFor } from '../rateLimit';
import { reconcileShared } from '../shared';
import { rankSuggestions } from '../suggest';

const collection: Collection = {
  id: 'col',
  title: 'Test list',
  kind: 'set',
  formId: 'plain',
  ranked: false,
  wording: { done: 'visited', todo: 'to visit', noun: 'place' },
  items: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, title: id })),
};
const done = (...ids: string[]) =>
  createTracker(collection, { done: ids.map((itemId) => ({ itemId, doneAt: '2026-01-01T00:00:00Z' })) });

describe('overlap', () => {
  it('sorts every item into one of four groups, in list order', () => {
    expect(overlap(collection.items, done('b', 'a'), done('c', 'b'))).toEqual({
      both: ['b'],
      onlyA: ['a'],
      onlyB: ['c'],
      neither: ['d', 'e'],
    });
  });

  it('says it in words, leaving out zeroes', () => {
    const result = overlap(collection.items, done('a'), done('a', 'b'));
    expect(overlapLines(result, 'Rachel')).toEqual([
      "You've both done 1",
      "Rachel has done 1 you haven't",
      'Neither of you has done 3',
    ]);
    expect(overlapLines(overlap([], done(), done()), 'Rachel')).toEqual([]);
  });

  it('does not count an item that was ticked and then un-ticked', () => {
    const a = { entries: { a: { status: 'todo' as const } } };
    expect(overlap([{ id: 'a' }], a, done()).neither).toEqual(['a']);
  });
});

describe('reconcileShared', () => {
  const at = '2026-02-01T00:00:00.000Z';
  const tick = (by: string) => ({ by, at });

  it('does nothing when both sides agree', () => {
    const ticks = { a: tick('rachel') };
    expect(reconcileShared(ticks, { a: at }, ['a'], 'me')).toEqual({ ticks, own: [], inStep: ['a'] });
  });

  it('records my new tick for the group, with my name on it', () => {
    const result = reconcileShared({}, { a: at }, [], 'me');
    expect(result.ticks).toEqual({ a: { by: 'me', at } });
    expect(result.own).toEqual([]);
  });

  it("brings another member's new tick to my list", () => {
    const result = reconcileShared({ a: tick('rachel') }, {}, [], 'me');
    expect(result.own).toEqual([{ itemId: 'a', doneAt: at }]);
    expect(result.ticks.a!.by).toBe('rachel');
  });

  it('un-ticks for the group what I un-ticked, whoever ticked it', () => {
    expect(reconcileShared({ a: tick('rachel') }, {}, ['a'], 'me')).toEqual({
      ticks: {},
      own: [],
      inStep: [],
    });
  });

  it('un-ticks on my list what the group un-ticked', () => {
    const result = reconcileShared({}, { a: at }, ['a'], 'me');
    expect(result.own).toEqual([{ itemId: 'a', doneAt: null }]);
    expect(result.ticks).toEqual({});
  });
});

describe('rankSuggestions', () => {
  const person = (id: string, interests: string[], friendIds: string[]) => ({
    id,
    username: id,
    interests,
    friendIds,
  });

  it('puts friends in common above interests, breaks ties by name, drops strangers', () => {
    const ranked = rankSuggestions({ friendIds: ['x', 'y'], interests: ['films', 'pubs'] }, [
      person('zoe', ['films'], []),
      person('nobody', ['diy'], ['z']),
      person('amy', ['pubs'], []),
      person('ben', [], ['x']),
      person('cat', ['films', 'pubs'], ['x', 'y']),
    ]);
    expect(ranked.map((r) => r.id)).toEqual(['cat', 'ben', 'amy', 'zoe']);
    expect(ranked[0]).toEqual({
      id: 'cat',
      mutualFriendIds: ['x', 'y'],
      mutualUnnamed: false,
      sharedInterests: ['films', 'pubs'],
    });
    // Hidden friends are neither named nor counted, and the order does not tell.
    const hidden = rankSuggestions({ friendIds: ['x', 'y'], interests: [] }, [
      { ...person('two', [], ['x', 'y']), hidesFriends: true }, { ...person('one', [], ['x']), hidesFriends: true }, { ...person('none', [], ['z']), hidesFriends: true },
    ]);
    expect(hidden).toEqual(['one', 'two'].map((id) => ({ id, mutualFriendIds: [], mutualUnnamed: true, sharedInterests: [] })));
  });
});

describe('rate limits', () => {
  const limits = [{ max: 2, windowMs: 100 }];

  it('says how long to wait once the window is full', () => {
    expect(waitFor([], limits, 1000)).toBe(0);
    expect(waitFor([950], limits, 1000)).toBe(0);
    expect(waitFor([950, 960], limits, 1000)).toBe(50);
    expect(waitFor([950, 960], limits, 1050)).toBe(0);
  });

  it('applies the strictest of several windows', () => {
    expect(waitFor([990], [{ max: 1, windowMs: 30 }, { max: 5, windowMs: 1000 }], 1000)).toBe(20);
  });

  it('does not lock anyone out after the clock is put back', () => {
    expect(waitFor([9_999_999, 9_999_999], limits, 1000)).toBe(0);
  });

  it('forgets uses that no longer matter', () => {
    expect(recordUse([1, 950], limits, 1000)).toEqual([950, 1000]);
  });

  it('waits 30 seconds between sign-in codes', () => {
    expect(waitFor([1000], RATE_LIMITS.emailCode, 1000)).toBe(30_000);
  });
});

describe('paginate', () => {
  const rows = [5, 3, 3, 1, 4].map((value, index) => ({ value, id: `r${index}` }));
  const key = (row: { value: number; id: string }) => row;
  const ids = (page: { items: { id: string }[] } | null) => page!.items.map((row) => row.id);

  it('walks every row once, highest first', () => {
    const first = paginate(rows, key, { limit: 2 });
    const second = paginate(rows, key, { limit: 2, cursor: first!.nextCursor });
    const third = paginate(rows, key, { limit: 2, cursor: second!.nextCursor });
    expect([ids(first), ids(second), ids(third)]).toEqual([['r0', 'r4'], ['r1', 'r2'], ['r3']]);
    expect(third!.nextCursor).toBeNull();
  });

  it('neither repeats nor skips when rows come and go between pages', () => {
    const first = paginate(rows, key, { limit: 2 });
    const changed = [{ value: 9, id: 'new' }, ...rows.filter((row) => row.id !== 'r4')];
    expect(ids(paginate(changed, key, { limit: 2, cursor: first!.nextCursor }))).toEqual(['r1', 'r2']);
  });

  it('refuses a cursor it did not make, and copes with odd limits', () => {
    expect(paginate(rows, key, { cursor: 'nonsense' })).toBeNull();
    expect(paginate(rows, key, { limit: 0 })!.items).toHaveLength(1);
    expect(paginate([], key)).toEqual({ items: [], nextCursor: null });
  });
});
