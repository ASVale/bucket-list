/**
 * "Delete my data" must leave nothing of this form behind: not the Google Maps
 * key, not which map was chosen, not the answer to the first-use notice. On a
 * phone they are in the keychain, which the app's own erasing never reaches, so
 * `resetOtherStores` (what deleting an account and clearing the device both
 * run) asks the key store to forget.
 */
/* eslint-disable import/no-duplicates -- the phone's store and the browser's are two files, whatever the resolver makes of them */
import * as phone from '../keyStore';
import * as web from '../keyStore.web';
/* eslint-enable import/no-duplicates */
import { PHONE_NAMES, WEB_NAMES } from '../keyRules';

const FAKE_KEY = 'AIzaFAKE_FAKE_FAKE_FAKE_FAKE_FAKE_FAKE_x';

const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (name: string) => mockKeychain.get(name) ?? null,
  setItemAsync: async (name: string, value: string) => void mockKeychain.set(name, value),
  deleteItemAsync: async (name: string) => void mockKeychain.delete(name),
}));

/** Node's own; the project has no type definitions for Node. */
const fs = jest.requireActual<{ readFileSync(path: string, encoding: 'utf8'): string }>('fs');

function withBrowser(): Map<string, string> {
  const kept = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => void kept.set(name, value),
    removeItem: (name: string) => void kept.delete(name),
  };
  return kept;
}

afterEach(() => {
  mockKeychain.clear();
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

test('on a phone: a key and the choices are kept, then nothing is left in the keychain', async () => {
  expect(await phone.saveKey(FAKE_KEY)).toEqual({ ok: true });
  await phone.saveChoices({ prefer: 'google', agreed: { google: true, apple: false } });
  expect([...mockKeychain.keys()].sort()).toEqual([PHONE_NAMES.choices, PHONE_NAMES.key].sort());

  await phone.forget();

  expect(mockKeychain.size).toBe(0);
  expect(await phone.readKey()).toBeNull();
  expect(await phone.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
});

test('in a browser: the same, and nothing else in its storage is touched', async () => {
  const kept = withBrowser();
  kept.set('somebody-elses', 'thing');
  expect(await web.saveKey(FAKE_KEY)).toEqual({ ok: true });
  await web.saveChoices({ prefer: 'drawn', agreed: { google: false } });
  expect(kept.has(WEB_NAMES.key) && kept.has(WEB_NAMES.choices)).toBe(true);

  await web.forget();

  expect([...kept.keys()]).toEqual(['somebody-elses']);
  expect(await web.readKey()).toBeNull();
  expect(await web.readChoices()).toEqual({ prefer: 'auto', agreed: {} });
});

test('forgetting twice, or with nothing kept, is not an error', async () => {
  await expect(phone.forget()).resolves.toBeUndefined();
  await expect(web.forget()).resolves.toBeUndefined();
});

test('deleting an account and clearing the device both run it', () => {
  const routine = fs.readFileSync('src/services/backend/local/otherStores.ts', 'utf8');
  const reset = routine.slice(routine.indexOf('export async function resetOtherStores'));
  expect(routine).toContain("import { forget as forgetMapKey } from '@/forms/table-map/keyStore';");
  expect(reset).toContain('await forgetMapKey();');
});

test('the export leaves the key out and says so', () => {
  const exporter = fs.readFileSync('src/services/backend/local/personalData.ts', 'utf8');
  expect(exporter).toContain('if (key === MAP_NAMES.key) continue;');
  expect(exporter).toContain('A Google Maps key, if you added one');
});
