import { allItems } from '../tracker';
import type {
  CalendarDate,
  ClockTime,
  Collection,
  CollectionId,
  Due,
  DueStatus,
  Entry,
  ItemId,
  Tracker,
} from '../types';
import { addDays, dateIn, dueStatus, instantOf, isCalendarDate, isClockTime } from './calendar';

/**
 * Give an item a due date (or change it). An impossible date leaves the
 * tracker unchanged; an impossible time is dropped and the date kept.
 */
export function setDue(tracker: Tracker, itemId: ItemId, due: CalendarDate | Due): Tracker {
  const { on, at }: Due = typeof due === 'string' ? { on: due } : due;
  if (!isCalendarDate(on)) return tracker;
  const existing: Entry = tracker.entries[itemId] ?? { itemId, status: 'todo' };
  const next: Due = isClockTime(at) ? { on, at } : { on };
  if (existing.due?.on === next.on && existing.due.at === next.at) return tracker;
  return { ...tracker, entries: { ...tracker.entries, [itemId]: { ...existing, due: next } } };
}

export function clearDue(tracker: Tracker, itemId: ItemId): Tracker {
  const existing = tracker.entries[itemId];
  if (!existing?.due) return tracker;
  const { due: _removed, ...entry } = existing;
  return { ...tracker, entries: { ...tracker.entries, [itemId]: entry } };
}

/**
 * Aim to finish the list by a day. The pace is counted from today, so changing
 * the date is a fresh start. A day already gone (or impossible) is refused.
 */
export function setTarget(
  tracker: Tracker,
  finishBy: CalendarDate,
  now: Date,
  tz?: string,
): Tracker {
  const today = dateIn(now, tz);
  if (!isCalendarDate(finishBy) || finishBy < today) return tracker;
  if (tracker.target?.finishBy === finishBy) return tracker;
  return { ...tracker, target: { finishBy, setOn: today } };
}

export function clearTarget(tracker: Tracker): Tracker {
  if (!tracker.target) return tracker;
  const { target: _removed, ...rest } = tracker;
  return rest;
}

/** Due dates that still matter: items not done yet. */
function openDues(tracker: Tracker): { itemId: ItemId; due: Due }[] {
  return Object.values(tracker.entries).flatMap(({ itemId, status, due }) =>
    due && status !== 'done' ? [{ itemId, due }] : [],
  );
}

/**
 * The next moment at which anything derived from this tracker's dates will
 * read differently (the next midnight, or a timed item falling due today), or
 * null when it has no dates. Screens use it to refresh without polling.
 */
export function nextDueChange(tracker: Tracker, now: Date, tz?: string): Date | null {
  const dues = openDues(tracker);
  if (dues.length === 0 && !tracker.target) return null;
  const today = dateIn(now, tz);
  let next = instantOf(addDays(today, 1), '00:00', tz);
  for (const { due } of dues) {
    if (due.on !== today || !due.at) continue;
    const moment = instantOf(due.on, due.at, tz);
    if (moment > now && moment < next) next = moment;
  }
  return next;
}

/** Something with a date on it: an item, or a whole list's target. */
export interface UpcomingEntry {
  kind: 'item' | 'target';
  collectionId: CollectionId;
  listTitle: string;
  /** Only on items. */
  itemId?: ItemId;
  /** The item's title, or the list's for a target. */
  title: string;
  on: CalendarDate;
  at?: ClockTime;
  status: DueStatus;
}

export interface Upcoming {
  overdue: UpcomingEntry[];
  today: UpcomingEntry[];
  /** The six days after today. */
  thisWeek: UpcomingEntry[];
  later: UpcomingEntry[];
  /** How many entries there are in all four. */
  total: number;
}

/**
 * Everything still to do that has a date, across all the lists given, soonest
 * first. Things due all day come before timed things on the same day; after
 * that, lists keep the order they were given in. Finished lists' targets and
 * lists without a tracker are left out.
 */
export function upcoming(
  trackers: Readonly<Record<CollectionId, Tracker>>,
  collections: readonly Collection[],
  now: Date,
  tz?: string,
): Upcoming {
  const entries: UpcomingEntry[] = [];
  for (const collection of collections) {
    const tracker = trackers[collection.id];
    if (!tracker) continue;
    const base = { collectionId: collection.id, listTitle: collection.title };
    const dues = openDues(tracker);
    if (dues.length > 0) {
      const titles = new Map(allItems(collection, tracker).map((item) => [item.id, item.title]));
      for (const { itemId, due } of dues) {
        const title = titles.get(itemId);
        if (title === undefined) continue;
        entries.push({ ...base, kind: 'item', itemId, title, ...due, status: dueStatus(due, now, tz) });
      }
    }
    if (tracker.target && tracker.queue.length > 0) {
      const on = tracker.target.finishBy;
      entries.push({ ...base, kind: 'target', title: collection.title, on, status: dueStatus(on, now, tz) });
    }
  }
  const key = (entry: UpcomingEntry) => `${entry.on} ${entry.at ?? ''}`;
  entries.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  const having = (status: DueStatus) => entries.filter((entry) => entry.status === status);
  return {
    overdue: having('overdue'),
    today: having('today'),
    thisWeek: having('soon'),
    later: having('later'),
    total: entries.length,
  };
}
