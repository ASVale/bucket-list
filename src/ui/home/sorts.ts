import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { looksBack, type Collection, type CollectionId } from '@/core';
import { useStore } from '@/state/store';
import { useArchivedCollections, useCollections } from '@/state/useList';

import type { HomeTab } from './homeStore';

type Said = Readonly<Record<CollectionId, boolean | undefined>>;

/** Which tab a list is on. `looksBack` settles it, and nothing here has a say of its own. */
export const tabOf = (collection: Collection, said: Said): HomeTab =>
  looksBack(collection, { lookBack: said[collection.id] }) ? 'lookBack' : 'errands';

export function split(collections: readonly Collection[], said: Said): Record<HomeTab, Collection[]> {
  const sorts: Record<HomeTab, Collection[]> = { lookBack: [], errands: [] };
  for (const collection of collections) sorts[tabOf(collection, said)].push(collection);
  return sorts;
}

/** The lists on each tab, and the archived ones of each. Changes when a list does, and never for a tick. */
export function useSorts() {
  const collections = useCollections();
  const archived = useArchivedCollections();
  const said: Said = useStore(
    useShallow((state) => Object.fromEntries(state.order.map((id) => [id, state.trackers[id]?.lookBack]))),
  );
  return useMemo(
    () => ({ all: collections, said, ...split(collections, said), archived: split(archived, said) }),
    [collections, archived, said],
  );
}
