/**
 * The one way in to accounts and social features.
 *
 * Screens use the hooks in `src/state/session.ts` and `src/state/social.ts`;
 * those use `getBackend()`. Changing to a hosted service means changing the one
 * line marked below.
 */
import type { DemoInbox } from './local/auth';
import { DEMO_COMPANY } from './local/demoSeed';
import { LocalBackend } from './local/LocalBackend';
import type { Backend } from './types';

export type { DemoInbox };
export { onErase, runEraseHooks } from './local/personalData';
export { commentTargetKey, itemCommentTarget } from './targets';
export * from './types';

let backend: Backend | null = null;

export function getBackend(): Backend {
  backend ??= new LocalBackend(); // ← the line to change
  return backend;
}

/** For tests: use this backend from now on (null: make a new one when asked). */
export function setBackend(next: Backend | null): void {
  backend = next;
}

/**
 * The demo inbox, when the app runs on the on-device demo. Null with a real
 * service, so a screen can say `const inbox = demoInboxOf(getBackend())` and
 * show the strip only if there is one.
 */
export function demoInboxOf(from: Backend): (() => DemoInbox | null) | null {
  return from instanceof LocalBackend ? from.demoInbox : null;
}

/** The friends and shared lists the demo gives every new account. Null with a real service. */
export function demoCompanyOf(from: Backend): typeof DEMO_COMPANY | null {
  return from instanceof LocalBackend ? DEMO_COMPANY : null;
}
