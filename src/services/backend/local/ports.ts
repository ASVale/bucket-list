/**
 * What `LocalBackend` needs from the device, as small interfaces so tests can
 * supply their own.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
}

/** Holds one secret: the signed-in session. */
export interface SecretSlot {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  clear(): Promise<void>;
}

export interface CryptoPort {
  randomBytes(count: number): Uint8Array;
  /** SHA-256 as hex. */
  sha256(text: string): Promise<string>;
}

/** Everything the app stores on the device has a key starting with this. */
export const KEY_PREFIX = 'bucket-list';
export const STATE_KEY = 'bucket-list/backend';
/** Only used where there is no secure storage (the web). */
export const WEB_SESSION_KEY = 'bucket-list/session-token';
const SECURE_SESSION_KEY = 'bucket-list.session';
/** With a server: what keeps somebody signed in to it, and with an ending, what is kept while they are at Google's page. */
export const SERVER_SESSION_KEY = 'bucket-list/server-session';
/** With a server: the invitation somebody came with, until they have an account. */
export const INVITATION_KEY = 'bucket-list/invitation';

export const deviceStorage: KeyValueStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
  getAllKeys: () => AsyncStorage.getAllKeys(),
};

/**
 * The keychain (iOS) or keystore (Android). `expo-secure-store` does nothing on
 * the web, where the session goes in ordinary storage: any script on the page
 * could read it there, so a hosted web version should use a cookie scripts
 * cannot read instead.
 */
export function sessionSlot(storage: KeyValueStorage = deviceStorage): SecretSlot {
  if (Platform.OS === 'web') {
    return {
      read: () => storage.getItem(WEB_SESSION_KEY),
      write: (value) => storage.setItem(WEB_SESSION_KEY, value),
      clear: () => storage.removeItem(WEB_SESSION_KEY),
    };
  }
  // Not copied to other devices through backups.
  const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  return {
    read: () => SecureStore.getItemAsync(SECURE_SESSION_KEY),
    write: (value) => SecureStore.setItemAsync(SECURE_SESSION_KEY, value, options),
    clear: () => SecureStore.deleteItemAsync(SECURE_SESSION_KEY),
  };
}

/**
 * On the web, hashing needs a secure page: https or localhost. Elsewhere it
 * fails, and signing in returns `failed`.
 */
export const deviceCrypto: CryptoPort = {
  randomBytes: (count) => Crypto.getRandomBytes(count),
  sha256: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
};

export function randomId(crypto: CryptoPort, bytes = 16): string {
  return Array.from(crypto.randomBytes(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Six digits, every value equally likely. */
export function randomCode(crypto: CryptoPort): string {
  // Values at or above the largest multiple of a million would favour low codes.
  const limit = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  for (;;) {
    const [a, b, c, d] = crypto.randomBytes(4) as unknown as [number, number, number, number];
    const value = ((a << 24) | (b << 16) | (c << 8) | d) >>> 0;
    if (value < limit) return String(value % 1_000_000).padStart(6, '0');
  }
}
