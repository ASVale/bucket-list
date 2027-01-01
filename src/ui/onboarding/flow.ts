/**
 * The order of sign-up, and the little it has to remember while it runs. The
 * address and the code request live in memory only: closing the app forgets
 * them, and they are dropped as soon as the code is accepted.
 */
import type { Href } from 'expo-router';
import { create } from 'zustand';

import { getBackend, type CodeRequest } from '@/services/backend';
import { useSession, type OnboardingStep } from '@/state/session';

import type { ObjectLook } from '../styles/previewData';

export type Page =
  | 'welcome' | 'age' | 'email' | 'code' | 'username' | 'avatar' | 'interests' | 'starter'
  /** With a server: instead of the two about an email address. A link from a friend opens the last. */
  | 'sign-in' | 'signed-in' | 'join';

export const HOME = '/(tabs)' as Href;
export const FRIENDS = '/friends' as Href;
/** The answer to an invitation, for somebody who has an account. */
export const ANSWER = '/friends/invitation' as Href;
export const pathTo = (page: Page) => `/(onboarding)/${page}` as Href;

/** Whether there are real accounts, made by signing in with Google and an invitation. */
export const hasServer = () => getBackend().auth.google !== undefined;
/** Where making an account begins, or signing in to one. */
export const firstPage = (): Page => (hasServer() ? 'sign-in' : 'age');

/** What the five boxes on the card stand for. */
export const boxes = () => [hasServer() ? 'Google' : 'Email', 'Name', 'Picture', 'Interests', 'Lists'] as const;

/** Which box each page fills in. */
export const BOX_OF: Record<Page, number> = {
  welcome: -1,
  'sign-in': 0,
  'signed-in': 0,
  join: 0,
  age: 0,
  email: 0,
  code: 0,
  username: 1,
  avatar: 2,
  interests: 3,
  starter: 4,
};

const PAGE_OF: Record<OnboardingStep, Page> = {
  username: 'username',
  age: 'username',
  avatar: 'avatar',
  interests: 'interests',
  starter: 'starter',
};

/** A list shown beside the card (wide screens only). */
export interface DeskThing {
  id: string;
  look: ObjectLook;
}

interface Flow {
  /** They have said they are 16 or over. Asked before the email address is, or after Google. */
  ofAge: boolean;
  /** What was typed on the email page and what came of it. */
  asked: { email: string; request: CodeRequest } | null;
  /** True from the first page after signing in until the end. */
  running: boolean;
  /** Written on the card as it is typed or tried on, before it is saved. */
  name: string | null;
  username: string | null;
  avatarId: string | null;
  interests: string[] | null;
  /** Null: the page has no lists of its own to show. */
  desk: DeskThing[] | null;
}

const EMPTY: Flow = {
  ofAge: false,
  asked: null,
  running: false,
  name: null,
  username: null,
  avatarId: null,
  interests: null,
  desk: null,
};

export const useFlow = create<Flow>()(() => EMPTY);
export const resetFlow = () => useFlow.setState(EMPTY);

/** Where someone halfway through belongs. */
export function pageToResume(): Page {
  const { nextStep } = useSession.getState();
  return nextStep ? PAGE_OF[nextStep] : 'username';
}

/**
 * Where a page should send whoever opens it, or null to let them stay. Asked
 * when a page is opened, not each time something changes: pages move on by
 * themselves, once they have shown that they worked.
 */
export function detour(page: Page): Href | null {
  const { status } = useSession.getState();
  const { asked, running, ofAge } = useFlow.getState();
  if (status === 'loading') return null;
  if (hasServer()) return serverDetour(page);
  if (page === 'sign-in' || page === 'signed-in' || page === 'join') return status === 'signed-out' ? pathTo('welcome') : HOME;
  const before = page === 'welcome' || page === 'age' || page === 'email' || page === 'code';
  if (status === 'signed-in') return running && !before ? null : HOME;
  if (status === 'onboarding') return before ? pathTo(pageToResume()) : null;
  if (!before) return pathTo(status === 'guest' ? 'age' : 'welcome');
  if ((page === 'email' || page === 'code') && !ofAge) return pathTo('age');
  return page === 'code' && !asked ? pathTo('email') : null;
}

/** The same, where signing in is with Google. These two look at who is there for themselves. */
function serverDetour(page: Page): Href | null {
  if (page === 'signed-in' || page === 'join') return null;
  const { status, profile } = useSession.getState();
  const { running, ofAge } = useFlow.getState();
  const before = page === 'welcome' || page === 'sign-in';
  const forCodes = page === 'email' || page === 'code';
  if (status === 'signed-in') return running && !before && !forCodes ? null : HOME;
  if (status !== 'onboarding') return before ? null : pathTo(status === 'guest' ? 'sign-in' : 'welcome');
  const asked = ofAge || Boolean(profile?.ageConfirmedAt);
  if (page === 'age') return asked ? pathTo(pageToResume()) : null;
  if (before || forCodes) return pathTo(asked ? pageToResume() : 'age');
  return page === 'username' && !asked ? pathTo('age') : null;
}
