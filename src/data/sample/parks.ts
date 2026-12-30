import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data: the fifteen UK National Parks. `year` is the year of designation
// as commonly quoted (the Broads has its own equivalent status, from 1989).
// Coordinates are approximate centres (2 d.p.), not surveyed. Colours are
// decorative.

type Nation = 'England' | 'Wales' | 'Scotland';
type Row = [id: string, title: string, nation: Nation, year: number, lat: number, lng: number, colour: string, short: string];

const rows: Row[] = [
  ['peak-district', 'Peak District', 'England', 1951, 53.35, -1.83, '#6B7F3A', 'Peaks'],
  ['lake-district', 'Lake District', 'England', 1951, 54.5, -3.1, '#3F6E8C', 'Lakes'],
  ['dartmoor', 'Dartmoor', 'England', 1951, 50.57, -3.92, '#8A6A3B', 'Dartmoor'],
  ['north-york-moors', 'North York Moors', 'England', 1952, 54.37, -0.89, '#7A4E78', 'N York Moors'],
  ['yorkshire-dales', 'Yorkshire Dales', 'England', 1954, 54.23, -2.16, '#4F7A4A', 'The Dales'],
  ['exmoor', 'Exmoor', 'England', 1954, 51.14, -3.66, '#9A5B33', 'Exmoor'],
  ['northumberland', 'Northumberland', 'England', 1956, 55.3, -2.22, '#56656E', 'Northumb.'],
  ['the-broads', 'The Broads', 'England', 1989, 52.62, 1.57, '#3B8289', 'Broads'],
  ['new-forest', 'New Forest', 'England', 2005, 50.87, -1.63, '#2F5E3E', 'New Forest'],
  ['south-downs', 'South Downs', 'England', 2010, 50.97, -0.75, '#93933E', 'South Downs'],
  ['eryri', 'Eryri (Snowdonia)', 'Wales', 1951, 52.9, -3.9, '#44546A', 'Eryri'],
  ['pembrokeshire-coast', 'Pembrokeshire Coast', 'Wales', 1952, 51.84, -5.05, '#1F7A8C', 'Pembrokeshire'],
  ['bannau-brycheiniog', 'Bannau Brycheiniog (Brecon Beacons)', 'Wales', 1957, 51.88, -3.43, '#7B3F32', 'Bannau'],
  ['loch-lomond-and-the-trossachs', 'Loch Lomond and The Trossachs', 'Scotland', 2002, 56.25, -4.62, '#2D5C7F', 'Trossachs'],
  ['cairngorms', 'Cairngorms', 'Scotland', 2003, 57.08, -3.67, '#5B4A6E', 'Cairngorms'],
];

export const collection: Collection = {
  id: 'parks',
  title: 'UK National Parks',
  kind: 'set',
  formId: 'contour-map',
  ranked: false,
  wording: { done: 'visited', todo: 'to visit', noun: 'park' },
  items: rows.map(([id, title, group, year, lat, lng, colour, short]) => ({
    id,
    title,
    group,
    facts: { year, colour, short },
    lat,
    lng,
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'lake-district', doneAt: '2024-05-27T15:00:00.000Z', sentiment: 'loved', note: 'Up Catbells in a gale.' },
    { itemId: 'pembrokeshire-coast', doneAt: '2025-08-20T14:00:00.000Z', sentiment: 'loved', note: 'Puffins, and chips on the harbour wall.' },
    { itemId: 'peak-district', doneAt: '2024-09-15T13:00:00.000Z', sentiment: 'liked' },
    { itemId: 'south-downs', doneAt: '2025-04-13T12:30:00.000Z', sentiment: 'liked' },
    { itemId: 'new-forest', doneAt: '2026-05-04T11:00:00.000Z', sentiment: 'liked' },
    { itemId: 'dartmoor', doneAt: '2026-10-17T13:45:00.000Z' },
  ],
  queueFirst: ['north-york-moors', 'eryri', 'yorkshire-dales', 'cairngorms'],
};
