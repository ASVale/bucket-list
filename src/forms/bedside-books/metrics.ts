import type { ItemView } from '@/core';

import { pagesOf } from './binding';
import { runOf, seedOf } from './seed';

/** From this wide it is laid out for an iPad. */
export const REGULAR = 600;

export interface Metrics {
  width: number;
  height: number;
  /** How much bigger than usual the words are: the books are as much thicker, and the shelves as much taller. */
  grown: number;
  wide: boolean;
  top: number;
  bottom: number;
  /** Where the lists begin, under the lamp. */
  listTop: number;
  lamp: { x: number; y: number; scale: number };
  tabs: { x: number; y: number; width: number; height: number };
  /** The pile: its left edge, and the longest book in it. */
  pile: { x: number; width: number };
  /** Room over the pile, where the cord hangs. */
  head: number;
  /** The bedside table under it. */
  table: number;
  shelf: { x: number; width: number; tall: number; flag: number; board: number };
  /** Beside the pile on an iPad: covers facing the room. */
  ledge: { x: number; width: number } | null;
}

export function measure(width: number, height: number, insets: { top: number; bottom: number }, grown = 1): Metrics {
  const big = (size: number) => Math.round(size * grown);
  /** What the taller name of the list pushes down. */
  const more = big(44) - 44;
  const wide = width >= REGULAR;
  const short = height < 640;
  const top = insets.top + (wide ? 10 : 2);
  const lamp = { x: wide ? 14 : 0, y: top + more + (wide ? 50 : 42), scale: wide ? 1.12 : short ? 0.78 : 0.94 };
  const ledge = wide ? { width: Math.round(Math.min(310, width * 0.39)), x: 0 } : null;
  if (ledge) ledge.x = width - ledge.width - 18;
  const pileWidth = (ledge ? ledge.x : width) - (wide ? 54 : 34);
  const tabsX = lamp.x + 126 * lamp.scale;
  const tabs = { x: tabsX, y: top + more + (wide ? 60 : 46), width: Math.min(big(wide ? 320 : 300), width - tabsX - 14), height: big(short ? 50 : 60) };
  return {
    width, height, grown, wide, top, bottom: insets.bottom, lamp, ledge,
    listTop: Math.max(lamp.y + 88 * lamp.scale, grown > 1 ? tabs.y + tabs.height + 6 : 0),
    tabs,
    pile: { x: wide ? 26 : 16, width: Math.min(pileWidth, 430) },
    head: big(short ? 96 : 116),
    table: 194 + Math.round((grown - 1) * 86) + Math.max(insets.bottom, 10),
    shelf: { x: wide ? 14 : 6, width: width - (wide ? 28 : 12), tall: big(wide ? 206 : short ? 168 : 192), flag: big(26), board: big(17) },
  };
}

type Made = Pick<ItemView, 'id' | 'facts'>;

/** How thick: by its pages, or by chance where nobody has counted them. Never too thin to be pressed. */
export function thickness(item: Made, wide = false, grown = 1): number {
  const pages = pagesOf(item) ?? 160 + runOf(seedOf(item.id))() * 420;
  const share = Math.min(1, Math.max(0, (pages - 110) / 780));
  return Math.round((44 + Math.sqrt(share) * 20) * (wide ? 1.08 : 1) * grown);
}

/** Where a book lies in the pile: put down by hand, one after another, in the dark. */
export interface Lying {
  x: number;
  length: number;
  thick: number;
  tilt: number;
}

export function lying(item: Made, m: Metrics): Lying {
  const run = runOf(seedOf(item.id) ^ 0x21);
  const length = Math.round(m.pile.width * (0.83 + run() * 0.15));
  return {
    length,
    x: Math.round(m.pile.x + (m.pile.width - length) * run()),
    thick: thickness(item, m.wide, m.grown),
    tilt: Math.round((run() - 0.5) * 14) / 10,
  };
}

export interface PileLayout {
  books: Lying[];
  /** The top of each from the top of the pile, and one more for the table. */
  tops: number[];
}

export function layPile(items: readonly Made[], m: Metrics): PileLayout {
  const books = items.map((item) => lying(item, m));
  const tops = [0];
  for (const { thick } of books) tops.push(tops[tops.length - 1] + thick);
  return { books, tops };
}

export const standing = (item: Made, m: Metrics) => Math.round(m.shelf.tall * (0.86 + runOf(seedOf(item.id) ^ 0x35)() * 0.14));
