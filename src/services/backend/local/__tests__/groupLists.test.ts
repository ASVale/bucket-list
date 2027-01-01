import { addItem, ownProgress, setNote, tick } from '@/core';

import { good, join, MINUTE, refused, setUp, type Setup } from '../../testing';
import type { CommentTarget } from '../../types';
import { JOSS, PRIYA, RACHEL } from '../people';
import { STATE_KEY } from '../ports';
import { OTHER_GROUP, PUB_WALK_GROUP, RACHEL_GROUP, RACHEL_PUBS, WALK_PUBS } from '../world';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let t: Setup;
let me: string;
beforeEach(async () => {
  t = setUp();
  me = await join(t);
  t.clock.now += MINUTE;
});
const entry = (listId: string, itemId: string) => t.lists.get(listId)!.tracker.entries[itemId];
const isDone = (listId: string, itemId: string) => entry(listId, itemId)?.status === 'done';
const progress = (groupId: string, listId: string) => good(t.backend.sharing.groupProgress(groupId, listId));
const setTick = (groupId: string, listId: string, itemId: string, done = true) =>
  good(t.backend.sharing.setGroupTick(groupId, listId, itemId, done));
const newGroup = async (name = 'Us two') => (await good(t.backend.groups.create(name))).id;

/** Somebody else in the group ticks a thing, or takes a tick off, on their own device. */
async function another(groupId: string, listId: string, itemId: string, at: string | null, by = RACHEL) {
  const state = JSON.parse(t.storage.data.get(STATE_KEY)!);
  const group = state.accounts[0].groups.find((one: { id: string }) => one.id === groupId);
  const list = group.lists.find((one: { listId: string }) => one.listId === listId);
  if (at) list.ticks[itemId] = { by, at };
  else delete list.ticks[itemId];
  t.storage.data.set(STATE_KEY, JSON.stringify(state));
  t.backend = t.reopen();
}
const now = () => new Date(t.clock.now).toISOString();

describe('putting one of my lists in a group', () => {
  it('starts the group’s with nothing ticked and leaves mine as it was', async () => {
    const swim = t.lists.get('swims')!.collection.items.find(({ id }) => !isDone('swims', id))!.id;
    t.lists.setDone('swims', swim, '2026-12-01T12:00:00.000Z');
    const before = t.lists.get('swims')!;
    const group = await newGroup();
    const { listId, added, personalId } = await good(t.backend.groupLists.add(group, 'swims'));
    expect({ added, personalId }).toEqual({ added: true, personalId: 'swims' });
    expect(listId).not.toBe('swims');
    expect((await progress(group, listId)).ticks).toEqual({});
    expect(t.lists.get('swims')!.tracker).toEqual(before.tracker);
    expect(t.lists.get(listId)).toMatchObject({ visibility: 'group', groupId: group, originId: 'swims', personalId: 'swims' });
    // It says that I have been, and when, and no more.
    expect((await progress(group, listId)).doneThemselves).toEqual({
      [swim]: [{ person: expect.objectContaining({ id: me }), at: '2026-12-01T12:00:00.000Z' }],
    });
    expect(await good(t.backend.sharing.get('swims'))).toMatchObject({ visibility: 'groups', inGroups: [{ groupId: group, listId }] });
    expect(await good(t.backend.groupLists.add(group, 'swims'))).toEqual({ listId, added: false, personalId: 'swims' });
  });

  it('is what choosing a group in the sharing settings does', async () => {
    const group = await newGroup();
    expect(await good(t.backend.sharing.setVisibility('swims', 'group', group))).toMatchObject({ visibility: 'groups', inGroups: [{ groupId: group }] });
  });

  it('works for two groups at once, and a thing done with both counts once', async () => {
    const [one, two] = [await newGroup('One'), await newGroup('Two')];
    const first = (await good(t.backend.groupLists.add(one, 'swims'))).listId;
    const second = (await good(t.backend.groupLists.add(two, 'swims'))).listId;
    await setTick(one, first, 'windermere');
    expect((await progress(two, second)).ticks).toEqual({});
    await setTick(two, second, 'windermere');
    const counted = t.lists.all().filter((own) => own.mine.entries.windermere?.status === 'done').map((own) => own.collection.id);
    expect(counted).toEqual(['swims']);
  });

  it('refuses another group’s list, a list that is not there, and a name that will not do', async () => {
    const group = await newGroup();
    expect(await refused(t.backend.groupLists.add(group, 'films'))).toEqual({ kind: 'not-allowed', reason: 'group-list' });
    expect(await refused(t.backend.groupLists.add(group, 'nope'))).toEqual({ kind: 'not-found' });
    expect(await refused(t.backend.groupLists.add(PUB_WALK_GROUP, 'swims'))).toEqual({ kind: 'not-found' });
    const strict = setUp({ filterRules: { blockedTerms: ['grommet'], maxLinks: 1 } });
    await join(strict);
    const { id } = await good(strict.backend.groups.create('Us'));
    const wording = { done: 'done', todo: 'to do', noun: 'thing' };
    const list = { title: 'Gr0mmet', kind: 'queue', formId: 'plain', ranked: false, wording } as const;
    expect(await refused(strict.backend.groupLists.create(id, list))).toEqual({ kind: 'invalid', fields: { title: 'blocked-term' } });
  });
});

describe('a tick on the group’s list', () => {
  it('ticks mine, says so, and can be taken off mine for good', async () => {
    const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
    const { ticks, alsoTicked } = await setTick(RACHEL_GROUP, RACHEL_PUBS, itemId);
    expect(ticks[itemId]!.by!.id).toBe(me);
    expect(alsoTicked).toEqual({ listId: 'pubs', title: t.lists.get('pubs')!.collection.title, itemId });
    expect(entry('pubs', itemId)).toMatchObject({ status: 'done', viaGroup: RACHEL_PUBS });
    t.lists.setDone(alsoTicked!.listId, itemId, null);
    for (let look = 0; look < 3; look++) expect((await progress(RACHEL_GROUP, RACHEL_PUBS)).ticks).toHaveProperty(itemId);
    expect(isDone('pubs', itemId)).toBe(false);
  });

  it('by somebody else ticks mine and counts for me, on a list to look back on', async () => {
    const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
    await another(RACHEL_GROUP, RACHEL_PUBS, itemId, now());
    const { ticks } = await progress(RACHEL_GROUP, RACHEL_PUBS);
    expect(ticks[itemId]!.by!.id).toBe(RACHEL);
    expect(t.lists.get('pubs')!.mine.entries[itemId]).toMatchObject({ status: 'done', doneAt: now() });
    expect(t.lists.get(RACHEL_PUBS)!.mine.entries[itemId]).toBeUndefined();
    // And goes again if they say it was a slip.
    await another(RACHEL_GROUP, RACHEL_PUBS, itemId, null);
    await progress(RACHEL_GROUP, RACHEL_PUBS);
    expect(isDone('pubs', itemId)).toBe(false);
  });

  it('by somebody else counts on the group’s list when I have none of my own, but not an errand', async () => {
    const film = t.lists.get('films')!.tracker.queue[0]!;
    const shop = t.lists.get('shopping')!.tracker.queue[0]!;
    await another(RACHEL_GROUP, 'films', film, now());
    await another(RACHEL_GROUP, 'shopping', shop, now());
    await progress(RACHEL_GROUP, 'films');
    expect(t.lists.get('films')!.mine.entries[film]).toMatchObject({ status: 'done' });
    expect(isDone('shopping', shop)).toBe(true);
    expect(t.lists.get('shopping')!.mine.entries[shop]?.status).not.toBe('done');
  });

  it('from before I joined is on the group’s list and not on mine', async () => {
    await good(t.backend.groups.accept(PUB_WALK_GROUP));
    const { ticks } = await progress(PUB_WALK_GROUP, WALK_PUBS);
    expect(Object.keys(ticks).length).toBeGreaterThan(3);
    for (const itemId of Object.keys(ticks)) {
      expect(isDone(WALK_PUBS, itemId)).toBe(true);
      expect(entry('pubs', itemId)?.viaGroup).toBeUndefined();
    }
    expect(Object.values(t.lists.get(WALK_PUBS)!.mine.entries).filter((one) => one.status === 'done')).toEqual([]);
  });

  it('is never made by a tick on mine', async () => {
    const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
    t.lists.setDone('pubs', itemId, now());
    const { ticks, doneThemselves } = await progress(RACHEL_GROUP, RACHEL_PUBS);
    expect(ticks).not.toHaveProperty(itemId);
    expect(doneThemselves[itemId]!.map((one) => one.person.id)).toContain(me);
  });
});

describe('who has done a thing themselves', () => {
  it('is members with a list of their own, by day only, and nobody blocked', async () => {
    const { doneThemselves } = await progress(RACHEL_GROUP, RACHEL_PUBS);
    const all = Object.values(doneThemselves).flat();
    expect(all.length).toBeGreaterThan(5);
    expect(all.every((one) => one.person.id === RACHEL)).toBe(true);
    for (const one of all) expect(Object.keys(one).sort()).toEqual(['at', 'person']);
    // The films are the group's alone.
    expect((await progress(RACHEL_GROUP, 'films')).doneThemselves).toEqual({});
    await good(t.backend.friends.block(RACHEL));
    expect((await progress(RACHEL_GROUP, RACHEL_PUBS)).doneThemselves).toEqual({});
  });

  it('says nothing at all of a list I have made private, which a group still ticks', async () => {
    const own = t.lists.get('pubs')!;
    const itemId = own.tracker.queue[0]!;
    const tracker = setNote(tick(own.tracker, itemId, new Date(t.clock.now)), itemId, 'SECRET');
    t.lists.own.set('pubs', { ...own, tracker, mine: ownProgress(tracker) });
    const mine = (rows: { person: { id: string } }[] | undefined) => (rows ?? []).filter(({ person }) => person.id === me);
    const open = await progress(RACHEL_GROUP, RACHEL_PUBS);
    expect(mine(open.doneThemselves[itemId])).toHaveLength(1);
    expect(mine(open.words[itemId])).toMatchObject([{ note: 'SECRET' }]);
    expect(await good(t.backend.sharing.get('pubs'))).toMatchObject({ readers: [{ id: RACHEL }] });

    await good(t.backend.sharing.setVisibility('pubs', 'private'));
    const shut = await progress(RACHEL_GROUP, RACHEL_PUBS);
    expect(Object.values(shut.doneThemselves).flatMap(mine)).toEqual([]);
    expect(Object.values(shut.words).flatMap(mine)).toEqual([]);
    expect(JSON.stringify(shut)).not.toContain('SECRET');
    expect(t.written()).not.toContain('SECRET');
    // Linked still, one way.
    expect(shut.personalId).toBe('pubs');
    expect(await good(t.backend.sharing.get('pubs'))).toMatchObject({ visibility: 'private', readers: [], inGroups: [{ groupId: RACHEL_GROUP }] });
    const other = own.tracker.queue[1]!;
    expect((await good(t.backend.sharing.setGroupTick(RACHEL_GROUP, RACHEL_PUBS, other, true))).alsoTicked).toMatchObject({ listId: 'pubs' });

    await good(t.backend.sharing.setVisibility('pubs', 'groups'));
    expect(mine((await progress(RACHEL_GROUP, RACHEL_PUBS)).words[itemId])).toMatchObject([{ note: 'SECRET' }]);
  });
});

describe('what everybody thought', () => {
  it('has the ratings and notes of the others, the same each time, and never a picture or a visit', async () => {
    const { words, ticks } = await progress(RACHEL_GROUP, 'films');
    expect(words['past-lives']).toEqual([expect.objectContaining({ person: expect.objectContaining({ id: RACHEL }), sentiment: 'loved', note: expect.any(String) })]);
    const all = Object.values(words).flat();
    expect(all.filter((one) => one.sentiment).length).toBeGreaterThan(5);
    for (const one of all) {
      expect(['person', 'note', 'sentiment', 'score']).toEqual(expect.arrayContaining(Object.keys(one)));
      if (one.score !== undefined) expect(one.score).toBeGreaterThan(1);
    }
    for (const [itemId, those] of Object.entries(words)) if (those.some((one) => one.sentiment)) expect(ticks).toHaveProperty(itemId);
    expect((await progress(RACHEL_GROUP, 'films')).words).toEqual(words);
  });

  it('does not have somebody rate a thing the moment it is ticked, and nothing from anybody blocked', async () => {
    const { words, list } = await progress(RACHEL_GROUP, 'films');
    const fresh = list.items.find(({ id }) => !words[id])!.id;
    expect((await good(t.backend.sharing.setGroupTick(RACHEL_GROUP, 'films', fresh, true))).words[fresh]).toBeUndefined();
    await good(t.backend.friends.block(RACHEL));
    expect((await progress(RACHEL_GROUP, 'films')).words).toEqual({});
  });

  it('is asked for by members only', async () => {
    expect(await refused(t.backend.sharing.groupProgress(OTHER_GROUP, 'films'))).toEqual({ kind: 'not-found' });
  });
});

describe('ready-made, new and kept', () => {
  it('goes straight to a group without one of my own', async () => {
    const group = await newGroup();
    const { listId, personalId } = await good(t.backend.groupLists.addReadyMade(group, 'demo-list-picnic'));
    expect(personalId).toBeNull();
    expect(t.lists.get('demo-list-picnic')).toBeNull();
    expect((await good(t.backend.community.get('demo-list-picnic'))).savedByYou).toBe(false);
    await setTick(group, listId, 'bread');
    // Then one of my own: with what we have done on it, and counted once.
    const kept = await good(t.backend.groupLists.keepCopy(group, listId));
    expect(kept).toEqual({ listId: 'demo-list-picnic', added: true });
    expect(isDone('demo-list-picnic', 'bread')).toBe(true);
    expect(t.lists.all().filter((own) => own.mine.entries.bread?.status === 'done')).toHaveLength(1);
    expect(await good(t.backend.groupLists.keepCopy(group, listId))).toEqual({ listId: 'demo-list-picnic', added: false });
  });

  it('is linked by itself when I save the same ready-made list later', async () => {
    const group = await newGroup();
    const { listId } = await good(t.backend.groupLists.addReadyMade(group, 'demo-list-picnic'));
    await setTick(group, listId, 'bread');
    await good(t.backend.community.saveCopy('demo-list-picnic'));
    expect((await progress(group, listId)).personalId).toBe('demo-list-picnic');
    expect(isDone('demo-list-picnic', 'bread')).toBe(true);
  });

  it('can be a new empty list, which anybody can add to', async () => {
    const group = await newGroup();
    const wording = { done: 'done', todo: 'to do', noun: 'day out' };
    const list = { title: ' Days  out ', kind: 'queue', formId: 'plain', ranked: false, wording } as const;
    const { listId } = await good(t.backend.groupLists.create(group, list));
    const own = t.lists.get(listId)!;
    expect(own.collection).toMatchObject({ title: 'Days out', items: [] });
    t.lists.own.set(listId, { ...own, tracker: addItem(own.tracker, { id: 'zoo', title: 'The zoo' }) });
    expect((await progress(group, listId)).list.items.map((item) => item.title)).toEqual(['The zoo']);
    expect(await refused(t.backend.groupLists.create(group, { ...list, formId: 'constructor' as never }))).toEqual({
      kind: 'invalid', fields: { formId: 'malformed' },
    });
  });

  it('can be linked to another list, or kept apart', async () => {
    const { groupLists } = t.backend;
    expect((await good(groupLists.linkable(RACHEL_GROUP, RACHEL_PUBS)))[0]).toMatchObject({ listId: 'pubs', inCommon: 40 });
    expect(await refused(groupLists.link(RACHEL_GROUP, RACHEL_PUBS, 'swims'))).toEqual({ kind: 'not-allowed', reason: 'nothing-in-common' });
    expect(await refused(groupLists.link(RACHEL_GROUP, RACHEL_PUBS, 'films'))).toEqual({ kind: 'not-allowed', reason: 'group-list' });
    await good(groupLists.link(RACHEL_GROUP, RACHEL_PUBS, null));
    const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
    expect((await setTick(RACHEL_GROUP, RACHEL_PUBS, itemId)).alsoTicked).toBeNull();
    // It is not linked again behind my back.
    expect((await progress(RACHEL_GROUP, RACHEL_PUBS)).personalId).toBeNull();
    expect(isDone('pubs', itemId)).toBe(false);
    await good(groupLists.link(RACHEL_GROUP, RACHEL_PUBS, 'pubs'));
    expect(isDone('pubs', itemId)).toBe(true);
  });
});

describe('taking out and leaving', () => {
  it('takes a list out for everybody, with its comments, and leaves mine', async () => {
    const group = await newGroup();
    const { listId } = await good(t.backend.groupLists.add(group, 'swims'));
    await setTick(group, listId, 'windermere');
    await good(t.backend.comments.add({ on: 'item', groupId: group, listId, itemId: 'windermere' }, 'Cold'));
    expect(await good(t.backend.groupLists.takeOut(group, listId))).toEqual({ keptAs: 'swims' });
    expect((await good(t.backend.groups.mine())).find((one) => one.id === group)!.lists).toEqual([]);
    expect(t.lists.get(listId)).toBeNull();
    expect(isDone('swims', 'windermere')).toBe(true);
    expect(t.written()).not.toContain('Cold');
  });

  it('is for whoever put it there, or runs the group', async () => {
    expect(await refused(t.backend.groupLists.takeOut(RACHEL_GROUP, 'films'))).toEqual({ kind: 'not-allowed', reason: 'not-yours-to-take-out' });
    const { listId } = await good(t.backend.groupLists.add(RACHEL_GROUP, 'swims'));
    await good(t.backend.groupLists.takeOut(RACHEL_GROUP, listId));
    expect(await refused(t.backend.groupLists.takeOut(RACHEL_GROUP, listId))).toEqual({ kind: 'not-found' });
  });

  it('leaves me my own lists, and a private copy of those I had none of', async () => {
    const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
    // Ticked a moment ago, and I have not looked since.
    await another(RACHEL_GROUP, RACHEL_PUBS, itemId, now());
    await good(t.backend.groups.leave(RACHEL_GROUP));
    expect(t.lists.get(RACHEL_PUBS)).toBeNull();
    expect(isDone('pubs', itemId)).toBe(true);
    expect(t.lists.get('films')).toMatchObject({ visibility: 'private', groupId: null });
    expect(isDone('films', 'past-lives')).toBe(true);
  });
});

describe('comments', () => {
  const on = (itemId: string): CommentTarget => ({ on: 'item', groupId: RACHEL_GROUP, listId: RACHEL_PUBS, itemId });

  it('are for done and not-done things, and counted in one go', async () => {
    const { pubs } = Object.fromEntries(t.lists.own);
    const todo = pubs!.tracker.queue[0]!;
    const done = Object.keys((await progress(RACHEL_GROUP, RACHEL_PUBS)).ticks)[0]!;
    await good(t.backend.comments.add(on(todo), 'Next week?'));
    await good(t.backend.comments.add(on(done), 'Lovely'));
    await good(t.backend.comments.add(on(done), 'Really'));
    const counts = await good(t.backend.comments.counts(RACHEL_GROUP, RACHEL_PUBS));
    expect(counts).toMatchObject({ [todo]: 1, [done]: 2 });
    expect(await refused(t.backend.comments.counts(PUB_WALK_GROUP, WALK_PUBS))).toEqual({ kind: 'not-found' });
  });

  it('by the demo people are on the walk’s list too', async () => {
    await good(t.backend.groups.accept(PUB_WALK_GROUP));
    expect(await good(t.backend.comments.counts(PUB_WALK_GROUP, WALK_PUBS))).toEqual({ 'the-mayflower': 2 });
    await good(t.backend.friends.block(PRIYA));
    expect(await good(t.backend.comments.counts(PUB_WALK_GROUP, WALK_PUBS))).toEqual({ 'the-mayflower': 1 });
  });
});

describe('an account from before groups had lists of their own', () => {
  /** What was kept then: whoever's list was shared was the group's, under the list's own id. */
  async function goBack() {
    const state = JSON.parse(t.storage.data.get(STATE_KEY)!);
    const [account] = state.accounts;
    for (const group of account.groups) {
      group.lists = group.lists.filter((one: { listId: string }) => one.listId !== RACHEL_PUBS);
      for (const list of group.lists) {
        if (list.listId === WALK_PUBS) list.listId = 'pubs';
        delete list.originId;
        delete list.since;
      }
    }
    const walk = account.groups.find((one: { id: string }) => one.id === PUB_WALK_GROUP);
    walk.members.push({ userId: me, joinedAt: now() });
    walk.invites = [];
    account.comments.push({
      id: 'old', target: { on: 'item', groupId: PUB_WALK_GROUP, listId: 'pubs', itemId: 'the-dove' },
      about: 'The Dove', authorId: me, body: 'Meet here', at: now(),
    });
    t.storage.data.set(STATE_KEY, JSON.stringify(state));
    t.lists.own.delete(RACHEL_PUBS);
    t.backend = t.reopen();
  }

  it('keeps a list that was mine and the group’s in place, with everything on it', async () => {
    const films = t.lists.get('films')!;
    const tracker = setNote(films.tracker, 'alien', 'With the lights on');
    t.lists.own.set('films', { ...films, tracker });
    const before = await progress(RACHEL_GROUP, 'films');
    await goBack();
    const after = await progress(RACHEL_GROUP, 'films');
    expect(after.ticks).toEqual(before.ticks);
    expect(t.lists.get('films')).toMatchObject({ visibility: 'group', groupId: RACHEL_GROUP });
    expect(entry('films', 'alien')!.note).toBe('With the lights on');
    // No second one.
    expect(t.lists.all().filter((own) => own.originId === 'films')).toHaveLength(1);
    // Ticks made before this day did not mean that everybody did it.
    expect(Object.values(t.lists.get('films')!.mine.entries).filter((one) => one.status === 'done')).toEqual([]);
  });

  it('gives a list that I had apart from the group’s an id of its own, with what was said on it', async () => {
    await goBack();
    const walk = (await good(t.backend.groups.mine())).find((one) => one.id === PUB_WALK_GROUP)!;
    const { listId, personalId } = walk.lists[0]!;
    expect(listId).not.toBe('pubs');
    expect(personalId).toBe('pubs');
    expect(t.lists.get('pubs')).toMatchObject({ visibility: 'groups' });
    const target: CommentTarget = { on: 'item', groupId: PUB_WALK_GROUP, listId, itemId: 'the-dove' };
    expect((await good(t.backend.comments.list(target))).items.map((one) => one.body)).toEqual(['Meet here']);
    expect(await good(t.backend.comments.counts(PUB_WALK_GROUP, listId))).toMatchObject({ 'the-mayflower': 2 });
    expect(Object.values((await progress(PUB_WALK_GROUP, listId)).ticks).map((one) => one.by!.id)).toContain(JOSS);
  });
});

it('is in the copy of everything', async () => {
  const itemId = t.lists.get('pubs')!.tracker.queue[0]!;
  await setTick(RACHEL_GROUP, RACHEL_PUBS, itemId);
  const copy = await good(t.backend.auth.exportMyData());
  const pubs = copy.groups[0]!.lists.find((one) => one.yourOwnList !== null)!;
  expect(pubs.yourOwnList).toBe(t.lists.get('pubs')!.collection.title);
  expect(copy.lists.flatMap((one) => one.items).filter((one) => one.fromYourGroup)).toHaveLength(1);
});

it('does not count what came with an example', () => {
  expect(Object.values(t.lists.get(RACHEL_PUBS)!.mine.entries).filter((one) => one.status === 'done')).toEqual([]);
});
