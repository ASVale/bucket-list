import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { flags } from '@/config/flags';
import {
  nextDueChange,
  nextUp,
  paceFor,
  statsOf,
  toViews,
  upcoming,
  type Collection,
  type CollectionId,
  type ItemId,
  type ItemView,
  type Pace,
  type Stats,
  type Tracker,
  type Upcoming,
} from '@/core';

import { own, useStore, type ListMeta } from './store';

export interface ListState {
  collection: Collection;
  tracker: Tracker;
  /** Every item: the shortlist, everything else still to do, then done most-recent first. */
  items: ItemView[];
  todo: ItemView[];
  /** The to-do things chosen to be done, and the others: see `hasShortlist`. */
  shortlist: ItemView[];
  rest: ItemView[];
  done: ItemView[];
  next: ItemView | null;
  stats: Stats;
  /** To-do items with a due date, soonest first. */
  dated: ItemView[];
  /** How the list is going against `tracker.target`; null when it has none, or due dates are off. */
  pace: Pace | null;
}

/**
 * The time to judge due dates by. It stands still until something would read
 * differently (midnight, or a timed item falling due), so a screen is redrawn
 * then and not before; with no dates about, no timer is set at all.
 */
function useDueClock(trackers: readonly Tracker[]): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const changes = trackers.flatMap((tracker) => nextDueChange(tracker, now) ?? []);
    if (changes.length === 0) return;
    const soonest = Math.min(...changes.map(Number));
    const timer = setTimeout(() => setNow(new Date()), Math.max(0, soonest - Date.now()));
    return () => clearTimeout(timer);
  }, [trackers, now]);
  return now;
}

const NONE: readonly Tracker[] = [];

/** The views last made of each list, for `keepSame`. */
const lastViews = new Map<CollectionId, ReadonlyMap<ItemId, ItemView>>();

const sameView = (a: ItemView, b: ItemView) => {
  const keys = Object.keys(a) as (keyof ItemView)[];
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
};

/**
 * Views are built afresh whenever anything on a list changes. Any that says the
 * same as before is swapped for the one from before, so that a memoised row is
 * only drawn again when something about its own item is different.
 */
function keepSame(id: CollectionId, views: ItemView[]): ItemView[] {
  const before = lastViews.get(id);
  const kept = views.map((view) => {
    const was = before?.get(view.id);
    return was && sameView(was, view) ? was : view;
  });
  lastViews.set(id, new Map(kept.map((view) => [view.id, view])));
  // Nothing of a list that has been deleted, or erased, stays in memory.
  const { lists } = useStore.getState();
  for (const known of lastViews.keys()) if (!own(lists, known)) lastViews.delete(known);
  return kept;
}

/**
 * One list with its progress, ready for a form. Returns null while saved state
 * is still loading or when the id is unknown. Only changes to this list cause
 * a re-render.
 */
export function useList(id: CollectionId | undefined): ListState | null {
  const hydrated = useStore((state) => state.hydrated);
  const tracker = useStore((state) => own(state.trackers, id));
  const collection = useStore((state) => own(state.lists, id));
  const now = useDueClock(useMemo(() => (flags.dueDates && tracker ? [tracker] : NONE), [tracker]));

  return useMemo(() => {
    if (!hydrated || !collection || !tracker) return null;
    const items = keepSame(collection.id, toViews(collection, tracker, { now }));
    const todo = items.filter((item) => item.status === 'todo');
    const dueKey = (item: ItemView) => `${item.dueOn} ${item.dueAt ?? ''}`;
    return {
      collection,
      tracker,
      items,
      todo,
      shortlist: todo.filter((item) => item.shortlisted),
      rest: todo.filter((item) => !item.shortlisted),
      done: items.filter((item) => item.status === 'done'),
      next: nextUp(items),
      stats: statsOf(items),
      dated: todo
        .filter((item) => item.dueOn)
        .sort((a, b) => (dueKey(a) < dueKey(b) ? -1 : dueKey(a) > dueKey(b) ? 1 : 0)),
      pace: flags.dueDates && tracker.target ? paceFor(tracker, tracker.target, now) : null,
    };
  }, [hydrated, collection, tracker, now]);
}

/** One item of a list with its progress, or null if either id is unknown. */
export function useItem(
  collectionId: CollectionId | undefined,
  itemId: ItemId | undefined,
): { list: ListState; item: ItemView } | null {
  const list = useList(collectionId);
  return useMemo(() => {
    const item = list?.items.find((candidate) => candidate.id === itemId);
    return list && item ? { list, item } : null;
  }, [list, itemId]);
}

/**
 * The lists on the home screen, in the user's order, without archived ones.
 * The array only changes when a list is added, removed, moved, archived,
 * renamed or restyled: never because something was ticked.
 */
export function useCollections(): Collection[] {
  return useStore(
    useShallow((state) =>
      state.order.filter((id) => !state.meta[id]?.archived).map((id) => state.lists[id]),
    ),
  );
}

/** Archived lists, in home-screen order. */
export function useArchivedCollections(): Collection[] {
  return useStore(
    useShallow((state) =>
      state.order.filter((id) => state.meta[id]?.archived).map((id) => state.lists[id]),
    ),
  );
}

/** One list's title, form, wording and so on, without its progress. */
export function useCollection(id: CollectionId | undefined): Collection | undefined {
  return useStore((state) => own(state.lists, id));
}

/** Where a list came from, who can see it and whether it is archived. */
export function useListMeta(id: CollectionId | undefined): ListMeta | undefined {
  return useStore((state) => own(state.meta, id));
}

/**
 * Everything with a date on it across the lists on the home screen, for "due
 * soon". Ticks on lists that have no dates do not cause a re-render.
 */
export function useUpcoming(): Upcoming {
  const collections = useCollections();
  const dated = useStore(
    useShallow((state) =>
      collections
        .map(({ id }) => state.trackers[id])
        .filter((tracker) => flags.dueDates && tracker && nextDueChange(tracker, EPOCH) !== null),
    ),
  );
  const now = useDueClock(dated);
  return useMemo(
    () =>
      upcoming(
        Object.fromEntries(dated.map((tracker) => [tracker.collectionId, tracker])),
        collections,
        now,
      ),
    [dated, collections, now],
  );
}

/** Any fixed moment will do for asking whether a tracker has dates at all. */
const EPOCH = new Date(0);
