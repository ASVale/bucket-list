import { SITE } from '@/config/server';
import { inAnotherApp } from '@/ui/onboarding/inAnotherApp';

import { codeIn, invitationLink, readReturn, returnAddress } from '../address';
import { inParts } from '../client';
import { dropInvitation, heldInvitation, holdInvitation } from '../invitation';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const CODE = '0123456789abcdef0123456789abcdef01234567';

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
    getAllKeys: async () => [...data.keys()],
  };
}

describe('addresses', () => {
  it('from a phone lead to the website, and come back to the app', () => {
    expect(invitationLink(CODE)).toBe(`${SITE}/join#${CODE}`);
    expect(returnAddress()).toBe('bucketlist://signed-in');
  });

  it('are read however they are pasted, and only if they are whole', () => {
    for (const text of [CODE, CODE.toUpperCase(), invitationLink(CODE), `Come and join me: ${invitationLink(CODE)}. See you`, `${invitationLink(CODE)}?utm=x`, `#${CODE}`, `bucketlist://join#${CODE}`, invitationLink(CODE).replace('#', '%23')]) {
      expect(codeIn(text)).toBe(CODE);
    }
    for (const text of ['', 'hello', CODE.slice(1), `${CODE}0`, `x${CODE}`]) expect(codeIn(text)).toBeNull();
  });

  it('keep an invitation’s code to the browser: nothing before the hash has it', () => {
    const { origin, pathname, search, hash } = new URL(invitationLink(CODE));
    expect(origin + pathname + search).toBe(`${SITE}/join`);
    expect(hash).toBe(`#${CODE}`);
  });

  it('say what came back from Google, after a question mark or a hash', () => {
    expect(readReturn('https://a.test/signed-in?code=abc')).toEqual({ code: 'abc', error: null, about: '' });
    expect(readReturn('https://a.test/signed-in')).toEqual({ code: null, error: null, about: '' });
    expect(readReturn('bucketlist://signed-in?error=access_denied&error_description=No+thanks')).toMatchObject({ code: null, error: 'access_denied', about: 'No thanks' });
    expect(readReturn('https://a.test/signed-in#error=server_error&error_code=unexpected_failure&error_description=invitation_needed'))
      .toMatchObject({ error: 'server_error', about: 'unexpected_failure invitation_needed' });
  });
});

describe('the invitation somebody came with', () => {
  it('is kept for 14 days, and no longer', async () => {
    const storage = memory();
    expect(await heldInvitation(storage)).toBeNull();
    await holdInvitation(CODE, storage, 0);
    expect(await heldInvitation(storage, 13 * 86_400_000)).toBe(CODE);
    expect(await heldInvitation(storage, 14 * 86_400_000)).toBeNull();
    await dropInvitation(storage);
    expect(storage.data.size).toBe(0);
  });

  it('is none when what is kept cannot be read', async () => {
    const storage = memory();
    storage.data.set('bucket-list/invitation', '{');
    expect(await heldInvitation(storage)).toBeNull();
  });
});

describe('the session in the keychain', () => {
  const LONG = JSON.stringify({ name: 'Zoë 😀', token: 'x'.repeat(5000) });

  function keychain() {
    const data = new Map<string, string>();
    let left = Infinity;
    return {
      data,
      /** Stop after this many writes, as when the app is closed. */
      stopAfter: (writes: number) => { left = writes; },
      read: async (name: string) => data.get(name) ?? null,
      write: async (name: string, value: string) => {
        expect(name).toMatch(/^[\w.-]+$/);
        expect(Buffer.byteLength(value)).toBeLessThanOrEqual(2048);
        if (left-- <= 0) throw new Error('Closed');
        data.set(name, value);
      },
      remove: async (name: string) => void data.delete(name),
    };
  }

  it('is cut into parts that fit, put together again, and leaves nothing behind', async () => {
    const chain = keychain();
    const store = inParts(chain);
    await store.setItem('bucket-list/server-session', LONG);
    expect(JSON.parse((await store.getItem('bucket-list/server-session'))!)).toEqual(JSON.parse(LONG));
    await store.setItem('bucket-list/server-session', '"short"');
    expect(await store.getItem('bucket-list/server-session')).toBe('"short"');
    expect(chain.data.size).toBe(2);
    await store.removeItem('bucket-list/server-session');
    expect(chain.data.size).toBe(0);
  });

  it('is the old one, whole, when writing the new one is cut short', async () => {
    const chain = keychain();
    const store = inParts(chain);
    await store.setItem('k', '"old"');
    chain.stopAfter(2);
    await expect(store.setItem('k', LONG)).rejects.toThrow('Closed');
    expect(await store.getItem('k')).toBe('"old"');
  });
});

it('knows a browser inside another app, where Google signs nobody in', () => {
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const chrome = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
  expect(inAnotherApp(safari)).toBe(false);
  expect(inAnotherApp(chrome)).toBe(false);
  expect(inAnotherApp(`${safari} Instagram 300.0`)).toBe(true);
  expect(inAnotherApp(chrome.replace('Pixel 8', 'Pixel 8; wv'))).toBe(true);
});
