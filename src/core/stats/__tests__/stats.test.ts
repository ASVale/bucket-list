import type { ItemView, Sentiment } from '../../types';
import {
  axisDays,
  byGroup,
  byTag,
  datedDone,
  extremes,
  factSummaries,
  milestonesOf,
  perMonth,
  perYear,
  progressOf,
  ratingSpread,
  scoreColumns,
  targetLine,
} from '..';

const TZ = 'Europe/London';
const now = new Date('2026-12-28T10:00:00Z');

const done = (id: string, on?: string, more: Partial<ItemView> = {}): ItemView => ({
  id,
  title: id,
  status: 'done',
  doneAt: on && (on.length === 10 ? `${on}T12:00:00.000Z` : on),
  ...more,
});
const todo = (id: string, more: Partial<ItemView> = {}): ItemView => ({
  id,
  title: id,
  status: 'todo',
  ...more,
});
const ids = (list: readonly ItemView[]) => list.map((item) => item.id);

describe('datedDone', () => {
  it('sorts oldest first and drops what is to do, undated or unreadable', () => {
    const dated = datedDone(
      [done('b', '2026-05-01'), done('a', '2025-01-01'), todo('c'), done('d'), done('e', 'nonsense!')],
      TZ,
    );
    expect(dated.map(({ item, on }) => [item.id, on])).toEqual([
      ['a', '2025-01-01'],
      ['b', '2026-05-01'],
    ]);
  });

  it("uses the user's own day, not the UTC one", () => {
    expect(datedDone([done('a', '2026-06-30T23:30:00.000Z')], TZ)[0].on).toBe('2026-07-01');
  });
});

describe('progressOf', () => {
  it('counts up by day and starts from the undated ones', () => {
    const progress = progressOf(
      [
        done('x'),
        done('a', '2026-01-01'),
        done('b', '2026-01-01T18:00:00Z'),
        done('c', '2026-02-01'),
        done('d', '2026-03-01'),
        todo('e'),
      ],
      TZ,
    );
    expect(progress).toEqual({
      points: [
        { on: '2026-01-01', count: 3 },
        { on: '2026-02-01', count: 4 },
        { on: '2026-03-01', count: 5 },
      ],
      undated: 1,
      total: 6,
      done: 5,
    });
  });

  it('is null until there are three separate days', () => {
    expect(progressOf([], TZ)).toBeNull();
    expect(
      progressOf([done('a', '2026-01-01'), done('b', '2026-01-01'), done('c', '2026-01-02')], TZ),
    ).toBeNull();
  });
});

describe('targetLine', () => {
  const progress = progressOf(
    [done('a', '2026-01-01'), done('b', '2026-02-01'), done('c', '2026-03-01'), todo('d')],
    TZ,
  )!;

  it('starts from what was done before the target was set', () => {
    expect(targetLine(progress, { setOn: '2026-02-15', finishBy: '2026-12-31' })).toEqual({
      from: { on: '2026-02-15', count: 2 },
      to: { on: '2026-12-31', count: 4 },
    });
  });

  it('starts from nothing when the target came first', () => {
    expect(targetLine(progress, { setOn: '2025-12-01', finishBy: '2026-12-31' }).from.count).toBe(0);
  });
});

describe('perMonth and perYear', () => {
  const dated = datedDone(
    [done('a', '2024-11-17'), done('b', '2026-01-05'), done('c', '2026-12-01'), done('d', '2026-12-27')],
    TZ,
  );

  it('ends with this month and keeps the empty ones', () => {
    const months = perMonth(dated, now, 12, TZ);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ key: '2026-01', done: 1 });
    expect(months[1]).toEqual({ key: '2026-02', done: 0 });
    expect(months[11]).toEqual({ key: '2026-12', done: 2 });
  });

  it('crosses a year end', () => {
    const months = perMonth([], new Date('2026-02-10T12:00:00Z'), 4, TZ).map(({ key }) => key);
    expect(months).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('gives every year from the first to this one', () => {
    expect(perYear(dated, now, TZ)).toEqual([
      { key: '2024', done: 1 },
      { key: '2025', done: 0 },
      { key: '2026', done: 3 },
    ]);
    expect(perYear([], now, TZ)).toEqual([]);
  });
});

describe('milestonesOf', () => {
  it('has nothing to say about nothing', () => {
    expect(milestonesOf([])).toBeNull();
  });

  it('gives only a first for one thing', () => {
    const only = milestonesOf(datedDone([done('a', '2026-01-01')], TZ));
    expect(only).toMatchObject({ latest: null, longestGap: null, bestMonth: null });
    expect(only?.first.item.id).toBe('a');
  });

  it('does not call the distance between two things a gap', () => {
    const two = datedDone([done('a', '2026-01-01'), done('b', '2026-06-01')], TZ);
    expect(milestonesOf(two)?.longestGap).toBeNull();
  });

  it('finds the longest gap and the best month', () => {
    const result = milestonesOf(
      datedDone(
        [done('a', '2026-01-01'), done('b', '2026-01-20'), done('c', '2026-07-01'), done('d', '2026-08-01')],
        TZ,
      ),
    );
    expect(result?.longestGap).toMatchObject({ days: 162, from: { on: '2026-01-20' }, to: { on: '2026-07-01' } });
    expect(result?.bestMonth).toEqual({ month: '2026-01', done: 2, alsoCount: 0 });
    expect(result?.latest?.item.id).toBe('d');
  });

  it('owns up to a tie for best month, and names the latest', () => {
    const result = milestonesOf(
      datedDone(
        [done('a', '2026-01-01'), done('b', '2026-01-20'), done('c', '2026-07-01'), done('d', '2026-07-01')],
        TZ,
      ),
    );
    expect(result?.bestMonth).toEqual({ month: '2026-07', done: 2, alsoCount: 1 });
  });

  it('has no gap when things were done on consecutive days', () => {
    const days = ['2026-01-01', '2026-01-02', '2026-01-03'].map((on) => done(on, on));
    expect(milestonesOf(datedDone(days, TZ))?.longestGap).toBeNull();
  });
});

describe('ratings', () => {
  const rate = (id: string, sentiment: Sentiment, score: number) =>
    done(id, '2026-01-01', { sentiment, score });
  const items = [
    rate('a', 'loved', 10),
    rate('b', 'loved', 8.5),
    rate('c', 'liked', 7),
    rate('d', 'liked', 6.8),
    rate('e', 'meh', 4),
    rate('f', 'meh', 2),
    done('g', '2026-01-01'),
    todo('h'),
  ];

  it('counts each answer and what was never rated', () => {
    expect(ratingSpread(items)).toEqual({ counts: { loved: 2, liked: 2, meh: 2 }, rated: 6, unrated: 1 });
    expect(ratingSpread([done('g'), todo('h')])).toBeNull();
  });

  it('gathers scores to the nearest half, lowest first', () => {
    expect(scoreColumns(items).map(({ at, items: list }) => [at, ids(list)])).toEqual([
      [2, ['f']],
      [4, ['e']],
      [7, ['c', 'd']],
      [8.5, ['b']],
      [10, ['a']],
    ]);
    expect(scoreColumns(items.slice(0, 3))).toEqual([]);
  });

  it('gives a top and a bottom that never overlap', () => {
    const all = extremes(items);
    expect(ids(all!.top)).toEqual(['a', 'b', 'c']);
    expect(ids(all!.bottom)).toEqual(['d', 'e', 'f']);
    expect(extremes(items.slice(0, 5))?.bottom).toEqual([]);
    expect(extremes(items.slice(0, 1))).toBeNull();
  });
});

describe('byGroup and byTag', () => {
  const items = [
    done('a', undefined, { group: 'North', tags: ['walk', 'walk', 'once'] }),
    todo('b', { group: 'South', tags: ['walk', 'view'] }),
    todo('c', { group: 'South', tags: ['view'] }),
    todo('d'),
  ];

  it('counts each section, largest first', () => {
    expect(byGroup(items)).toEqual([
      { name: 'South', done: 0, total: 2 },
      { name: 'North', done: 1, total: 1 },
    ]);
  });

  it('leaves out tags only one item has, and counts an item once', () => {
    expect(byTag(items)).toEqual([
      { name: 'view', done: 0, total: 2 },
      { name: 'walk', done: 1, total: 2 },
    ]);
  });

  it('has nothing to compare with a single section or tag', () => {
    expect(byGroup([items[0]])).toEqual([]);
    expect(byTag(items.slice(0, 2))).toEqual([]);
  });
});

describe('factSummaries', () => {
  const swim = (id: string, tempC?: number, more: Record<string, string | number> = {}) =>
    done(id, undefined, { facts: tempC === undefined ? more : { tempC, ...more } });

  it('finds both ends in the words of the fact', () => {
    const [summary] = factSummaries([swim('a', 16), swim('b', 9.5), swim('c', 23), todo('d', { facts: { tempC: 1 } })]);
    expect(summary.low).toMatchObject({ label: 'Coldest', value: '9.5 °C', item: { id: 'b' }, alsoCount: 0 });
    expect(summary.high).toMatchObject({ label: 'Warmest', value: '23 °C', item: { id: 'c' } });
    expect(summary.total).toBeNull();
  });

  it('adds up what can be added up, and says how much is known', () => {
    const book = (id: string, pages: number) => swim(id, undefined, { pages });
    const [summary] = factSummaries([book('a', 900), book('b', 200), book('c', 200), swim('d')]);
    expect(summary).toMatchObject({ total: { value: '1,300 pages' }, known: 3, done: 4 });
    expect(summary.low.alsoCount).toBe(1);
  });

  it('writes minutes as hours', () => {
    const film = (id: string, minutes: number) => swim(id, undefined, { minutes });
    const [summary] = factSummaries([film('a', 45), film('b', 120), film('c', 155)]);
    expect([summary.low.value, summary.high.value, summary.total?.value]).toEqual(['45 min', '2 h 35 min', '5 h 20 min']);
  });

  it('stays silent when too few items carry the fact, or they all agree', () => {
    expect(factSummaries([swim('a', 1), swim('b', 2)])).toEqual([]);
    expect(factSummaries([swim('a', 5), swim('b', 5), swim('c', 5)])).toEqual([]);
    expect(
      factSummaries([swim('a', 1), swim('b', 2), swim('c', 3), ...['d', 'e', 'f', 'g'].map((id) => swim(id))]),
    ).toEqual([]);
  });

  it('ignores words, and numbers that are only labels', () => {
    const item = (id: string, number: number) => swim(id, undefined, { number, colour: '#FFFFFF' });
    expect(factSummaries([item('a', 1), item('b', 2), item('c', 3)])).toEqual([]);
  });

  it('copes with a fact it has no words for', () => {
    const item = (id: string, heightFeet: number) => swim(id, undefined, { heightFeet });
    const [summary] = factSummaries([item('a', 1), item('b', 2), item('c', 3000)]);
    expect(summary.high).toMatchObject({ label: 'Highest height feet', value: '3,000' });
  });
});

describe('axisDays', () => {
  it('spreads evenly with both ends', () => {
    expect(axisDays('2026-01-01', '2026-01-11', 3)).toEqual(['2026-01-01', '2026-01-06', '2026-01-11']);
    expect(axisDays('2026-01-01', '2026-01-01', 3)).toEqual(['2026-01-01']);
  });
});
