import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from '@/core';

import { randomCode } from '../ports';
import { DAY, good, HOUR, join, MINUTE, nodeCrypto, refused, SECOND, setUp, signIn, type Setup } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const EMAIL = 'alex@example.com';
let t: Setup;
beforeEach(() => {
  t = setUp();
});
const request = (email = EMAIL) => t.backend.auth.requestEmailCode(email);
const verify = (code: string, email = EMAIL) => t.backend.auth.verifyEmailCode(email, code);
const code = () => t.backend.demoInbox()!.code;
const wrong = () => (code() === '000000' ? '000001' : '000000');

describe('asking for a code', () => {
  it('says honestly that it went to the demo inbox, and when it runs out', async () => {
    expect(await good(request())).toEqual({
      delivery: 'demo-inbox',
      expiresAt: '2026-12-29T12:10:00.000Z',
      resendAt: '2026-12-29T12:00:30.000Z',
    });
    expect(t.backend.demoInbox()).toMatchObject({ to: 'a•••@example.com' });
    expect(code()).toMatch(/^\d{6}$/);
  });

  it('refuses something that is not an email address', async () => {
    expect(await refused(request('alex'))).toEqual({ kind: 'invalid', fields: { email: 'malformed' } });
    expect(t.backend.demoInbox()).toBeNull();
  });

  it('makes people wait 30 seconds, then allows 5 an hour per address', async () => {
    await good(request());
    t.clock.now += 10 * SECOND;
    expect(await refused(request())).toEqual({ kind: 'rate-limited', retryAfterMs: 20 * SECOND });
    for (let i = 0; i < 4; i++) {
      t.clock.now += 30 * SECOND;
      await good(request());
    }
    t.clock.now += 30 * SECOND;
    expect(await refused(request())).toMatchObject({ kind: 'rate-limited' });
    t.clock.now += HOUR;
    await good(request());
  });

  it('limits one device to 15 an hour, whatever the address', async () => {
    for (let i = 0; i < 15; i++) await good(request(`person${i}@example.com`));
    expect(await refused(request('another@example.com'))).toMatchObject({ kind: 'rate-limited' });
  });

  it('keeps the wait after the app is reopened', async () => {
    await good(request());
    expect(await refused(t.reopen().auth.requestEmailCode(EMAIL))).toMatchObject({ kind: 'rate-limited' });
  });

  it('writes down neither the code nor the address', async () => {
    await good(request());
    expect(t.written()).not.toContain(code());
    expect(t.written()).not.toContain('alex@');
    expect(t.written()).not.toContain('example.com');
  });
});

describe('using a code', () => {
  it('creates the account the first time and finds it again later', async () => {
    const first = await signIn(t);
    expect(first).toMatchObject({ isNew: true, session: { kind: 'account', email: EMAIL } });
    expect(first.profile).toMatchObject({
      username: null, ageConfirmedAt: null, profileVisibility: 'private', shareActivity: false,
    });
    await good(t.backend.auth.signOut());
    t.clock.now += MINUTE;
    const again = await signIn(t, ' Alex@Example.com ');
    expect(again.isNew).toBe(false);
    expect(again.session.userId).toBe(first.session.userId);
  });

  it('accepts the code typed with a space or dash', async () => {
    await good(request());
    const typed = `${code().slice(0, 3)} - ${code().slice(3)}`;
    expect((await verify(typed)).ok).toBe(true);
  });

  it('works once only', async () => {
    await good(request());
    const used = code();
    await good(verify(used));
    expect(t.backend.demoInbox()).toBeNull();
    expect(await refused(verify(used))).toMatchObject({ fields: { code: 'expired-code' } });
  });

  it('stops working after ten minutes', async () => {
    await good(request());
    const late = code();
    t.clock.now += 10 * MINUTE;
    expect(t.backend.demoInbox()).toBeNull();
    expect(await refused(verify(late))).toMatchObject({ fields: { code: 'expired-code' } });
  });

  it('is replaced by a newer code', async () => {
    await good(request());
    const old = code();
    t.clock.now += 30 * SECOND;
    await good(request());
    if (old !== code()) expect(await refused(verify(old))).toMatchObject({ fields: { code: 'wrong-code' } });
    expect((await verify(code())).ok).toBe(true);
  });

  it('does not work for another address', async () => {
    await good(request());
    expect(await refused(verify(code(), 'sam@example.com'))).toMatchObject({ fields: { code: 'expired-code' } });
  });

  it('allows five wrong tries, then refuses even the right code', async () => {
    await good(request());
    for (const triesLeft of [4, 3, 2, 1]) {
      expect(await refused(verify(wrong()))).toEqual({
        kind: 'invalid', fields: { code: 'wrong-code' }, triesLeft,
      });
    }
    expect(await refused(verify(wrong()))).toMatchObject({ fields: { code: 'too-many-tries' }, triesLeft: 0 });
    expect(await refused(verify(code()))).toMatchObject({ fields: { code: 'too-many-tries' } });
  });

  it('counts tries made at the same moment, and across a reopened app', async () => {
    await good(request());
    const guesses = await Promise.all(Array.from({ length: 5 }, () => verify(wrong())));
    expect(guesses.every((guess) => !guess.ok)).toBe(true);
    const right = code();
    expect(await refused(t.reopen().auth.verifyEmailCode(EMAIL, right))).toMatchObject({
      fields: { code: 'too-many-tries' },
    });
  });

  it('stops guessing across several codes after 15 wrong in an hour', async () => {
    for (let round = 0; round < 3; round++) {
      await good(request());
      for (let i = 0; i < 5; i++) await refused(verify(wrong()));
      t.clock.now += MINUTE;
    }
    await good(request());
    expect(await refused(verify(code()))).toMatchObject({ kind: 'rate-limited' });
  });

  it('does not count a code of the wrong shape as a try', async () => {
    await good(request());
    expect(await refused(verify('12345'))).toEqual({ kind: 'invalid', fields: { code: 'malformed' } });
    expect(await refused(verify(wrong()))).toMatchObject({ triesLeft: 4 });
  });

  it('makes codes of six digits, leading zeroes included', () => {
    const zero = { ...nodeCrypto, randomBytes: () => new Uint8Array([0, 0, 0, 7]) };
    expect(randomCode(zero)).toBe('000007');
  });

  it('skips random values that would favour some codes', () => {
    const values = [[255, 255, 255, 255], [0, 1, 0, 0]];
    const crypto = { ...nodeCrypto, randomBytes: () => new Uint8Array(values.shift()!) };
    expect(randomCode(crypto)).toBe('065536');
  });
});

describe('the session', () => {
  it('survives closing the app, and holds the only copy of the address', async () => {
    const { session } = await signIn(t);
    expect(await good(t.reopen().auth.currentSession())).toEqual(session);
    expect(t.secret.value).toContain(EMAIL);
    expect(t.written()).not.toContain(EMAIL);
    const { token } = JSON.parse(t.secret.value!) as { token: string };
    expect(t.written()).not.toContain(token);
    expect(session).not.toHaveProperty('token');
  });

  it('ends on signing out, and an old token no longer works', async () => {
    await signIn(t);
    const stolen = t.secret.value;
    await good(t.backend.auth.signOut());
    expect(t.secret.value).toBeNull();
    expect(await good(t.backend.auth.currentSession())).toBeNull();
    t.secret.value = stolen;
    expect(await good(t.reopen().auth.currentSession())).toBeNull();
    expect(t.secret.value).toBeNull();
  });

  it('is not fooled by a made-up token', async () => {
    const { session } = await signIn(t);
    t.secret.value = JSON.stringify({ ...session, token: 'guess' });
    expect(await good(t.reopen().auth.currentSession())).toBeNull();
  });

  it('ignores one left behind by an earlier install', async () => {
    await signIn(t);
    t.storage.data.clear();
    expect(await good(t.reopen().auth.currentSession())).toBeNull();
  });

  it('runs out after 90 days', async () => {
    await signIn(t);
    t.clock.now += 91 * DAY;
    expect(await good(t.backend.auth.currentSession())).toBeNull();
  });
});

describe('guests', () => {
  it('can browse and shape a profile, but not reach other people', async () => {
    const { session, profile } = await good(t.backend.auth.continueAsGuest());
    expect(session).toMatchObject({ kind: 'guest', email: null });
    expect(profile.username).toBeNull();
    await good(t.backend.community.browse());
    await good(t.backend.profiles.update({ avatarId: 'fox-in-wellies', interests: ['films'] }));
    for (const attempt of [
      t.backend.friends.list(),
      t.backend.activity.friendsFeed(),
      t.backend.groups.mine(),
      t.backend.profiles.search('rachel'),
      t.backend.profiles.update({ username: 'sneaky' }),
      t.backend.comments.add({ on: 'community-list', listId: 'pubs' }, 'hello'),
      t.backend.sharing.setVisibility('pubs', 'public'),
    ]) {
      expect(await refused(attempt)).toEqual({ kind: 'not-signed-in' });
    }
  });

  it('keep their avatar and interests when they sign up', async () => {
    await good(t.backend.auth.continueAsGuest());
    await good(t.backend.profiles.update({ avatarId: 'fox-in-wellies', interests: ['films'] }));
    const { isNew, profile } = await signIn(t);
    expect(isNew).toBe(true);
    expect(profile).toMatchObject({ avatarId: 'fox-in-wellies', interests: ['films'] });
  });

  it('are the same guest when asked twice', async () => {
    const first = await good(t.backend.auth.continueAsGuest());
    const second = await good(t.backend.auth.continueAsGuest());
    expect(second).toMatchObject({ isNew: false, session: { userId: first.session.userId } });
  });
});

describe('finishing sign-up', () => {
  it('is needed before anything involving other people', async () => {
    await signIn(t);
    const unfinished = { kind: 'not-allowed', reason: 'finish-sign-up' };
    expect(await refused(t.backend.friends.list())).toEqual(unfinished);
    await good(t.backend.profiles.update({ username: 'alex_t' }));
    expect(await refused(t.backend.friends.list())).toEqual(unfinished);
    await good(t.backend.auth.confirmAgeAndTerms());
    await good(t.backend.friends.list());
  });

  it('records when the age was confirmed, once', async () => {
    await signIn(t);
    const first = await good(t.backend.auth.confirmAgeAndTerms());
    t.clock.now += DAY;
    const second = await good(t.backend.auth.confirmAgeAndTerms());
    expect(first.ageConfirmedAt).toBe('2026-12-29T12:00:00.000Z');
    expect(second.ageConfirmedAt).toBe(first.ageConfirmedAt);
  });
});

describe('what was agreed to', () => {
  const agreed = async () => (await good(t.backend.auth.exportMyData())).account.agreed;

  it('is recorded with the version and the time, once', async () => {
    await signIn(t);
    expect(await agreed()).toBeNull();
    await good(t.backend.auth.confirmAgeAndTerms());
    t.clock.now += DAY;
    await good(t.backend.auth.confirmAgeAndTerms());
    expect(await agreed()).toEqual({
      termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_NOTICE_VERSION, at: '2026-12-29T12:00:00.000Z',
    });
    // The database's limit.
    for (const version of [TERMS_VERSION, PRIVACY_NOTICE_VERSION]) expect(version.length).toBeLessThanOrEqual(40);
  });

  it('is recorded again when the wording has changed, leaving the age alone', async () => {
    await join(t);
    const key = 'bucket-list/backend';
    t.storage.data.set(key, t.storage.data.get(key)!.replaceAll(TERMS_VERSION, 'older'));
    t = { ...t, backend: t.reopen() };
    expect(await agreed()).toMatchObject({ termsVersion: 'older' });
    t.clock.now += DAY;
    const profile = await good(t.backend.auth.confirmAgeAndTerms());
    expect(await agreed()).toMatchObject({ termsVersion: TERMS_VERSION, at: '2026-12-30T12:00:00.000Z' });
    expect(profile.ageConfirmedAt).toBe('2026-12-29T12:00:00.000Z');
  });

  it('is recorded again for someone who accepted the earlier privacy notice of the same day', async () => {
    await join(t);
    const key = 'bucket-list/backend';
    const before = `"privacyVersion":"${PRIVACY_NOTICE_VERSION}"`;
    expect(t.storage.data.get(key)).toContain(before);
    t.storage.data.set(key, t.storage.data.get(key)!.replace(before, '"privacyVersion":"draft-2026-12-29"'));
    t = { ...t, backend: t.reopen() };
    t.clock.now += DAY;
    await good(t.backend.auth.confirmAgeAndTerms());
    expect(await agreed()).toMatchObject({ privacyVersion: PRIVACY_NOTICE_VERSION, at: '2026-12-30T12:00:00.000Z' });
  });

  describe('when the privacy notice changes afterwards', () => {
    const see = (version: string) => t.backend.auth.acknowledgePrivacyNotice(version);
    const NEXT = 'v1-2027-02-01';

    it('records which was seen and when, and leaves the terms alone', async () => {
      await join(t);
      t.clock.now += DAY;
      expect(await good(see(NEXT))).toMatchObject({ username: 'alex_t', privacyVersion: NEXT });
      t = { ...t, backend: t.reopen() };
      expect(await agreed()).toEqual({
        termsVersion: TERMS_VERSION, privacyVersion: NEXT,
        at: '2026-12-29T12:00:00.000Z', privacySeenAt: '2026-12-30T12:00:00.000Z',
      });
      expect((await good(t.backend.profiles.mine())).privacyVersion).toBe(NEXT);
    });

    it('keeps the first time when told twice, and never goes back to an earlier one', async () => {
      await join(t);
      await good(see(NEXT));
      const first = await agreed();
      t.clock.now += DAY;
      await good(see(NEXT));
      expect((await good(see(PRIVACY_NOTICE_VERSION))).privacyVersion).toBe(NEXT);
      expect(await agreed()).toEqual(first);
    });

    it('works on an account from before versions were kept, without making up the terms', async () => {
      await join(t);
      const key = 'bucket-list/backend';
      const state = JSON.parse(t.storage.data.get(key)!) as { accounts: { agreed?: unknown }[] };
      delete state.accounts[0]!.agreed;
      t.storage.data.set(key, JSON.stringify(state));
      t = { ...t, backend: t.reopen() };
      expect((await good(t.backend.profiles.mine())).privacyVersion).toBeNull();
      await good(see(NEXT));
      t = { ...t, backend: t.reopen() };
      expect(await agreed()).toEqual({ termsVersion: null, privacyVersion: NEXT, at: '2026-12-29T12:00:00.000Z' });
    });

    it('is refused to nobody, to a guest and before sign-up is finished', async () => {
      expect(await refused(see(NEXT))).toEqual({ kind: 'not-signed-in' });
      await good(t.backend.auth.continueAsGuest());
      expect(await refused(see(NEXT))).toEqual({ kind: 'not-signed-in' });
      await signIn(t);
      expect(await refused(see(NEXT))).toEqual({ kind: 'not-allowed', reason: 'finish-sign-up' });
    });

    it.each([['', 'empty'], ['  ', 'empty'], ['a'.repeat(41), 'too-long'], ['v1 2027', 'malformed'], ['<b>', 'malformed'], ['v1\n', 'malformed']])(
      'refuses the version %j', async (version, reason) => {
        await join(t);
        const before = await agreed();
        expect(await refused(see(version))).toEqual({ kind: 'invalid', fields: { privacyVersion: reason } });
        expect(await agreed()).toEqual(before);
      },
    );
  });

  it('goes with the account', async () => {
    await join(t);
    expect(t.written()).toContain(TERMS_VERSION);
    await good(t.backend.auth.deleteAccount());
    expect(t.written()).toBe('');
  });
});

describe('giving up part way through signing up', () => {
  interface Saved { accounts: object[]; codes: object; uses: object }
  const saved = () => JSON.parse(t.storage.data.get('bucket-list/backend')!) as Saved;

  it('leaves nothing of the person behind', async () => {
    const { session } = await signIn(t);
    await good(t.backend.profiles.update({ username: 'young_one', displayName: 'Robin' }));
    t.clock.now += MINUTE;
    await good(request());
    await good(t.backend.auth.abandonSignUp());

    expect(t.secret.value).toBeNull();
    expect(t.backend.demoInbox()).toBeNull();
    expect(await good(t.backend.auth.currentSession())).toBeNull();
    for (const trace of [session.userId, 'young_one', 'Robin']) expect(t.written()).not.toContain(trace);
    expect(saved()).toMatchObject({ accounts: [], codes: {} });
    // Only the device's own count of codes, which says nothing about who.
    expect(Object.keys(saved().uses)).toEqual(['emailCodeDevice:device']);
    expect((await signIn(t)).isNew).toBe(true);
  });

  it('keeps the lists, and other accounts on the device', async () => {
    await join(t);
    await good(t.backend.auth.signOut());
    const lists = t.lists.own.size;
    await signIn(t, 'sam@example.com');
    await good(t.backend.auth.abandonSignUp());
    expect(t.lists.own.size).toBe(lists);
    t.clock.now += MINUTE;
    expect((await signIn(t)).profile.username).toBe('alex_t');
  });

  it('is refused once sign-up is finished', async () => {
    await join(t);
    expect(await refused(t.backend.auth.abandonSignUp())).toEqual({
      kind: 'not-allowed', reason: 'already-signed-up',
    });
    expect(await good(t.backend.auth.currentSession())).not.toBeNull();
  });

  it('does nothing to a guest, or to nobody', async () => {
    await good(t.backend.auth.abandonSignUp());
    await good(t.backend.auth.continueAsGuest());
    await good(t.backend.auth.abandonSignUp());
    expect(await good(t.backend.auth.currentSession())).toMatchObject({ kind: 'guest' });
  });

  it('can be tried again if storage would not take it, before or after saving', async () => {
    await signIn(t);
    t.storage.failWrites = true;
    expect(await refused(t.backend.auth.abandonSignUp())).toEqual({ kind: 'failed' });
    t.storage.failWrites = false;
    const { clear } = t.secret;
    t.secret.clear = async () => {
      throw new Error('stuck');
    };
    expect(await refused(t.backend.auth.abandonSignUp())).toEqual({ kind: 'failed' });
    expect(saved().accounts).toEqual([]);
    t.secret.clear = clear;
    await good(t.backend.auth.abandonSignUp());
    expect(t.secret.value).toBeNull();
  });
});

describe('when things go wrong', () => {
  it('reports being offline', async () => {
    t = setUp({ isOffline: () => true });
    expect(await refused(request())).toEqual({ kind: 'offline' });
  });

  it('reports full storage without pretending it worked', async () => {
    await join(t);
    t.storage.failWrites = true;
    expect(await refused(t.backend.groups.create('Lost'))).toEqual({ kind: 'failed' });
    t.storage.failWrites = false;
    const names = (await good(t.backend.groups.mine())).map((group) => group.name);
    expect(names).not.toContain('Lost');
  });

  it('starts afresh from saved state it cannot read', async () => {
    t.storage.data.set('bucket-list/backend', '{oops');
    expect(await good(t.backend.auth.currentSession())).toBeNull();
  });
});
