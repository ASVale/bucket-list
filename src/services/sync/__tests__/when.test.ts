/** When lists are sent and fetched, and that it stops. What is sent, and what becomes of it, is tested against the real database in supabase/tests/sync*.dbtest.ts. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

import { useStore } from '@/state/store';
import { useHome } from '@/ui/home/homeStore';

import { bringBackCopy, dropCopy, listIdOf, startSync, stopSync, syncNow, trackerIdOf, useSyncStatus } from '..';
import type { Change } from '../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** An account that takes everything, and has nothing new to say. */
class Server {
  asked: { name: string; args: Record<string, unknown> }[] = [];
  lists = new Map<string, string>();
  gone: Record<string, number> = {};
  /** What it answers instead. */
  instead: (() => unknown) | null = null;
  hold: Promise<void> | null = null;

  client = {
    rpc: (name: string, args: Record<string, unknown>) => ({
      abortSignal: async () => {
        this.asked.push({ name, args });
        await this.hold;
        return this.instead ? this.instead() : { data: this.answer(name, args), error: null, status: 200 };
      },
    }),
  } as unknown as SupabaseClient;

  private answer(name: string, args: Record<string, unknown>): unknown {
    const now = Date.now();
    const id = args.p_id as string;
    if (name === 'sync_make_list') {
      this.lists.set(id, `row-${id}`);
      return { t: `row-${id}`, made: true };
    }
    if (name === 'sync_drop_list') {
      this.lists.delete(id);
      this.gone[id] = args.p_stamp as number;
      return null;
    }
    if (name === 'sync_look') {
      return { now, seen: String(this.asked.length), new: [], odd: [], shelf: { lists: [...this.lists].map(([app, t]) => ({ id: app, t, o: t, first: true })), gone: this.gone, home: null } };
    }
    if (name === 'sync_list') return { now, to: (args.p_since as number) + 1, no: [] };
    return null;
  }
  sent(): Change[] {
    return this.asked.flatMap(({ args }) => (args.p_changes as Change[] | undefined) ?? []);
  }
}

const s = () => useStore.getState();
const status = () => useSyncStatus.getState();
let server: Server;

beforeEach(async () => {
  await stopSync();
  s().eraseAll();
  // The device is wiped a moment after the lists are.
  await new Promise((resolve) => setTimeout(resolve, 50));
  await AsyncStorage.clear();
  useStore.setState({ hydrated: true });
  useHome.setState({ hydrated: true, pinned: [] });
  server = new Server();
});
afterEach(async () => {
  jest.useRealTimers();
  await stopSync();
});

const newList = () => s().createList({ title: 'Trip', formId: 'plain' } as never) as unknown as string;
const start = async (who = 'me') => {
  await startSync(server.client, who);
  return syncNow();
};

it('does nothing before it is started', async () => {
  newList();
  expect(await syncNow()).toBe(false);
  expect(status().state).toBe('off');
  expect(server.asked).toEqual([]);
});

it('sends what is here and says that it is saved, but not the examples', async () => {
  const id = newList();
  expect(await start()).toBe(true);
  expect(status()).toMatchObject({ state: 'saved', trouble: null });
  expect([...server.lists.keys()]).toEqual([id]);
  expect(trackerIdOf(id)).toBe(`row-${id}`);
  expect(listIdOf(`row-${id}`)).toBe(id);
  expect(trackerIdOf('films')).toBeNull();
  expect(status().copy).toMatchObject({ lists: 1 });
});

it('sends a change by itself, soon after, and only that', async () => {
  const id = newList();
  const item = s().addItem(id, 'Boots') as unknown as string;
  await start();
  server.asked = [];
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  s().tick(id, item);
  expect(status().state).toBe('saving');
  expect(server.asked).toEqual([]);
  await jest.advanceTimersByTimeAsync(3000);
  expect(status().state).toBe('saved');
  expect(server.sent().map(({ k, i }) => `${k} ${i}`)).toContain(`entry ${item}`);
  expect(server.sent().some(({ k }) => k === 'item')).toBe(false);
});

it('waits for a connection, keeps what was changed, and sends it when there is one', async () => {
  const id = newList();
  const item = s().addItem(id, 'Boots') as unknown as string;
  await start();
  server.asked = [];
  server.instead = () => ({ data: null, error: { message: 'Failed to fetch', code: '' }, status: 0 });
  s().tick(id, item);
  expect(await syncNow()).toBe(false);
  expect(status()).toMatchObject({ state: 'offline', trouble: null });
  expect(Object.keys(s().meta[id]!.sync!.dirty)).toContain(`entry.done:${item}`);
  server.instead = null;
  server.asked = [];
  expect(await syncNow()).toBe(true);
  expect(status().state).toBe('saved');
  expect(server.sent().map(({ k, i }) => `${k} ${i}`)).toContain(`entry ${item}`);
});

it('says so when the sign-in is not taken any more, and only after a few tries when the server is unwell', async () => {
  newList();
  await start();
  server.instead = () => ({ data: null, error: { message: 'bad gateway' }, status: 502 });
  await syncNow();
  expect(status().state).not.toBe('problem');
  await syncNow();
  await syncNow();
  expect(status()).toMatchObject({ state: 'problem', trouble: 'server' });
  server.instead = () => ({ data: null, error: { message: 'JWT expired', code: 'PGRST301' }, status: 401 });
  await syncNow();
  expect(status()).toMatchObject({ state: 'problem', trouble: 'signed-out' });
});

it('waits as long as it is told to when it has asked too often, however many times, and calls it no trouble', async () => {
  const id = newList();
  const item = s().addItem(id, 'Boots') as unknown as string;
  await start();
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  server.instead = () => ({ data: null, error: { message: 'too_many_requests', code: 'P0001', details: '90' }, status: 400 });
  s().tick(id, item);
  for (let time = 0; time < 5; time += 1) {
    expect(await syncNow()).toBe(false);
    expect(status()).toMatchObject({ state: 'saving', trouble: null, refused: [] });
  }
  expect(Object.keys(s().meta[id]!.sync!.dirty)).toContain(`entry.done:${item}`);
  server.instead = null;
  server.asked = [];
  // Something else being changed does not make it ask sooner.
  s().addItem(id, 'Hat');
  await jest.advanceTimersByTimeAsync(80_000);
  expect(server.asked).toEqual([]);
  await jest.advanceTimersByTimeAsync(15_000);
  expect(status().state).toBe('saved');
  expect(server.sent().map(({ k, i }) => `${k} ${i}`)).toContain(`entry ${item}`);
});

it('sends nothing more once it is stopped, whatever is erased or changed', async () => {
  const id = newList();
  await start();
  await stopSync();
  server.asked = [];
  expect(status()).toMatchObject({ state: 'off', copy: null });
  s().addItem(id, 'Hat');
  s().deleteList(id);
  s().eraseAll();
  expect(await syncNow()).toBe(false);
  expect(server.asked).toEqual([]);
});

it('stops in the middle, and what is answered afterwards changes nothing', async () => {
  const id = newList();
  let go = () => {};
  server.hold = new Promise((resolve) => { go = resolve; });
  await startSync(server.client, 'me');
  while (server.asked.length === 0) await new Promise((resolve) => setTimeout(resolve, 1));
  const stopped = stopSync();
  go();
  await stopped;
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(server.asked).toHaveLength(1);
  expect(s().meta[id]!.sync).toBeUndefined();
});

it('looks again for whoever asks while it is looking', async () => {
  newList();
  await start();
  server.asked = [];
  expect(await Promise.all([syncNow(), syncNow(), syncNow()])).toEqual([true, true, true]);
  expect(server.asked.filter(({ name }) => name === 'sync_look')).toHaveLength(2);
});

it('tells the account of a list that is deleted, and not of one that has only gone', async () => {
  const [one, two] = [newList(), newList()];
  await start();
  s().deleteList(one);
  await syncNow();
  expect([...server.lists.keys()]).toEqual([two]);
  await stopSync();
  s().eraseAll();
  expect([...server.lists.keys()]).toEqual([two]);
});

it('gives nobody the last person’s lists', async () => {
  const id = newList();
  await start('me');
  await stopSync();
  server = new Server();
  expect(await start('them')).toBe(false);
  expect(status()).toMatchObject({ state: 'problem', trouble: 'others-lists' });
  expect(server.asked).toEqual([]);
  expect(s().lists[id]).toBeDefined();
});

it('puts the copy beside what is there now', async () => {
  const id = newList();
  s().addItem(id, 'Boots');
  await start();
  s().renameList(id, 'Changed since');
  expect(await bringBackCopy()).toBe(1);
  const titles = s().order.map((one) => s().lists[one]!.title);
  expect(titles).toContain('Trip (from before)');
  expect(titles).toContain('Changed since');
  expect(await syncNow()).toBe(true);
  expect(server.lists.size).toBe(2);
  await dropCopy();
  expect(status().copy).toBeNull();
  expect(await bringBackCopy()).toBe(0);
});

it('sends an example that is started again as that, and does not take it for a new list', async () => {
  const item = s().lists.films!.items[0]!.id;
  s().tick('films', item);
  await start();
  const row = trackerIdOf('films');
  s().resetSample();
  expect(trackerIdOf('films')).toBe(row);
  await syncNow();
  expect([...server.lists.keys()].filter((id) => id === 'films')).toHaveLength(row ? 1 : 0);
});
