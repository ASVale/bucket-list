import { picturePart } from '../pictures';
import { reorder } from '../rank';
import { keepMarks } from '../social/told';
import { allItems, emptyRatings, untick } from '../tracker';
import type { Collection, Entry, Item, ItemId, Tracker } from '../types';

/**
 * Checklists (shopping, packing) are ticked through and then started again.
 * Ticking takes an item out of the queue, so its place has to be remembered
 * separately (`tracker.order`) for the list to come back the way it was.
 */

/** Every item id, ticked or not, in the order the user has put them in. */
export function listOrder(collection: Collection, tracker: Tracker): ItemId[] {
  const ids = allItems(collection, tracker).map((item) => item.id);
  const known = new Set(ids);
  const remembered = (tracker.order ?? []).filter((id) => known.has(id));
  const already = new Set(remembered);
  const all = [...remembered, ...ids.filter((id) => !already.has(id))];
  // Items still to do may have been dragged since: they swap places among
  // themselves, and ticked items stay put.
  return reorder(all, tracker.queue);
}

/** Undo a tick on a checklist: the item goes back to its place, not to the top. */
export function untickInPlace(tracker: Tracker, collection: Collection, itemId: ItemId): Tracker {
  const next = untick(tracker, itemId);
  if (next === tracker) return tracker;
  const order = listOrder(collection, tracker);
  const queued = new Set(next.queue);
  return { ...next, order, queue: order.filter((id) => queued.has(id)) };
}

/**
 * Un-tick everything and begin the next round. Order, notes and typed-in items
 * stay. Ratings go with the ticks. So do the due dates of ticked items, which
 * belonged to the round just finished, and the target if everything was done;
 * dates on items not yet done still stand.
 *
 * Only for `checklist` lists (anywhere else it would destroy a history), and
 * only when something has been ticked, so pressing it twice does no harm.
 */
export function startAgain(tracker: Tracker, collection: Collection, now: Date): Tracker {
  if (collection.kind !== 'checklist') return tracker;
  const items = allItems(collection, tracker);
  const doneEntries = items
    .map((item) => tracker.entries[item.id])
    .filter((entry): entry is Entry => entry?.status === 'done');
  if (doneEntries.length === 0) return tracker;

  const entries: Record<ItemId, Entry> = {};
  for (const [itemId, before] of Object.entries(tracker.entries)) {
    const { status, note, due } = before;
    const entry: Entry = { itemId, status: 'todo', ...picturePart(before) };
    if (note) entry.note = note;
    if (due && status === 'todo') entry.due = due;
    if (entry.note || entry.due || entry.pictures || entry.visits) entries[itemId] = keepMarks(before, entry);
  }

  const times = doneEntries.map((entry) => Date.parse(entry.doneAt ?? '')).filter((t) => !Number.isNaN(t));
  const order = listOrder(collection, tracker);
  const next: Tracker = {
    ...tracker,
    entries,
    order,
    queue: order,
    ratings: emptyRatings(),
    rounds: {
      completed: (tracker.rounds?.completed ?? 0) + 1,
      lastFinishedAt: new Date(times.length > 0 ? Math.max(...times) : now).toISOString(),
      left: order.filter((id) => tracker.entries[id]?.status !== 'done'),
    },
  };
  if (doneEntries.length === items.length) delete next.target;
  return next;
}

/**
 * The items that were still unticked when the last round was ended. That is
 * all the data can say: they may have been forgotten or simply not needed, so
 * word it as "not ticked last time". Empty before the first round is over.
 */
export function leftLastTime(tracker: Tracker, collection: Collection): Item[] {
  const left = new Set(tracker.rounds?.left ?? []);
  return left.size === 0 ? [] : allItems(collection, tracker).filter((item) => left.has(item.id));
}
