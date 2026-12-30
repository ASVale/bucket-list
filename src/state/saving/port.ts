/**
 * The device's own storage, as `keeper.ts` uses it, and what is known about its
 * limits. Read in the installed @react-native-async-storage/async-storage 2.2.0:
 *
 *  - Android, `ReactDatabaseSupplier.java`: a SQLite table with a limit on the
 *    whole of it (`setMaximumSize`), 6 MB unless the Gradle property
 *    `AsyncStorage_db_size_in_MB` says otherwise (`android/config.gradle`).
 *    `plugins/withStorageRoom.js` sets it to `ANDROID_ROOM`. `multiSet` and
 *    `multiRemove` are one transaction each (`AsyncStorageModule.java`).
 *  - Android, one value: written at any length, but read through a `Cursor`
 *    (`multiGet`, `cursor.getString(1)`), whose window holds 2 MB. A longer row
 *    is saved without complaint and can never be read again. The library's own
 *    documentation (Limits: "Per-entry is limited by a size of a WindowCursor")
 *    says the same. So: `MOST_IN_VALUE` in `records.ts`.
 *  - iOS, `ios/RNCAsyncStorage.mm`: up to 1,024 characters
 *    (`RCTInlineValueThreshold`) inside `manifest.json`, longer ones in a file
 *    each, all written with `atomically:YES`. No limit but the disk. A value
 *    that shrinks under 1,024 has its file removed before the manifest is
 *    written, so writing over a key is not safe there: hence a new key each time.
 *  - Web, `src/AsyncStorage.ts`: `window.localStorage`, one origin's worth of
 *    which is about 5 million characters in Chrome, for everything the app keeps.
 *    Over that, `setItem` throws. Longer values go to IndexedDB (`far.ts`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { farClear, farKeys, farRead, farRemove, farWrite } from './far';
import { INDEX_KEY, isListKey } from './keys';

export interface Port {
  keys(): Promise<string[]>;
  /** Null for one that is not there. Rejects if any of them could not be read. */
  read(keys: readonly string[]): Promise<(string | null)[]>;
  write(key: string, value: string): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
  /** Everything of the lists, wherever it is. */
  clear(): Promise<void>;
  /** Bytes there are still room for, or null if the device will not say. */
  left(): Promise<number | null>;
}

/** Bytes. The same number of megabytes is in `app.json`, for `plugins/withStorageRoom.js`. */
export const ANDROID_ROOM = 50_000_000;
/** On Android's limit, kept back for what is not lists and for what SQLite needs itself. */
const ANDROID_KEPT_BACK = 6_000_000;

/** In a browser: values this long go to the database, and so does anything once the lists have this much of `localStorage`. */
const FAR_FROM = 100_000;
const MOST_NEAR = 2_000_000;
/** Says that there is something in the database, which takes a moment to open and is seldom needed. */
const FAR_MARK = 'bucket-list/lists-far';
const web = Platform.OS === 'web';

/** How long each value is, to know what the lists take up. */
const lengths = new Map<string, number>();
const near = () => [...lengths].reduce((sum, [key, length]) => (inFar.has(key) ? sum : sum + length), 0);
const inFar = new Set<string>();
const isFarUsed = async () => (await AsyncStorage.getItem(FAR_MARK)) !== null;

async function writeFar(key: string, value: string) {
  if (inFar.size === 0) await AsyncStorage.setItem(FAR_MARK, '1');
  await farWrite(key, value);
  inFar.add(key);
}

export const devicePort: Port = {
  async keys() {
    const all = (await AsyncStorage.getAllKeys()).filter(isListKey);
    inFar.clear();
    if (web && (await isFarUsed())) for (const key of await farKeys()) inFar.add(key);
    return [...all, ...inFar];
  },

  async read(keys) {
    const far = keys.filter((key) => inFar.has(key));
    const here = keys.filter((key) => !inFar.has(key));
    const found = new Map(here.length > 0 ? await AsyncStorage.multiGet(here) : []);
    if (far.length > 0) (await farRead(far)).forEach((value, at) => found.set(far[at]!, value));
    return keys.map((key) => {
      const value = found.get(key) ?? null;
      if (value !== null) lengths.set(key, value.length);
      return value;
    });
  },

  async write(key, value) {
    // The index is always near, so that a tick is saved before a closing page is gone.
    if (web && key !== INDEX_KEY) {
      if (value.length >= FAR_FROM || near() + value.length > MOST_NEAR) await writeFar(key, value);
      else {
        try {
          await AsyncStorage.setItem(key, value);
        } catch {
          await writeFar(key, value);
        }
      }
    } else await AsyncStorage.setItem(key, value);
    lengths.set(key, value.length);
  },

  async remove(keys) {
    const far = keys.filter((key) => inFar.has(key));
    const here = keys.filter((key) => !inFar.has(key));
    if (here.length > 0) await AsyncStorage.multiRemove(here);
    if (far.length > 0) await farRemove(far);
    for (const key of keys) {
      lengths.delete(key);
      inFar.delete(key);
    }
  },

  async clear() {
    const here = (await AsyncStorage.getAllKeys()).filter(isListKey);
    if (here.length > 0) await AsyncStorage.multiRemove(here);
    if (web && (await isFarUsed())) {
      await farClear();
      await AsyncStorage.removeItem(FAR_MARK);
    }
    lengths.clear();
    inFar.clear();
  },

  async left() {
    if (web) {
      const { quota, usage } = (await globalThis.navigator?.storage?.estimate?.()) ?? {};
      return quota === undefined || usage === undefined ? null : Math.max(0, quota - usage);
    }
    const disk = Paths.availableDiskSpace;
    if (!Number.isFinite(disk)) return null;
    if (Platform.OS !== 'android') return disk;
    // Letters outside plain English take up to three bytes. Half as much again is near enough.
    const used = [...lengths.values()].reduce((sum, length) => sum + length * 1.5, 0);
    return Math.min(disk, Math.max(0, ANDROID_ROOM - ANDROID_KEPT_BACK - used));
  },
};

/** The browser's way of saying full, Firefox's old one, and SQLite's and iOS's in words. */
export function isFull(error: unknown): boolean {
  const { name = '', message = '' } = (error ?? {}) as { name?: string; message?: string };
  return /quota/i.test(name) || /quota|SQLITE_FULL|disk is full|database or disk|no space|out of space|space left/i.test(String(message));
}
