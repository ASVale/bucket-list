/** The real store, opened on what each earlier version of the app left on a device. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addItem, createTracker, setNote, setPictures, tick, type Collection, type Tracker } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import { STORAGE_VERSION, useStore } from '../../store';
import { flushSaves, INDEX_KEY, LEGACY_KEY, mayAdd, NO_ROOM, useSaving } from '..';
import { relaunch, relaunchWith } from '../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const listsNow = () => {
  const { trackers, lists, meta, order } = s();
  return JSON.parse(JSON.stringify({ trackers, lists, meta, order })) as unknown;
};

const films = sampleCollections.find(({ id }) => id === 'films')!;
const picture = { id: 'a'.repeat(32), width: 800, height: 600, crop: { x: 0.1, y: 0, side: 0.75 }, addedAt: '2026-12-01T10:00:00.000Z' };
const at = new Date('2026-11-02T20:00:00Z');
const own: Collection = { id: 'list-1', title: 'Mine', kind: 'queue', formId: 'plain', ranked: true, wording: { done: 'done', todo: 'to do', noun: 'job' }, items: [] };
const ownTracker: Tracker = { ...createTracker(own), customItems: [{ id: 'c1', title: 'Paint the gate' }], queue: ['c1'] };
const filmsTracker = setNote(tick(createTracker(films, sampleSeeds.films), createTracker(films, sampleSeeds.films).queue[0]!, at), films.items[0]!.id, 'With Sam');
const withPicture = setPictures(filmsTracker, films.items[1]!.id, [picture]);

/** As it was before version 5: nobody had a shortlist. */
const bare = ({ shortlist: _none, ...tracker }: Tracker): Tracker => tracker;
const pubs = sampleCollections.find(({ id }) => id === 'pubs')!;
const pubsTracker = bare(addItem(tick(createTracker(pubs, sampleSeeds.pubs), sampleSeeds.pubs!.queueFirst![0]!, at), { id: 'c2', title: 'The Local' }));
const caves: Collection = { ...own, id: 'caves', title: 'Caves', kind: 'set', items: [{ id: 'k1', title: 'Wookey Hole' }, { id: 'k2', title: 'Gaping Gill' }] };

const version2 = {
  trackers: { films: filmsTracker, 'list-1': ownTracker, pubs: pubsTracker, caves: bare(createTracker(caves)) },
  lists: { 'list-1': own, caves },
  samples: { films: { title: 'Pictures' }, recipes: { edited: [{ id: 'shakshuka', title: 'Shakshuka, hot' }] } },
  removed: ['books'],
  meta: { films: { origin: 'sample', visibility: 'friends', archived: false }, caves: { origin: 'own', visibility: 'private', archived: false, fixed: false }, 'list-1': { origin: 'own', visibility: 'private', archived: true } },
  order: ['list-1', 'films'],
};
const FIXTURES: [version: number, state: object][] = [
  [1, { trackers: { films: filmsTracker } }],
  [2, version2],
  [3, version2],
  [4, { ...version2, trackers: { ...version2.trackers, films: withPicture } }],
  [5, { ...version2, trackers: { ...version2.trackers, films: withPicture, pubs: { ...pubsTracker, shortlist: ['c2'] } } }],
];

beforeEach(async () => {
  await AsyncStorage.clear();
  await s().eraseAll();
  useSaving.setState({ left: null, refused: null, unsaved: null });
});

it.each(FIXTURES)('everything saved by version %i is there after the move, and after the next launch', async (version, state) => {
  await relaunchWith(state, version);
  expect(s().hydrated).toBe(true);
  expect(Object.values(s().trackers.films!.entries).some(({ doneAt }) => doneAt === at.toISOString())).toBe(true);
  expect(s().trackers.films!.entries[films.items[0]!.id]!.note).toBe('With Sam');
  if (version > 1) {
    expect(s().order.slice(0, 2)).toEqual(['list-1', 'films']);
    expect(s().lists.films!.title).toBe('Pictures');
    expect(s().lists.recipes!.items.find(({ id }) => id === 'shakshuka')).toMatchObject({ title: 'Shakshuka, hot' });
    expect(s().lists.books).toBeUndefined();
    expect(s().meta['list-1']!.archived).toBe(true);
    expect(s().trackers['list-1']!.customItems).toEqual([{ id: 'c1', title: 'Paint the gate' }]);
  }
  if (version >= 4) expect(s().trackers.films!.entries[films.items[1]!.id]!.pictures).toEqual([picture]);
  else expect(s().trackers.films).not.toHaveProperty('pictures');

  // Ready-made sets have a shortlist from version 5 on. Nothing else has.
  const { queueFirst } = sampleSeeds.pubs!;
  const shipped = version === 1 ? queueFirst : version === 5 ? ['c2'] : [...queueFirst!.slice(1), 'c2'];
  expect(s().trackers.pubs!.shortlist).toEqual(shipped);
  expect(s().trackers.films).not.toHaveProperty('shortlist');
  if (version > 1) {
    expect(s().trackers.caves).toMatchObject({ shortlist: [], queue: ['k1', 'k2'] });
    expect(s().trackers.pubs!.entries[queueFirst![0]!]!.doneAt).toBe(at.toISOString());
  }

  const moved = listsNow();
  await flushSaves();
  expect(await AsyncStorage.getItem(LEGACY_KEY)).toBeNull();
  expect(JSON.parse((await AsyncStorage.getItem(INDEX_KEY))!)).toMatchObject({ v: STORAGE_VERSION });
  await relaunch();
  expect(listsNow()).toEqual(moved);
});

it.each([2, 3, 4, 5])('a list kept with a group in version %i is the group’s from now on, where it is and with all that was on it', async (version) => {
  const kept = {
    ...version2,
    trackers: { ...version2.trackers, films: withPicture },
    meta: { ...version2.meta, films: { origin: 'sample', visibility: 'group', groupId: 'g1', archived: false } },
  };
  await relaunchWith(kept, version);
  expect(s().meta.films).toMatchObject({ visibility: 'group', groupId: 'g1' });
  expect(s().meta.films).not.toHaveProperty('personalId');
  expect(s().order.slice(0, 2)).toEqual(['list-1', 'films']);
  expect(s().order.filter((id) => s().lists[id]!.title === 'Pictures')).toEqual(['films']);
  for (const { itemId, status, doneAt, note, pictures } of Object.values(withPicture.entries)) {
    const { [itemId]: now } = s().trackers.films!.entries;
    expect(now).toMatchObject({ status, ...(doneAt && { doneAt }), ...(note && { note }), ...(pictures && { pictures }) });
    expect(now).not.toHaveProperty('passedOn');
  }
  expect(Object.values(s().trackers.films!.entries).some(({ note }) => note === 'With Sam')).toBe(true);
  await flushSaves();
  const before = listsNow();
  await relaunch();
  expect(listsNow()).toEqual(before);
});

it('rewrites a kilobyte or two for a tick, however many lists there are', async () => {
  await relaunchWith(FIXTURES[3]![1], 4);
  await flushSaves();
  const written: string[] = [];
  const spy = jest.spyOn(AsyncStorage, 'setItem').mockImplementation(async (key, value) => void written.push(key + value));
  s().tick('list-1', 'c1');
  await flushSaves();
  spy.mockRestore();
  expect(written).toHaveLength(2);
  expect(written.join('').length).toBeLessThan(4000);
});

it('turns away new things, and only those, when there is no room', async () => {
  useSaving.setState({ left: NO_ROOM - 1 });
  const { trackers } = s();
  expect(s().addItem('films', 'Stalker')).toBeNull();
  expect(useSaving.getState().refused).toBe('“Stalker”');
  expect(s().createList({ ...own, items: ['x'] })).toBeNull();
  expect(s().duplicateList('films')).toBeNull();
  expect(s().addMany('films', [{ item: { title: 'x' } } as never])).toEqual([]);
  expect(s().trackers).toBe(trackers);
  s().setNote('films', films.items[0]!.id, 'Still written down');
  expect(s().trackers.films!.entries[films.items[0]!.id]!.note).toBe('Still written down');
  useSaving.setState({ left: NO_ROOM * 10 });
  expect(mayAdd('x')).toBe(true);
});
