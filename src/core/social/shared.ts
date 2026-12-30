/**
 * Keeping a group's shared ticks and one member's own copy of the list in step.
 *
 * Both sides can change between two looks: a member ticks on the group, or the
 * person ticks on their own list screen. `inStep` remembers which items were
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
  /** Changes to make to the person's own list: a date to tick, null to un-tick. */
  own: { itemId: ItemId; doneAt: string | null }[];
  inStep: ItemId[];
}

/**
 * @param mine what the person's own list says is done, item id → ISO date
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
      next[itemId] = tick;
    } else if (!before.has(itemId)) {
      // New from the group.
      next[itemId] = tick;
      own.push({ itemId, doneAt: tick.at });
    }
    // Otherwise the person un-ticked it on their own list: it goes from both.
  }
  for (const [itemId, at] of Object.entries(mine)) {
    if (Object.hasOwn(ticks, itemId)) continue;
    if (before.has(itemId)) own.push({ itemId, doneAt: null });
    else next[itemId] = { by: myId, at };
  }
  return { ticks: next, own, inStep: Object.keys(next) };
}
