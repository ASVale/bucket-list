import type { CalendarDate, ClockTime, Due, DueStatus } from '../types';

/**
 * Calendar arithmetic. A due date is a day on the user's own calendar, not a
 * moment, so days are kept as "YYYY-MM-DD" strings and counted in UTC, where
 * every day is 24 hours long. The time zone matters in only two places: which
 * day a moment falls on (`dateIn`) and which moment a wall-clock time is
 * (`instantOf`).
 *
 * Everywhere, `tz` is an IANA name ("Europe/London"). Left out, it means the
 * device's own zone, which needs no Intl and is what the app uses.
 */

const DAY_MS = 86_400_000;

/** An item counts as "soon" up to this many days ahead (today is 0). */
export const SOON_DAYS = 6;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const toUtc = (date: CalendarDate) =>
  Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const fromUtc = (time: number) => new Date(time).toISOString().slice(0, 10);

/** True for a real day written "YYYY-MM-DD" (so not 2027-02-29). */
export function isCalendarDate(value: unknown): value is CalendarDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toUtc(value);
  return !Number.isNaN(time) && fromUtc(time) === value;
}

/** True for a 24-hour "HH:MM". */
export function isClockTime(value: unknown): value is ClockTime {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** [year, month 1-12, day, hour, minute, second] on the wall in `tz`. */
function wallClock(instant: Date, tz?: string): number[] {
  if (!tz) {
    return [
      instant.getFullYear(),
      instant.getMonth() + 1,
      instant.getDate(),
      instant.getHours(),
      instant.getMinutes(),
      instant.getSeconds(),
    ];
  }
  let formatter = formatters.get(tz);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, formatter);
  }
  const parts = formatter.formatToParts(instant);
  return (['year', 'month', 'day', 'hour', 'minute', 'second'] as const).map((type) =>
    Number(parts.find((part) => part.type === type)?.value),
  );
}

/** The day it is in `tz` at a given moment. */
export function dateIn(instant: Date, tz?: string): CalendarDate {
  const [year, month, day] = wallClock(instant, tz);
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** The time on the wall in `tz` at a given moment, "HH:MM". */
export function timeIn(instant: Date, tz?: string): ClockTime {
  const [, , , hour, minute] = wallClock(instant, tz);
  return `${pad(hour)}:${pad(minute)}`;
}

/**
 * The moment a wall-clock time happens. A time skipped when the clocks go
 * forward moves on by the size of the jump; a time that happens twice when
 * they go back means the first one.
 */
export function instantOf(date: CalendarDate, time: ClockTime = '00:00', tz?: string): Date {
  const [hour, minute] = time.split(':').map(Number);
  if (!tz) {
    return new Date(
      Number(date.slice(0, 4)),
      Number(date.slice(5, 7)) - 1,
      Number(date.slice(8, 10)),
      hour,
      minute,
    );
  }
  const wall = toUtc(date) + (hour * 60 + minute) * 60_000;
  const offsetAt = (at: number) => {
    const [y, mo, d, h, mi, s] = wallClock(new Date(at), tz);
    return Date.UTC(y, mo - 1, d, h, mi, s) - at;
  };
  const before = offsetAt(wall - DAY_MS);
  const after = offsetAt(wall + DAY_MS);
  if (offsetAt(wall - before) === before) return new Date(wall - before);
  if (offsetAt(wall - after) === after) return new Date(wall - after);
  return new Date(wall - before);
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** The last day of the month `date` is in. */
export function monthEnd(date: CalendarDate): CalendarDate {
  return fromUtc(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0));
}

/** The same day of the next month, or its last day where there is no such day: 31 January, then 28 February. */
export function monthLater(date: CalendarDate): CalendarDate {
  const end = monthEnd(addDays(monthEnd(date), 1));
  const same = `${end.slice(0, 8)}${date.slice(8)}`;
  return same < end ? same : end;
}

/** 1 = Monday … 7 = Sunday. */
export function weekdayOf(date: CalendarDate): number {
  return new Date(toUtc(date)).getUTCDay() || 7;
}

/** The Monday of the week `date` is in. */
export function weekStart(date: CalendarDate): CalendarDate {
  return addDays(date, 1 - weekdayOf(date));
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
];

/** "June" */
export function monthName(date: CalendarDate): string {
  return MONTHS[Number(date.slice(5, 7)) - 1];
}

/**
 * How close a due date is. A day with no time is due all day, so it is only
 * overdue once the day has ended; one with a time is overdue once that passes.
 */
export function dueStatus(due: CalendarDate | Due, now: Date, tz?: string): DueStatus {
  const { on, at }: Due = typeof due === 'string' ? { on: due } : due;
  const days = daysBetween(dateIn(now, tz), on);
  if (days < 0) return 'overdue';
  if (days === 0) return at && timeIn(now, tz) >= at ? 'overdue' : 'today';
  return days <= SOON_DAYS ? 'soon' : 'later';
}
