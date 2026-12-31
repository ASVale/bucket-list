/** What the calendar is made of, for the person holding the phone. */
import { useMemo } from 'react';

import { happeningsOf, type Happening } from '@/core/calendar';
import { dateIn } from '@/core/schedule/calendar';
import type { CalendarDate, Collection, CollectionId, Tracker } from '@/core/types';

import { useStore } from './store';
import { useOwn } from './wrapped';

type Lists = Record<CollectionId, Collection>;
type Trackers = Record<CollectionId, Tracker>;

let last: { lists: Lists; trackers: Trackers; today: CalendarDate; all: Happening[] } | null = null;

/** Me and the calendar's own page ask for the same thing one after the other: it is worked out once. */
function happenings(lists: Lists, trackers: Trackers, today: CalendarDate): Happening[] {
  if (!last || last.lists !== lists || last.trackers !== trackers || last.today !== today) {
    last = { lists, trackers, today, all: happeningsOf({ collections: lists, trackers }, today) };
  }
  return last.all;
}

export interface OwnCalendar {
  today: CalendarDate;
  /** Every time everything was done, oldest first, and then what has no day. */
  all: readonly Happening[];
}

/** `now` is for the dev page and tests; screens leave it out. */
export function useOwnCalendar(now?: Date): OwnCalendar {
  const lists = useStore((state) => state.lists);
  const trackers = useOwn();
  const today = dateIn(now ?? new Date());
  return useMemo(() => ({ today, all: happenings(lists, trackers, today) }), [lists, trackers, today]);
}
