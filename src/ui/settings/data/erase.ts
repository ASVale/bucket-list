/**
 * Signing out and erasing. Everything here goes through what the session and
 * the stores already offer.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getBackend, runEraseHooks } from '@/services/backend';
import { resetOtherStores } from '@/services/backend/local/otherStores';
import type { Result } from '@/services/backend/types';
import { forgetLookups } from '@/services/lookup';
import { useLetterboxd } from '@/state/letterboxd';
import { isListKey, measureSaved } from '@/state/saving';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

import { useSheet } from '../../import/sheetStore';
import { useDraft } from '../../newlist/draft';
import { clearKitchen } from '../../recipes/kitchen';
import { CHOOSERS_KEY } from '../../together/chooserNames';
import { sweepExports } from './handOver';

const PREFIX = 'bucket-list';
/** What belongs to the account rather than to the lists on this device. */
const ACCOUNT_KEYS = ['bucket-list/backend', 'bucket-list/session', 'bucket-list/session-token'];

export async function storedKeys(): Promise<string[]> {
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX)).sort();
}

export interface StoredKey {
  key: string;
  characters: number;
}

/** Names and sizes only, never what is in them. A list's key ends in which writing of it that is. */
export async function measureStorage(): Promise<StoredKey[]> {
  const others = (await storedKeys()).filter((key) => !isListKey(key));
  const sizes = others.map(async (key) => ({ key, characters: (await AsyncStorage.getItem(key))?.length ?? 0 }));
  return [...(await Promise.all(sizes)), ...(await measureSaved())];
}

/** Delete the account and everything on the device. The entry guard then shows the welcome page. */
export async function deleteAccount(): Promise<Result<null>> {
  sweepExports();
  clearKitchen();
  return useSession.getState().deleteAccount();
}

/**
 * The same for the device alone. It needs no account and reads nothing first,
 * so it works for a guest, signed out, or when what is saved is damaged.
 */
export async function eraseDevice(): Promise<Result<null>> {
  sweepExports();
  clearKitchen();
  return useSession.getState().eraseDevice();
}

/**
 * Sign out, and either leave the lists on this device or take them off it.
 * Signing out switches reminders off and cancels those waiting.
 */
export async function signOut(lists: 'keep' | 'remove'): Promise<Result<null>> {
  // First, while there is still a page to say that it did not work.
  if (lists === 'remove') {
    // With a server the account holds a copy: not one of them goes from here before it is there.
    const { google } = getBackend().auth;
    const member = useSession.getState().status === 'signed-in';
    if (google && member && !(await google.saveAll())) return { ok: false, error: { kind: 'offline' } };
    if (!(await keptIsGone())) return { ok: false, error: { kind: 'failed' } };
  }
  const result = await useSession.getState().signOut();
  if (!result.ok) return result;
  // These go either way: a file holding the email address, other people's names
  // typed for "Choose together", a Letterboxd username, and a list nobody finished making.
  sweepExports();
  await AsyncStorage.removeItem(CHOOSERS_KEY);
  await forgetLookups();
  useLetterboxd.getState().reset();
  useDraft.getState().clear();
  clearKitchen();
  useSheet.getState().clear();
  if (lists === 'remove') {
    await eraseLists();
    // Again, for anything painted since.
    if (!(await keptIsGone())) return { ok: false, error: { kind: 'failed' } };
  }
  return result;
}

/** Artwork painted from the lists and kept for next time. */
const keptIsGone = (): Promise<boolean> => runEraseHooks().then(() => true, () => false);

/** The same as deletion, for what is on the device and not in the account. */
async function eraseLists(): Promise<void> {
  await useStore.getState().eraseAll();
  await resetOtherStores();
  const keys = (await storedKeys()).filter((key) => !ACCOUNT_KEYS.includes(key));
  await Promise.all(keys.map((key) => AsyncStorage.removeItem(key)));
}
