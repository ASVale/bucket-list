import type { ItemView } from '@/core';

import { HEIGHT_STEP_M, metresOf, type Place, type Range } from './model';

/**
 * Hills for things that have no ground of their own: every thing on a list
 * that is not the Lake District fells, and anything a person adds to that one.
 * Each is made from its name, so it is the same hill tomorrow; its height is
 * the thing's own when it has one. These are not real places and nothing says
 * they are.
 */

/** A number from 0 to 1 out of a piece of text, and the same one every time. */
export function chance(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Smooth wandering between whole numbers, for ground that is not dead level. */
function wander(at: number, seed: number): number {
  const low = Math.floor(at);
  const t = at - low;
  const ease = t * t * (3 - 2 * t);
  const a = chance(String(low), seed);
  const b = chance(String(low + 1), seed);
  return a + (b - a) * ease;
}

const BANDS = 14;
/** Bands that carry hills; the first and the last two are foothills and far country. */
const ROWS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Columns between one hill and the next on the same ridge. */
const APART = 30;
const MARGIN = 34;

/** As high as a top can be drawn. Where a list goes higher, all of it is drawn smaller, so that the tallest still is. */
const TALLEST = 1000;

const heightOf = (item: ItemView, scale: number): number => {
  const known = metresOf(item);
  if (known) return known * scale;
  return 330 + Math.round(chance(item.id, 7) * 520);
};

/**
 * One hill's own profile, 0 to 1, `t` running from -1 to 1 across its foot.
 * Pikes, domes, whalebacks and tops with a shoulder, as the name falls out.
 */
function profile(t: number, id: string): number {
  const lean = (chance(id, 1) - 0.5) * 0.5;
  // Wider on one side than the other.
  const u = t < lean ? (t - lean) / (1 + lean) : (t - lean) / (1 - lean);
  const sharp = 1.05 + chance(id, 2) * 1.5;
  const body = Math.max(0, 1 - Math.abs(u) ** sharp) ** (0.9 + chance(id, 3) * 0.8);
  // A second top or a shoulder.
  const at = (chance(id, 4) - 0.5) * 1.1;
  const span = 0.16 + chance(id, 5) * 0.2;
  const shoulder = (0.35 + chance(id, 6) * 0.5) * Math.max(0, 1 - ((t - at) / span) ** 2);
  return Math.max(body, shoulder * Math.max(0, 1 - Math.abs(t)) ** 0.6);
}

export function invented(items: readonly ItemView[], seed: string): Range {
  // Area by area: things of one group stand together, in the order the groups first appear.
  const order = new Map<string, number>();
  for (const item of items) if (!order.has(item.group ?? '')) order.set(item.group ?? '', order.size);
  const sorted = [...items].sort((a, b) => order.get(a.group ?? '')! - order.get(b.group ?? '')!);

  // A short list is spread along its ridges too, and not stood one behind another in a heap.
  const full = Math.max(1, Math.ceil(sorted.length / ROWS.length));
  const slots = Math.max(full, Math.min(4, Math.ceil(sorted.length / 3)));
  const each = slots === full ? ROWS.length : Math.ceil(sorted.length / slots);
  const step = Math.floor(ROWS.length / each);
  const columns = Math.max(150, MARGIN * 2 + slots * APART);
  const from = (columns - slots * APART) / 2;
  const metres = Array.from({ length: BANDS }, () => new Float32Array(columns));

  // The lie of the land before any hill stands on it.
  const salt = Math.floor(chance(seed) * 1000);
  for (let band = 0; band < BANDS; band++) {
    for (let column = 0; column < columns; column++) {
      const roll = wander(column / 17, salt + band * 31) * 150 + wander(column / 5.3, salt + band * 57 + 9) * 46;
      const edge = Math.min(1, column / MARGIN, (columns - 1 - column) / MARGIN);
      const far = band >= BANDS - 2 ? 1.6 : 1;
      metres[band][column] = 24 + roll * far * (0.25 + 0.75 * edge * edge);
    }
  }

  const scale = Math.min(1, TALLEST / Math.max(1, ...sorted.map((item) => metresOf(item) ?? 0)));
  const places: Record<string, Place> = {};
  sorted.forEach((item, index) => {
    const slot = Math.floor(index / each);
    // Not a staircase from front to back: each slot deals its rows out in its own order.
    const turn = ((index % each) * step + Math.floor(chance(String(slot), salt) * ROWS.length) * 3 + slot * 7) % ROWS.length;
    const band = ROWS[turn];
    const centre = Math.round(from + slot * APART + APART / 2 + (chance(item.id, 11) - 0.5) * APART * 0.55);
    const height = heightOf(item, scale);
    const half = Math.round(9 + chance(item.id, 12) * 6 + height / 130);
    // Its own highest point, whatever its neighbours on the ridge are doing: two things never share a top.
    let top = 0;
    let topAt = centre;
    for (let column = Math.max(0, centre - half); column <= Math.min(columns - 1, centre + half); column++) {
      const t = (column - centre) / half;
      const crag = 1 + (wander(column / 1.7, salt + index) - 0.5) * 0.09;
      const here = height * profile(t, item.id) * crag;
      if (here > metres[band][column]) metres[band][column] = here;
      if (here > top) {
        top = here;
        topAt = column;
      }
    }
    // The top is where the thing is, and as high as the thing is.
    metres[band][topAt] = Math.max(metres[band][topAt], height);
    places[item.id] = { band, column: topAt, heightM: Math.round(metres[band][topAt]) };
  });

  const ridges = metres.map((row) => Uint8Array.from(row, (value) => Math.min(255, Math.round(value / HEIGHT_STEP_M))));
  return {
    key: `made-${seed}-${sorted.length}-${sorted[0]?.id ?? ''}-${sorted.at(-1)?.id ?? ''}`,
    direction: null,
    columns,
    bands: BANDS,
    ridges,
    places,
    inventedFrom: 0,
  };
}
