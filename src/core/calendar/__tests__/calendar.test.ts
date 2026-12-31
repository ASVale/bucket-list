import { addVisit, createTracker, tick, untick, type Collection, type Tracker } from '@/core';
import { everythingDone } from '@/core/memories';
import { wrapped, yearsWithTicks } from '@/core/wrapped';
import { richYear, ZONE } from '@/core/wrapped/__fixtures__/people';

import { bestOf, boardKey, daysOf, happeningsOf, hasCalendar, heapsOf, mainSpot, nearest, onDay, opening, pagesOf, pictureOf, squaresOf, thingsIn } from '..';

const list = (id: string, title: string, noun: string, more: Partial<Collection> = {}): Collection => ({
  id, title, kind: 'queue', formId: 'plain', ranked: false,
  wording: { done: 'done', todo: 'to do', noun },
  items: Array.from({ length: 8 }, (_, i) => ({ id: `${id}${i}`, title: `${noun} ${i}` })), ...more,
});
const films = list('films', 'Films', 'film');
const pubs = list('pubs', 'Pubs', 'pub');
const gifts = list('gifts', 'Gift ideas', 'present');
const shop = list('shop', 'Weekly shop', 'item', { kind: 'checklist' });

const done = (collection: Collection, ticks: Record<number, string>): Tracker =>
  Object.entries(ticks).reduce((tracker, [i, at]) => tick(tracker, `${collection.id}${i}`, new Date(at)), createTracker(collection));
const all = (pairs: [Collection, Tracker][], today = '2026-12-31', tz = 'Europe/London') =>
  happeningsOf({ collections: Object.fromEntries(pairs.map(([c]) => [c.id, c])), trackers: Object.fromEntries(pairs.map(([c, t]) => [c.id, t])) }, today, tz);
const SIX = Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, '2026-02-01T12:00:00Z']));

describe('what is on which day', () => {
  it('goes by the day where the person is, on both sides of midnight and of the new year', () => {
    const tracker = done(films, { 0: '2026-12-31T23:30:00Z', 1: '2026-06-30T23:30:00Z' });
    const on = (tz: string) => all([[films, tracker]], '2027-01-01', tz).map((one) => one.on);
    expect(on('Europe/London')).toEqual(['2026-07-01', '2026-12-31']);
    expect(on('Asia/Tokyo')).toEqual(['2026-07-01', '2027-01-01']);
    expect(on('America/New_York')).toEqual(['2026-06-30', '2026-12-31']);
  });

  it('has going back as another time of its own, and counts the thing once', () => {
    const tracker = addVisit(done(films, { 0: '2026-03-01T12:00:00Z' }), 'films0', { id: 'v', at: '2026-05-02T12:00:00Z', note: 'Better' });
    const both = all([[films, tracker]]);
    expect(both.map(({ on, nth, note }) => [on, nth, note])).toEqual([['2026-03-01', 1, undefined], ['2026-05-02', 2, 'Better']]);
    expect(new Set(both.map(({ key }) => key)).size).toBe(2);
    expect(thingsIn(both)).toBe(1);
  });

  it('puts what has no readable day in the clip, and leaves out a day that has not come', () => {
    const tracker = done(films, { 0: '2026-03-01T12:00:00Z', 1: '2027-03-01T12:00:00Z', 2: '2026-03-01T12:00:00Z' });
    tracker.entries.films2 = { ...tracker.entries.films2!, doneAt: 'last summer' };
    const days = daysOf(all([[films, tracker]]));
    expect(days.dates).toEqual(['2026-03-01']);
    expect(days.undated.map(({ item }) => item.id)).toEqual(['films2']);
    expect(days.shown).toBe(2);
  });

  it('passes over what came with an example list or was ticked by somebody else', () => {
    const tracker = done(films, { 0: '2026-03-01T12:00:00Z', 1: '2026-03-01T12:00:00Z' });
    tracker.entries.films0 = { ...tracker.entries.films0!, from: 'example' };
    expect(all([[films, tracker]]).map(({ item }) => item.id)).toEqual(['films1']);
  });

  it('has nothing of errands, unless the person says a list is not one', () => {
    const [gave, bought] = [done(gifts, SIX), done(shop, SIX)];
    expect(all([[gifts, gave], [shop, { ...bought, lookBack: true }]])).toEqual([]);
    expect(all([[gifts, { ...gave, lookBack: true }]])).toHaveLength(6);
    expect(all([[films, { ...done(films, SIX), lookBack: false }]])).toEqual([]);
    // "On this day" is not the calendar, and still has the presents.
    expect(everythingDone({ collections: { gifts }, trackers: { gifts: gave } })).toHaveLength(6);
  });

  it('shows only the lists picked', () => {
    const both = all([[films, done(films, { 0: '2026-03-01T12:00:00Z' })], [pubs, done(pubs, { 0: '2026-03-01T13:00:00Z', 1: '2026-04-01T13:00:00Z' })]]);
    const days = daysOf(both, new Set(['pubs']));
    expect([days.shown, days.byDay.get('2026-03-01')!.length, days.dates]).toEqual([2, 1, ['2026-03-01', '2026-04-01']]);
    expect(daysOf(both, new Set()).shown).toBe(3);
    expect([nearest(days, '2026-03-15', -1), nearest(days, '2026-03-01', 1), nearest(days, '2026-04-01', 1), nearest(days, '2026-03-01', -1)])
      .toEqual(['2026-03-01', '2026-04-01', null, null]);
  });

  it('lays one object to a list on a day, any with a picture first, and picks the best of a month', () => {
    const pub = done(pubs, { 0: '2026-03-01T13:00:00Z' });
    pub.entries.pubs0 = { ...pub.entries.pubs0!, pictures: [{ id: 'beef00d5'.repeat(4), width: 4, height: 3, crop: { x: 0, y: 0, side: 1 }, addedAt: '2026-03-01T12:00:00Z' }] };
    const day = all([[films, done(films, { 0: '2026-03-01T12:00:00Z', 1: '2026-03-01T12:30:00Z' })], [pubs, pub]]);
    expect(heapsOf(day).map(({ collection, all: heap }) => [collection.id, heap.length])).toEqual([['pubs', 1], ['films', 2]]);
    expect(pictureOf(day)?.item.id).toBe('pubs0');
    expect(bestOf(day, 5)).toHaveLength(2);
  });
});

describe('the calendar and Wrapped', () => {
  it('count the same things in a year, whichever lists are switched', () => {
    const { collections, trackers, now } = richYear.input;
    const lookBack: Record<string, boolean> = { gifts: true, diy: true, films: false };
    const switched = Object.fromEntries(Object.entries(trackers).map(([id, tracker]) => [id, id in lookBack ? { ...tracker, lookBack: lookBack[id] } : tracker]));
    const totals = [trackers, switched].map((progress) => {
      const first = happeningsOf({ collections: Object.fromEntries(collections.map((one) => [one.id, one])), trackers: progress }, '2026-12-30', ZONE)
        .filter(({ on, nth }) => nth === 1 && on?.startsWith('2026-'));
      const story = wrapped({ ...richYear.input, trackers: progress, now });
      expect(first).toHaveLength(story.total);
      return story.total;
    });
    expect(totals[0]).toBeGreaterThan(20);
    expect(totals[0]).not.toBe(totals[1]);
  });
  it('have a year to open only from bucket lists', () => {
    const [film, gift] = [done(films, SIX), done(gifts, SIX)];
    expect(yearsWithTicks([gifts], { gifts: gift }, ZONE)).toEqual([]);
    expect(yearsWithTicks([gifts], { gifts: { ...gift, lookBack: true } }, ZONE)).toEqual([2026]);
    expect(yearsWithTicks([films], { films: { ...film, lookBack: false } }, ZONE)).toEqual([]);
  });
});

describe('pressing a day', () => {
  const at = '2026-03-01T12:00:00Z';
  const day = '2026-03-01';
  it('opens the one thing in it at once, or all of them to pick from, or nothing', () => {
    expect(opening(daysOf(all([[films, done(films, { 0: at })]])), day)).toEqual({ kind: 'thing', day, key: 'films/films0' });
    const several = daysOf(all([[films, done(films, { 0: at, 1: at })]]));
    expect(opening(several, day)).toEqual({ kind: 'day', day });
    expect(opening(several, '2026-03-02')).toBeNull();
    expect(opening(several, 'undated')).toBeNull();
  });
  it('goes by what is shown: a filter that leaves one, and a present beside a film', () => {
    const [film, pub, gift]: [Collection, Tracker][] = [[films, done(films, { 0: at })], [pubs, done(pubs, { 0: at })], [gifts, done(gifts, { 0: at })]];
    expect(opening(daysOf(all([film!, pub!, gift!])), day)).toEqual({ kind: 'day', day });
    expect(onDay(daysOf(all([film!, pub!, gift!])), day)).toHaveLength(2);
    expect(opening(daysOf(all([film!, pub!]), new Set(['pubs'])), day)).toMatchObject({ kind: 'thing', key: 'pubs/pubs0' });
    expect(opening(daysOf(all([film!, gift!])), day)).toMatchObject({ kind: 'thing', key: 'films/films0' });
  });
});

describe('the pages', () => {
  it('run from the first month with something in it to this one, with a board after a December', () => {
    expect(pagesOf('2025-11-20', '2026-02-03', [2025]).map(({ key }) => key)).toEqual(['2025-11', '2025-12', boardKey(2025), '2026-01', '2026-02']);
    expect(pagesOf(undefined, '2026-02-03', []).map(({ key }) => key)).toEqual(['2026-02']);
  });
  it('start their weeks on a Monday', () => {
    expect(squaresOf('2026-12').slice(0, 2)).toEqual([null, '2026-12-01']);
    expect(squaresOf('2027-02')).toHaveLength(28);
    expect(squaresOf('2026-03')).toHaveLength(42);
  });
});

describe('being given the calendar', () => {
  const nobody = { things: 0, firstOpen: '2026-01-31', today: '2026-02-27', given: false };
  it('takes six things, or a month since the first day with one', () => {
    expect(hasCalendar({ ...nobody, things: 5 })).toBe(false);
    expect(hasCalendar({ ...nobody, things: 6 })).toBe(true);
    expect(hasCalendar({ ...nobody, things: 1 })).toBe(false);
    expect(hasCalendar({ ...nobody, things: 1, today: '2026-02-28' })).toBe(true);
    expect(hasCalendar({ ...nobody, things: 0, today: '2027-02-28' })).toBe(false);
    // Storage would not say when: only six things do it.
    expect(hasCalendar({ ...nobody, things: 5, firstOpen: null, today: '2027-02-28' })).toBe(false);
  });
  it('is for good, whatever is unticked after', () => {
    const six = done(films, SIX);
    const things = (tracker: Tracker) => thingsIn(all([[films, tracker]]));
    expect(hasCalendar({ ...nobody, things: things(six) })).toBe(true);
    const five = things(untick(six, 'films0'));
    expect(hasCalendar({ ...nobody, things: five })).toBe(false);
    expect(hasCalendar({ ...nobody, things: five, given: true })).toBe(true);
  });
  it('is never earned by errands', () => {
    expect(thingsIn(all([[gifts, done(gifts, SIX)], [shop, done(shop, SIX)]]))).toBe(0);
  });
});

describe('the main spot on Me', () => {
  it.each([
    // has the calendar, a Wrapped of their own, December or January: what is there, and whether the calendar is just below
    [false, false, false, 'sample', false],
    [false, false, true, 'sample', false],
    [false, true, false, 'wrapped', false],
    [false, true, true, 'wrapped', false],
    [true, false, false, 'calendar', false],
    [true, false, true, 'calendar', false],
    [true, true, false, 'calendar', false],
    [true, true, true, 'wrapped', true],
  ] as const)('calendar %s, Wrapped %s, season %s: %s', (calendar, wrapped, prompt, main, below) => {
    expect(mainSpot({ calendar, wrapped, prompt })).toEqual({ main, below });
  });
});
