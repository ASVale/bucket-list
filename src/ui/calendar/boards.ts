import type { CalendarDate } from '@/core';

import type { Entry } from '../wrapped/entry/entry';
import type { YearBoard } from './BoardPage';
import { yearOf } from './words';

/** The years that are over and have a Wrapped, oldest first, with whether each can be opened: the same answer Me gives. */
export function boardsOf({ year, href, done, earlier, book }: Entry, today: CalendarDate): YearBoard[] {
  const over = href && done > 0 && year < yearOf(today) ? [{ year, open: true }] : [];
  return [...earlier.filter((one) => one.year < yearOf(today)), ...over]
    .sort((a, b) => a.year - b.year)
    .map((one) => ({ ...one, book: one.open && (book === one.year || one.year < year) }));
}
