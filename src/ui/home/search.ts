import {
  allItems,
  type Collection,
  type CollectionId,
  type Item,
  type Tracker,
  type Visibility,
} from '@/core';

export type DeskFilter = 'all' | 'going' | 'fresh' | 'finished' | 'shared';

export const FILTERS: { id: DeskFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'going', label: 'On the go' },
  { id: 'fresh', label: 'Not started' },
  { id: 'finished', label: 'Finished' },
  { id: 'shared', label: 'Shared' },
];

/** Lower case without accents, so "amelie" finds "Amélie". */
export const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

function progress(collection: Collection, tracker: Tracker | undefined) {
  const total = collection.items.length + (tracker?.customItems.length ?? 0);
  const left = tracker ? tracker.queue.length : total;
  return { total, done: Math.max(0, total - left) };
}

export function passes(
  filter: DeskFilter,
  collection: Collection,
  tracker: Tracker | undefined,
  visibility: Visibility = 'private',
): boolean {
  if (filter === 'all') return true;
  if (filter === 'shared') return visibility !== 'private' || Boolean(collection.sharedWith);
  const { total, done } = progress(collection, tracker);
  if (filter === 'finished') return total > 0 && done === total;
  if (filter === 'fresh') return done === 0;
  return done > 0 && done < total;
}

export interface ItemHit {
  collection: Collection;
  item: Item;
  done: boolean;
}

/** How many things to show at most. More than this is a sign to type more. */
export const MOST_HITS = 30;

/**
 * Look through every list at once: lists whose name has every word typed, and
 * things on them that do. Whole-title starts come first.
 */
export function searchLists(
  text: string,
  collections: readonly Collection[],
  trackers: Readonly<Record<CollectionId, Tracker>>,
): { lists: Collection[]; hits: ItemHit[]; more: number } {
  const wanted = plain(text);
  const words = wanted.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lists: [...collections], hits: [], more: 0 };
  const matches = (title: string) => {
    const against = plain(title);
    return words.every((word) => against.includes(word));
  };
  const lists = collections.filter(({ title }) => matches(title));
  const all: ItemHit[] = [];
  for (const collection of collections) {
    const tracker = trackers[collection.id];
    const items = tracker ? allItems(collection, tracker) : collection.items;
    for (const item of items) {
      if (!matches(item.title) && !(item.subtitle && matches(item.subtitle))) continue;
      all.push({ collection, item, done: tracker?.entries[item.id]?.status === 'done' });
    }
  }
  const starts = (hit: ItemHit) => (plain(hit.item.title).startsWith(wanted) ? 0 : 1);
  all.sort((a, b) => starts(a) - starts(b));
  return { lists, hits: all.slice(0, MOST_HITS), more: Math.max(0, all.length - MOST_HITS) };
}
