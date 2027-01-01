/** The seconds between opening the app and knowing who is here. In a file of its own, as nobody may have signed out before. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useStore } from '@/state/store';

import { beforeStart } from '..';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const KEY = 'bucket-list/account-lists';
const s = () => useStore.getState();
const kept = async () => JSON.parse((await AsyncStorage.getItem(KEY))!) as { gone: Record<string, number>; who: string };

it('puts the server’s time on what is changed, and remembers a list that is deleted even if the app is closed again', async () => {
  // As it was left: an hour behind the server, with two lists in the account.
  const [one, two] = ['Trip', 'Walks'].map((title) => s().createList({ title, formId: 'plain' } as never)!) as [string, string];
  const item = s().addItem(two, 'Boots') as unknown as string;
  const { meta } = s();
  useStore.setState({ meta: Object.fromEntries(Object.entries(meta).map(([id, about]) => [id, [one, two].includes(id) ? { ...about, sync: { id: `row-${id}`, at: 3, dirty: {} } } : about])) });
  await AsyncStorage.setItem(KEY, JSON.stringify({ who: 'me', gone: {}, buried: {}, home: { s: 0, ids: [] }, offset: 3_600_000 }));

  await beforeStart();
  s().tick(two, item);
  expect(s().meta[two]!.sync!.dirty[`entry.done:${item}`]).toBeGreaterThan(Date.now() + 3_500_000);
  s().deleteList(one);
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect((await kept()).who).toBe('me');
  expect(Object.keys((await kept()).gone)).toEqual([one]);
  expect((await kept()).gone[one]).toBeGreaterThan(Date.now() + 3_500_000);
});
