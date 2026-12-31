import { addDays, dateIn, daysBetween, isCalendarDate, monthName } from '../schedule/calendar';
import type {
  CalendarDate,
  Collection,
  CollectionId,
  Entry,
  Item,
  ItemId,
  Sentiment,
  Tracker,
} from '../types';

/**
 * How close to the anniversary it is. Nothing is rounded up: something done two
 * days either side of today is "this week", never "today".
 */
export type Closeness = 'day' | 'week' | 'month';

export interface Memory {
  /** The same thing done on the same day always has the same key. */
  key: string;
  collectionId: CollectionId;
  itemId: ItemId;
  title: string;
  /** The day it was done, on the user's calendar. */
  on: CalendarDate;
  sentiment?: Sentiment;
  note?: string;
  closeness: Closeness;
  /** Whole years since, counting by the calendar. Never less than 1. */
  years: number;
}

/** How many days either side of the anniversary still count as "this week". */
export const WEEK_REACH = 3;

const yearOf = (date: CalendarDate) => Number(date.slice(0, 4));

/**
 * The same day in an earlier year. 29 February falls back to the 28th, which is
 * only used to say what is near it: see `closenessOf` for what counts as the day.
 */
export function yearsBefore(date: CalendarDate, years: number): CalendarDate {
  const year = String(yearOf(date) - years).padStart(4, '0');
  const same = `${year}${date.slice(4)}`;
  return isCalendarDate(same) ? same : `${year}-02-28`;
}

/**
 * How a day in the past relates to today, or null when it does not: too long
 * from any anniversary, less than a year ago, or not in the past at all.
 */
export function closenessOf(
  on: CalendarDate,
  today: CalendarDate,
): Pick<Memory, 'closeness' | 'years'> | null {
  const apart = yearOf(today) - yearOf(on);
  if (apart >= 1 && on.slice(5) === today.slice(5)) return { closeness: 'day', years: apart };
  // Around New Year the nearest anniversary can belong to the year either side.
  for (const years of [apart, apart + 1, apart - 1]) {
    if (years < 1) continue;
    if (Math.abs(daysBetween(yearsBefore(today, years), on)) <= WEEK_REACH) return { closeness: 'week', years };
  }
  if (apart >= 1 && on.slice(5, 7) === today.slice(5, 7)) return { closeness: 'month', years: apart };
  return null;
}

export interface MemoryLists {
  trackers: Readonly<Record<CollectionId, Tracker>>;
  collections: Readonly<Record<CollectionId, Collection>>;
}

export interface DoneThing {
  collection: Collection;
  item: Item;
  on: CalendarDate;
  sentiment?: Sentiment;
  note?: string;
}

/** One thing that is done, as it is kept. `on` is null where nobody knows the day. */
export interface DoneEntry {
  collection: Collection;
  tracker: Tracker;
  item: Item;
  entry: Entry;
  on: CalendarDate | null;
}

/** Everything ticked off, dated or not, on the lists `wanted` picks. */
export function doneEntries({ trackers, collections }: MemoryLists, wanted: (collection: Collection, tracker: Tracker) => boolean, tz?: string): DoneEntry[] {
  const all: DoneEntry[] = [];
  for (const tracker of Object.values(trackers)) {
    const collection = collections[tracker.collectionId];
    if (!collection || !wanted(collection, tracker)) continue;
    let items: Map<ItemId, Item> | null = null;
    for (const entry of Object.values(tracker.entries)) {
      if (entry.status !== 'done') continue;
      items ??= new Map([...collection.items, ...tracker.customItems].map((item) => [item.id, item]));
      const item = items.get(entry.itemId);
      if (!item) continue;
      const at = entry.doneAt ? new Date(entry.doneAt) : null;
      all.push({ collection, tracker, item, entry, on: at && !Number.isNaN(at.getTime()) ? dateIn(at, tz) : null });
    }
  }
  return all;
}

/**
 * Everything ticked off that has a date, across all lists. Lists that are ticked
 * through and started again are left out: nobody is moved by last year's bin bags.
 */
export function everythingDone(lists: MemoryLists, tz?: string): DoneThing[] {
  return doneEntries(lists, ({ kind }) => kind !== 'checklist', tz).flatMap(({ collection, item, entry: { sentiment, note }, on }) =>
    on === null ? [] : { collection, item, on, sentiment, note: note?.trim() || undefined },
  );
}

function asMemory(done: DoneThing, today: CalendarDate): Memory | null {
  const near = closenessOf(done.on, today);
  if (!near) return null;
  const { collection, item, on, sentiment, note } = done;
  return {
    key: `${collection.id}/${item.id}/${on}`,
    collectionId: collection.id,
    itemId: item.id,
    title: item.title,
    on,
    ...(sentiment ? { sentiment } : {}),
    ...(note ? { note } : {}),
    ...near,
  };
}

const NEARNESS: Record<Closeness, number> = { day: 0, week: 1, month: 2 };

/** Worth remembering: what was loved, then what was written about. */
function warmth({ sentiment, note }: Memory): number {
  const felt = sentiment === 'loved' ? 4 : sentiment === 'liked' ? 1 : sentiment === 'meh' ? -2 : 0;
  return felt + (note ? 2 : 0);
}

const distance = ({ on, years }: Memory, today: CalendarDate) =>
  Math.abs(daysBetween(yearsBefore(today, years), on));

/** Best first. Total, so the same lists always give the same order. */
function byWorth(today: CalendarDate) {
  return (a: Memory, b: Memory): number =>
    NEARNESS[a.closeness] - NEARNESS[b.closeness] ||
    warmth(b) - warmth(a) ||
    distance(a, today) - distance(b, today) ||
    a.years - b.years ||
    (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

/** Every memory for today, best first. */
export function memoriesFor(lists: MemoryLists, today: CalendarDate, tz?: string): Memory[] {
  return everythingDone(lists, tz)
    .flatMap((done) => asMemory(done, today) ?? [])
    .sort(byWorth(today));
}

/** A memory that was put on the desk, and the day it was. */
export interface ShownMemory {
  on: CalendarDate;
  key: string;
}

/** How long a memory is given a rest for, when there is another as near. */
const REST_DAYS = 21;

/**
 * The one to show today, or null when there is nothing honest to show. Today's
 * choice stands all day. Yesterday's is never shown again today, even if that
 * means showing nothing; one seen in the last three weeks gives way to one just
 * as near that was not.
 */
export function memoryOfTheDay(
  lists: MemoryLists,
  today: CalendarDate,
  shown: readonly ShownMemory[] = [],
  tz?: string,
): Memory | null {
  const memories = memoriesFor(lists, today, tz);
  const already = shown.find(({ on }) => on === today);
  const standing = already && memories.find(({ key }) => key === already.key);
  if (standing) return standing;

  const yesterday = addDays(today, -1);
  const recent = new Set<string>();
  const barred = new Set<string>();
  for (const { on, key } of shown) {
    if (on === yesterday) barred.add(key);
    const ago = daysBetween(on, today);
    if (ago > 0 && ago <= REST_DAYS) recent.add(key);
  }
  const free = memories.filter(({ key }) => !barred.has(key));
  const nearest = free.filter(({ closeness }) => closeness === free[0].closeness);
  return nearest.find(({ key }) => !recent.has(key)) ?? nearest[0] ?? null;
}

/** Note that a memory was shown, keeping only as much as the rule above needs. */
export function noteShown(shown: readonly ShownMemory[], today: CalendarDate, key: string): ShownMemory[] {
  const kept = shown.filter(({ on }) => {
    const ago = daysBetween(on, today);
    return ago > 0 && ago <= REST_DAYS;
  });
  return [...kept, { on: today, key }];
}

export interface MonthOfYear {
  year: number;
  /** Earliest in the month first. */
  memories: Memory[];
}

/**
 * What was done in a month (1–12) of years before this one, the latest year
 * first, for leafing back through.
 */
export function monthInOtherYears(lists: MemoryLists, month: number, today: CalendarDate, tz?: string): MonthOfYear[] {
  const thisYear = yearOf(today);
  const years = new Map<number, Memory[]>();
  for (const done of everythingDone(lists, tz)) {
    const year = yearOf(done.on);
    if (year >= thisYear || Number(done.on.slice(5, 7)) !== month) continue;
    // Seen from the same day of that month, so that it always has a closeness.
    const memory = asMemory(done, `${thisYear}${done.on.slice(4)}`);
    if (memory) years.set(year, [...(years.get(year) ?? []), { ...memory, closeness: 'month' }]);
  }
  return [...years]
    .sort(([a], [b]) => b - a)
    .map(([year, memories]) => ({
      year,
      memories: memories.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : a.key < b.key ? -1 : 1)),
    }));
}

/** "December", for a month number. */
export const monthTitle = (month: number): string => monthName(`2000-${String(month).padStart(2, '0')}-01`);
