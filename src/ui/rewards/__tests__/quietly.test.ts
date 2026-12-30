import { refreshRewards, useRewardsStore } from '@/state/rewards';

import { quietly } from '../quietly';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const waiting = () => {
  const announced = new Set(useRewardsStore.getState().announced);
  return refreshRewards().unlocks.map(({ id }) => id).filter((id) => !announced.has(id));
};

it('puts what a change brings away unannounced, and leaves what was waiting', () => {
  const { setSocial } = useRewardsStore.getState();
  setSocial({ friends: 5 });
  const earned = waiting();
  expect(earned.length).toBeGreaterThan(0);

  quietly(() => setSocial({ groupLists: 1 }));
  expect(refreshRewards().unlocks.some(({ id }) => id.startsWith('badge:group-effort'))).toBe(true);
  expect(waiting()).toEqual(earned);

  // From then on it is news again.
  setSocial({ groupLists: 3 });
  expect(waiting().some((id) => id.startsWith('badge:group-effort'))).toBe(true);
});
