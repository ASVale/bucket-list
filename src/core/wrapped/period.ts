/** Which days a Wrapped covers, and which years have anything in them. */
import { dateOfDay, dayIndex, dayOfDate, zoneOffset, type TimeZone } from '../rewards/calendar';
import type { Collection, CollectionId, Tracker } from '../types';

import { isOwnTick } from './gather';
import type { Period } from './types';

/** One calendar year. It is closed once `now` is past its last day. */
export function yearPeriod(year: number, now: Date, timeZone: TimeZone): Period {
  const to = dayOfDate(year + 1, 1, 1) - 1;
  return {
    from: dayOfDate(year, 1, 1),
    to,
    label: String(year),
    year,
    closed: dayIndex(now.getTime(), zoneOffset(timeZone)) > to,
  };
}

/** The 365 days ending today. Never closed: today can still be added to. */
export function rollingPeriod(now: Date, timeZone: TimeZone): Period {
  const to = dayIndex(now.getTime(), zoneOffset(timeZone));
  return { from: to - 364, to, label: 'the last twelve months', closed: false };
}

/** Years in which the person did anything, newest first. Checklists are left out. */
export function yearsWithTicks(
  collections: readonly Collection[],
  trackers: Readonly<Record<CollectionId, Tracker>>,
  timeZone: TimeZone,
): number[] {
  const offset = zoneOffset(timeZone);
  const years = new Set<number>();
  for (const collection of collections) {
    if (collection.kind === 'checklist') continue;
    for (const entry of Object.values(trackers[collection.id]?.entries ?? {})) {
      if (!isOwnTick(entry)) continue;
      years.add(dateOfDay(dayIndex(Date.parse(entry.doneAt), offset)).year);
    }
  }
  return [...years].sort((a, b) => b - a);
}
