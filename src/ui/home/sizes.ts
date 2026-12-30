import type { FormId, Tracker } from '@/core';

/** How big a list's object is on the desk, in units of the desk's ruling. */
export interface Footprint {
  units: number;
  height: number;
}

const FOOTPRINTS: Partial<Record<FormId, { big: Footprint; small: Footprint }>> = {
  'cinema-tickets': { big: { units: 6, height: 118 }, small: { units: 4, height: 88 } },
  'chalkboard-menu': { big: { units: 3, height: 166 }, small: { units: 2, height: 110 } },
  'departure-board': { big: { units: 6, height: 104 }, small: { units: 4, height: 92 } },
  'sticker-album': { big: { units: 3, height: 172 }, small: { units: 2, height: 116 } },
  'beer-mats': { big: { units: 3, height: 160 }, small: { units: 2, height: 108 } },
  'water-vials': { big: { units: 3, height: 164 }, small: { units: 2, height: 120 } },
  'fridge-pad': { big: { units: 3, height: 172 }, small: { units: 2, height: 112 } },
  'date-due-slip': { big: { units: 3, height: 168 }, small: { units: 2, height: 112 } },
  'shadow-board': { big: { units: 3, height: 168 }, small: { units: 2, height: 112 } },
  'end-credits': { big: { units: 6, height: 116 }, small: { units: 4, height: 88 } },
  'the-hob': { big: { units: 3, height: 168 }, small: { units: 2, height: 112 } },
  'world-map': { big: { units: 6, height: 178 }, small: { units: 4, height: 122 } },
  'scarf-rail': { big: { units: 3, height: 176 }, small: { units: 2, height: 120 } },
  'water-map': { big: { units: 3, height: 168 }, small: { units: 2, height: 114 } },
  'bedside-books': { big: { units: 3, height: 172 }, small: { units: 2, height: 112 } },
  'table-map': { big: { units: 3, height: 172 }, small: { units: 2, height: 114 } },
  'tape-shelf': { big: { units: 3, height: 164 }, small: { units: 2, height: 106 } },
  'contour-map': { big: { units: 3, height: 182 }, small: { units: 2, height: 116 } },
  'fell-skyline': { big: { units: 6, height: 142 }, small: { units: 4, height: 100 } },
  'parcel-pile': { big: { units: 3, height: 172 }, small: { units: 2, height: 116 } },
};
const STATIONERY = { big: { units: 3, height: 152 }, small: { units: 2, height: 104 } };

export function footprint(formId: FormId, big: boolean): Footprint {
  const sizes = FOOTPRINTS[formId] ?? STATIONERY;
  return big ? sizes.big : sizes.small;
}

/** One unit of the desk's ruling on a phone. */
const UNIT = 57;

/** How many units across: always an even number, 6 or more. Wider on an iPad. */
export function unitsAcross(width: number): number {
  return Math.max(6, Math.round(width / (width > 620 ? 70 : UNIT) / 2) * 2);
}

/** Objects grow in height along with the units, up to a point. */
export const growth = (unit: number) => Math.min(1.25, Math.max(1, unit / UNIT));

/** When something was last ticked off, in milliseconds; 0 if never. */
export function lastTicked(tracker: Tracker | undefined): number {
  let latest = 0;
  for (const entry of Object.values(tracker?.entries ?? {})) {
    if (entry.status !== 'done' || !entry.doneAt) continue;
    const at = Date.parse(entry.doneAt);
    if (at > latest) latest = at;
  }
  return latest;
}

/**
 * Which lists are drawn large: everything pinned, then the ones used most
 * recently, up to `count`. With only a few lists, all of them.
 */
export function bigOnes(
  ids: readonly string[],
  usedAt: Readonly<Record<string, number>>,
  pinned: readonly string[],
  count: number,
): Set<string> {
  if (ids.length <= count + 1) return new Set(ids);
  const big = new Set(ids.filter((id) => pinned.includes(id)));
  const rest = ids.filter((id) => !big.has(id));
  // The sort is stable, so lists never used stay in the user's order.
  rest.sort((a, b) => (usedAt[b] ?? 0) - (usedAt[a] ?? 0));
  for (const id of rest) {
    if (big.size >= count) break;
    big.add(id);
  }
  return big;
}
