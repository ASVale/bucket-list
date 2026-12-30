/** The keeper against a device that can be stopped, filled up and damaged. */
import type { Collection, Entry, Item, Tracker } from '@/core';

import type { ListMeta } from '../../store';
import { createKeeper, type Report } from '../keeper';
import { headKey, INDEX_KEY, LEGACY_KEY, parseKey } from '../keys';
import type { Port } from '../port';
import { MOST_IN_VALUE } from '../records';
import type { Saved } from '../types';

class Quota extends Error {
  name = 'QuotaExceededError';
}

/** A device. `stopAfter` counts writes and removals; after that many, it is as if the app had been killed. */
function device(data = new Map<string, string>()) {
  const log: string[] = [];
  const it = {
    data, log, written: 0,
    stopAfter: Infinity,
    room: Infinity,
    unreadable: (_key: string): boolean => false,
    refuses: (_key: string): boolean => false,
    port: {} as Port,
  };
  const step = async (what: string) => {
    await Promise.resolve();
    // Killed: nothing after this ever happens, and nothing hears that it did not.
    if (log.length >= it.stopAfter) await new Promise(() => {});
    log.push(what);
  };
  it.port = {
    keys: async () => [...data.keys()],
    read: async (keys) => {
      if (keys.some(it.unreadable)) throw new Error('Row too big to fit into CursorWindow');
      return keys.map((key) => data.get(key) ?? null);
    },
    write: async (key, value) => {
      const others = [...data].reduce((sum, [name, held]) => sum + (name === key ? 0 : held.length), 0);
      if (others + value.length > it.room) throw new Quota();
      if (it.refuses(key)) throw new Error('No');
      await step(`write ${key}`);
      it.written += value.length;
      data.set(key, value);
    },
    remove: async (keys) => {
      await step(`remove ${keys.length}`);
      keys.forEach((key) => data.delete(key));
    },
    clear: async () => data.clear(),
    left: async () => null,
  };
  return it;
}
type Device = ReturnType<typeof device>;

function open(on: Device, upgrade: (saved: unknown, version: number) => Partial<Saved> = (saved) => saved as Saved) {
  const reports: Report[] = [];
  const keeper = createKeeper({
    port: on.port,
    version: 4,
    upgrade,
    blank: (id, row) => ({ title: row?.t ?? 'A list', piece: row?.s ? {} : { list: { ...listOf(id, 0), title: row?.t ?? 'A list' } } }),
    isFull: (error) => error instanceof Quota,
    onReport: (report) => void reports.push(report),
    pause: async () => {},
  });
  return { ...keeper, last: () => reports.at(-1) };
}

const wording = { done: 'done', todo: 'to do', noun: 'thing' };
const meta: ListMeta = { origin: 'own', visibility: 'private', archived: false };
const itemsOf = (count: number, words = ''): Item[] => Array.from({ length: count }, (_, at) => ({ id: `i${at}`, title: `Thing ${at}${words}` }));
const listOf = (id: string, count: number): Collection => ({ id, title: `List ${id}`, kind: 'queue', formId: 'plain', ranked: true, wording, items: itemsOf(count) });
function trackerOf(id: string, count: number, note = ''): Tracker {
  const entries: Record<string, Entry> = Object.fromEntries(
    Array.from({ length: Math.floor(count / 2) }, (_, at) => [`i${at}`, { itemId: `i${at}`, status: 'done' as const, doneAt: '2026-01-01', ...(note && { note }) }]),
  );
  return {
    collectionId: id, entries, customItems: [{ id: 'mine', title: 'Mine\nand “yours”' }],
    queue: itemsOf(count).slice(Math.floor(count / 2)).map((item) => item.id),
    ratings: { loved: ['i0'], liked: [], meh: [] }, target: { finishBy: '2027-01-01' } as Tracker['target'],
  };
}
function stateOf(ids: string[], count = 4, note = ''): Saved {
  const by = <T>(make: (id: string) => T) => Object.fromEntries(ids.map((id) => [id, make(id)]));
  return { lists: by((id) => listOf(id, count)), trackers: by((id) => trackerOf(id, count, note)), meta: by(() => meta), samples: {}, removed: [], order: ids };
}
/** The same thing ticked. Everything else is the very same objects, as in the store. */
function ticked(state: Saved, id: string, itemId: string): Saved {
  const tracker = state.trackers[id]!;
  const entries = { ...tracker.entries, [itemId]: { itemId, status: 'done' as const, doneAt: '2026-12-29' } };
  return { ...state, trackers: { ...state.trackers, [id]: { ...tracker, entries, queue: tracker.queue.filter((one) => one !== itemId) } } };
}
const isDone = (state: Partial<Saved> | undefined, id: string, itemId: string) => state?.trackers?.[id]?.entries[itemId]?.status === 'done';
const load = async (on: Device) => (await open(on).load())?.state;

/** A new app on this device, with this saved. */
async function having(state: Saved, on = device()) {
  const app = open(on);
  await app.load();
  app.save(state);
  await app.flush();
  on.log.length = 0;
  on.written = 0;
  return { on, app };
}

describe('saving and reading back', () => {
  it.each([0, 1, 4, 399, 400, 5001])('brings back a list of %i exactly', async (count) => {
    const state = stateOf(['a', 'b/with/slashes'], count);
    const { on } = await having(state);
    expect(await load(on)).toEqual(state);
  });

  it('keeps every kind of thing a list can have, an example and its changes, and what was taken away', async () => {
    const state = stateOf(['a']);
    state.trackers.a!.order = ['i1', 'i0'];
    state.trackers.a!.rounds = { count: 2 } as unknown as Tracker['rounds'];
    state.samples = { films: { title: 'Mine', edited: [{ id: 'x', title: 'X' }], gone: ['y'] }, pubs: { gone: ['z'] } };
    state.trackers.films = trackerOf('films', 3);
    state.trackers.orphan = trackerOf('orphan', 3);
    state.removed = ['books'];
    const { on } = await having(state);
    expect(await load(on)).toEqual(state);
  });

  it('writes only the list that changed, then the index, then takes the old one away', async () => {
    const state = stateOf(['a', 'b', 'c']);
    const { on, app } = await having(state);
    app.save(ticked(state, 'b', 'i3'));
    await app.flush();
    expect(on.log).toEqual([expect.stringMatching(/^write bucket-list\/list\/b\/\d+$/), `write ${INDEX_KEY}`, 'remove 1']);
    expect([...on.data.keys()].filter((key) => parseKey(key))).toHaveLength(3);
  });

  it('writes nothing when opened, whether or not things in memory are new copies', async () => {
    const state = stateOf(['a', 'b'], 900);
    const { on } = await having(state);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    app.save(JSON.parse(JSON.stringify(read)) as Saved);
    await app.flush();
    expect(on.log).toEqual([]);
  });

  it('does not save the examples over lists it has not read yet', async () => {
    const { on } = await having(stateOf(['a']));
    const app = open(on);
    app.save(stateOf([]));
    await app.flush();
    expect(on.log).toEqual([]);
    expect((await app.load())!.state.order).toEqual(['a']);
  });
});

describe('the queue', () => {
  it('writes one at a time, and of many in a row the first and the last', async () => {
    let state = stateOf(['a'], 100);
    const { on, app } = await having(state);
    let busy = 0;
    let most = 0;
    const { write } = on.port;
    on.port.write = async (key, value) => {
      most = Math.max(most, ++busy);
      await new Promise((resolve) => setTimeout(resolve, 2));
      await write(key, value);
      busy--;
    };
    for (let at = 50; at < 100; at++) {
      state = ticked(state, 'a', `i${at}`);
      app.save(state);
      if (at === 50) await new Promise((resolve) => setTimeout(resolve, 1));
    }
    await app.flush();
    expect(most).toBe(1);
    expect(on.log.filter((line) => line.startsWith('write bucket-list/list/'))).toHaveLength(2);
    expect(await load(on)).toEqual(state);
  });

  it('tries again when asked, and not over and over by itself', async () => {
    const state = stateOf(['a']);
    const { on, app } = await having(state);
    on.refuses = () => true;
    app.save(ticked(state, 'a', 'i3'));
    await app.flush();
    expect(app.last()?.unsaved).toEqual({ ids: ['a'], full: false });
    on.refuses = () => false;
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(isDone(await load(on), 'a', 'i3')).toBe(false);
    await app.flush();
    expect(app.last()?.unsaved).toBeNull();
    expect(isDone(await load(on), 'a', 'i3')).toBe(true);
  });
});

describe('stopped at any moment', () => {
  /** Do something once for each write it takes, stopped before that write, and look at what is left. */
  async function atEveryStop(before: Saved, act: (app: ReturnType<typeof open>) => void | Promise<void>, check: (state: Partial<Saved>, stop: number) => void) {
    const whole = await having(before);
    await act(whole.app);
    await whole.app.flush();
    const steps = whole.on.log.length;
    expect(steps).toBeGreaterThan(1);
    for (let stop = 0; stop <= steps; stop++) {
      const { on, app } = await having(before);
      on.stopAfter = stop;
      void act(app);
      void app.flush();
      await new Promise((resolve) => setTimeout(resolve, 5));
      on.stopAfter = Infinity;
      const next = open(on);
      const found = (await next.load())!.state as Saved;
      expect(next.last()?.damaged ?? []).toEqual([]);
      check(found, stop);
      // What was left over is cleared up, and nothing that counts with it.
      next.save(found);
      await next.flush();
      expect(await load(on)).toEqual(found);
      const { lists } = JSON.parse(on.data.get(INDEX_KEY)!) as { lists: Record<string, { g: number }> };
      const heads = [...on.data.keys()].filter((key) => parseKey(key)?.part === null).sort();
      expect(heads).toEqual(Object.entries(lists).map(([id, { g }]) => headKey(id, g)).sort());
    }
  }

  it.each([4, 1000])('a list of %i is as it was or as it is now', async (count) => {
    const before = stateOf(['a', 'b'], count);
    const after = ticked(ticked(before, 'a', `i${count - 1}`), 'b', `i${count - 1}`);
    await atEveryStop(before, (app) => app.save(after), (state) => {
      for (const id of ['a', 'b']) expect([before.trackers[id], after.trackers[id]]).toContainEqual(state.trackers![id]);
      expect(state.lists).toEqual(before.lists);
      expect(state.meta).toEqual(before.meta);
    });
  });

  it('a new list is there or it is not, and the others are untouched', async () => {
    const before = stateOf(['a'], 4);
    const more = stateOf(['new'], 1000);
    const after: Saved = { ...before, lists: { ...more.lists, ...before.lists }, trackers: { ...more.trackers, ...before.trackers }, meta: { ...more.meta, ...before.meta }, order: ['new', 'a'] };
    await atEveryStop(before, (app) => app.save(after), (state) => {
      expect(state.trackers!.a).toEqual(before.trackers.a);
      if (state.lists!.new) {
        expect(state.trackers!.new).toEqual(more.trackers.new);
        expect(state.order).toEqual(['new', 'a']);
      }
    });
  });

  it('a deleted list is there whole or gone', async () => {
    const before = stateOf(['a', 'b'], 1000);
    const { b: _b, ...lists } = before.lists;
    const { b: _t, ...trackers } = before.trackers;
    const { b: _m, ...metas } = before.meta;
    await atEveryStop(before, (app) => app.save({ ...before, lists, trackers, meta: metas, order: ['a'] }), (state) => {
      expect(state.trackers!.a).toEqual(before.trackers.a);
      if (state.trackers!.b) expect(state.trackers!.b).toEqual(before.trackers.b);
    });
  });

  it('while a save is stopped by erasing, nothing comes back', async () => {
    const state = stateOf(['a'], 1000);
    const { on, app } = await having(state);
    app.save(ticked(state, 'a', 'i999'));
    await Promise.resolve();
    await app.erase();
    await app.flush();
    expect(on.data.size).toBe(0);
    expect(await load(on)).toBeUndefined();
  });
});

describe('a long list', () => {
  const note = 'é'.repeat(2000);
  const huge = stateOf(['films', 'other'], 10_000);
  for (let at = 0; at < 2000; at++) huge.trackers.films!.entries[`i${at}`]!.note = note;

  it('is cut so that Android can read every piece of it back, and comes back whole', async () => {
    const { on } = await having(huge);
    const bytes = [...on.data.values()].map((value) => new TextEncoder().encode(value).length);
    expect(Math.max(...bytes)).toBeLessThan(2_000_000);
    expect(Math.max(...[...on.data.values()].map((value) => value.length))).toBeLessThanOrEqual(MOST_IN_VALUE);
    expect([...on.data.values()].join('').length).toBeGreaterThan(4_000_000);
    expect(await load(on)).toEqual(huge);
  });

  it('writes a small part of it for a tick, straight after making it and after opening it again', async () => {
    const { on, app } = await having(huge);
    const whole = [...on.data.values()].join('').length;
    app.save(ticked(huge, 'films', 'i9000'));
    await app.flush();
    expect(on.written).toBeLessThan(whole / 20);

    const next = open(on);
    const read = (await next.load())!.state as Saved;
    next.save(read);
    await next.flush();
    on.written = 0;
    const after = ticked(read, 'films', 'i5');
    next.save(after);
    await next.flush();
    expect(on.written).toBeGreaterThan(0);
    expect(on.written).toBeLessThan(whole / 6);
    expect(await load(on)).toEqual(after);
  });

  it('may shrink, grow and lose things from the middle', async () => {
    let state = stateOf(['a'], 1000);
    const { on, app } = await having(state);
    for (const count of [1000, 390, 1200, 0, 700]) {
      const list = { ...state.lists.a!, items: itemsOf(count).filter((_, at) => at % 7 !== 3) };
      state = { ...state, lists: { a: list } };
      app.save(state);
      await app.flush();
      expect(await load(on)).toEqual(state);
    }
    const { lists } = JSON.parse(on.data.get(INDEX_KEY)!) as { lists: { a: { g: number } } };
    const head = JSON.parse(on.data.get(headKey('a', lists.a.g))!) as [[string, { parts: unknown[] }]];
    expect(on.data.size).toBe(2 + head[0][1].parts.length);
  });
});

describe('damage', () => {
  const headOf = (on: Device, id: string) => [...on.data.keys()].find((key) => parseKey(key)?.id === id && parseKey(key)?.part === null)!;

  it('costs only the lines it is in, and says so, until the person has seen it', async () => {
    const state = stateOf(['a', 'b'], 100);
    const { on } = await having(state);
    const key = headOf(on, 'a');
    const text = on.data.get(key)!;
    const torn = text.replace('"title":"Thing 7"', '"title":"Thing ');
    on.data.set(key, torn);

    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read.trackers.b).toEqual(state.trackers.b);
    expect(read.lists.a!.title).toBe('List a');
    expect(read.lists.a!.items.map(({ id }) => id)).toEqual(itemsOf(100).map(({ id }) => id).filter((id) => id !== 'i7'));
    expect(read.trackers.a).toEqual(state.trackers.a);
    expect(app.last()?.damaged).toEqual([{ id: 'a', title: 'List a', got: 100, had: 101 }]);

    app.save(read);
    await app.flush();
    expect(on.data.get(key)).toBe(torn);
    await expect(app.mentioned(['x'])).rejects.toThrow();
    expect(await app.asideText()).toEqual([torn]);

    const next = open(on);
    expect((await next.load())!.state).toEqual(read);
    expect(next.last()?.damaged).toHaveLength(1);
    next.save(read);
    await next.accept('a');
    expect(on.data.has(key)).toBe(false);
    expect(next.last()?.damaged).toEqual([]);
    expect(await load(on)).toEqual(read);
  });

  it.each(['missing', 'cut short', 'nonsense', 'empty'])('shows a list whose head is %s by what the index says of it', async (how) => {
    const state = stateOf(['a', 'b'], 1000);
    const { on } = await having(state);
    const key = headOf(on, 'a');
    if (how === 'missing') on.data.delete(key);
    else on.data.set(key, how === 'cut short' ? on.data.get(key)!.slice(0, 60) : how === 'empty' ? '' : '{"not": "ours"}');
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read.trackers.b).toEqual(state.trackers.b);
    expect(read.order).toEqual(['a', 'b']);
    expect(read.lists.a!.title).toBe('List a');
    // Its parts were not touched, so everything on it is there.
    expect(read.lists.a!.items).toEqual(state.lists.a!.items);
    expect(read.trackers.a!.entries).toEqual(state.trackers.a!.entries);
    expect(app.last()?.damaged).toEqual([{ id: 'a', title: 'List a', got: 1001, had: null }]);
  });

  it('keeps the rest of a long list that has lost a part', async () => {
    const state = stateOf(['a'], 1000);
    const { on } = await having(state);
    const part = [...on.data].find(([key, value]) => parseKey(key)?.part != null && value.includes('"item"'))![0];
    on.data.delete(part);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read.lists.a!.items).toHaveLength(800);
    expect(read.trackers.a).toEqual(state.trackers.a);
    expect(app.last()?.damaged).toEqual([{ id: 'a', title: 'List a', got: 801, had: 1001 }]);
  });

  it.each([null, 'gibberish', '{"v":4}'])('finds the lists again when the index is %s', async (text) => {
    const state = stateOf(['a', 'b'], 500);
    const { on } = await having(state);
    if (text === null) on.data.delete(INDEX_KEY);
    else on.data.set(INDEX_KEY, text);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read.lists).toEqual(state.lists);
    expect(read.trackers).toEqual(state.trackers);
    app.save({ ...read, order: ['b', 'a'] });
    await app.flush();
    expect((await load(on))!.order).toEqual(['b', 'a']);
  });

  it('is not saved over when storage will not answer, and can be read later', async () => {
    const state = stateOf(['a', 'b']);
    const { on } = await having(state);
    const before = new Map(on.data);
    on.unreadable = (key) => key === headOf(on, 'a');
    const app = open(on);
    expect(await app.load()).toBeNull();
    expect(app.last()?.unread).toBe(true);
    app.save(stateOf(['examples']));
    await app.flush();
    expect(on.data).toEqual(before);
    await expect(app.mentioned(['x'])).rejects.toThrow();

    // Going on without it: the others are there, and what cannot be read is still kept.
    const other = open(on);
    const read = (await other.load(true))!.state as Saved;
    expect(read.trackers.b).toEqual(state.trackers.b);
    expect(read.lists.a!.title).toBe('List a');
    other.save(read);
    await other.flush();
    expect(on.data.get(headOf({ ...on, data: before }, 'a'))).toBe(before.get(headOf({ ...on, data: before }, 'a')));

    on.unreadable = () => false;
    on.data.clear();
    before.forEach((value, key) => on.data.set(key, value));
    expect((await app.load())!.state).toEqual(state);
    expect(app.last()?.unread).toBe(false);
  });

  it('tries more than once before giving up', async () => {
    const { on } = await having(stateOf(['a']));
    let failures = 2;
    on.unreadable = () => failures-- > 0;
    expect(await load(on)).toBeDefined();
  });
});

describe('a full device', () => {
  it('leaves what was saved as it was, says which list is not, and saves it when there is room', async () => {
    const state = stateOf(['a', 'b'], 600);
    const { on, app } = await having(state);
    const size = () => [...on.data.values()].join('').length;
    on.room = size() + 2000;
    const grown = { ...ticked(state, 'b', 'i599'), lists: { ...state.lists, a: { ...state.lists.a!, items: itemsOf(600, 'x'.repeat(50)) } } };
    app.save(grown);
    await app.flush();
    expect(app.last()?.unsaved).toMatchObject({ full: true });
    expect(app.last()?.unsaved?.ids).toContain('a');
    const found = (await load(on))!;
    expect(found.lists).toEqual(state.lists);
    // The half that was written of it is not left to take up room.
    expect(size()).toBeLessThanOrEqual(on.room);

    on.room = Infinity;
    await app.flush();
    expect(app.last()?.unsaved).toBeNull();
    expect(await load(on)).toEqual(grown);
  });

  it('is not harmed when only the index will not fit', async () => {
    const state = stateOf(['a']);
    const { on, app } = await having(state);
    on.refuses = (key) => key === INDEX_KEY;
    const after = ticked(state, 'a', 'i3');
    app.save(after);
    await app.flush();
    expect(app.last()?.unsaved?.ids).toEqual(['a']);
    // The list itself was written, and is found.
    expect(await load(on)).toEqual(after);
  });
});

describe('moving out of the one key', () => {
  const legacy = (state: Partial<Saved>, version = 4) => device(new Map([[LEGACY_KEY, JSON.stringify({ state, version })]]));

  it('happens once, and the old key goes only when the new ones have been read back', async () => {
    const state = stateOf(['a', 'b'], 700, 'A note');
    const on = legacy(state);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read).toEqual(state);
    app.save(read);
    await app.flush();
    expect(on.log.at(-2)).toBe(`write ${INDEX_KEY}`);
    expect(on.log.at(-1)).toMatch(/^remove/);
    expect(on.data.has(LEGACY_KEY)).toBe(false);
    expect(await load(on)).toEqual(state);
  });

  it('may be stopped anywhere, and carries on next time', async () => {
    const state = stateOf(['a', 'b'], 500);
    for (let stop = 0; stop < 40; stop++) {
      const on = legacy(state);
      on.stopAfter = stop;
      const app = open(on);
      const read = (await app.load())!.state as Saved;
      app.save(read);
      void app.flush();
      await new Promise((resolve) => setTimeout(resolve, 5));
      on.stopAfter = Infinity;
      const next = open(on);
      const again = (await next.load())!.state as Saved;
      expect(again).toEqual(state);
      expect(next.last()?.damaged ?? []).toEqual([]);
      next.save(again);
      await next.flush();
      expect(on.data.has(LEGACY_KEY)).toBe(false);
      expect(await load(on)).toEqual(state);
      if (stop > on.log.length) break;
    }
  });

  it('keeps the old key when what was written does not come back the same', async () => {
    const state = stateOf(['a']);
    const on = legacy(state);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    const { read: honest } = on.port;
    on.port.read = async (keys) => (await honest(keys)).map((text) => text && text.slice(0, -5));
    app.save(read);
    await app.flush();
    expect(on.data.has(LEGACY_KEY)).toBe(true);
    expect(app.last()?.unsaved).not.toBeNull();
    on.port.read = honest;
    await app.flush();
    expect(on.data.has(LEGACY_KEY)).toBe(false);
    expect(await load(on)).toEqual(state);
  });

  it('keeps the old key when there is no room for the new ones', async () => {
    const state = stateOf(['a', 'b'], 700);
    const on = legacy(state);
    on.room = on.data.get(LEGACY_KEY)!.length * 1.5;
    const app = open(on);
    app.save((await app.load())!.state as Saved);
    await app.flush();
    expect(app.last()?.unsaved?.full).toBe(true);
    expect(on.data.has(LEGACY_KEY)).toBe(true);
    expect(on.data.has(INDEX_KEY)).toBe(false);
    on.room = Infinity;
    expect(await load(on)).toEqual(state);
  });

  it('hands an older version over to be brought up to date', async () => {
    const seen: number[] = [];
    const on = legacy(stateOf(['a']), 2);
    const app = open(on, (saved, version) => {
      seen.push(version);
      return { ...(saved as Saved), order: ['upgraded'] };
    });
    expect((await app.load())!.state.order).toEqual(['upgraded']);
    expect(seen).toEqual([2]);
  });

  it('sets a damaged old key aside, and does not write over it', async () => {
    const on = device(new Map([[LEGACY_KEY, '{"state":{"lists":']]));
    const app = open(on);
    expect(await app.load()).toBeNull();
    expect(app.last()?.damaged).toEqual([{ id: null, title: '', got: 0, had: null }]);
    app.save(stateOf(['a']));
    await app.flush();
    expect(on.data.get(LEGACY_KEY)).toBe('{"state":{"lists":');
    const next = open(on);
    next.save((await next.load())!.state as Saved);
    expect(next.last()?.damaged).toHaveLength(1);
    await next.accept(null);
    expect(on.data.has(LEGACY_KEY)).toBe(false);
  });

  it('fills a list the new keys have lost from the old one, if that is still there', async () => {
    const state = stateOf(['a', 'b']);
    const { on } = await having(state);
    on.data.set(LEGACY_KEY, JSON.stringify({ state, version: 4 }));
    on.data.delete([...on.data.keys()].find((key) => parseKey(key)?.id === 'a')!);
    const app = open(on);
    const read = (await app.load())!.state as Saved;
    expect(read).toEqual(state);
    app.save(read);
    await app.flush();
    expect(on.data.has(LEGACY_KEY)).toBe(false);
    expect(await load(on)).toEqual(state);
  });
});

it('writes everything again, in the new shape, after an update that changes it', async () => {
  const state = stateOf(['a', 'b'], 500);
  const { on } = await having(state);
  for (const [key, text] of on.data) on.data.set(key, text.replace('"v":4', '"v":3'));
  const seen: number[] = [];
  const upgrade = (saved: unknown, version: number) => {
    seen.push(version);
    return saved as Saved;
  };
  const app = open(on, upgrade);
  app.save((await app.load())!.state as Saved);
  await app.flush();
  expect(seen).toEqual([3]);
  expect([...on.data.values()].some((text) => text.includes('"v":3'))).toBe(false);
  expect(await load(on)).toEqual(state);
});

it('says which words are anywhere in what is saved', async () => {
  const state = stateOf(['a', 'b'], 700, 'a note with 1234abcd in it');
  const { app } = await having(state);
  expect(await app.mentioned(['1234abcd', 'nowhere'])).toEqual(['1234abcd']);
});
