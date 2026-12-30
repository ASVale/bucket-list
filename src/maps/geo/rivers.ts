import { THAMES_LONDON } from '../data/thames';
import { boundsOf, boundsOverlap, type GeoBounds } from './bounds';
import { RAD, type LngLat } from './math';

/** A river the town-scale maps can draw: a centre line going downstream. */
export interface River {
  id: string;
  name: string;
  /** [lng, lat] along the middle of the channel. */
  line: readonly LngLat[];
  /** Width of the channel in metres at each point of `line`. */
  widths: readonly number[];
  bounds: GeoBounds;
}

function river(
  id: string,
  name: string,
  rows: readonly (readonly [lat: number, lng: number, width: number])[],
): River {
  const line = rows.map(([lat, lng]) => [lng, lat] as const);
  return { id, name, line, widths: rows.map((row) => row[2]), bounds: boundsOf(line)! };
}

/** Every river there is data for. Add a file to `data/` and a line here. */
export const RIVERS: readonly River[] = [river('thames', 'River Thames', THAMES_LONDON)];

/** The rivers that pass through a box. */
export function riversWithin(bounds: GeoBounds, rivers: readonly River[] = RIVERS): River[] {
  return rivers.filter((candidate) => boundsOverlap(bounds, candidate.bounds));
}

export interface BankFix {
  /** Looking downstream. On the Thames in London, left is the north bank. */
  bank: 'left' | 'right';
  /** Distance from the centre line, in metres. */
  distance: number;
  /** Width of the channel at the nearest point, in metres. */
  width: number;
}

/**
 * Which bank of a river a place is on, and how far from mid-stream. Uses a
 * flat approximation around the place, which is exact enough within a city.
 */
export function bankOf(place: LngLat, { line, widths }: River): BankFix {
  const mPerLat = 111194.9;
  const mPerLng = mPerLat * Math.cos(place[1] * RAD);
  const px = place[0] * mPerLng;
  const py = place[1] * mPerLat;

  let best: BankFix = { bank: 'left', distance: Infinity, width: widths[0] ?? 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const ax = line[i][0] * mPerLng;
    const ay = line[i][1] * mPerLat;
    const dx = line[i + 1][0] * mPerLng - ax;
    const dy = line[i + 1][1] * mPerLat - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / length2));
    const distance = Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
    if (distance < best.distance) {
      // Positive cross product: the place is to the left of the direction of flow.
      const cross = dx * (py - ay) - dy * (px - ax);
      best = {
        bank: cross >= 0 ? 'left' : 'right',
        distance,
        width: widths[i] + (widths[i + 1] - widths[i]) * t,
      };
    }
  }
  return best;
}
