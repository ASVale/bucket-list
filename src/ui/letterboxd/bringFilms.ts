import type { Fate, Film } from '@/core/letterboxd';
import { useStore } from '@/state/store';

import { bringWith, type Brought, type Onto } from '../import/bring';

export interface BroughtFilms extends Brought {
  fates: Fate[];
}

/**
 * Put films from Letterboxd on a list, with one summary for the lot and no
 * ceremonies. `whole` for an export, which holds the whole diary.
 */
export function bringFilms(onto: Onto, films: readonly Film[], whole = true): BroughtFilms | null {
  let fates: Fate[] = [];
  const { lists, trackers } = useStore.getState();
  const brought = bringWith(onto, (listId) => {
    fates = useStore.getState().addFilms(listId, films, whole);
    return fates.flatMap(({ itemId, outcome }) => (outcome === 'new' ? [itemId] : []));
  });
  if (!brought) return null;
  const was = brought.made ? undefined : { collection: lists[brought.listId], tracker: trackers[brought.listId] };
  return { ...brought, fates, ...(was && { was }) };
}
