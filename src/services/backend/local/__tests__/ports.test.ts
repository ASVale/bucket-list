import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { memoryStorage } from '../../testing';
import { sessionSlot, WEB_SESSION_KEY } from '../ports';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-secure-store', () => {
  const kept = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
    getItemAsync: jest.fn(async (key: string) => kept.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void kept.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void kept.delete(key)),
  };
});

const os = Platform.OS;
afterEach(() => {
  Platform.OS = os;
});

it('keeps the session in secure storage on a phone, tied to this device', async () => {
  Platform.OS = 'ios';
  const storage = memoryStorage();
  const slot = sessionSlot(storage);
  await slot.write('secret');
  expect(await slot.read()).toBe('secret');
  expect(storage.data.size).toBe(0);
  const [key, , options] = jest.mocked(SecureStore.setItemAsync).mock.calls[0]!;
  expect(key).toMatch(/^[\w.-]+$/);
  expect(options).toEqual({ keychainAccessible: 6 });
  await slot.clear();
  expect(await slot.read()).toBeNull();
});

it('falls back to ordinary storage on the web, where there is no secure store', async () => {
  Platform.OS = 'web';
  const storage = memoryStorage();
  const slot = sessionSlot(storage);
  await slot.write('secret');
  expect(storage.data.get(WEB_SESSION_KEY)).toBe('secret');
  expect(await slot.read()).toBe('secret');
  await slot.clear();
  expect(storage.data.size).toBe(0);
});
