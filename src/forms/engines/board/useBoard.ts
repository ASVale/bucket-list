import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ItemId, PickPool } from '@/core';

import type { ListFormProps } from '../../contract';
import {
  buildSlots,
  paginate,
  shuffleSequence,
  type BoardPage,
  type BoardSection,
  type BoardSlot,
} from './layout';

/**
 * The Board engine: a fixed set of slots you fill in, where the gaps matter
 * (a sticker album, beer mats on a bar). This hook owns the behaviour and
 * knows nothing about how any of it looks.
 *
 *   const board = useBoard(props, { pageSize: 20, columns: 4 });
 *   board.pages[0].slots.map(...)      // draw a page
 *   board.pick.phase                    // draw the randomiser
 *
 * What stays with the dress: the tick animation (call `props.actions.tick`
 * when it has finished), which page is showing, and every pixel.
 */

export interface BoardOptions {
  /**
   * Most slots on a page. Give a function to choose it from the size of each
   * section (see `pageFill`); keep that function stable with `useCallback`.
   */
  pageSize: number | ((sectionTotals: number[]) => number);
  /** Slots per row, so rebalancing moves whole rows. Default 1. */
  columns?: number;
  /** Fewest slots to strand on a section's last page. Default 1. */
  minOnPage?: number;
  /**
   * How long the pick stays in `shuffling` before it becomes `revealed`.
   * Default 900 ms. 0 reveals at once (use it for reduced motion).
   */
  shuffleMs?: number;
  /** Length of `pick.sequence`, including the final slot. Default 7. */
  shuffleSteps?: number;
}

export type PickPhase = 'idle' | 'shuffling' | 'revealed';

export interface BoardPick {
  /**
   * idle       nothing on show
   * shuffling  `slot` is already decided; play the anticipation
   * revealed   show `slot` and offer accept / reroll / dismiss
   */
  phase: PickPhase;
  /**
   * The chosen slot, null when idle. It is live: if the item is ticked while
   * on show, `slot.got` turns true.
   */
  slot: BoardSlot | null;
  /**
   * Slots to flash through while shuffling. The last one is `slot`. Share
   * `shuffleMs` between them; it may hold only `slot` itself.
   */
  sequence: BoardSlot[];
  /** The pool this pick was drawn from. */
  pool: PickPool;
  /** Goes up by one with every pick, so it can key an animation. */
  roll: number;
  /** False when there is nothing to accept: idle, or already filled. */
  canAccept: boolean;
  /**
   * True after a pick found nothing (for example every slot is filled and the
   * pool is 'todo'). `phase` is then 'idle'. Cleared by the next pick or by
   * `dismissPick`.
   */
  nothingLeft: boolean;
}

export interface Board {
  /** Every slot, in printed order. Filled and empty alike. */
  slots: BoardSlot[];
  /** Slots grouped by `item.group`, in first-seen order. */
  sections: BoardSection[];
  /** Sections cut into pages. Empty when the list is empty. */
  pages: BoardPage[];
  /** The page size in use, after `options.pageSize` has been worked out. */
  pageSize: number;
  /** The slot at the top of the queue, or null when everything is filled. */
  nextSlot: BoardSlot | null;
  /** The live slot for an item, or null if it has none. */
  slotOf(itemId: ItemId): BoardSlot | null;
  /** Index into `pages` of the page holding an item, or -1. */
  pageOf(itemId: ItemId): number;

  /** The randomiser, as something to draw. */
  pick: BoardPick;
  /**
   * Draw one. Returns false, and sets `pick.nothingLeft`, when the pool is
   * empty. Pool defaults to 'todo'. Calling it again starts a new roll.
   */
  startPick(pool?: PickPool): boolean;
  /**
   * Take the pick: moves it to the top of the queue and goes back to idle.
   * Returns the slot so the dress can go to it, or null if there was nothing
   * to accept (see `pick.canAccept`), in which case nothing changes.
   */
  acceptPick(): BoardSlot | null;
  /** Draw again, from the same pool unless another is given. */
  rerollPick(pool?: PickPool): boolean;
  /** Put the randomiser away without changing anything. */
  dismissPick(): void;
}

interface PickState {
  phase: PickPhase;
  itemId: ItemId | null;
  sequenceIds: ItemId[];
  pool: PickPool;
  roll: number;
  nothingLeft: boolean;
}

const IDLE: PickState = {
  phase: 'idle',
  itemId: null,
  sequenceIds: [],
  pool: 'todo',
  roll: 0,
  nothingLeft: false,
};

export function useBoard(props: ListFormProps, options: BoardOptions): Board {
  const { collection, items, next, actions } = props;
  const { columns, minOnPage, shuffleMs = 900, shuffleSteps = 7 } = options;
  const nextId = next?.id ?? null;

  const { slots, sections } = useMemo(
    () => buildSlots(collection, items, nextId),
    [collection, items, nextId],
  );

  const sizeOption = options.pageSize;
  const pageSize = useMemo(
    () =>
      typeof sizeOption === 'function'
        ? sizeOption(sections.map((section) => section.total))
        : sizeOption,
    [sizeOption, sections],
  );

  const pages = useMemo(
    () => paginate(sections, { pageSize, columns, minOnPage }),
    [sections, pageSize, columns, minOnPage],
  );

  const slotById = useMemo(() => new Map(slots.map((slot) => [slot.id, slot])), [slots]);
  const pageById = useMemo(
    () => new Map(pages.flatMap((page) => page.slots.map((slot) => [slot.id, page.index] as const))),
    [pages],
  );
  const slotOf = useCallback((itemId: ItemId) => slotById.get(itemId) ?? null, [slotById]);
  const pageOf = useCallback((itemId: ItemId) => pageById.get(itemId) ?? -1, [pageById]);

  // ---- the randomiser -----------------------------------------------------

  const [state, setState] = useState<PickState>(IDLE);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stopTimer, [stopTimer]);

  const startPick = useCallback(
    (pool: PickPool = 'todo') => {
      stopTimer();
      const picked = actions.pick(pool);
      const final = picked ? slotById.get(picked.id) : undefined;
      if (!final) {
        setState((current) => ({ ...IDLE, pool, roll: current.roll, nothingLeft: true }));
        return false;
      }
      const candidates = slots.filter(
        (slot) => pool === 'both' || slot.got === (pool === 'done'),
      );
      const sequenceIds = shuffleSequence(candidates, final, shuffleSteps).map((slot) => slot.id);
      setState((current) => ({
        phase: shuffleMs > 0 ? 'shuffling' : 'revealed',
        itemId: final.id,
        sequenceIds,
        pool,
        roll: current.roll + 1,
        nothingLeft: false,
      }));
      if (shuffleMs > 0) {
        timer.current = setTimeout(() => {
          timer.current = null;
          setState((current) =>
            current.phase === 'shuffling' ? { ...current, phase: 'revealed' } : current,
          );
        }, shuffleMs);
      }
      return true;
    },
    [actions, slotById, slots, shuffleMs, shuffleSteps, stopTimer],
  );

  const dismissPick = useCallback(() => {
    stopTimer();
    setState((current) => ({ ...IDLE, roll: current.roll }));
  }, [stopTimer]);

  const pick = useMemo<BoardPick>(() => {
    const slot = state.itemId ? (slotById.get(state.itemId) ?? null) : null;
    // The item was removed from the list while on show: nothing to draw.
    const phase = slot ? state.phase : 'idle';
    return {
      phase,
      slot,
      sequence: slot ? state.sequenceIds.flatMap((id) => slotById.get(id) ?? []) : [],
      pool: state.pool,
      roll: state.roll,
      canAccept: phase !== 'idle' && slot !== null && !slot.got,
      nothingLeft: state.nothingLeft,
    };
  }, [state, slotById]);

  const acceptPick = useCallback(() => {
    const { slot, canAccept } = pick;
    if (!slot || !canAccept) return null;
    actions.makeNext(slot.id);
    dismissPick();
    return slot;
  }, [actions, dismissPick, pick]);

  const rerollPick = useCallback(
    (pool?: PickPool) => startPick(pool ?? state.pool),
    [startPick, state.pool],
  );

  return {
    slots,
    sections,
    pages,
    pageSize,
    nextSlot: nextId ? slotOf(nextId) : null,
    slotOf,
    pageOf,
    pick,
    startPick,
    acceptPick,
    rerollPick,
    dismissPick,
  };
}
