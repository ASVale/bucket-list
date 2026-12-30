import { createTracker, type SeedDone } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import { evaluateLists, LONDON, makeList } from '../__fixtures__/lists';
import { yearInReview } from '../year';

const words = (noun: string) => ({ done: 'done', todo: 'to do', noun });
const films = makeList('films', [
  { title: 'Long', facts: { minutes: 180, year: 2023 } },
  { title: 'Old', facts: { minutes: 102, year: 1942 } },
  { title: 'Earlier', facts: { minutes: 300, year: 1900 } },
], { title: 'Films', wording: words('film') });
const swims = makeList('swims', [
  { title: 'Cold loch', facts: { tempC: 9 }, lat: 57.3 },
  { title: 'Warm bay', facts: { tempC: 24 }, lat: -33.9 },
], { title: 'Swims', kind: 'record', wording: words('swim') });
const shop = makeList('shop', 3, { kind: 'checklist' });

const done = (itemId: string, doneAt: string, extra: Partial<SeedDone> = {}): SeedDone => ({ itemId, doneAt, ...extra });
const pairs: [Collection, Tracker][] = [
  [films, createTracker(films, { done: [
    done('films-1', '2026-03-10T20:00:00Z', { sentiment: 'loved', note: 'Of course' }),
    done('films-0', '2026-03-11T20:00:00Z', { sentiment: 'loved' }),
    done('films-2', '2025-12-31T20:00:00Z', { sentiment: 'meh' }),
  ] })],
  [swims, createTracker(swims, { done: [
    done('swims-0', '2026-03-11T08:00:00Z'),
    done('swims-1', '2026-07-01T10:00:00Z', { sentiment: 'liked' }),
  ] })],
  [shop, createTracker(shop, { done: [done('shop-0', '2026-05-01T10:00:00Z')] })],
];
const review = (year: number, timeZone = LONDON) =>
  yearInReview({
    year,
    collections: pairs.map(([c]) => c),
    trackers: Object.fromEntries(pairs.map(([c, t]) => [c.id, t])),
    state: evaluateLists(pairs),
    timeZone,
  });

describe('yearInReview', () => {
  const year = review(2026);

  it('counts the year, the one before it, and leaves shopping out', () => {
    expect(year).toMatchObject({ year: 2026, total: 4, previousTotal: 1, rated: 3, loved: 2, noted: 1 });
  });

  it('counts by list, subject and month', () => {
    expect(year.byList).toEqual([
      { collectionId: 'films', title: 'Films', done: 2, startedThisYear: false, finishedThisYear: true },
      { collectionId: 'swims', title: 'Swims', done: 2, startedThisYear: true, finishedThisYear: false },
    ]);
    expect(year.bySubject).toEqual([{ topic: 'film', done: 2 }, { topic: 'swim', done: 2 }]);
    expect(year.byMonth).toEqual([0, 0, 3, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    expect(year.busiestMonth).toBe(3);
    expect(year.busiestDay).toEqual({ at: Date.parse('2026-03-11T08:00:00Z'), done: 2 });
  });

  it('finds the first, the last and the best', () => {
    expect(year.first).toMatchObject({ title: 'Old', listTitle: 'Films', score: 10, sentiment: 'loved' });
    expect(year.last?.title).toBe('Warm bay');
    expect(year.bestRated.map(({ title }) => title)).toEqual(['Old', 'Long', 'Warm bay']);
  });

  it('gives the runs of weeks', () => {
    expect(year).toMatchObject({ activeWeeks: 2, longestStreak: 1 });
  });

  it('works out superlatives from facts, within the year', () => {
    const by = Object.fromEntries(year.superlatives.map((s) => [s.id, `${s.title}: ${s.display}`]));
    expect(by).toEqual({
      'coldest-swim': 'Cold loch: 9°C',
      'warmest-swim': 'Warm bay: 24°C',
      'longest-film': 'Long: 3 h',
      'oldest-film': 'Old: 1942',
      'furthest-north': 'Cold loch: 57.3° N',
      'furthest-south': 'Warm bay: 33.9° S',
    });
  });

  it('lists badges reached in the year, not before it', () => {
    const ids = year.unlocks.map(({ id }) => id);
    expect(ids).toContain('badge:goosebumps:1');
    expect(ids).not.toContain('badge:wet-ink:1');
    expect(review(2025).unlocks.map(({ id }) => id)).toContain('badge:wet-ink:1');
  });

  it('puts New Year’s Eve in the right year for where you are', () => {
    expect(review(2026, 'Pacific/Auckland').total).toBe(5);
    expect(review(2025, 'Pacific/Auckland').total).toBe(0);
  });

  it('has an honest empty year', () => {
    expect(review(2001)).toEqual({
      year: 2001, total: 0, previousTotal: 0, byList: [], bySubject: [], byMonth: Array(12).fill(0),
      busiestMonth: null, busiestDay: null, bestRated: [], first: null, last: null, rated: 0, loved: 0,
      noted: 0, activeWeeks: 0, longestStreak: 0, unlocks: [], superlatives: [],
    });
  });
});
