/** Later visits, the shortlist, and places with tags: in the person's own copy, and nowhere anybody else looks. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addVisit, shortlist, tick, untick, type ItemPicture, type Tracker } from '@/core';
import { sampleCollections } from '@/data/sample';
import { flushSaves } from '@/state/saving';
import { useStore } from '@/state/store';

import { good, join, setUp, type Setup } from '../../testing';
import { storeLists } from '../lists';
import { BEEN_TO, PEOPLE, PRIYA } from '../people';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const picture: ItemPicture = { id: 'beef00d5'.repeat(4), width: 1280, height: 960, crop: { x: 0, y: 0, side: 1 }, addedAt: '2026-12-29T12:00:00.000Z' };
const PUB = 'the-mayflower';
const AT = '2026-12-20T12:00:00.000Z';
const PUT_ON = '2026-11-05T12:34:56.000Z';
let t: Setup;
const put = (id: string, change: (tracker: Tracker) => Tracker) => {
  const own = t.lists.get(id)!;
  t.lists.own.set(id, { ...own, tracker: change(own.tracker), mine: change(own.mine) });
};
beforeEach(async () => {
  t = setUp();
  await join(t);
  const pubs = t.lists.get('pubs')!.collection;
  put('pubs', (tracker) => ({ ...tracker, shortlistedAt: { 'the-dove': PUT_ON, [PUB]: PUT_ON } }));
  put('pubs', (tracker) =>
    addVisit(tick(shortlist(tracker, pubs, 'the-dove'), PUB, new Date('2026-12-01T12:00:00Z')), PUB, { id: 'v', at: AT, note: 'SECRET VISIT', picture }));
});

it('says in the copy which lists the person chose for their calendar, and nothing of a guess', async () => {
  put('gifts', (tracker) => ({ ...tracker, lookBack: true }));
  const { lists } = await good(t.backend.auth.exportMyData());
  expect(lists.filter((list) => 'onYourCalendar' in list).map(({ title, onYourCalendar }) => [title, onYourCalendar])).toEqual([['Gift ideas', true]]);
});

it('are in the copy of the data, with the shortlist', async () => {
  const exported = async () => (await good(t.backend.auth.exportMyData())).lists.find(({ title }) => title === 'London pubs')!.items;
  const mayflower = (await exported()).find(({ title }) => title === 'The Mayflower')!;
  expect(mayflower.visits).toEqual([{ at: AT, comment: 'SECRET VISIT', picture: { file: expect.stringMatching(/beef00d5\.jpg$/), addedAt: picture.addedAt } }]);
  expect((await exported()).filter(({ onShortlist }) => onShortlist).length).toBeGreaterThan(0);
  // The day it was put there is in the copy too, for what is done as well.
  expect((await exported()).filter(({ shortlistedAt }) => shortlistedAt).map(({ title, shortlistedAt }) => [title, shortlistedAt]).sort())
    .toEqual([['The Dove', PUT_ON], ['The Mayflower', PUT_ON]]);
  // One kept from before a tick was undone is still held, so it is still in the copy.
  put('pubs', (tracker) => untick(tracker, PUB));
  const kept = (await exported()).filter(({ visits }) => visits);
  expect(kept.find(({ title }) => title === 'The Mayflower')!.visits).toEqual(mayflower.visits);
  // The others came with the list, and the copy says so.
  const others = kept.filter(({ title }) => title !== 'The Mayflower');
  expect(others.map(({ title }) => title).sort()).toEqual(['The Blackfriar', 'The Harp']);
  expect(others.every(({ fromExample }) => fromExample)).toBe(true);
  const films = (await good(t.backend.auth.exportMyData())).lists.find(({ title }) => title === 'Films with Rachel')!;
  expect(films.items.some(({ onShortlist }) => onShortlist)).toBe(false);
});

it('go nowhere when the list is published or shared with a group, exactly like notes', async () => {
  const list = await good(t.backend.community.publish('pubs', { title: 'Pubs', description: 'x', interests: ['pubs'] }));
  expect(JSON.stringify(await good(t.backend.community.get(list.id)))).not.toMatch(/SECRET|beef00d5|visits|shortlist|12:34:56/);
  const group = await good(t.backend.groups.create('Us'));
  const { listId } = await good(t.backend.groupLists.add(group.id, 'pubs'));
  expect(JSON.stringify(await good(t.backend.sharing.groupProgress(group.id, listId)))).not.toMatch(/SECRET|beef00d5|visits|shortlist|12:34:56/);
  expect(t.written()).not.toMatch(/SECRET|beef00d5|"visits"|"shortlist|12:34:56/);
});

it('has tags, positions and facts of a place in the copy, as stored', async () => {
  await AsyncStorage.clear();
  await useStore.getState().eraseAll();
  const place = { title: 'Padella', tags: ['pasta'], lat: 51.5, lng: -0.09, facts: { placedBy: 'google', placeId: 'ChIJ1', locatedOn: '2026-12-30', price: '££' } };
  const [id] = useStore.getState().addMany('restaurants', [{ item: place, done: false }]);
  await flushSaves();
  const stored = JSON.stringify(await storeLists.stored());
  expect(stored).toContain(id);
  for (const part of [`"tags":["pasta"]`, `"lat":51.5`, `"lng":-0.09`, `"placedBy":"google"`, `"placeId":"ChIJ1"`, `"locatedOn":"2026-12-30"`, `"price":"££"`]) {
    expect(stored).toContain(part);
  }
});

it('has the demo people swim only where people do', async () => {
  const waters = sampleCollections.find(({ id }) => id === 'swims')!.items;
  const likely = BEEN_TO.swims!;
  for (const id of likely) expect(waters.map((one) => one.id)).toContain(id);
  for (const { lists } of PEOPLE) {
    if (!lists.swims) continue;
    const count = Math.round(lists.swims.done * waters.length);
    expect(count).toBeGreaterThanOrEqual(4);
    expect(count).toBeLessThanOrEqual(24);
  }
  const { entries } = await good(t.backend.sharing.friendProgress(PRIYA, 'swims'));
  expect(Object.keys(entries)).toHaveLength(19);
  expect(Object.keys(entries).every((id) => likely.has(id))).toBe(true);
});

it('has them climb only the fells most people climb, and a handful of those', async () => {
  const fells = sampleCollections.find(({ id }) => id === 'fells')!.items;
  const likely = BEEN_TO.fells!;
  for (const id of likely) expect(fells.map((one) => one.id)).toContain(id);
  const { entries } = await good(t.backend.sharing.friendProgress(PRIYA, 'fells'));
  expect(Object.keys(entries)).toHaveLength(9);
  expect(Object.keys(entries).every((id) => likely.has(id))).toBe(true);
  // Nor has anybody who keeps the list only because they like the outdoors done half of it.
  const { lists } = await good(t.backend.profiles.byId(PRIYA));
  for (const { listId, doneCount } of lists) if (listId === 'fells' || listId === 'wainwrights') expect(doneCount).toBeLessThanOrEqual(likely.size);
});
