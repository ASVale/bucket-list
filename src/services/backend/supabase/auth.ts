/**
 * Signing in with Google, by invitation, and the end of an account.
 *
 * There are three ways to stand: nobody, somebody Google has vouched for who has no
 * account yet, and a member. The second can do nothing at all: the database asks for a
 * finished account everywhere (migration 0017), and gives one only for an invitation.
 */
import { isAuthRetryableFetchError, type AuthError, type Session as ServerSession } from '@supabase/supabase-js';

import { PRIVACY_NOTICE_VERSION, TERMS_VERSION, validateDisplayName, validateNoticeVersion } from '@/core';

import { SERVER_SESSION_KEY } from '../local/ports';
import { invalid, need, notAllowed, Refusal } from '../local/refusal';
import type {
  AuthArea, CameBack, GoogleArea, InvitationSeen, InvitationsArea, MyInvitation, MyProfile, ProfileUpdate, Session, SignedIn, UserId,
} from '../types';
import { invitationLink, readReturn, returnAddress } from './address';
import { Ask, offline, run, within } from './ask';
import { sessionStore, type SessionStore } from './client';
import type { AuthNeeds } from './contract';
import { createDevice, type Device } from './device';
import { exported } from './exported';
import { dropInvitation, heldInvitation, holdInvitation } from './invitation';
import { iso } from './shapes';

/** Told who is a member here, once this device's lists are sorted out; null when they leave. */
type MemberListener = (userId: UserId | null) => Promise<void> | void;

/** How long signing out waits for what has not been sent yet. */
const SEND_FIRST_MS = 8000;

const finished = (profile: MyProfile) => Boolean(profile.username && profile.ageConfirmedAt);

const sessionOf = ({ user }: Pick<ServerSession, 'user'>): Session => ({
  userId: user.id,
  kind: 'account',
  email: user.email ?? null,
  startedAt: iso(user.last_sign_in_at ?? user.created_at),
});

function refusalOf(error: AuthError): Refusal {
  if (isAuthRetryableFetchError(error)) return offline();
  if (error.status === 429) return new Refusal({ kind: 'rate-limited', retryAfterMs: 60_000 });
  return new Refusal({ kind: 'failed' });
}

export class SupabaseAuth implements AuthArea {
  readonly google: GoogleArea;
  readonly invitations: InvitationsArea;

  private readonly ask: Ask;
  private readonly members = new Set<MemberListener>();
  private readonly watchers = new Set<() => void>();
  /** The member whose lists are being kept in step. */
  private member: UserId | null = null;
  /** Who was signed in when last looked at, finished or not; undefined before the first look. */
  private known: UserId | null | undefined;
  /** While the app itself is signing somebody in or out, it needs no telling. */
  private busy = 0;

  constructor(
    private readonly needs: AuthNeeds,
    private readonly device: Device = createDevice(),
    private readonly store: SessionStore = sessionStore,
  ) {
    this.ask = new Ask(needs.client);
    this.google = this.makeGoogle();
    this.invitations = this.makeInvitations();
    // Not inside the library's own call: it waits for whoever it tells.
    needs.client.auth.onAuthStateChange((event, session) => {
      setTimeout(() => void this.heard(event, session?.user.id ?? null), 0);
    });
  }

  /** Tells at once if somebody is a member already. */
  onMember(listener: MemberListener): () => void {
    this.members.add(listener);
    if (this.member) void listener(this.member);
    return () => this.members.delete(listener);
  }

  // --- Who ------------------------------------------------------------------------------

  private async session(): Promise<Session | null> {
    const { data, error } = await this.needs.client.auth.getSession();
    if (data.session) return sessionOf(data.session);
    // It has run out and cannot be renewed for want of a connection. They are still signed in.
    if (error && isAuthRetryableFetchError(error)) return this.storedSession();
    return null;
  }

  private async storedSession(): Promise<Session | null> {
    try {
      const kept = JSON.parse((await this.store.getItem(SERVER_SESSION_KEY)) ?? 'null') as ServerSession | null;
      return kept?.user ? sessionOf(kept) : null;
    } catch {
      return null;
    }
  }

  private async account(): Promise<Session> {
    const session = await this.session();
    if (!session) throw new Refusal({ kind: 'not-signed-in' });
    return session;
  }

  /** The profile, and a copy of it kept for when there is no connection. */
  private async profile(): Promise<MyProfile> {
    const profile = await this.needs.myProfile();
    // Not if they were signed out in another tab while it was being fetched.
    if (finished(profile) && this.known === profile.id) await this.device.keepProfile(profile);
    return profile;
  }

  currentSession = () => run(async () => {
    const session = await this.session();
    if (session) return session;
    const guest = await this.needs.guest.currentSession();
    if (!guest.ok) throw new Refusal(guest.error);
    return guest.value;
  });

  continueAsGuest = () => this.needs.guest.continueAsGuest();

  /** There are no codes: signing in is with Google. */
  requestEmailCode = () => run(async (): Promise<never> => { throw new Refusal({ kind: 'failed' }); });
  verifyEmailCode = () => run(async (): Promise<never> => { throw new Refusal({ kind: 'failed' }); });

  // --- Members --------------------------------------------------------------------------

  private async tell(member: UserId | null): Promise<void> {
    if (member === this.member) return;
    this.member = member;
    // Starting may take as long as it likes. Stopping is waited for: what comes next may erase.
    const told = [...this.members].map(async (listener) => listener(member));
    if (member === null) await Promise.allSettled(told);
    else told.forEach((one) => one.catch(() => {}));
  }

  /**
   * They have a finished account. Sort out what is on this device, and only then say so:
   * from that moment the lists here go to their account. Says whose are in the way, if any.
   */
  private async settle(userId: UserId): Promise<Extract<CameBack, { how: 'others-lists' }> | null> {
    const others = await this.device.others(userId);
    if (others) return { how: 'others-lists', ...others };
    const away = await this.needs.putAwayDemo();
    if (!away.ok) throw new Refusal(away.error);
    await this.device.claim(userId);
    if (this.known === userId) await this.tell(userId);
    return null;
  }

  /** Signed out by the server, or signed in or out in another tab. */
  private async heard(event: string, userId: UserId | null): Promise<void> {
    if (this.busy > 0 || this.known === undefined) return;
    if (event === 'SIGNED_OUT' && this.known) {
      this.known = null;
      await this.tell(null);
      // The tab they signed out in has said by now whether everything was sent.
      await this.device.settleAbsence();
      await this.device.keepProfile(null);
    } else if (event !== 'SIGNED_IN' || userId === this.known) return;
    this.watchers.forEach((watcher) => watcher());
  }

  private async quietly<T>(work: () => Promise<T>): Promise<T> {
    this.busy += 1;
    try {
      return await work();
    } finally {
      // After whatever the library has to say about it.
      setTimeout(() => { this.busy -= 1; }, 0);
    }
  }

  /** Forget the session here. The other devices they use stay signed in. Works without a connection. */
  private forget(): Promise<void> {
    return this.quietly(async () => {
      this.known = null;
      await within(SEND_FIRST_MS, this.needs.client.auth.signOut({ scope: 'local' }).then(() => {}, () => {}));
      // It keeps the session when it could not be renewed in time; nobody who signs out expects that.
      await this.store.removeItem(SERVER_SESSION_KEY);
      await this.device.keepProfile(null);
      this.needs.draft.clear();
    });
  }

  // --- Google ----------------------------------------------------------------------------

  /** Signed in with Google: what now? */
  private async arrive(): Promise<CameBack> {
    const session = await this.account();
    this.known = session.userId;
    const others = await this.device.others(session.userId);
    const profile = await this.profile();
    if (finished(profile)) {
      const inTheWay = await this.settle(session.userId);
      return inTheWay ?? { how: 'signed-in', signedIn: { session, profile, isNew: false } };
    }
    const code = await heldInvitation();
    if (!code || !(await this.seen(code))) {
      // Nothing Google said about them is to be left behind. Should this fail, they are told that and not the other.
      await this.ask.call('abandon_sign_up');
      await dropInvitation();
      await this.forget();
      return { how: 'not-invited' };
    }
    if (others) return { how: 'others-lists', ...others };
    return { how: 'signed-in', signedIn: { session, profile: await this.withGuest(session.userId, profile), isNew: true } };
  }

  /** To begin with: what they had chosen as a guest or in the demo, and the name they go by at Google. */
  private async withGuest(userId: UserId, profile: MyProfile): Promise<MyProfile> {
    const { client, guest, draft } = this.needs;
    const before = await guest.currentSession();
    const known = before.ok && before.value ? await guest.continueAsGuest() : null;
    const { displayName, avatarId = null, interests = [] } = known?.ok ? known.value.profile : {};
    const { data } = await client.auth.getSession();
    const atGoogle = validateDisplayName(String(data.session?.user.user_metadata.full_name ?? ''));
    const name = displayName || (atGoogle.ok ? atGoogle.value : null);
    const chosen: ProfileUpdate = {
      ...(!profile.displayName && name && { displayName: name }),
      ...(!profile.avatarId && avatarId && { avatarId }),
      ...(profile.interests.length === 0 && interests.length > 0 && { interests }),
    };
    if (Object.keys(chosen).length === 0) return profile;
    draft.add(userId, chosen);
    return { ...profile, ...chosen } as MyProfile;
  }

  /** The sign-in is still there, but is whoever it is for? The account may have been deleted elsewhere. */
  private async stillThere(): Promise<boolean> {
    const { data, error } = await this.needs.client.auth.getUser();
    if (error && isAuthRetryableFetchError(error)) throw offline();
    return Boolean(data.user);
  }

  /** Who is here, when the app starts. */
  private async whoIsHere(): Promise<SignedIn | null> {
    const session = await this.session();
    this.known = session?.userId ?? null;
    if (!session) {
      await this.tell(null);
      await this.device.settleAbsence();
      await this.device.keepProfile(null);
      return null;
    }
    let profile: MyProfile;
    try {
      profile = await this.profile();
    } catch (error) {
      if (this.known !== session.userId) return this.whoIsHere();
      const kept = await this.device.profile(session.userId);
      if (!kept || !(error instanceof Refusal) || error.error.kind !== 'offline') throw error;
      profile = kept;
    }
    if (finished(profile)) {
      const inTheWay = await this.settle(session.userId);
      // Signed out in another tab in the meantime: look again.
      if (this.known !== session.userId) return this.whoIsHere();
      if (!inTheWay) return { session, profile, isNew: false };
      // Left at the question about the other person's lists. It is asked again when they sign in.
      await this.forget();
      return null;
    }
    if (!(await this.stillThere())) {
      const left = this.member ?? session.userId;
      await this.tell(null);
      if (await this.device.profile(session.userId)) await this.device.leave(left, false);
      await this.forget();
      return null;
    }
    if (await heldInvitation()) return { session, profile: await this.withGuest(session.userId, profile), isNew: true };
    // Nothing can come of it without one, and nothing is to be left behind.
    await this.ask.call('abandon_sign_up').catch(() => {});
    await this.forget();
    return null;
  }

  private makeGoogle(): GoogleArea {
    const { client } = this.needs;
    return {
      begin: () => run(async () => {
        const code = await heldInvitation();
        // Only for the hook that turns strangers away (0017). It may be off, and this may not get through.
        if (code) {
          await this.ask.call('begin_sign_up', { p_code: code }).catch((error: unknown) => {
            if (error instanceof Refusal && error.error.kind === 'offline') throw error;
          });
        }
        const { data, error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: returnAddress(),
            // Who they are, and nothing of theirs.
            scopes: 'openid email profile',
            // Always ask which account: the device may be shared.
            queryParams: { prompt: 'select_account' },
            skipBrowserRedirect: true,
          },
        });
        if (error) throw refusalOf(error);
        if (!data.url) throw new Refusal({ kind: 'failed' });
        await this.device.leaveFor(data.url);
        return null;
      }),

      finish: (address) => run(() => this.quietly(async (): Promise<CameBack> => {
        const { code, error: wrong, about } = readReturn(address);
        if (wrong) {
          // From the hook, or from new accounts being switched off in the dashboard.
          if (/invitation_needed|signup_disabled|signups? not allowed/i.test(`${wrong} ${about}`)) return { how: 'not-invited' };
          if (/bad_oauth|flow_state|state/i.test(about)) return { how: 'lost' };
          if (wrong === 'access_denied') return { how: 'gave-up' };
          throw new Refusal({ kind: 'failed' });
        }
        if (!code) {
          // Somebody opened this page by itself, or loaded it again.
          return (await this.session()) ? this.arrive() : { how: 'lost' };
        }
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          if (isAuthRetryableFetchError(error)) throw offline();
          if (error.status === 429) throw refusalOf(error);
          return { how: 'lost' };
        }
        return this.arrive();
      })),

      carryOn: () => run(() => this.arrive()),
      here: () => run(() => this.whoIsHere()),
      onChange: (listener) => {
        this.watchers.add(listener);
        return () => this.watchers.delete(listener);
      },
      takeOffOthersLists: () => run(async () => {
        await this.device.takeOffOthers();
        return null;
      }),
      before: async () => ({
        demo: await this.needs.demoLeft(),
        others: (await this.device.others(null)) !== null,
      }),
      saveAll: async () => (await within(SEND_FIRST_MS, this.needs.sync.syncNow())) ?? false,
    };
  }

  // --- Signing up --------------------------------------------------------------------------

  confirmAgeAndTerms = () => run(async () => {
    const { userId } = await this.account();
    const { username, displayName, avatarId, interests } = this.needs.draft.get(userId);
    if (!username) throw invalid('username', 'empty');
    if (!displayName) throw invalid('displayName', 'empty');
    const code = await heldInvitation();
    try {
      const said = await this.ask.call<string>('complete_sign_up', {
        p_username: username,
        p_display_name: displayName,
        p_avatar_id: avatarId ?? null,
        p_age_confirmed: true,
        p_terms_version: TERMS_VERSION,
        p_privacy_version: PRIVACY_NOTICE_VERSION,
        p_invitation: code,
      }, 'displayName');
      if (said !== 'ok') throw invalid('username', 'taken');
    } catch (error) {
      // It was done the last time, and only the answer was lost.
      const done = error instanceof Refusal && error.error.kind === 'not-allowed' && error.error.reason === 'already-signed-up';
      if (!done) throw error;
    }
    await dropInvitation();
    this.needs.draft.clear();
    // Chosen before there was anywhere to put them. Not worth failing for: they are asked about next.
    if (interests?.length) await this.ask.call('update_profile', { p_changes: { interests } }).catch(() => {});
    const profile = await this.profile();
    if (await this.settle(userId)) throw new Refusal({ kind: 'failed' });
    return profile;
  });

  abandonSignUp = () => run(async () => {
    const session = await this.session();
    if (session) {
      if (this.member === session.userId) throw notAllowed('already-signed-up');
      await this.ask.call('abandon_sign_up');
      await this.forget();
    }
    await dropInvitation();
    this.needs.draft.clear();
    return null;
  });

  acknowledgePrivacyNotice = (version: string) => run(async () => {
    await this.account();
    await this.ask.call('acknowledge_privacy_notice', { p_privacy_version: need('privacyVersion', validateNoticeVersion(version)) });
    return this.profile();
  });

  // --- Leaving -------------------------------------------------------------------------------

  signOut = async () => {
    const session = await this.session();
    if (!session) return this.needs.guest.signOut();
    return run(async () => {
      const wasMember = this.member === session.userId;
      const saved = wasMember && (await this.google.saveAll());
      await this.tell(null);
      if (wasMember) await this.device.leave(session.userId, saved);
      await this.forget();
      await this.device.stopReminders();
      return null;
    });
  };

  deleteAccount = async () => {
    const session = await this.session();
    if (!session) return this.needs.guest.deleteAccount();
    const gone = await run(async () => {
      const { username } = await this.needs.myProfile();
      const was = this.member;
      // From here on nothing that happens to the lists on this device is sent anywhere.
      await this.tell(null);
      try {
        if (username) await this.ask.call('delete_my_account', { p_confirm_username: username });
        else if (await this.stillThere()) await this.ask.call('abandon_sign_up');
      } catch (error) {
        await this.tell(was);
        throw error;
      }
      await this.forget();
      return null;
    });
    return gone.ok ? this.needs.guest.eraseDevice() : gone;
  };

  /** This device only: the account, and what it holds, stay. */
  eraseDevice = async () => {
    await run(async () => {
      await this.tell(null);
      await this.forget();
    });
    return this.needs.guest.eraseDevice();
  };

  exportMyData = async () => {
    const session = await this.session();
    if (!session) return this.needs.guest.exportMyData();
    return run(async () => {
      const profile = await this.needs.myProfile();
      return exported(this.device, await this.ask.call('export_my_data'), profile, session);
    });
  };

  // --- Invitations ------------------------------------------------------------------------------

  private async seen(code: string): Promise<InvitationSeen | null> {
    const [row] = await this.ask.call<{ invited_by: string | null; to_group: boolean; yours: boolean }[]>('look_at_invitation', { p_code: code });
    return row ? { invitedBy: row.invited_by, toGroup: row.to_group, yours: row.yours } : null;
  }

  private makeInvitations(): InvitationsArea {
    return {
      hold: (code) => holdInvitation(code),
      held: () => heldInvitation(),
      drop: () => dropInvitation(),
      look: (code) => run(async () => {
        const seen = await this.seen(code);
        if (!seen) throw new Refusal({ kind: 'not-found' });
        return seen;
      }),
      make: (groupId) => run(async () => {
        const [made] = await this.ask.call<{ id: string; code: string; expires_at: string }[]>('make_invitation', { p_group: groupId ?? null });
        if (!made) throw new Refusal({ kind: 'failed' });
        return { id: made.id, link: invitationLink(made.code), expiresAt: iso(made.expires_at) };
      }),
      mine: () => run(async () => {
        const rows = await this.ask.call<{ id: string; group_id: string | null; group_name: string | null; created_at: string; expires_at: string }[]>('my_invitations');
        return rows.map((row): MyInvitation => ({
          id: row.id,
          group: row.group_id && row.group_name ? { id: row.group_id, name: row.group_name } : null,
          madeAt: iso(row.created_at),
          expiresAt: iso(row.expires_at),
        }));
      }),
      withdraw: (id) => run(async () => {
        await this.ask.call('withdraw_invitation', { p_id: id });
        return null;
      }),
      accept: (code) => run(async () => {
        try {
          const [done] = await this.ask.call<{ friend_id: string; group_id: string | null }[]>('accept_invitation', { p_code: code });
          if (!done) throw new Refusal({ kind: 'not-found' });
          return { friendId: done.friend_id, groupId: done.group_id };
        } catch (error) {
          // For somebody with an account, one that does not work is only one that is not there.
          if (error instanceof Refusal && error.error.kind === 'not-allowed' && error.error.reason === 'needs-invitation') {
            throw new Refusal({ kind: 'not-found' });
          }
          throw error;
        }
      }),
    };
  }
}
