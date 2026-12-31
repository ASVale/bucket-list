/**
 * The person's own lists, as the backend sees them.
 *
 * This is the only file that knows about the list store, and about which of what
 * is on a list is the person's own. If the store changes, change this and
 * nothing else.
 */
import { originOf, type AlsoTicked, type Arrived, type Collection, type CollectionId, type ItemId, type ListVisibility, type Tracker } from '@/core';
import { myTracker } from '@/state/rewards';
import { damagedOriginals } from '@/state/saving';
import { STORAGE_VERSION, toSaved, useStore } from '@/state/store';

import { ownValue } from './state';

export interface OwnList {
  collection: Collection;
  /** Everything on the list, whoever did it: what its own pages show. */
  tracker: Tracker;
  /** Only what the person did, and only where it is counted: without the examples, or what is counted on another of their lists. */
  mine: Tracker;
  visibility: ListVisibility;
  /** Set only when visibility is `group`. */
  groupId: string | null;
  /** The list it was made from, or its own id. */
  originId: CollectionId;
  /** On a group's list, the person's own that it is linked to. Null when they keep the two apart. */
  personalId?: CollectionId | null;
}

export interface ListSource {
  /** Resolves when saved lists have been read from the device. */
  ready(): Promise<void>;
  all(): OwnList[];
  get(listId: CollectionId): OwnList | null;
  /** Tick with a date, or un-tick with null. `how`: when it came from a group. Says if it ticked their own list too. */
  setDone(listId: CollectionId, itemId: ItemId, doneAt: string | null, how?: Arrived): AlsoTicked | null;
  setVisibility(listId: CollectionId, visibility: ListVisibility, groupId: string | null): void;
  /** Add a list of the person's own with nothing done yet, or find the one that is already there. Returns its id. */
  add(collection: Collection): CollectionId;
  /** The four below are what `src/core/social/groupLists.ts` does, on the lists themselves. */
  addGroupList(collection: Collection, of: { groupId: string; originId: CollectionId; personalId?: CollectionId }): void;
  link(groupListId: CollectionId, personalId: CollectionId | null): void;
  /** Null if there is no room. */
  keepCopy(groupListId: CollectionId, original?: Collection): CollectionId | null;
  letGo(groupListId: CollectionId, always: boolean): CollectionId | null;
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
    const { visibility = 'private', groupId, personalId } = ownValue(meta, listId) ?? {};
    return { collection, tracker, mine: myTracker(tracker), visibility, groupId: groupId ?? null, originId: originOf(meta, listId), personalId };
  },
  setDone: (listId, itemId, doneAt, how) => {
    if (doneAt !== null) return useStore.getState().tick(listId, itemId, new Date(doneAt), how);
    useStore.getState().untick(listId, itemId, how);
    return null;
  },
  setVisibility: (listId, visibility, groupId) =>
    useStore.getState().setVisibility(listId, visibility, groupId ?? undefined),
  add: (collection) => useStore.getState().addList(collection),
  addGroupList: (collection, of) => useStore.getState().addGroupList(collection, of),
  link: (groupListId, personalId) => useStore.getState().linkList(groupListId, personalId),
  keepCopy: (groupListId, original) => useStore.getState().keepOwnCopy(groupListId, original),
  letGo: (groupListId, always) => useStore.getState().letGoOf(groupListId, always),
  stored: async () => {
    const damaged = await damagedOriginals();
    return { state: toSaved(useStore.getState()), version: STORAGE_VERSION, ...(damaged.length > 0 && { damaged }) };
  },
  erase: () => useStore.getState().eraseAll(),
};
