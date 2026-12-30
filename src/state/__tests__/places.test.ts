/** Tags and positions put on things from a map, all the way to the device and back. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { flushSaves } from '../saving';
import { relaunch } from '../saving/testing';
import { MOST_TAGS, useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const find = (listId: string, id: string) =>
  [...s().lists[listId]!.items, ...s().trackers[listId]!.customItems].find((item) => item.id === id)!;
const facts = { placedBy: 'google', placeId: `ChIJ${'x'.repeat(150)}`, locatedOn: '2026-12-30', price: '££' };
const add = (item: object) => s().addMany('restaurants', [{ item: { title: 'Padella', ...item }, done: false }])[0]!;

beforeEach(async () => {
  await AsyncStorage.clear();
  await s().eraseAll();
});

it('keeps a new place, its tags and its facts through a save and a relaunch', async () => {
  const id = add({ tags: ['pasta', ' date  night '], lat: 51.505, lng: -0.09, facts });
  const own = s().lists.restaurants!.items[0]!.id;
  s().setPlace('restaurants', own, { lat: 10, lng: 20, facts: { placedBy: 'pin' } });
  s().setItemDetails('restaurants', own, { tags: ['new'] });
  const before = find('restaurants', own);
  await flushSaves();
  await relaunch();
  expect(find('restaurants', id)).toEqual({ id, title: 'Padella', tags: ['pasta', 'date night'], lat: 51.505, lng: -0.09, facts });
  expect(find('restaurants', own)).toEqual(before);
  expect(before).toMatchObject({ lat: 10, lng: 20, tags: ['new'], facts: { placedBy: 'pin' } });
});

it('moves a place and adds to its facts without losing the others', () => {
  const id = add({ lat: 1, lng: 2, facts });
  s().setPlace('restaurants', id, { lat: 3, lng: 4, facts: { placedBy: 'pin' } });
  expect(find('restaurants', id)).toMatchObject({ lat: 3, lng: 4, facts: { ...facts, placedBy: 'pin' } });
  s().setPlace('restaurants', id, { lat: 5, lng: 6 });
  expect(find('restaurants', id)).toMatchObject({ lat: 5, lng: 6, facts: { ...facts, placedBy: 'pin' } });
});

it('takes nowhere that is not on earth', () => {
  for (const [lat, lng] of [[91, 0], [0, 181], [NaN, 0], [0, Infinity], ['5', 5], [5, undefined]] as [number, number][]) {
    const made = find('restaurants', add({ lat, lng }));
    expect(made).not.toHaveProperty('lat');
    expect(made).not.toHaveProperty('lng');
    const id = add({ lat: 1, lng: 2 });
    s().setPlace('restaurants', id, { lat, lng, facts: { placedBy: 'pin' } });
    expect(find('restaurants', id)).toEqual({ id, title: 'Padella', lat: 1, lng: 2 });
    s().addList({ ...s().lists.restaurants!, id: 'c', items: [{ id: 'x', title: 'X', lat, lng }] });
    expect(find('c', 'x')).toEqual({ id: 'x', title: 'X' });
    s().deleteList('c');
  }
});

it('never cuts the name Google gives a place, and leaves out one that is too long', () => {
  expect(find('restaurants', add({ facts: { placeId: 'x'.repeat(301), price: '£' } })).facts).toEqual({ price: '£' });
});

it('tidies tags', () => {
  const id = add({});
  s().setItemDetails('restaurants', id, { tags: ['a'.repeat(40), ' ', ...Array.from({ length: 20 }, (_, n) => `t${n}`)] });
  expect(find('restaurants', id).tags).toHaveLength(MOST_TAGS);
  expect(find('restaurants', id).tags![0]).toHaveLength(30);
  s().setItemDetails('restaurants', id, { tags: [] });
  expect(find('restaurants', id).tags).toBeUndefined();
});

it('moves only what the person added to a ready-made set', () => {
  const ready = s().lists.pubs!.items[0]!;
  s().setPlace('pubs', ready.id, { lat: 1, lng: 2 });
  s().setItemDetails('pubs', ready.id, { tags: ['mine'] });
  expect(find('pubs', ready.id)).toBe(ready);
  const id = s().addMany('pubs', [{ item: { title: 'The Local' }, done: false }])[0]!;
  s().setPlace('pubs', id, { lat: 1, lng: 2 });
  expect(find('pubs', id)).toMatchObject({ lat: 1, lng: 2 });
});
