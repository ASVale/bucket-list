import { allItems } from '@/core/tracker';
import { badgeById, topicOf } from '@/core/rewards';
import { myTrackers } from '@/state/rewards';
import { useStore } from '@/state/store';

import { topicOfMeasure } from '../rewards/words';

export interface Source {
  collectionId: string;
  list: string;
  /** The thing that did it, when it is certain which it was. */
  item?: string;
  itemId?: string;
  done: number;
}

/**
 * Where a badge came from. Rewards remember when, not what, so a thing is only
 * named if exactly one was done at that moment; otherwise the lists on the same
 * subject are given.
 */
export function sourceOf(badgeId: string, earnedAt: number | undefined): Source[] {
  const { lists, trackers: all } = useStore.getState();
  const trackers = myTrackers(all);
  const badge = badgeById(badgeId);
  if (!badge) return [];
  const topic = topicOfMeasure(badge.measure);
  const exact: Source[] = [];
  const related: Source[] = [];
  for (const collection of Object.values(lists)) {
    const tracker = trackers[collection.id];
    if (!tracker) continue;
    const about = { collectionId: collection.id, list: collection.title };
    let done = 0;
    for (const [itemId, entry] of Object.entries(tracker.entries)) {
      if (entry.status !== 'done') continue;
      done += 1;
      if (earnedAt === undefined || Date.parse(entry.doneAt ?? '') !== earnedAt) continue;
      const item = allItems(collection, tracker).find(({ id }) => id === itemId);
      if (item) exact.push({ ...about, item: item.title, itemId, done: 1 });
    }
    if (topic && done > 0 && topicOf(collection) === topic) related.push({ ...about, done });
  }
  return exact.length === 1 ? exact : related.sort((a, b) => b.done - a.done).slice(0, 3);
}
