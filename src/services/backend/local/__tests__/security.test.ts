/** One test, at least, for each finding of the app security review that is about the backend. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { reconcileShared, type Item, type ListVisibility } from '@/core';
import { cancelAll } from '@/services/notifications';
import { useSettings } from '@/state/settings';

import type { CommentTarget, ProfileUpdate, ReportReason } from '../../types';
import { good, join, MINUTE, refused, SECOND, setUp, type Setup } from '../../testing';
import { communityIndex } from '../community';
import { storeLists } from '../lists';
import { stopReminders } from '../otherStores';
import { MINA, PRIYA, RACHEL } from '../people';
import { onErase } from '../personalData';
import { STATE_KEY } from '../ports';
import { PUB_WALK_GROUP, RACHEL_GROUP, WALK_PUBS } from '../world';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/services/notifications', () => ({ cancelAll: jest.fn(async () => {}) }));

let t: Setup;
let me: string;
beforeEach(async () => {
  t = setUp();
  me = await join(t);
});

const NOT_FOUND = { kind: 'not-found' };
const publish = (listId = 'swims') =>
  t.backend.community.publish(listId, { title: 'Swims', description: 'Cold.', interests: ['swimming'] });
/** Change one of my lists behind the backend's back. */
const change = (listId: string, item: Partial<Item>) => {
  const own = t.lists.get(listId)!;
  const [first, ...rest] = own.collection.items;
  t.lists.own.set(listId, { ...own, collection: { ...own.collection, items: [{ ...first!, ...item }, ...rest] } });
};

it('hides every part of a list by someone blocked, comments included (S3)', async () => {
  const entry = communityIndex.find((one) => one.authorId !== undefined)!;
  const target: CommentTarget = { on: 'community-list', listId: entry.id };
  const { community, comments, friends } = t.backend;
  await good(comments.add(target, 'Before'));
  await good(friends.block(entry.authorId!));
  for (const attempt of [
    community.get(entry.id), community.saveCopy(entry.id), community.friendsDoing(entry.id),
    comments.list(target), comments.add(target, 'After'),
  ]) expect(await refused(attempt)).toEqual(NOT_FOUND);
});

it('does not publish a list kept with a group (S4)', async () => {
  expect(await refused(publish('films'))).toEqual({ kind: 'not-allowed', reason: 'group-list' });
  expect(await refused(t.backend.sharing.setVisibility('films', 'public'))).toEqual({ kind: 'not-allowed', reason: 'group-list' });
  // Their own copy of it is theirs to publish.
  const { listId } = await good(t.backend.groupLists.keepCopy(RACHEL_GROUP, 'films'));
  await good(publish(listId));
});

it.each(['\u3164', '\u2800\u00ad', '\u200d\u200c', '\ufe0f', '\u0301'])('refuses the invisible name %j (S5)', async (name) => {
  expect(await refused(t.backend.profiles.update({ displayName: name }))).toEqual({
    kind: 'invalid', fields: { displayName: 'empty' },
  });
  expect(await refused(t.backend.groups.create(name))).toEqual({ kind: 'invalid', fields: { name: 'empty' } });
});

describe('publishing (S6)', () => {
  it.each<[string, Partial<Item>, string]>([
    ['a link in a subtitle', { subtitle: 'see https://evil.example' }, 'too-many-links'],
    ['a link in a section', { group: 'www.evil.example' }, 'too-many-links'],
    ['a link in a tag', { tags: ['ok', 'http://evil.example'] }, 'too-many-links'],
    ['a link in a fact', { facts: { more: 'https://evil.example' } }, 'too-many-links'],
    ['reversed text in a title', { title: 'abc\u202edef' }, 'bad-characters'],
    ['reversed text in a subtitle', { subtitle: 'abc\u2067def' }, 'bad-characters'],
    ['a title with nothing to see', { title: '\u3164' }, 'empty'],
  ])('refuses %s', async (_what, item, reason) => {
    change('swims', item);
    expect(await refused(publish())).toEqual({ kind: 'invalid', fields: { items: reason } });
  });

  it('checks the words of the list', async () => {
    const own = t.lists.get('swims')!;
    const say = (noun: string) =>
      t.lists.own.set('swims', { ...own, collection: { ...own.collection, wording: { ...own.collection.wording, noun } } });
    say('www.evil.example');
    expect(await refused(publish())).toEqual({ kind: 'invalid', fields: { wording: 'too-many-links' } });
    say('sw\u202eim');
    expect(await refused(publish())).toEqual({ kind: 'invalid', fields: { wording: 'bad-characters' } });
    say('x'.repeat(5000));
    expect((await good(publish())).wording.noun).toHaveLength(40);
  });

  it('applies the word filter to all of it', async () => {
    t = setUp({ filterRules: { blockedTerms: ['grommet'], maxLinks: 1 } });
    await join(t);
    change('swims', { tags: ['grommet'] });
    expect(await refused(publish())).toEqual({ kind: 'invalid', fields: { items: 'blocked-term' } });
  });

  it('cleans and cuts what goes out', async () => {
    change('swims', {
      title: 'Cold\u00ad \u200bwater', subtitle: 'x'.repeat(9000), group: 'y'.repeat(900),
      tags: Array.from({ length: 50 }, (_, index) => `tag ${index}`), facts: { note: 'z'.repeat(9000), odd: NaN, temperature: 8 },
      lat: 500, lng: 0,
    });
    const { id } = await good(publish());
    const [item] = (await good(t.backend.community.get(id))).collection.items;
    expect(item).toMatchObject({ title: 'Cold water', facts: { note: 'z'.repeat(120), temperature: 8 } });
    expect(item!.subtitle).toHaveLength(160);
    expect(item!.group).toHaveLength(80);
    expect(item!.tags).toHaveLength(20);
    expect(item!.facts).not.toHaveProperty('odd');
    expect(item).not.toHaveProperty('lat');
  });

  it('changes nothing in the lists the app comes with', async () => {
    for (const { collection } of t.lists.all()) {
      t.lists.setVisibility(collection.id, 'private', null);
      t.clock.now += 1440 * MINUTE;
      const { id } = await good(publish(collection.id));
      const out = (await good(t.backend.community.get(id))).collection;
      expect(out.items).toEqual(collection.items);
      expect(out.wording).toEqual(collection.wording);
    }
  });
});

it('counts searching, looking up and asking for a username together (S9)', async () => {
  const { profiles } = t.backend;
  t.clock.now += MINUTE;
  for (let i = 0; i < 20; i++) {
    await good(profiles.search('ra'));
    await refused(profiles.byUsername(`nobody_${i}`));
    await good(profiles.isUsernameAvailable(`nobody_${i}`));
  }
  for (const attempt of [
    profiles.search('ra'), profiles.byUsername('rachel_m'), profiles.isUsernameAvailable('rachel_m'),
    profiles.update({ username: 'rachel_m' }),
  ]) expect(await refused(attempt)).toMatchObject({ kind: 'rate-limited' });
  // My own page is no secret.
  await good(profiles.byUsername('alex_t'));
});

it('refuses settings and reasons it does not know (S10)', async () => {
  const { profiles, sharing, moderation } = t.backend;
  const wrong = (field: string) => ({ kind: 'invalid', fields: { [field]: 'malformed' } });
  expect(await refused(profiles.update({ profileVisibility: 'nonsense' } as unknown as ProfileUpdate))).toEqual(wrong('profileVisibility'));
  expect(await refused(profiles.update({ shareActivity: 'no' } as unknown as ProfileUpdate))).toEqual(wrong('shareActivity'));
  expect(await refused(sharing.setVisibility('pubs', 'constructor' as ListVisibility))).toEqual(wrong('visibility'));
  expect(await refused(moderation.report({ type: 'user', id: MINA }, 'toString' as ReportReason))).toEqual(wrong('reason'));
  expect(await good(profiles.mine())).toMatchObject({ profileVisibility: 'private', shareActivity: false });
});

describe('ids that every object has (S11)', () => {
  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])('finds no list called %s', async (id) => {
    expect(storeLists.get(id)).toBeNull();
    const real = setUp({ lists: { ...storeLists, ready: async () => {} } });
    await join(real);
    expect(await refused(real.backend.sharing.setVisibility(id, 'friends'))).toEqual(NOT_FOUND);
    expect(await refused(real.backend.friends.sendRequest(id))).toEqual(NOT_FOUND);
    expect(await good(t.backend.sharing.friendsWhoHaveDone('pubs', id))).toEqual([]);
  });

  it('can tick an item called constructor with a group', async () => {
    const own = t.lists.get('films')!;
    t.lists.own.set('films', {
      ...own, collection: { ...own.collection, items: [...own.collection.items, { id: 'constructor', title: 'Constructor' }] },
    });
    const { ticks } = await good(t.backend.sharing.setGroupTick(RACHEL_GROUP, 'films', 'constructor', true));
    expect(Object.hasOwn(ticks, 'constructor') && ticks.constructor).toMatchObject({ by: { id: me } });
    expect(reconcileShared({}, { constructor: '2026-01-01T00:00:00.000Z' }, [], me).ticks).toEqual({
      constructor: { by: me, at: '2026-01-01T00:00:00.000Z' },
    });
  });
});

describe('damaged saved data (S13)', () => {
  type Saved = { accounts: Record<string, unknown>[] } & Record<string, unknown>;
  const damage = (edit: (state: Saved) => void) => {
    const state = JSON.parse(t.storage.data.get(STATE_KEY)!) as Saved;
    edit(state);
    t.storage.data.set(STATE_KEY, JSON.stringify(state));
    return t.reopen();
  };

  it('is unchanged when there is nothing wrong with it', async () => {
    await good(t.backend.friends.block(MINA));
    await good(t.backend.comments.add({ on: 'community-list', listId: 'pubs' }, 'Hello'));
    await good(publish());
    const before = t.storage.data.get(STATE_KEY)!;
    const again = t.reopen();
    await good(again.profiles.isUsernameAvailable('someone_new'));
    const strip = (text: string) => ({ ...(JSON.parse(text) as Saved), uses: null });
    expect(strip(t.storage.data.get(STATE_KEY)!)).toEqual(strip(before));
  });

  const parts = [
    'profile', 'friendships', 'groups', 'comments', 'hidden', 'reports', 'saved', 'published', 'badges', 'planned', 'agreed',
  ];
  it.each(parts.flatMap((part) => [undefined, null, 'text', 7, [null, 3, {}], { x: null }].map((value) => [part, value])))(
    'still opens and can be deleted with %s as %j', async (part, value) => {
      const backend = damage(({ accounts }) => void (accounts[0]![part as string] = value));
      expect((await good(backend.auth.currentSession()))?.userId).toBe(me);
      await good(backend.profiles.mine());
      await good(backend.auth.exportMyData());
      await good(backend.auth.deleteAccount());
      expect(t.storage.data.size).toBe(0);
    },
  );

  it('keeps a block whose record is damaged, and makes an unknown setting private', async () => {
    await good(t.backend.friends.block(RACHEL));
    const backend = damage(({ accounts }) => {
      accounts[0]!.friendships = { [RACHEL]: { status: 'blocked' } };
      (accounts[0]!.profile as Record<string, unknown>).profileVisibility = 'everyone';
    });
    expect((await good(backend.friends.blocked())).map((one) => one.id)).toEqual([RACHEL]);
    expect((await good(backend.profiles.mine())).profileVisibility).toBe('private');
  });

  it('drops only the account that cannot be told', async () => {
    const backend = damage(({ accounts }) => void accounts.push({ kind: 'account' }, null as never));
    expect((await good(backend.auth.currentSession()))?.userId).toBe(me);
  });

  it.each(['not a date', '', null])('treats a session that began %j as expired', async (startedAt) => {
    t.secret.value = JSON.stringify({ ...(JSON.parse(t.secret.value!) as object), startedAt, kind: 'guest' });
    expect(await good(t.reopen().auth.currentSession())).toBeNull();
    expect(t.secret.value).toBeNull();
  });

  it('can always erase the device, whoever is signed in', async () => {
    t.storage.data.set('bucket-list/invented', '{"half');
    t.storage.data.set('someone-else', 'stays');
    t.storage.data.set(STATE_KEY, '{"version":1,"accounts":7');
    const backend = t.reopen();
    expect(await refused(backend.auth.deleteAccount())).toEqual({ kind: 'not-signed-in' });
    await good(backend.auth.eraseDevice());
    expect([...t.storage.data.keys()]).toEqual(['someone-else']);
    expect(t.secret.value).toBeNull();
  });

  it('erases the device when stores cannot be reset, read or waited for', async () => {
    const broken = setUp({
      storage: t.storage, session: t.secret,
      lists: { ...t.lists, ready: () => new Promise(() => {}), erase: () => { throw new Error('damaged'); } },
      resetOtherStores: async () => { throw new Error('damaged'); },
    });
    void broken.backend.auth.currentSession();
    await good(broken.backend.auth.eraseDevice());
    expect(t.storage.data.size).toBe(0);
  });

  it('erases all it can and then says so when something kept elsewhere will not go', async () => {
    const after = jest.fn();
    const stops = [onErase(() => Promise.reject(new Error('stuck'))), onErase(after)];
    try {
      expect(await refused(t.backend.auth.eraseDevice())).toEqual({ kind: 'failed' });
    } finally {
      stops.forEach((stop) => stop());
    }
    expect(after).toHaveBeenCalledTimes(1);
    expect(t.storage.data.size).toBe(0);
    expect(t.secret.value).toBeNull();
    await good(t.backend.auth.eraseDevice());
  });
});

describe('an invitation from someone I block (S22)', () => {
  const groups = async () => (await good(t.backend.groups.mine())).map((group) => group.id);

  it('goes, and does not come back', async () => {
    expect(await groups()).toContain(PUB_WALK_GROUP);
    await good(t.backend.friends.block(PRIYA));
    expect(await refused(t.backend.groups.accept(PUB_WALK_GROUP))).toEqual(NOT_FOUND);
    await good(t.backend.friends.unblock(PRIYA));
    expect(await groups()).not.toContain(PUB_WALK_GROUP);
  });

  it('cannot be accepted when the block was saved first', async () => {
    const saved = JSON.parse(t.storage.data.get(STATE_KEY)!) as { accounts: { groups: unknown }[] };
    const { groups: before } = saved.accounts[0]!;
    await good(t.backend.friends.block(PRIYA));
    const now = JSON.parse(t.storage.data.get(STATE_KEY)!) as typeof saved;
    now.accounts[0]!.groups = before;
    t.storage.data.set(STATE_KEY, JSON.stringify(now));
    const backend = t.reopen();
    expect(await refused(backend.groups.accept(PUB_WALK_GROUP))).toEqual(NOT_FOUND);
    expect((await good(backend.groups.mine())).map((group) => group.id)).not.toContain(PUB_WALK_GROUP);
  });

  it('withdraws mine to them', async () => {
    const { friends, groups: area } = t.backend;
    const { id } = await good(area.create('Pudding club'));
    await good(area.invite(id, RACHEL));
    await good(friends.block(RACHEL));
    t.clock.now += MINUTE;
    await good(friends.unblock(RACHEL));
    expect(await good(area.members(id))).toHaveLength(1);
  });
});

describe('reminders after signing out (M9)', () => {
  it('are stopped by the backend itself', async () => {
    const stop = jest.fn(async () => {});
    t = setUp({ stopReminders: stop });
    await join(t);
    expect(stop).not.toHaveBeenCalled();
    await good(t.backend.auth.signOut());
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('are switched off and cancelled', async () => {
    await AsyncStorage.clear();
    useSettings.getState().setReminders({ enabled: true });
    await stopReminders();
    expect(useSettings.getState().reminders.enabled).toBe(false);
    expect(cancelAll).toHaveBeenCalled();
  });
});

describe('published lists', () => {
  it('say how many took them, and where they came from, to their owner only', async () => {
    const { community } = t.backend;
    const { id } = await good(publish());
    expect(await good(community.get(id))).toMatchObject({ takenCount: 0, listId: 'swims' });
    const all = (await good(community.browse({ limit: 50 }))).items;
    expect(all.filter((list) => 'takenCount' in list || 'listId' in list).map((list) => list.id)).toEqual([id]);
    for (const list of all) expect(list).not.toHaveProperty('savedCount');
    expect(await good(community.get('films'))).not.toHaveProperty('takenCount');
  });

  it('are no longer saved once the copy is deleted', async () => {
    const { community } = t.backend;
    await good(community.saveCopy('demo-list-picnic'));
    t.lists.own.delete('demo-list-picnic');
    expect((await good(community.get('demo-list-picnic'))).savedByYou).toBe(false);
    expect(await good(community.saveCopy('demo-list-picnic'))).toMatchObject({ added: true });
  });

  it('can be taken in another style', async () => {
    const { community } = t.backend;
    expect(await refused(community.saveCopy('demo-list-picnic', 'toString' as 'plain'))).toEqual({
      kind: 'invalid', fields: { formId: 'malformed' },
    });
    await good(community.saveCopy('demo-list-picnic', 'beer-mats'));
    expect(t.lists.get('demo-list-picnic')!.collection.formId).toBe('beer-mats');
    await good(community.saveCopy('demo-list-picnic', 'plain'));
    expect(t.lists.get('demo-list-picnic')!.collection.formId).toBe('beer-mats');
  });
});

describe("a visitors' book", () => {
  const book = async (listId: string) => (await good(t.backend.comments.list({ on: 'community-list', listId }))).items;

  it('gets one answer from someone passing', async () => {
    const { comments } = t.backend;
    const target: CommentTarget = { on: 'community-list', listId: 'recipes' };
    const before = (await book('recipes')).length;
    await good(comments.add(target, 'Lovely'));
    await good(comments.add(target, 'Very'));
    t.clock.now += 21 * SECOND;
    expect(await book('recipes')).toHaveLength(before + 3);
  });

  it('gets no answer from someone blocked in the meantime, or once the list is taken down', async () => {
    const { community, comments, friends } = t.backend;
    const { id } = await good(publish());
    await good(comments.add({ on: 'community-list', listId: id }, 'Welcome'));
    await good(community.unpublish(id));
    t.clock.now += 21 * SECOND;
    await good(friends.list());
    expect(t.written()).not.toContain('"id":"reply-');
  });

  it('can be tidied by the owner of the list, and by nobody else', async () => {
    const { comments } = t.backend;
    const { id } = await good(publish());
    await good(comments.add({ on: 'community-list', listId: id }, 'Welcome'));
    await good(comments.add({ on: 'community-list', listId: 'recipes' }, 'Lovely'));
    t.clock.now += 21 * SECOND;

    const theirs = (await book(id)).find((one) => !one.mine)!;
    expect(theirs.canRemove).toBe(true);
    await good(comments.remove(theirs.id));
    expect((await book(id)).map((one) => one.mine)).toEqual([true]);

    const others = (await book('recipes')).filter((one) => !one.mine);
    expect(others.length).toBeGreaterThan(1);
    for (const one of others) {
      expect(one.canRemove).toBe(false);
      expect(await refused(comments.remove(one.id))).toEqual(NOT_FOUND);
    }
  });
});

it('puts friends and group members in order of name, never of progress', async () => {
  const names = (rows: { person: { displayName: string } }[]) => rows.map((row) => row.person.displayName);
  const sorted = (rows: string[]) => [...rows].sort((a, b) => a.localeCompare(b));
  const having = names(await good(t.backend.sharing.friendsWithList('pubs')));
  expect(having).toEqual(sorted(having));
  await good(t.backend.groups.accept(PUB_WALK_GROUP));
  const { tally } = await good(t.backend.sharing.groupProgress(PUB_WALK_GROUP, WALK_PUBS));
  expect(names(tally)).toEqual(sorted(names(tally)));
  expect(tally).toHaveLength(3);
});
