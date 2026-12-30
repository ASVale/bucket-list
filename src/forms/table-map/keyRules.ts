import type { ProviderId } from './provider/types';

/**
 * What both key stores (`keyStore.ts` on a phone, `keyStore.web.ts` in a
 * browser) agree on: what a key looks like, what is kept beside it, and under
 * which names. No storage here, so it can be tested on its own.
 *
 * A key is never written into the repository, a log or an error: a refusal
 * says what is wrong with it without repeating it.
 */

/** Which map the person would rather have. `auto`: Google's if there is a key, else Apple's on an iPhone, else ours. */
export type Preference = 'auto' | ProviderId;

/** What the person said to the first-use notice: true yes, false no, missing not asked yet. */
export interface Agreed {
  google?: boolean;
  apple?: boolean;
}

export interface Choices {
  prefer: Preference;
  agreed: Agreed;
}

export const NO_CHOICES: Choices = { prefer: 'auto', agreed: {} };

export type SaveResult = { ok: true } | { ok: false; why: string };

/** What every key store offers. */
export interface KeyStore {
  /** The key the person saved, or null. */
  readKey(): Promise<string | null>;
  saveKey(text: string): Promise<SaveResult>;
  removeKey(): Promise<void>;
  readChoices(): Promise<Choices>;
  saveChoices(choices: Choices): Promise<void>;
}

/** A browser key from Google: "AIza" and then letters, digits, "-" and "_". They are 39 long today; a little either way is allowed for. */
const KEY = /^AIza[A-Za-z0-9_-]{26,56}$/;

export const looksLikeKey = (text: unknown): text is string => typeof text === 'string' && KEY.test(text);

/** A key ready to keep, or why not, in words that never repeat what was typed. */
export function checkKey(text: unknown): { ok: true; key: string } | { ok: false; why: string } {
  const key = typeof text === 'string' ? text.trim() : '';
  if (key === '') return { ok: false, why: 'Paste the key first.' };
  if (/\s/.test(key)) return { ok: false, why: 'A key has no spaces or line breaks in it. Copy it again, on its own.' };
  if (!key.startsWith('AIza')) return { ok: false, why: 'That does not look like a Google Maps key: they begin "AIza".' };
  if (!looksLikeKey(key)) {
    return { ok: false, why: 'That is not the right length for a Google Maps key, or has a character one never has. Copy it again.' };
  }
  return { ok: true, key };
}

const PROVIDERS: readonly Preference[] = ['auto', 'drawn', 'google', 'apple'];

/** Choices read back from storage, with anything unexpected dropped. */
export function cleanChoices(value: unknown): Choices {
  if (typeof value !== 'object' || value === null) return { prefer: 'auto', agreed: {} };
  const { prefer, agreed } = value as { prefer?: unknown; agreed?: unknown };
  const said = (typeof agreed === 'object' && agreed !== null ? agreed : {}) as Record<string, unknown>;
  const out: Choices = { prefer: PROVIDERS.includes(prefer as Preference) ? (prefer as Preference) : 'auto', agreed: {} };
  if (typeof said.google === 'boolean') out.agreed.google = said.google;
  if (typeof said.apple === 'boolean') out.agreed.apple = said.apple;
  return out;
}

export function parseChoices(text: string | null | undefined): Choices {
  if (!text) return { prefer: 'auto', agreed: {} };
  try {
    return cleanChoices(JSON.parse(text));
  } catch {
    return { prefer: 'auto', agreed: {} };
  }
}

/**
 * A key given when the app was built (`EXPO_PUBLIC_GOOGLE_MAPS_KEY`), used only
 * when the person has saved none. Anything named `EXPO_PUBLIC_` is written into
 * the app for anyone to read, which is all a browser key ever is; it must be
 * restricted in Google's console all the same.
 */
export function envKey(): string | null {
  const given = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
  const key = typeof given === 'string' ? given.trim() : '';
  return looksLikeKey(key) ? key : null;
}

/** The names things are kept under in a browser. */
export const WEB_NAMES = { key: 'bucket-list/table-map/google-key', choices: 'bucket-list/table-map/choices' } as const;
/** And on a phone, where a name may hold only letters, digits, ".", "-" and "_". */
export const PHONE_NAMES = { key: 'bucket-list.table-map.google-key', choices: 'bucket-list.table-map.choices' } as const;
