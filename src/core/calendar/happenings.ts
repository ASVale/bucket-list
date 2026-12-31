/**
 * Everything the person has done, for the calendar: one entry for each time,
 * going back included, on the day it was in their own time zone.
 *
 * It is told which progress is theirs (`useOwn` in `src/state/wrapped.ts`), and
 * passes over anything that still says where it came from, as Wrapped does. Which
 * lists have a place here is for `looksBack` to say.
 */
import { looksBack } from '../lookBack';
import { doneEntries, type MemoryLists } from '../memories/find';
import { scoreOf } from '../rating';
import { dateIn } from '../schedule/calendar';
import type { CalendarDate, Collection, CollectionId, Item, ItemPicture, Tracker } from '../types';
import { visitsOf } from '../visits';
import { picturesOf } from '../pictures';

export interface Happening {
  /** The same time of the same thing always has the same key. */
  key: string;
  collection: Collection;
  tracker: Tracker;
  item: Item;
  /** Null where nobody knows the day. */
  on: CalendarDate | null;
  /** 1 the first time, 2 the second. */
  nth: number;
  note?: string;
  picture?: ItemPicture;
}

/** The score is the thing's, so every time it was done has the same one. */
export const scoreFor = ({ tracker, item }: Happening): number | undefined => scoreOf(tracker.ratings, item.id);

/** Every time everything was done, oldest first, and then the ones with no day. Nothing after `today`. */
export function happeningsOf(lists: MemoryLists, today: CalendarDate, tz?: string): Happening[] {
  const all: { at: number; one: Happening }[] = [];
  const add = (at: number, one: Happening) => {
    if (one.on === null || one.on <= today) all.push({ at, one });
  };
  for (const { collection, tracker, item, entry, on } of doneEntries(lists, looksBack, tz)) {
    if (entry.from) continue;
    const about = { collection, tracker, item };
    const key = `${collection.id}/${item.id}`;
    const note = entry.note?.trim();
    const [picture] = picturesOf(entry);
    add(on === null ? Infinity : Date.parse(entry.doneAt!), { key, ...about, on, nth: 1, ...(note && { note }), ...(picture && { picture }) });
    visitsOf(entry).forEach((visit, index) => {
      add(Date.parse(visit.at), {
        key: `${key}/${visit.id}`, ...about, on: dateIn(new Date(visit.at), tz), nth: index + 2,
        ...(visit.note && { note: visit.note }), ...(visit.picture && { picture: visit.picture }),
      });
    });
  }
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return all.sort((a, b) => (a.at === b.at ? order(a.one.key, b.one.key) : a.at - b.at)).map(({ one }) => one);
}

/** "2026-12" */
export type MonthKey = string;
export const monthOf = (date: CalendarDate): MonthKey => date.slice(0, 7);

export interface Days {
  /** What is shown, with the filter on. */
  shown: number;
  byDay: ReadonlyMap<CalendarDate, readonly Happening[]>;
  byMonth: ReadonlyMap<MonthKey, readonly Happening[]>;
  /** Days with something in them, oldest first. */
  dates: readonly CalendarDate[];
  undated: readonly Happening[];
}

/** The same, day by day and month by month. With no lists picked, all of them. */
export function daysOf(all: readonly Happening[], picked?: ReadonlySet<CollectionId>): Days {
  const byDay = new Map<CalendarDate, Happening[]>();
  const byMonth = new Map<MonthKey, Happening[]>();
  const undated: Happening[] = [];
  const put = (map: Map<string, Happening[]>, key: string, one: Happening) => {
    const there = map.get(key);
    if (there) there.push(one);
    else map.set(key, [one]);
  };
  let shown = 0;
  for (const one of all) {
    if (picked?.size && !picked.has(one.collection.id)) continue;
    shown += 1;
    if (one.on === null) {
      undated.push(one);
      continue;
    }
    put(byDay, one.on, one);
    put(byMonth, monthOf(one.on), one);
  }
  return { shown, byDay, byMonth, dates: [...byDay.keys()], undated };
}

/** The nearest day before (-1) or after (1) this one that has something in it. */
export function nearest({ dates }: Pick<Days, 'dates'>, date: CalendarDate, way: -1 | 1): CalendarDate | null {
  let [low, high] = [0, dates.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (dates[middle]! < date) low = middle + 1;
    else high = middle;
  }
  if (way < 0) return dates[low - 1] ?? null;
  return dates[dates[low] === date ? low + 1 : low] ?? null;
}

/** What a list has on one day: one object on the square, whatever the number. */
export interface Heap {
  collection: Collection;
  top: Happening;
  all: readonly Happening[];
}

/** One heap to a list, in the order they were begun, any with a picture first. */
export function heapsOf(day: readonly Happening[]): Heap[] {
  const by = new Map<CollectionId, Happening[]>();
  for (const one of day) {
    const there = by.get(one.collection.id);
    if (there) there.push(one);
    else by.set(one.collection.id, [one]);
  }
  return [...by.values()]
    .map((all) => ({ collection: all[0]!.collection, top: all.find(({ picture }) => picture) ?? all[0]!, all }))
    .sort((a, b) => Number(!!b.top.picture) - Number(!!a.top.picture));
}

/** What the person thought most of, one from each list. */
export function bestOf(some: readonly Happening[], most: number): Happening[] {
  // Something with no score comes after a liked one and before a poor one.
  const worth = new Map(some.map((one) => [one, scoreFor(one) ?? 4]));
  const had = new Set<CollectionId>();
  const best: Happening[] = [];
  for (const one of [...some].sort((a, b) => worth.get(b)! - worth.get(a)!)) {
    if (had.has(one.collection.id)) continue;
    had.add(one.collection.id);
    best.push(one);
    if (best.length === most) break;
  }
  return best;
}

/** The picture for the top of a month: of the best thing in it that has one. */
export function pictureOf(month: readonly Happening[]): Happening | null {
  let best: { one: Happening; score: number } | null = null;
  for (const one of month) {
    if (!one.picture) continue;
    const score = scoreFor(one) ?? 0;
    if (!best || score > best.score) best = { one, score };
  }
  return best?.one ?? null;
}
