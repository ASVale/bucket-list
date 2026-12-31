import { flags } from '@/config/flags';

import { allItems } from '../tracker';
import type { CalendarDate, ClockTime, Collection, ItemId, Tracker } from '../types';
import { dateIn } from './calendar';

export type TimelineEvent =
  | { kind: 'done'; on: CalendarDate; itemId: ItemId; title: string; doneAt: string }
  | { kind: 'due'; on: CalendarDate; at?: ClockTime; itemId: ItemId; title: string }
  /** The list's own finish-by date. */
  | { kind: 'target'; on: CalendarDate };

export interface TimelineMonth {
  /** "2026-12" */
  month: string;
  /** How many of `events` are things done. */
  done: number;
  /** Oldest first. */
  events: TimelineEvent[];
}

export interface Timeline {
  /** Only months with something in them, oldest first. */
  months: TimelineMonth[];
  /** Done items with no usable date, which cannot be placed. */
  undated: ItemId[];
}

const RANK = { done: 0, due: 1, target: 2 } as const;

/**
 * One line through time: what was done, then what is planned. Overdue items
 * sit on the day they were due. A done item shows only when it was done.
 */
export function timelineOf(tracker: Tracker, collection: Collection, tz?: string): Timeline {
  const undated: ItemId[] = [];
  const events: { event: TimelineEvent; key: string }[] = [];
  const add = (event: TimelineEvent, within = '') =>
    events.push({ event, key: `${event.on} ${RANK[event.kind]} ${within}` });

  for (const { id: itemId, title } of allItems(collection, tracker)) {
    const entry = tracker.entries[itemId];
    if (entry?.status === 'done') {
      const instant = new Date(entry.doneAt ?? NaN);
      if (Number.isNaN(instant.getTime())) undated.push(itemId);
      else {
        const doneAt = instant.toISOString();
        add({ kind: 'done', on: dateIn(instant, tz), itemId, title, doneAt }, doneAt);
      }
    } else if (flags.dueDates && entry?.due) {
      add({ kind: 'due', ...entry.due, itemId, title }, entry.due.at);
    }
  }
  if (flags.dueDates && tracker.target) add({ kind: 'target', on: tracker.target.finishBy });
  events.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  const months: TimelineMonth[] = [];
  for (const { event } of events) {
    const month = event.on.slice(0, 7);
    let last = months[months.length - 1];
    if (last?.month !== month) {
      last = { month, done: 0, events: [] };
      months.push(last);
    }
    last.events.push(event);
    if (event.kind === 'done') last.done += 1;
  }
  return { months, undated };
}
