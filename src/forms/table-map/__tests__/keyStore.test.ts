import { checkKey, cleanChoices, envKey, looksLikeKey, parseChoices, PHONE_NAMES, WEB_NAMES, type KeyStore } from '../keyRules';
// The linter reads both of these as the browser's file; jest, like a phone, takes the first as the phone's.
// eslint-disable-next-line import/no-duplicates
import * as phone from '../keyStore';
// eslint-disable-next-line import/no-duplicates
import * as web from '../keyStore.web';

/** Plainly not a real key. */
const FAKE_KEY = 'AIzaFAKE_FAKE_FAKE_FAKE_FAKE_FAKE_FAKE_x';

const mockKeychain = new Map<string, string>();
let mockBroken = false;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'this device, unlocked',
  getItemAsync: jest.fn(async (name: string) => {
    if (mockBroken) throw new Error('keychain locked');
    return mockKeychain.get(name) ?? null;
  }),
  setItemAsync: jest.fn(async (name: string, value: string, _options?: { keychainAccessible?: unknown }) => {
    if (mockBroken) throw new Error('keychain locked');
    if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error(`Invalid key: ${name}`);
    mockKeychain.set(name, value);
  }),
  deleteItemAsync: jest.fn(async (name: string) => {
    if (mockBroken) throw new Error('keychain locked');
    mockKeychain.delete(name);
  }),
}));

/** A browser's local storage, or one that refuses everything, as a private window may. */
function browserStorage(refuses = false) {
  const kept = new Map<string, string>();
  const refuse = () => {
    throw new Error('SecurityError');
  };
  return {
    kept,
    storage: {
      getItem: refuses ? refuse : (name: string) => kept.get(name) ?? null,
      setItem: refuses ? refuse : (name: string, value: string) => void kept.set(name, value),
      removeItem: refuses ? refuse : (name: string) => void kept.delete(name),
    },
  };
}

const withBrowser = (refuses = false) => {
  const browser = browserStorage(refuses);
  Object.defineProperty(globalThis, 'localStorage', { value: browser.storage, configurable: true, writable: true });
  return browser.kept;
};

beforeEach(() => {
  mockKeychain.clear();
  mockBroken = false;
});
afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
  delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
});

describe('what counts as a key', () => {
  test('a Google browser key does, with whatever space came with the paste', () => {
    expect(looksLikeKey(FAKE_KEY)).toBe(true);
    expect(checkKey(`  ${FAKE_KEY}\n`)).toEqual({ ok: true, key: FAKE_KEY });
  });

  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
    ['something that is not a key at all', 'my google password'],
    ['a key cut short', 'AIzaFAKE_FAKE'],
    ['a key with something pasted after it', `${FAKE_KEY}${'x'.repeat(40)}`],
    ['two keys', `${FAKE_KEY} ${FAKE_KEY}`],
    ['a key with a character one never has', `${FAKE_KEY.slice(0, -1)}!`],
    ['a web address with a key in it', `https://maps.googleapis.com/maps/api/js?key=${FAKE_KEY}`],
    ['a number', 12345],
    ['nothing at all', undefined],
  ])('%s is refused in words that do not repeat it', (_, text) => {
    const result = checkKey(text);
    expect(result.ok).toBe(false);
    const why = (result as { why: string }).why;
    expect(why).toMatch(/^[A-Z].*\.$/);
    if (typeof text === 'string' && text.trim()) expect(why).not.toContain(text.trim());
    expect(why).not.toContain('FAKE_FAKE');
  });
});

describe('choices', () => {
  test('nothing kept means: choose for me, and nobody has been asked', () => {
    expect(parseChoices(null)).toEqual({ prefer: 'auto', agreed: {} });
    expect(parseChoices('not json')).toEqual({ prefer: 'auto', agreed: {} });
    expect(parseChoices('[]')).toEqual({ prefer: 'auto', agreed: {} });
  });

  test('anything unexpected is dropped', () => {
    expect(cleanChoices({ prefer: 'bing', agreed: { google: 'yes', apple: false, yandex: true }, extra: 1 })).toEqual({
      prefer: 'auto',
      agreed: { apple: false },
    });
    expect(cleanChoices({ prefer: 'google', agreed: { google: true } })).toEqual({ prefer: 'google', agreed: { google: true } });
  });
});

describe('a key given when the app was built', () => {
  test('is used only if it looks like one', () => {
    expect(envKey()).toBeNull();
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY = 'your-key-here';
    expect(envKey()).toBeNull();
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY = ` ${FAKE_KEY} `;
    expect(envKey()).toBe(FAKE_KEY);
  });
});

const STORES: [string, KeyStore, () => { kept: Map<string, string>; names: { key: string; choices: string } }][] = [
  ['on a phone', phone, () => ({ kept: mockKeychain, names: PHONE_NAMES })],
  ['in a browser', web, () => ({ kept: withBrowser(), names: WEB_NAMES })],
];

describe.each(STORES)('the key store %s', (_, store, open) => {
  test('starts empty', async () => {
    open();
    expect(await store.readKey()).toBeNull();
    expect(await store.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
  });

  test('keeps a key, gives it back, and removes it', async () => {
    const { kept, names } = open();
    expect(await store.saveKey(`${FAKE_KEY}  `)).toEqual({ ok: true });
    expect(kept.get(names.key)).toBe(FAKE_KEY);
    expect(await store.readKey()).toBe(FAKE_KEY);
    await store.removeKey();
    expect(kept.has(names.key)).toBe(false);
    expect(await store.readKey()).toBeNull();
  });

  test('refuses what is not a key, keeps nothing, and leaves the old one', async () => {
    const { kept, names } = open();
    await store.saveKey(FAKE_KEY);
    const result = await store.saveKey('hunter2 is my password');
    expect(result.ok).toBe(false);
    expect((result as { why: string }).why).not.toContain('hunter2');
    expect(kept.get(names.key)).toBe(FAKE_KEY);
  });

  test('does not hand back something kept there that is not a key', async () => {
    const { kept, names } = open();
    kept.set(names.key, '<script>alert(1)</script>');
    expect(await store.readKey()).toBeNull();
  });

  test('keeps which map is preferred and what was said to the notice, beside the key', async () => {
    const { kept, names } = open();
    await store.saveKey(FAKE_KEY);
    await store.saveChoices({ prefer: 'google', agreed: { google: true, apple: false } });
    expect(await store.readChoices()).toEqual({ prefer: 'google', agreed: { google: true, apple: false } });
    expect(kept.get(names.choices)).not.toContain(FAKE_KEY);
    await store.removeKey();
    expect(await store.readChoices()).toEqual({ prefer: 'google', agreed: { google: true, apple: false } });
  });

  test('cleans choices on the way in', async () => {
    open();
    await store.saveChoices({ prefer: 'bing', agreed: { google: 1 } } as never);
    expect(await store.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
  });
});

test('on a phone the key stays on that phone, and is read only while it is unlocked', async () => {
  const { setItemAsync } = jest.requireMock<{ setItemAsync: jest.Mock }>('expo-secure-store');
  setItemAsync.mockClear();
  await phone.saveKey(FAKE_KEY);
  expect(setItemAsync).toHaveBeenCalledWith(PHONE_NAMES.key, FAKE_KEY, { keychainAccessible: 'this device, unlocked' });
});

describe('a phone that will not open its keychain', () => {
  test('is an empty store, and says a key was not saved', async () => {
    mockBroken = true;
    expect(await phone.readKey()).toBeNull();
    expect(await phone.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
    const result = await phone.saveKey(FAKE_KEY);
    expect(result).toEqual({ ok: false, why: expect.stringMatching(/Nothing was saved/) });
    expect(JSON.stringify(result)).not.toContain(FAKE_KEY);
    await expect(phone.removeKey()).resolves.toBeUndefined();
    await expect(phone.saveChoices({ prefer: 'drawn', agreed: {} })).resolves.toBeUndefined();
  });

  test('is only ever asked for names a keychain allows', () => {
    for (const name of Object.values(PHONE_NAMES)) expect(name).toMatch(/^[A-Za-z0-9._-]+$/);
  });
});

describe('a browser that will not keep anything', () => {
  test('a private window: an empty store, and a key is not saved', async () => {
    withBrowser(true);
    expect(await web.readKey()).toBeNull();
    expect(await web.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
    const result = await web.saveKey(FAKE_KEY);
    expect(result).toEqual({ ok: false, why: expect.stringMatching(/Nothing was saved/) });
    expect(JSON.stringify(result)).not.toContain(FAKE_KEY);
    await expect(web.removeKey()).resolves.toBeUndefined();
    await expect(web.saveChoices({ prefer: 'drawn', agreed: {} })).resolves.toBeUndefined();
  });

  test('no storage at all: the same', async () => {
    expect(await web.readKey()).toBeNull();
    expect((await web.saveKey(FAKE_KEY)).ok).toBe(false);
  });

  test('keeps everything under names of its own', () => {
    for (const name of Object.values(WEB_NAMES)) expect(name).toMatch(/^bucket-list\/table-map\//);
  });
});
