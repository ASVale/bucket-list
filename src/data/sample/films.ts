import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data. Running times are the commonly quoted figures and may differ by
// a minute or two between releases.

/** Who put it on the list. The rest nobody will own up to. */
const pickedBy: Record<string, string> = Object.fromEntries(
  ['paddington-2', 'the-holdovers', 'amelie', 'in-the-mood-for-love', 'portrait-of-a-lady-on-fire', 'when-harry-met-sally', 'my-neighbour-totoro'].map((id) => [id, 'Rachel']),
);

type Row = [id: string, title: string, director: string, year: number, minutes: number, tags: string[]];

const rows: Row[] = [
  ['dune', 'Dune', 'Villeneuve', 2021, 155, ['sci-fi', 'drama']],
  ['past-lives', 'Past Lives', 'Song', 2023, 106, ['romance', 'drama']],
  ['barbie', 'Barbie', 'Gerwig', 2023, 114, ['comedy']],
  ['parasite', 'Parasite', 'Bong', 2019, 132, ['thriller', 'drama']],
  ['paddington-2', 'Paddington 2', 'King', 2017, 104, ['family', 'comedy']],
  ['aftersun', 'Aftersun', 'Wells', 2022, 102, ['drama']],
  ['perfect-days', 'Perfect Days', 'Wenders', 2023, 124, ['drama']],
  ['the-holdovers', 'The Holdovers', 'Payne', 2023, 133, ['comedy', 'drama']],
  ['spirited-away', 'Spirited Away', 'Miyazaki', 2001, 125, ['animation', 'family']],
  ['arrival', 'Arrival', 'Villeneuve', 2016, 116, ['sci-fi', 'drama']],
  ['get-out', 'Get Out', 'Peele', 2017, 104, ['horror', 'thriller']],
  ['moonlight', 'Moonlight', 'Jenkins', 2016, 111, ['drama']],
  ['la-la-land', 'La La Land', 'Chazelle', 2016, 128, ['romance', 'drama']],
  ['amelie', 'Amélie', 'Jeunet', 2001, 122, ['romance', 'comedy']],
  ['the-grand-budapest-hotel', 'The Grand Budapest Hotel', 'Anderson', 2014, 99, ['comedy']],
  ['mad-max-fury-road', 'Mad Max: Fury Road', 'Miller', 2015, 120, ['sci-fi', 'thriller']],
  ['oppenheimer', 'Oppenheimer', 'Nolan', 2023, 180, ['drama', 'thriller']],
  ['everything-everywhere-all-at-once', 'Everything Everywhere All at Once', 'Kwan & Scheinert', 2022, 139, ['sci-fi', 'comedy']],
  ['in-the-mood-for-love', 'In the Mood for Love', 'Wong', 2000, 98, ['romance', 'drama']],
  ['portrait-of-a-lady-on-fire', 'Portrait of a Lady on Fire', 'Sciamma', 2019, 122, ['romance', 'drama']],
  ['alien', 'Alien', 'Scott', 1979, 117, ['sci-fi', 'horror']],
  ['jaws', 'Jaws', 'Spielberg', 1975, 124, ['thriller']],
  ['casablanca', 'Casablanca', 'Curtiz', 1942, 102, ['romance', 'drama']],
  ['some-like-it-hot', 'Some Like It Hot', 'Wilder', 1959, 121, ['comedy', 'romance']],
  ['when-harry-met-sally', 'When Harry Met Sally', 'Reiner', 1989, 96, ['romance', 'comedy']],
  ['hot-fuzz', 'Hot Fuzz', 'Wright', 2007, 121, ['comedy', 'thriller']],
  ['knives-out', 'Knives Out', 'Johnson', 2019, 130, ['comedy', 'thriller']],
  ['my-neighbour-totoro', 'My Neighbour Totoro', 'Miyazaki', 1988, 86, ['animation', 'family']],
  ['free-solo', 'Free Solo', 'Chin & Vasarhelyi', 2018, 100, ['documentary']],
  ['toy-story', 'Toy Story', 'Lasseter', 1995, 81, ['animation', 'family']],
];

export const collection: Collection = {
  id: 'films',
  title: 'Films with Rachel',
  kind: 'queue',
  formId: 'end-credits',
  ranked: true,
  sharedWith: 'Rachel',
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: rows.map(([id, title, director, year, minutes, tags]) => ({
    id,
    title,
    subtitle: director,
    tags,
    facts: { year, minutes, ...(pickedBy[id] && { pickedBy: pickedBy[id] }) },
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'past-lives', doneAt: '2024-09-07T21:10:00.000Z', sentiment: 'loved', note: 'Neither of us spoke on the walk home.' },
    { itemId: 'parasite', doneAt: '2024-02-17T20:45:00.000Z', sentiment: 'loved' },
    { itemId: 'spirited-away', doneAt: '2025-01-04T18:00:00.000Z', sentiment: 'loved' },
    { itemId: 'dune', doneAt: '2024-03-09T19:30:00.000Z', sentiment: 'loved', note: 'Rachel wants the sandworm on a mug.' },
    { itemId: 'the-grand-budapest-hotel', doneAt: '2025-05-23T20:00:00.000Z', sentiment: 'liked' },
    { itemId: 'barbie', doneAt: '2024-07-21T17:15:00.000Z', sentiment: 'liked', note: 'Wore pink. No regrets.' },
    { itemId: 'knives-out', doneAt: '2025-11-15T21:00:00.000Z', sentiment: 'liked' },
    { itemId: 'oppenheimer', doneAt: '2026-01-31T19:00:00.000Z', sentiment: 'meh', note: 'Very long. Very loud.' },
    { itemId: 'arrival', doneAt: '2026-03-14T20:30:00.000Z' },
    { itemId: 'hot-fuzz', doneAt: '2026-06-06T21:20:00.000Z' },
    { itemId: 'jaws', doneAt: '2026-08-28T20:15:00.000Z' },
    { itemId: 'la-la-land', doneAt: '2026-11-20T21:40:00.000Z' },
  ],
  queueFirst: ['paddington-2', 'aftersun', 'perfect-days', 'the-holdovers'],
};
