import { useEffect, useRef, useState } from 'react';

import type { ItemId, ItemView, PickPool, Status } from '@/core';

import type { ListFormProps } from '../../contract';
import {
  DEFAULT_TIMING,
  inPool,
  shuffleSequence,
  stepDuration,
  upcomingAfter,
  type ShuffleTiming,
} from './queue';

/**
 * The Queue engine: behaviour shared by "choose one" lists (cinema tickets, a
 * chalkboard menu). Headless: it decides what is featured, what follows, and
 * where the randomiser has got to. The dress decides how all of that looks.
 *
 *   const queue = useQueue(props, { steps: 8, onStep: haptic.step });
 */

export interface QueueOptions extends Partial<ShuffleTiming> {
  /** Called as each flash appears, including the first: a haptic step, a click. */
  onStep?: () => void;
  /** Called at the moment the shuffle ends and `pick.phase` becomes 'revealed'. */
  onReveal?: (pick: ItemView) => void;
}

/** Where the randomiser is. Switch on `phase`. */
export type QueuePick =
  /** Nothing picked. `featured` is the real next item. */
  | { phase: 'idle' }
  | {
      phase: 'shuffling';
      /** Show this one now. Changes `sequence.length` times, slowing down. */
      flash: ItemView;
      /** Every item that will flash past, in order. Never ends on the pick. */
      sequence: ItemView[];
      /** Position of `flash` in `sequence`. A good React key for the flash. */
      index: number;
      /** What it will land on. For preparing artwork; do not show it yet. */
      pick: ItemView;
    }
  /** The shuffle has stopped. `pick` is also `featured` until resolved. */
  | { phase: 'revealed'; pick: ItemView };

export interface Queue {
  /**
   * The one on show. In order of precedence: the item being ticked, the
   * revealed pick, the top of the queue. Null when all are done (or the list
   * is empty) and nothing is picked. While shuffling it stays what it was, so
   * the result is not given away. May be a DONE item if the pool included them.
   */
  featured: ItemView | null;
  /** To-do items other than `featured`, in queue order. */
  upcoming: ItemView[];
  /** Done items, most recent first. */
  pile: ItemView[];

  pick: QueuePick;
  /**
   * Roll and start shuffling. Default pool 'todo'. Returns the pick, or null
   * (and stays idle) when nothing qualifies. Ignored, returning null, while a
   * shuffle or a tick is in progress.
   */
  startPick(pool?: PickPool): ItemView | null;
  /** Roll again from the same pool as last time. */
  rerollPick(): ItemView | null;
  /**
   * Put the revealed pick at the top of the queue and go idle; `featured` stays
   * the same item. Returns false and changes nothing if the pick is already
   * done: a done item has no place in the queue, so offer something else for
   * those (open it, pick again).
   */
  acceptPick(): boolean;
  /** Forget the pick and go back to the real next item. */
  dismissPick(): void;

  /** The item held by `beginTick`, or null. */
  ticking: ItemView | null;
  /**
   * Call when the tick animation starts. Holds `featured` on that item so
   * nothing can swap it mid-animation. Returns it, or null if there is nothing
   * to tick (nothing featured, already done, or a tick is under way).
   */
  beginTick(): ItemView | null;
  /**
   * Call when the tick animation has finished: records the tick and lets the
   * next item through. Safe to call twice. Works without `beginTick` for
   * dresses with an instant tick. Returns the id ticked, or null.
   */
  tickFeatured(): ItemId | null;
}

type PickRecord =
  | { phase: 'idle' }
  | { phase: 'shuffling'; id: ItemId; status: Status; sequence: ItemView[]; index: number }
  | { phase: 'revealed'; id: ItemId; status: Status };

const IDLE: PickRecord = { phase: 'idle' };

export function useQueue(props: ListFormProps, options: QueueOptions = {}): Queue {
  const { items, todo, done, next, actions } = props;
  const timing: ShuffleTiming = {
    steps: options.steps ?? DEFAULT_TIMING.steps,
    firstStepMs: options.firstStepMs ?? DEFAULT_TIMING.firstStepMs,
    lastStepMs: options.lastStepMs ?? DEFAULT_TIMING.lastStepMs,
  };

  const [record, setRecord] = useState<PickRecord>(IDLE);
  const [tickingId, setTickingId] = useState<ItemId | null>(null);
  const [pool, setPool] = useState<PickPool>('todo');

  // Everything is held by id and looked up afresh, because the list can change
  // underneath: ticked from the plain list, removed, undone.
  const held = record.phase === 'idle' ? null : (items.find((item) => item.id === record.id) ?? null);
  const pickIsStale = record.phase !== 'idle' && held?.status !== record.status;
  if (pickIsStale) setRecord(IDLE);

  const ticking = items.find((item) => item.id === tickingId && item.status === 'todo') ?? null;
  if (tickingId !== null && !ticking) setTickingId(null);

  let pick: QueuePick = { phase: 'idle' };
  if (held && !pickIsStale) {
    if (record.phase === 'revealed') pick = { phase: 'revealed', pick: held };
    if (record.phase === 'shuffling') {
      const { sequence, index } = record;
      pick = { phase: 'shuffling', flash: sequence[index], sequence, index, pick: held };
    }
  }

  const featured = ticking ?? (pick.phase === 'revealed' ? pick.pick : next);

  // Latest callbacks, so the timer below does not restart when they change.
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  });

  // The shuffle clock: one timer per flash.
  const shuffleIndex = pick.phase === 'shuffling' ? pick.index : -1;
  const shuffleLength = pick.phase === 'shuffling' ? pick.sequence.length : 0;
  const wait =
    shuffleIndex < 0 ? 0 : stepDuration(shuffleIndex, shuffleLength, timing);
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });
  useEffect(() => {
    if (shuffleIndex < 0) return;
    callbacks.current.onStep?.();
    const timer = setTimeout(() => {
      const last = shuffleIndex >= shuffleLength - 1;
      setRecord((current) => {
        if (current.phase !== 'shuffling') return current;
        return last
          ? { phase: 'revealed', id: current.id, status: current.status }
          : { ...current, index: shuffleIndex + 1 };
      });
      const now = pickRef.current;
      if (last && now.phase === 'shuffling') callbacks.current.onReveal?.(now.pick);
    }, wait);
    return () => clearTimeout(timer);
  }, [shuffleIndex, shuffleLength, wait]);

  // Guards a second `tickFeatured` before the list has caught up with the first.
  const justTicked = useRef<ItemId | null>(null);
  useEffect(() => {
    justTicked.current = null;
  }, [items]);

  const startPick = (from: PickPool = 'todo'): ItemView | null => {
    if (pick.phase === 'shuffling' || ticking) return null;
    const chosen = actions.pick(from);
    if (!chosen) return null;
    setPool(from);
    const sequence = shuffleSequence(inPool(items, from), chosen, timing.steps);
    const target = { id: chosen.id, status: chosen.status };
    if (sequence.length === 0) {
      setRecord({ phase: 'revealed', ...target });
      options.onReveal?.(chosen);
    } else {
      setRecord({ phase: 'shuffling', ...target, sequence, index: 0 });
    }
    return chosen;
  };

  const acceptPick = (): boolean => {
    if (pick.phase !== 'revealed' || pick.pick.status !== 'todo') return false;
    actions.makeNext(pick.pick.id);
    setRecord(IDLE);
    return true;
  };

  const beginTick = (): ItemView | null => {
    if (ticking || pick.phase === 'shuffling' || featured?.status !== 'todo') return null;
    setTickingId(featured.id);
    return featured;
  };

  const tickFeatured = (): ItemId | null => {
    if (featured?.status !== 'todo' || justTicked.current === featured.id) return null;
    justTicked.current = featured.id;
    setRecord(IDLE);
    setTickingId(null);
    actions.tick(featured.id);
    return featured.id;
  };

  return {
    featured,
    upcoming: upcomingAfter(todo, featured),
    pile: done,
    pick,
    startPick,
    rerollPick: () => startPick(pool),
    acceptPick,
    dismissPick: () => setRecord(IDLE),
    ticking,
    beginTick,
    tickFeatured,
  };
}
