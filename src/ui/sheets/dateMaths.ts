/** Date sums for the date control. Local time throughout; never in the future. */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const EARLIEST_YEAR = 1900;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function sameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Whole calendar days from `date` to `now`; negative if `date` is later. */
export function daysAgo(date: Date, now: Date): number {
  // Round, because a clock change makes one day 23 or 25 hours long.
  return Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
}

/**
 * `date` moved to another calendar day, keeping its time of day. The day is
 * clamped to the month's length and the result to `now`.
 */
export function withDay(date: Date, parts: { year?: number; month?: number; day?: number }, now: Date): Date {
  const year = Math.max(EARLIEST_YEAR, parts.year ?? date.getFullYear());
  const month = parts.month ?? date.getMonth();
  const day = Math.min(parts.day ?? date.getDate(), daysInMonth(year, month));
  const next = new Date(year, month, day, date.getHours(), date.getMinutes(), date.getSeconds());
  return next.getTime() > now.getTime() ? new Date(now) : next;
}

/** Move by whole days, rolling over months; clamped to `now`. */
export function shiftDays(date: Date, days: number, now: Date): Date {
  const moved = new Date(date);
  moved.setDate(moved.getDate() + days);
  if (moved.getFullYear() < EARLIEST_YEAR) return date;
  return moved.getTime() > now.getTime() ? new Date(now) : moved;
}

/** The Saturday of the most recent weekend that is completely over. */
export function lastWeekend(now: Date): Date {
  const weekday = now.getDay();
  const back = weekday === 0 ? 8 : weekday + 1;
  const saturday = startOfDay(now);
  saturday.setDate(saturday.getDate() - back);
  saturday.setHours(12);
  return saturday;
}

/** "today, 28 Dec" / "yesterday, 27 Dec" / "on 9 Mar 2024". */
export function whenPhrase(date: Date, now: Date): string {
  const dayMonth = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  const ago = daysAgo(date, now);
  if (ago === 0) return `today, ${dayMonth}`;
  if (ago === 1) return `yesterday, ${dayMonth}`;
  return `on ${dayMonth} ${date.getFullYear()}`;
}
