import { INTERESTS } from '@/core';
import { LEVELS } from '@/core/rewards';
import { AVATARS, TITLES, BADGES } from '@/core/rewards/catalogue';
import { sampleCollections } from '@/data/sample';

import { bestBadges, isPublicBadge } from '../badges';
import { demoFriendsOf, demoPerson, DEXTER, FIRST_FRIENDS, JOSS, MINA, OLA, PEOPLE, PRIYA, RACHEL, TOMASZ } from '../people';
import { STATE_KEY } from '../ports';
import { DAY, good, join, MINUTE, refused, SECOND, setUp, type Setup } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let t: Setup;
beforeEach(async () => {
  t = setUp();
  await join(t);
});
const ids = (cards: { id: string }[]) => cards.map((card) => card.id);
const ESME = 'demo-esme-h';
const NELL = 'demo-nell-reads';

describe('the cast', () => {
  it('has 24 people whose details all exist in the catalogues', () => {
    expect(PEOPLE).toHaveLength(24);
    const has = (rows: readonly { id: string }[], id: string) => rows.some((row) => row.id === id);
    for (const person of PEOPLE) {
      expect(person.username).toMatch(/^[a-z0-9_]{3,20}$/);
      expect(has(AVATARS, person.avatarId)).toBe(true);
      if (person.titleId) expect(has(TITLES, person.titleId)).toBe(true);
      if (person.badgeId) expect(has(BADGES, person.badgeId)).toBe(true);
      for (const id of person.interests) expect(has(INTERESTS, id)).toBe(true);
      for (const id of Object.keys(person.lists)) expect(has(sampleCollections, id)).toBe(true);
    }
    expect(new Set(PEOPLE.map((person) => person.username)).size).toBe(24);
  });

  it('has levels and badges that exist and give no surprise away', () => {
    for (const person of PEOPLE) {
      expect(LEVELS.some(({ level }) => level === person.level)).toBe(true);
      const badges = Object.entries(person.badges);
      expect(badges.length).toBeGreaterThan(0);
      if (person.badgeId) expect(person.badges[person.badgeId]).toBeDefined();
      for (const [id, tier] of badges) {
        const badge = BADGES.find((one) => one.id === id);
        expect([id, badge?.hidden]).toEqual([id, false]);
        expect([id, tier >= 1 && tier <= badge!.tiers.length]).toEqual([id, true]);
      }
    }
  });

  it('is friends both ways, never with itself', () => {
    for (const person of PEOPLE) {
      expect(demoFriendsOf(person.id)).not.toContain(person.id);
      for (const id of demoFriendsOf(person.id)) expect(demoFriendsOf(id)).toContain(person.id);
    }
  });
});

describe('profiles', () => {
  it('checks every field before saving any', async () => {
    const error = await refused(
      t.backend.profiles.update({ username: 'rachel_m', displayName: '', bio: 'fine', interests: ['x'] }),
    );
    expect(error).toEqual({
      kind: 'invalid',
      fields: { username: 'taken', displayName: 'empty', interests: 'unknown-interest' },
    });
    expect((await good(t.backend.profiles.mine())).bio).toBe('');
  });

  it('knows which usernames are free', async () => {
    const free = (name: string) => t.backend.profiles.isUsernameAvailable(name);
    expect(await good(free('brand_new'))).toBe(true);
    expect(await good(free('Rachel_M'))).toBe(false);
    expect(await good(free('alex_t'))).toBe(true);
    expect(await refused(free('adm1n'))).toEqual({ kind: 'invalid', fields: { username: 'reserved' } });
  });

  it('keeps a username for the first account on the device that took it', async () => {
    await good(t.backend.auth.signOut());
    await join(t, 'someone_else', 'sam@example.com');
    expect(await good(t.backend.profiles.isUsernameAvailable('alex_t'))).toBe(false);
  });

  it("shows a friend's profile in full, with friends and lists in common", async () => {
    const rachel = await good(t.backend.profiles.byId(RACHEL));
    expect(rachel).toMatchObject({ standing: 'friend', access: 'full', username: 'rachel_m' });
    expect(ids(rachel.mutualFriends)).toEqual([PRIYA]);
    expect(rachel.lists.find((list) => list.listId === 'pubs')).toMatchObject({
      inCommon: true, itemCount: 40, doneCount: 18,
      wording: sampleCollections.find((list) => list.id === 'pubs')!.wording,
    });
  });

  it('shows only the card of someone who keeps to friends', async () => {
    const mina = await good(t.backend.profiles.byId(MINA));
    expect(mina).toMatchObject({ access: 'card', bio: '', interests: [], createdAt: null, lists: [], mutualFriends: [] });
  });

  it('shows a public profile, but only its public lists, to a stranger', async () => {
    const dexter = await good(t.backend.profiles.byUsername('@Dexter_Lines'));
    expect(dexter.access).toBe('full');
    expect(dexter.lists.map((list) => list.listId)).toEqual(['countries']);
  });

  it('shows level and best badges with a full profile, and not with a card', async () => {
    const rachel = await good(t.backend.profiles.byId(RACHEL));
    expect(rachel.level).toBe(8);
    expect(rachel.badges!.map(({ badgeId, tier }) => [badgeId, tier])).toEqual([
      ['every-kind-of-wet', 1], ['stub-collector', 2], ['the-critic', 2], ['round-the-houses', 1],
    ]);
    expect(await good(t.backend.profiles.byId(RACHEL))).toEqual(rachel);
    expect((await good(t.backend.profiles.byId(DEXTER))).badges).toHaveLength(4);

    await good(t.backend.friends.block(RACHEL));
    for (const id of [MINA, ESME, RACHEL]) {
      const card = await good(t.backend.profiles.byId(id));
      expect(card.access).toBe('card');
      expect(card).not.toHaveProperty('level');
      expect(card).not.toHaveProperty('badges');
    }
  });

  it('dates a badge the same on the profile as in the feed', async () => {
    const { items } = await good(t.backend.activity.friendsFeed({ limit: 50 }));
    const news = items.find((one) => one.kind === 'badge' && one.person.id === RACHEL)!;
    const { badges } = await good(t.backend.profiles.byId(RACHEL));
    expect(badges!.find((one) => one.badgeId === 'stub-collector')!.at).toBe(news.at);
  });

  it('leaves the dates off for someone who keeps activity to themselves', async () => {
    await good(t.backend.friends.sendRequest('demo-theo-plays'));
    t.clock.now += MINUTE;
    const theo = await good(t.backend.profiles.byId('demo-theo-plays'));
    expect(theo).toMatchObject({ access: 'full', level: 4 });
    expect(theo.badges).toHaveLength(4);
    for (const badge of theo.badges!) expect(badge).not.toHaveProperty('at');
  });

  it('takes my own from what I have earned, the best few and nothing hidden', async () => {
    const at = '2026-12-01T09:00:00.000Z';
    const mine = setUp({
      rewards: () => ({
        level: 6,
        badges: [
          { badgeId: 'wet-ink', tier: 1 }, { badgeId: 'midnight-oil', tier: 1 },
          { badgeId: 'well-stamped', tier: 2 }, { badgeId: 'passport-control', tier: 4, at },
          { badgeId: 'the-regular', tier: 3 }, { badgeId: 'side-b', tier: 1 }, { badgeId: 'retired', tier: 1 },
        ],
      }),
    });
    const id = await join(mine);
    const me = await good(mine.backend.profiles.byId(id));
    expect(me).toMatchObject({ access: 'full', level: 6 });
    expect(me.badges).toEqual([
      { badgeId: 'passport-control', tier: 4, at }, { badgeId: 'the-regular', tier: 3 },
      { badgeId: 'well-stamped', tier: 2 }, { badgeId: 'wet-ink', tier: 1 },
    ]);
  });

  it('keeps to me that people took copies of my lists', () => {
    expect(bestBadges([{ badgeId: 'passed-around', tier: 3 }, { badgeId: 'wet-ink', tier: 1 }])).toEqual([
      { badgeId: 'wet-ink', tier: 1 },
    ]);
    for (const person of PEOPLE) {
      expect(Object.keys(person.badges).concat(person.badgeId ?? []).filter((id) => !isPublicBadge(id))).toEqual([]);
    }
  });

  it('never shows a tier that does not exist', () => {
    expect(bestBadges([{ badgeId: 'wet-ink', tier: 0 }, { badgeId: 'wet-ink', tier: 9 }])).toEqual([]);
  });

  it('finds people by the start of a username; private ones only by all of it', async () => {
    const search = async (text: string) => (await good(t.backend.profiles.search(text))).map((p) => p.username);
    expect(await search('ma')).toEqual(['marcus_eats']);
    expect(await search('m')).toEqual([]);
    expect(await search('esme')).toEqual([]);
    expect(await search('esme_h')).toEqual(['esme_h']);
    expect(await good(t.backend.profiles.byId(ESME))).toMatchObject({ access: 'card', lists: [] });
  });

  it('limits searching to 60 a minute', async () => {
    for (let i = 0; i < 60; i++) await good(t.backend.profiles.search('ra'));
    expect(await refused(t.backend.profiles.search('ra'))).toMatchObject({ kind: 'rate-limited' });
  });
});

describe('friend requests', () => {
  it('start with a few friends, and two more people ask', async () => {
    expect(ids(await good(t.backend.friends.list())).sort()).toEqual([...FIRST_FRIENDS].sort());
    t.clock.now += 3 * MINUTE;
    const { received } = await good(t.backend.friends.requests());
    expect(received.map((request) => request.person.id)).toEqual([DEXTER, MINA]);
    expect(await good(t.backend.friends.accept(MINA))).toBe('friend');
    expect(await good(t.backend.friends.decline(DEXTER))).toBe('none');
    expect(ids(await good(t.backend.friends.list()))).toContain(MINA);
    expect((await good(t.backend.friends.requests())).received).toEqual([]);
  });

  it('are accepted soon by some, later by others and never by the rest', async () => {
    for (const id of [OLA, NELL, ESME]) {
      expect(await good(t.backend.friends.sendRequest(id))).toBe('request-sent');
    }
    const sent = async () => (await good(t.backend.friends.requests())).sent.map((r) => r.person.id).sort();
    expect(await sent()).toEqual([ESME, NELL, OLA].sort());
    t.clock.now += 15 * SECOND;
    expect(await sent()).toEqual([ESME, NELL]);
    t.clock.now += 31 * MINUTE;
    expect(await sent()).toEqual([ESME]);
    t.clock.now += 30 * DAY;
    expect(await sent()).toEqual([ESME]);
  });

  it('are answered after the app has been closed and opened', async () => {
    await good(t.backend.friends.sendRequest(OLA));
    t.clock.now += MINUTE;
    expect(ids(await good(t.reopen().friends.list()))).toContain(OLA);
  });

  it('are not accepted once cancelled', async () => {
    await good(t.backend.friends.sendRequest(OLA));
    expect(await good(t.backend.friends.cancelRequest(OLA))).toBe('none');
    t.clock.now += DAY;
    expect(ids(await good(t.backend.friends.list()))).not.toContain(OLA);
  });

  it('refuse what makes no sense', async () => {
    const reason = async (attempt: Parameters<typeof refused>[0]) => {
      const error = await refused(attempt);
      return error.kind === 'not-allowed' ? error.reason : error.kind;
    };
    const { friends, auth } = t.backend;
    const me = (await good(auth.currentSession()))!.userId;
    expect(await reason(friends.sendRequest(RACHEL))).toBe('already-friends');
    expect(await reason(friends.sendRequest(me))).toBe('yourself');
    expect(await reason(friends.sendRequest('nobody'))).toBe('not-found');
    expect(await reason(friends.accept(OLA))).toBe('no-request');
    expect(await reason(friends.remove(OLA))).toBe('not-friends');
  });

  it('are limited to 20 a day', async () => {
    let { friends } = t.backend;
    for (let i = 0; i < 20; i++) {
      await good(friends.sendRequest(ESME));
      await good(friends.cancelRequest(ESME));
      // The wait before asking the same person again is a rule of its own.
      const state = JSON.parse(t.storage.data.get(STATE_KEY)!) as { accounts: { tookBack: unknown }[] };
      for (const account of state.accounts) account.tookBack = [];
      t.storage.data.set(STATE_KEY, JSON.stringify(state));
      ({ friends } = t.reopen());
    }
    expect(await refused(friends.sendRequest(ESME))).toMatchObject({ kind: 'rate-limited' });
    t.clock.now += DAY + 1;
    await good(friends.sendRequest(ESME));
  });
});

describe('blocking', () => {
  it('hides the person everywhere, and unblocking does not bring the friendship back', async () => {
    const { friends, profiles, sharing, activity, comments } = t.backend;
    expect(await good(friends.block(TOMASZ))).toBe('blocked-by-you');
    expect(ids(await good(friends.list()))).not.toContain(TOMASZ);
    expect(ids(await good(friends.blocked()))).toEqual([TOMASZ]);
    expect(await good(profiles.search('tomasz_goes'))).toEqual([]);
    expect(await good(profiles.byId(TOMASZ))).toMatchObject({ access: 'card', standing: 'blocked-by-you', bio: '', lists: [] });
    // Even a list he shows to everyone.
    expect(await refused(sharing.friendProgress(TOMASZ, 'grounds'))).toEqual({ kind: 'not-found' });
    const feed = await good(activity.friendsFeed({ limit: 50 }));
    expect(feed.items.some((one) => one.person.id === TOMASZ)).toBe(false);
    const said = await good(comments.list({ on: 'community-list', listId: 'grounds' }));
    expect(said.items.some((one) => one.author.id === TOMASZ)).toBe(false);
    expect(said.items.length).toBeGreaterThan(0);
    expect(await refused(friends.sendRequest(TOMASZ))).toEqual({ kind: 'not-allowed', reason: 'you-blocked-them' });

    expect(await good(friends.unblock(TOMASZ))).toBe('none');
    expect(await good(friends.blocked())).toEqual([]);
  });

  it('stops a request that was on its way', async () => {
    await good(t.backend.friends.block(MINA));
    t.clock.now += DAY;
    expect((await good(t.backend.friends.requests())).received.map((r) => r.person.id)).toEqual([DEXTER]);
  });

  it('shows a blocked group member as nobody in particular', async () => {
    await good(t.backend.friends.block(RACHEL));
    const progress = await good(t.backend.sharing.groupProgress('group-rachel', 'films'));
    expect(progress.tally).toHaveLength(1);
    expect(Object.values(progress.ticks).some((tick) => tick.by === null)).toBe(true);
    expect(JSON.stringify(progress)).not.toContain('rachel_m');
  });
});

describe('suggestions', () => {
  it('says why, and leaves out friends, private people and anyone already asked', async () => {
    await good(t.backend.profiles.update({ interests: ['pubs'] }));
    const suggestions = await good(t.backend.friends.suggestions());
    const joss = suggestions.find((one) => one.person.id === JOSS)!;
    expect(joss.sharedInterests).toEqual(['pubs']);
    expect(ids(joss.mutualFriends).sort()).toEqual([PRIYA, TOMASZ].sort());
    expect(joss.mutualUnnamed).toBe(false);
    // Whoever shows the rest of their profile to friends only is suggested without saying who the friend in common is.
    const unnamed = suggestions.filter((one) => demoPerson(one.person.id)!.profileVisibility === 'friends');
    expect(unnamed.length).toBeGreaterThan(0);
    for (const one of unnamed) expect(one).toMatchObject({ mutualFriends: [], mutualUnnamed: true, sharedInterests: [] });
    // Bea likes gardening but shows that to friends only.
    await good(t.backend.profiles.update({ interests: ['gardening'] }));
    const bea = (await good(t.backend.friends.suggestions())).find((one) => one.person.id === 'demo-bea-and-beans');
    expect(bea).toBeUndefined();
    const suggested = suggestions.map((one) => one.person.id);
    expect(suggested).not.toContain(RACHEL);
    for (const id of suggested) expect(demoPerson(id)!.profileVisibility).not.toBe('private');
    await good(t.backend.friends.sendRequest(JOSS));
    expect((await good(t.backend.friends.suggestions())).map((one) => one.person.id)).not.toContain(JOSS);
  });
});

describe('reports', () => {
  it('are kept once, hide what was reported, and cannot be about yourself', async () => {
    const { moderation, comments, community } = t.backend;
    const target = { on: 'community-list', listId: 'pubs' } as const;
    const [first] = (await good(comments.list(target))).items;
    await good(comments.report(first!.id, 'unkind', 'details'));
    await good(moderation.report({ type: 'comment', id: first!.id }, 'spam'));
    expect((await good(comments.list(target))).items.map((c) => c.id)).not.toContain(first!.id);
    await good(moderation.report({ type: 'community-list', id: 'swims' }, 'dangerous'));
    expect(await refused(community.get('swims'))).toEqual({ kind: 'not-found' });
    const mine = await good(comments.add(target, 'Mine'));
    expect(await refused(moderation.report({ type: 'comment', id: mine.id }, 'spam'))).toEqual({
      kind: 'not-allowed', reason: 'your-own',
    });
    expect(await refused(moderation.report({ type: 'user', id: 'nobody' }, 'spam'))).toEqual({ kind: 'not-found' });
    expect((await good(t.backend.auth.exportMyData())).reports).toHaveLength(2);
  });
});

describe('subscribing', () => {
  it('tells a listening screen when something happens by itself', async () => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
    try {
      const listener = jest.fn();
      const stop = t.backend.subscribe(listener);
      await good(t.backend.friends.sendRequest(OLA));
      t.clock.now += 12 * SECOND;
      await jest.advanceTimersByTimeAsync(12 * SECOND);
      expect(listener).toHaveBeenCalledWith(['friends', 'activity']);
      stop();
      listener.mockClear();
      t.clock.now += DAY;
      await jest.advanceTimersByTimeAsync(DAY);
      expect(listener).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
