import { useEffect } from 'react';

import { hasCalendar, mainSpot, thingsIn, type MainSpot } from '@/core/calendar';
import { useOwnCalendar } from '@/state/calendar';
import { giveCalendar, useCalendarGiven } from '@/state/calendarGiven';

import type { Entry } from '../wrapped/entry/entry';
import { useEntry } from '../wrapped/entry/useEntry';

export interface Spot extends MainSpot {
  entry: Entry;
  /** They have their calendar, wherever on the page it is. */
  calendar: boolean;
}

/** What the main spot on Me shows today. Null until the device has said whether the calendar was given. `now` is for tests. */
export function useSpot(now?: Date): Spot | null {
  const { today, all } = useOwnCalendar(now);
  const entry = useEntry(now);
  const { read, firstOpen, given } = useCalendarGiven();
  const calendar = hasCalendar({ things: thingsIn(all), firstOpen, today, given });
  useEffect(() => {
    // Shown once, it is theirs, whatever is unticked afterwards.
    if (read && calendar && !given) giveCalendar();
  }, [read, calendar, given]);
  if (!read && !calendar) return null;
  // The same months as the desk, and as there: not for a year with nothing in it.
  return { ...mainSpot({ calendar, wrapped: !entry.sample, prompt: entry.desk }), entry, calendar };
}
