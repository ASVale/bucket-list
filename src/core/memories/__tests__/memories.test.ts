import {
  closenessOf,
  memoriesFor,
  memoryOfTheDay,
  memoryWords,
  monthInOtherYears,
  noteShown,
  whenWords,
  yearsBefore,
  type MemoryLists,
  type ShownMemory,
} from '..';
import { createTracker } from '../../tracker';
import type { Collection, ListKind, Sentiment } from '../../types';

const TZ = 'Europe/London';

interface Tick {
  id: string;
  at: string;
  sentiment?: Sentiment;
  note?: string;
}

function listOf(id: string, ticks: Tick[], kind: ListKind = 'queue', done = 'watched'): MemoryLists {
  const collection: Collection = {
    id,
    title: id,
    kind,
    formId: 'plain',
    ranked: false,
    wording: { done, todo: 'to do', noun: 'thing' },
    items: ticks.map((tick) => ({ id: tick.id, title: tick.id.toUpperCase() })),
  };
  const tracker = createTracker(collection, {
    done: ticks.map(({ id: itemId, at, sentiment, note }) => ({ itemId, doneAt: at, sentiment, note })),
  });
  return { trackers: { [id]: tracker }, collections: { [id]: collection } };
}

const both = (a: MemoryLists, b: MemoryLists): MemoryLists => ({
  trackers: { ...a.trackers, ...b.trackers },
  collections: { ...a.collections, ...b.collections },
});

describe('closenessOf', () => {
  it.each([
    ['2025-12-29', '2026-12-29', 'day', 1],
    ['2023-12-29', '2026-12-29', 'day', 3],
    ['2025-12-30', '2026-12-29', 'week', 1],
    ['2025-12-26', '2026-12-29', 'week', 1],
    ['2025-12-25', '2026-12-29', 'month', 1],
    ['2024-12-01', '2026-12-29', 'month', 2],
  ])('%s seen from %s is %s, %i', (on, today, closeness, years) => {
    expect(closenessOf(on, today)).toEqual({ closeness, years });
  });

  it('works across New Year in both directions', () => {
    expect(closenessOf('2025-12-30', '2027-01-01')).toEqual({ closeness: 'week', years: 1 });
    expect(closenessOf('2026-01-01', '2026-12-30')).toEqual({ closeness: 'week', years: 1 });
    expect(closenessOf('2024-12-31', '2027-01-02')).toEqual({ closeness: 'week', years: 2 });
  });

  it('is null for anything recent, far off or still to come', () => {
    expect(closenessOf('2026-12-28', '2026-12-29')).toBeNull();
    expect(closenessOf('2026-12-29', '2026-12-29')).toBeNull();
    expect(closenessOf('2025-06-10', '2026-12-29')).toBeNull();
    expect(closenessOf('2027-12-29', '2026-12-29')).toBeNull();
  });

  it('only calls 29 February "today" on a 29 February', () => {
    expect(closenessOf('2024-02-29', '2028-02-29')).toEqual({ closeness: 'day', years: 4 });
    expect(closenessOf('2024-02-29', '2026-02-28')).toEqual({ closeness: 'week', years: 2 });
    expect(closenessOf('2024-02-29', '2026-03-01')).toEqual({ closeness: 'week', years: 2 });
    expect(closenessOf('2026-02-28', '2028-02-29')).toEqual({ closeness: 'week', years: 2 });
  });

  it('finds the day before by the calendar', () => {
    expect(yearsBefore('2028-02-29', 1)).toBe('2027-02-28');
    expect(yearsBefore('2028-02-29', 4)).toBe('2024-02-29');
  });
});

describe('memoriesFor', () => {
  it('puts the exact day before the week, and the week before the month', () => {
    const lists = listOf('films', [
      { id: 'month', at: '2025-12-10T20:00:00Z', sentiment: 'loved', note: 'Lovely' },
      { id: 'week', at: '2025-12-28T20:00:00Z', sentiment: 'loved' },
      { id: 'day', at: '2023-12-29T20:00:00Z', sentiment: 'meh' },
    ]);
    expect(memoriesFor(lists, '2026-12-29', TZ).map(({ itemId }) => itemId)).toEqual(['day', 'week', 'month']);
  });

  it('prefers what was loved, then what has a note', () => {
    const lists = listOf('films', [
      { id: 'plain', at: '2025-12-29T10:00:00Z' },
      { id: 'noted', at: '2024-12-29T10:00:00Z', note: 'In the rain' },
      { id: 'loved', at: '2022-12-29T10:00:00Z', sentiment: 'loved' },
      { id: 'meh', at: '2025-12-29T10:00:00Z', sentiment: 'meh' },
    ]);
    expect(memoriesFor(lists, '2026-12-29', TZ).map(({ itemId }) => itemId)).toEqual([
      'loved', 'noted', 'plain', 'meh',
    ]);
  });

  it('judges the day where the user is, not in UTC', () => {
    const lists = listOf('films', [{ id: 'late', at: '2025-07-01T23:30:00Z' }]);
    // Half past midnight on the 2nd in London, still the 1st in New York.
    expect(memoriesFor(lists, '2026-07-02', TZ)[0]).toMatchObject({ closeness: 'day', on: '2025-07-02' });
    expect(memoriesFor(lists, '2026-07-01', 'America/New_York')[0].closeness).toBe('day');
  });

  it('leaves out checklists, undated ticks, bad dates and lists that have gone', () => {
    const shop = listOf('shop', [{ id: 'milk', at: '2025-12-29T10:00:00Z' }], 'checklist');
    const films = listOf('films', [
      { id: 'undated', at: '2025-12-29T10:00:00Z' },
      { id: 'broken', at: '2025-12-29T10:00:00Z' },
    ]);
    delete films.trackers.films.entries.undated.doneAt;
    films.trackers.films.entries.broken.doneAt = 'last winter';
    const gone = { trackers: listOf('old', [{ id: 'x', at: '2025-12-29T10:00:00Z' }]).trackers, collections: {} };
    expect(memoriesFor(both(both(shop, films), gone), '2026-12-29', TZ)).toEqual([]);
  });
});

describe('memoryOfTheDay', () => {
  const lists = listOf('films', [
    { id: 'a', at: '2025-12-29T10:00:00Z', sentiment: 'loved' },
    { id: 'b', at: '2025-12-28T10:00:00Z', sentiment: 'liked' },
    { id: 'c', at: '2025-12-30T10:00:00Z' },
  ]);

  it('is null when there is nothing', () => {
    expect(memoryOfTheDay({ trackers: {}, collections: {} }, '2026-12-29')).toBeNull();
    expect(memoryOfTheDay(lists, '2026-06-01', [], TZ)).toBeNull();
  });

  it('stays the same all day', () => {
    const shown: ShownMemory[] = [{ on: '2026-12-29', key: 'films/c/2025-12-30' }];
    expect(memoryOfTheDay(lists, '2026-12-29', shown, TZ)?.itemId).toBe('c');
  });

  it('never shows the same one two days running, over a whole month', () => {
    let shown: ShownMemory[] = [];
    let last: string | undefined;
    const seen: (string | undefined)[] = [];
    for (let day = 20; day <= 31; day++) {
      const today = `2026-12-${day}`;
      const memory = memoryOfTheDay(lists, today, shown, TZ);
      if (memory) {
        expect(memory.key).not.toBe(last);
        shown = noteShown(shown, today, memory.key);
      }
      last = memory?.key;
      seen.push(memory?.itemId);
    }
    expect(seen).toContain('a');
    expect(seen).toContain('b');
    expect(seen).toContain('c');
  });

  it('shows nothing rather than yesterday’s again', () => {
    const one = listOf('films', [{ id: 'a', at: '2025-12-29T10:00:00Z' }]);
    const shown = [{ on: '2026-12-28', key: 'films/a/2025-12-29' }];
    expect(memoryOfTheDay(one, '2026-12-29', shown, TZ)).toBeNull();
    expect(memoryOfTheDay(one, '2026-12-30', shown, TZ)?.itemId).toBe('a');
  });

  it('gives way to one just as near that has not been seen lately', () => {
    const near = listOf('films', [
      { id: 'a', at: '2025-12-27T10:00:00Z', sentiment: 'loved' },
      { id: 'b', at: '2025-12-28T10:00:00Z' },
    ]);
    const shown = [{ on: '2026-12-26', key: 'films/a/2025-12-27' }];
    expect(memoryOfTheDay(near, '2026-12-29', shown, TZ)?.itemId).toBe('b');
  });

  it('does not depend on the order of the lists', () => {
    const other = listOf('pubs', [{ id: 'z', at: '2025-12-29T10:00:00Z', sentiment: 'loved' }]);
    expect(memoryOfTheDay(both(lists, other), '2026-12-29', [], TZ)).toEqual(
      memoryOfTheDay(both(other, lists), '2026-12-29', [], TZ),
    );
  });

  it('forgets what was shown long ago', () => {
    const shown = noteShown([{ on: '2026-11-01', key: 'x' }, { on: '2026-12-20', key: 'y' }], '2026-12-29', 'z');
    expect(shown.map(({ key }) => key)).toEqual(['y', 'z']);
  });
});

describe('monthInOtherYears', () => {
  it('groups by year, latest first, and leaves out this year', () => {
    const lists = listOf('films', [
      { id: 'a', at: '2024-02-29T10:00:00Z' },
      { id: 'b', at: '2025-02-20T10:00:00Z' },
      { id: 'c', at: '2025-02-02T10:00:00Z' },
      { id: 'd', at: '2026-02-02T10:00:00Z' },
      { id: 'e', at: '2025-03-01T10:00:00Z' },
    ]);
    const years = monthInOtherYears(lists, 2, '2026-12-29', TZ);
    expect(years.map(({ year }) => year)).toEqual([2025, 2024]);
    expect(years[0].memories.map(({ itemId }) => itemId)).toEqual(['c', 'b']);
    expect(years[1].memories[0]).toMatchObject({ itemId: 'a', years: 2, closeness: 'month' });
  });
});

describe('words', () => {
  it('says how long ago', () => {
    expect(whenWords({ closeness: 'day', years: 1 })).toBe('A year ago today');
    expect(whenWords({ closeness: 'week', years: 2 })).toBe('Two years ago this week');
    expect(whenWords({ closeness: 'month', years: 1 })).toBe('This month last year');
    expect(whenWords({ closeness: 'day', years: 14 })).toBe('14 years ago today');
  });

  it.each([
    ['swum', 'A year ago today you swam in A'],
    ['watched', 'A year ago today you watched A'],
    ['ticked off', 'A year ago today you ticked off A'],
    ['eaten at', 'A year ago today you ate at A'],
    ['got', 'A year ago today: A, got'],
    ['constructor', 'A year ago today: A, constructor'],
  ])('uses the list’s word: %s', (done, sentence) => {
    const lists = listOf('l', [{ id: 'a', at: '2025-12-29T10:00:00Z' }], 'queue', done);
    const [memory] = memoriesFor(lists, '2026-12-29', TZ);
    expect(memoryWords(memory, lists.collections.l).sentence).toBe(sentence);
  });
});
