import { sampleCollections, sampleSeeds } from '@/data/sample';
import { withoutRewards } from '@/state/rewards';
import { useStore } from '@/state/store';

/** Put back sample lists that were deleted, as they shipped. Returns how many. */
export function restoreDeletedSamples(): number {
  const { lists, addList } = useStore.getState();
  const gone = sampleCollections.filter(({ id }) => !lists[id]);
  withoutRewards(() => gone.forEach((sample) => addList(sample, sampleSeeds[sample.id])));
  return gone.length;
}

/** Every sample list as it shipped, whatever has been done on it since. */
export function resetEverySample(): void {
  withoutRewards(() => useStore.getState().resetSample());
}
