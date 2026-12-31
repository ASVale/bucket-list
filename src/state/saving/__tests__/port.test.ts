/** Where a browser keeps what, and the limits written down in two places. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { devicePort as Device } from '../port';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockFar = new Map<string, string>();
jest.mock('../far', () => ({
  farKeys: async () => [...mockFar.keys()],
  farRead: async (keys: string[]) => keys.map((key) => mockFar.get(key) ?? null),
  farWrite: async (key: string, value: string) => void mockFar.set(key, value),
  farRemove: async (keys: string[]) => keys.forEach((key) => mockFar.delete(key)),
  farClear: async () => mockFar.clear(),
}));

jest.mock('react-native', () => ({ Platform: { OS: 'web' } }));
jest.mock('expo-file-system', () => ({ Paths: {} }));

/** The page opened afresh, with the same storage. */
const load = () => {
  let port: typeof Device;
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
    port = jest.requireActual<typeof import('../port')>('../port').devicePort;
  });
  return port!;
};
const LIST = 'bucket-list/list/a/1';

describe('in a browser', () => {
  beforeEach(async () => {
    mockFar.clear();
    await AsyncStorage.clear();
  });

  it('keeps short values near and long ones in the database, and finds both again', async () => {
    const long = 'x'.repeat(200_000);
    const port = load();
    await port.write('bucket-list/lists', 'index');
    await port.write(LIST, 'short');
    await port.write(`${LIST}-0`, long);
    expect([...mockFar.keys()]).toEqual([`${LIST}-0`]);
    await AsyncStorage.setItem('bucket-list/settings', 'not ours');

    const next = load();
    expect((await next.keys()).sort()).toEqual([LIST, `${LIST}-0`, 'bucket-list/lists']);
    expect(await next.read([`${LIST}-0`, LIST, 'bucket-list/list/a/9'])).toEqual([long, 'short', null]);
    await next.remove([LIST, `${LIST}-0`]);
    expect(await next.keys()).toEqual(['bucket-list/lists']);
    await next.write(`${LIST}-0`, long);
    await next.clear();
    expect(mockFar.size).toBe(0);
    expect(await AsyncStorage.getAllKeys()).toEqual(['bucket-list/settings']);
  });

  it('uses the database when the near store is full, but never for the index', async () => {
    const port = load();
    const spy = jest.spyOn(AsyncStorage, 'setItem').mockImplementation(async (key) => {
      if (key !== 'bucket-list/lists-far') throw new Error('QuotaExceededError');
    });
    await port.write(LIST, 'short');
    expect(mockFar.get(LIST)).toBe('short');
    await expect(port.write('bucket-list/lists', 'index')).rejects.toThrow('Quota');
    spy.mockRestore();
  });

  it('leaves most of the near store to everything else', async () => {
    const port = load();
    for (let at = 0; at < 30; at++) await port.write(`bucket-list/list/l${at}/1`, 'x'.repeat(99_000));
    expect(mockFar.size).toBe(10);
  });
});

it('asks Android for the room it is counted to have', () => {
  const { ANDROID_ROOM } = jest.requireActual<typeof import('../port')>('../port');
  const { expo } = jest.requireActual<{ expo: { plugins: unknown[] } }>('../../../../app.json');
  expect(expo.plugins).toContainEqual(['./plugins/withStorageRoom', { megabytes: ANDROID_ROOM / 1_000_000 }]);
});

it('is left out of the phone’s own backups, which would put lists somewhere “delete everything” does not reach', () => {
  const { expo } = jest.requireActual<{ expo: { android: { allowBackup?: boolean } } }>('../../../../app.json');
  expect(expo.android.allowBackup).toBe(false);
});
