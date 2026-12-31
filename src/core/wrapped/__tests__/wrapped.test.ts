import { sampleCollections, sampleSeeds } from '../../../data/sample';
import { looksBack } from '../../lookBack';
import { asExample, tickedByAnother } from '../../mine';
import { doneAt, makeList } from '../../rewards/__fixtures__/lists';
import type { Unlock } from '../../rewards/types';
import { createTracker } from '../../tracker';
import type { Collection, Tracker, Visit } from '../../types';
import { visitsOf } from '../../visits';
import { NOW, PEOPLE, ZONE, anotherPerson, emptyYear, oneTick, richYear, thinYear } from '../__fixtures__/people';
import { ACTS, DEFAULT_LIMIT, ROOM } from '../choose';
import { rollingPeriod, yearPeriod, yearsWithTicks } from '../period';
import { FULL_FROM, MIN } from '../stats';
import type { Stat, StatKind, StatOf, Wrapped, WrappedInput } from '../types';
import { wrapped } from '../wrapped';

const input = (pairs: [Collection, Tracker][], more: Partial<WrappedInput> = {}): WrappedInput => ({
  period: yearPeriod(2026, NOW, ZONE),
  collections: pairs.map(([collection]) => collection),
  trackers: Object.fromEntries(pairs.map(([collection, tracker]) => [collection.id, tracker])),
  now: NOW,
  timeZone: ZONE,
  ...more,
});

const get = <K extends StatKind>(result: Wrapped, kind: K): StatOf<K> | undefined =>
  result.candidates.map(({ stat }) => stat).find((stat) => stat.kind === kind) as StatOf<K> | undefined;
const kinds = (stats: readonly Stat[]) => stats.map(({ kind }) => kind);

/**
 * Small enough to work out by hand. 2026: three fells on three Mondays in
 * January (500, 700 and 900 m; loved, liked, meh), three places in March (two
 * of them on one Monday, a quarter of the way round the equator from each
 * other), two films on two Saturdays in June. One film the June before.
 */
function byHand(): [Collection, Tracker][] {
  const fells = makeList('fells', [{ facts: { heightM: 500 } }, { facts: { heightM: 700 } }, { facts: { heightM: 900 } }], {
    title: 'Fells', wording: { done: 'climbed', todo: 'to climb', noun: 'fell' },
  });
  const places = makeList('places', [{ lat: 0, lng: 0 }, { lat: 0, lng: 90 }, { lat: 0, lng: 1 }, { lat: 45, lng: 0 }], { title: 'Places' });
  const films = makeList('films', [{ facts: { minutes: 100 } }, { facts: { minutes: 120 } }, { facts: { minutes: 140 } }], {
    title: 'Films', kind: 'queue', wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  });
  return [
    [fells, createTracker(fells, {
      done: [
        { itemId: 'fells-0', doneAt: '2026-01-05T10:00:00.000Z', sentiment: 'loved', note: 'Zebra crossing at the summit cairn, honestly.' },
        { itemId: 'fells-1', doneAt: '2026-01-12T10:00:00.000Z', sentiment: 'liked' },
        { itemId: 'fells-2', doneAt: '2026-01-19T10:00:00.000Z', sentiment: 'meh' },
      ],
    })],
    [places, doneAt(places, ['2026-03-02T10:00:00.000Z', '2026-03-02T15:00:00.000Z', '2026-03-09T10:00:00.000Z'])],
    [films, doneAt(films, ['2025-06-01T20:00:00.000Z', '2026-06-06T20:00:00.000Z', '2026-06-13T20:00:00.000Z'])],
  ];
}

describe('tiers', () => {
  it('is empty with nothing done, thin up to five, full from six', () => {
    expect(wrapped(emptyYear.input)).toMatchObject({ tier: 'empty', total: 0 });
    expect(wrapped(oneTick.input)).toMatchObject({ tier: 'thin', total: 1 });
    expect(wrapped(thinYear.input)).toMatchObject({ tier: 'thin', total: 3 });
    expect(wrapped(richYear.input).tier).toBe('full');
    expect(FULL_FROM).toBe(6);

    const list = makeList('a', 8);
    const ticked = (count: number) => wrapped(input([[list, doneAt(list, Array.from({ length: count }, (_, i) => `2026-02-0${i + 1}T12:00:00.000Z`))]]));
    expect(ticked(5).tier).toBe('thin');
    expect(ticked(6).tier).toBe('full');
  });

  it('makes nothing up for an empty year: only what is waiting on the lists', () => {
    const result = wrapped(emptyYear.input);
    expect(kinds(result.story)).toEqual(['next']);
    expect(result.candidates).toHaveLength(1);
    expect(result.summary).toMatchObject({ empty: true, total: 0, lists: 0, best: null, type: null, busiestMonth: null, furthestKm: null });
    expect(result.summary.lines[0]).toBe('My 2026: nothing written down yet.');
    // Not one of the example ticks is spoken of.
    expect(JSON.stringify(result.story)).not.toContain('Portugal');
  });

  it('is an empty story when there are no lists at all', () => {
    const result = wrapped(input([]));
    expect(result).toMatchObject({ tier: 'empty', story: [], candidates: [] });
  });

  it('tells a short year kindly, naming everything in order', () => {
    const one = wrapped(oneTick.input);
    expect(kinds(one.story)).toEqual(['opening', 'roll-call', 'best', 'next']);
    expect(one.story[0].headline).toBe('One thing, and it was yours');
    expect(get(one, 'roll-call')!.data.things.map(({ title }) => title)).toEqual(['Catbells']);

    const three = wrapped(thinYear.input);
    expect(kinds(three.story)).toEqual(['opening', 'roll-call', 'best', 'next']);
    expect(three.story[0].headline).toBe('Three things, and every one of them yours');
    expect(get(three, 'roll-call')!.data.things.map(({ title }) => title)).toEqual(['Catbells', 'Latrigg', 'Helvellyn']);
    // Nothing that needs a crowd is told, though some of it could be worked out.
    for (const { stat, chosen, reason } of three.candidates) {
      if (!chosen) expect(reason).toBe('Left out of a short story.');
      expect(['weekday', 'months', 'type', 'seasons', 'time-of-day', 'first-last']).not.toContain(stat.kind);
    }
  });
});

describe('what counts', () => {
  it('leaves out what came with an example list and what somebody else ticked', () => {
    const list = makeList('a', 10);
    const all = doneAt(list, Array.from({ length: 8 }, (_, i) => `2026-03-${10 + i}T12:00:00.000Z`));
    expect(wrapped(input([[list, all]])).total).toBe(8);
    expect(wrapped(input([[list, asExample(all)]])).total).toBe(0);
    const some = tickedByAnother(tickedByAnother(all, 'a-0'), 'a-1');
    const result = wrapped(input([[list, some]]));
    expect(result.total).toBe(6);
    expect(JSON.stringify(result)).not.toContain('"a-0"');
  });

  it('leaves out checklists, and things done with no date that can be read', () => {
    const shopping = makeList('shop', 10, { kind: 'checklist' });
    const list = makeList('a', 10);
    const tracker = doneAt(list, ['2026-03-10T12:00:00.000Z', 'not a date', '2026-03-12T12:00:00.000Z']);
    tracker.entries['a-3'] = { itemId: 'a-3', status: 'done' };
    const result = wrapped(input([
      [shopping, doneAt(shopping, Array.from({ length: 9 }, (_, i) => `2026-04-0${i + 1}T12:00:00.000Z`))],
      [list, tracker],
    ]));
    expect(result.total).toBe(2);
    expect(JSON.stringify(result)).not.toContain('shop');
    expect(yearsWithTicks([shopping, list], { shop: doneAt(shopping, ['2019-04-01T12:00:00.000Z']), a: tracker }, ZONE)).toEqual([2026]);
  });

  it('never counts going back as another tick', () => {
    const list = makeList('a', 6, { title: 'Places' });
    const visits: Visit[] = [
      { id: 'v1', at: '2026-05-01T12:00:00.000Z', note: 'Back again, quieter this time.' },
      { id: 'v2', at: '2026-08-01T12:00:00.000Z' },
      { id: 'v3', at: '2025-08-01T12:00:00.000Z' },
    ];
    const tracker = createTracker(list, {
      done: [
        { itemId: 'a-0', doneAt: '2024-05-01T12:00:00.000Z', visits },
        { itemId: 'a-1', doneAt: '2026-02-01T12:00:00.000Z' },
      ],
    });
    expect(visitsOf(tracker.entries['a-0'])).toHaveLength(3);
    const result = wrapped(input([[list, tracker]]));
    expect(result.total).toBe(1);
    expect(get(result, 'opening')!.data).toMatchObject({ total: 1, activeWeeks: 1 });
    // The two visits of 2026 are told as going back, and the one of 2025 is not.
    expect(get(result, 'revisited')!.data).toMatchObject({ mode: 'most', visits: 2, thing: { itemId: 'a-0' } });
    expect(get(result, 'revisited')!.headline).toBe('Back to a 0');
  });

  it('goes by the local calendar at the edges of the year', () => {
    const list = makeList('a', 4);
    const tracker = doneAt(list, ['2025-12-31T23:59:00.000Z', '2026-12-31T23:30:00.000Z', '2027-01-01T00:30:00.000Z', '2027-01-01T04:30:00.000Z']);
    const year = (zone: string) =>
      wrapped(input([[list, tracker]], { period: yearPeriod(2026, new Date('2027-02-01T12:00:00.000Z'), zone), timeZone: zone, now: new Date('2027-02-01T12:00:00.000Z') }));
    // London: 23:30 on 31 December is in; half past midnight is next year's.
    expect(year('Europe/London').total).toBe(1);
    // New York is five hours behind: all three of the later ones are still 31 December or before.
    expect(year('America/New_York').total).toBe(4 - 1);
    expect(year('America/New_York').period.closed).toBe(true);

    // British Summer Time: 23:30 UTC on 30 June is already July.
    const summer = makeList('s', 8);
    const result = wrapped(input([[summer, doneAt(summer, ['2026-06-30T23:30:00.000Z', ...Array.from({ length: 6 }, (_, i) => `2026-02-0${i + 1}T12:00:00.000Z`)])]]));
    const months = get(result, 'months')!.data.months;
    expect(months.map(({ count }) => count)).toEqual([0, 6, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
  });
});

describe('the numbers, worked out by hand', () => {
  const result = wrapped(input(byHand()));

  it('opens with the total, the lists, the weeks and the year before', () => {
    expect(result.total).toBe(8);
    expect(get(result, 'opening')!.data).toEqual({ total: 8, lists: 3, activeWeeks: 7, before: 1 });
    expect(get(result, 'opening')!.headline).toBe('8 things in 2026');
    expect(get(result, 'opening')!.line).toBe('Across three lists, with something in seven weeks of it. The year before had 1.');
  });

  it('counts the months, and calls none the busiest when two tie', () => {
    const { months, busiest, quietest, empty, steady } = get(result, 'months')!.data;
    expect(months.map(({ count }) => count)).toEqual([3, 0, 3, 0, 0, 2, 0, 0, 0, 0, 0, 0]);
    expect(months.map(({ complete }) => complete)).toEqual([...Array.from({ length: 11 }, () => true), false]);
    expect({ busiest, quietest, steady }).toEqual({ busiest: null, quietest: null, steady: true });
    // February, April, May and July to November: eight whole months with nothing.
    expect(empty).toBe(8);
    expect(result.summary.busiestMonth).toBeNull();
  });

  it('finds the weekday, the fullest day, the run of weeks and the long pause', () => {
    expect(get(result, 'weekday')!.data).toMatchObject({ counts: [6, 0, 0, 0, 0, 2, 0], mode: 'day', weekday: 0, count: 6, total: 8, share: 0.75 });
    expect(get(result, 'weekday')!.headline).toBe('A Monday sort');
    expect(get(result, 'fullest-day')!.data.things.map(({ itemId }) => itemId)).toEqual(['places-0', 'places-1']);
    expect(get(result, 'streak')!.data).toMatchObject({ longest: 3, activeWeeks: 7 });
    expect(get(result, 'streak')!.line).toContain('From 5 January to 19 January');
    expect(result.summary.longestStreak).toBe(3);
    // 9 March to 6 June: 22 days of March, 30 of April, 31 of May and 6 of June.
    expect(get(result, 'comeback')!.data).toMatchObject({ days: 22 + 30 + 31 + 6, before: { itemId: 'places-2' }, after: { itemId: 'films-1' } });
  });

  it('measures the scores, the summits and the distance', () => {
    expect(get(result, 'scores')!.data).toMatchObject({
      highest: { itemId: 'fells-0', score: 10 }, lowest: { itemId: 'fells-2', score: 4 }, gap: 6, rated: 3, loved: 1, topCount: 1,
    });
    expect(get(result, 'summits')!.data).toMatchObject({ metres: 2100, count: 3, highest: { itemId: 'fells-2', metres: 900 } });
    // 2,100 m against Ben Nevis at 1,345 m is 1.56 times.
    expect(get(result, 'summits')!.data.compare).toEqual({ name: 'Ben Nevis', metres: 1345, times: 1.6 });
    // A quarter of the way round: 6,371 km times half of pi is 10,007.5, to the nearest ten.
    expect(get(result, 'furthest-apart')!.data).toMatchObject({ km: 10010, a: { itemId: 'places-0' }, b: { itemId: 'places-1' }, spanKm: 0 });
    expect(get(result, 'furthest-apart')!.data.places).toHaveLength(3);
    expect(result.summary.furthestKm).toBe(10010);
  });

  it('works out the pace as a plain sum', () => {
    // Three of four places in the 364 days so far; one to go; under a year's worth.
    expect(get(result, 'pace')!.data).toMatchObject({ done: 3, total: 4, added: 3, left: 1, years: 1, finishYear: 2027 });
  });

  it('names a type from the true mix', () => {
    const { name, families } = get(result, 'type')!.data;
    expect(families.map(({ family, count }) => [family, count])).toEqual([['outdoors', 3], ['other', 3], ['sofa', 2]]);
    expect(families.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1);
    expect(name).toBe('All-rounder');
  });

  it('makes no stat it has too little for', () => {
    // Two films in the year, not three; nothing shared; no pictures; no tenth thing yet.
    for (const kind of ['screen-time', 'together', 'pictures', 'milestone', 'seasons', 'top-list', 'water-share', 'cuisines'] as const) {
      expect(get(result, kind)).toBeUndefined();
    }
  });

  it('agrees with the sample lists counted another way', () => {
    const rich = wrapped(richYear.input);
    const of = (id: string) => (sampleSeeds[id].done ?? []).filter(({ doneAt: at }) => at.startsWith('2026-')).length;
    const lists = sampleCollections.filter((collection) => looksBack(collection));
    expect(rich.total).toBe(lists.reduce((sum, { id }) => sum + of(id), 0));
    expect(get(rich, 'opening')!.data.lists).toBe(lists.filter(({ id }) => of(id) > 0).length);
    expect(get(rich, 'top-list')!.data).toMatchObject({ list: { collectionId: 'grounds' }, added: of('grounds'), of: 92 });
    expect(rich.summary.topLists[0]).toMatchObject({ cast: { collectionId: 'grounds', formId: 'scarf-rail', topic: 'ground' }, count: of('grounds') });
    // Blencathra 868, High Street 828, Place Fell 657 and Helm Crag 405.
    expect(get(rich, 'summits')!.data).toMatchObject({ metres: 868 + 828 + 657 + 405, count: 4 });
    // Books and films of November for the other person: 6, 13 and 27; 7, 20 and 28.
    expect(wrapped(anotherPerson.input).summary.busiestMonth).toMatchObject({ month: 11, count: 6 });
  });
});

describe('words that hold at the edges', () => {
  const march = (n: number) => Array.from({ length: n }, (_, i) => `2026-03-${10 + i}T12:00:00.000Z`);

  it('calls nothing the best when others got the same', () => {
    // Scores are spread out within a list, so it is things on separate lists that tie.
    const rated = (sentiments: ('loved' | 'liked')[]) => {
      const pairs = sentiments.map((sentiment, i): [Collection, Tracker] => {
        const list = makeList(`l${i}`, 3);
        return [list, createTracker(list, { done: [{ itemId: `l${i}-0`, doneAt: march(5)[i], sentiment }] })];
      });
      return get(wrapped(input(pairs)), 'best')!;
    };
    const level = rated(['loved', 'loved', 'loved']);
    expect(level.data).toMatchObject({ rated: 3, level: 3 });
    expect(level.line).toMatch(/, one of the three with your top score\.$/);
    expect(`${level.headline} ${level.line} ${level.spoken}`).not.toMatch(/the best of/i);
    const alone = rated(['liked', 'loved', 'liked']);
    expect(alone.data).toMatchObject({ rated: 3, level: 1, best: { itemId: 'l1-0' } });
    expect(alone.line).toMatch(/, the best of the three you rated\.$/);
  });

  it('says one cuisine as one', () => {
    const tables = makeList('tables', Array.from({ length: 5 }, () => ({ group: 'Italian' })), {
      title: 'Tables', wording: { done: 'eaten at', todo: 'to try', noun: 'restaurant' },
    });
    const stat = get(wrapped(input([[tables, doneAt(tables, march(5))]])), 'cuisines')!;
    expect(stat.data).toMatchObject({ places: 5, distinct: 1, favourite: null });
    expect(stat.headline).toBe('All Italian, five tables');
    expect(stat.spoken).not.toContain('cuisines');
  });
});

describe('thresholds hold for everybody', () => {
  it.each(PEOPLE.map((person) => [person.id, person] as const))('%s', (_id, person) => {
    const result = wrapped(person.input);
    const check: { [K in StatKind]?: (data: StatOf<K>['data']) => boolean } = {
      months: ({ months }) => result.total >= MIN.monthsTicks && months.filter(({ count }) => count > 0).length >= MIN.monthsWithSomething,
      'fullest-day': ({ things }) => things.length >= MIN.fullestDay,
      weekday: ({ total }) => total >= MIN.weekdayTicks,
      'time-of-day': ({ total, hours }) => total >= MIN.clockTicks && hours.filter(Boolean).length >= MIN.clockHours,
      seasons: ({ share }) => share >= MIN.seasonShare,
      streak: ({ longest }) => longest >= MIN.streakWeeks,
      comeback: ({ days }) => days >= MIN.comebackDays,
      scores: ({ rated, gap }) => rated >= MIN.scoresRated && gap > 0,
      'top-list': ({ added, lists }) => added >= MIN.topListAdded && lists.length >= MIN.topListLists && added > lists[1].added,
      'furthest-apart': ({ km, places }) => km >= MIN.furthestKm && places.length >= 2,
      summits: ({ count }) => count >= MIN.summits,
      divisions: ({ grounds }) => grounds >= MIN.grounds,
      cuisines: ({ places }) => places >= MIN.tables,
      'screen-time': ({ count }) => count >= MIN.films,
      pages: ({ count }) => count >= MIN.books,
      'year-span': ({ years }) => years >= MIN.spanYears,
      records: ({ records }) => records.length >= MIN.records,
      notes: ({ notes }) => notes >= MIN.notes,
      'own-words': ({ words }) => words >= MIN.ownWords,
      together: ({ count }) => count >= MIN.together,
      pace: ({ years, added, left }) => years >= 1 && years <= MIN.paceYears && added >= MIN.paceAdded && left > 0,
      type: ({ total }) => total >= MIN.typeTicks,
      'roll-call': ({ things }) => things.length > 0 && things.length < FULL_FROM,
    };
    for (const { stat } of result.candidates) {
      const holds = check[stat.kind] as ((data: unknown) => boolean) | undefined;
      expect([stat.id, holds ? holds(stat.data) : true]).toEqual([stat.id, true]);
      expect(stat.score).toBeGreaterThan(0);
      expect(stat.score).toBeLessThanOrEqual(1);
    }
  });
});

describe('choosing', () => {
  const rich = wrapped(richYear.input);

  it('is the same every time, whatever order the lists arrive in', () => {
    expect(wrapped(richYear.input)).toEqual(rich);
    const { collections } = richYear.input;
    const backwards = wrapped({ ...richYear.input, collections: [...collections].reverse() });
    const rotated = wrapped({ ...richYear.input, collections: [...collections.slice(5), ...collections.slice(0, 5)] });
    expect(backwards).toEqual(rich);
    expect(rotated).toEqual(rich);
    expect(JSON.stringify(backwards)).toBe(JSON.stringify(rich));
  });

  it('tells at most a dozen, opening first and what is next last', () => {
    expect(DEFAULT_LIMIT).toBe(12);
    expect(rich.story).toHaveLength(12);
    expect(rich.story[0].kind).toBe('opening');
    expect(rich.story[rich.story.length - 1].kind).toBe('next');
    expect(rich.candidates.filter(({ chosen }) => chosen).map(({ stat }) => stat.id).sort()).toEqual(rich.story.map(({ id }) => id).sort());
    for (const { reason } of rich.candidates) expect(reason).not.toBe('');
  });

  it.each(PEOPLE.map((person) => [person.id, person] as const))('keeps to the rules for %s', (_id, person) => {
    const { story, candidates } = wrapped(person.input);
    const acts = story.map(({ act }) => ACTS.indexOf(act));
    expect(acts).toEqual([...acts].sort((a, b) => a - b));
    for (const act of ACTS) expect(story.filter((stat) => stat.act === act).length).toBeLessThanOrEqual(ROOM[act]);
    expect(new Set(kinds(story)).size).toBe(story.length);
    expect(new Set(candidates.map(({ stat }) => stat.id)).size).toBe(candidates.length);
    for (const pair of [['months', 'seasons'], ['scores', 'best'], ['notes', 'own-words']]) {
      expect(kinds(story).filter((kind) => pair.includes(kind)).length).toBeLessThanOrEqual(1);
    }
    // Most striking first, among those listed.
    const scores = candidates.map(({ stat }) => stat.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('keeps to a smaller limit, still with both ends', () => {
    const five = wrapped({ ...richYear.input, limit: 5 });
    expect(five.story).toHaveLength(5);
    expect(five.story[0].kind).toBe('opening');
    expect(five.story[4].kind).toBe('next');
    // The three in between are the three most striking that the rules allow.
    expect(five.story.slice(1, 4).every((stat) => rich.story.includes(rich.story.find(({ id }) => id === stat.id)!))).toBe(true);
    expect(wrapped({ ...richYear.input, limit: 0 }).story).toEqual([]);
  });

  it('gives two people two different stories', () => {
    const other = wrapped(anotherPerson.input);
    const [mine, theirs] = [rich.story.map(({ id }) => id), other.story.map(({ id }) => id)];
    expect(theirs).not.toEqual(mine);
    expect(theirs.filter((id) => !mine.includes(id)).length).toBeGreaterThanOrEqual(4);
    expect(new Set([...rich.story, ...other.story].map(({ headline }) => headline)).size).toBeGreaterThanOrEqual(20);
    expect(other.summary.type).toBe('Champion of the great indoors');
    expect(rich.summary.type).toBe('Explorer with a library card');
    // Late at night, on Fridays: true of one of them only.
    expect(get(other, 'time-of-day')!.data).toMatchObject({ mode: 'late', count: 17, total: 20 });
    expect(get(other, 'weekday')!.data).toMatchObject({ mode: 'day', weekday: 4 });
    expect(get(rich, 'time-of-day')).toBeUndefined();
  });
});

describe('words', () => {
  const notesOf = ({ trackers }: WrappedInput): string[] =>
    Object.values(trackers).flatMap((tracker) =>
      Object.values(tracker.entries).flatMap((entry) => [entry.note, ...visitsOf(entry).map(({ note }) => note)]),
    ).filter((note): note is string => Boolean(note));

  it.each(PEOPLE.map((person) => [person.id, person] as const))('says something sound for every stat of %s', (_id, person) => {
    const result = wrapped(person.input);
    for (const { stat } of result.candidates) {
      for (const text of [stat.headline, stat.line, stat.spoken]) {
        expect(text.trim()).not.toBe('');
        expect(text).not.toMatch(/undefined|NaN|null|\[object|Infinity/);
        expect(text).not.toMatch(/\b(tracker|entry|entries|collection|todo)\b/i);
        expect(text).not.toMatch(/ {2}|\.\./);
      }
      expect(stat.headline.charAt(0)).toBe(stat.headline.charAt(0).toUpperCase());
    }
    expect(result.summary.lines[result.summary.lines.length - 1]).toBe('Kept in Bucket List.');
    expect(result.summary.lines.join('\n')).not.toMatch(/undefined|NaN|null/);
  });

  it.each(PEOPLE.map((person) => [person.id, person] as const))('keeps the notes of %s to the one stat made for them', (_id, person) => {
    const notes = notesOf(person.input);
    const result = wrapped(person.input);
    const open = JSON.stringify([result.summary, result.candidates.filter(({ stat }) => stat.kind !== 'own-words')]);
    for (const note of notes) expect(open).not.toContain(note);
    for (const { stat } of result.candidates) expect(stat.private === true).toBe(stat.kind === 'own-words');
  });

  it('quotes the longest note in own-words, marked private', () => {
    expect(notesOf(richYear.input).length).toBeGreaterThan(20);
    const own = get(wrapped(input(byHand())), 'own-words')!;
    expect(own.private).toBe(true);
    expect(own.data).toMatchObject({ note: 'Zebra crossing at the summit cairn, honestly.', words: 7, thing: { itemId: 'fells-0' } });
    expect(own.headline + own.line).not.toContain('Zebra');
  });

  it('uses thousands separators and the period in what it says', () => {
    const rich = wrapped(richYear.input);
    expect(get(rich, 'furthest-apart')!.headline).toMatch(/^\d{1,3}(,\d{3})* km apart$/);
    expect(rich.summary.lines[0]).toMatch(/^My 2026: \d+ things done across \d+ lists\.$/);
    const rolling = wrapped({ ...richYear.input, period: rollingPeriod(NOW, ZONE) });
    expect(get(rolling, 'opening')!.headline).toMatch(/ things in the last twelve months$/);
    expect(get(rolling, 'first-last')!.line).toMatch(/ 2026\./);
    expect(get(rolling, 'next')!.headline).toBe('Next on your lists');
  });
});

describe('periods', () => {
  it('is a calendar year, closed once it is over', () => {
    const open = yearPeriod(2026, NOW, ZONE);
    expect(open).toMatchObject({ label: '2026', year: 2026, closed: false });
    expect(open.to - open.from + 1).toBe(365);
    expect(yearPeriod(2024, NOW, ZONE).to - yearPeriod(2024, NOW, ZONE).from + 1).toBe(366);
    expect(yearPeriod(2025, NOW, ZONE).closed).toBe(true);
    expect(yearPeriod(2026, new Date('2026-12-31T23:59:00.000Z'), ZONE).closed).toBe(false);
    expect(yearPeriod(2026, new Date('2027-01-01T00:00:00.000Z'), ZONE).closed).toBe(true);
  });

  it('is otherwise the 365 days ending today', () => {
    const rolling = rollingPeriod(NOW, ZONE);
    expect(rolling.to - rolling.from + 1).toBe(365);
    expect(rolling).toMatchObject({ label: 'the last twelve months', closed: false });
    expect(rolling.year).toBeUndefined();
    expect(rolling.to).toBe(yearPeriod(2026, NOW, ZONE).to - 1);
  });

  it('lists the years with anything in them, newest first', () => {
    expect(yearsWithTicks(richYear.input.collections, richYear.input.trackers, ZONE)).toEqual([2026, 2025, 2024]);
    expect(yearsWithTicks(emptyYear.input.collections, emptyYear.input.trackers, ZONE)).toEqual([]);
  });

  it('tells a closed year as closed', () => {
    const later = new Date('2027-03-01T12:00:00.000Z');
    const result = wrapped({ ...richYear.input, now: later, period: yearPeriod(2026, later, ZONE) });
    expect(get(result, 'first-last')!.headline).toBe('How it began and how it ended');
    expect(get(result, 'months')!.data.months.every(({ complete }) => complete)).toBe(true);
    expect(get(result, 'next')!.headline).toBe('First up for 2027');
  });
});

describe('badges and awards', () => {
  it('tells those reached in the period, the highest tier of each', () => {
    const unlock = (id: string, refId: string, tier: number, at: string, kind: Unlock['kind'] = 'badge'): Unlock => ({
      id, kind, refId, tier, name: `${refId} ${tier}`, how: '', rarity: 'common' as Unlock['rarity'], at: Date.parse(at), covers: [],
    });
    const result = wrapped({
      ...richYear.input,
      unlocks: [
        unlock('badge:a:1', 'a', 1, '2026-02-01T12:00:00.000Z'),
        unlock('badge:a:2', 'a', 2, '2026-06-01T12:00:00.000Z'),
        unlock('badge:b:1', 'b', 1, '2025-06-01T12:00:00.000Z'),
        unlock('level:4', '4', 1, '2026-06-01T12:00:00.000Z', 'level'),
      ],
    });
    expect(get(result, 'unlocks')!.data.unlocks).toEqual([{ id: 'badge:a:2', kind: 'badge', refId: 'a', tier: 2, name: 'a 2' }]);
    expect(get(wrapped(richYear.input), 'unlocks')).toBeUndefined();
  });
});
