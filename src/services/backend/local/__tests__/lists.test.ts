import { addItem, overlapLines, ownProgress, setNote, type Item } from '@/core';

import { itemCommentTarget } from '../../targets';
import type { CommentTarget } from '../../types';
import { communityIndex } from '../community';
import { MINA, OLA, PRIYA, RACHEL, TOMASZ } from '../people';
import { RACHEL_GROUP, OTHER_GROUP, PUB_WALK_GROUP } from '../world';
import { good, join, MINUTE, refused, SECOND, setUp, type Setup } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let t: Setup;
let me: string;
beforeEach(async () => {
  t = setUp();
  me = await join(t);
});
const isDone = (listId: string, itemId: string) =>
  t.lists.get(listId)!.tracker.entries[itemId]?.status === 'done';

describe('the films list shared with Rachel', () => {
  const progress = () => t.backend.sharing.groupProgress(RACHEL_GROUP, 'films');
  const setTick = (itemId: string, done: boolean) =>
    t.backend.sharing.setGroupTick(RACHEL_GROUP, 'films', itemId, done);

  it('starts with what is ticked on the example, none of it by me', async () => {
    const { ticks, tally, list } = await good(progress());
    expect(list.items).toHaveLength(30);
    expect(Object.keys(ticks)).toHaveLength(12);
    expect(tally.map((one) => [one.person.username, one.count]).sort()).toEqual([['alex_t', 0], ['rachel_m', 12]]);
    expect(ticks['past-lives']!.by!.id).toBe(RACHEL);
    expect(await good(t.backend.sharing.get('films'))).toEqual({
      listId: 'films', visibility: 'group', groupId: RACHEL_GROUP,
    });
  });

  it('records who ticked, on my own copy too', async () => {
    const { ticks } = await good(setTick('alien', true));
    expect(ticks.alien).toEqual({ by: expect.objectContaining({ id: me }), at: '2026-12-29T12:00:00.000Z' });
    expect(isDone('films', 'alien')).toBe(true);
  });

  it('lets any member undo any tick', async () => {
    const { ticks } = await good(setTick('past-lives', false));
    expect(ticks).not.toHaveProperty('past-lives');
    expect(isDone('films', 'past-lives')).toBe(false);
  });

  it('keeps the first person when an item is ticked twice', async () => {
    const { ticks } = await good(setTick('past-lives', true));
    expect(ticks['past-lives']!.by!.id).toBe(RACHEL);
  });

  it('notices ticks made on the ordinary list screen', async () => {
    await good(progress());
    t.lists.setDone('films', 'jaws', null);
    t.lists.setDone('films', 'casablanca', '2026-12-28T20:00:00.000Z');
    const { ticks } = await good(progress());
    expect(ticks).not.toHaveProperty('jaws');
    expect(ticks.casablanca).toMatchObject({ by: { id: me }, at: '2026-12-28T20:00:00.000Z' });
  });

  it('does not say I ticked an example elsewhere, but does once I have', async () => {
    await good(t.backend.sharing.setVisibility('films', 'private'));
    const mine = await good(t.backend.groups.create('Film club'));
    await good(t.backend.sharing.setVisibility('films', 'group', mine.id));
    const there = () => good(t.backend.sharing.groupProgress(mine.id, 'films'));
    expect((await there()).ticks).toEqual({});
    expect(isDone('films', 'jaws')).toBe(true);
    const { ticks } = await good(t.backend.sharing.setGroupTick(mine.id, 'films', 'jaws', true));
    expect(Object.keys(ticks)).toEqual(['jaws']);
    expect(ticks.jaws!.by!.id).toBe(me);
    expect(t.lists.get('films')!.mine.entries.jaws).toMatchObject({ status: 'done' });
  });

  it('refuses an item that is not on the list', async () => {
    expect(await refused(setTick('nope', true))).toEqual({ kind: 'not-found' });
  });

  it('goes private on its own copy only', async () => {
    await good(t.backend.sharing.setVisibility('films', 'private'));
    t.lists.setDone('films', 'jaws', null);
    expect((await good(progress())).ticks).toHaveProperty('jaws');
    expect(isDone('films', 'jaws')).toBe(false);
  });
});

it('shares every list that says it is shared with Rachel, and nothing else', async () => {
  for (const { collection, visibility } of t.lists.all()) {
    expect(visibility).toBe(collection.sharedWith === 'Rachel' ? 'group' : 'private');
  }
});

describe('groups', () => {
  it('invites me to one, which I cannot see into until I accept', async () => {
    const { groups, sharing } = t.backend;
    const invitation = (await good(groups.mine())).find((group) => group.id === PUB_WALK_GROUP)!;
    expect(invitation).toMatchObject({ myRole: 'invited', invitedBy: { id: PRIYA }, lists: [], memberCount: 2 });
    expect(await refused(groups.members(PUB_WALK_GROUP))).toEqual({ kind: 'not-found' });
    expect(await refused(sharing.groupProgress(PUB_WALK_GROUP, 'pubs'))).toEqual({ kind: 'not-found' });
    const joined = await good(groups.accept(PUB_WALK_GROUP));
    expect(joined).toMatchObject({ myRole: 'member', memberCount: 3 });
    expect(joined.lists[0]).toMatchObject({ listId: 'pubs', itemCount: 40 });
    expect((await good(sharing.groupProgress(PUB_WALK_GROUP, 'pubs'))).tally).toHaveLength(3);
  });

  it('can be turned down', async () => {
    await good(t.backend.groups.leave(PUB_WALK_GROUP));
    expect((await good(t.backend.groups.mine())).map((group) => group.id)).toEqual([RACHEL_GROUP]);
  });

  it('do not exist for people outside them', async () => {
    for (const id of [OTHER_GROUP, 'made-up']) {
      expect(await refused(t.backend.groups.members(id))).toEqual({ kind: 'not-found' });
      expect(await refused(t.backend.groups.accept(id))).toEqual({ kind: 'not-found' });
      expect(await refused(t.backend.groups.leave(id))).toEqual({ kind: 'not-found' });
      expect(await refused(t.backend.sharing.setVisibility('pubs', 'group', id))).toEqual({ kind: 'not-found' });
    }
  });

  it('are run by their owner', async () => {
    const { groups } = t.backend;
    const ownerOnly = { kind: 'not-allowed', reason: 'owner-only' };
    expect(await refused(groups.rename(RACHEL_GROUP, 'Mine now'))).toEqual(ownerOnly);
    expect(await refused(groups.removeMember(RACHEL_GROUP, RACHEL))).toEqual(ownerOnly);
  });

  it('can be made, filled with friends, shared with and left', async () => {
    const { groups, sharing } = t.backend;
    const group = await good(groups.create('  Pudding   club '));
    expect(group).toMatchObject({ name: 'Pudding club', myRole: 'owner', memberCount: 1 });
    expect(await refused(groups.invite(group.id, OLA))).toEqual({ kind: 'not-allowed', reason: 'friends-only' });
    const invited = await good(groups.invite(group.id, PRIYA));
    expect(invited.map((member) => member.role)).toEqual(['owner', 'invited']);
    expect(await refused(groups.invite(group.id, PRIYA))).toMatchObject({ reason: 'already-invited' });
    t.clock.now += MINUTE;
    expect((await good(groups.members(group.id))).map((member) => member.role)).toEqual(['owner', 'member']);

    // Not the ones that came done with the example.
    t.lists.setDone('diy', t.lists.get('diy')!.tracker.queue[0]!, '2026-12-28T12:00:00.000Z');
    await good(sharing.setVisibility('diy', 'group', group.id));
    const summary = (await good(groups.mine())).find((one) => one.id === group.id)!;
    expect(summary.lists).toMatchObject([{ listId: 'diy', itemCount: t.lists.get('diy')!.collection.items.length }]);
    expect(summary.lists[0]!.doneCount).toBe(1);

    expect(await good(groups.rename(group.id, 'Afters'))).toMatchObject({ name: 'Afters' });
    expect(await good(groups.removeMember(group.id, PRIYA))).toHaveLength(1);
    await good(groups.leave(group.id));
    expect(await good(sharing.get('diy'))).toMatchObject({ visibility: 'private', groupId: null });
  });

  it('see what a member changed on an example list, and see it changed back', async () => {
    const own = t.lists.get('diy')!;
    const [first, second, ...rest] = own.collection.items;
    const group = await good(t.backend.groups.create('Fixers'));
    await good(t.backend.sharing.setVisibility('diy', 'group', group.id));
    /** As a member without a copy of their own reads it. */
    const theirs = async () => {
      await good(t.backend.sharing.groupProgress(group.id, 'diy'));
      const mine = t.lists.get('diy')!;
      t.lists.own.delete('diy');
      const { list } = await good(t.backend.sharing.groupProgress(group.id, 'diy'));
      t.lists.own.set('diy', mine);
      return list.items;
    };
    const change = (items: typeof own.collection.items) => {
      const now = t.lists.get('diy')!;
      t.lists.own.set('diy', { ...now, collection: { ...now.collection, items } });
    };
    expect(await theirs()).toEqual(own.collection.items);
    // One reworded, one taken off.
    change([{ ...first!, title: 'Reworded by me' }, ...rest]);
    expect((await theirs()).map((item) => item.title)).toEqual(['Reworded by me', ...rest.map((item) => item.title)]);
    change([first!, second!, ...rest]);
    expect(await theirs()).toEqual(own.collection.items);
  });

  it('keep items that members typed in', async () => {
    const own = t.lists.get('diy')!;
    t.lists.own.set('diy', { ...own, tracker: addItem(own.tracker, { id: 'mine', title: 'Toast' }) });
    const group = await good(t.backend.groups.create('Fixers'));
    await good(t.backend.sharing.setVisibility('diy', 'group', group.id));
    await good(t.backend.sharing.groupProgress(group.id, 'diy'));
    t.lists.own.delete('diy');
    const { list } = await good(t.backend.sharing.groupProgress(group.id, 'diy'));
    expect(list.items.map((item) => item.title)).toContain('Toast');
  });

  it('check the visibility and the group go together', async () => {
    const needed = { kind: 'invalid', fields: { groupId: 'group-needed' } };
    expect(await refused(t.backend.sharing.setVisibility('pubs', 'group'))).toEqual(needed);
    expect(await refused(t.backend.sharing.setVisibility('pubs', 'friends', RACHEL_GROUP))).toEqual(needed);
  });
});

describe("friends' progress", () => {
  it('compares with mine, and says so in words', async () => {
    const shared = await good(t.backend.sharing.friendProgress(RACHEL, 'pubs'));
    const { both, onlyA, onlyB, neither } = shared.overlap!;
    expect(both.length + onlyB.length).toBe(18);
    expect(both.length + onlyA.length + onlyB.length + neither.length).toBe(40);
    expect(Object.keys(shared.entries)).toHaveLength(shared.list.doneCount);
    expect(overlapLines(shared.overlap!, 'Rachel').join()).toContain('Rachel has done');
  });

  it('is the same every time', async () => {
    const once = await good(t.backend.sharing.friendProgress(RACHEL, 'pubs'));
    expect(await good(t.reopen().sharing.friendProgress(RACHEL, 'pubs'))).toEqual(once);
  });

  it('is not found when it is not shared with me', async () => {
    const { friendProgress } = t.backend.sharing;
    expect(await refused(friendProgress(MINA, 'films'))).toEqual({ kind: 'not-found' });
    expect(await refused(friendProgress('demo-hal-on-foot', 'pubs'))).toEqual({ kind: 'not-found' });
    expect(await refused(friendProgress(RACHEL, 'grounds'))).toEqual({ kind: 'not-found' });
  });

  it('lists who has a list and who has done an item', async () => {
    const having = await good(t.backend.sharing.friendsWithList('pubs'));
    expect(having.map((one) => one.person.id)).toEqual([PRIYA, RACHEL, TOMASZ]);
    const { entries } = await good(t.backend.sharing.friendProgress(RACHEL, 'pubs'));
    const [itemId] = Object.keys(entries);
    const who = await good(t.backend.sharing.friendsWhoHaveDone('pubs', itemId!));
    expect(who.map((one) => one.person.id)).toContain(RACHEL);
  });
});

describe('community lists', () => {
  const { community } = { community: () => t.backend.community };

  it('can be filtered and searched, newest first', async () => {
    const titles = async (query: Parameters<ReturnType<typeof community>['browse']>[0]) =>
      (await good(community().browse({ limit: 50, ...query }))).items.map((list) => list.title);
    expect(await titles({ interests: ['swimming'] })).toEqual(['Waters to swim']);
    expect(await titles({ search: 'PÚBS london' })).toEqual(['Forty London pubs']);
    expect(await titles({ search: 'gardening' })).toEqual(['First year on an allotment']);
    expect(await titles({ search: 'zzz' })).toEqual([]);
    expect((await titles({ sort: 'new' }))[0]).toBe('Rainy Sunday jobs');
    const dates = (await good(community().browse({ limit: 50 }))).items.map((list) => list.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('come in pages without repeats', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<typeof good<import('../../types').Page<{ id: string }>>>> = await good(
        community().browse({ cursor, limit: 3 }),
      );
      seen.push(...page.items.map((list) => list.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toHaveLength(communityIndex.length);
    expect(await refused(community().browse({ cursor: 'junk' }))).toMatchObject({ kind: 'invalid' });
  });

  it('open with their items and no trace of whose copy it was', async () => {
    const films = await good(community().get('films'));
    expect(films.collection.items).toHaveLength(30);
    expect(JSON.stringify(films)).not.toContain('with Rachel');
    expect(await refused(community().get('nope'))).toEqual({ kind: 'not-found' });
  });

  it('are saved once, with nothing done', async () => {
    const id = 'demo-list-picnic';
    expect(await good(community().saveCopy(id))).toEqual({ listId: id, added: true });
    expect(t.lists.get(id)!.tracker.entries).toEqual({});
    t.lists.setDone(id, 'bread', '2026-12-29T12:00:00.000Z');
    expect(await good(community().saveCopy(id))).toEqual({ listId: id, added: false });
    expect(isDone(id, 'bread')).toBe(true);
    expect(await good(community().get(id))).toMatchObject({ savedByYou: true });
  });

  it('are published without progress or notes, updated in place and taken down', async () => {
    const own = t.lists.get('swims')!;
    t.lists.own.set('swims', { ...own, tracker: setNote(own.tracker, 'windermere', 'SECRET NOTE') });
    const input = { title: 'My swims', description: 'Cold.', interests: ['swimming'] };
    const list = await good(community().publish('swims', input));
    expect(list).toMatchObject({ official: false, author: { id: me }, itemCount: own.collection.items.length });
    const detail = await good(community().get(list.id));
    expect(JSON.stringify(detail)).not.toContain('SECRET NOTE');
    expect(JSON.stringify(detail)).not.toContain('doneAt');

    const again = await good(community().publish('swims', { ...input, title: 'Better title' }));
    expect(again.id).toBe(list.id);
    expect((await good(community().browse({ authorId: 'me' }))).items.map((one) => one.title)).toEqual(['Better title']);
    await good(community().unpublish(list.id));
    expect(await refused(community().get(list.id))).toEqual({ kind: 'not-found' });
    expect(await refused(community().unpublish('demo-list-picnic'))).toEqual({ kind: 'not-found' });
  });

  it('go out with their recipes, but not where those came from, and come back in a copy', async () => {
    const own = t.lists.get('swims')!;
    const recipe = { kind: 'recipe' as const, serves: 2, ingredients: [{ quantity: '2', name: 'onions' }], method: ['Fry them.'] };
    const publish = async (details: Item['details']) => {
      const items = [{ id: 'soup', title: 'Soup', details }];
      t.lists.own.set('swims', { ...own, collection: { ...own.collection, items } });
      return community().publish('swims', { title: 'Suppers', description: 'x', interests: ['cooking'] });
    };
    const list = await good(publish({ ...recipe, source: 'RACHELS-MUM', sourceUrl: 'https://example.com/soup' }));
    expect((await good(community().get(list.id))).collection.items).toEqual([{ id: 'soup', title: 'Soup', details: recipe }]);
    expect(await refused(publish({ ...recipe, method: ['See https://example.com'] }))).toMatchObject({
      kind: 'invalid', fields: { items: 'too-many-links' },
    });
  });

  it('show which friends are doing them', async () => {
    const friends = await good(community().friendsDoing('grounds'));
    expect(friends).toEqual([expect.objectContaining({ person: expect.objectContaining({ id: TOMASZ }), doneCount: 44 })]);
  });
});

describe('comments', () => {
  const film: CommentTarget = { on: 'item', listId: 'films', itemId: 'alien', groupId: RACHEL_GROUP };

  it('are added, listed newest first and deleted', async () => {
    const { comments } = t.backend;
    const target: CommentTarget = { on: 'community-list', listId: 'recipes' };
    const mine = await good(comments.add(target, ' Made the\u202e crumble. '));
    expect(mine).toMatchObject({ body: 'Made the crumble.', mine: true, author: { username: 'alex_t' } });
    const page = await good(comments.list(target, { limit: 2 }));
    expect(page.items[0]!.id).toBe(mine.id);
    expect(page.nextCursor).not.toBeNull();
    await good(comments.remove(mine.id));
    expect((await good(comments.list(target))).items.map((one) => one.id)).not.toContain(mine.id);
  });

  it('cannot be deleted by anyone else', async () => {
    const [first] = (await good(t.backend.comments.list({ on: 'community-list', listId: 'pubs' }))).items;
    expect(first!.mine).toBe(false);
    expect(await refused(t.backend.comments.remove(first!.id))).toEqual({ kind: 'not-found' });
  });

  it('are checked and limited to 5 a minute', async () => {
    const { comments } = t.backend;
    expect(await refused(comments.add(film, ' '))).toEqual({ kind: 'invalid', fields: { body: 'empty' } });
    expect(await refused(comments.add(film, 'x'.repeat(501)))).toEqual({ kind: 'invalid', fields: { body: 'too-long' } });
    for (let i = 0; i < 5; i++) await good(comments.add(film, `${i}`));
    expect(await refused(comments.add(film, 'six'))).toMatchObject({ kind: 'rate-limited', retryAfterMs: MINUTE });
  });

  it('use the word filter the backend was given', async () => {
    const strict = setUp({ filterRules: { blockedTerms: ['grommet'], maxLinks: 1 } });
    await join(strict);
    expect(await refused(strict.backend.comments.add(film, 'you gr0mmet'))).toEqual({
      kind: 'invalid', fields: { body: 'blocked-term' },
    });
  });

  it('get an answer from Rachel on a shared film, once', async () => {
    await good(t.backend.comments.add(film, 'This one?'));
    await good(t.backend.comments.add(film, 'Or not?'));
    t.clock.now += 21 * SECOND;
    const { items } = await good(t.backend.comments.list(film));
    expect(items.filter((one) => one.author.id === RACHEL)).toHaveLength(1);
    expect(items).toHaveLength(3);
  });

  it('go only where the list is shared', async () => {
    const { comments, sharing } = t.backend;
    const target = { on: 'item', listId: 'pubs', itemId: 'the-dove', owner: 'me' } as const;
    expect(itemCommentTarget(await good(sharing.get('pubs')), 'the-dove')).toBeNull();
    expect(await refused(comments.add(target, 'hi'))).toEqual({ kind: 'not-allowed', reason: 'not-shared' });
    expect(itemCommentTarget(await good(sharing.setVisibility('pubs', 'friends')), 'the-dove')).toEqual(target);
    await good(comments.add(target, 'hi'));
    expect((await good(comments.list({ ...target, owner: me }))).items).toHaveLength(1);
  });

  it("cannot be read or left on a list that is not shared with me", async () => {
    const hidden: CommentTarget[] = [
      { on: 'item', listId: 'films', itemId: 'alien', owner: 'demo-esme-h' },
      { on: 'item', listId: 'pubs', itemId: 'the-dove', groupId: PUB_WALK_GROUP },
      { on: 'item', listId: 'films', itemId: 'nope', groupId: RACHEL_GROUP },
    ];
    for (const target of hidden) {
      expect(await refused(t.backend.comments.list(target))).toEqual({ kind: 'not-found' });
      expect(await refused(t.backend.comments.add(target, 'hello'))).toEqual({ kind: 'not-found' });
    }
  });
});

describe('activity', () => {
  it("fills the feed with friends' doings, newest first, in the recent past", async () => {
    const { items } = await good(t.backend.activity.friendsFeed({ limit: 50 }));
    expect(items.length).toBeGreaterThan(10);
    const times = items.map((one) => Date.parse(one.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(Math.max(...times)).toBeLessThan(t.clock.now);
    expect(new Set(items.map((one) => one.person.id)).size).toBe(3);
    expect(new Set(items.map((one) => one.id)).size).toBe(items.length);
    expect(items.some((one) => one.kind === 'badge')).toBe(true);
  });

  it('leaves out people who keep activity to themselves, or are not friends', async () => {
    const { items } = await good(t.backend.activity.friendsFeed({ limit: 50 }));
    expect(items.some((one) => one.person.id === MINA)).toBe(false);
    await good(t.backend.friends.sendRequest('demo-theo-plays'));
    t.clock.now += MINUTE;
    const after = await good(t.backend.activity.friendsFeed({ limit: 50 }));
    expect((await good(t.backend.friends.list())).some((one) => one.id === 'demo-theo-plays')).toBe(true);
    expect(after.items.some((one) => one.person.id === 'demo-theo-plays')).toBe(false);
  });

  it("is mine from my lists, without Rachel's ticks, plus badges", async () => {
    await good(t.backend.activity.recordBadge('stub-collector'));
    await good(t.backend.activity.recordBadge('stub-collector'));
    // Copies taken of my lists are a private thank-you, never news.
    await good(t.backend.activity.recordBadge('passed-around'));
    t.lists.setDone('films', 'alien', '2026-12-29T11:00:00.000Z');
    const { items } = await good(t.backend.activity.mine({ limit: 50 }));
    expect(items[0]).toMatchObject({ kind: 'badge', badgeId: 'stub-collector' });
    expect(items[1]).toMatchObject({ kind: 'ticked', item: { title: 'Alien' } });
    expect(items.filter((one) => one.kind === 'badge')).toHaveLength(1);
    let films = 0;
    let cursor: string | null = null;
    do {
      const page: import('../../types').Page<import('../../types').Activity> = await good(
        t.backend.activity.mine({ limit: 50, cursor }),
      );
      films += page.items.filter((one) => one.kind === 'ticked' && one.list.id === 'films').length;
      cursor = page.nextCursor;
    } while (cursor);
    // Alien, which I ticked: not the twelve that came with the list.
    expect(films).toBe(1);
  });

  it('says what friends made of things, the same as on the list itself', async () => {
    const { items } = await good(t.backend.activity.friendsFeed({ limit: 50 }));
    const ticks = items.flatMap((one) => (one.kind === 'ticked' ? [one] : []));
    expect(ticks.some((one) => one.sentiment)).toBe(true);
    for (const { id, person, list, item, sentiment } of ticks) {
      // Ticks on a group's list do not say.
      if (!id.startsWith(person.id)) {
        expect(sentiment).toBeUndefined();
        continue;
      }
      const progress = await good(t.backend.sharing.friendProgress(person.id, list.id));
      expect(progress.entries[item.id]!.sentiment).toBe(sentiment);
    }
  });

  it('says what I made of mine, and nothing when I did not say', async () => {
    t.lists.setDone('films', 'alien', '2026-12-29T11:00:00.000Z');
    const newest = async () => (await good(t.backend.activity.mine({ limit: 1 }))).items[0]!;
    expect(await newest()).not.toHaveProperty('sentiment');
    const films = t.lists.own.get('films')!;
    const { alien } = films.tracker.entries;
    const entries = { ...films.tracker.entries, alien: { ...alien!, sentiment: 'loved' as const, note: 'SECRET' } };
    const tracker = { ...films.tracker, entries };
    t.lists.own.set('films', { ...films, tracker, mine: ownProgress(tracker) });
    expect(await newest()).toMatchObject({ kind: 'ticked', item: { id: 'alien' }, sentiment: 'loved' });
    expect(JSON.stringify(await newest())).not.toContain('SECRET');
  });
});
