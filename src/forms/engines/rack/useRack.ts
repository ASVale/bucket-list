import { useCallback, useMemo, useReducer, useState } from 'react';

import type { ItemId, ItemView, PickPool } from '@/core';

import type { ListFormProps } from '../../contract';
import {
  buildShelves,
  findMove,
  rackOrder,
  summarise,
  type RackMove,
  type RackPlace,
  type RackShelf,
  type RackSummary,
} from './model';
import { hopPath, idlePick, livePick, pickReducer, type PickPhase } from './pick';

export interface RackOptions {
  /** Containers on a shelf. */
  perShelf: number;
  /** A numeric fact to sum up over the done items, e.g. `'tempC'`. */
  factKey?: string;
}

export interface RackPick {
  phase: PickPhase;
  pool: PickPool;
  /** The pick as it is now, or null when idle. */
  item: ItemView | null;
  /** Containers to hop across while shuffling. The last one is the pick. */
  path: ItemId[];
  /** True when the last roll found nothing in its pool. */
  nothingToPick: boolean;
  /** Goes up with each successful roll; use it to key the reveal. */
  roll: number;
}

export interface Rack {
  /** The rack, shelf by shelf: filled (oldest first), then empty (queue order). */
  shelves: RackShelf[];
  shelfCount: number;
  /** Every item in rack order; an item's index is its slot. */
  order: ItemView[];
  /** Slot of an item, or -1 if it is not in the rack. */
  slotOf(id: ItemId): number;
  /** Shelf index of an item, or -1 if it is not in the rack. */
  shelfOf(id: ItemId): number;
  /** Figures for `options.factKey` over the done items, or null if there are none. */
  summary: RackSummary | null;
  /**
   * The last single container to change place (ticked, undone, made next), with
   * a key that goes up each time. It is set in the same render as the new
   * `shelves`, so a dress can draw the old arrangement and animate to the new
   * one without a frame of the finished state. Null until something has moved,
   * and after a change that was not one container moving.
   */
  move: (RackMove & { key: number }) | null;
  pick: RackPick;
  /**
   * Roll and start shuffling. `fromSlot` is where the hopping should set off
   * (somewhere on screen). Returns the pick, or null when the pool is empty.
   */
  startPick(pool?: PickPool, fromSlot?: number): ItemView | null;
  /** The dress calls this when its shuffle has come to rest on the pick. */
  landPick(): void;
  /** Roll again from the same pool, setting off from the current pick. */
  rerollPick(): ItemView | null;
  /**
   * Take the pick: a to-do item goes to the top of the queue and true is
   * returned. An item already done cannot be queued without undoing it, so it
   * is only put away and false is returned; the dress decides what to offer.
   */
  acceptPick(): boolean;
  /** Put the pick away without acting on it. */
  dismissPick(): void;
}

const toPlaces = (order: readonly ItemView[]): RackPlace[] =>
  order.map((item) => ({ id: item.id, filled: item.status === 'done' }));

/**
 * The Rack engine: a shelf of containers that fills as the record grows.
 * Headless: it says what stands where, what moved and how the randomiser is
 * getting on. Everything visual belongs to the dress.
 */
export function useRack(props: ListFormProps, options: RackOptions): Rack {
  const { items, done, todo, next, actions } = props;
  const { perShelf, factKey } = options;
  const nextId = next?.id ?? null;

  const order = useMemo(() => rackOrder(done, todo), [done, todo]);
  const slots = useMemo(() => new Map(order.map((item, slot) => [item.id, slot])), [order]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const shelves = useMemo(() => buildShelves(order, nextId, perShelf), [order, nextId, perShelf]);
  const summary = useMemo(() => (factKey ? summarise(done, factKey) : null), [done, factKey]);

  // Compare with the previous render's rack while rendering (not in an effect),
  // so `move` and the new shelves always reach the screen together.
  const [seen, setSeen] = useState<{ order: ItemView[]; move: Rack['move']; moves: number }>({
    order,
    move: null,
    moves: 0,
  });
  let current = seen;
  if (seen.order !== order) {
    const before = toPlaces(seen.order);
    const after = toPlaces(order);
    const move = findMove(before, after);
    const same =
      before.length === after.length && before.every((place, slot) => place.id === after[slot].id);
    // An edit that moved nothing (a note, a score) must not end a move in flight.
    current = move
      ? { order, move: { ...move, key: seen.moves + 1 }, moves: seen.moves + 1 }
      : { order, move: same ? seen.move : null, moves: seen.moves };
    setSeen(current);
  }

  const [pickState, dispatch] = useReducer(pickReducer, idlePick);
  const live = livePick(pickState, (id) => byId.get(id));

  const roll = useCallback(
    (pool: PickPool, fromSlot: number) => {
      const item = actions.pick(pool);
      const run = order.filter((candidate) => pool === 'both' || candidate.status === pool);
      const ids = run.map((candidate) => candidate.id);
      const start = run.findIndex((candidate) => (slots.get(candidate.id) ?? 0) >= fromSlot);
      const path = item ? hopPath(ids, start < 0 ? ids.length - 1 : start, ids.indexOf(item.id)) : [];
      dispatch({ type: 'rolled', pool, item, path: item && path.length === 0 ? [item.id] : path });
      return item;
    },
    [actions, order, slots],
  );

  const pickedId = live.item?.id;
  return {
    shelves,
    shelfCount: shelves.length,
    order,
    slotOf: useCallback((id) => slots.get(id) ?? -1, [slots]),
    shelfOf: useCallback(
      (id) => {
        const slot = slots.get(id);
        return slot === undefined ? -1 : Math.floor(slot / Math.max(1, Math.floor(perShelf)));
      },
      [slots, perShelf],
    ),
    summary,
    move: current.move,
    pick: {
      phase: live.state.phase,
      pool: live.state.pool,
      item: live.item,
      path: live.state.path,
      nothingToPick: live.state.nothingToPick,
      roll: live.state.roll,
    },
    startPick: useCallback((pool = 'todo', fromSlot = 0) => roll(pool, fromSlot), [roll]),
    landPick: useCallback(() => dispatch({ type: 'landed' }), []),
    rerollPick: () => roll(pickState.pool, pickedId ? (slots.get(pickedId) ?? 0) : 0),
    acceptPick: () => {
      const item = live.item;
      dispatch({ type: 'dismissed' });
      if (!item || item.status === 'done') return false;
      actions.makeNext(item.id);
      return true;
    },
    dismissPick: useCallback(() => dispatch({ type: 'dismissed' }), []),
  };
}
