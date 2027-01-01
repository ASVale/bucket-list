import AsyncStorage from '@react-native-async-storage/async-storage';

import { beginRating, createTracker, looksBack, tick, type Collection } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import { INDEX_KEY, LEGACY_KEY } from '../saving';
import { relaunch, relaunchWith, savedNow } from '../saving/testing';
import {
  canEditItem,
  getCollection,
  migrate,
  STORAGE_VERSION,
  TEXT_LIMITS,
  useStore,
  type NewList,
} from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const wording = { done: 'done', todo: 'to do', noun: 'job' };
const diy: NewList = {
  title: ' DIY ',
  kind: 'queue',
  formId: 'plain',
  ranked: true,
  wording,
  items: ['Paint', '  ', { title: 'Gate', group: 'Garden' }],
};
const community: Collection = {
  id: 'community-munros',
  title: 'Munros',
  kind: 'set',
  formId: 'plain',
  ranked: false,
  wording: { done: 'climbed', todo: 'to climb', noun: 'hill' },
  items: ['nevis', 'macdui', 'lomond'].map((id) => ({ id, title: id })),
};
const queueOf = (id: string) => s().trackers[id].queue;
const titlesOf = (id: string) => s().trackers[id].customItems.map((item) => item.title);

beforeEach(() => s().eraseAll());

describe('a new install', () => {
  it('has every sample list, in order, whatever the sample file exports', () => {
    const ids = sampleCollections.map((sample) => sample.id);
    expect(s().order).toEqual(ids);
    expect(ids.every((id) => s().trackers[id] && getCollection(id) && s().meta[id])).toBe(true);
  });
});

describe('making lists', () => {
  it('creates a list for my groups at the front with tidied items', () => {
    const id = s().createList(diy)!;
    expect(getCollection(id)).toMatchObject({ title: 'DIY', kind: 'queue', items: [] });
    expect(titlesOf(id)).toEqual(['Paint', 'Gate']);
    expect(queueOf(id)).toHaveLength(2);
    expect(s().order[0]).toBe(id);
    expect(s().meta[id]).toMatchObject({ origin: 'own', visibility: 'groups', archived: false });
  });

  it('refuses a blank title and cuts long ones', () => {
    expect(s().createList({ ...diy, title: '  ' })).toBeNull();
    const id = s().createList({ ...diy, title: 'x'.repeat(200), items: ['y'.repeat(200)] })!;
    expect(getCollection(id)!.title).toHaveLength(TEXT_LIMITS.listTitle);
    expect(titlesOf(id)[0]).toHaveLength(TEXT_LIMITS.itemTitle);
  });

  it('gives typed-in items ids that sort in the order they were typed', () => {
    const items = Array.from({ length: 50 }, (_, i) => `Item ${i}`);
    const ids = queueOf(s().createList({ ...diy, items })!);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(50);
  });

  it('adds a community list once, keeping progress when it is added again', () => {
    s().addList(community, { queueFirst: ['lomond'] });
    s().tick(community.id, 'nevis');
    s().archiveList(community.id);
    expect(s().addList(community)).toBe(community.id);
    expect(s().trackers[community.id].entries.nevis.status).toBe('done');
    expect(s().meta[community.id]).toMatchObject({ origin: 'community', archived: false });
    expect(s().order.filter((id) => id === community.id)).toHaveLength(1);
  });

  it('duplicates items and order but not progress', () => {
    const id = s().createList(diy)!;
    s().reorder(id, [...queueOf(id)].reverse());
    s().tick(id, queueOf(id)[0]);
    s().setNote(id, queueOf(id)[0], 'private');
    s().setVisibility(id, 'public');
    const copy = s().duplicateList(id)!;
    expect(getCollection(copy)!.title).toBe('DIY (copy)');
    expect(titlesOf(copy)).toEqual(['Paint', 'Gate']);
    expect(s().trackers[copy].entries).toEqual({});
    expect(queueOf(copy)).toHaveLength(2);
    expect(s().meta[copy].visibility).toBe('groups');
    expect(s().duplicateList('nope')).toBeNull();
  });
});

describe('changing lists', () => {
  it('renames, restyles, archives and deletes', () => {
    const [first] = s().order;
    s().renameList(first, ' New name ');
    s().renameList(first, ' ');
    s().setForm(first, 'plain');
    expect(getCollection(first)).toMatchObject({ title: 'New name', formId: 'plain' });
    s().archiveList(first);
    expect(s().meta[first].archived).toBe(true);
    s().unarchiveList(first);
    expect(s().meta[first].archived).toBe(false);
    s().deleteList(first);
    expect([getCollection(first), s().trackers[first], s().meta[first]]).toEqual([undefined, undefined, undefined]);
    expect(s().order).not.toContain(first);
  });

  it('shares with a group only when told which', () => {
    const [first] = s().order;
    s().setVisibility(first, 'group');
    expect(s().meta[first].visibility).toBe('groups');
    s().setVisibility(first, 'group', 'g1');
    expect(s().meta[first]).toMatchObject({ visibility: 'group', groupId: 'g1' });
    s().setVisibility(first, 'friends', 'g1');
    expect(s().meta[first].groupId).toBeUndefined();
  });

  it('applies a dragged order that covers only some lists', () => {
    const [a, b, c, ...rest] = s().order;
    s().reorderLists([c, 'unknown', a]);
    expect(s().order).toEqual([c, b, a, ...rest]);
  });

  it('ignores every action on a list that does not exist', () => {
    const before = s();
    before.tick('x', 'y');
    before.renameList('x', 'y');
    before.setForm('x', 'plain');
    before.archiveList('x');
    before.deleteList('x');
    before.setDue('x', 'y', '2027-01-01');
    before.removeItem('x', 'y');
    before.renameItem('x', 'y', 'z');
    expect(before.addItem('x', 'y')).toBeNull();
    expect(s()).toBe(before);
  });
});

describe('setListDetails', () => {
  it('changes only what is given, tidies words and keeps blank ones as they were', () => {
    const id = s().createList(diy)!;
    s().setListDetails(id, { ranked: false });
    s().setListDetails(id, { wording: { done: ' fixed ', todo: ' ', noun: 'x'.repeat(50) } });
    expect(getCollection(id)).toMatchObject({
      kind: 'queue',
      ranked: false,
      wording: { done: 'fixed', todo: 'to do', noun: 'x'.repeat(TEXT_LIMITS.word) },
    });
    const before = s();
    s().setListDetails(id, { kind: 'queue', wording: { done: '', todo: '', noun: '' } });
    s().setListDetails('nope', { ranked: true });
    expect(s()).toBe(before);
  });

  it('survives a relaunch on a sample list', async () => {
    const [first] = s().order;
    const change = { kind: 'record', ranked: !getCollection(first)!.ranked, wording } as const;
    s().setListDetails(first, change);
    await relaunch();
    expect(getCollection(first)).toMatchObject(change);
  });

  it('keeps ticks and rounds when a list stops being a checklist and becomes one again', () => {
    const id = s().createList({ ...diy, kind: 'checklist', items: ['a', 'b', 'c'] })!;
    const [a, b, c] = queueOf(id);
    s().tick(id, a);
    s().startAgain(id);
    s().tick(id, b);
    s().setListDetails(id, { kind: 'queue' });
    expect(s().trackers[id].order).toBeUndefined();
    expect(s().trackers[id].rounds?.completed).toBe(1);
    expect(s().trackers[id].entries[b].status).toBe('done');
    s().startAgain(id);
    expect(queueOf(id)).toEqual([a, c]);
    s().setListDetails(id, { kind: 'checklist' });
    s().startAgain(id);
    expect(queueOf(id)).toEqual([a, b, c]);
    expect(s().trackers[id].rounds?.completed).toBe(2);
  });
});

describe('editing items', () => {
  it('edits and removes what the user typed in, on any list', () => {
    const [sample] = s().order;
    const id = s().addItem(sample, ' Mine ')!;
    s().renameItem(sample, id, ' Ours ');
    s().setItemDetails(sample, id, { subtitle: ' Leeds ', tags: ['a', ' ', 'a'] });
    s().setItemDetails(sample, id, { group: 'North' });
    expect(s().trackers[sample].customItems).toEqual([
      { id, title: 'Ours', subtitle: 'Leeds', tags: ['a'], group: 'North' },
    ]);
    s().removeItem(sample, id);
    expect(s().trackers[sample].customItems).toEqual([]);
  });

  it('lets every item be changed on every sample list that is not a set', () => {
    const kept = sampleCollections.filter(({ kind }) => kind !== 'set');
    expect(kept.length).toBeGreaterThan(5);
    for (const { id, items } of kept) {
      expect(items.filter((item) => !canEditItem(id, item.id))).toEqual([]);
    }
  });

  it('keeps changes to a sample list’s items after a relaunch, and nothing else of them', async () => {
    const [first, second, third] = getCollection('films')!.items;
    s().tick('films', first.id);
    s().setNote('films', second.id, 'soon');
    s().renameItem('films', first.id, 'Renamed');
    s().setItemDetails('films', first.id, { subtitle: 'Someone', tags: ['ours'] });
    s().removeItem('films', second.id);
    await relaunch();
    const { items } = getCollection('films')!;
    expect(items[0]).toMatchObject({ id: first.id, title: 'Renamed', subtitle: 'Someone', tags: ['ours'] });
    expect(items[1]).toBe(third);
    expect(s().trackers.films.entries[first.id].status).toBe('done');
    expect(s().trackers.films.entries[second.id]).toBeUndefined();
    expect(queueOf('films')).not.toContain(second.id);
    const state = await savedNow();
    expect(state.lists).toEqual({});
    expect(state.samples.films).toEqual({ edited: [items[0]], gone: [second.id] });
  });

  it('leaves the items of a ready-made set alone, but not what was added to it', () => {
    s().addList({ ...community, id: 'stations', kind: 'set' });
    for (const id of ['grounds', 'countries', 'stations']) {
      const [item] = getCollection(id)!.items;
      expect(canEditItem(id, item.id)).toBe(false);
      s().renameItem(id, item.id, 'No');
      s().setItemDetails(id, item.id, { subtitle: 'No' });
      s().removeItem(id, item.id);
      expect(getCollection(id)!.items[0]).toBe(item);
      const mine = s().addItem(id, 'Mine')!;
      expect(canEditItem(id, mine)).toBe(true);
    }
  });

  it('goes by what a list was when it came, not by what it is called later', () => {
    s().setListDetails('grounds', { kind: 'record' });
    s().setListDetails('films', { kind: 'set' });
    expect(canEditItem('grounds', getCollection('grounds')!.items[0].id)).toBe(false);
    expect(canEditItem('films', getCollection('films')!.items[0].id)).toBe(true);
  });

  it('judges a community list saved before sets were marked by what it is', async () => {
    const meta = { origin: 'community', visibility: 'private', archived: false };
    const lists = { a: { ...community, id: 'a', kind: 'set' }, b: { ...community, id: 'b', kind: 'queue' } };
    await relaunchWith({ lists, meta: { a: meta, b: meta }, trackers: {}, order: ['a', 'b'] });
    expect([canEditItem('a', 'nevis'), canEditItem('b', 'nevis')]).toEqual([false, true]);
  });

  it('edits a saved community list that is not a set, clearing the progress of a removed item', () => {
    s().addList({ ...community, kind: 'queue' });
    s().tick(community.id, 'nevis');
    s().renameItem(community.id, 'nevis', 'Ben Nevis');
    expect(getCollection(community.id)!.items[0].title).toBe('Ben Nevis');
    s().removeItem(community.id, 'nevis');
    expect(getCollection(community.id)!.items.map((item) => item.id)).toEqual(['macdui', 'lomond']);
    expect(s().trackers[community.id].entries).toEqual({});
    expect(s().trackers[community.id].customItems).toEqual([]);
    expect(community.items).toHaveLength(3);
  });
});

describe('making a ready-made set your own', () => {
  const [a, b] = getCollection('grounds')!.items.map(({ id }) => id);

  it('keeps every tick, date, rating, note and place in the queue, where the list stands', async () => {
    s().tick('grounds', a, new Date('2026-05-01T12:00:00Z'));
    s().rate('grounds', beginRating(s().trackers.grounds.ratings, a, 'loved'));
    s().setNote('grounds', a, 'Rain');
    s().setDue('grounds', b, '2099-01-01');
    s().setVisibility('grounds', 'group', 'g1');
    const before = { tracker: s().trackers.grounds, list: s().lists.grounds, order: s().order };
    s().makeOwn('grounds');
    expect(s().trackers.grounds).toBe(before.tracker);
    expect(s().lists.grounds).toBe(before.list);
    expect(s().order).toBe(before.order);
    expect(s().meta.grounds).toMatchObject({ origin: 'own', fixed: false, visibility: 'group', groupId: 'g1' });
    await relaunch();
    expect(s().trackers.grounds).toEqual(before.tracker);
    expect(s().lists.grounds).toEqual(before.list);
    expect(s().meta.grounds.origin).toBe('own');
  });

  it('frees its items, and the changes last', async () => {
    s().makeOwn('grounds');
    s().renameItem('grounds', a, 'Ours');
    s().removeItem('grounds', b);
    await relaunch();
    expect(getCollection('grounds')!.items[0]).toMatchObject({ id: a, title: 'Ours' });
    expect(getCollection('grounds')!.items.some(({ id }) => id === b)).toBe(false);
  });

  it('is not undone by putting the samples back, or by taking the set again', () => {
    s().makeOwn('grounds');
    s().tick('grounds', b);
    s().renameItem('grounds', a, 'Ours');
    s().resetSample();
    s().addList(sampleCollections.find(({ id }) => id === 'grounds')!);
    expect(getCollection('grounds')!.items[0].title).toBe('Ours');
    expect(s().trackers.grounds.entries[b].status).toBe('done');
    expect(s().meta.grounds.origin).toBe('own');
  });

  it('works for a community set, and does nothing to any other list', () => {
    s().addList({ ...community, kind: 'set' });
    s().tick(community.id, 'nevis');
    s().makeOwn(community.id);
    expect(canEditItem(community.id, 'nevis')).toBe(true);
    expect(s().trackers[community.id].entries.nevis.status).toBe('done');
    const before = s();
    s().makeOwn('films');
    s().makeOwn('nope');
    expect(s()).toBe(before);
  });
});

describe('checklists', () => {
  it('start again in the order the user dragged them into', () => {
    const id = s().createList({ ...diy, kind: 'checklist', items: ['a', 'b', 'c', 'd'] })!;
    const [a, b, c, d] = queueOf(id);
    s().reorder(id, [d, a, c, b]);
    for (const item of [a, d, c, b]) s().tick(id, item);
    s().untick(id, a);
    s().tick(id, a);
    s().startAgain(id);
    expect(queueOf(id)).toEqual([d, a, c, b]);
    expect(s().trackers[id].rounds?.completed).toBe(1);
  });

  it('put an undone tick back in its place; other lists put it on top', () => {
    const id = s().createList({ ...diy, kind: 'checklist', items: ['a', 'b'] })!;
    const queue = queueOf(id);
    s().tick(id, queue[1]);
    s().untick(id, queue[1]);
    expect(queueOf(id)).toEqual(queue);
    const other = s().createList({ ...diy, items: ['a', 'b'] })!;
    const [x, y] = queueOf(other);
    s().tick(other, y);
    s().untick(other, y);
    expect(queueOf(other)).toEqual([y, x]);
  });
});

describe('dates', () => {
  it('sets and clears due dates and targets', () => {
    const id = s().createList(diy)!;
    const [item] = queueOf(id);
    s().setDue(id, item, { on: '2099-01-01', at: '10:00' });
    s().setTarget(id, '2099-01-01');
    expect(s().trackers[id].entries[item].due).toEqual({ on: '2099-01-01', at: '10:00' });
    expect(s().trackers[id].target?.finishBy).toBe('2099-01-01');
    s().clearDue(id, item);
    s().clearTarget(id);
    expect(s().trackers[id].entries[item].due).toBeUndefined();
    expect(s().trackers[id].target).toBeUndefined();
  });
});

describe('starting over', () => {
  it('puts sample lists back without touching the user’s own', () => {
    const [first, second] = s().order;
    const mine = s().createList(diy)!;
    s().deleteList(first);
    s().renameList(second, 'Changed');
    s().resetSample();
    expect(getCollection(first)).toBeDefined();
    expect(getCollection(second)).toBe(sampleCollections[1]);
    expect(getCollection(mine)).toBeDefined();
    expect(new Set(s().order).size).toBe(sampleCollections.length + 1);
  });

  it('erases everything', () => {
    const mine = s().createList(diy)!;
    s().eraseAll();
    expect(getCollection(mine)).toBeUndefined();
    expect(s().order).toEqual(sampleCollections.map((sample) => sample.id));
  });
});

describe('saving and loading', () => {
  it('remembers when a thing was shortlisted, after a relaunch and after it is done', async () => {
    const id = s().addList(community);
    const started = Date.now();
    s().shortlist(id, 'macdui');
    s().makeNext(id, 'lomond');
    const dates = s().trackers[id].shortlistedAt!;
    expect(Object.keys(dates).sort()).toEqual(['lomond', 'macdui']);
    for (const date of Object.values(dates)) expect(Date.parse(date)).toBeGreaterThanOrEqual(started);
    s().tick(id, 'macdui');
    await relaunch();
    expect(s().trackers[id].shortlistedAt).toEqual(dates);
    expect(s().trackers[id].shortlist).toEqual(['lomond']);
    // A copy is chosen when it is made, and what is done on the first is still to do on it.
    const copy = s().duplicateList(id)!;
    expect(Object.keys(s().trackers[copy].shortlistedAt!)).toEqual(['lomond']);
    s().unshortlist(id, 'lomond');
    expect(s().trackers[id].shortlistedAt).toEqual({ macdui: dates.macdui });
    // The lists that came with the app have a shortlist nobody put there.
    expect(s().trackers.pubs.shortlist!.length).toBeGreaterThan(0);
    expect(s().trackers.pubs).not.toHaveProperty('shortlistedAt');
  });

  it('keeps whether a list is one to look back on, and only once somebody has said', async () => {
    const [film, gift] = ['films', 'gifts'];
    expect(s().trackers[film]).not.toHaveProperty('lookBack');
    s().setLookBack(film, false);
    s().setLookBack(gift, true);
    // It changes nothing else, and is not on the list itself, which others may share.
    expect(getCollection(gift)).toBe(sampleCollections.find(({ id }) => id === gift));
    await relaunch();
    expect([film, gift].map((id) => looksBack(getCollection(id)!, s().trackers[id]))).toEqual([false, true]);
    const mine = s().addList(community);
    s().setLookBack(mine, false);
    const copy = s().duplicateList(mine)!;
    expect(s().trackers[copy].lookBack).toBe(false);
    s().setLookBack(film, true);
    expect(looksBack(getCollection(film)!, s().trackers[film])).toBe(true);
    await s().eraseAll();
    expect(s().trackers[gift]).not.toHaveProperty('lookBack');
  });

  it('brings everything back after a relaunch', async () => {
    const [first, second, third] = s().order;
    const mine = s().createList(diy)!;
    s().addList(community);
    s().tick(community.id, 'nevis', new Date(0));
    s().deleteList(first);
    s().renameList(second, 'Changed');
    s().archiveList(third);
    s().setVisibility(mine, 'group', 'g1');
    s().reorderLists([mine, community.id]);
    // As JSON, because saving drops keys that are present but undefined.
    const everything = () => {
      const { lists, trackers, meta, order } = s();
      return JSON.parse(JSON.stringify({ lists, trackers, meta, order }));
    };
    const before = everything();
    await relaunch();
    expect(everything()).toEqual(before);
    expect(getCollection(first)).toBeUndefined();
    expect(s().hydrated).toBe(true);
  });

  it('saves sample lists as changes only', async () => {
    s().renameList(s().order[0], 'Changed');
    const state = await savedNow();
    expect(JSON.parse((await AsyncStorage.getItem(INDEX_KEY))!).v).toBe(STORAGE_VERSION);
    expect(state.lists).toEqual({});
    expect(state.samples).toEqual({ [sampleCollections[0].id]: { title: 'Changed' } });
  });

  describe('from version 1', () => {
    const [films, other] = sampleCollections;
    // What version 1 wrote: trackers and nothing else.
    const filmsTracker = tick(
      { ...createTracker(films), customItems: [{ id: 'custom-1', title: 'Mine' }], queue: [...createTracker(films).queue, 'custom-1'] },
      films.items[0].id,
      new Date('2026-01-01T12:00:00Z'),
    );
    const version1 = { trackers: { [films.id]: filmsTracker } };

    it('keeps every tick and gives new sample lists a tracker', async () => {
      await relaunchWith(version1, 1);
      expect(s().trackers[films.id]).toEqual(filmsTracker);
      expect(s().trackers[other.id].queue.length).toBeGreaterThan(0);
      expect(s().order).toEqual(sampleCollections.map((sample) => sample.id));
      expect(s().meta[films.id]).toMatchObject({ origin: 'sample', visibility: 'groups' });
      await relaunch();
      expect(await AsyncStorage.getItem(LEGACY_KEY)).toBeNull();
      expect(s().trackers[films.id]).toEqual(filmsTracker);
    });

    it('copes with nothing saved at all', () => {
      expect(migrate(undefined, 1)).toEqual({ trackers: undefined });
      expect(migrate(null, 0)).toEqual({ trackers: undefined });
    });
  });

  it('marks what came with the example lists, on a save from before they were marked', async () => {
    const films = sampleCollections[0];
    const old = tick(createTracker(films, sampleSeeds[films.id]), createTracker(films, sampleSeeds[films.id]).queue[0], new Date(0));
    await relaunchWith({ trackers: { [films.id]: old } }, 2);
    const done = Object.values(s().trackers[films.id].entries).filter(({ status }) => status === 'done');
    expect(done.filter(({ from }) => !from)).toEqual([expect.objectContaining({ doneAt: new Date(0).toISOString() })]);
    expect(done.filter(({ from }) => from === 'example')).toHaveLength(sampleSeeds[films.id].done!.length);
  });

  describe('from version 5, when nobody saw a note or a rating', () => {
    const items = [{ id: 'dove', title: 'The Dove' }, { id: 'swan', title: 'The Swan' }];
    const wording = { done: 'visited', todo: 'to visit', noun: 'pub' };
    const list = (id: string): Collection => ({ id, title: id, formId: 'plain', kind: 'queue', ranked: true, wording, items });
    const written = (id: string, note: string) => {
      const done = tick(createTracker(list(id)), 'dove', new Date(0));
      return { ...done, entries: { dove: { ...done.entries.dove, note, sentiment: 'loved' as const } }, ratings: { ...done.ratings, loved: ['dove'] } };
    };
    const own = { origin: 'own', visibility: 'private', archived: false };
    const group = { origin: 'own', visibility: 'group', groupId: 'g', archived: false };
    const saved = {
      lists: Object.fromEntries(['mine', 'ours', 'apart', 'theirs', 'open'].map((id) => [id, list(id)])),
      meta: {
        mine: own, ours: { ...group, originId: 'mine', personalId: 'mine' },
        apart: own, theirs: { ...group, originId: 'apart', personalId: null },
        open: { ...own, visibility: 'friends' },
      },
      trackers: {
        mine: written('mine', 'Same'), ours: written('ours', 'Same'), apart: written('apart', 'Mine'), theirs: written('theirs', 'Ours'), open: written('open', 'Open'),
      },
      order: ['mine', 'ours', 'apart', 'theirs', 'open'],
    };
    const entry = (id: string) => s().trackers[id].entries.dove;

    it('gives each list the setting that is nearest to what its owner had chosen', async () => {
      await relaunchWith(saved, 5);
      const sees = Object.fromEntries(saved.order.map((id) => [id, s().meta[id].visibility]));
      expect(sees).toEqual({ mine: 'groups', ours: 'group', apart: 'private', theirs: 'group', open: 'friends' });
      expect(s().meta.theirs.personalId).toBeNull();
    });

    it('holds back everything that was written, until it has been asked about', async () => {
      await relaunchWith(saved, 5);
      for (const id of saved.order) expect(entry(id).held).toEqual({ note: 'unasked', sentiment: 'unasked' });
      expect(entry('ours').copied).toEqual(expect.arrayContaining(['note', 'sentiment']));
      expect(entry('mine').copied).toBeUndefined();
      s().answerOlderWords(false);
      await relaunch();
      expect(entry('mine').held).toEqual({ note: 'kept', sentiment: 'kept' });
      // Once is enough, whatever is asked again.
      s().answerOlderWords(true);
      expect(entry('mine').held).toEqual({ note: 'kept', sentiment: 'kept' });
      s().tellGroups('mine', 'dove', 'note');
      expect(entry('mine').held).toEqual({ sentiment: 'kept' });
    });

    it('takes back only what came from a list that is made private', async () => {
      await relaunchWith(saved, 5);
      s().answerOlderWords(true);
      expect(entry('mine').held).toBeUndefined();
      s().setNote('ours', 'swan', 'Written for them');
      s().setVisibility('mine', 'private');
      expect(entry('ours').note).toBeUndefined();
      expect(s().trackers.ours.ratings.loved).toEqual([]);
      expect(s().trackers.ours.entries.swan.note).toBe('Written for them');
      expect(entry('mine')).toMatchObject({ note: 'Same', sentiment: 'loved' });
      // Nothing goes out, and a tick of the group's still comes in.
      s().setNote('mine', 'dove', 'Only for me');
      s().tick('ours', 'swan');
      expect(entry('ours').note).toBeUndefined();
      expect(s().trackers.mine.entries.swan).toMatchObject({ status: 'done', viaGroup: 'ours' });
    });
  });

  it('opens without the albums list that used to come with the app, and keeps one somebody made', async () => {
    const [films] = sampleCollections;
    const items = [{ id: 'blue', title: 'Blue' }, { id: 'hounds-of-love', title: 'Hounds of Love' }];
    const wording = { done: 'heard', todo: 'to hear', noun: 'album' };
    const mine: Collection = { id: 'my-records', title: 'Records', formId: 'plain', kind: 'queue', ranked: true, wording, items };
    const used = tick(createTracker({ ...mine, id: 'albums' }), 'blue', new Date(0));
    const kept = tick(createTracker(mine), 'blue', new Date(0));
    await relaunchWith({
      samples: { albums: { title: 'Albums' } },
      lists: { 'my-records': mine },
      meta: {
        albums: { origin: 'sample', visibility: 'private', archived: false },
        'my-records': { origin: 'own', visibility: 'private', archived: false },
      },
      trackers: { albums: used, 'my-records': kept },
      order: ['albums', 'my-records', films.id],
    }, 4);
    expect(s().lists).not.toHaveProperty('albums');
    expect(s().meta).not.toHaveProperty('albums');
    expect(s().order.slice(0, 2)).toEqual(['my-records', films.id]);
    expect(s().order).toHaveLength(sampleCollections.length + 1);
    expect(s().trackers['my-records'].entries).toHaveProperty('blue');
  });

  it('brings a sample list back with its examples as examples', () => {
    const { id } = sampleCollections[0];
    const example = sampleSeeds[id].done![0].itemId;
    s().untick(id, example);
    s().tick(id, example);
    expect(s().trackers[id].entries[example].from).toBeUndefined();
    s().resetSample();
    expect(s().trackers[id].entries[example].from).toBe('example');
    s().deleteList(id);
    s().addList(sampleCollections[0], sampleSeeds[id]);
    expect(s().trackers[id].entries[example].from).toBe('example');
  });

  it('does not crash on lists that no longer exist, and keeps their progress aside', async () => {
    const ghost = createTracker({ ...community, id: 'ghost' });
    await relaunchWith({
      trackers: { ghost },
      lists: {},
      samples: { ghost: { title: 'x' } },
      removed: ['ghost'],
      meta: { ghost: { origin: 'sample', visibility: 'private', archived: false } },
      order: ['ghost', sampleCollections[1].id],
    });
    expect(getCollection('ghost')).toBeUndefined();
    expect(s().order).not.toContain('ghost');
    expect(s().order[0]).toBe(sampleCollections[1].id);
    expect(s().order).toHaveLength(sampleCollections.length);
    expect(s().trackers.ghost).toEqual(ghost);
  });

  it('replaces damaged pieces and keeps the rest', async () => {
    const [films] = sampleCollections;
    await relaunchWith({
      trackers: { [films.id]: { entries: null }, [community.id]: createTracker(community) },
      lists: { bad: { id: 'bad' }, [community.id]: community },
      meta: 'nonsense',
      order: null,
    });
    expect(s().trackers[films.id].queue.length).toBeGreaterThan(0);
    expect(getCollection('bad')).toBeUndefined();
    expect(getCollection(community.id)).toEqual(community);
    expect(s().order).toHaveLength(sampleCollections.length + 1);
  });
});
