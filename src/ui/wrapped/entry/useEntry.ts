import { useMemo } from 'react';

import { deviceZone } from '@/core/rewards/calendar';
import { useStore } from '@/state/store';
import { useOwn, useWrappedShelf } from '@/state/wrapped';

import { doneByYear, entryOf, type Entry } from './entry';

/**
 * What the ways into Wrapped say today, for the person holding the phone.
 * `now` is for the dev page and tests; screens leave it out.
 */
export function useEntry(now?: Date): Entry {
  const shelf = useWrappedShelf(now);
  const lists = useStore((state) => state.lists);
  // The same progress the shelf and the story are worked out from, so the three cannot disagree.
  const trackers = useOwn();
  const when = useMemo(() => now ?? new Date(), [now]);
  const done = useMemo(
    () => doneByYear(Object.values(lists), trackers, when, deviceZone),
    [lists, trackers, when],
  );
  return useMemo(() => entryOf(shelf, done), [shelf, done]);
}
