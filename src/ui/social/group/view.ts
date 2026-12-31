/**
 * How a group's list is opened: as the group's page of it, or in the list's full
 * design. The group's page unless the person has chosen the other for that list,
 * and then from everywhere it is opened: the group, home, or a search.
 *
 * Kept on this device only, by list. With it, which lists' links to one of the
 * person's own they have been told of.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { isGroupList, originOf, type CollectionId } from '@/core';
import { onErase } from '@/services/backend';
import type { ListMeta } from '@/state/store';

export const VIEWS_KEY = 'bucket-list/group-views';

export type GroupView = 'shared' | 'dressed';

/** Which to show. A list of one's own has only the one. */
export const whichView = (isGroups: boolean, inFull: readonly CollectionId[], listId: CollectionId): GroupView =>
  isGroups && !inFull.includes(listId) ? 'shared' : 'dressed';

/** The group's list that an old address meant: it, or the one made since from the list of that id. Null when there is none. */
export function openedAs(meta: Readonly<Record<CollectionId, ListMeta>>, groupId: string, listId: CollectionId): CollectionId | null {
  const theirs = Object.keys(meta).filter((id) => isGroupList(meta[id]) && meta[id].groupId === groupId);
  return theirs.find((id) => id === listId) ?? theirs.find((id) => originOf(meta, id) === listId) ?? null;
}

interface Kept {
  /** Lists shown in their full design. */
  full: readonly CollectionId[];
  /** Lists whose link to one of the person's own they have been told of, and have put that away. */
  told: readonly CollectionId[];
}
const NOTHING: Kept = { full: [], told: [] };

/** What was saved, or as much of it as makes sense. */
export function understood(saved: string | null): Kept {
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
  try {
    const { full, told } = (JSON.parse(saved ?? 'null') ?? {}) as Record<string, unknown>;
    return { full: ids(full), told: ids(told) };
  } catch {
    return NOTHING;
  }
}

let kept = NOTHING;
let touched = false;
const listeners = new Set<() => void>();

function set(next: Kept): void {
  kept = next;
  for (const listener of listeners) listener();
}
function keep(next: Kept): void {
  touched = true;
  set(next);
  AsyncStorage.setItem(VIEWS_KEY, JSON.stringify(kept)).catch(() => {});
}

AsyncStorage.getItem(VIEWS_KEY)
  .then((saved) => {
    // Chosen before storage answered: that is the later word.
    if (!touched) set(understood(saved));
  })
  .catch(() => {});

// Erasing removes the key with every other; this forgets the copy held here.
onErase(() => set(NOTHING));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const current = () => kept;
const useKept = () => useSyncExternalStore(subscribe, current, current);

export function useGroupView(isGroups: boolean, listId: CollectionId): GroupView {
  return whichView(isGroups, useKept().full, listId);
}

export function showAs(listId: CollectionId, view: GroupView): void {
  const others = kept.full.filter((id) => id !== listId);
  keep({ ...kept, full: view === 'dressed' ? [...others, listId] : others });
}

/** Whether they have put away what is said the first time about its link to a list of theirs. */
export const useTold = (listId: CollectionId): boolean => useKept().told.includes(listId);

export function putAwayTold(listId: CollectionId): void {
  if (!kept.told.includes(listId)) keep({ ...kept, told: [...kept.told, listId] });
}
