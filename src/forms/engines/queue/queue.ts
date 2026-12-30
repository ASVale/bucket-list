import { candidatesFor, type ItemView, type PickPool } from '@/core';

/** Pure helpers behind `useQueue`. No React, no timers, no look. */

export interface ShuffleTiming {
  /** How many items flash past before the pick is shown. 0 = reveal at once. */
  steps: number;
  /** How long the first flash stays up, in ms. */
  firstStepMs: number;
  /** How long the last flash stays up, in ms. Longer than the first = slowing down. */
  lastStepMs: number;
}

export const DEFAULT_TIMING: ShuffleTiming = { steps: 9, firstStepMs: 70, lastStepMs: 220 };

/** Items the shuffle may flash: the same pool the pick came from. */
export function inPool(items: readonly ItemView[], pool: PickPool): ItemView[] {
  return candidatesFor(items, { pool });
}

/**
 * The run of items to flash before `pick` is revealed. Never shows the same
 * item twice in a row, and never ends on the pick itself (that would give the
 * result away). Empty when the pick is the only candidate: there is nothing to
 * shuffle.
 */
export function shuffleSequence(
  candidates: readonly ItemView[],
  pick: ItemView,
  steps: number,
  rng: () => number = Math.random,
): ItemView[] {
  if (!candidates.some((item) => item.id !== pick.id)) return [];
  const sequence: ItemView[] = [];
  let following = pick;
  for (let step = 0; step < steps; step++) {
    const options = candidates.filter((item) => item.id !== following.id);
    following = options[Math.min(options.length - 1, Math.floor(rng() * options.length))];
    sequence.unshift(following);
  }
  return sequence;
}

/** How long flash number `index` stays up: an accelerating slow-down. */
export function stepDuration(index: number, count: number, timing: ShuffleTiming): number {
  if (count <= 1) return timing.lastStepMs;
  const along = Math.min(1, Math.max(0, index / (count - 1)));
  return Math.round(timing.firstStepMs + (timing.lastStepMs - timing.firstStepMs) * along * along);
}

/** The queue behind the featured item, in order. */
export function upcomingAfter(
  todo: readonly ItemView[],
  featured: ItemView | null,
): ItemView[] {
  return todo.filter((item) => item.id !== featured?.id);
}
