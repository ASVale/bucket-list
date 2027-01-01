/** The connection to the server, and where what keeps somebody signed in is kept. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

import type { ServerConfig } from '@/config/server';

import { deviceStorage, SERVER_SESSION_KEY, type KeyValueStorage } from '../local/ports';

export type SessionStore = Pick<KeyValueStorage, 'getItem' | 'setItem' | 'removeItem'>;

/** What the keychain is asked for, so that tests can have their own. */
export interface Keychain {
  read(name: string): Promise<string | null>;
  write(name: string, value: string): Promise<void>;
  remove(name: string): Promise<void>;
}

/** Some iPhones take no more than 2,048 bytes under one name, and a session is longer. */
const PART = 1800;

/** All that is kept is JSON, where any letter may be written in plain ones: then a letter is a byte, and may be cut anywhere. */
const plain = (json: string) => json.replace(/[^\x00-\x7f]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Keeps something long in the keychain, in parts. The new parts are written beside the old
 * and the head is changed last, so that stopping half way leaves the old one whole.
 */
export function inParts(keychain: Keychain): SessionStore {
  // The keychain allows no "/" in a name.
  const nameOf = (key: string) => key.replace(/[^\w.-]/g, '.');
  const headOf = async (name: string) => {
    const [turn, count] = ((await keychain.read(name)) ?? '').split(':');
    return turn === 'a' || turn === 'b' ? { turn, count: Number(count) } : null;
  };
  const forget = async (name: string, head: { turn: string; count: number }) => {
    for (let part = 0; part < head.count; part += 1) await keychain.remove(`${name}.${head.turn}${part}`);
  };
  return {
    getItem: async (key) => {
      const name = nameOf(key);
      const head = await headOf(name);
      if (!head) return null;
      const parts: string[] = [];
      for (let part = 0; part < head.count; part += 1) {
        const read = await keychain.read(`${name}.${head.turn}${part}`);
        if (read === null) return null;
        parts.push(read);
      }
      return parts.join('');
    },
    setItem: async (key, json) => {
      const value = plain(json);
      const name = nameOf(key);
      const old = await headOf(name);
      const next = { turn: old?.turn === 'a' ? 'b' : 'a', count: Math.ceil(value.length / PART) };
      for (let part = 0; part < next.count; part += 1) {
        await keychain.write(`${name}.${next.turn}${part}`, value.slice(part * PART, (part + 1) * PART));
      }
      await keychain.write(name, `${next.turn}:${next.count}`);
      if (old) await forget(name, old);
    },
    removeItem: async (key) => {
      const name = nameOf(key);
      const old = await headOf(name);
      await keychain.remove(name);
      if (old) await forget(name, old);
    },
  };
}

// Not copied to other devices through backups.
const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/**
 * On a phone, the keychain (iOS) or keystore (Android). A browser has no such place: there
 * it is in the page's own storage, as Supabase's library does it, where any script on the
 * page could read it. Another reason to load none that is not the app's own.
 */
export const sessionStore: SessionStore = Platform.OS === 'web'
  ? deviceStorage
  : inParts({
      read: (name) => SecureStore.getItemAsync(name),
      write: (name, value) => SecureStore.setItemAsync(name, value, OPTIONS),
      remove: (name) => SecureStore.deleteItemAsync(name),
    });

export function connect({ url, publishableKey }: ServerConfig, storage: SessionStore = sessionStore): SupabaseClient {
  const client = createClient(url, publishableKey, {
    auth: {
      storage,
      storageKey: SERVER_SESSION_KEY,
      // What comes back in the address is of no use without what this browser kept.
      flowType: 'pkce',
      // `auth.ts` reads the address itself, once, and cleans it.
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  if (Platform.OS !== 'web') {
    // A phone stops timers in the background, and the library cannot see that it has.
    AppState.addEventListener('change', (state) => {
      void (state === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
    });
  }
  return client;
}
