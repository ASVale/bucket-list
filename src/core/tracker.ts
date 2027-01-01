import { flags } from '@/config/flags';

import { isPicture, picturePart, picturesOf } from './pictures';
import { commitRating, scoreOf, type Comparison } from './rating';
import { dueStatus, isCalendarDate, isClockTime } from './schedule/calendar';
import { shortlistOf, withShortlist } from './shortlist';
import { keepMarks } from './social/told';
import type {
  Collection,
  Due,
  Entry,
  Item,
  ItemId,
  ItemPicture,
  ItemView,
  Sentiment,
  Stats,
  Tracker,
  Visit,
} from './types';
import { addVisit, visitsOf } from './visits';

/** A done item used to seed a tracker (sample data, imports). */
export interface SeedDone {
  itemId: ItemId;
  doneAt: string;
  sentiment?: Sentiment;
  note?: string;
  /** A picture from the first time. */
  picture?: ItemPicture;
  /**
   * Times it was gone back to after `doneAt`, in any order. They are kept by the
   * same rules as one written down by hand (`addVisit`), and change nothing that
   * is counted: `doneAt` stays the first time.
   */
  visits?: Visit[];
}

/** A due date used to seed a tracker. */
export interface SeedDue extends Due {
  itemId: ItemId;
}

export interface TrackerSeed {
  /** Done items. Within a sentiment band, earlier in this array = rated higher. */
  done?: SeedDone[];
  /**
   * Ids to put at the top of the queue, in order. The rest keep list order. On a
   * ready-made set these are the shortlist.
   */
  queueFirst?: ItemId[];
  /** Due dates for things still to do. Dates on done items are ignored. */
  due?: SeedDue[];
}

export function emptyRatings(): Record<Sentiment, ItemId[]> {
  return { loved: [], liked: [], meh: [] };
}

export function createTracker(collection: Collection, seed: TrackerSeed = {}): Tracker {
  const known = new Set(collection.items.map((item) => item.id));
  const entries: Record<ItemId, Entry> = {};
  const ratings = emptyRatings();

  for (const done of seed.done ?? []) {
    if (!known.has(done.itemId) || entries[done.itemId]) continue;
    entries[done.itemId] = {
      itemId: done.itemId,
      status: 'done',
      doneAt: done.doneAt,
      sentiment: done.sentiment,
      note: done.note,
      ...(isPicture(done.picture) && { pictures: [done.picture] }),
    };
    if (done.sentiment) ratings[done.sentiment].push(done.itemId);
  }

  for (const { itemId, on, at } of seed.due ?? []) {
    if (!known.has(itemId) || entries[itemId] || !isCalendarDate(on)) continue;
    entries[itemId] = { itemId, status: 'todo', due: isClockTime(at) ? { on, at } : { on } };
  }
  const isDone = (id: ItemId) => entries[id]?.status === 'done';

  const first = (seed.queueFirst ?? []).filter(
    (id, index, all) => known.has(id) && !isDone(id) && all.indexOf(id) === index,
  );
  const rest = collection.items
    .map((item) => item.id)
    .filter((id) => !isDone(id) && !first.includes(id));

  let tracker: Tracker = {
    collectionId: collection.id,
    entries,
    queue: [...first, ...rest],
    ratings,
    customItems: [],
  };
  for (const done of seed.done ?? []) {
    // Only on the entry this seed made: a second seed for the same thing was passed over above.
    if (entries[done.itemId]?.doneAt !== done.doneAt) continue;
    for (const visit of done.visits ?? []) tracker = addVisit(tracker, done.itemId, visit);
  }
  return withShortlist(collection, tracker, first);
}

/** The collection's items followed by anything the user typed in. */
export function allItems(collection: Collection, tracker: Tracker): Item[] {
  return [...collection.items, ...tracker.customItems];
}

function removeFromRatings(
  ratings: Record<Sentiment, ItemId[]>,
  itemId: ItemId,
): Record<Sentiment, ItemId[]> {
  return {
    loved: ratings.loved.filter((id) => id !== itemId),
    liked: ratings.liked.filter((id) => id !== itemId),
    meh: ratings.meh.filter((id) => id !== itemId),
  };
}

/** The shortlist without one thing on it, where there is a shortlist. */
const offShortlist = ({ shortlist }: Tracker, itemId: ItemId): Pick<Tracker, 'shortlist'> =>
  shortlist?.includes(itemId) ? { shortlist: shortlist.filter((id) => id !== itemId) } : {};

/** Mark an item done at `at`. Ticking a done item only leaves it as it was. */
export function tick(tracker: Tracker, itemId: ItemId, at: Date): Tracker {
  const existing = tracker.entries[itemId];
  if (existing?.status === 'done') return tracker;
  return {
    ...tracker,
    entries: {
      ...tracker.entries,
      [itemId]: { ...existing, itemId, status: 'done', doneAt: at.toISOString() },
    },
    queue: tracker.queue.filter((id) => id !== itemId),
    ...offShortlist(tracker, itemId),
  };
}

/**
 * Undo a tick. The item returns to the top of the queue (an undo is nearly
 * always "I tapped the thing I was about to do"), on the shortlist where there
 * is one, and loses its date and rating. Its note, picture, due date and later
 * visits are kept.
 */
export function untick(tracker: Tracker, itemId: ItemId): Tracker {
  const existing = tracker.entries[itemId];
  if (existing?.status !== 'done') return tracker;
  const entry: Entry = { itemId, status: 'todo', ...picturePart(existing) };
  if (existing.note) entry.note = existing.note;
  if (existing.due) entry.due = existing.due;
  // Only where the film is: when it was watched and how it was are being taken back.
  if (existing.letterboxd?.link) entry.letterboxd = { link: existing.letterboxd.link };
  return {
    ...tracker,
    entries: { ...tracker.entries, [itemId]: keepMarks(existing, entry) },
    queue: [itemId, ...tracker.queue.filter((id) => id !== itemId)],
    ...(tracker.shortlist && { shortlist: [itemId, ...tracker.shortlist.filter((id) => id !== itemId)] }),
    ratings: removeFromRatings(tracker.ratings, itemId),
  };
}

/** Change when a done item was done. No effect on items that are not done. */
export function setDoneAt(tracker: Tracker, itemId: ItemId, at: Date): Tracker {
  const existing = tracker.entries[itemId];
  if (existing?.status !== 'done') return tracker;
  return {
    ...tracker,
    entries: { ...tracker.entries, [itemId]: { ...existing, doneAt: at.toISOString() } },
  };
}

/** Set or clear (empty / whitespace-only) the note on any item. */
export function setNote(tracker: Tracker, itemId: ItemId, note: string): Tracker {
  const existing: Entry = tracker.entries[itemId] ?? { itemId, status: 'todo' };
  const trimmed = note.trim();
  const entry: Entry = { ...existing };
  if (trimmed) entry.note = trimmed;
  else delete entry.note;
  return { ...tracker, entries: { ...tracker.entries, [itemId]: entry } };
}

/**
 * Store a finished (or skipped-part-way) head-to-head placement. Only done
 * items can be rated; anything else leaves the tracker unchanged.
 */
export function applyRating(tracker: Tracker, comparison: Comparison): Tracker {
  const existing = tracker.entries[comparison.itemId];
  if (existing?.status !== 'done') return tracker;
  return {
    ...tracker,
    entries: {
      ...tracker.entries,
      [comparison.itemId]: { ...existing, sentiment: comparison.sentiment },
    },
    ratings: commitRating(tracker.ratings, comparison),
  };
}

/**
 * Add an item the user typed in. It joins the bottom of the queue, and the
 * shortlist where there is one: they would not have typed it otherwise. An id that
 * is already in use (custom item, queued item or touched item) is refused.
 */
export function addItem(tracker: Tracker, item: Item): Tracker {
  if (
    tracker.customItems.some((existing) => existing.id === item.id) ||
    tracker.queue.includes(item.id) ||
    tracker.entries[item.id]
  ) {
    return tracker;
  }
  return {
    ...tracker,
    customItems: [...tracker.customItems, item],
    queue: [...tracker.queue, item.id],
    ...(tracker.shortlist && { shortlist: [...tracker.shortlist, item.id] }),
  };
}

/** Remove an item the user typed in, with all its progress. */
export function removeCustomItem(tracker: Tracker, itemId: ItemId): Tracker {
  if (!tracker.customItems.some((item) => item.id === itemId)) return tracker;
  const entries = { ...tracker.entries };
  delete entries[itemId];
  return {
    ...tracker,
    entries,
    customItems: tracker.customItems.filter((item) => item.id !== itemId),
    queue: tracker.queue.filter((id) => id !== itemId),
    ...offShortlist(tracker, itemId),
    ratings: removeFromRatings(tracker.ratings, itemId),
  };
}

/**
 * Change an item the user typed in: its title, or any of its details. Passing
 * `undefined` for a detail removes it. Other items are left alone.
 */
export function editCustomItem(
  tracker: Tracker,
  itemId: ItemId,
  change: Partial<Omit<Item, 'id'>>,
): Tracker {
  if (!tracker.customItems.some((item) => item.id === itemId)) return tracker;
  return {
    ...tracker,
    customItems: tracker.customItems.map((item) =>
      item.id === itemId ? { ...item, ...change } : item,
    ),
  };
}

/**
 * Bring a saved tracker into line with its collection, whose items may have
 * changed since: new items join the bottom of the queue and ids that no longer
 * exist leave it. Progress on vanished items is kept, in case they come back.
 * A set with no shortlist is given one, and what is gone or done leaves it.
 * Returns the same tracker when nothing needs doing.
 */
export function reconcile(collection: Collection, saved: Tracker): Tracker {
  const tracker = withShortlist(collection, saved);
  const ids = allItems(collection, tracker).map((item) => item.id);
  const known = new Set(ids);
  const isTodo = (id: ItemId) => tracker.entries[id]?.status !== 'done';
  // One pass: lists can be thousands long, and this runs for each as the app opens.
  const queued = new Set(tracker.queue.filter((id) => known.has(id) && isTodo(id)));
  const kept = [...queued];
  const missing = ids.filter((id) => isTodo(id) && !queued.has(id));
  const chosen = tracker.shortlist?.filter((id) => known.has(id) && isTodo(id));
  if (missing.length === 0 && kept.length === tracker.queue.length && chosen?.length === tracker.shortlist?.length) {
    return tracker;
  }
  return { ...tracker, queue: [...kept, ...missing], ...(chosen && { shortlist: chosen }) };
}

/** The moment to judge due dates against, and whose calendar to use. */
export interface Clock {
  now: Date;
  /** IANA time zone; leave out for the device's own. */
  tz?: string;
}

/**
 * Every item merged with its progress: the shortlist in queue order, then the
 * rest still to do in queue order, then done items, most recently done first.
 * Where everything is on the shortlist (see `hasShortlist`) there is no rest. Give a `clock` to have each due date
 * judged (`due`); without one, views carry only the date itself. While
 * `flags.dueDates` is off no view has a due date, whatever is saved.
 */
export function toViews(collection: Collection, tracker: Tracker, clock?: Clock): ItemView[] {
  const addPicture = (view: ItemView, entry: Entry | undefined) => {
    const [picture] = picturesOf(entry);
    if (picture) view.picture = picture;
  };
  const addPlans = (view: ItemView, entry: Entry | undefined) => {
    addPicture(view, entry);
    if (entry?.note) view.note = entry.note;
    if (!flags.dueDates || !entry?.due) return;
    view.dueOn = entry.due.on;
    if (entry.due.at) view.dueAt = entry.due.at;
    if (clock) view.due = dueStatus(entry.due, clock.now, clock.tz);
  };
  const byId = new Map(allItems(collection, tracker).map((item) => [item.id, item]));
  const chosen = shortlistOf(collection, tracker);
  const shortlisted: ItemView[] = [];
  const rest: ItemView[] = [];
  const queued = new Set<ItemId>();
  const addTodo = (item: Item, entry: Entry | undefined) => {
    queued.add(item.id);
    const view: ItemView = { ...item, status: 'todo' };
    addPlans(view, entry);
    if (chosen && !chosen.has(item.id)) rest.push(view);
    else {
      view.shortlisted = true;
      shortlisted.push(view);
    }
  };

  for (const id of tracker.queue) {
    const item = byId.get(id);
    if (!item || queued.has(id) || tracker.entries[id]?.status === 'done') continue;
    addTodo(item, tracker.entries[id]);
  }

  const done: ItemView[] = [];
  for (const item of byId.values()) {
    const entry = tracker.entries[item.id];
    if (entry?.status === 'done') {
      const view: ItemView = { ...item, status: 'done' };
      if (entry.doneAt) view.doneAt = entry.doneAt;
      if (entry.sentiment) view.sentiment = entry.sentiment;
      if (entry.note) view.note = entry.note;
      addPicture(view, entry);
      const visits = visitsOf(entry);
      if (visits.length > 0) view.visits = visits;
      const score = scoreOf(tracker.ratings, item.id);
      if (score !== undefined) view.score = score;
      done.push(view);
    } else if (!queued.has(item.id)) {
      // An item missing from the queue (e.g. added to the collection later)
      // still has to show up: it goes to the bottom of the to-do items.
      addTodo(item, entry);
    }
  }
  // Compare instants, not strings: ISO 8601 allows offsets other than Z.
  const instant = (view: ItemView) => {
    const time = view.doneAt ? Date.parse(view.doneAt) : NaN;
    return Number.isNaN(time) ? -Infinity : time;
  };
  done.sort((a, b) => {
    const [timeA, timeB] = [instant(a), instant(b)];
    return timeA === timeB ? 0 : timeB > timeA ? 1 : -1;
  });

  const todo = [...shortlisted, ...rest];
  todo.forEach((view, at) => (view.rank = at + 1));
  return [...todo, ...done];
}

export function statsOf(views: readonly ItemView[]): Stats {
  const total = views.length;
  const done = views.filter((view) => view.status === 'done').length;
  return {
    total,
    done,
    todo: total - done,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

/** The top of the shortlist, or of the rest when that is empty, or null when nothing is left to do. */
export function nextUp(views: readonly ItemView[]): ItemView | null {
  return views.find((view) => view.status === 'todo') ?? null;
}
