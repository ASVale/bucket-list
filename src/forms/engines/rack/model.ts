import type { ItemId, ItemView } from '@/core';

/**
 * The Rack engine's pure model: which container stands where, what the record
 * adds up to, and what moved between two states of the rack. No React here.
 */

/** One container (a vial, a jar, a bottle) and where it stands. */
export interface RackContainer {
  item: ItemView;
  /** Position in the whole rack, 0-based, reading along each shelf in turn. */
  slot: number;
  shelf: number;
  /** Position along its shelf, 0-based. */
  column: number;
  /** True once the item is done. */
  filled: boolean;
  /** True for the item at the top of the queue. */
  isNext: boolean;
}

export interface RackShelf {
  index: number;
  /** 1 to `perShelf` containers; only the last shelf may be short. */
  containers: RackContainer[];
}

/** What the done items add up to for one numeric fact ("tempC"). */
export interface RackSummary {
  /** Done items that carry the fact. The others are ignored. */
  count: number;
  min: number;
  max: number;
  /** The items at each end. On a tie, the one done first. */
  minItem: ItemView;
  maxItem: ItemView;
  /** Every reading, oldest first. */
  readings: { item: ItemView; value: number }[];
}

/** The least a rack needs to know to compare itself with another. */
export interface RackPlace {
  id: ItemId;
  filled: boolean;
}

/** One container changing place, everything between closing up behind it. */
export interface RackMove {
  id: ItemId;
  from: number;
  /** Equal to `from` when the container was filled or emptied where it stood. */
  to: number;
  wasFilled: boolean;
  isFilled: boolean;
}

/**
 * Filled containers first, oldest first, so the collection reads like a
 * growing record with the newest at the end of the run; then the empty ones in
 * queue order. `done` arrives most recent first, as `ListFormProps` gives it.
 */
export function rackOrder(done: readonly ItemView[], todo: readonly ItemView[]): ItemView[] {
  return [...[...done].reverse(), ...todo];
}

export function buildShelves(
  order: readonly ItemView[],
  nextId: ItemId | null,
  perShelf: number,
): RackShelf[] {
  const size = Math.max(1, Math.floor(perShelf));
  const shelves: RackShelf[] = [];
  order.forEach((item, slot) => {
    const shelf = Math.floor(slot / size);
    shelves[shelf] ??= { index: shelf, containers: [] };
    shelves[shelf].containers.push({
      item,
      slot,
      shelf,
      column: slot % size,
      filled: item.status === 'done',
      isNext: item.id === nextId,
    });
  });
  return shelves;
}

/** Null when no done item carries the fact as a finite number. */
export function summarise(done: readonly ItemView[], factKey: string): RackSummary | null {
  const readings: RackSummary['readings'] = [];
  for (const item of [...done].reverse()) {
    const value = item.facts?.[factKey];
    if (typeof value === 'number' && Number.isFinite(value)) readings.push({ item, value });
  }
  if (readings.length === 0) return null;
  let min = readings[0];
  let max = readings[0];
  for (const reading of readings) {
    if (reading.value < min.value) min = reading;
    if (reading.value > max.value) max = reading;
  }
  return {
    count: readings.length,
    min: min.value,
    max: max.value,
    minItem: min.item,
    maxItem: max.item,
    readings,
  };
}

/**
 * The single container that explains the difference between two racks, or null
 * when nothing changed or the change is not one container moving (items added
 * or removed, the queue re-ordered on the back). Where a swap of neighbours
 * could be read either way, the one that was filled or emptied is the mover.
 */
export function findMove(
  before: readonly RackPlace[],
  after: readonly RackPlace[],
): RackMove | null {
  if (before.length !== after.length) return null;
  let first = 0;
  while (first < after.length && before[first].id === after[first].id) first++;

  if (first === after.length) {
    const changed = after.findIndex((place, slot) => place.filled !== before[slot].filled);
    if (changed < 0) return null;
    return {
      id: after[changed].id,
      from: changed,
      to: changed,
      wasFilled: before[changed].filled,
      isFilled: after[changed].filled,
    };
  }

  let last = after.length - 1;
  while (before[last].id === after[last].id) last--;

  const tryMove = (from: number, to: number): RackMove | null => {
    if (before[from].id !== after[to].id) return null;
    const step = from > to ? 1 : -1;
    for (let slot = to; slot !== from; slot += step) {
      if (after[slot + step].id !== before[slot].id) return null;
    }
    return {
      id: after[to].id,
      from,
      to,
      wasFilled: before[from].filled,
      isFilled: after[to].filled,
    };
  };

  const candidates = [tryMove(last, first), tryMove(first, last)].filter((move) => move !== null);
  return candidates.find((move) => move.wasFilled !== move.isFilled) ?? candidates[0] ?? null;
}

/**
 * How far the container now at `slot` was from there before `move`: -1 it came
 * from the slot before, 1 from the slot after, 0 it did not shift. The mover
 * itself is 0; the dress animates that one separately.
 */
export function shiftAt(slot: number, move: Pick<RackMove, 'from' | 'to'> | null): -1 | 0 | 1 {
  if (!move) return 0;
  if (move.from > move.to && slot > move.to && slot <= move.from) return -1;
  if (move.from < move.to && slot >= move.from && slot < move.to) return 1;
  return 0;
}
