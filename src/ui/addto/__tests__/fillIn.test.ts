import { resetOtherStores } from '@/services/backend/local/otherStores';
import { suggest, useLookupSetting } from '@/services/lookup';
import { useStore } from '@/state/store';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const films = () =>
  useStore.getState().createList({ title: 'Films', kind: 'list', formId: 'plain', ranked: false, wording: { done: 'seen', todo: 'to see', noun: 'film' } } as never)!;
const itemOf = (list: string, id: string) => useStore.getState().trackers[list].customItems.find((one) => one.id === id)!;
const ART = 'wiki:1:en/a/ab/Heat~jpg';

test('filling in never writes over, and takes off only what it put on', () => {
  const list = films();
  const id = useStore.getState().addItem(list, 'Heat')!;
  useStore.getState().setItemDetails(list, id, { subtitle: 'Mine' });

  const put = useStore.getState().fillIn(list, id, { subtitle: 'Michael Mann', facts: { year: 1995, art: ART } });
  expect(put).toEqual({ facts: { year: 1995, art: ART } });
  expect(itemOf(list, id).subtitle).toBe('Mine');

  useStore.getState().fillIn(list, id, put, true);
  expect(itemOf(list, id).facts).toEqual({ art: 'none' });
  expect(useStore.getState().fillIn(list, id, put)).toEqual({ facts: { year: 1995 } });
});

test('renaming takes off what was looked up for the old name, and nothing of the person’s', () => {
  const list = films();
  const id = useStore.getState().addItem(list, 'Heat')!;
  useStore.getState().fillIn(list, id, { subtitle: 'Michael Mann', facts: { year: 1995, art: ART } });
  useStore.getState().renameItem(list, id, 'Kitchen heating');
  expect(itemOf(list, id).subtitle).toBeUndefined();
  expect(itemOf(list, id).facts).toEqual({});

  useStore.getState().fillIn(list, id, { subtitle: 'Someone', facts: { art: ART } });
  useStore.getState().setItemDetails(list, id, { subtitle: 'My own words' });
  useStore.getState().renameItem(list, id, 'Boiler');
  expect(itemOf(list, id).subtitle).toBe('My own words');
  expect(itemOf(list, id).facts).toEqual({});
});

test('an answer for a name that has since changed is not filled in', () => {
  const list = films();
  const id = useStore.getState().addItem(list, 'Heat')!;
  useStore.getState().renameItem(list, id, 'Ran');
  expect(useStore.getState().fillIn(list, id, { facts: { art: ART } }, false, 'Heat')).toEqual({});
  expect(itemOf(list, id).facts).toBeUndefined();
});

test('erasing forgets what was typed, in memory too, and puts the switch back', async () => {
  globalThis.fetch = jest.fn(async () => ({
    ok: true, status: 200, headers: { get: () => null },
    text: async () => JSON.stringify([{ show: { id: 1, name: 'Secretly' } }]),
  })) as never;
  useLookupSetting.setState({ on: true, hydrated: true });
  await expect(suggest('series', 'secretly')).resolves.toHaveLength(1);
  useLookupSetting.getState().setOn(false);
  await resetOtherStores();
  expect(useLookupSetting.getState().on).toBe(true);
  globalThis.fetch = jest.fn(async () => ({ ok: false, status: 404, headers: { get: () => null } })) as never;
  await expect(suggest('series', 'secretly')).resolves.toEqual([]);
});
