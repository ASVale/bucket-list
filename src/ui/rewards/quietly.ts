import { refreshRewards, useRewardsStore } from '@/state/rewards';

/**
 * Make a change to the rewards without celebrating what it brings: that goes
 * straight into the cabinet. Anything already waiting to be shown still is,
 * which is the difference from `withoutRewards`.
 */
export function quietly(change: () => void): void {
  const before = new Set(refreshRewards().unlocks.map(({ id }) => id));
  change();
  const brought = refreshRewards().unlocks.flatMap(({ id }) => (before.has(id) ? [] : [id]));
  if (brought.length > 0) useRewardsStore.getState().acknowledge(brought);
}
