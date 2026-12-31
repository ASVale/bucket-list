import AsyncStorage from '@react-native-async-storage/async-storage';

import { resetDesk, useDesk } from '../deskStore';
import { resetHome, showTab, useHome } from '../homeStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const KEY = 'bucket-list/desk';
const saved = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').state;

it('keeps the pins of somebody who had the page before it had tabs', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ version: 1, state: { pinned: ['films'], opened: { films: 5 } } }));
  await useHome.persist.rehydrate();
  expect(useHome.getState()).toMatchObject({ tab: 'lookBack', pinned: ['films'], opened: { films: 5 }, hydrated: true });
});

it('remembers the last tab', async () => {
  showTab('errands');
  expect(await saved()).toMatchObject({ tab: 'errands', pinned: ['films'] });
  await useHome.persist.rehydrate();
  expect(useHome.getState().tab).toBe('errands');
});

it('makes nothing of what it cannot read', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ version: 1, state: { tab: 'kitchen', pinned: 'films', opened: 3 } }));
  await useHome.persist.rehydrate();
  expect(useHome.getState()).toMatchObject({ tab: 'lookBack', pinned: [], opened: {} });
});

it('forgets all of it, by either name', () => {
  expect(useDesk).toBe(useHome);
  expect(resetDesk).toBe(resetHome);
  useHome.setState({ tab: 'errands', pinned: ['a'], opened: { a: 1 } });
  resetHome();
  expect(useHome.getState()).toMatchObject({ tab: 'lookBack', pinned: [], opened: {} });
});
