/** A build made with EXPO_PUBLIC_DEMO_HISTORY=1, for review and filming. */
import { createTracker } from '@/core';
import { emptyLog, evaluate } from '@/core/rewards';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import { refreshRewards, useRewardsStore, connectRewards } from '../rewards';
import { useStore } from '../store';

jest.mock('@/config/flags', () => ({ flags: { ads: false, purchases: false, demoBackend: true, demoHistory: true } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

it('counts the example lists as it did before they were told apart', () => {
  useStore.setState({ hydrated: true });
  useRewardsStore.setState({ hydrated: true });
  useStore.getState().eraseAll();
  useRewardsStore.getState().reset();
  const disconnect = connectRewards(useStore);
  const { counts, level, unlocks } = refreshRewards();
  // Straight from the seed, with nothing marked.
  const before = evaluate({
    collections: sampleCollections,
    trackers: Object.fromEntries(sampleCollections.map((list) => [list.id, createTracker(list, sampleSeeds[list.id])])),
    log: emptyLog(), now: new Date(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  expect(counts).toEqual(before.counts);
  expect(level).toEqual(before.level);
  expect(counts.ticks).toBeGreaterThan(100);
  const announced = new Set(useRewardsStore.getState().announced);
  expect(unlocks.filter(({ id }) => !announced.has(id))).toEqual([]);
  disconnect();
});
