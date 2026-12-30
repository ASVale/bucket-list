/** What the list store does with ids and text that were not written in good faith. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Collection } from '@/core';

import { LEGACY_KEY } from '../saving';
import { canEditItem, getCollection, STORAGE_VERSION, useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const BUILT_IN = ['constructor', '__proto__', 'toString', 'hasOwnProperty'];
/** A right-to-left override, a bell, a zero-width space and an isolate. */
const NASTY = '\u202e\u0007\u200b\u2066';
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;

/** Every string anywhere in a value. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(strings);
}

beforeEach(() => s().eraseAll());

describe('ids that every object has', () => {
  it.each(BUILT_IN)('"%s" is not a list, and nothing can be done to it', (id) => {
    const before = JSON.stringify({ ...s() });
    expect(getCollection(id)).toBeUndefined();
    expect(canEditItem(id, 'x')).toBe(false);
    expect(s().addItem(id, 'Milk')).toBeNull();
    expect(s().duplicateList(id)).toBeNull();
    s().renameList(id, 'Mine');
    s().setVisibility(id, 'friends');
    s().setListDetails(id, { ranked: false });
    s().archiveList(id);
    s().tick(id, 'x');
    s().unrate('films', id);
    s().deleteList(id);
    expect(JSON.stringify({ ...s() })).toBe(before);
    expect(({} as Record<string, unknown>).visibility).toBeUndefined();
  });

  it('does not let a saved file slip one in', async () => {
    const saved = `{"state":{"order":["constructor","__proto__","films"],"meta":{"__proto__":{"visibility":"friends"},"constructor":{"visibility":"friends"}},"trackers":{},"lists":{"__proto__":{"id":"__proto__","title":"x","items":[],"wording":{}}}},"version":${STORAGE_VERSION}}`;
    await AsyncStorage.setItem(LEGACY_KEY, saved);
    await useStore.persist.rehydrate();
    expect(s().order[0]).toBe('films');
    expect(s().order).not.toContain('constructor');
    expect(getCollection('__proto__')).toBeUndefined();
    expect(Object.getPrototypeOf(s().meta)).toBe(Object.prototype);
  });
});

describe('text', () => {
  const long = (length: number) => NASTY + 'x'.repeat(length);
  const item = {
    title: long(500),
    subtitle: long(9000),
    group: long(500),
    tags: [long(500), 'plain', ' plain ', NASTY, ...Array.from({ length: 40 }, (_, i) => `tag ${i}`)],
    facts: { area: long(500), year: 1999 },
  };
  const wording = { done: long(5000), todo: NASTY, noun: long(5000) };

  const checkItem = (kept: Collection['items'][number]) => {
    expect(kept.title).toHaveLength(120);
    expect(kept.subtitle).toHaveLength(120);
    expect(kept.group).toHaveLength(60);
    expect(kept.tags).toHaveLength(12);
    expect(kept.tags!.slice(0, 2)).toEqual(['x'.repeat(30), 'plain']);
    expect(kept.facts).toEqual({ area: 'x'.repeat(120), year: 1999 });
  };

  it('is cleaned and limited on a list made here', () => {
    const id = s().createList({ title: long(500), kind: 'queue', formId: 'plain', ranked: true, wording, items: [item] })!;
    expect(getCollection(id)!.title).toHaveLength(60);
    expect(getCollection(id)!.wording).toEqual({ done: 'x'.repeat(20), todo: 'to do', noun: 'x'.repeat(20) });
    checkItem(s().trackers[id].customItems[0]);
    expect(strings([getCollection(id), s().trackers[id]]).filter((text) => HIDDEN.test(text))).toEqual([]);
  });

  it('is cleaned and limited on a list from somewhere else', () => {
    s().addList({
      id: 'community-x', title: long(500), kind: 'set', formId: 'plain', ranked: false, wording,
      sharedWith: long(500), items: [{ id: 'a', ...item }, { id: 'b', title: NASTY }],
    });
    const list = getCollection('community-x')!;
    expect(list.title).toHaveLength(60);
    expect(list.sharedWith).toHaveLength(120);
    checkItem(list.items[0]);
    expect(list.items[1].title).toBe('Untitled');
    expect(strings(list).filter((text) => HIDDEN.test(text))).toEqual([]);
  });

  it('is cleaned and limited when it is changed', () => {
    const id = s().createList({ title: 'A', kind: 'queue', formId: 'plain', ranked: true, wording: { done: 'a', todo: 'b', noun: 'c' } })!;
    const itemId = s().addItem(id, `Mi${NASTY}lk`)!;
    s().setItemDetails(id, itemId, item);
    s().renameList(id, `Good${NASTY} list`);
    s().setNote(id, itemId, `one${NASTY}\r\ntwo ${'x'.repeat(5000)}`);
    const [kept] = s().trackers[id].customItems;
    expect(kept.title).toBe('Milk');
    expect([kept.subtitle!.length, kept.group!.length, kept.tags!.length]).toEqual([120, 60, 12]);
    expect(getCollection(id)!.title).toBe('Good list');
    const note = s().trackers[id].entries[itemId].note!;
    expect(note.startsWith('one\ntwo x')).toBe(true);
    expect(note).toHaveLength(2000);
  });

  it('leaves the sample lists exactly as they ship', () => {
    const films = getCollection('films')!;
    s().deleteList('films');
    s().addList(films);
    expect(getCollection('films')).toEqual(films);
  });
});
