/** Every word on the calendar that is not the person's own. */
import type { CalendarDate, Collection } from '@/core';
import { onDay, type DayKey, type Days, type Happening, type Page } from '@/core/calendar';
import { monthName, weekdayOf } from '@/core/schedule/calendar';

import { LIST_SORTS } from '../listSorts';
import { count } from '../rewards/words';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const SHORT_WEEKDAYS = WEEKDAYS.map((name) => name.slice(0, 3));

export const things = (n: number): string => count(n, 'thing');
export const weekdayName = (date: CalendarDate): string => WEEKDAYS[weekdayOf(date) - 1]!;
export const dayNumber = (date: CalendarDate): number => Number(date.slice(8));
export const yearOf = (date: CalendarDate): number => Number(date.slice(0, 4));
export const monthYear = (date: CalendarDate): string => `${monthName(date)} ${date.slice(0, 4)}`;
export const plainDate = (date: CalendarDate): string => `${dayNumber(date)} ${monthYear(date)}`;
export const longDate = (date: CalendarDate): string => `${weekdayName(date)} ${plainDate(date)}`;

const nth = (n: number): string => {
  const ten = n % 100;
  const end = ten > 10 && ten < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${end}`;
};
export const theDay = (date: CalendarDate): string => `the ${nth(dayNumber(date))}`;
/** "second time" */
export const timesWord = (n: number): string => `${n === 2 ? 'second' : n === 3 ? 'third' : nth(n)} time`;

export const NO_DATE = 'No date known';
export const dayName = (day: DayKey): string => (day === 'undated' ? NO_DATE : longDate(day));

export const pageName = (page: Page): string => (page.kind === 'board' ? `the back of ${page.year}` : monthYear(`${page.key}-01`));

/** For a screen reader, when a page has been turned to. */
export function pageSpoken(page: Page, days: Days): string {
  if (page.kind === 'board') return `The back of ${page.year}, where its Wrapped is kept`;
  const n = days.byMonth.get(page.key)?.length ?? 0;
  return `${pageName(page)}, ${n > 0 ? things(n) : 'nothing in it'}`;
}

export function daySpoken(days: Days, day: DayKey): string {
  const there = onDay(days, day);
  return there.length === 1 ? `${dayName(day)}, ${there[0]!.item.title}` : `${dayName(day)}, ${things(there.length)}`;
}

export const thingSpoken = ({ item, collection, nth: n }: Happening): string =>
  `${item.title}, on ${collection.title}${n > 1 ? `, ${timesWord(n)}` : ''}`;

/** "14 watched" */
export const doneCount = (n: number, { wording }: Collection): string => `${n.toLocaleString('en-GB')} ${wording.done}`;

const [bucket, errands] = [LIST_SORTS.lookBack.one.toLowerCase(), LIST_SORTS.errands.many];
export const FIRST = {
  title: 'Today’s square is free',
  line: `Tick anything off a ${bucket} and it goes on the calendar on the day you did it. ${errands} stay off it.`,
  action: 'Pick something to tick',
} as const;
