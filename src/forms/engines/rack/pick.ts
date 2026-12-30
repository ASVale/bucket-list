import type { ItemId, ItemView, PickPool, Status } from '@/core';

/** The randomiser: `idle → shuffling → revealed`, and back to `idle`. */
export type PickPhase = 'idle' | 'shuffling' | 'revealed';

export interface PickState {
  phase: PickPhase;
  pool: PickPool;
  itemId: ItemId | null;
  /** The item's status when it was picked, to notice it being ticked since. */
  status: Status | null;
  /** Ids to hop across, ending on the pick. */
  path: ItemId[];
  /** True when the last roll found nothing in the pool. */
  nothingToPick: boolean;
  /** Goes up on every successful roll: a key for reveal animations. */
  roll: number;
}

export type PickEvent =
  | { type: 'rolled'; pool: PickPool; item: ItemView | null; path: ItemId[] }
  | { type: 'landed' }
  | { type: 'dismissed' };

export const idlePick: PickState = {
  phase: 'idle',
  pool: 'todo',
  itemId: null,
  status: null,
  path: [],
  nothingToPick: false,
  roll: 0,
};

export function pickReducer(state: PickState, event: PickEvent): PickState {
  switch (event.type) {
    case 'rolled':
      if (!event.item) {
        return { ...idlePick, pool: event.pool, nothingToPick: true, roll: state.roll };
      }
      return {
        phase: 'shuffling',
        pool: event.pool,
        itemId: event.item.id,
        status: event.item.status,
        path: event.path,
        nothingToPick: false,
        roll: state.roll + 1,
      };
    case 'landed':
      return state.phase === 'shuffling' ? { ...state, phase: 'revealed' } : state;
    case 'dismissed':
      return { ...idlePick, pool: state.pool, roll: state.roll };
  }
}

/**
 * The state as it should be shown, given the items as they are now. A pick
 * that has been ticked, undone or removed underneath the randomiser no longer
 * means anything, so it reads as idle.
 */
export function livePick(
  state: PickState,
  itemOf: (id: ItemId) => ItemView | undefined,
): { state: PickState; item: ItemView | null } {
  if (state.phase === 'idle' || !state.itemId) return { state, item: null };
  const item = itemOf(state.itemId);
  if (!item || item.status !== state.status) {
    return { state: { ...idlePick, pool: state.pool, roll: state.roll }, item: null };
  }
  return { state, item };
}

/**
 * The containers to hop across, ending on `target`. Near the target it walks
 * neighbour to neighbour, turning at the ends of the run; over a distance it
 * strides out from `start` and shortens its step as it arrives.
 *
 * `candidates` are the ids in rack order; `start` and `target` are indexes
 * into them. Consecutive hops are always different containers.
 */
export function hopPath(
  candidates: readonly ItemId[],
  start: number,
  target: number,
  hops = 11,
): ItemId[] {
  const count = candidates.length;
  if (target < 0 || target >= count) return [];
  if (count === 1) return [candidates[target]];

  const from = Math.min(count - 1, Math.max(0, start));
  const distance = Math.abs(target - from);
  if (distance < hops) {
    // Walk backwards from the target, bouncing off the ends.
    let direction = from < target || target === count - 1 ? -1 : 1;
    let at = target;
    const path = [target];
    while (path.length < hops) {
      if (at + direction < 0 || at + direction >= count) direction = -direction;
      at += direction;
      path.push(at);
    }
    return path.reverse().map((index) => candidates[index]);
  }

  const path: number[] = [];
  for (let hop = 0; hop < hops; hop++) {
    const along = hop / (hops - 1);
    const eased = 1 - (1 - along) ** 2.4;
    const index = Math.round(from + (target - from) * eased);
    if (path[path.length - 1] !== index) path.push(index);
  }
  return path.map((index) => candidates[index]);
}
