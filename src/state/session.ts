/**
 * Who is using the app, and how far through signing up they are.
 *
 * Call `useSession.getState().start()` once at start-up. Every action returns
 * the backend's `Result`, so a screen can show what went wrong beside the field
 * it belongs to. Nothing personal is saved here: the session itself is in
 * secure storage, behind the backend.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isNoticeNews, PRIVACY_NOTICE_VERSION } from '@/core';
import { getBackend } from '@/services/backend';
import { socialCache } from '@/services/backend/cache';
import type {
  BackendError,
  CameBack,
  ChangeTopic,
  CodeRequest,
  DataExport,
  MyProfile,
  ProfileUpdate,
  Result,
  Session,
  SignedIn,
} from '@/services/backend/types';

export const SESSION_STORAGE_KEY = 'bucket-list/session';
/** Bump when the saved shape changes, and teach `migrate` the step. */
const SESSION_VERSION = 1;

/** In the order they are asked. Only the first two are required. */
export const ONBOARDING_STEPS = ['username', 'age', 'avatar', 'interests', 'starter'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
/** Steps that can be passed over. */
export type OptionalStep = Exclude<OnboardingStep, 'username' | 'age'>;

export type SessionStatus =
  /** Not known yet: show the splash screen. */
  | 'loading'
  | 'signed-out'
  /** Using the app without an account. */
  | 'guest'
  /** Has an account, but `nextStep` is still to do. */
  | 'onboarding'
  | 'signed-in';

interface Saved {
  /** Optional steps this new account has done or passed over. */
  passed: { userId: string; steps: OptionalStep[] } | null;
}

interface SessionState extends Saved {
  status: SessionStatus;
  session: Session | null;
  profile: MyProfile | null;
  /** Which onboarding steps are complete. All true once signed in. */
  onboarding: Record<OnboardingStep, boolean>;
  /** The next step to show, while `status` is `onboarding`. */
  nextStep: OnboardingStep | null;
  /** Signed in, and the privacy notice has changed since they last saw it. */
  noticeChanged: boolean;
  /** Why `start` could not finish; `status` stays `loading`. Offer to try again. */
  startError: BackendError | null;

  /** Find out who is signed in. Safe to call again. */
  start(): Promise<void>;
  requestCode(email: string): Promise<Result<CodeRequest>>;
  verifyCode(email: string, code: string): Promise<Result<SignedIn>>;
  continueAsGuest(): Promise<Result<SignedIn>>;

  // With a server behind the app, instead of the two about codes. Without one they fail.
  /** Leave for Google's page. */
  goToGoogle(): Promise<Result<null>>;
  /** Back from it, with the address they came back to; null to look again after putting something right. */
  backFromGoogle(address: string | null): Promise<Result<CameBack>>;

  // Onboarding, a step at a time. Avatar and interests also work for guests.
  chooseUsername(username: string, displayName: string): Promise<Result<MyProfile>>;
  /** Only when the person says they are 16 or over and accepts the terms. */
  confirmAge(): Promise<Result<MyProfile>>;
  /**
   * "I'm under 16", or any other way of giving up part way: the unfinished
   * account and its email address go at once. `status` is then `signed-out`;
   * call `continueAsGuest` next if they want to carry on without one.
   */
  abandonSignUp(): Promise<Result<null>>;
  chooseAvatar(avatarId: string): Promise<Result<MyProfile>>;
  chooseInterests(interests: string[]): Promise<Result<MyProfile>>;
  /** Pass over an optional step, or finish the last one (`starter`). */
  finishStep(step: OptionalStep): void;

  updateProfile(changes: ProfileUpdate): Promise<Result<MyProfile>>;
  /** "I've seen it": records the privacy notice shown now. */
  acknowledgeNotice(): Promise<Result<MyProfile>>;
  exportData(): Promise<Result<DataExport>>;
  /** The lists stay on the device. Reminders are switched off. */
  signOut(): Promise<Result<null>>;
  /** Erases everything, lists included. Confirm first: it cannot be undone. */
  deleteAccount(): Promise<Result<null>>;
  /**
   * The same, for when nobody is signed in or what is saved is damaged. It needs
   * no account, so it can be offered on every settings page. Confirm first.
   */
  eraseDevice(): Promise<Result<null>>;
}

const OPTIONAL: OptionalStep[] = ['avatar', 'interests', 'starter'];

const NO_GOOGLE = { ok: false, error: { kind: 'failed' } } as const;

/** Work out where someone stands from what is known about them. */
function placeOf(
  session: Session | null,
  profile: MyProfile | null,
  passed: Saved['passed'],
): Pick<SessionState, 'status' | 'onboarding' | 'nextStep'> {
  const required = {
    username: Boolean(profile?.username),
    age: Boolean(profile?.ageConfirmedAt),
  };
  // Nothing recorded for this account: it was finished before (perhaps on
  // another device), so the optional steps are not asked again.
  const steps =
    passed && passed.userId === session?.userId
      ? passed.steps
      : required.username && required.age ? OPTIONAL : [];
  const onboarding = {
    ...required,
    avatar: steps.includes('avatar'),
    interests: steps.includes('interests'),
    starter: steps.includes('starter'),
  };
  if (!session || !profile) return { status: 'signed-out', onboarding, nextStep: null };
  if (session.kind === 'guest') return { status: 'guest', onboarding, nextStep: null };
  const nextStep = ONBOARDING_STEPS.find((step) => !onboarding[step]) ?? null;
  return { status: nextStep ? 'onboarding' : 'signed-in', onboarding, nextStep };
}

/** What to reload when other people do something. */
const TOPIC_KEYS: Record<ChangeTopic, string[]> = {
  friends: ['friends/', 'profile/', 'sharing/'],
  groups: ['groups/'],
  comments: ['comments/'],
  activity: ['feed/'],
};

/** Hears once, for as long as the app is open, of being signed out or in by something else. */
let watching = false;
let stopListening: (() => void) | null = null;

/** Hear about other people's doings only while somebody is signed in. */
function listen(on: boolean): void {
  if (!on) {
    stopListening?.();
    stopListening = null;
  } else {
    stopListening ??= getBackend().subscribe((topics) => {
      for (const topic of topics) TOPIC_KEYS[topic].forEach((prefix) => socialCache.invalidate(prefix));
    });
  }
}

export const useSession = create<SessionState>()(
  persist(
    (set, get) => {
      const place = (
        session: Session | null,
        profile: MyProfile | null,
        passed: Saved['passed'] = get().passed,
      ) => {
        if (session?.userId !== get().session?.userId) {
          // What one person saw must never be shown to the next.
          socialCache.clear();
        }
        const standing = placeOf(session, profile, passed);
        const noticeChanged = standing.status === 'signed-in' && isNoticeNews(profile?.privacyVersion ?? null);
        set({ session, profile, passed, startError: null, ...standing, noticeChanged });
        listen(session?.kind === 'account');
      };

      const arrived = ({ session, profile, isNew }: SignedIn) => {
        // Coming from guest mode, these have been chosen already.
        const steps: OptionalStep[] = [
          ...(profile.avatarId ? (['avatar'] as const) : []),
          ...(profile.interests.length > 0 ? (['interests'] as const) : []),
        ];
        place(session, profile, isNew ? { userId: session.userId, steps } : get().passed);
      };

      const pass = (step: OptionalStep) => {
        const { session, profile, passed } = get();
        if (!session) return;
        const steps = passed?.userId === session.userId ? passed.steps : [];
        if (!steps.includes(step)) {
          place(session, profile, { userId: session.userId, steps: [...steps, step] });
        }
      };

      const keep = (result: Result<MyProfile>): Result<MyProfile> => {
        if (result.ok) {
          const before = get().profile;
          place(get().session, result.value);
          socialCache.invalidate('profile/');
          // Your own face and title also stand beside what you said and ticked.
          if (before?.avatarId !== result.value.avatarId || before?.titleId !== result.value.titleId) {
            ['groups/', 'comments/'].forEach((prefix) => socialCache.invalidate(prefix));
          }
        }
        return result;
      };

      return {
        status: 'loading',
        session: null,
        profile: null,
        passed: null,
        startError: null,
        ...{ onboarding: placeOf(null, null, null).onboarding, nextStep: null },
        noticeChanged: false,

        start: async () => {
          if (!(await hydrated())) {
            set({ startError: { kind: 'failed' } });
            return;
          }
          const { auth, profiles } = getBackend();
          if (auth.google) {
            if (!watching) {
              watching = true;
              auth.google.onChange(() => void get().start());
            }
            const here = await auth.google.here();
            if (!here.ok) {
              set({ startError: here.error });
              return;
            }
            if (here.value) {
              place(here.value.session, here.value.profile);
              return;
            }
          }
          // Asked together: waiting for one and then the other shows at start-up.
          const [session, profile] = await Promise.all([auth.currentSession(), profiles.mine()]);
          if (!session.ok) {
            set({ startError: session.error });
            return;
          }
          if (!session.value) {
            place(null, null);
            return;
          }
          if (profile.ok) place(session.value, profile.value);
          else set({ startError: profile.error });
        },

        requestCode: (email) => getBackend().auth.requestEmailCode(email),

        verifyCode: async (email, code) => {
          const result = await getBackend().auth.verifyEmailCode(email, code);
          if (result.ok) arrived(result.value);
          return result;
        },

        goToGoogle: async () => (await getBackend().auth.google?.begin()) ?? NO_GOOGLE,
        backFromGoogle: async (address) => {
          const { google } = getBackend().auth;
          if (!google) return NO_GOOGLE;
          const result = await (address === null ? google.carryOn() : google.finish(address));
          if (result.ok && result.value.how === 'signed-in') arrived(result.value.signedIn);
          return result;
        },

        continueAsGuest: async () => {
          const result = await getBackend().auth.continueAsGuest();
          if (result.ok) place(result.value.session, result.value.profile);
          return result;
        },

        chooseUsername: async (username, displayName) =>
          keep(await getBackend().profiles.update({ username, displayName })),
        confirmAge: async () => {
          const result = await getBackend().auth.confirmAgeAndTerms();
          const { session, profile } = get();
          if (!result.ok && result.error.kind === 'invalid' && result.error.fields.username && profile) {
            // A server takes the name only now, and somebody has it: it is still to be chosen.
            place(session, { ...profile, username: null });
          }
          return keep(result);
        },
        abandonSignUp: async () => {
          const result = await getBackend().auth.abandonSignUp();
          // Someone using the app as a guest has nothing to abandon, and stays one.
          if (result.ok && get().session?.kind !== 'guest') place(null, null, null);
          return result;
        },
        chooseAvatar: async (avatarId) => {
          const result = keep(await getBackend().profiles.update({ avatarId }));
          if (result.ok && get().status === 'onboarding') pass('avatar');
          return result;
        },
        chooseInterests: async (interests) => {
          const result = keep(await getBackend().profiles.update({ interests }));
          if (result.ok && get().status === 'onboarding') pass('interests');
          return result;
        },
        finishStep: (step) => {
          if (get().status === 'onboarding') pass(step);
        },

        updateProfile: async (changes) => keep(await getBackend().profiles.update(changes)),
        acknowledgeNotice: async () =>
          keep(await getBackend().auth.acknowledgePrivacyNotice(PRIVACY_NOTICE_VERSION)),
        exportData: () => getBackend().auth.exportMyData(),

        signOut: async () => {
          const result = await getBackend().auth.signOut();
          if (result.ok) place(null, null);
          return result;
        },
        deleteAccount: async () => {
          const result = await getBackend().auth.deleteAccount();
          if (result.ok) {
            place(null, null, null);
            useSession.persist.clearStorage();
          }
          return result;
        },
        eraseDevice: async () => {
          const result = await getBackend().auth.eraseDevice();
          if (result.ok) {
            place(null, null, null);
            useSession.persist.clearStorage();
          }
          return result;
        },
      };
    },
    {
      name: SESSION_STORAGE_KEY,
      version: SESSION_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ passed }): Saved => ({ passed }),
      // Version 1 is the first. Later versions change the saved shape here.
      migrate: (saved) => saved as Saved,
      merge: (saved, current) => {
        const passed = (saved as Partial<Saved> | undefined)?.passed;
        const sound = typeof passed?.userId === 'string' && Array.isArray(passed.steps);
        return { ...current, passed: sound ? passed : null };
      },
    },
  ),
);

/**
 * Whether what was saved here could be read. A read that fails never reports that
 * it has finished, so this makes one of its own instead of waiting for the first.
 */
async function hydrated(): Promise<boolean> {
  if (!useSession.persist.hasHydrated()) await useSession.persist.rehydrate();
  return useSession.persist.hasHydrated();
}
