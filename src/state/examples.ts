import { asExample, createTracker, isUntouchedExample, type CollectionId } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { useHome } from '@/ui/home/homeStore';

import { useStore } from './store';

/**
 * The example lists here that the person has done nothing with, so that they can go
 * without anything of theirs going too. What counts as nothing is `isUntouchedExample`'s
 * to say, the same as when deciding what goes to an account. One that is in an account
 * already is left alone: to take it away here is to delete it there.
 */
export function untouchedExamples(): CollectionId[] {
  const { order, meta, lists, trackers } = useStore.getState();
  const { pinned, hydrated } = useHome.getState();
  // Until it is known what they have pinned, nothing is plainly untouched.
  if (!hydrated) return [];
  return order.filter((id) => {
    const sample = sampleCollections.find((one) => one.id === id);
    const [list, tracker, about] = [lists[id], trackers[id], meta[id]];
    if (!sample || !list || !tracker || !about || (about as { sync?: unknown }).sync) return false;
    const shipped = { collection: sample, tracker: asExample(createTracker(sample, sampleSeeds[id])) };
    return isUntouchedExample({ collection: list, tracker, meta: about }, shipped, pinned.includes(id));
  });
}
