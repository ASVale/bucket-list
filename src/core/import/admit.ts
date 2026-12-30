/** Puts what was read onto a list, all at once. */
import { BANDS, SENTIMENTS } from '../rating';
import { listOrder } from '../schedule/rounds';
import { emptyRatings } from '../tracker';
import type { Collection, Entry, Item, ItemId, Tracker } from '../types';

import type { Arrival } from './build';
import { bandOf } from './values';

export interface Arriving extends Arrival {
  item: Item;
}

/**
 * Give things a place by a score out of 10: in its band, beside whatever is
 * there with a score like it, and below anything equal. One that had a place
 * already leaves it.
 */
export function placeRated(ratings: Tracker['ratings'], rated: readonly { id: ItemId; score: number }[]): Tracker['ratings'] {
  if (rated.length === 0) return ratings;
  const moving = new Set(rated.map(({ id }) => id));
  const placed = emptyRatings();
  for (const band of SENTIMENTS) {
    const [low, high] = BANDS[band];
    const those = ratings[band];
    placed[band] = [
      // As `scoreOf` works it out, without looking for each one.
      ...those.map((id, at) => ({ id, score: high - ((high - low) * at) / those.length })).filter(({ id }) => !moving.has(id)),
      ...rated.filter(({ score }) => bandOf(score) === band),
    ].sort((a, b) => b.score - a.score).map(({ id }) => id);
  }
  return placed;
}

/**
 * Add things that may already be done, dated, rated and noted. What is still to
 * do joins the bottom of the queue in the order given. A rating is a place among
 * the others and not a number kept, so each goes into its band beside whatever
 * is there with a score like it: below anything equal, which was there first.
 */
export function admit(collection: Collection, tracker: Tracker, arrivals: readonly Arriving[]): Tracker {
  const known = new Set([
    ...collection.items.map(({ id }) => id),
    ...tracker.customItems.map(({ id }) => id),
    ...Object.keys(tracker.entries),
  ]);
  const fresh = arrivals.filter(({ item }) => !known.has(item.id) && Boolean(known.add(item.id)));
  if (fresh.length === 0) return tracker;

  const joined: Tracker = {
    ...tracker,
    customItems: [...tracker.customItems, ...fresh.map(({ item }) => item)],
    queue: [...tracker.queue, ...fresh.map(({ item }) => item.id)],
  };
  // Taken while they are all still in the queue: ticked ones keep a place too.
  const order = collection.kind === 'checklist' ? listOrder(collection, joined) : undefined;

  const entries = { ...tracker.entries };
  const done = new Set<string>();
  const rated: { id: ItemId; score: number }[] = [];
  for (const { item, done: isDone, doneAt, score, note, due } of fresh) {
    const entry: Entry = { itemId: item.id, status: isDone ? 'done' : 'todo' };
    if (isDone) {
      done.add(item.id);
      if (doneAt) entry.doneAt = doneAt;
      if (score !== undefined) {
        entry.sentiment = bandOf(score);
        rated.push({ id: item.id, score });
      }
    }
    if (note) entry.note = note;
    if (due) entry.due = due;
    if (isDone || note || due) entries[item.id] = entry;
  }
  return {
    ...joined,
    entries,
    ratings: placeRated(tracker.ratings, rated),
    queue: joined.queue.filter((id) => !done.has(id)),
    ...(tracker.shortlist && {
      shortlist: [...tracker.shortlist, ...fresh.map(({ item }) => item.id).filter((id) => !done.has(id))],
    }),
    ...(order && { order }),
  };
}

/** Takes the same things off again, with everything recorded about them. */
export function sendBack(tracker: Tracker, ids: readonly ItemId[]): Tracker {
  const gone = new Set(ids);
  const stays = (id: ItemId) => !gone.has(id);
  const ratings = emptyRatings();
  for (const band of SENTIMENTS) ratings[band] = tracker.ratings[band].filter(stays);
  return {
    ...tracker,
    customItems: tracker.customItems.filter(({ id }) => stays(id)),
    entries: Object.fromEntries(Object.entries(tracker.entries).filter(([id]) => stays(id))),
    queue: tracker.queue.filter(stays),
    ...(tracker.shortlist && { shortlist: tracker.shortlist.filter(stays) }),
    ratings,
    ...(tracker.order && { order: tracker.order.filter(stays) }),
  };
}
