import type { Collection, CollectionId, Item, ItemId, Tracker } from '@/core';

import { somethingGone, watchWording } from '../wording';

const id = 'films' as CollectionId;
const item = (title: string, subtitle?: string): Item => ({ id: title as ItemId, title, ...(subtitle ? { subtitle } : {}) });
const lists = (title: string, items: Item[], more: Partial<Tracker> = {}) => ({
  lists: { [id]: { id, title, items } as unknown as Collection },
  trackers: { [id]: { collectionId: id, entries: {}, queue: [], ratings: {}, customItems: [], ...more } as unknown as Tracker },
});

describe('words that have been taken away', () => {
  const before = lists('Films', [item('Alien'), item('Heat', 'Mann')]);

  it('is not set off by ticking, adding or the same thing again', () => {
    expect(somethingGone(before, before)).toBe(false);
    expect(somethingGone(before, lists('Films', [item('Alien'), item('Heat', 'Mann'), item('Ran')]))).toBe(false);
    const ticked = lists('Films', before.lists[id].items, {
      entries: { ['Alien' as ItemId]: { itemId: 'Alien' as ItemId, status: 'done', note: 'Loved it' } },
    });
    expect(somethingGone(before, ticked)).toBe(false);
  });

  it('notices an item removed or renamed, a note rubbed out, and a list deleted or renamed', () => {
    expect(somethingGone(before, lists('Films', [item('Alien')]))).toBe(true);
    expect(somethingGone(before, lists('Films', [item('Alien'), item('Heat 2', 'Mann')]))).toBe(true);
    expect(somethingGone(before, lists('Films', [item('Alien'), item('Heat')]))).toBe(true);
    expect(somethingGone(before, lists('Movies', before.lists[id].items))).toBe(true);
    expect(somethingGone(before, { lists: {}, trackers: {} })).toBe(true);
    const noted = lists('Films', before.lists[id].items, {
      entries: { ['Alien' as ItemId]: { itemId: 'Alien' as ItemId, status: 'done', note: 'Loved it' } },
    });
    expect(somethingGone(noted, before)).toBe(true);
    const typed = lists('Films', [], { customItems: [item('Ran')] });
    expect(somethingGone(typed, lists('Films', []))).toBe(true);
  });

  it('tells whoever is keeping a copy, and stops when asked', () => {
    let heard: ((now: typeof before, was: typeof before) => void) | null = null;
    const store = {
      subscribe: (listener: (now: typeof before, was: typeof before) => void) => {
        heard = listener;
        return () => { heard = null; };
      },
    };
    const forget = jest.fn();
    const stop = watchWording(store, forget);
    heard!(lists('Films', [item('Alien'), item('Heat', 'Mann'), item('Ran')]), before);
    expect(forget).not.toHaveBeenCalled();
    heard!(lists('Films', [item('Alien')]), before);
    expect(forget).toHaveBeenCalledTimes(1);
    stop();
    expect(heard).toBeNull();
  });
});
