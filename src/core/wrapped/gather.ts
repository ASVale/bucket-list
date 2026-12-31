/**
 * Everything the stats are worked out from, read once: each list the person
 * keeps, and each thing they did themselves, in order.
 *
 * What is passed over, always: lists that are not to look back on (shopping,
 * packing, jobs, presents to find: see `core/lookBack.ts`); anything
 * done that still carries `from` (it came with an example list, or somebody
 * else ticked it in a group: see `core/mine.ts`); anything done with no date
 * that can be read.
 */
import { looksBack } from '../lookBack';
import { scoreOf } from '../rating';
import { dayIndex, dayOfDate, minuteOfDay, weekOfDay, zoneOffset, type ZoneOffset } from '../rewards/calendar';
import { topicOf } from '../rewards/topics';
import type { Topic } from '../rewards/types';
import { allItems } from '../tracker';
import type { Collection, Entry, Item, Sentiment, Tracker } from '../types';

import type { Cast, ItemRef, Period, WrappedInput } from './types';

/** Done, by the person themselves, on a day that can be read. */
export function isOwnTick(entry: Entry | undefined): entry is Entry & { doneAt: string } {
  return (
    entry?.status === 'done' && !entry.from && typeof entry.doneAt === 'string' && !Number.isNaN(Date.parse(entry.doneAt))
  );
}

export interface Tick {
  ref: ItemRef;
  item: Item;
  list: ListInfo;
  entry: Entry;
  at: number;
  /** Local day index, and minutes since local midnight. */
  day: number;
  minute: number;
  sentiment?: Sentiment;
}

export interface ListInfo {
  collection: Collection;
  tracker: Tracker;
  cast: Cast;
  topic: Topic | null;
  items: Item[];
  /** Everything the person did on it, ever, oldest first. */
  ticks: Tick[];
  /** Those inside the period. */
  inPeriod: Tick[];
  /** How many were done before the period began. */
  before: number;
}

export interface Gathered {
  period: Period;
  offset: ZoneOffset;
  /** Today's local day index. */
  today: number;
  /** The last day of the period that has happened yet. */
  lastDay: number;
  /** Lists in the order of their ids, so that the order they arrive in never matters. */
  lists: ListInfo[];
  /** Everything the person ever did, oldest first. */
  ever: Tick[];
  /** Everything done in the period, oldest first. */
  ticks: Tick[];
  /** How many were done in the stretch of the same length just before it. */
  previous: number;
}

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Oldest first; two at the same moment in the order of their lists and ids. */
export const inOrder = (a: Tick, b: Tick) =>
  a.at - b.at || byId(a.ref.collectionId, b.ref.collectionId) || byId(a.ref.itemId, b.ref.itemId);

/** The stretch just before a period: the year before a year, else the same number of days. */
function before({ from, to, year }: Period): [number, number] {
  if (year !== undefined) return [dayOfDate(year - 1, 1, 1), from - 1];
  return [from - (to - from + 1), from - 1];
}

export function gather({ period, collections, trackers, now, timeZone }: Pick<WrappedInput, 'period' | 'collections' | 'trackers' | 'now' | 'timeZone'>): Gathered {
  const offset = zoneOffset(timeZone);
  const today = dayIndex(now.getTime(), offset);
  const [previousFrom, previousTo] = before(period);
  const lists: ListInfo[] = [];
  let previous = 0;

  const seen = new Set<string>();
  for (const collection of [...collections].sort((a, b) => byId(a.id, b.id))) {
    const tracker = trackers[collection.id];
    if (!tracker || !looksBack(collection, tracker) || seen.has(collection.id)) continue;
    seen.add(collection.id);
    const topic = topicOf(collection);
    const cast: Cast = { collectionId: collection.id, formId: collection.formId, topic, listTitle: collection.title };
    const items = allItems(collection, tracker);
    const list: ListInfo = { collection, tracker, cast, topic, items, ticks: [], inPeriod: [], before: 0 };
    for (const item of items) {
      const entry = tracker.entries[item.id];
      if (!isOwnTick(entry)) continue;
      const at = Date.parse(entry.doneAt);
      const score = scoreOf(tracker.ratings, item.id);
      list.ticks.push({
        item,
        list,
        entry,
        at,
        day: dayIndex(at, offset),
        minute: minuteOfDay(at, offset),
        ...(entry.sentiment ? { sentiment: entry.sentiment } : {}),
        ref: {
          collectionId: collection.id,
          itemId: item.id,
          title: item.title,
          listTitle: collection.title,
          formId: collection.formId,
          at,
          ...(score === undefined ? {} : { score }),
        },
      });
    }
    list.ticks.sort(inOrder);
    for (const tick of list.ticks) {
      if (tick.day < period.from) list.before += 1;
      if (tick.day >= previousFrom && tick.day <= previousTo) previous += 1;
      if (tick.day >= period.from && tick.day <= period.to) list.inPeriod.push(tick);
    }
    lists.push(list);
  }

  const ever = lists.flatMap((list) => list.ticks).sort(inOrder);
  return {
    period,
    offset,
    today,
    lastDay: Math.min(period.to, Math.max(period.from, today)),
    lists,
    ever,
    ticks: ever.filter(({ day }) => day >= period.from && day <= period.to),
    previous,
  };
}

/** Weeks of the period with something in them. */
export const weeksOf = (ticks: readonly Tick[]): Set<number> => new Set(ticks.map(({ day }) => weekOfDay(day)));
