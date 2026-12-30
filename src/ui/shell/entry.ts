import type { SessionStatus } from '@/state/session';

/** Where someone without an account, or halfway through making one, belongs. */
const WELCOME = '/(onboarding)/welcome';

/** What has to be readable before agreeing to it. */
const OPEN_TO_ALL = ['settings/terms', 'settings/privacy-policy'];

/**
 * The entry guard: given who is signed in and where they are, where they should
 * be instead, or null to leave them. Used only by the root layout.
 *
 *  - Not known yet: nowhere (the splash screen is still up).
 *  - Signed out, or halfway through signing up: onboarding, whatever address
 *    they came in by. Its own layout finds the step they had got to.
 *  - Guests and members: anywhere. Onboarding hands over to the tabs by itself,
 *    so a guest may walk back into it later to make an account.
 */
export function entryFor(status: SessionStatus, segments: readonly string[]): string | null {
  if (status === 'loading' || (__DEV__ && segments[0] === 'dev')) return null;
  if (status === 'guest' || status === 'signed-in') return null;
  if (segments[0] === '(onboarding)' || OPEN_TO_ALL.includes(segments.join('/'))) return null;
  return WELCOME;
}

/**
 * Whether a screen of the root navigator may be drawn at all. The guard's
 * redirect takes a moment, and home is put in behind most links, so everything
 * that is not open to all stays undrawn until it is known that somebody is in:
 * a cover alone would leave its words in the page for anyone to read.
 */
export function mayDraw(
  status: SessionStatus,
  routeName: string,
  /** Where the app is: "settings" is one screen here, with the terms inside it. */
  segments: readonly string[],
): boolean {
  if (status === 'guest' || status === 'signed-in') return true;
  if (status === 'loading') return false;
  const inside = segments.join('/').startsWith(`${routeName}/`) ? segments : routeName.split('/');
  return entryFor(status, inside) === null;
}
