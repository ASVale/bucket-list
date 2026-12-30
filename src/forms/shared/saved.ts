import type { Picture } from './picture';

/**
 * Painted sheets kept from one visit to the next, so that a form's artwork is
 * there at once the second time the app is opened instead of being painted
 * again. Only a browser has it so far (`saved.web.ts`); on a phone nothing is
 * kept and nothing here does anything.
 */
export interface Saved {
  /** The picture kept under this name, or null. Never rejects. */
  find(key: string): Promise<Picture | null>;
  /** Keep this one, when there is a quiet moment. */
  put(key: string, picture: Picture): void;
}

export const saved: Saved | null = null;

/** Throw away every kept picture: something was taken off a list, or the device is being cleared. */
export async function forgetSaved(): Promise<void> {}
