/**
 * Local days, ISO weeks and months without a date library.
 *
 * A **day index** counts local calendar days from 1 January 1970. A **week
 * index** counts Monday-to-Sunday weeks from the one containing that day.
 * Being plain consecutive numbers, neither notices year ends or clock changes.
 */

const DAY = 86_400_000;

/** Minutes to add to UTC to get local time at a given instant. */
export type ZoneOffset = (ms: number) => number;

/** An IANA name ("Europe/London") or an offset function such as `deviceZone`. */
export type TimeZone = string | ZoneOffset;

/** The zone of the device this runs on. The cheapest choice. */
export const deviceZone: ZoneOffset = (ms) => -new Date(ms).getTimezoneOffset();

const named = new Map<string, ZoneOffset>();

/**
 * The offset function of a time zone. Named zones go through `Intl`, which is
 * slow, so the offset is remembered for each day on which it does not change.
 * Throws a RangeError for an unknown name.
 */
export function zoneOffset(zone: TimeZone): ZoneOffset {
  if (typeof zone === 'function') return zone;
  const known = named.get(zone);
  if (known) return known;

  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  });
  const exact: ZoneOffset = (ms) => {
    const part: Record<string, number> = {};
    for (const { type, value } of format.formatToParts(ms)) part[type] = Number(value);
    const local = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute);
    // The parts carry no seconds, so leave them out of the instant as well.
    return local / 60_000 - Math.floor(ms / 60_000);
  };
  const days = new Map<number, number | null>();
  const offset: ZoneOffset = (ms) => {
    const day = Math.floor(ms / DAY);
    let cached = days.get(day);
    if (cached === undefined) {
      const start = exact(day * DAY);
      cached = start === exact((day + 1) * DAY - 1) ? start : null;
      days.set(day, cached);
    }
    return cached ?? exact(ms);
  };
  named.set(zone, offset);
  return offset;
}

/** Local day index of an instant. */
export function dayIndex(ms: number, offset: ZoneOffset): number {
  return Math.floor((ms + offset(ms) * 60_000) / DAY);
}

/** Minutes since local midnight, 0 to 1,439. */
export function minuteOfDay(ms: number, offset: ZoneOffset): number {
  const minutes = Math.floor(ms / 60_000) + offset(ms);
  return ((minutes % 1440) + 1440) % 1440;
}

/** Week index of a day index. Weeks start on Monday. */
export function weekOfDay(day: number): number {
  return Math.floor((day + 3) / 7);
}

export function weekIndex(ms: number, offset: ZoneOffset): number {
  return weekOfDay(dayIndex(ms, offset));
}

/** Day index of a week's Monday. */
export function weekStart(week: number): number {
  return week * 7 - 3;
}

export interface CalendarDate {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export function dateOfDay(day: number): CalendarDate {
  const date = new Date(day * DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Day index of a calendar date. */
export function dayOfDate(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / DAY);
}

/**
 * The calendar month a week belongs to, as a single number. By ISO convention
 * that is the month its Thursday falls in.
 */
export function monthOfWeek(week: number): number {
  const { year, month } = dateOfDay(weekStart(week) + 3);
  return year * 12 + month - 1;
}

/** "2026-W53": the ISO 8601 name of a week index. */
export function isoWeek(week: number): string {
  const thursday = weekStart(week) + 3;
  const { year } = dateOfDay(thursday);
  const number = Math.floor((thursday - dayOfDate(year, 1, 1)) / 7) + 1;
  return `${year}-W${String(number).padStart(2, '0')}`;
}

/** Day index of a plain date ("2027-12-31"), or null if it is not one. */
export function dayOfPlainDate(date: string): number | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return parts ? dayOfDate(Number(parts[1]), Number(parts[2]), Number(parts[3])) : null;
}
