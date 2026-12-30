import { createTracker, toViews, type TrackerSeed } from '../../tracker';
import { asExample } from '../../mine';
import { applyRating, setNote, tick, untick } from '../../tracker';
import { beginRating } from '../../rating';
import type { Collection, Tracker } from '../../types';
import type { Film } from '../film';
import { mergeFilms } from '../merge';

const list = (items: Collection['items'], more: Partial<Collection> = {}): Collection => ({
  id: 'films', title: 'Films', kind: 'queue', formId: 'cinema-tickets', ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' }, items, ...more,
});
const film = (title: string, year?: number, more: Partial<Film> = {}): Film => ({ title, ...(year && { year }), seen: true, days: [], ...more });
let serial = 0;
const merge = (collection: Collection, tracker: Tracker, films: Film[], whole = true) =>
  mergeFilms(collection, tracker, films, { makeId: () => `n${serial++}`, whole });
const start = (items: Collection['items'], seed?: TrackerSeed) => {
  const collection = list(items);
  return { collection, tracker: createTracker(collection, seed) };
};
const dayOf = (iso?: string) => iso?.slice(0, 10);
const heat = { id: 'heat', title: 'Heat', facts: { year: 1995 } };
beforeEach(() => void (serial = 0));

it('adds what is new, with its history', () => {
  const { collection, tracker } = start([heat]);
  const merged = merge(collection, tracker, [
    film('Alien', 1979, { days: ['2020-01-01', '2024-05-06'], stars: 4.5, review: 'Cat lives.', tags: ['space'], link: 'https://boxd.it/a' }),
    film('Stalker', 1979, { seen: false, link: 'https://boxd.it/s' }),
    film('Cats', 2019),
  ]);
  expect(merged.fates.map(({ outcome }) => outcome)).toEqual(['new', 'new', 'new']);
  const [stub, , cats] = ['n0', 'n1', 'n2'].map((id) => merged.tracker.entries[id]);
  expect(stub).toMatchObject({ status: 'done', sentiment: 'loved', note: 'Cat lives.', letterboxd: { link: 'https://boxd.it/a', times: 2, stars: 4.5, on: '2024-05-06' } });
  expect(dayOf(stub.doneAt)).toBe('2024-05-06');
  expect(cats).toEqual({ itemId: 'n2', status: 'done' });
  expect(merged.tracker.queue).toEqual(['heat', 'n1']);
  expect(merged.tracker.entries.n1).toEqual({ itemId: 'n1', status: 'todo', letterboxd: { link: 'https://boxd.it/s' } });
  // Nothing that would go out with a shared list says where it came from.
  expect(merged.tracker.customItems[0]).toEqual({ id: 'n0', title: 'Alien', facts: { year: 1979 }, tags: ['space'] });
});

it('finds a film that is there already, however it is written', () => {
  const { collection, tracker } = start([
    { id: 'a', title: 'amelie', facts: { year: 2001 } }, { id: 'b', title: 'Godfather', facts: { year: 1972 } },
    { id: 'c', title: 'Dune (1984)' }, { id: 'd', title: 'Heat' }, { id: 'e', title: 'Mad Max: Fury Road', subtitle: '2015' },
    { id: 'f', title: 'Solaris', facts: { year: 1972 } },
  ]);
  const { fates, tracker: after, collection: now } = merge(collection, tracker, [
    film('Amélie', 2001), film('The Godfather', 1972), film('Dune', 2021), film('Dune', 1984), film('Heat', 1995),
    film('Mad Max – Fury Road', 2015), film('Solaris', 2002),
  ]);
  expect(fates.map(({ itemId }) => itemId)).toEqual(['a', 'b', 'n0', 'c', 'd', 'e', 'n1']);
  expect(after.customItems).toHaveLength(2);
  expect(now.items[3].facts).toEqual({ year: 1995 });
  expect(after.queue).toEqual(['f']);
});

it('does not guess between two films of one name', () => {
  const { collection, tracker } = start([{ id: 'd', title: 'Dune' }]);
  expect(merge(collection, tracker, [film('Dune', 1984), film('Dune', 2021)]).fates.map(({ outcome }) => outcome)).toEqual(['new', 'new']);
});

it('changes nothing the second time', () => {
  const { collection, tracker } = start([heat], { done: [] });
  const films = [
    film('Heat', 1995, { days: ['2024-01-02'], stars: 5, review: 'Yes', tags: ['x'], link: 'https://boxd.it/h' }),
    film('Alien', 1979, { stars: 2 }), film('Stalker', 1979, { seen: false }),
  ];
  const once = merge(collection, tracker, films);
  const twice = merge(once.collection, once.tracker, films);
  expect(twice.fates.map(({ outcome }) => outcome)).toEqual(['same', 'same', 'same']);
  expect(twice.tracker).toEqual(once.tracker);
  expect(twice.collection).toBe(once.collection);
});

it('brings over what has changed since, and only that', () => {
  const { collection, tracker } = start([]);
  const first = merge(collection, tracker, [
    film('Heat', 1995, { days: ['2024-01-02'], stars: 3, review: 'Fine.' }),
    film('Alien', 1979, { days: ['2024-01-03'], stars: 3, review: 'Fine.' }),
    film('Stalker', 1979, { seen: false }),
  ]);
  // Since then, here: Alien's note was rewritten and its rating cleared.
  const mine = setNote(first.tracker, 'n1', 'My own words');
  const { fates, tracker: after } = merge(first.collection, mine, [
    film('Heat', 1995, { days: ['2024-01-02', '2025-01-02'], stars: 5, review: 'Better.' }),
    film('Alien', 1979, { days: ['2024-01-03'], stars: 3, review: 'Better.' }),
    film('Stalker', 1979, { days: ['2025-06-01'] }),
  ]);
  expect(fates.map(({ changes }) => changes)).toEqual([['date', 'rating', 'review'], [], ['ticked']]);
  expect(fates[1].kept).toEqual(['review']);
  expect(after.entries.n0).toMatchObject({ note: 'Better.', sentiment: 'loved', letterboxd: { times: 2 } });
  expect(after.entries.n1.note).toBe('My own words');
  expect(after.queue).toEqual([]);
});

it('leaves the person’s own rating, note and later date alone', () => {
  const { collection, tracker } = start([heat]);
  let mine = tick(tracker, 'heat', new Date('2025-08-08T20:00:00Z'));
  mine = setNote(applyRating(mine, beginRating(mine.ratings, 'heat', 'meh')), 'heat', 'Too long');
  const { fates, tracker: after } = merge(collection, mine, [film('Heat', 1995, { days: ['2020-01-01'], stars: 5, review: 'Perfect' })]);
  expect(fates[0]).toMatchObject({ outcome: 'same', changes: [], kept: ['rating', 'review'] });
  expect(after.entries.heat).toMatchObject({ doneAt: '2025-08-08T20:00:00.000Z', sentiment: 'meh', note: 'Too long' });
  expect(after.ratings.meh).toEqual(['heat']);
});

it('makes an example the person’s own, on their own day', () => {
  const { collection, tracker } = start([heat], { done: [{ itemId: 'heat', doneAt: '2026-01-01T20:00:00.000Z', sentiment: 'meh', note: 'Made up' }] });
  const { tracker: after } = merge(collection, asExample(tracker), [film('Heat', 1995, { days: ['2019-01-01'], stars: 5, review: 'Mine' })]);
  expect(after.entries.heat).toMatchObject({ sentiment: 'loved', note: 'Mine' });
  expect(dayOf(after.entries.heat.doneAt)).toBe('2019-01-01');
  expect(after.entries.heat.from).toBeUndefined();
  expect(after.ratings).toEqual({ loved: ['heat'], liked: [], meh: [] });
});

it('never un-ticks: a film back on the watchlist stays watched', () => {
  const { collection, tracker } = start([heat], { done: [{ itemId: 'heat', doneAt: '2026-01-01T20:00:00.000Z' }] });
  const { fates, tracker: after } = merge(collection, tracker, [film('Heat', 1995, { seen: false })]);
  expect(fates[0].outcome).toBe('same');
  expect(after.entries.heat.status).toBe('done');
});

it('is not taken back in time by an older export', () => {
  const { collection, tracker } = start([]);
  const now = merge(collection, tracker, [film('Heat', 1995, { days: ['2020-01-01', '2025-01-01'] })]);
  const { tracker: after } = merge(now.collection, now.tracker, [film('Heat', 1995, { days: ['2020-01-01'] })]);
  expect(dayOf(after.entries.n0.doneAt)).toBe('2025-01-01');
  expect(after.entries.n0.letterboxd).toEqual({ on: '2025-01-01', times: 2 });
});

it('counts evenings from the feed on top of the ones the export had', () => {
  const { collection, tracker } = start([]);
  const whole = merge(collection, tracker, [film('Heat', 1995, { days: ['2020-01-01', '2025-01-01'] })]);
  const { tracker: after } = merge(whole.collection, whole.tracker, [film('Heat', 1995, { days: ['2025-01-01', '2026-12-01'] })], false);
  expect(after.entries.n0.letterboxd).toEqual({ on: '2026-12-01', times: 3 });
  expect(dayOf(after.entries.n0.doneAt)).toBe('2026-12-01');
});

it('keeps the film’s page when a tick is undone, and ticks it again when asked to', () => {
  const { collection, tracker } = start([]);
  const films = [film('Heat', 1995, { days: ['2025-01-01'], link: 'https://boxd.it/h' })];
  const once = merge(collection, tracker, films);
  const undone = untick(once.tracker, 'n0');
  expect(undone.entries.n0.letterboxd).toEqual({ link: 'https://boxd.it/h' });
  expect(merge(once.collection, undone, films).fates[0].changes).toEqual(['ticked']);
});

it('puts ratings in order, best first', () => {
  const { collection, tracker } = start([]);
  const merged = merge(collection, tracker, [film('A film', 2000, { stars: 4 }), film('B film', 2000, { stars: 5 }), film('C film', 2000, { stars: 4.5 }), film('D film', 2000, { stars: 0.5 })]);
  expect(merged.tracker.ratings).toEqual({ loved: ['n1', 'n2', 'n0'], liked: [], meh: ['n3'] });
});

it('does ten thousand in a moment', () => {
  const { collection, tracker } = start([]);
  const films = Array.from({ length: 10_000 }, (_, at) => film(`Film ${at}`, 1950 + (at % 70), { days: ['2024-01-02'], stars: ((at % 10) + 1) / 2 }));
  const from = Date.now();
  const once = merge(collection, tracker, films);
  const twice = merge(once.collection, once.tracker, films);
  expect(toViews(twice.collection, twice.tracker)).toHaveLength(10_000);
  expect(Date.now() - from).toBeLessThan(6000);
});
