import * as SecureStore from 'expo-secure-store';

import { checkKey, looksLikeKey, parseChoices, cleanChoices, type Choices, type SaveResult } from './keyRules';

/**
 * Where the owner's Google Maps key is kept on a phone: the keychain on an
 * iPhone, the Keystore-encrypted preferences on Android, through
 * `expo-secure-store`. Which map they prefer and what they said to the
 * first-use notice are kept beside it (they are not secret, but one place is
 * simpler than two).
 *
 * In a browser `keyStore.web.ts` is used instead. Both are the `KeyStore` of
 * `keyRules.ts`. Nothing here ever throws: a store that cannot be read is an
 * empty one, and a key that cannot be saved says so.
 *
 * An iPhone keeps keychain entries when an app is deleted and put back, so a
 * key may still be there after a reinstall. "Remove" is the way to be rid of it.
 * It is readable only while the phone is unlocked, and never goes into a backup
 * or to another phone.
 */
export { envKey, checkKey, looksLikeKey, NO_CHOICES } from './keyRules';
export type { Agreed, Choices, KeyStore, Preference, SaveResult } from './keyRules';

/**
 * The names in the keychain, written out here so that the check of everything the app stores
 * (`storedKeys.test.ts`) finds them beside the calls that use them. The same as `PHONE_NAMES` in `keyRules.ts`.
 */
const PHONE_NAMES = { key: 'bucket-list.table-map.google-key', choices: 'bucket-list.table-map.choices' } as const;

export async function readKey(): Promise<string | null> {
  try {
    const kept = await SecureStore.getItemAsync(PHONE_NAMES.key);
    return looksLikeKey(kept) ? kept : null;
  } catch {
    return null;
  }
}

export async function saveKey(text: string): Promise<SaveResult> {
  const checked = checkKey(text);
  if (!checked.ok) return checked;
  try {
    await SecureStore.setItemAsync(PHONE_NAMES.key, checked.key, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return { ok: true };
  } catch {
    return { ok: false, why: 'This device would not keep the key. Nothing was saved.' };
  }
}

export async function removeKey(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(PHONE_NAMES.key);
  } catch {
    // Nothing to remove, or nothing that can be done about it here.
  }
}

/**
 * Forget everything kept here: the key, which map was preferred and what was
 * said to the notice. Called when the account is deleted or the device is
 * cleared (`src/services/backend/local/otherStores.ts`): nothing else can
 * reach the keychain, which outlives the app's own storage.
 */
export async function forget(): Promise<void> {
  for (const name of [PHONE_NAMES.key, PHONE_NAMES.choices]) {
    try {
      await SecureStore.deleteItemAsync(name);
    } catch {
      // Nothing there, or a keychain that will not open: there is nothing more to try.
    }
  }
}

export async function readChoices(): Promise<Choices> {
  try {
    return parseChoices(await SecureStore.getItemAsync(PHONE_NAMES.choices));
  } catch {
    return parseChoices(null);
  }
}

export async function saveChoices(choices: Choices): Promise<void> {
  try {
    await SecureStore.setItemAsync(PHONE_NAMES.choices, JSON.stringify(cleanChoices(choices)));
  } catch {
    // They will be asked again next time, which is the safe way to forget.
  }
}
