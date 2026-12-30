// Heights and areas checked against the park authorities' own pages and Wikipedia's
// national parks table, 30 December 2026. The one not confirmed at a primary source is
// the New Forest's highest point: Pipers Wait, 129 m is often given, and so are others.

import type { ItemView } from '@/core';

import { spotOf, type Spot } from './place';
import { sheet, type Nest } from './sheet';

/**
 * What a mapmaker would write about each of the fifteen: its highest ground, its
 * size, the town to start from, and where its name goes on the sheet. Heights
 * are the commonly published ones, in metres; areas are to the nearest 5 km².
 * The places are near enough for a sheet of the whole country, not for walking.
 */
export interface Lore {
  /** The name as lettered on the sheet, when it is too long to letter whole. */
  letter?: string;
  high: string;
  metres: number;
  /** Where the highest ground is. */
  at: [lat: number, lng: number];
  km2: number;
  town: [name: string, lat: number, lng: number];
  /** Pencilled beside it by whoever had the sheet last. */
  aside: string;
  /** Where the name starts (l), ends (r) or has its middle (c) on the whole sheet. */
  name: [lat: number, lng: number, 'l' | 'r' | 'c'];
}

export const LORE: Record<string, Lore> = {
  'cairngorms': { high: 'Ben Macdui', metres: 1309, at: [57.07, -3.669], km2: 4530, town: ['Aviemore', 57.19, -3.83], aside: 'reindeer, genuinely', name: [56.7, -2.02, 'l'] },
  'loch-lomond-and-the-trossachs': { letter: 'Loch Lomond & the Trossachs', high: 'Ben More', metres: 1174, at: [56.386, -4.541], km2: 1865, town: ['Callander', 56.244, -4.215], aside: 'midges, May to September', name: [56.09, -2.2, 'l'] },
  'northumberland': { high: 'The Cheviot', metres: 815, at: [55.478, -2.145], km2: 1050, town: ['Rothbury', 55.31, -1.91], aside: 'mostly sky', name: [55.27, -1.33, 'l'] },
  'lake-district': { high: 'Scafell Pike', metres: 978, at: [54.454, -3.212], km2: 2360, town: ['Keswick', 54.60, -3.135], aside: 'bring a coat', name: [54.53, -3.75, 'r'] },
  'yorkshire-dales': { high: 'Whernside', metres: 736, at: [54.228, -2.403], km2: 2180, town: ['Grassington', 54.07, -1.999], aside: 'five thousand miles of wall', name: [53.84, -2.35, 'c'] },
  'north-york-moors': { high: 'Urra Moor', metres: 454, at: [54.407, -1.09], km2: 1435, town: ['Helmsley', 54.246, -1.06], aside: 'go when the heather is out', name: [54.6, -0.32, 'l'] },
  'peak-district': { high: 'Kinder Scout', metres: 636, at: [53.385, -1.876], km2: 1435, town: ['Bakewell', 53.213, -1.675], aside: 'trespassed upon, 1932', name: [53.24, -1.42, 'l'] },
  'the-broads': { high: 'none to speak of', metres: 0, at: [52.68, 1.53], km2: 305, town: ['Wroxham', 52.70, 1.41], aside: 'bring a boat', name: [53.08, 1.5, 'c'] },
  'eryri': { letter: 'Eryri', high: 'Yr Wyddfa', metres: 1085, at: [53.068, -4.076], km2: 2130, town: ['Betws-y-Coed', 53.093, -3.805], aside: 'mind the train at the top', name: [52.56, -4.4, 'r'] },
  'pembrokeshire-coast': { high: 'Foel Cwmcerwyn', metres: 536, at: [51.946, -4.775], km2: 620, town: ['St Davids', 51.881, -5.266], aside: 'puffins till July', name: [51.42, -5.0, 'c'] },
  'bannau-brycheiniog': { letter: 'Bannau Brycheiniog', high: 'Pen y Fan', metres: 886, at: [51.884, -3.436], km2: 1345, town: ['Brecon', 51.947, -3.391], aside: 'the other beacons', name: [52.02, -2.62, 'l'] },
  'exmoor': { high: 'Dunkery Beacon', metres: 519, at: [51.162, -3.587], km2: 695, town: ['Dulverton', 51.04, -3.55], aside: 'a Beast, allegedly', name: [51.3, -2.95, 'l'] },
  'dartmoor': { high: 'High Willhays', metres: 621, at: [50.685, -4.011], km2: 955, town: ['Princetown', 50.545, -3.993], aside: 'if it is foggy, stay put', name: [50.07, -3.75, 'c'] },
  'new-forest': { high: 'Pipers Wait', metres: 129, at: [50.945, -1.665], km2: 565, town: ['Lyndhurst', 50.873, -1.577], aside: 'ponies have right of way', name: [50.36, -1.5, 'c'] },
  'south-downs': { high: 'Blackdown', metres: 280, at: [51.058, -0.69], km2: 1625, town: ['Lewes', 50.875, 0.009], aside: 'chalk, mostly', name: [51.46, -0.85, 'c'] },
};

/** Something on the sheet: a thing on the list, its hills, and where. */
export interface Site {
  item: ItemView;
  nest: Nest;
  /** Its middle, in units. */
  spot: Spot;
  lore?: Lore;
  name: string;
  /** Where the name goes on the whole sheet, from its middle. */
  label?: { x: number; y: number; from: 'l' | 'r' | 'c' };
  /** Hills of no particular place: drawn at one size, like a pin. */
  plain: boolean;
  seed: number;
}

export function seedOf(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

const TURN = Math.PI * (3 - Math.sqrt(5));
/** The title without what is in brackets: long names are lettered short. */
export const plainly = (title: string) => title.replace(/\s*\([^)]*\)\s*$/, '');
/** No longer than a mapmaker would letter it. The index has it whole. */
const lettered = (title: string) => {
  const name = plainly(title);
  return name.length <= 26 ? name : `${name.slice(0, 24).replace(/\s+\S*$/, '')}…`;
};

/** Two that go by both their names in the ready-made list, so have another id there. */
const ALSO: Record<string, string> = {
  'eryri-snowdonia': 'eryri',
  'bannau-brycheiniog-brecon-beacons': 'bannau-brycheiniog',
};
/** Which of the fifteen a thing is, by its id. */
export function parkOf(itemId: string): string | undefined {
  const id = Object.hasOwn(ALSO, itemId) ? ALSO[itemId] : itemId;
  return Object.hasOwn(LORE, id) ? id : undefined;
}

/** Everything that has a place on the sheet. Things in the same spot stand round it instead of on it. */
export function sitesOf(items: readonly ItemView[], onSheet: (item: ItemView) => boolean): Site[] {
  const crowd = new Map<string, number>();
  return items.flatMap((item): Site[] => {
    if (!onSheet(item)) return [];
    const seed = seedOf(item.id);
    const id = parkOf(item.id);
    if (id) {
      const nest = sheet.nests[id];
      const lore = LORE[id];
      const spot = { x: nest.c[0], y: nest.c[1] };
      const at = spotOf(lore.name[0], lore.name[1]);
      return [{ item, nest, lore, spot, seed, plain: false, name: lore.letter ?? lettered(item.title), label: { x: at.x - spot.x, y: at.y - spot.y, from: lore.name[2] } }];
    }
    const spot = spotOf(item.lat!, item.lng!);
    const key = `${Math.round(spot.x / 100)},${Math.round(spot.y / 100)}`;
    const before = crowd.get(key) ?? 0;
    crowd.set(key, before + 1);
    const out = Math.sqrt(before) * 1500;
    const nest = sheet.hills[seed % sheet.hills.length];
    return [{ item, nest, seed, plain: true, name: lettered(item.title), spot: { x: spot.x + Math.cos(before * TURN) * out, y: spot.y + Math.sin(before * TURN) * out } }];
  });
}

/** Half the size of a hill of no particular place, in units. */
export const HILL = 480;

/** Towns to find your way by. `rank` 1 is on the sheet sooner. */
export const TOWNS: readonly [name: string, lat: number, lng: number, rank: 1 | 2][] = [
  ['London', 51.507, -0.128, 1], ['Edinburgh', 55.953, -3.19, 1], ['Cardiff', 51.48, -3.18, 2], ['Glasgow', 55.861, -4.25, 2],
  ['Manchester', 53.48, -2.243, 1], ['Birmingham', 52.486, -1.89, 1], ['Newcastle', 54.978, -1.613, 1], ['Bristol', 51.454, -2.59, 1],
  ['York', 53.96, -1.082, 2], ['Inverness', 57.478, -4.225, 1], ['Plymouth', 50.376, -4.143, 1], ['Norwich', 52.629, 1.293, 1],
  ['Aberdeen', 57.149, -2.098, 1], ['Belfast', 54.597, -5.93, 1], ['Dublin', 53.35, -6.26, 1], ['Aberystwyth', 52.415, -4.083, 2],
  ['Carlisle', 54.895, -2.934, 2], ['Exeter', 50.722, -3.533, 2], ['Southampton', 50.905, -1.404, 2], ['Brighton', 50.822, -0.137, 2],
  ['Sheffield', 53.381, -1.47, 2], ['Leeds', 53.80, -1.549, 2], ['Perth', 56.395, -3.43, 2], ['Whitby', 54.486, -0.613, 2],
  ['Great Yarmouth', 52.606, 1.729, 2], ['Caernarfon', 53.139, -4.276, 2], ['Penrith', 54.664, -2.753, 2], ['Swansea', 51.621, -3.944, 2],
];
