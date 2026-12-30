import { nextUp, toViews } from '../tracker';
import type {
  CalendarDate,
  ClockTime,
  Collection,
  CollectionId,
  ItemId,
  ItemView,
  Tracker,
} from '../types';
import {
  addDays,
  dateIn,
  daysBetween,
  instantOf,
  isClockTime,
  monthName,
  weekStart,
} from './calendar';
import { paceFor } from './pace';
import { countOf, shorten, spokenTime, upperFirst } from './words';

export interface ReminderSettings {
  /** The master switch. Off until the user turns it on. */
  enabled: boolean;
  /** The evening before something is due. */
  eveningBefore: boolean;
  /** The morning of the day it is due. */
  morningOf: boolean;
  /** Once, the morning after it was due. */
  overdue: boolean;
  /** At most one a week, only for a list that is behind its target. */
  paceCheckIns: boolean;
  /** Sunday evening, only when nothing has been ticked all week. */
  weeklyStreak: boolean;
  /** Name no list or item, for a lock screen other people can see. */
  hideDetails: boolean;
  /** Nothing arrives from `from` until `to`. The range may cross midnight. */
  quietHours: { on: boolean; from: ClockTime; to: ClockTime };
  /** Lists that never remind. */
  muted: CollectionId[];
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  eveningBefore: true,
  morningOf: true,
  overdue: true,
  paceCheckIns: true,
  weeklyStreak: false,
  hideDetails: false,
  quietHours: { on: true, from: '21:30', to: '08:00' },
  muted: [],
};

export interface PlannedReminder {
  /** Derived from what it is about, so the same reminder keeps the same id. */
  id: string;
  fireAt: Date;
  title: string;
  body: string;
  /** Where tapping it should lead. `itemId` only when it is about one item. */
  data: { collectionId: CollectionId; itemId?: ItemId };
}

export interface ReminderInput {
  /** In home-screen order, without archived lists. */
  collections: readonly Collection[];
  trackers: Readonly<Record<CollectionId, Tracker>>;
  settings: ReminderSettings;
  now: Date;
  tz?: string;
}

/** All that a reminder says when details are hidden. */
export const HIDDEN_DUE = 'Something on a list is due';
/** For a list falling behind and a quiet week, when nothing may be due. */
export const HIDDEN_NOTE = 'A note from Bucket List';

/**
 * iOS keeps at most 64 pending local notifications per app and silently drops
 * the rest. The soonest 50 are planned; the others are picked up because the
 * plan is made again whenever a list changes and whenever the app is opened.
 */
export const MAX_PLANNED = 50;

export const MORNING: ClockTime = '09:00';
export const EVENING: ClockTime = '18:30';
const PACE_TIME: ClockTime = '10:00';
/** How many Saturdays ahead to look for one on which a list will be behind. */
const PACE_WEEKS = 26;

const toMinutes = (time: ClockTime) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toTime = (minutes: number): ClockTime =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * Move a time out of quiet hours without leaving the day: `later` to when they
 * end, `earlier` to just before they begin. Null when that day has no such time.
 */
function outsideQuiet(
  time: ClockTime,
  quiet: ReminderSettings['quietHours'],
  prefer: 'earlier' | 'later',
): ClockTime | null {
  const { on, from, to } = quiet;
  if (!on || from === to || !isClockTime(from) || !isClockTime(to)) return time;
  const isQuiet = from < to ? time >= from && time < to : time >= from || time < to;
  if (!isQuiet) return time;
  if (prefer === 'later') return to > time ? to : null;
  return from <= time && from > '00:00' ? toTime(toMinutes(from) - 1) : null;
}

/** "Dune is", or "Three films are" when several share a day. */
function subject(items: ItemView[], noun: string): string {
  return items.length === 1
    ? `${shorten(items[0].title)} is`
    : `${upperFirst(countOf(items.length, noun))} are`;
}

/** Names the first when there are several, so the line says something specific. */
const startingWith = (items: ItemView[]) =>
  items.length === 1 ? '' : `, starting with ${shorten(items[0].title, 40)}`;

/** "June", or with the day when it is close and the year when it is far off. */
function deadline(finishBy: CalendarDate, from: CalendarDate): string {
  const days = daysBetween(from, finishBy);
  if (days <= 31) return `${Number(finishBy.slice(8))} ${monthName(finishBy)}`;
  return days < 335 ? monthName(finishBy) : `${monthName(finishBy)} ${finishBy.slice(0, 4)}`;
}

/**
 * Every notification that should be waiting on the device right now, soonest
 * first. It is the whole set, not a list of additions: anything scheduled that
 * is not in it should be cancelled (see `sync` in the notifications service).
 *
 * The plan assumes nothing more gets ticked. When something is, plan again.
 */
export function planReminders(input: ReminderInput): PlannedReminder[] {
  const { settings, now, tz } = input;
  if (!settings.enabled) return [];

  const plan: PlannedReminder[] = [];
  const hide = (reminder: PlannedReminder, title: string) =>
    settings.hideDetails ? { ...reminder, title, body: '' } : reminder;
  const add = (
    on: CalendarDate,
    time: ClockTime | null,
    reminder: Omit<PlannedReminder, 'fireAt'>,
    hidden: string,
  ) => {
    if (!time) return;
    const fireAt = instantOf(on, time, tz);
    if (fireAt > now) plan.push(hide({ ...reminder, fireAt }, hidden));
  };
  const quiet = (time: ClockTime, prefer: 'earlier' | 'later') =>
    outsideQuiet(time, settings.quietHours, prefer);

  const lists = input.collections.flatMap((collection) => {
    const tracker = input.trackers[collection.id];
    if (!tracker || settings.muted.includes(collection.id)) return [];
    const todo = toViews(collection, tracker).filter((view) => view.status === 'todo');
    return [{ collection, tracker, todo }];
  });

  for (const { collection, todo } of lists) {
    planDue(collection, todo);
  }
  if (settings.paceCheckIns) planPace();
  if (settings.weeklyStreak) planStreak();

  return plan
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || (a.id < b.id ? -1 : 1))
    .slice(0, MAX_PLANNED);

  /** Items due on the same day on the same list share one notification. */
  function planDue({ id: collectionId, title, wording }: Collection, todo: ItemView[]) {
    const byDay = new Map<CalendarDate, ItemView[]>();
    for (const view of todo) {
      if (view.dueOn) byDay.set(view.dueOn, [...(byDay.get(view.dueOn) ?? []), view]);
    }
    for (const [day, unsorted] of byDay) {
      const items = unsorted.sort((a, b) => (a.dueAt ?? '').localeCompare(b.dueAt ?? ''));
      const at = items.length === 1 ? items[0].dueAt : undefined;
      const time = at ? ` at ${spokenTime(at)}` : '';
      const about = {
        title,
        data: items.length === 1 ? { collectionId, itemId: items[0].id } : { collectionId },
      };
      const say = (rest: string) => `${subject(items, wording.noun)} ${rest}${startingWith(items)}`;

      if (settings.eveningBefore) {
        add(addDays(day, -1), quiet(EVENING, 'earlier'), {
          ...about,
          id: `due-eve:${collectionId}:${day}`,
          body: say(`due tomorrow${time}`),
        }, HIDDEN_DUE);
      }
      if (settings.morningOf) {
        // Something due first thing needs telling an hour ahead, not after.
        const early = items.find((view) => view.dueAt && view.dueAt <= MORNING)?.dueAt;
        const wanted = early ? toTime(Math.max(0, toMinutes(early) - 60)) : MORNING;
        const morning = quiet(wanted, 'later');
        if (!early || (morning && morning < early)) {
          add(day, morning, {
            ...about,
            id: `due-day:${collectionId}:${day}`,
            body: say(`due today${time}`),
          }, HIDDEN_DUE);
        }
      }
      if (settings.overdue) {
        const still = /^to /i.test(wording.todo) ? wording.todo : 'on the list';
        add(addDays(day, 1), quiet(MORNING, 'later'), {
          ...about,
          id: `overdue:${collectionId}:${day}`,
          body: say(`still ${still} whenever you're ready`),
        }, HIDDEN_DUE);
      }
    }
  }

  /**
   * One Saturday morning each: the first on which the list will be behind.
   * Only one list has any given Saturday, nearest target first, so there is
   * never more than one check-in a week however many lists have targets.
   */
  function planPace() {
    const today = dateIn(now, tz);
    const time = quiet(PACE_TIME, 'later');
    if (!time) return;
    const taken = new Set<CalendarDate>();
    const aiming = lists
      .flatMap((list) => (list.tracker.target ? [{ ...list, target: list.tracker.target }] : []))
      .sort((a, b) => (a.target.finishBy < b.target.finishBy ? -1 : 1));

    for (const { collection, tracker, target } of aiming) {
      let saturday = addDays(weekStart(today), 5);
      for (let week = 0; week < PACE_WEEKS; week++, saturday = addDays(saturday, 7)) {
        if (saturday > target.finishBy) break;
        const fireAt = instantOf(saturday, time, tz);
        if (fireAt <= now || taken.has(saturday)) continue;
        const pace = paceFor(tracker, target, fireAt, tz);
        if (pace.status !== 'behind') continue;
        taken.add(saturday);
        const goal = upperFirst(countOf(pace.catchUp, collection.wording.noun));
        add(saturday, time, {
          id: `pace:${collection.id}:${saturday}`,
          title: collection.title,
          body: `${goal} to go to stay on track for ${deadline(target.finishBy, saturday)}`,
          data: { collectionId: collection.id },
        }, HIDDEN_NOTE);
        break;
      }
    }
  }

  /** This Sunday if the week has no tick yet, otherwise next Sunday. */
  function planStreak() {
    const list = lists.find(({ todo }) => todo.length > 0);
    const next = list && nextUp(list.todo);
    const time = quiet(EVENING, 'earlier');
    if (!list || !next || !time) return;
    const monday = weekStart(dateIn(now, tz));
    // Every list counts here, including muted and archived ones.
    const tickedThisWeek = Object.values(input.trackers).some((tracker) =>
      Object.values(tracker.entries).some((entry) => {
        const at = new Date(entry.status === 'done' ? (entry.doneAt ?? NaN) : NaN);
        return !Number.isNaN(at.getTime()) && weekStart(dateIn(at, tz)) === monday;
      }),
    );
    let sunday = addDays(monday, 6);
    if (tickedThisWeek || instantOf(sunday, time, tz) <= now) sunday = addDays(sunday, 7);
    add(sunday, time, {
      id: `week:${sunday}`,
      title: 'A quiet week so far',
      body: `${shorten(next.title)} is next on ${shorten(list.collection.title, 40)} if you fancy it`,
      data: { collectionId: list.collection.id, itemId: next.id },
    }, HIDDEN_NOTE);
  }
}
