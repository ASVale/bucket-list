import { allItems, type Collection, type ItemId, type Tracker } from '@/core';

/** When a typed-in item was made: the store puts the time in its id. */
function madeAt(id: ItemId): number | null {
  const time = /^custom-([0-9a-z]{8})-/.exec(id)?.[1];
  return time ? parseInt(time, 36) : null;
}

/**
 * On a checklist that has been started again, the items that were already on
 * it in the round before; the rest are new to this one. Undefined in the first
 * round.
 *
 * (`tracker.order` cannot say: every tick and untick brings it up to date.)
 * What was there when a round ended had either been left, and is in `left`, or
 * had been ticked, and so was made no later than that round's last tick.
 */
export function carriedOver(tracker: Tracker, collection: Collection): ItemId[] | undefined {
  const { rounds } = tracker;
  if (!rounds) return undefined;
  const left = new Set(rounds.left);
  const lastTick = Date.parse(rounds.lastFinishedAt);
  return allItems(collection, tracker)
    .map((item) => item.id)
    .filter((id) => left.has(id) || !((madeAt(id) ?? 0) > lastTick));
}
