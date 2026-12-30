import { useCallback, useMemo, useState } from 'react';

import type { ItemId, ItemView, PickPool } from '@/core';

import type { ListFormProps } from '../../contract';
import { windowRows, type RowWindow } from './window';

/** Where a row stands. The dress chooses the words ("NEXT UP", "LANDED"). */
export type RowStatus = 'next' | 'queued' | 'done';

export interface Row {
  id: ItemId;
  item: ItemView;
  status: RowStatus;
  /** 1-based position within its own section. */
  position: number;
}

export interface RowSection {
  rows: Row[];
  count: number;
}

/**
 * The randomiser.
 * - `idle`: nothing is being offered.
 * - `shuffling`: an item has been chosen but not shown yet. The dress plays its
 *   reveal, then calls `revealPick()`.
 * - `revealed`: the item is on show and can be accepted, rerolled or dismissed.
 *
 * `item` is always the live view from the current props, never a stale copy.
 */
export type PickState =
  | { phase: 'idle'; item: null; pool: null; roll: number }
  | { phase: 'shuffling' | 'revealed'; item: ItemView; pool: PickPool; roll: number };

export interface UseRowsOptions {
  /** How many rows the dress can show at once. Default: all of them. */
  visibleRows?: number;
  /** Rows promised to the done section when space is short. Default 1. */
  minDone?: number;
}

export interface Rows {
  /** To-do rows in queue order; the first is `'next'`, the rest `'queued'`. */
  todo: RowSection;
  /** Done rows, most recent first. */
  done: RowSection;
  /** How many rows of each section to show in `visibleRows`, and what is hidden. */
  window: RowWindow;
  pick: PickState;
  /** How many items each pool could offer right now. */
  poolSizes: Record<PickPool, number>;
  /**
   * Roll. Moves to `shuffling` and returns the chosen item. Returns null, and
   * goes (or stays) idle, when the pool has nothing to offer.
   */
  startPick(pool?: PickPool): ItemView | null;
  /** The dress has finished its reveal: `shuffling` to `revealed`. */
  revealPick(): void;
  /**
   * Make the offered item next and go idle. Only a revealed, not-done item can
   * be accepted; returns whether it was. A done item has no place in the queue,
   * so it stays on offer.
   */
  acceptPick(): boolean;
  /** Roll again from the same pool. Same result as `startPick`. */
  rerollPick(): ItemView | null;
  /** Put the randomiser away without choosing. */
  dismissPick(): void;
}

interface StoredPick {
  phase: PickState['phase'];
  id: ItemId | null;
  pool: PickPool | null;
  /** Goes up by one on every roll, so a dress can tell two rolls apart. */
  roll: number;
}

const fits = (item: ItemView, pool: PickPool) => pool === 'both' || item.status === (pool === 'undone' ? 'todo' : pool);

/**
 * The Rows engine: behaviour for forms that show a list as two sections of
 * status rows. Headless: it draws nothing and knows no wording.
 */
export function useRows(props: ListFormProps, options: UseRowsOptions = {}): Rows {
  const { items, todo, done, actions } = props;
  const { visibleRows = Infinity, minDone = 1 } = options;

  const todoSection = useMemo<RowSection>(
    () => ({
      count: todo.length,
      rows: todo.map((item, index) => ({
        id: item.id,
        item,
        status: index === 0 ? 'next' : 'queued',
        position: index + 1,
      })),
    }),
    [todo],
  );
  const doneSection = useMemo<RowSection>(
    () => ({
      count: done.length,
      rows: done.map((item, index) => ({ id: item.id, item, status: 'done', position: index + 1 })),
    }),
    [done],
  );

  const shown = useMemo(
    () =>
      windowRows(
        todo.length,
        done.length,
        visibleRows === Infinity ? todo.length + done.length : visibleRows,
        minDone,
      ),
    [todo.length, done.length, visibleRows, minDone],
  );

  const [stored, setStored] = useState<StoredPick>({
    phase: 'idle',
    id: null,
    pool: null,
    roll: 0,
  });

  // The offer is only good while the item still exists and still belongs to
  // the pool it came from: ticking it elsewhere withdraws it.
  const live = useMemo(() => {
    if (stored.phase === 'idle' || !stored.pool) return null;
    const item = items.find((candidate) => candidate.id === stored.id);
    return item && fits(item, stored.pool) ? item : null;
  }, [items, stored]);

  if (stored.phase !== 'idle' && !live) {
    // Forget it for good, so undoing the tick does not bring the offer back.
    setStored({ phase: 'idle', id: null, pool: null, roll: stored.roll });
  }

  const pick = useMemo<PickState>(
    () =>
      live && stored.pool && stored.phase !== 'idle'
        ? { phase: stored.phase, item: live, pool: stored.pool, roll: stored.roll }
        : { phase: 'idle', item: null, pool: null, roll: stored.roll },
    [live, stored],
  );

  const startPick = useCallback(
    (pool: PickPool = 'todo') => {
      const item = actions.pick(pool);
      setStored((current) =>
        item
          ? { phase: 'shuffling', id: item.id, pool, roll: current.roll + 1 }
          : { phase: 'idle', id: null, pool: null, roll: current.roll },
      );
      return item;
    },
    [actions],
  );

  const revealPick = useCallback(() => {
    setStored((current) =>
      current.phase === 'shuffling' ? { ...current, phase: 'revealed' } : current,
    );
  }, []);

  const dismissPick = useCallback(() => {
    setStored((current) =>
      current.phase === 'idle'
        ? current
        : { phase: 'idle', id: null, pool: null, roll: current.roll },
    );
  }, []);

  const acceptPick = useCallback(() => {
    if (pick.phase !== 'revealed' || pick.item.status === 'done') return false;
    actions.makeNext(pick.item.id);
    dismissPick();
    return true;
  }, [actions, dismissPick, pick]);

  const rerollPick = useCallback(() => startPick(pick.pool ?? 'todo'), [pick.pool, startPick]);

  const poolSizes = useMemo(
    () => ({ todo: todo.length, undone: todo.length, done: done.length, both: todo.length + done.length }),
    [todo.length, done.length],
  );

  return {
    todo: todoSection,
    done: doneSection,
    window: shown,
    pick,
    poolSizes,
    startPick,
    revealPick,
    acceptPick,
    rerollPick,
    dismissPick,
  };
}
