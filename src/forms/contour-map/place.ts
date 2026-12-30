import { EARTH_RADIUS_M } from '@/maps/geo/math';
import { project, unproject, type Projection } from '@/maps/geo/projections';

/** The sheet's own measure: one unit is 20 m on the ground, from 55° N, 3° W. `bake/bake.mjs` draws in it. */
export const UNITS_KM = 50;

const SHEET: Projection = { kind: 'azimuthal', lng0: -3, lat0: 55, scale: (EARTH_RADIUS_M / 1000) * UNITS_KM, tx: 0, ty: 0 };

/** What was drawn, in units: nothing outside this is on the sheet. */
export const PAPER = { x0: -640 * UNITS_KM, y0: -690 * UNITS_KM, x1: 640 * UNITS_KM, y1: 720 * UNITS_KM } as const;

export interface Spot {
  x: number;
  y: number;
}

export function spotOf(lat: number, lng: number): Spot {
  return project(SHEET, lng, lat) ?? { x: 0, y: 0 };
}

/** Whether a place can be shown on a sheet of Britain and its neighbours. */
export function onSheet(item: { lat?: number; lng?: number }): boolean {
  const { lat, lng } = item;
  if (lat === undefined || lng === undefined) return false;
  return lat > 49.2 && lat < 60.95 && lng > -10.8 && lng < 2.4;
}

const angle = (value: number, [plus, minus]: [string, string]) => {
  const total = Math.round(Math.abs(value) * 60);
  return `${Math.floor(total / 60)}°${String(total % 60).padStart(2, '0')}′ ${value < 0 ? minus : plus}`;
};

/** "54°30′ N, 3°06′ W", as a gazetteer gives it. */
export function bearings(lat: number, lng: number): string {
  return `${angle(lat, ['N', 'S'])}, ${angle(lng, ['E', 'W'])}`;
}

/** The latitude and longitude of a point of the sheet. */
export function groundOf(x: number, y: number): { lat: number; lng: number } {
  const [lng, lat] = unproject(SHEET, x, y) ?? [-3, 55];
  return { lat, lng };
}
