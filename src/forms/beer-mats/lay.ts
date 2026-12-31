import type { BoardSlot } from '../engines/board';
import type { Metrics, Rect } from './metrics';
import { layOf } from './palette';

/**
 * Where everything lies down the bar: lot after lot of mats in rows, with a
 * name above each lot. Pure sums, so that every mat can be shown to be there.
 */
export interface Lot {
  key: string;
  /** On the plaque, and on the bar above its mats. Null when there is nothing to tell apart. */
  title: string | null;
  /** Chalked on the wood, or engraved in brass. */
  hand: 'chalk' | 'brass';
  /** After the name: "3 of 14". */
  tally: string;
  /** Chalked above it, before its own name: where the shortlist stops. */
  before?: string;
  slots: readonly BoardSlot[];
}

export interface LaidMat {
  slot: BoardSlot;
  /** Down the whole bar, not within its row. */
  rect: Rect;
}

export interface BarRow {
  key: string;
  top: number;
  height: number;
  /** Which lot it belongs to, as an index into the stops. */
  stop: number;
  name?: { title: string; tally: string; hand: 'chalk' | 'brass' };
  mats: LaidMat[];
}

export interface Stop {
  key: string;
  title: string;
  tally: string;
  /** How far down the bar it starts. */
  top: number;
}

export interface Laid {
  rows: BarRow[];
  stops: Stop[];
  /** The foot of the last row. */
  end: number;
}

/** Edge of the bar to the first mat. */
export const SIDE = 6;
/** Before they grow with the words in them. */
export const CHALK_ROW = 42;
export const BRASS_ROW = 38;
const AIR = 6;

export function layBar(lots: readonly Lot[], m: Pick<Metrics, 'width' | 'columns' | 'mat' | 'stage' | 'grown'>, lead = 0): Laid {
  const chalkRow = Math.round(CHALK_ROW * m.grown);
  const brassRow = Math.round(BRASS_ROW * m.grown);
  const rows: BarRow[] = [];
  const stops: Stop[] = [];
  let top = lead;
  const add = (row: Omit<BarRow, 'top' | 'stop'>) => {
    rows.push({ ...row, top, stop: Math.max(0, stops.length - 1) });
    top += row.height;
  };
  for (const lot of lots) {
    const count = lot.slots.length;
    if (count === 0) continue;
    if (lot.title !== null) stops.push({ key: lot.key, title: lot.title, tally: lot.tally, top });
    if (lot.before && rows.length > 0) add({ key: `${lot.key}-before`, height: chalkRow, name: { title: lot.before, tally: '', hand: 'chalk' }, mats: [] });
    if (lot.title !== null) {
      add({ key: `${lot.key}-name`, height: lot.hand === 'chalk' ? chalkRow : brassRow, name: { title: lot.title, tally: lot.tally, hand: lot.hand }, mats: [] });
    }
    // One or two on a bar of their own are big ones.
    const few = lots.length === 1 && count < 3;
    const size = few ? Math.round(Math.min(m.mat * (count === 1 ? 1.75 : 1.35), m.stage.h * 0.7)) : m.mat;
    const columns = few ? count : m.columns;
    const pitchX = (m.width - SIDE * 2) / columns;
    const pitchY = Math.round(size * 1.13);
    for (let from = 0; from < count; from += columns) {
      const slots = lot.slots.slice(from, from + columns);
      const mats = slots.map((slot, at): LaidMat => {
        const lay = layOf(slot.id);
        const x = m.width / 2 + (at - (slots.length - 1) / 2) * pitchX;
        return {
          slot,
          rect: {
            x: x - size / 2 + (few ? 0 : lay.dx * Math.max(0, pitchX - size) * 0.36),
            y: top + (pitchY - size) / 2 + lay.dy * (pitchY - size) * 0.42,
            size,
          },
        };
      });
      add({ key: slots[0].id, height: pitchY, mats });
    }
    // A little air after each lot, as part of its last row: the list adds up heights.
    rows[rows.length - 1].height += AIR;
    top += AIR;
  }
  return { rows, stops, end: top };
}
