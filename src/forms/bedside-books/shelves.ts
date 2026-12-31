import type { ItemView } from '@/core';

import { standing, thickness, type Metrics } from './metrics';
import { runOf, seedOf } from './seed';

export interface Stood {
  item: ItemView;
  x: number;
  width: number;
  height: number;
  /** Degrees. Only the last on a shelf with room to spare leans. */
  tilt: number;
}

/** Where a year begins: a brass plate goes under its first book. */
export interface Year {
  /** '' for those that nobody dated. */
  year: string;
  count: number;
  x: number;
}

export interface ShelfRow {
  id: string;
  years: Year[];
  books: Stood[];
  /** What is left at the end of the shelf, and what stands in it. */
  spare: { x: number; width: number; seed: number };
}

const SIDE = 13;
const GAP = 1;
/** The longest a plate gets, and room to see where one year stops. */
const PLATE = 164;
const BREAK = 26;

function yearOf(item: ItemView): string {
  const at = item.doneAt ? new Date(item.doneAt) : null;
  return at && !Number.isNaN(at.getTime()) ? String(at.getFullYear()) : '';
}

/**
 * Fills one shelf after another, latest first. A year begins on the shelf the
 * last one ended on where there is room for a couple of its books and its
 * plate; if not, on the next.
 */
export function fillShelves(done: readonly ItemView[], m: Metrics): ShelfRow[] {
  const rows: ShelfRow[] = [];
  const long = Math.round(PLATE * m.grown);
  const [from, to] = [SIDE, m.shelf.width - SIDE];
  const counts = new Map<string, number>();
  for (const item of done) counts.set(yearOf(item), (counts.get(yearOf(item)) ?? 0) + 1);
  const wide = done.map((item) => thickness(item, m.wide, m.grown));
  let year: string | null = null;
  let x = from;
  /** The end of a year, or of a shelf: the last of a few leans on its neighbour, its foot a little way off. */
  const lean = (row: ShelfRow | undefined, room: number) => {
    const last = row?.books[row.books.length - 1];
    if (!row || !last || last.tilt !== 0 || row.books.length < 2 || room < 44) return;
    if (row.years.some((one) => one.x === last.x)) return;
    const angle = 5 + (seedOf(last.item.id) % 4);
    const foot = Math.sin((angle * Math.PI) / 180) * last.height;
    last.tilt = -angle;
    last.x += foot * 0.5 + 1;
    x += foot + 4;
  };
  const close = (row: ShelfRow | undefined) => {
    if (!row) return;
    lean(row, to - x);
    row.spare = { x, width: Math.max(0, to - x), seed: seedOf(row.id) };
  };
  done.forEach((item, at) => {
    let next = false;
    const own = yearOf(item);
    const fresh = own !== year;
    let row = rows[rows.length - 1];
    if (fresh && row) {
      const plate = row.years[row.years.length - 1];
      const start = Math.max(x + 40 + BREAK, plate ? plate.x + long : 0);
      if (start + Math.max(wide[at] + (wide[at + 1] ?? 0), long) <= to) {
        lean(row, to - x);
        x = Math.max(x + BREAK, plate ? plate.x + long : 0);
      } else next = true;
    }
    if (!row || next || x + wide[at] > to) {
      close(row);
      row = { id: `shelf-${rows.length}`, years: [], books: [], spare: { x: 0, width: 0, seed: 0 } };
      rows.push(row);
      x = from;
    }
    if (fresh) row.years.push({ year: own, count: counts.get(own) ?? 0, x });
    year = own;
    row.books.push({ item, x, width: wide[at], height: standing(item, m), tilt: 0 });
    x += wide[at] + GAP;
  });
  close(rows[rows.length - 1]);
  return rows;
}

export const shelfHeight = (m: Metrics) => m.shelf.flag + m.shelf.tall + m.shelf.board;

/** A leaning book turns about its middle, and its lower corner must still be on the board. */
export function sink({ width, height, tilt }: Stood): number {
  const a = (Math.abs(tilt) * Math.PI) / 180;
  return (height * Math.cos(a) + width * Math.sin(a) - height) / 2;
}

export const objectFor = (seed: number, width: number) => {
  const run = runOf(seed);
  if (width < 34) return null;
  if (width < 62) return 'end' as const;
  const many = ['plant', 'owl', 'glass', 'mug'] as const;
  return many[Math.floor(run() * many.length)];
};
