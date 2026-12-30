import AsyncStorage from '@react-native-async-storage/async-storage';

import { PRIVACY_NOTICE_VERSION, setNote, TERMS_VERSION } from '@/core';
import { useEntitlements } from '@/state/entitlements';
import { connectRewards, refreshRewards, useRewardsStore } from '@/state/rewards';
import { useSettings } from '@/state/settings';
import { flushSaves } from '@/state/saving';
import { useStore } from '@/state/store';
import { useDesk } from '@/ui/home/deskStore';
import { useDraft } from '@/ui/newlist/draft';

import { good, join, MINUTE, refused, setUp, signIn, type Setup } from '../../testing';
import { storeLists } from '../lists';
import { ownRewards, resetOtherStores } from '../otherStores';
import { onErase } from '../personalData';
import { MINA, OLA, RACHEL } from '../people';
import { deviceStorage } from '../ports';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const EMAIL = 'alex@example.com';

describe('exporting', () => {
  let t: Setup;
  beforeEach(async () => {
    t = setUp();
    await join(t);
  });

  it('holds everything the person has put in, in words', async () => {
    const { backend, lists, storage } = t;
    await good(backend.profiles.update({ bio: 'Hello', interests: ['films'], avatarId: 'fox-in-wellies' }));
    const pubs = lists.get('pubs')!;
    lists.own.set('pubs', { ...pubs, tracker: setNote(pubs.tracker, 'the-dove', 'Sit outside') });
    await good(backend.friends.sendRequest(OLA));
    await good(backend.friends.block(MINA));
    await good(backend.comments.add({ on: 'community-list', listId: 'pubs' }, 'Good list'));
    await good(backend.community.saveCopy('demo-list-picnic'));
    await good(backend.community.publish('diy', { title: 'Jobs', description: 'Mine', interests: ['diy'] }));
    await good(backend.moderation.report({ type: 'user', id: MINA }, 'spam', 'too many messages'));
    await good(backend.activity.recordBadge('stub-collector'));
    storage.data.set('bucket-list/rewards', JSON.stringify({ level: 3 }));

    const data = await good(backend.auth.exportMyData());
    expect(data).toMatchObject({
      app: 'Bucket List',
      schemaVersion: 1,
      exportedAt: '2026-12-29T12:00:00.000Z',
      account: { kind: 'account', email: EMAIL, ageConfirmedAt: '2026-12-29T12:00:00.000Z' },
      profile: { username: 'alex_t', bio: 'Hello', interests: ['films'], avatarId: 'fox-in-wellies' },
      friendRequests: [{ direction: 'sent', username: 'ola_bakes' }],
      blocked: [{ username: 'mina_k' }],
      comments: [{ on: 'Forty London pubs', body: 'Good list' }],
      reports: [{ about: 'user', reason: 'spam', details: 'too many messages' }],
      savedCommunityLists: [{ title: 'A picnic nobody regrets' }],
      publishedLists: [{ title: 'Jobs', description: 'Mine' }],
      badgesShared: [{ badgeId: 'stub-collector' }],
      otherStoredData: { 'bucket-list/rewards': { level: 3 } },
    });
    expect(data.friends).toHaveLength(3);
    expect(data.groups.map((group) => group.role)).toEqual(['member', 'invited']);
    expect(data.lists).toHaveLength(lists.own.size);
    const dove = data.lists.find((list) => list.title === 'London pubs')!.items.find((item) => item.title === 'The Dove');
    expect(dove).toMatchObject({ note: 'Sit outside' });
    const films = data.lists.find((list) => list.title === 'Films with Rachel')!;
    expect(films.items.find((item) => item.title === 'Dune')).toMatchObject({
      status: 'done', howWasIt: 'loved', note: 'Rachel wants the sandworm on a mug.',
    });
    const kitchen = data.lists.find((list) => list.title === 'Our kitchen')!;
    expect(kitchen.items.find((item) => item.title === 'Shakshuka')!.recipe).toMatchObject({
      serves: 2, ingredients: expect.arrayContaining([{ quantity: '4', name: 'eggs' }]), method: expect.any(Array),
    });
    expect(films.items.some((item) => 'recipe' in item)).toBe(false);
  });

  it('covers the small print too: limits, reports, hidden things, group dates', async () => {
    const { backend } = t;
    await good(backend.moderation.report({ type: 'user', id: MINA }, 'spam'));
    await good(backend.moderation.report({ type: 'community-list', id: 'demo-list-picnic' }, 'spam'));
    const target = { on: 'community-list', listId: 'pubs' } as const;
    const theirs = (await good(backend.comments.list(target))).items.find((one) => !one.mine)!;
    await good(backend.moderation.report({ type: 'comment', id: theirs.id }, 'unkind'));
    await good(backend.community.publish('diy', { title: 'Jobs', description: 'Mine', interests: ['diy'] }));
    const groupId = (await good(backend.groups.create('Us')))!.id;
    await good(backend.groups.invite(groupId, RACHEL));
    t.clock.now += MINUTE;
    await good(backend.auth.requestEmailCode(EMAIL));

    const data = await good(backend.auth.exportMyData());
    expect(data.account).toMatchObject({
      agreed: { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_NOTICE_VERSION, at: '2026-12-29T12:00:00.000Z' },
      pendingCode: { expiresAt: '2026-12-29T12:11:00.000Z', triesLeft: 5 },
    });
    const comment = `A comment by ${theirs.author.username}`;
    expect(data.reports.map(({ what }) => what)).toEqual(['mina_k', 'A picnic nobody regrets', comment]);
    expect(data.hiddenFromYou.map(({ what }) => what)).toEqual(['A picnic nobody regrets', comment]);
    expect(data.publishedLists[0]).toMatchObject({ interests: ['diy'] });
    expect(data.publishedLists[0]!.items.length).toBeGreaterThan(0);
    expect(data.groups.find((group) => group.role === 'invited')).toMatchObject({
      joinedAt: null, members: [], lists: [], invitations: [{ to: 'alex_t', from: 'priya_outdoors' }],
    });
    const withRachel = data.groups.find((group) => group.name === 'Rachel and you')!;
    expect(withRachel.joinedAt).toBe('2026-12-29T12:00:00.000Z');
    expect(withRachel.lists[0]).toMatchObject({ addedBy: 'rachel_m' });
    expect(withRachel.lists[0]!.items.length).toBeGreaterThan(0);
    expect(data.limitedActions).toContainEqual({
      action: 'emailCode', countedFor: 'you', at: ['2026-12-29T12:00:00.000Z', '2026-12-29T12:01:00.000Z'],
    });
    expect(data.limitedActions.some((one) => one.countedFor === 'this device')).toBe(true);
    expect(data.rewards).toEqual({ level: 1, badges: [] });
  });

  it('names what it leaves out, and says why', async () => {
    const { about, omitted } = await good(t.backend.auth.exportMyData());
    expect(about).toContain('omitted');
    expect(omitted.length).toBeGreaterThan(0);
    for (const { what, why } of omitted) expect([what, why].every(Boolean)).toBe(true);
    for (const word of ['token', 'Scrambled', 'other people', 'Other accounts', 'Reminders']) {
      expect(omitted.some(({ what }) => what.includes(word))).toBe(true);
    }
  });

  it("holds nothing of another account's", async () => {
    await good(t.backend.auth.signOut());
    await join(t, 'someone_else', 'sam@example.com');
    const text = JSON.stringify(await good(t.backend.auth.exportMyData()));
    expect(text).not.toContain('alex');
  });

  it('is plain JSON and gives away no secrets', async () => {
    const data = await good(t.backend.auth.exportMyData());
    const text = JSON.stringify(data);
    expect(JSON.parse(text)).toEqual(data);
    const { token } = JSON.parse(t.secret.value!) as { token: string };
    const { deviceSalt, accounts } = JSON.parse(t.storage.data.get('bucket-list/backend')!) as {
      deviceSalt: string; accounts: { emailHash: string; tokenHash: string }[];
    };
    for (const hash of [accounts[0]!.emailHash, accounts[0]!.tokenHash]) expect(text).not.toContain(hash);
    expect(text).not.toContain(token);
    expect(text).not.toContain(deviceSalt);
  });

  it('works for a guest', async () => {
    const guest = setUp();
    await good(guest.backend.auth.continueAsGuest());
    const data = await good(guest.backend.auth.exportMyData());
    expect(data.account).toMatchObject({ kind: 'guest', email: null });
    expect(data.lists.length).toBeGreaterThan(0);
  });

  it('needs somebody to be there', async () => {
    const nobody = setUp();
    expect(await refused(nobody.backend.auth.exportMyData())).toEqual({ kind: 'not-signed-in' });
    expect(await refused(nobody.backend.auth.deleteAccount())).toEqual({ kind: 'not-signed-in' });
  });
});

describe('deleting', () => {
  it('leaves nothing, and the same address starts from nothing', async () => {
    const t = setUp();
    const id = await join(t);
    t.storage.data.set('bucket-list/anything-else', 'x');
    t.storage.data.set('not-ours', 'y');
    const hook = jest.fn();
    const stop = onErase(hook);
    await good(t.backend.auth.deleteAccount());
    stop();

    expect([...t.storage.data.keys()]).toEqual(['not-ours']);
    expect(t.secret.value).toBeNull();
    expect(hook).toHaveBeenCalledTimes(1);
    expect(t.backend.demoInbox()).toBeNull();
    expect(await good(t.backend.auth.currentSession())).toBeNull();
    expect(t.storage.data.size).toBe(1);

    const again = await signIn(t);
    expect(again.isNew).toBe(true);
    expect(again.session.userId).not.toBe(id);
    expect(again.profile.username).toBeNull();
  });

  it('says so, and can be tried again, if something would not go', async () => {
    const t = setUp();
    await join(t);
    const remove = t.storage.removeItem;
    t.storage.removeItem = async () => {
      throw new Error('stuck');
    };
    expect(await refused(t.backend.auth.deleteAccount())).toEqual({ kind: 'failed' });
    expect(t.secret.value).not.toBeNull();
    t.storage.removeItem = remove;
    await good(t.backend.auth.deleteAccount());
    expect(t.storage.data.size).toBe(0);
  });

  it("resets the app's real stores, in memory and on the device", async () => {
    await storeLists.ready();
    const t = setUp({ storage: deviceStorage, lists: storeLists, resetOtherStores });
    await join(t);
    useStore.getState().setNote('pubs', 'the-dove', 'SECRET NOTE');
    const listId = useStore.getState().createList({
      title: 'SECRET LIST', kind: 'set', formId: 'plain', ranked: false,
      wording: { done: 'done', todo: 'to do', noun: 'thing' }, items: ['one'],
    })!;
    await good(t.backend.sharing.setVisibility(listId, 'friends'));
    expect(storeLists.get(listId)!.visibility).toBe('friends');
    useSettings.getState().setReminders({ enabled: true, muted: ['pubs'] });
    useRewardsStore.getState().setSocial({ friends: 7 } as never);
    useEntitlements.getState().recordInterest('SECRET-PLAN' as never);
    useDesk.setState({ pinned: ['SECRET-PIN'], opened: { 'SECRET-OPENED': 1 } });
    useDraft.getState().setTitle('SECRET-DRAFT');

    const stored = async () => {
      await flushSaves();
      const keys = await AsyncStorage.getAllKeys();
      return (await Promise.all(keys.map((key) => AsyncStorage.getItem(key)))).join('\n');
    };
    expect(await stored()).toContain('SECRET NOTE');
    const text = JSON.stringify(await good(t.backend.auth.exportMyData()));
    for (const held of ['SECRET LIST', 'SECRET-PIN', 'SECRET-OPENED', '"enabled":true']) expect(text).toContain(held);

    await good(t.backend.auth.deleteAccount());
    await new Promise((resolve) => setTimeout(resolve, 50));

    const left = await stored();
    for (const trace of ['SECRET', 'alex', '"enabled":true']) expect(left).not.toContain(trace);
    expect(useStore.getState().lists[listId]).toBeUndefined();
    expect(useStore.getState().trackers.pubs!.entries['the-dove']?.note).toBeUndefined();
    expect(useStore.getState().meta.films).toMatchObject({ visibility: 'private' });
    expect(useSettings.getState().reminders).toEqual(useSettings.getInitialState().reminders);
    expect(useSettings.getState().decided).toEqual([]);
    expect(useEntitlements.getState().interest).toBeNull();
    expect(useRewardsStore.getState().social).toEqual({});
    expect(useDesk.getState()).toMatchObject({ pinned: [], opened: {} });
    expect(useDraft.getState().title).toBe('');
  });
});

describe('what has been earned', () => {
  it('is read from the rewards store', async () => {
    await storeLists.ready();
    const stop = connectRewards(useStore);
    useStore.getState().tick('films', 'alien', new Date('2026-12-20T12:00:00.000Z'));
    const { level, badges } = ownRewards();
    expect(level).toBe(refreshRewards().level.level);
    expect(badges.length).toBeGreaterThan(0);
    expect(badges).toHaveLength(refreshRewards().counts.badges);
    for (const badge of badges) expect(badge.tier).toBeGreaterThan(0);
    expect(badges.find((one) => one.badgeId === 'wet-ink')!.at).toMatch(/^\d{4}-\d\d-\d\dT/);
    stop();
  });
});
