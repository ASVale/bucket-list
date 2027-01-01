/** The real store and a group's lists: two lists of the same things, and each thing done counted once. */
import { allItems, type Collection } from '@/core';
import { happeningsOf } from '@/core/calendar';
import { wrapped, yearPeriod } from '@/core/wrapped';

import { connectRewards, myTrackers, refreshRewards } from '../rewards';
import { flushSaves } from '../saving';
import { relaunch } from '../saving/testing';
import { canEditItem, useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const wording = { done: 'climbed', todo: 'to climb', noun: 'hill' };
const hills: Collection = {
  id: 'hills', title: 'Hills', kind: 'set', formId: 'plain', ranked: false, wording,
  items: ['nevis', 'macdui', 'lomond'].map((id) => ({ id, title: id })),
};
const ours: Collection = { ...hills, id: 'shared-1' };
const at = new Date('2026-06-02T12:00:00Z');
const now = new Date('2026-12-31T12:00:00Z');
const entry = (list: string, item: string) => s().trackers[list]!.entries[item];
const isDone = (list: string, item: string) => entry(list, item)?.status === 'done';

/** What is counted: in the calendar, in the year's Wrapped, and for rewards. */
const counted = () => {
  const { lists, order } = s();
  const trackers = myTrackers(s().trackers);
  const mine = order.filter((id) => ['hills', 'shared-1', 'shared-2'].includes(id) || s().meta[id]!.originId === 'hills').map((id) => lists[id]!);
  const calendar = happeningsOf({ collections: Object.fromEntries(mine.map((list) => [list.id, list])), trackers }, '2026-12-31', 'UTC').map(({ item }) => item.id).sort();
  const { total } = wrapped({ period: yearPeriod(2026, now, 'UTC'), collections: mine, trackers, now, timeZone: 'UTC' });
  return { calendar, total };
};

beforeEach(async () => {
  await s().eraseAll();
  s().addList(hills);
  s().addGroupList(ours, { groupId: 'g1', originId: 'hills', personalId: 'hills' });
});

it('ticks my own list too, says so, and counts it once', () => {
  expect(s().tick('shared-1', 'nevis', at)).toEqual({ listId: 'hills', title: 'Hills', itemId: 'nevis' });
  expect(entry('hills', 'nevis')).toMatchObject({ status: 'done', doneAt: at.toISOString(), viaGroup: 'shared-1' });
  expect(counted()).toEqual({ calendar: ['nevis'], total: 1 });
  const stop = connectRewards(useStore);
  const { points } = refreshRewards();
  expect(points).toBeGreaterThan(0);
  s().linkList('shared-1', null);
  expect(refreshRewards().points).toBe(points);
  stop();
});

it('taken off my own it stays off, the group’s stays on, and it counts for nothing', async () => {
  const also = s().tick('shared-1', 'nevis', at, { byAnother: true })!;
  s().untick(also.listId, also.itemId);
  expect([isDone('hills', 'nevis'), isDone('shared-1', 'nevis')]).toEqual([false, true]);
  expect(counted()).toEqual({ calendar: [], total: 0 });
  // The next look at the group's list, and the next launch, change nothing.
  expect(s().tick('shared-1', 'nevis', at, { byAnother: true })).toBeNull();
  await flushSaves();
  await relaunch();
  expect([isDone('hills', 'nevis'), isDone('shared-1', 'nevis')]).toEqual([false, true]);
  expect(counted().total).toBe(0);
});

it('a tick on my own never ticks the group’s', () => {
  s().tick('hills', 'macdui', at);
  expect(isDone('shared-1', 'macdui')).toBe(false);
  expect(counted()).toEqual({ calendar: ['macdui'], total: 1 });
});

it('two groups with the same list count it once, with a list of my own or none', () => {
  s().addGroupList({ ...hills, id: 'shared-2' }, { groupId: 'g2', originId: 'hills', personalId: 'hills' });
  s().tick('shared-1', 'nevis', at);
  s().tick('shared-2', 'nevis', at);
  expect(counted().total).toBe(1);
  s().deleteList('hills');
  expect(counted()).toEqual({ calendar: ['nevis'], total: 1 });
  s().letGoOf('shared-1', true);
  expect(counted().total).toBe(1);
});

it('a note and a rating are on both, and one of my own is kept when I leave', () => {
  s().tick('shared-1', 'nevis', at);
  s().setNote('shared-1', 'nevis', 'Mist all day');
  expect(entry('hills', 'nevis')!.note).toBe('Mist all day');
  s().setNote('hills', 'nevis', 'Mist till noon');
  expect(entry('shared-1', 'nevis')!.note).toBe('Mist till noon');
  expect(s().letGoOf('shared-1', true)).toBe('hills');
  expect(s().lists['shared-1']).toBeUndefined();
  expect(s().order).not.toContain('shared-1');
  expect(entry('hills', 'nevis')).toMatchObject({ status: 'done', note: 'Mist till noon' });
  expect(counted().total).toBe(1);
});

it('anybody in the group can change what is on its list, and mine is not changed by it', () => {
  expect(canEditItem('shared-1', 'nevis')).toBe(true);
  s().addItem('shared-1', 'Snowdon');
  expect(allItems(s().lists['shared-1']!, s().trackers['shared-1']!)).toHaveLength(4);
  expect(allItems(s().lists.hills!, s().trackers.hills!)).toHaveLength(3);
});

it('keeps a copy of my own of what the group has, linked, and leaves without one with the list itself', () => {
  s().addGroupList({ ...hills, id: 'walks', title: 'Walks' }, { groupId: 'g1', originId: 'walks' });
  s().tick('walks', 'lomond', at);
  const kept = s().keepOwnCopy('walks')!;
  expect(s().meta.walks).toMatchObject({ personalId: kept });
  expect(isDone(kept, 'lomond')).toBe(true);
  s().linkList('walks', null);
  s().deleteList(kept);
  expect(s().letGoOf('walks', true)).toBe('walks');
  expect(s().meta.walks).toMatchObject({ visibility: 'private' });
  expect(isDone('walks', 'lomond')).toBe(true);
});

describe('taking a thing off the group’s list', () => {
  const titles = (list: string) => allItems(s().lists[list]!, s().trackers[list]!).map(({ title }) => title);

  it('keeps my note and rating on my own, and takes it from the group’s', () => {
    const id = s().addItem('shared-1', 'Cat Bells')!;
    s().tick('shared-1', id, at);
    s().setNote('shared-1', id, 'Busy by ten');
    expect(titles('hills')).not.toContain('Cat Bells');
    s().removeItem('shared-1', id);
    expect(titles('shared-1')).not.toContain('Cat Bells');
    expect(titles('hills').filter((title) => title === 'Cat Bells')).toHaveLength(1);
    expect(entry('hills', id)).toMatchObject({ status: 'done', doneAt: at.toISOString(), note: 'Busy by ten' });
    expect(counted()).toEqual({ calendar: [id], total: 1 });
  });

  it('leaves what is on my own as it was', () => {
    s().tick('shared-1', 'nevis', at);
    s().setNote('shared-1', 'nevis', 'Cloud all day');
    const mine = entry('hills', 'nevis');
    expect(mine).toMatchObject({ status: 'done', note: 'Cloud all day' });
    s().removeItem('shared-1', 'nevis');
    expect(titles('shared-1')).not.toContain('nevis');
    expect(entry('hills', 'nevis')).toEqual(mine);
  });

  it('does not bring back what I took off my own, even after the app is opened again', async () => {
    const walks: Collection = { ...hills, id: 'walks', kind: 'queue' };
    s().addList(walks);
    s().addGroupList({ ...walks, id: 'shared-2' }, { groupId: 'g1', originId: 'walks', personalId: 'walks' });
    s().removeItem('walks', 'nevis');
    expect(titles('walks')).toEqual(['macdui', 'lomond']);
    s().setNote('shared-2', 'nevis', 'Cloud all day');
    await flushSaves();
    await relaunch();
    s().removeItem('shared-2', 'nevis');
    expect([titles('walks'), titles('shared-2')]).toEqual([['macdui', 'lomond'], ['macdui', 'lomond']]);
  });

  it('undoing what was just brought in leaves nothing on my own', () => {
    const before = titles('hills');
    const id = s().addItem('shared-1', 'Cat Bells')!;
    s().setNote('shared-1', id, 'From the sheet');
    s().removeMany('shared-1', [id]);
    expect(titles('shared-1')).not.toContain('Cat Bells');
    expect(titles('hills')).toEqual(before);
  });
});
