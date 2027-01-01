/** The small parts keeping lists in step is made of. The whole is tested against the real database in supabase/tests/sync*.dbtest.ts. */
import { asExample, createTracker, tick, type Collection } from '@/core';
import { sampleCollections } from '@/data/sample';

import { caller } from '../call';
import { asAnother, createCopies, inParts } from '../copy';
import { allOf, CallError } from '../engine';
import { putTogether } from '../fields';
import { joined } from '../join';
import { movedIn, placed } from '../order';
import { Clock, noteChanges, withDirty } from '../record';
import type { Lists, One, Reply } from '../types';

const listOf = (id: string, ids: string[]): Collection => ({
  id, title: `List ${id}`, kind: 'set', formId: 'plain', ranked: false, wording: { done: 'done', todo: 'to do', noun: 'thing' },
  items: ids.map((one) => ({ id: one, title: `Thing ${one}` })),
});
const oneWith = (list: Collection, sync = true): One => ({
  list, tracker: createTracker(list),
  meta: { origin: 'own', visibility: 'private', archived: false, ...(sync && { sync: { id: 'row', at: 1, dirty: {} } }) },
});
const asLists = (one: One): Lists => ({ lists: { [one.list.id]: one.list }, trackers: { [one.list.id]: one.tracker }, meta: { [one.list.id]: one.meta }, order: [one.list.id] });

describe('order', () => {
  it('says the fewest things that were moved', () => {
    expect(movedIn(['a', 'b', 'c', 'd'], ['d', 'a', 'b', 'c'])).toEqual(['d']);
    expect(movedIn(['a', 'b', 'c'], ['a', 'x', 'b', 'c'])).toEqual(['x']);
    expect(movedIn(['a', 'b', 'c'], ['a', 'c'])).toEqual([]);
  });
  it('puts them after what they come after here, on an order that was changed elsewhere', () => {
    expect(placed(['c', 'b', 'a'], ['a', 'x', 'b', 'c'], new Set(['x']))).toEqual(['c', 'b', 'a', 'x']);
    expect(placed(['a', 'b'], ['x', 'a', 'b'], new Set(['x']))).toEqual(['x', 'a', 'b']);
    expect(placed(['a', 'b'], ['a', 'b'], new Set())).toEqual(['a', 'b']);
  });
});

describe('the name of an example', () => {
  const films = sampleCollections.find(({ id }) => id === 'films')!;
  const example: One = { ...oneWith(films), meta: { ...oneWith(films).meta, origin: 'sample' } };
  const named = (title: string, one = example) => {
    const l = { title, kind: one.list.kind, form: one.list.formId, ranked: one.list.ranked, words: one.list.wording, target: null, rounds: null, see: 'groups' };
    return putTogether(one, { to: 2, l } as unknown as Reply, new Set(), { nameOf: () => undefined }).list.title;
  };
  it('is the new one where the server has only what it used to be called', () => {
    expect(named('Films with Rachel')).toBe('Films');
  });
  it('stays as they wrote it, and so does a list of their own with the old words', () => {
    expect(named('Films with Ola')).toBe('Films with Ola');
    expect(named('Films with Rachel', oneWith({ ...films, id: 'mine' }))).toBe('Films with Rachel');
  });
});

describe('what is written down', () => {
  it('is the part that was changed, and one moment for all of one change', () => {
    const one = oneWith(listOf('l', ['a', 'b']));
    const before = asLists(one);
    let at = 10;
    const next = noteChanges(before, { ...before, trackers: { l: tick(one.tracker, 'a', new Date('2026-05-01T10:00:00Z')) } }, () => (at += 1));
    const { dirty } = next.meta.l!.sync!;
    expect(dirty['entry.done:a']).toBe(11);
    expect(Object.keys(dirty).some((key) => key.endsWith(':b'))).toBe(false);
    expect(new Set(Object.values(dirty))).toEqual(new Set([11]));
  });
  it('is nothing for a list that is in no account', () => {
    const one = oneWith(listOf('l', ['a']), false);
    const before = asLists(one);
    const next = { ...before, trackers: { l: tick(one.tracker, 'a', new Date()) } };
    expect(noteChanges(before, next, () => 1)).toBe(next);
  });
  it('forgets the rest about a thing that was taken off', () => {
    const sync = withDirty({ id: 'row', at: 1, dirty: { 'note.note:a': 1, 'visit.new:a/1': 1, 'note.note:b': 1 } }, ['item.gone:a'], 2);
    expect(sync.dirty).toEqual({ 'note.note:b': 1, 'item.gone:a': 2 });
  });
  it('never says the same time twice, and does not stay ahead of the server', () => {
    const clock = new Clock(() => 1000);
    expect([clock.next(), clock.next()]).toEqual([1000, 1001]);
    clock.heard(500);
    expect(clock.next()).toBe(501);
  });
  it('tells what came with the app from what the person made of it', () => {
    const list = listOf('films', ['a', 'b']);
    const came = { list, tracker: asExample(createTracker(list)) };
    const mine: One = { ...oneWith({ ...list, items: [{ id: 'a', title: 'Mine' }] }), tracker: createTracker({ ...list, items: [{ id: 'a', title: 'Mine' }] }) };
    const dirty = allOf(mine, came, 7);
    expect(dirty).toMatchObject({ 'item.new:a': 0, 'item.gone:b': 7, 'item.title:a': 7 });
  });
});

describe('a list that was on two devices', () => {
  const at = (day: number) => new Date(Date.UTC(2026, 4, day));
  it('has everything of both, and each thing once', () => {
    const there = oneWith(listOf('l', ['a', 'b']));
    const here = oneWith(listOf('l', ['a', 'c']));
    there.tracker = tick(there.tracker, 'a', at(1));
    there.tracker.entries.a = { ...there.tracker.entries.a!, note: 'There' };
    here.tracker = tick(tick(here.tracker, 'a', at(2)), 'c', at(3));
    here.tracker.entries.a = { ...here.tracker.entries.a!, note: 'Here' };
    const both = joined(there, here, undefined, new Set(), new Set());
    expect(both.list.items.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(both.tracker.entries.a).toMatchObject({ status: 'done', doneAt: at(1).toISOString(), note: 'There\n\nHere' });
    expect(both.tracker.entries.c!.status).toBe('done');
  });
  it('leaves off what was taken off elsewhere, unless there is something of theirs on it', () => {
    const here = oneWith(listOf('l', ['a', 'b']));
    here.tracker = tick(here.tracker, 'b', at(1));
    const both = joined(oneWith(listOf('l', [])), here, undefined, new Set(['a', 'b']), new Set());
    expect(both.list.items.map(({ id }) => id)).toEqual(['b']);
  });
  it('is private if it was on either', () => {
    const there = oneWith(listOf('l', ['a']));
    there.meta.visibility = 'friends';
    expect(joined(there, oneWith(listOf('l', ['a'])), undefined, new Set(), new Set()).meta.visibility).toBe('private');
  });
});

describe('the copy from before', () => {
  const device = () => {
    const kept = new Map<string, string>();
    return {
      kept,
      port: {
        keys: async () => [...kept.keys()],
        read: async (keys: readonly string[]) => keys.map((key) => kept.get(key) ?? null),
        write: async (key: string, value: string) => void kept.set(key, value),
        remove: async (keys: readonly string[]) => keys.forEach((key) => kept.delete(key)),
      } as unknown as Parameters<typeof createCopies>[0],
    };
  };
  const lists = asLists(oneWith(listOf('l', ['a'])));

  it('is all there again', async () => {
    const { port } = device();
    const copies = createCopies(port, () => 5);
    await copies.keep('me', lists, ['l']);
    expect(await copies.look('me')).toEqual({ at: 5, lists: 1 });
    expect((await copies.read('me'))[0]!.list).toEqual(lists.lists.l);
  });
  it('is nobody else’s, and goes when somebody else comes', async () => {
    const { port, kept } = device();
    const copies = createCopies(port);
    await copies.keep('me', lists, ['l']);
    expect(await copies.read('them')).toEqual([]);
    expect(await copies.look('them')).toBeNull();
    expect(kept.size).toBe(0);
  });
  it('goes after a month', async () => {
    const { port, kept } = device();
    let now = 0;
    const copies = createCopies(port, () => now);
    await copies.keep('me', lists, ['l']);
    now = 31 * 86_400_000;
    expect(await copies.look('me')).toBeNull();
    expect(kept.size).toBe(0);
  });
  it('says so when there is no room, and leaves nothing half made', async () => {
    const { port, kept } = device();
    let left = 1;
    const write = port.write.bind(port);
    port.write = async (key: string, value: string) => {
      left -= 1;
      if (left < 0) throw new Error('full');
      await write(key, value);
    };
    await expect(createCopies(port).keep('me', lists, ['l'])).rejects.toMatchObject({ why: 'no-copy' });
    expect(kept.size).toBe(0);
  });
  it('is cut after a thing, and never loses a letter', () => {
    const text = JSON.stringify(Array.from({ length: 50 }, (_, at) => ({ at, name: 'x'.repeat(at) })));
    const parts = inParts(text, 200);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.join('')).toBe(text);
    expect(parts.slice(0, -1).every((part) => part.endsWith('}') && part.length <= 200)).toBe(true);
  });
  it('comes back as another list, seen by nobody else and in no account', () => {
    const one = oneWith(listOf('l', ['a', 'b']));
    one.tracker = tick(one.tracker, 'a', new Date('2026-05-01T10:00:00Z'));
    one.tracker.entries.a = { ...one.tracker.entries.a!, viaGroup: 'g', note: 'Mine' };
    one.meta.visibility = 'friends';
    const back = asAnother(one, 'new', '2026-12-31T00:00:00Z');
    expect(back.list).toMatchObject({ id: 'new', title: 'List l (from before)' });
    expect(back.tracker).toMatchObject({ collectionId: 'new', entries: { a: { status: 'done', note: 'Mine' } } });
    expect(back.tracker.entries.a!.viaGroup).toBeUndefined();
    expect(back.meta.visibility).toBe('private');
    expect(back.meta.sync).toBeUndefined();
  });
});

describe('asking the server', () => {
  const answering = (answer: unknown) => ({ rpc: () => ({ abortSignal: async () => answer }) }) as never;
  const kindOf = async (answer: unknown) => caller(answering(answer)).call('x', {}).catch((error: CallError) => `${error.kind} ${error.why}`);
  it('tells one no from another', async () => {
    expect(await caller(answering({ data: 1, error: null, status: 200 })).call('x', {})).toBe(1);
    expect(await kindOf({ error: { message: 'JWT expired', code: 'PGRST301' }, status: 401 })).toMatch(/^signed-out/);
    expect(await kindOf({ error: { message: 'too_many_items', code: 'P0001' }, status: 400 })).toBe('refused too_many_items');
    expect(await kindOf({ error: { message: 'too_many_requests', code: 'P0001' }, status: 400 })).toMatch(/^failed/);
    expect(await kindOf({ error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 })).toMatch(/^offline/);
    expect(await kindOf({ error: { message: 'bad gateway' }, status: 502 })).toMatch(/^failed/);
  });
  it('does not wait for ever, and stops at once', async () => {
    const never = { rpc: () => ({ abortSignal: () => new Promise(() => {}) }) } as never;
    await expect(caller(never, 10).call('x', {})).rejects.toMatchObject({ kind: 'offline' });
    const { call, abort } = caller(never);
    const asked = call('x', {});
    abort();
    await expect(asked).rejects.toMatchObject({ kind: 'offline' });
  });
});
