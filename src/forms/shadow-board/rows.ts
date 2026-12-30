import type { BoardPage, BoardSlot } from '../engines/board';

/**
 * How the jobs hang on the board. The engine cuts each room into runs of up to
 * `columns` jobs; here those runs become rows, with small rooms sharing a row
 * and a room that is alone on its row spread out to fill it. Pure sums.
 */
export interface PlacedSlot {
  slot: BoardSlot;
  /** From the left of the board. */
  x: number;
  w: number;
}

export interface RoomSign {
  title: string;
  x: number;
  w: number;
  got: number;
  total: number;
}

export interface BoardRowData {
  key: string;
  index: number;
  slots: PlacedSlot[];
  /** The names painted above the row. */
  signs: RoomSign[];
  /** Distance down the board, and height. */
  top: number;
  height: number;
  /** Height of the band the room names are painted in, 0 if there are none. */
  headed: number;
  /** A batten across the board instead of jobs, and what is said on it. */
  batten?: string;
}

export interface RowSizes {
  columns: number;
  /** Left margin and the width between the margins. */
  side: number;
  usable: number;
  rowHeight: number;
  headHeight: number;
  /** Bare board above the first row. */
  lead: number;
  /** What jobs without a room are filed under. */
  loose?: string;
}

/** What jobs without a room are filed under, when others have one. */
export const NO_ROOM = 'Odd jobs';

/** Height of the batten between what is meant to be done and everything else. */
export const BATTEN = 46;

/** Rows for one lot of jobs after another, with a batten above every lot but the first. */
export function stackRows(lots: readonly { says: string; pages: readonly BoardPage[] }[], sizes: RowSizes): BoardRowData[] {
  const rows: BoardRowData[] = [];
  let top = sizes.lead;
  for (const { says, pages } of lots) {
    if (pages.length === 0) continue;
    if (rows.length > 0) {
      rows.push({ key: `batten-${says}`, index: rows.length, slots: [], signs: [], top, height: BATTEN, headed: 0, batten: says });
      top += BATTEN;
    }
    for (const row of buildRows(pages, { ...sizes, lead: top })) {
      rows.push({ ...row, index: rows.length });
      top += row.height;
    }
  }
  return rows;
}

export function buildRows(pages: readonly BoardPage[], sizes: RowSizes): BoardRowData[] {
  const { columns, side, usable, rowHeight, headHeight, lead, loose = NO_ROOM } = sizes;
  const named = pages.some((page) => page.section.title !== null);

  const shared: BoardPage[][] = [];
  for (const page of pages) {
    const row = shared[shared.length - 1];
    const taken = row?.reduce((sum, each) => sum + each.slots.length, 0) ?? columns;
    // Only whole rooms share, so a room is never split across half-rows.
    const whole = page.parts === 1 && (row?.every((each) => each.parts === 1) ?? false);
    if (row && whole && taken + page.slots.length <= columns) row.push(page);
    else shared.push([page]);
  }

  let top = lead;
  return shared.map((group, index) => {
    const count = group.reduce((sum, page) => sum + page.slots.length, 0);
    const spread = group.length > 1 || group[0].parts === 1;
    const w = usable / (spread ? Math.max(columns > 4 ? 3 : Math.min(2, columns), count) : columns);
    const signs: RoomSign[] = [];
    const slots: PlacedSlot[] = [];
    let x = side;
    group.forEach((page, at) => {
      if (named && page.part === 1) {
        const last = at === group.length - 1;
        signs.push({
          title: page.section.title ?? loose,
          x,
          w: last ? side + usable - x : page.slots.length * w - 12,
          got: page.section.got,
          total: page.section.total,
        });
      }
      for (const slot of page.slots) {
        slots.push({ slot, x, w });
        x += w;
      }
    });
    const headed = signs.length > 0 ? headHeight : 0;
    const row = { key: group[0].slots[0].id, index, slots, signs, top, height: headed + rowHeight, headed };
    top += row.height;
    return row;
  });
}
