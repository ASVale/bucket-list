/** Where everything on the wall goes, from the size of the window. Pure, in points. */
import type { Heap } from '@/core/calendar';

export interface Box { x: number; y: number; w: number; h: number }

/** From this width there is room for a day's leaf to hang beside the calendar. */
const WIDE = 900;
/** From the top of the page's wire to the nail. */
const NAIL = 22;
const FEWEST_ROWS = 4;
const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

export interface WallLayout {
  wide: boolean;
  bar: Box;
  page: Box;
  /** The leaf beside it, on a wide window. */
  leaf: Box | null;
  /** The bottom left of the clip that holds what has no date. */
  clip: { x: number; y: number };
  /** Of the page: how much the lettering has grown, the picture's height, and the rows under it. */
  k: number;
  picture: number;
  title: number;
  week: number;
  grid: number;
  /** Between the grid and the sides of the page. */
  edge: number;
}

export function wallLayout(width: number, height: number, insets: { top: number; bottom: number }, clip: boolean, k = 1): WallLayout {
  const wide = width >= WIDE;
  const top = Math.max(insets.top, 10);
  const bar: Box = { x: 0, y: top, w: width, h: wide ? 52 : 46 };
  const title = Math.round((wide ? 60 : 46) * (k > 1 ? 1 + (k - 1) * 0.6 : 1));
  const week = Math.round(21 * k);
  const foot = 40;
  let page: Box;
  let leaf: Box | null = null;
  if (wide) {
    const w = between(300, Math.round(width * 0.287), 420);
    page = { x: 40, y: top + 74, w: width - 40 - 30 - w - 36, h: height - top - 74 - foot };
    leaf = { x: width - 36 - w, y: page.y, w, h: page.h - (clip ? 74 : 0) };
  } else {
    const w = Math.min(width - (width < 360 ? 5 : 12) * 2, 640);
    const y = top + bar.h + NAIL;
    page = { x: (width - w) / 2, y, w, h: height - y - (clip ? 66 : 24) - between(0, insets.bottom - 14, 12) };
  }
  const free = page.h - 12 - title - week - 8;
  const wanted = wide ? Math.max(396, free * 0.58) : height < 720 ? Math.max(306, free * 0.6) : Math.max(378, Math.min(page.w * 1.02, free * 0.6));
  // On a very short window the picture goes before the squares do.
  let grid = Math.min(Math.round(wanted), free);
  let picture = free - grid;
  if (picture < 48) [grid, picture] = [Math.max(FEWEST_ROWS * 44, free + 12), 0];
  return {
    wide, bar, page, leaf, k, picture, title, week, grid, edge: width < 360 ? 0 : 6,
    clip: leaf ? { x: leaf.x, y: page.y + page.h } : { x: page.x + 14, y: page.y + page.h + 58 },
  };
}

/** From the top of a page to its row with the month's name. */
export const titleTop = ({ picture }: Pick<WallLayout, 'picture'>): number => (picture ? 12 + picture : 4);
export const gridTop = (layout: Pick<WallLayout, 'picture' | 'title' | 'week'>): number => titleTop(layout) + layout.title + layout.week;

/** A square of the grid, on the page. */
export function squareBox(layout: Pick<WallLayout, 'picture' | 'title' | 'week' | 'grid' | 'edge' | 'page'>, index: number, rows: number): Box {
  const w = (layout.page.w - layout.edge * 2) / 7;
  const h = layout.grid / rows;
  return { x: layout.edge + (index % 7) * w, y: gridTop(layout) + Math.floor(index / 7) * h, w, h };
}

export interface Lying { heap: Heap; x: number; y: number; size: number }

/** How a day's objects lie on its square, by their top left corners: up to three on a phone, four where there is width for them. */
export function lyingOn(heaps: readonly Heap[], w: number, h: number, k = 1): Lying[] {
  const wide = w > 90;
  const shown = heaps.slice(0, wide ? 4 : 3);
  const n = shown.length;
  const low = h < 62 ? 3 : 0;
  const head = (h < 62 ? 19 : 15) * (k > 1 ? 1 + (k - 1) * 0.5 : 1);
  const size = wide
    ? Math.min(h - 6, n > 1 ? (w - 14) / (n * 0.78 + 0.22) : 60, 60)
    : Math.min(w - 6, h - head) * [1, 0.78, 0.68][n - 1]!;
  const side = w > 56 ? 5 : 0;
  const at: readonly (readonly [number, number])[] = wide
    ? shown.map((_, i) => [(i - (n - 1) / 2) * size * 0.78 + 5, 2])
    : ([
        [[side, 6 + low]],
        [[-w * 0.15 + side, low], [w * 0.14 + side, 11 + low]],
        [[-w * 0.18 + side, 1 + low], [w * 0.18 + side, 3 + low], [side - 1, 14 + low]],
      ] as const)[n - 1]!;
  return shown.map((heap, i) => ({ heap, size, x: w / 2 + at[i]![0] - size / 2, y: h / 2 + at[i]![1] - size / 2 }));
}

/** A ringed number says how many, where the drawings do not. */
export const saysHowMany = (things: number, drawn: number): boolean => things > drawn;

export interface Spread {
  columns: number;
  cell: { w: number; h: number };
  size: number;
  /** All of it, top to bottom: more than the room there is, and it scrolls. */
  height: number;
  at: (index: number) => { x: number; y: number };
}

const LEAST = 64;
const MOST = 132;

/** A day's things laid out over a page, as large as they go with a name under each. `k` is how much larger the names are. */
export function spreadOver(count: number, w: number, h: number, label: number, k = 1): Spread {
  const narrowest = 98 * k;
  let best = { columns: 1, size: 0 };
  for (let columns = 1; columns <= Math.min(count, 6); columns++) {
    // Larger names want wider places to stand in.
    if (k > 1 && columns > 1 && w / columns < narrowest) break;
    const rows = Math.ceil(count / columns);
    const size = Math.min(w / columns - 20, h / rows - label - 18, MOST);
    // Two wide before two high, when they come out the same.
    if (size >= best.size) best = { columns, size };
  }
  // Too many to see all at once: three or four across, and it scrolls.
  if (best.size < LEAST) {
    const columns = Math.max(2, Math.floor(w / narrowest));
    best = { columns, size: Math.min(LEAST + 12, w / columns - 20) };
  }
  const { columns, size } = best;
  const rows = Math.ceil(count / columns);
  const cell = { w: w / columns, h: Math.max(size + label + 18, Math.min(h / rows, size + label + 54)) };
  const height = Math.max(rows * cell.h, h);
  const top = (height - rows * cell.h) / 2;
  return {
    columns, cell, size, height,
    at: (index) => {
      const row = Math.floor(index / columns);
      // The last row, when it is short, sits in the middle.
      const short = row === rows - 1 ? columns * rows - count : 0;
      return { x: ((index % columns) + short / 2) * cell.w, y: top + row * cell.h };
    },
  };
}
