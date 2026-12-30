import { daysBetween, weekdayOf, type CalendarDate, type UpcomingEntry } from '@/core';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** What is written along the top of a slip: "3 days late", "Today, 19:30", "Friday". */
export function dueWords(entry: Pick<UpcomingEntry, 'on' | 'at'>, today: CalendarDate): string {
  const days = daysBetween(today, entry.on);
  const time = entry.at ? `, ${entry.at}` : '';
  if (days < -13) return `${Math.floor(-days / 7)} weeks late`;
  if (days < -1) return `${-days} days late`;
  if (days === -1) return 'Since yesterday';
  if (days === 0) return `Today${time}`;
  if (days === 1) return `Tomorrow${time}`;
  return `${DAYS[weekdayOf(entry.on) - 1]}${time}`;
}
