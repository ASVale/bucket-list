/** The sheets on the wire, in the order they hang. */
import { addDays, monthEnd, weekdayOf } from '../schedule/calendar';
import type { CalendarDate } from '../types';
import { monthOf, type MonthKey } from './happenings';

export type Page =
  | { kind: 'month'; key: MonthKey; year: number }
  /** The back board after a December: that year's Wrapped is kept there. */
  | { kind: 'board'; key: string; year: number };

export const boardKey = (year: number): string => `${year}-wrapped`;

/** Every month from the first with something in it to this one, and after a December that year's board. */
export function pagesOf(first: CalendarDate | undefined, today: CalendarDate, boards: readonly number[]): Page[] {
  const pages: Page[] = [];
  const last = monthOf(today);
  for (let day = `${monthOf(first && first < today ? first : today)}-01`; monthOf(day) <= last; day = addDays(monthEnd(day), 1)) {
    const year = Number(day.slice(0, 4));
    pages.push({ kind: 'month', key: monthOf(day), year });
    if (day.slice(5, 7) === '12' && boards.includes(year)) pages.push({ kind: 'board', key: boardKey(year), year });
  }
  return pages;
}

/** The squares of a month in weeks that start on a Monday. Null where the square belongs to another month. */
export function squaresOf(month: MonthKey): (CalendarDate | null)[] {
  const first = `${month}-01`;
  const days = Number(monthEnd(first).slice(8));
  const lead = weekdayOf(first) - 1;
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => (i < lead || i >= lead + days ? null : addDays(first, i - lead)));
}
