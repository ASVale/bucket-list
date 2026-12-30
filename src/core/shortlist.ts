/**
 * The shortlist. A ready-made set comes with far more on it than anybody means
 * to do next (195 countries, 214 fells), so the person chooses some, and those
 * come first. `tracker.shortlist` only says which; `tracker.queue` has the order
 * of everything still to do, and toViews puts the chosen ones in front.
 */
import { makeNext, reorder } from './rank';
import type { Collection, ItemId, Tracker } from './types';

/**
 * Which lists keep one apart from the rest: ready-made sets, and no others. On
 * a list of any other kind the person put everything there themselves, so all of
 * it is the shortlist already.
 */
export const hasShortlist = ({ kind }: Pick<Collection, 'kind'>): boolean => kind === 'set';

const isTodo = (tracker: Tracker, id: ItemId) => tracker.entries[id]?.status !== 'done';

/** What they typed in themselves they meant to do, so it is on from the start. */
const typedIn = (tracker: Tracker) => tracker.customItems.map(({ id }) => id).filter((id) => isTodo(tracker, id));

/** The ids chosen on a set, in no particular order. Null on a list where everything is. */
export function shortlistOf(collection: Pick<Collection, 'kind'>, tracker: Tracker): ReadonlySet<ItemId> | null {
  return hasShortlist(collection) ? new Set(tracker.shortlist ?? typedIn(tracker)) : null;
}

/** A tracker on a set that has never had a shortlist is given one: `first`, and whatever they typed in. */
export function withShortlist(collection: Pick<Collection, 'kind'>, tracker: Tracker, first: readonly ItemId[] = []): Tracker {
  if (!hasShortlist(collection) || tracker.shortlist) return tracker;
  const todo = first.filter((id) => isTodo(tracker, id) && tracker.queue.includes(id));
  return { ...tracker, shortlist: [...new Set([...todo, ...typedIn(tracker)])] };
}

/** Put something still to do on the shortlist, at the foot of it. */
export function shortlist(tracker: Tracker, collection: Collection, itemId: ItemId): Tracker {
  const chosen = shortlistOf(collection, tracker);
  if (!chosen || chosen.has(itemId) || !tracker.queue.includes(itemId)) return tracker;
  const others = tracker.queue.filter((id) => id !== itemId);
  let foot = 0;
  others.forEach((id, at) => chosen.has(id) && (foot = at + 1));
  return {
    ...tracker,
    queue: [...others.slice(0, foot), itemId, ...others.slice(foot)],
    shortlist: [...chosen, itemId],
  };
}

/** Take something off the shortlist. It goes back to where the set has it, among the rest. */
export function unshortlist(tracker: Tracker, collection: Collection, itemId: ItemId): Tracker {
  const chosen = shortlistOf(collection, tracker);
  if (!chosen?.has(itemId)) return tracker;
  const place = new Map([...collection.items, ...tracker.customItems].map(({ id }, at) => [id, at]));
  const own = place.get(itemId) ?? Infinity;
  const others = tracker.queue.filter((id) => id !== itemId);
  const before = others.findIndex((id) => !chosen.has(id) && (place.get(id) ?? Infinity) > own);
  const at = before === -1 ? others.length : before;
  return {
    ...tracker,
    queue: tracker.queue.includes(itemId) ? [...others.slice(0, at), itemId, ...others.slice(at)] : tracker.queue,
    shortlist: [...chosen].filter((id) => id !== itemId),
  };
}

/** "Do next": to the top of the queue, and on the shortlist if it was not. */
export function doNext(tracker: Tracker, collection: Collection, itemId: ItemId): Tracker {
  if (!tracker.queue.includes(itemId)) return tracker;
  const chosen = shortlistOf(collection, tracker);
  return {
    ...tracker,
    queue: makeNext(tracker.queue, itemId),
    ...(chosen && !chosen.has(itemId) && { shortlist: [...chosen, itemId] }),
  };
}

/** Apply a dragged order: see `reorder` in `rank.ts`. */
export const reorderTracker = (tracker: Tracker, order: readonly ItemId[]): Tracker => ({
  ...tracker,
  queue: reorder(tracker.queue, order),
});
