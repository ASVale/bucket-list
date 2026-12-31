/**
 * People to try Wrapped on: for the tests here, and for the page that shows
 * every card. All of it is made up. Each is a whole `WrappedInput`, so
 * `wrapped(person.input)` is all it takes.
 */
import { sampleCollections, sampleSeeds } from '../../../data/sample';
import { asExample } from '../../mine';
import { createTracker, type SeedDone } from '../../tracker';
import type { Collection, CollectionId, Item, Tracker } from '../../types';
import { yearPeriod } from '../period';
import type { WrappedInput } from '../types';

export const ZONE = 'Europe/London';
export const NOW = new Date('2026-12-30T12:00:00.000Z');
export const YEAR = 2026;

export interface Person {
  id: 'emptyYear' | 'oneTick' | 'thinYear' | 'richYear' | 'anotherPerson';
  /** Who this is, for the page that lists them. */
  about: string;
  input: WrappedInput;
}

const person = (id: Person['id'], about: string, pairs: [Collection, Tracker][]): Person => ({
  id,
  about,
  input: {
    period: yearPeriod(YEAR, NOW, ZONE),
    collections: pairs.map(([collection]) => collection),
    trackers: Object.fromEntries(pairs.map(([collection, tracker]) => [collection.id, tracker])) as Record<CollectionId, Tracker>,
    now: NOW,
    timeZone: ZONE,
  },
});

/** The example lists as the app ships them. The due dates are left off: they follow the clock. */
const samples = (own: boolean): [Collection, Tracker][] =>
  sampleCollections.map((collection) => {
    const { done, queueFirst } = sampleSeeds[collection.id];
    const tracker = createTracker(collection, { done, queueFirst });
    return [collection, own ? tracker : asExample(tracker)];
  });

const fells = sampleCollections.find(({ id }) => id === 'fells')!;
const fellsWith = (done: SeedDone[]): [Collection, Tracker] => [
  fells,
  createTracker(fells, { done, queueFirst: ['scafell-pike', 'great-gable'] }),
];

/** A new install: every example list, nothing of the person's own. */
export const emptyYear = person('emptyYear', 'Has the example lists and has not ticked anything yet.', samples(false));

/** The examples, and one fell climbed. */
export const oneTick = person('oneTick', 'One thing all year: a fell in August.', [
  ...samples(false).filter(([{ id }]) => id !== 'fells'),
  fellsWith([{ itemId: 'catbells', doneAt: '2026-08-09T11:20:00.000Z', sentiment: 'loved', note: 'First one. Sat at the top for an hour.' }]),
]);

/** Three things, all on one list. */
export const thinYear = person('thinYear', 'Three fells between May and October, and nothing else.', [
  fellsWith([
    { itemId: 'catbells', doneAt: '2026-05-16T11:20:00.000Z', sentiment: 'loved', note: 'Sat at the top for an hour with a flask.' },
    { itemId: 'latrigg', doneAt: '2026-07-04T15:00:00.000Z', sentiment: 'liked' },
    { itemId: 'helvellyn', doneAt: '2026-10-10T12:40:00.000Z' },
  ]),
]);

/** The fourteen example lists, counted as the person's own doing. */
export const richYear = person('richYear', 'The example lists with their history counted as their own.', samples(true));

type Row = [id: string, title: string, facts: Item['facts'], doneAt?: string, sentiment?: SeedDone['sentiment'], note?: string];

function list(
  about: Pick<Collection, 'id' | 'title' | 'formId' | 'wording'> & Partial<Collection>,
  rows: Row[],
  places: Record<string, [lat: number, lng: number]> = {},
): [Collection, Tracker] {
  const collection: Collection = {
    kind: 'queue',
    ranked: true,
    ...about,
    items: rows.map(([id, title, facts]) => ({
      id,
      title,
      ...(facts ? { facts } : {}),
      ...(places[id] ? { lat: places[id][0], lng: places[id][1] } : {}),
    })),
  };
  const done = rows.flatMap(([itemId, , , doneAt, sentiment, note]): SeedDone[] => (doneAt ? [{ itemId, doneAt, sentiment, note }] : []));
  return [collection, createTracker(collection, { done })];
}

/**
 * Somebody else entirely: reads and watches late at night, mostly on Fridays,
 * mostly in November, and hardly leaves the house.
 */
export const anotherPerson = person('anotherPerson', 'Books and films late at night, a busy November, three pubs.', [
  list({ id: 'night-books', title: 'Bedside pile', formId: 'bedside-books', wording: { done: 'read', todo: 'to read', noun: 'book' } }, [
    ['bleak-house', 'Bleak House', { year: 1853, pages: 1017 }, '2026-01-09T23:40:00.000Z', 'loved', 'Fog on every page and I would not lose one of them.'],
    ['the-secret-history', 'The Secret History', { year: 1992, pages: 629 }, '2026-02-13T23:55:00.000Z', 'loved'],
    ['piranesi', 'Piranesi', { year: 2020, pages: 272 }, '2026-03-06T22:50:00.000Z', 'loved', 'Read it twice in a week.'],
    ['stoner', 'Stoner', { year: 1965, pages: 288 }, '2026-04-17T22:15:00.000Z', 'liked'],
    ['the-leopard', 'The Leopard', { year: 1958, pages: 320 }, '2026-06-19T22:30:00.000Z', 'liked'],
    ['jane-eyre', 'Jane Eyre', { year: 1847, pages: 532 }, '2026-09-25T22:05:00.000Z', 'liked'],
    ['the-mirror-and-the-light', 'The Mirror and the Light', { year: 2020, pages: 912 }, '2026-11-06T23:10:00.000Z', 'loved'],
    ['small-things-like-these', 'Small Things Like These', { year: 2021, pages: 116 }, '2026-11-13T21:20:00.000Z', 'loved'],
    ['the-bell-jar', 'The Bell Jar', { year: 1963, pages: 244 }, '2026-11-27T23:30:00.000Z', 'meh', 'Not the week for it.'],
    ['middlemarch', 'Middlemarch', { year: 1871, pages: 880 }],
    ['wolf-hall', 'Wolf Hall', { year: 2009, pages: 672 }],
    ['the-waves', 'The Waves', { year: 1931, pages: 228 }],
  ]),
  list({ id: 'late-films', title: 'Late films', formId: 'end-credits', wording: { done: 'watched', todo: 'to watch', noun: 'film' } }, [
    ['seven-samurai', 'Seven Samurai', { year: 1954, minutes: 207 }, '2026-01-16T23:50:00.000Z', 'loved'],
    ['the-third-man', 'The Third Man', { year: 1949, minutes: 104 }, '2026-02-20T22:40:00.000Z', 'loved', 'The zither stayed in my head for days.'],
    ['alien', 'Alien', { year: 1979, minutes: 117 }, '2026-05-01T23:15:00.000Z', 'liked'],
    ['in-the-mood-for-love', 'In the Mood for Love', { year: 2000, minutes: 98 }, '2026-07-10T22:20:00.000Z', 'loved'],
    ['heat', 'Heat', { year: 1995, minutes: 170 }, '2026-10-30T23:45:00.000Z', 'liked'],
    ['the-apartment', 'The Apartment', { year: 1960, minutes: 125 }, '2026-11-07T22:00:00.000Z', 'loved'],
    ['aftersun', 'Aftersun', { year: 2022, minutes: 102 }, '2026-11-20T22:35:00.000Z', 'liked'],
    ['paris-texas', 'Paris, Texas', { year: 1984, minutes: 145 }, '2026-11-28T00:20:00.000Z', 'meh'],
    ['stalker', 'Stalker', { year: 1979, minutes: 162 }],
    ['ran', 'Ran', { year: 1985, minutes: 162 }],
  ]),
  list(
    { id: 'locals', title: 'Pubs within a walk', formId: 'beer-mats', kind: 'set', wording: { done: 'visited', todo: 'to visit', noun: 'pub' } },
    [
      ['the-compass', 'The Compass', undefined, '2026-03-21T19:30:00.000Z', 'liked'],
      ['the-old-ship', 'The Old Ship', undefined, '2026-08-08T18:10:00.000Z'],
      ['the-wheatsheaf', 'The Wheatsheaf', undefined, '2026-12-19T17:45:00.000Z', 'liked'],
      ['the-plough', 'The Plough', undefined],
      ['the-anchor-tap', 'The Anchor Tap', undefined],
    ],
    {
      'the-compass': [53.4012, -1.4701],
      'the-old-ship': [53.3921, -1.4598],
      'the-wheatsheaf': [53.4085, -1.4822],
      'the-plough': [53.397, -1.49],
      'the-anchor-tap': [53.388, -1.47],
    },
  ),
]);

export const PEOPLE: readonly Person[] = [emptyYear, oneTick, thinYear, richYear, anotherPerson];
