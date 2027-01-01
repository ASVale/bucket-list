import type { ItemView } from '@/core';
import { BAND_M, COLUMN_M, HEIGHT_STEP_M, type Direction, type View } from '@/data/terrain/lakes';

/**
 * The ground the skyline is drawn from, whatever the list: ridge lines one
 * behind another, nearest first, and where on them each thing stands.
 *
 * For the Lake District fells the ridges are the land itself (Ordnance Survey
 * heights, `src/data/terrain/lakes`). Anything with no place there, and every
 * thing on a list about something else, is given a hill of its own that is made
 * up from its name (`invented.ts`), so that it has the same shape every time.
 */
export interface Place {
  band: number;
  column: number;
  /** Of the ground as it is drawn, which may be a few metres off what was surveyed. */
  heightM: number;
}

export interface Range {
  /** Changes when the ground does: paths are built once for each. */
  key: string;
  /** The way the viewer looks, when the ground is the real thing. */
  direction: Direction | null;
  columns: number;
  bands: number;
  /** Nearest first; each `columns` long, viewer's left to right; metres = value x HEIGHT_STEP_M. */
  ridges: Uint8Array[];
  places: Record<string, Place>;
  /** Columns from here on are made up: "further afield". Equal to `columns` when none are. */
  inventedFrom: number;
}

export { BAND_M, COLUMN_M, HEIGHT_STEP_M };

/** The top of the range, for the eye's sake, is drawn this many times its true height. See the report: 2. */
export const EXAGGERATION = 2;

/** Metres across the whole range. */
export const widthOf = (range: Range) => range.columns * COLUMN_M;
/** How far back a band stands. */
export const depthOf = (band: number) => (band + 0.5) * BAND_M;
export const acrossOf = (column: number) => (column + 0.5) * COLUMN_M;

export const heightAt = (range: Range, band: number, column: number): number => {
  const ridge = range.ridges[Math.max(0, Math.min(range.bands - 1, band))];
  const at = Math.max(0, Math.min(range.columns - 1, column));
  const low = Math.floor(at);
  const high = Math.min(range.columns - 1, low + 1);
  return (ridge[low] + (ridge[high] - ridge[low]) * (at - low)) * HEIGHT_STEP_M;
};

/** Edges of the survey are let down to the plain, so the land does not end in a cliff. */
const TAPER = 14;
/** The plain, in steps of height. */
const FLOOR = 6;

/** The real district from one side, as it was surveyed. */
export function surveyed(view: View): Range {
  const lowered = (height: number, t: number) => {
    const ease = t * t * (3 - 2 * t);
    return Math.min(height, Math.round(FLOOR + (height - FLOOR) * ease));
  };
  const ridges = view.ridges.map((ridge) => {
    const out = new Uint8Array(ridge);
    for (let i = 0; i < TAPER; i++) {
      const j = out.length - 1 - i;
      out[i] = lowered(out[i], i / TAPER);
      out[j] = lowered(out[j], i / TAPER);
    }
    return out;
  });
  // A band is 1.5 km of ground seen edge-on, so its ridge is the highest thing in that depth, and a top that
  // stands behind a higher shoulder of the same band is under the line. What is drawn on a top, the ring round
  // it, its name and where a finger finds it all go by the line as it is drawn. (Its true height is the list's to say.)
  const places: Record<string, Place> = {};
  for (const [id, place] of Object.entries(view.fells)) {
    const column = Math.min(view.columns - 1, Math.max(0, Math.round(place.column)));
    places[id] = { band: place.band, column, heightM: (ridges[place.band]?.[column] ?? 0) * HEIGHT_STEP_M };
  }
  return {
    key: `os-${view.direction}`,
    direction: view.direction,
    columns: view.columns,
    bands: view.bands,
    ridges,
    places,
    inventedFrom: view.columns,
  };
}

/** Two stretches of ground end to end: the second begins where the first stops. */
export function joined(first: Range, second: Range, gap = 26): Range {
  const columns = first.columns + gap + second.columns;
  const bands = Math.max(first.bands, second.bands);
  // The shallower of the two stands in the middle of the other's depth.
  const shift = (bands - second.bands) >> 1;
  const ridges = Array.from({ length: bands }, (_, band) => {
    const out = new Uint8Array(columns).fill(FLOOR);
    const a = first.ridges[band];
    const b = second.ridges[band - shift];
    if (a) out.set(a, 0);
    if (b) out.set(b, first.columns + gap);
    // The plain between the two is not dead flat.
    for (let i = 0; i < gap; i++) out[first.columns + i] = FLOOR + Math.round(3 * Math.abs(Math.sin((i + band * 3) * 0.9)));
    return out;
  });
  const places: Record<string, Place> = { ...first.places };
  for (const [id, place] of Object.entries(second.places)) {
    places[id] = { band: place.band + shift, column: place.column + first.columns + gap, heightM: place.heightM };
  }
  return {
    key: `${first.key}+${second.key}`,
    direction: first.direction,
    columns,
    bands,
    ridges,
    places,
    inventedFrom: first.columns + gap,
  };
}

/** How high a thing is, where its list says: in metres, or null. */
export function metresOf({ facts }: Pick<ItemView, 'facts'>): number | null {
  const known = facts?.heightM ?? facts?.elevation;
  return typeof known === 'number' && known > 0 ? known : null;
}

/** The things of a list that have a place on some ground, and those that have none. */
export function sortOut(items: readonly ItemView[], places: Record<string, Place> | undefined) {
  const placed: ItemView[] = [];
  const adrift: ItemView[] = [];
  for (const item of items) (places && places[item.id] ? placed : adrift).push(item);
  return { placed, adrift };
}
