// Written by scripts/terrain/build.mjs. Do not edit: see scripts/terrain/README.md.
// The shapes of the Lake District fells, from OS Terrain 50.
// Contains OS data © Crown copyright and database right 2026.

/** The way the viewer is looking. */
export type Direction = 'north' | 'east' | 'south' | 'west';

export const HEIGHT_STEP_M = 4;
export const COLUMN_M = 100;
export const BAND_M = 1500;
export const OUTLINE_SAMPLES = 65;
export const OUTLINE_WIDTH_M = 2500;

export interface FellPlace {
  /** 0 is nearest the viewer. */
  band: number;
  /** 0 is the viewer's left. */
  column: number;
  heightM: number;
}

export interface View {
  direction: Direction;
  columns: number;
  bands: number;
  /** Nearest first. Each is `columns` long, left to right; metres = value * HEIGHT_STEP_M. */
  ridges: Uint8Array[];
  /** By fell id. */
  fells: Record<string, FellPlace>;
}

export interface ViewFile {
  direction: string;
  columns: number;
  bands: number;
  ridges: string;
  fells: Record<string, number[]>;
}

export interface OutlinesFile {
  ids: string[];
  heights: string;
}

const bytes = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

export function decodeView(file: ViewFile): View {
  const { columns, bands } = file;
  const all = bytes(file.ridges);
  return {
    direction: file.direction as Direction,
    columns,
    bands,
    ridges: Array.from({ length: bands }, (_, i) => all.subarray(i * columns, (i + 1) * columns)),
    fells: Object.fromEntries(
      Object.entries(file.fells).map(([id, [band, column, heightM]]) => [id, { band, column, heightM }]),
    ),
  };
}

export function decodeOutlines(file: OutlinesFile): Record<string, Uint8Array> {
  const all = bytes(file.heights);
  return Object.fromEntries(
    file.ids.map((id, i) => [id, all.subarray(i * OUTLINE_SAMPLES, (i + 1) * OUTLINE_SAMPLES)]),
  );
}

// Each file is its own import, so only the one asked for is fetched.
const views = {
  north: () => import('./north.json'),
  east: () => import('./east.json'),
  south: () => import('./south.json'),
  west: () => import('./west.json'),
};

const outlines = {
  north: () => import('./north-outlines.json'),
  east: () => import('./east-outlines.json'),
  south: () => import('./south-outlines.json'),
  west: () => import('./west-outlines.json'),
};

/** The whole district seen from one side: the ridges, and where each fell stands. */
export const loadView = async (direction: Direction): Promise<View> => decodeView((await views[direction]()).default);

/** Each fell's own outline from one side: OUTLINE_SAMPLES heights, the summit in the middle. */
export const loadOutlines = async (direction: Direction): Promise<Record<string, Uint8Array>> =>
  decodeOutlines((await outlines[direction]()).default);
