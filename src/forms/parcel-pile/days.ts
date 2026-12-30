import { daysBetween, isCalendarDate, monthName, type CalendarDate, type ItemView } from '@/core';

/** The day a parcel is wanted by. */
export interface Wanted {
  on: CalendarDate;
  /** Whole days from today; less than nothing when it has gone by. */
  days: number;
}

/** The next time a day of the year ("03-09") comes round, today included. */
export function comesRound(monthDay: string, today: CalendarDate): CalendarDate | null {
  if (!/^\d\d-\d\d$/.test(monthDay)) return null;
  const year = Number(today.slice(0, 4));
  // Four more, for somebody born on 29 February.
  for (let at = year; at <= year + 8; at++) {
    const on = `${at}-${monthDay}`;
    if (isCalendarDate(on) && on >= today) return on;
  }
  return null;
}

/**
 * When it is wanted: the date the person gave it, or else its occasion, where
 * that is a day everybody knows or the idea says which (`facts.on`).
 * `occasions` is false on a list about something else, where only a date counts.
 */
export function wantedBy(item: ItemView, today: CalendarDate, occasions: boolean): Wanted | null {
  const { occasion, on: yearly } = item.facts ?? {};
  let on: CalendarDate | null = item.dueOn ?? null;
  if (!on && occasions && typeof yearly === 'string') on = comesRound(yearly, today);
  if (!on && occasions && typeof occasion === 'string' && /^(christmas|xmas)/i.test(occasion)) on = comesRound('12-25', today);
  return on ? { on, days: daysBetween(today, on) } : null;
}

/** "9 March", with the year only when it is a long way off. */
export function dayOf({ on, days }: Wanted): string {
  const name = `${Number(on.slice(8))} ${monthName(on)}`;
  return Math.abs(days) > 366 ? `${name} ${on.slice(0, 4)}` : name;
}

/** "in 10 weeks": as somebody would say it. */
export function howLong(days: number): string {
  if (days < -1) return `${-days} days ago`;
  if (days === -1) return 'yesterday';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 77) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30.4)} months`;
}

