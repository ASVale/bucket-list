import type { Collection } from '@/core';
import { useStore } from '@/state/store';

import { createDevice } from '../device';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const [ROSA, SAM] = ['rosa', 'sam'];
const own = (id: string): Collection => ({
  id, title: id, kind: 'set', formId: 'plain', ranked: false, wording: { done: 'seen', todo: 'to see', noun: 'film' }, items: [{ id: 'one', title: 'One' }],
});

function setUp() {
  const data = new Map<string, string>();
  const device = createDevice({
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => void data.set(key, value),
    removeItem: async (key) => void data.delete(key),
    getAllKeys: async () => [...data.keys()],
  });
  return { data, device };
}
const here = () => useStore.getState().order.length;

it('lists nobody has claimed are for whoever signs in', async () => {
  const { device } = setUp();
  expect(await device.others(null)).toBeNull();
  await device.claim(ROSA);
  expect(await device.others(ROSA)).toBeNull();
  // Still signed in, or closed without a goodbye: all of them are hers.
  expect(await device.others(SAM)).toMatchObject({ lists: here(), saved: false });
});

it('what somebody leaves is theirs, and what is made afterwards is not', async () => {
  const { device } = setUp();
  await device.claim(ROSA);
  await device.leave(ROSA, true);
  const left = here();
  useStore.getState().addList(own('made-by-a-guest'));
  expect(await device.others(SAM)).toEqual({ lists: left, saved: true });
  expect(await device.others(ROSA)).toBeNull();
  await device.takeOffOthers();
  expect(useStore.getState().order).toEqual(['made-by-a-guest']);
  expect(await device.others(SAM)).toBeNull();
});

it('a member who vanished has left what is there, once', async () => {
  const { device } = setUp();
  await device.claim(ROSA);
  const left = here();
  await device.settleAbsence();
  useStore.getState().addList(own('later'));
  await device.settleAbsence();
  expect(await device.others(SAM)).toEqual({ lists: left, saved: false });
});

it('what one tab says was saved, another does not take back', async () => {
  const { device } = setUp();
  await device.claim(ROSA);
  await device.leave(ROSA, true);
  await device.settleAbsence();
  expect(await device.others(SAM)).toMatchObject({ saved: true });
});

it('keeps a profile for its owner alone', async () => {
  const { data, device } = setUp();
  await device.keepProfile({ id: ROSA, username: 'rosa' } as never);
  expect(await device.profile(ROSA)).toMatchObject({ username: 'rosa' });
  expect(await device.profile(SAM)).toBeNull();
  data.set('bucket-list/my-profile', '{');
  expect(await device.profile(ROSA)).toBeNull();
});
