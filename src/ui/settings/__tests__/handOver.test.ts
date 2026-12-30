/** The phone's way of handing the export over, with the two packages pretended. */
import { Platform } from 'react-native';

import { handOverFile, sweepExports } from '../data/handOver';

const mockDisk = new Map<string, string>();
const mockShare = jest.fn();

jest.mock('expo-sharing', () => ({ shareAsync: (...args: unknown[]) => mockShare(...args) }));
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) => parts.map((part) => (part as { uri?: string }).uri ?? part).join('/');
  class Entry {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return [...mockDisk.keys()].some((path) => path.startsWith(this.uri));
    }
    create() {
      mockDisk.set(this.uri, '');
    }
    async write(text: string) {
      mockDisk.set(this.uri, text);
    }
    delete() {
      for (const path of [...mockDisk.keys()]) if (path.startsWith(this.uri)) mockDisk.delete(path);
    }
  }
  return { File: Entry, Directory: Entry, Paths: { cache: { uri: 'cache' } } };
});

beforeEach(() => {
  jest.useFakeTimers();
  mockDisk.clear();
  mockShare.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const on = (os: 'ios' | 'android') => jest.replaceProperty(Platform, 'OS', os);

it('shares a real file, and deletes it as soon as iOS is done with it', async () => {
  on('ios');
  mockShare.mockImplementation(async (uri: string) => expect(mockDisk.get(uri)).toBe('{"a":1}'));
  expect(await handOverFile('mine.json', '{"a":1}')).toBe('shared');
  expect(mockShare).toHaveBeenCalledWith('cache/export/mine.json', {});
  expect(mockDisk.size).toBe(0);
});

it('gives the chosen Android app a minute to read it', async () => {
  on('android');
  expect(await handOverFile('mine.json', '{}')).toBe('shared');
  expect(mockDisk.has('cache/export/mine.json')).toBe(true);
  jest.advanceTimersByTime(60_000);
  expect(mockDisk.size).toBe(0);
});

it('leaves nothing behind when sharing fails', async () => {
  on('ios');
  mockShare.mockRejectedValue(new Error('no'));
  expect(await handOverFile('mine.json', '{}')).toBe('failed');
  expect(mockDisk.size).toBe(0);
});

it('clears up after an app that was closed too soon', () => {
  mockDisk.set('cache/export/old.json', '{}');
  sweepExports();
  expect(mockDisk.size).toBe(0);
});
