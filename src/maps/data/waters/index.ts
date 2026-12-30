import type { GeoBounds } from '../../geo/bounds';
import type { LngLat } from '../../geo/math';
import rows from './waters.json';

/**
 * Every named water of the world's map: no outlines, so it is light enough for
 * the list itself. The outlines are in `loadWaters`.
 * `waters.json` is made by `scripts/waters/build.mjs`; do not edit it by hand.
 */
export type WaterKind =
  | 'ocean' | 'sea' | 'gulf-or-bay' | 'strait' | 'sound-or-fjord' | 'lagoon' | 'reef' | 'lake' | 'reservoir';

export interface Water {
  /** Never changes: ticks are stored against it. */
  id: string;
  name: string;
  kind: WaterKind;
  /** Open water far from any shore, for the name and for a pin. */
  label: LngLat;
  bounds: GeoBounds;
  /** Of Natural Earth's shape, to two figures. Not a survey. Missing where that shape is not the lake alone. */
  areaKm2?: number;
}

type Row = [id: string, name: string, kind: WaterKind, label: [number, number], bounds: [number, number, number, number], areaKm2: number | null];

export const WATERS: readonly Water[] = (rows as unknown as Row[]).map(([id, name, kind, label, [west, south, east, north], areaKm2]) => ({
  id, name, kind, label, bounds: { west, south, east, north }, ...(areaKm2 === null ? null : { areaKm2 }),
}));
