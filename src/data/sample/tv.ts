import type { TrackerSeed } from '@/core/tracker';
import type { Collection, Item } from '@/core/types';

// Sample data. `year` is the year first aired. `seasons` counts series as known
// when this was written: ongoing programmes may have more, and it is left out
// where the current count is not certain. Specials are not counted. Colours are
// decorative.

type Genre = 'Drama' | 'Crime' | 'Comedy' | 'Science fiction and fantasy' | 'Documentary';
type Row = [id: string, title: string, genre: Genre, year: number, seasons: number | null, colour: string];

const rows: Row[] = [
  ['slow-horses', 'Slow Horses', 'Crime', 2022, null, '#5A5F4A'],
  ['severance', 'Severance', 'Science fiction and fantasy', 2022, 2, '#1F5C6B'],
  ['the-wire', 'The Wire', 'Crime', 2002, 5, '#3A3A3A'],
  ['the-sopranos', 'The Sopranos', 'Crime', 1999, 6, '#6E1F1F'],
  ['breaking-bad', 'Breaking Bad', 'Crime', 2008, 5, '#3F6B3A'],
  ['line-of-duty', 'Line of Duty', 'Crime', 2012, 6, '#1D3A6E'],
  ['happy-valley', 'Happy Valley', 'Crime', 2014, 3, '#4E6472'],
  ['broadchurch', 'Broadchurch', 'Crime', 2013, 3, '#B07B3C'],
  ['peaky-blinders', 'Peaky Blinders', 'Crime', 2013, 6, '#2B2B30'],
  ['mad-men', 'Mad Men', 'Drama', 2007, 7, '#A3162A'],
  ['succession', 'Succession', 'Drama', 2018, 4, '#14213D'],
  ['the-crown', 'The Crown', 'Drama', 2016, 6, '#5B2A6E'],
  ['chernobyl', 'Chernobyl', 'Drama', 2019, 1, '#6B7B4F'],
  ['the-bear', 'The Bear', 'Drama', 2022, 5, '#1E4F8A'],
  ['band-of-brothers', 'Band of Brothers', 'Drama', 2001, 1, '#5E5A3C'],
  ['fleabag', 'Fleabag', 'Comedy', 2016, 2, '#C2452D'],
  ['fawlty-towers', 'Fawlty Towers', 'Comedy', 1975, 2, '#8A6D3B'],
  ['blackadder', 'Blackadder', 'Comedy', 1983, 4, '#3D2C4A'],
  ['the-office-uk', 'The Office (UK)', 'Comedy', 2001, 2, '#7D8A93'],
  ['derry-girls', 'Derry Girls', 'Comedy', 2018, 3, '#1F7A4D'],
  ['detectorists', 'Detectorists', 'Comedy', 2014, 3, '#8C8A3A'],
  ['schitts-creek', "Schitt's Creek", 'Comedy', 2015, 6, '#C99A2E'],
  ['stranger-things', 'Stranger Things', 'Science fiction and fantasy', 2016, 5, '#8B1010'],
  ['andor', 'Andor', 'Science fiction and fantasy', 2022, 2, '#A9642B'],
  ['planet-earth', 'Planet Earth', 'Documentary', 2006, null, '#1C6E8C'],
  ['blue-planet-ii', 'Blue Planet II', 'Documentary', 2017, 1, '#0B4F7A'],
];

const items: Item[] = rows.map(([id, title, group, year, seasons, colour]) => {
  const item: Item = { id, title, group, facts: { year, colour } };
  if (seasons !== null) item.facts!.seasons = seasons;
  return item;
});

export const collection: Collection = {
  id: 'tv',
  title: 'Series to watch',
  kind: 'queue',
  formId: 'tape-shelf',
  ranked: true,
  sharedWith: 'Rachel',
  wording: { done: 'watched', todo: 'to watch', noun: 'series' },
  items,
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'fleabag', doneAt: '2024-03-10T22:00:00.000Z', sentiment: 'loved', note: 'Finished it in one sitting.' },
    { itemId: 'chernobyl', doneAt: '2024-07-14T21:30:00.000Z', sentiment: 'loved' },
    { itemId: 'detectorists', doneAt: '2025-05-05T20:45:00.000Z', sentiment: 'loved', note: 'The gentlest thing on telly.' },
    { itemId: 'succession', doneAt: '2026-04-19T22:15:00.000Z', sentiment: 'loved' },
    { itemId: 'derry-girls', doneAt: '2024-11-23T21:00:00.000Z', sentiment: 'liked' },
    { itemId: 'happy-valley', doneAt: '2025-01-26T22:00:00.000Z', sentiment: 'liked' },
    { itemId: 'broadchurch', doneAt: '2025-09-28T21:40:00.000Z', sentiment: 'liked' },
    { itemId: 'the-crown', doneAt: '2026-02-01T22:30:00.000Z', sentiment: 'meh', note: 'Ran out of puff near the end.' },
    { itemId: 'blue-planet-ii', doneAt: '2026-08-16T19:00:00.000Z' },
    { itemId: 'stranger-things', doneAt: '2026-10-31T23:00:00.000Z' },
  ],
  queueFirst: ['slow-horses', 'severance'],
};
