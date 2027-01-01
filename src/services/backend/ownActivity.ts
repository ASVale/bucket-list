/** What the person has done on their own lists, as activity. Read from the device, wherever the rest is. */
import { allItems } from '@/core';

import type { OwnList } from './local/lists';
import type { Activity, PersonCard } from './types';

/** Only what they did, once: not the examples, nor what is counted on another of their lists. */
export function ownActivity(person: PersonCard, lists: readonly OwnList[]): Activity[] {
  const feed: Activity[] = [];
  for (const { collection, mine: tracker } of lists) {
    const list = { id: collection.id, title: collection.title, wording: collection.wording };
    const items = allItems(collection, tracker);
    const dates: string[] = [];
    for (const item of items) {
      const entry = tracker.entries[item.id];
      if (entry?.status !== 'done' || !entry.doneAt) continue;
      dates.push(entry.doneAt);
      feed.push({
        id: `${person.id}:${collection.id}:${item.id}`,
        person, at: entry.doneAt, kind: 'ticked', list, item: { id: item.id, title: item.title },
        ...(entry.sentiment ? { sentiment: entry.sentiment } : {}),
      });
    }
    if (items.length > 0 && dates.length === items.length) {
      const at = dates.sort((a, b) => Date.parse(a) - Date.parse(b))[dates.length - 1]!;
      feed.push({ id: `${person.id}:${collection.id}`, person, at, kind: 'completed', list });
    }
  }
  return feed;
}
