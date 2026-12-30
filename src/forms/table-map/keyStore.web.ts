import { checkKey, cleanChoices, looksLikeKey, parseChoices, WEB_NAMES, type Choices, type SaveResult } from './keyRules';

/**
 * Where the owner's Google Maps key is kept in a browser: this browser's own
 * local storage, for this site only. That is not a safe: anything running on
 * the page can read it, as it can read the key in the address of Google's
 * script the moment the map is shown. A browser key is public by nature; what
 * protects it is the restriction set on it in Google's console.
 *
 * Every touch of storage is guarded: a private window may refuse it.
 */
export { envKey, checkKey, looksLikeKey, NO_CHOICES } from './keyRules';
export type { Agreed, Choices, KeyStore, Preference, SaveResult } from './keyRules';

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function read(name: string): string | null {
  try {
    return storage()?.getItem(name) ?? null;
  } catch {
    return null;
  }
}

function write(name: string, value: string): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(name, value);
    return store.getItem(name) === value;
  } catch {
    return false;
  }
}

export async function readKey(): Promise<string | null> {
  const kept = read(WEB_NAMES.key);
  return looksLikeKey(kept) ? kept : null;
}

export async function saveKey(text: string): Promise<SaveResult> {
  const checked = checkKey(text);
  if (!checked.ok) return checked;
  return write(WEB_NAMES.key, checked.key)
    ? { ok: true }
    : { ok: false, why: 'This browser would not keep the key (a private window will not). Nothing was saved.' };
}

export async function removeKey(): Promise<void> {
  try {
    storage()?.removeItem(WEB_NAMES.key);
  } catch {
    // Nothing to remove.
  }
}

/** Forget everything kept here: the key, which map was preferred and what was said to the notice. */
export async function forget(): Promise<void> {
  for (const name of [WEB_NAMES.key, WEB_NAMES.choices]) {
    try {
      storage()?.removeItem(name);
    } catch {
      // Nothing to remove.
    }
  }
}

export async function readChoices(): Promise<Choices> {
  return parseChoices(read(WEB_NAMES.choices));
}

export async function saveChoices(choices: Choices): Promise<void> {
  write(WEB_NAMES.choices, JSON.stringify(cleanChoices(choices)));
}
