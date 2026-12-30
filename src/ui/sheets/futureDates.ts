/** Date sums and words for things that have not happened yet. Whole days, as "YYYY-MM-DD". */
import {
  addDays,
  dateIn,
  daysBetween,
  dueStatus,
  monthName,
  weekdayOf,
  type CalendarDate,
  type Due,
  type DueStatus,
  type ItemView,
} from '@/core';
import { spokenTime } from '@/core/schedule/words';

import { daysInMonth, MONTHS, WEEKDAYS } from './dateMaths';

export const LATEST_YEARS_AHEAD = 30;

const pad = (value: number) => String(value).padStart(2, '0');

export const dayOf = (date: CalendarDate) => Number(date.slice(8, 10));
export const monthOf = (date: CalendarDate) => Number(date.slice(5, 7)) - 1;
export const yearOf = (date: CalendarDate) => Number(date.slice(0, 4));

/** A day from its parts (month 0–11), with the day cut to the month's length. */
export function dayFrom(year: number, month: number, day: number): CalendarDate {
  const y = year + Math.floor(month / 12);
  const m = ((month % 12) + 12) % 12;
  return `${y}-${pad(m + 1)}-${pad(Math.min(day, daysInMonth(y, m)))}`;
}

export const addMonths = (date: CalendarDate, months: number) =>
  dayFrom(yearOf(date), monthOf(date) + months, dayOf(date));

/** Local midnight at the start of a day, for anything that draws a `Date`. */
export const asDate = (date: CalendarDate) => new Date(yearOf(date), monthOf(date), dayOf(date));

export const weekdayName = (date: CalendarDate) => WEEKDAYS[weekdayOf(date) % 7];

export interface QuickDay {
  label: string;
  on: CalendarDate;
}

/** No two answers for the same day: the first name for it wins. */
const distinct = (days: QuickDay[]) =>
  days.filter(({ on }, index) => days.findIndex((other) => other.on === on) === index);

/** The usual answers to "when is it due?". */
export function quickDays(today: CalendarDate): QuickDay[] {
  const weekday = weekdayOf(today);
  const weekend = weekday >= 6;
  return distinct([
    { label: 'Today', on: today },
    { label: 'Tomorrow', on: addDays(today, 1) },
    {
      label: weekend ? 'Next weekend' : 'This weekend',
      on: addDays(today, weekday === 7 ? 6 : weekend ? 7 : 6 - weekday),
    },
    { label: 'Next week', on: addDays(today, 8 - weekday) },
    { label: 'In a month', on: addMonths(today, 1) },
  ]);
}

/** The usual answers to "finish the list by when?". */
export function quickTargets(today: CalendarDate): QuickDay[] {
  const yearEnd = dayFrom(yearOf(today), 11, 31);
  const near = daysBetween(today, yearEnd) < 60;
  return distinct([
    { label: 'In a month', on: addMonths(today, 1) },
    { label: 'In 3 months', on: addMonths(today, 3) },
    { label: 'In 6 months', on: addMonths(today, 6) },
    near
      ? { label: `End of ${yearOf(today) + 1}`, on: dayFrom(yearOf(today) + 1, 11, 31) }
      : { label: 'End of the year', on: yearEnd },
    { label: 'In a year', on: addMonths(today, 12) },
  ]);
}

/** The weeks of a month, Monday first; null where the page is blank. */
export function monthWeeks(year: number, month: number): (CalendarDate | null)[][] {
  const first = dayFrom(year, month, 1);
  const cells: (CalendarDate | null)[] = [
    ...Array<null>(weekdayOf(first) - 1).fill(null),
    ...Array.from({ length: daysInMonth(year, month) }, (_, index) => dayFrom(year, month, index + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** "14 Feb", or "14 Feb 2027" when it is not this year. */
export function shortDay(date: CalendarDate, today: CalendarDate): string {
  const year = yearOf(date) === yearOf(today) ? '' : ` ${yearOf(date)}`;
  return `${dayOf(date)} ${MONTHS[monthOf(date)]}${year}`;
}

/** "Saturday 14 Feb" */
export const longDay = (date: CalendarDate, today: CalendarDate) =>
  `${weekdayName(date)} ${shortDay(date, today)}`;

const days = (count: number) => (count === 1 ? '1 day' : `${count} days`);

/** "Due Saturday 14 Feb" / "Overdue by 3 days" / "Due today at 2.30 pm". */
export function dueSentence(due: Due, now: Date): string {
  const today = dateIn(now);
  const away = daysBetween(today, due.on);
  const at = due.at ? ` at ${spokenTime(due.at)}` : '';
  if (dueStatus(due, now) === 'overdue') {
    return away === 0 ? `Overdue since ${spokenTime(due.at ?? '00:00')} today` : `Overdue by ${days(-away)}`;
  }
  if (away === 0) return `Due today${at}`;
  if (away === 1) return `Due tomorrow${at}`;
  return `Due ${longDay(due.on, today)}${at}`;
}

/** "in 12 days", "in 6 weeks", "in 4 months": how far off a day is. */
export function howFar(date: CalendarDate, today: CalendarDate): string {
  const away = daysBetween(today, date);
  if (away === 0) return 'today';
  if (away === 1) return 'tomorrow';
  if (away < 0) return `${days(-away)} ago`;
  if (away < 21) return `in ${days(away)}`;
  if (away < 63) return `in ${Math.round(away / 7)} weeks`;
  if (away < 700) return `in ${Math.round(away / 30.44)} months`;
  return `in ${Math.round(away / 365.25)} years`;
}

/** The few characters that fit in a margin: "Sat 2", "14 Feb", "3d late". */
export function dueMark(
  item: Pick<ItemView, 'dueOn' | 'dueAt' | 'due'>,
  today: CalendarDate,
): { text: string; status: DueStatus } | null {
  if (!item.dueOn) return null;
  const status = item.due ?? 'later';
  const away = daysBetween(today, item.dueOn);
  if (status === 'today') return { text: 'today', status };
  if (status === 'overdue') {
    return { text: away < 0 && away > -100 ? `${-away}d late` : 'late', status };
  }
  if (status === 'soon') {
    return { text: `${weekdayName(item.dueOn).slice(0, 3)} ${dayOf(item.dueOn)}`, status };
  }
  const month = MONTHS[monthOf(item.dueOn)];
  // Far off, the year says more than the day.
  return {
    text: away > 330 ? `${month} ${item.dueOn.slice(2, 4)}` : `${dayOf(item.dueOn)} ${month}`,
    status,
  };
}

/** "Saturday 2 January", with the year when it is not this one: for speaking aloud. */
export function spokenDay(date: CalendarDate, today: CalendarDate): string {
  const year = yearOf(date) === yearOf(today) ? '' : ` ${yearOf(date)}`;
  return `${weekdayName(date)} ${dayOf(date)} ${monthName(date)}${year}`;
}
