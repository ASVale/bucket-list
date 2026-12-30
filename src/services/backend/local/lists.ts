/**
 * The person's own lists, as the backend sees them.
 *
 * This is the only file that knows about the list store, and about which of what
 * is on a list is the person's own. If the store changes, change this and
 * nothing else.
 */
import type { Collection, CollectionId, ItemId, ListVisibility, Tracker } from '@/core';
import { myTracker } from '@/state/rewards';
import { damagedOriginals } from '@/state/saving';
import { STORAGE_VERSION, toSaved, useStore } from '@/state/store';

import { ownValue } from './state';

export interface OwnList {
  collection: Collection;
  /** Everything on the list, whoever did it: what its own pages show. */
  tracker: Tracker;
  /** Only what the person did: without the examples, or what others ticked. */
  mine: Tracker;
  visibility: ListVisibility;
  /** Set only when visibility is `group`. */
  groupId: string | null;
}

export interface ListSource {
  /** Resolves when saved lists have been read from the device. */
  ready(): Promise<void>;
  all(): OwnList[];
  get(listId: CollectionId): OwnList | null;
  /** Tick with a date, or un-tick with null. `byAnother`: somebody else's tick, from a group. */
  setDone(listId: CollectionId, itemId: ItemId, doneAt: string | null, byAnother?: boolean): void;
  setVisibility(listId: CollectionId, visibility: ListVisibility, groupId: string | null): void;
  /** Add a list with nothing done yet. One that is already there is left alone. */
  add(collection: Collection): void;
  /**
   * All that is kept of the lists, as it is kept, for the copy of everything. They
   * are saved in many pieces (`src/state/saving`), so this is put together here.
   * Null when there is nothing beyond `all()`.
   */
  stored(): Promise<unknown>;
  /** Back to a fresh install. Resolves once they are off the device. */
  erase(): void | Promise<void>;
}

export const storeLists: ListSource = {
  ready: () =>
    new Promise((resolve) => {
      if (useStore.persist.hasHydrated()) resolve();
      else {
        const stop = useStore.persist.onFinishHydration(() => {
          stop();
          resolve();
        });
      }
    }),
  all: () => useStore.getState().order.flatMap((id) => storeLists.get(id) ?? []),
  get: (listId) => {
    const { lists, trackers, meta } = useStore.getState();
    // `Object.hasOwn` in `ownValue`: a list id such as "constructor" finds nothing.
    const collection = ownValue(lists, listId);
    const tracker = ownValue(trackers, listId);
    if (!collection || !tracker) return null;
    const { visibility = 'private', groupId } = ownValue(meta, listId) ?? {};
    return { collection, tracker, mine: myTracker(tracker), visibility, groupId: groupId ?? null };
  },
  setDone: (listId, itemId, doneAt, byAnother) => {
    if (doneAt === null) useStore.getState().untick(listId, itemId);
    else useStore.getState().tick(listId, itemId, new Date(doneAt), byAnother);
  },
  setVisibility: (listId, visibility, groupId) =>
    useStore.getState().setVisibility(listId, visibility, groupId ?? undefined),
  add: (collection) => {
    useStore.getState().addList(collection);
  },
  stored: async () => {
    const damaged = await damagedOriginals();
    return { state: toSaved(useStore.getState()), version: STORAGE_VERSION, ...(damaged.length > 0 && { damaged }) };
  },
  erase: () => useStore.getState().eraseAll(),
};
