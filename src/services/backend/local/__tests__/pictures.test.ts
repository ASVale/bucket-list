/** Pictures stay on the device: what is said about them in a copy of the data, and that nothing else says anything. */
import { setPictures, type ItemPicture } from '@/core';

import { good, join, setUp, type Setup } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const ID = 'c0ffee00'.repeat(4);
const picture: ItemPicture = { id: ID, width: 1280, height: 960, crop: { x: 0, y: 0, side: 1 }, addedAt: '2026-12-29T12:00:00.000Z' };
let t: Setup;
beforeEach(async () => {
  t = setUp();
  await join(t);
  for (const id of ['pubs', 'swims']) {
    const own = t.lists.get(id)!;
    const item = own.collection.items[0]!.id;
    const tracker = setPictures(own.tracker, item, [picture]);
    t.lists.own.set(id, { ...own, tracker, mine: setPictures(own.mine, item, [picture]) });
  }
});

it('names the file beside each thing in the copy of the data', async () => {
  const data = await good(t.backend.auth.exportMyData());
  const items = data.lists.flatMap((list) => list.items.filter((item) => item.picture));
  expect(items).toHaveLength(2);
  expect(items[0]!.picture).toEqual({ file: expect.stringMatching(/^pictures\/[a-z0-9-]+-c0ffee00\.jpg$/), addedAt: picture.addedAt });
  // Nor is the drawing on an example anybody's to take away.
  expect(JSON.stringify(data)).not.toMatch(/6578616d/);
});

it('says nothing about them when a list is published, or shared with a group', async () => {
  const list = await good(t.backend.community.publish('swims', { title: 'Swims', description: 'x', interests: ['swimming'] }));
  expect(JSON.stringify(await good(t.backend.community.get(list.id)))).not.toMatch(/c0ffee|6578616d|picture/);
  const group = await good(t.backend.groups.create('Us'));
  const { listId } = await good(t.backend.groupLists.add(group.id, 'pubs'));
  expect(JSON.stringify(await good(t.backend.sharing.groupProgress(group.id, listId)))).not.toMatch(/c0ffee|6578616d|picture/);
  // Nor is there any trace of one in what the backend writes down for itself.
  expect(t.written()).not.toMatch(/c0ffee|6578616d|"pictures"/);
});
