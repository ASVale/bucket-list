/**
 * Keeping a group's shared ticks and the group's list on one member's device in step.
 * What that does to their own list of the same things is in `groupLists.ts`.
 *
 * Both sides can change between two looks: a member ticks on the group, or the
 * person ticks on the list's own screen. `inStep` remembers which items were
 * done on both sides last time, which is what tells "newly ticked here" apart
 * from "un-ticked there".
 */
import type { ItemId } from '../types';

export interface SharedTick {
  /** User id of whoever ticked it. */
  by: string;
  /** ISO 8601. */
  at: string;
}

export interface Reconciled {
  ticks: Record<ItemId, SharedTick>;
  /** Changes to make to the list on the device: a date to tick, null to un-tick. */
  own: { itemId: ItemId; doneAt: string | null }[];
  inStep: ItemId[];
}

/**
 * @param mine what the list on the device says is done, item id → ISO date
 */
export function reconcileShared(
  ticks: Record<ItemId, SharedTick>,
  mine: Record<ItemId, string>,
  inStep: readonly ItemId[],
  myId: string,
): Reconciled {
  const before = new Set(inStep);
  const next: Record<ItemId, SharedTick> = {};
  const own: Reconciled['own'] = [];

  for (const [itemId, tick] of Object.entries(ticks)) {
    if (Object.hasOwn(mine, itemId)) {
      // Whoever ticked it may say later that it was another day.
      next[itemId] = tick.by === myId && before.has(itemId) && tick.at !== mine[itemId] ? { ...tick, at: mine[itemId] } : tick;
    } else if (!before.has(itemId)) {
      // New from the group.
      next[itemId] = tick;
      own.push({ itemId, doneAt: tick.at });
    }
    // Otherwise the person un-ticked it on the device: it goes from both.
  }
  for (const [itemId, at] of Object.entries(mine)) {
    if (Object.hasOwn(ticks, itemId)) continue;
    if (before.has(itemId)) own.push({ itemId, doneAt: null });
    else next[itemId] = { by: myId, at };
  }
  return { ticks: next, own, inStep: Object.keys(next) };
}
