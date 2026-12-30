/** Signing in and out, and the end of an account. */
import {
  DEFAULT_PRIVACY, isEarlierVersion, maskEmail, PRIVACY_NOTICE_VERSION, TERMS_VERSION, validateEmail, validateNoticeVersion,
} from '@/core';

import type { AuthArea, SignedIn } from '../types';
import { seedDemoFriendsAndSharing } from './demoSeed';
import { invalid, need, notAllowed, Refusal, type Engine } from './engine';
import { eraseEverything, exportEverything } from './personalData';
import { randomCode, randomId } from './ports';
import { myProfile, type Account, type StoredProfile } from './state';
import type { World } from './world';

const CODE_LIFETIME = 10 * 60_000;
const CODE_TRIES = 5;
const RESEND_WAIT = 30_000;

/** The sign-in code that would have been emailed. Demo only. */
export interface DemoInbox {
  /** Partly hidden: "j•••@example.com". */
  to: string;
  code: string;
  expiresAt: string;
}

export function createAuth(engine: Engine, world: World) {
  /** In memory only: the code is never written down. */
  let inbox: DemoInbox | null = null;

  function newAccount(kind: Account['kind'], emailHash: string | null, from?: StoredProfile): Account {
    const id = engine.id(kind === 'guest' ? 'guest' : 'user');
    const account: Account = {
      id,
      kind,
      emailHash,
      tokenHash: null,
      agreed: null,
      profile: {
        id,
        username: null,
        displayName: from?.displayName ?? '',
        avatarId: from?.avatarId ?? null,
        titleId: from?.titleId ?? null,
        bio: from?.bio ?? '',
        interests: from?.interests ?? [],
        createdAt: engine.iso(),
        ageConfirmedAt: null,
        ...DEFAULT_PRIVACY,
      },
      friendships: {}, groups: [], comments: [], hidden: [], reports: [],
      saved: {}, published: [], badges: [], planned: [], welcomed: false,
    };
    engine.data.accounts.push(account);
    engine.touch();
    return account;
  }

  const onProfileChanged = (account: Account) => seedDemoFriendsAndSharing(engine, world, account);

  const area: AuthArea = {
    requestEmailCode: (input) =>
      engine.run(async () => {
        const email = need('email', validateEmail(input));
        const who = await engine.hash(email);
        engine.checkLimit('emailCode', who);
        engine.checkLimit('emailCodeDevice', 'device');
        engine.countUse('emailCode', who);
        engine.countUse('emailCodeDevice', 'device');

        const now = engine.now();
        const { codes } = engine.data;
        for (const [key, pending] of Object.entries(codes)) {
          if (pending.expiresAt <= now) delete codes[key];
        }
        const code = randomCode(engine.options.crypto);
        const salt = randomId(engine.options.crypto);
        const expiresAt = now + CODE_LIFETIME;
        codes[who] = { hash: await engine.hash(`${salt}:${code}`), salt, expiresAt, triesLeft: CODE_TRIES };
        engine.touch();

        const expires = new Date(expiresAt).toISOString();
        inbox = { to: maskEmail(email), code, expiresAt: expires };
        return {
          delivery: 'demo-inbox',
          expiresAt: expires,
          resendAt: new Date(now + RESEND_WAIT).toISOString(),
        };
      }),

    verifyEmailCode: (input, typed) =>
      engine.run(async (): Promise<SignedIn> => {
        const email = need('email', validateEmail(input));
        const code = typed.replace(/[\s-]/g, '');
        // A slip of the finger should not use up a try.
        if (!/^\d{6}$/.test(code)) throw invalid('code', 'malformed');

        const who = await engine.hash(email);
        engine.checkLimit('wrongCode', who);
        const { codes } = engine.data;
        const pending = codes[who];
        if (!pending || pending.expiresAt <= engine.now()) throw invalid('code', 'expired-code');
        if (pending.triesLeft <= 0) throw invalid('code', 'too-many-tries');

        if ((await engine.hash(`${pending.salt}:${code}`)) !== pending.hash) {
          pending.triesLeft -= 1;
          engine.countUse('wrongCode', who);
          throw new Refusal({
            kind: 'invalid',
            fields: { code: pending.triesLeft > 0 ? 'wrong-code' : 'too-many-tries' },
            triesLeft: pending.triesLeft,
          });
        }
        delete codes[who];
        delete engine.data.uses[`wrongCode:${who}`];
        inbox = null;

        const guest = await engine.account();
        const { data } = engine;
        const existing = data.accounts.find((account) => account.emailHash === who);
        const account =
          existing ?? newAccount('account', who, guest?.kind === 'guest' ? guest.profile : undefined);
        if (guest?.kind === 'guest') {
          // The guest's saved-list records carry over; the lists never moved.
          account.saved = { ...guest.saved, ...account.saved };
          data.accounts = data.accounts.filter((one) => one.id !== guest.id);
        } else if (guest && guest.id !== account.id) {
          guest.tokenHash = null;
        }
        const session = await engine.startSession(account, email);
        return { session, profile: myProfile(account), isNew: !existing };
      }),

    currentSession: () => engine.run(async () => ((await engine.account()) ? engine.session : null)),

    continueAsGuest: () =>
      engine.run(async () => {
        const current = await engine.account();
        if (current?.kind === 'guest') {
          return { session: engine.session!, profile: myProfile(current), isNew: false };
        }
        if (current) current.tokenHash = null;
        const guest = newAccount('guest', null);
        const session = await engine.startSession(guest, null);
        return { session, profile: myProfile(guest), isNew: true };
      }),

    confirmAgeAndTerms: () =>
      engine.run(async () => {
        const me = await engine.anyone();
        if (me.kind === 'guest') throw new Refusal({ kind: 'not-signed-in' });
        me.profile.ageConfirmedAt ??= engine.iso();
        if (me.agreed?.termsVersion !== TERMS_VERSION || me.agreed.privacyVersion !== PRIVACY_NOTICE_VERSION) {
          me.agreed = {
            termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_NOTICE_VERSION, at: engine.iso(),
          };
        }
        onProfileChanged(me);
        engine.touch();
        return myProfile(me);
      }),

    acknowledgePrivacyNotice: (input) =>
      engine.run(async () => {
        const me = await engine.member();
        const version = need('privacyVersion', validateNoticeVersion(input));
        const { agreed } = me;
        if (!agreed) {
          me.agreed = { termsVersion: null, privacyVersion: version, at: engine.iso() };
          engine.touch();
        } else if (version !== agreed.privacyVersion && !isEarlierVersion(version, agreed.privacyVersion)) {
          me.agreed = { ...agreed, privacyVersion: version, privacySeenAt: engine.iso() };
          engine.touch();
        }
        return myProfile(me);
      }),

    abandonSignUp: () =>
      engine.run(async () => {
        const me = await engine.account();
        if (me?.kind === 'guest') return null;
        if (me?.profile.ageConfirmedAt) throw notAllowed('already-signed-up');
        if (me) {
          const { data } = engine;
          data.accounts = data.accounts.filter((account) => account.id !== me.id);
          if (me.emailHash) delete data.codes[me.emailHash];
          for (const key of Object.keys(data.uses)) {
            // The device's own limit stays, so this is no way round the limits.
            if (key.endsWith(`:${me.id}`) || key.endsWith(`:${me.emailHash}`)) delete data.uses[key];
          }
          // Saved before the session goes: if saving fails, it can be tried again.
          await engine.save();
        }
        // Even with no account left: the last try may have stopped just here.
        await engine.endSession();
        inbox = null;
        return null;
      }),

    signOut: () =>
      engine.run(async () => {
        const me = await engine.account();
        await engine.endSession();
        // A guest has no way back in, so nothing is kept about them but the lists.
        if (me?.kind === 'guest') {
          engine.data.accounts = engine.data.accounts.filter((account) => account.id !== me.id);
        }
        inbox = null;
        await engine.options.stopReminders();
        return null;
      }),

    deleteAccount: () =>
      engine.run(async () => {
        await engine.anyone();
        await eraseEverything(engine);
        inbox = null;
        return null;
      }),

    eraseDevice: () =>
      engine.runUnread(async () => {
        await eraseEverything(engine, { evenIfDamaged: true });
        inbox = null;
        return null;
      }),

    exportMyData: () => engine.run(async () => exportEverything(engine, world, await engine.anyone())),
  };

  return {
    area,
    onProfileChanged,
    demoInbox: (): DemoInbox | null =>
      inbox && Date.parse(inbox.expiresAt) > engine.now() ? inbox : null,
  };
}
