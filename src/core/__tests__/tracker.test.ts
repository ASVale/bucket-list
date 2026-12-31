import { sampleCollections, sampleSeeds } from '@/data/sample';

import { answer, beginRating } from '../rating';
import {
  addItem,
  allItems,
  applyRating,
  createTracker,
  emptyRatings,
  nextUp,
  removeCustomItem,
  setDoneAt,
  setNote,
  statsOf,
  tick,
  toViews,
  untick,
} from '../tracker';
import type { Collection, ItemView, Tracker } from '../types';
import { visitsOf } from '../visits';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

function makeCollection(n: number): Collection {
  return {
    id: 'col',
    title: 'Test list',
    kind: 'set',
    formId: 'plain',
    ranked: true,
    wording: { done: 'visited', todo: 'to visit', noun: 'place' },
    items: Array.from({ length: n }, (_, i) => ({ id: `i${i}`, title: `Item ${i}` })),
  };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

const collection = deepFreeze(makeCollection(4));
const fresh = () => deepFreeze(createTracker(collection));
const jan = new Date('2025-01-10T12:00:00.000Z');
const feb = new Date('2025-02-10T12:00:00.000Z');
const custom = { id: 'mine', title: 'My own' };
const ids = (views: ItemView[]) => views.map((v) => v.id);

/** A tracker with i0 done and rated, with a note. */
function ratedTracker(): Tracker {
  let t = tick(fresh(), 'i0', jan);
  t = setNote(t, 'i0', 'great');
  t = applyRating(t, beginRating(t.ratings, 'i0', 'loved'));
  return deepFreeze(t);
}

describe('createTracker', () => {
  it('queues every item in list order with no progress when unseeded', () => {
    expect(createTracker(collection)).toEqual({
      collectionId: 'col',
      entries: {},
      queue: ['i0', 'i1', 'i2', 'i3'],
      shortlist: [],
      ratings: emptyRatings(),
      customItems: [],
    });
  });

  it('records seeded done items and keeps them out of the queue', () => {
    const t = createTracker(collection, {
      done: [{ itemId: 'i1', doneAt: jan.toISOString(), note: 'n' }],
    });
    expect(t.entries.i1).toMatchObject({ status: 'done', doneAt: jan.toISOString(), note: 'n' });
    expect(t.queue).toEqual(['i0', 'i2', 'i3']);
  });

  it('ignores unknown and duplicate ids in the seed', () => {
    const t = createTracker(collection, {
      done: [
        { itemId: 'nope', doneAt: jan.toISOString(), sentiment: 'loved' },
        { itemId: 'i0', doneAt: jan.toISOString(), sentiment: 'loved' },
        { itemId: 'i0', doneAt: feb.toISOString(), sentiment: 'meh' },
      ],
      queueFirst: ['ghost', 'i2', 'i2'],
    });
    expect(Object.keys(t.entries)).toEqual(['i0']);
    expect(t.entries.i0.doneAt).toBe(jan.toISOString());
    expect(t.ratings).toEqual({ loved: ['i0'], liked: [], meh: [] });
    expect(t.queue).toEqual(['i2', 'i1', 'i3']);
  });

  it('puts queueFirst ids at the top in the given order, skipping done ones', () => {
    const t = createTracker(collection, {
      done: [{ itemId: 'i1', doneAt: jan.toISOString() }],
      queueFirst: ['i3', 'i1', 'i2'],
    });
    expect(t.queue).toEqual(['i3', 'i2', 'i0']);
  });

  it('puts seeded due dates on things still to do, which stay in the queue', () => {
    const t = createTracker(collection, {
      done: [{ itemId: 'i1', doneAt: jan.toISOString() }],
      queueFirst: ['i3'],
      due: [
        { itemId: 'i3', on: '2025-03-01', at: '18:30' },
        { itemId: 'i0', on: '2025-03-02' },
        { itemId: 'i0', on: '2025-04-02' },
        { itemId: 'i1', on: '2025-03-03' },
        { itemId: 'i2', on: '2025-02-31' },
        { itemId: 'nope', on: '2025-03-04' },
      ],
    });
    expect(t.entries.i3).toEqual({ itemId: 'i3', status: 'todo', due: { on: '2025-03-01', at: '18:30' } });
    expect(t.entries.i0.due).toEqual({ on: '2025-03-02' });
    expect(t.entries.i1).toEqual({ itemId: 'i1', status: 'done', doneAt: jan.toISOString() });
    expect(Object.keys(t.entries).sort()).toEqual(['i0', 'i1', 'i3']);
    expect(t.queue).toEqual(['i3', 'i0', 'i2']);
  });

  it('rates seeded sentiments in array order, earlier being higher', () => {
    const t = createTracker(collection, {
      done: [
        { itemId: 'i2', doneAt: jan.toISOString(), sentiment: 'liked' },
        { itemId: 'i0', doneAt: feb.toISOString(), sentiment: 'liked' },
      ],
    });
    expect(t.ratings.liked).toEqual(['i2', 'i0']);
  });

  it('keeps the times a seeded thing was gone back to, oldest first, and counts none of them', () => {
    const later = [
      { id: 'v3', at: '2026-05-23T09:30:00.000Z', note: '  Lyon by train.  ' },
      { id: 'v2', at: '2025-08-30T10:00:00.000Z', note: 'Brittany.' },
    ];
    const seed = deepFreeze({
      done: [
        { itemId: 'i0', doneAt: jan.toISOString(), sentiment: 'loved' as const, visits: later },
        { itemId: 'i1', doneAt: feb.toISOString(), visits: [] },
        { itemId: 'i2', doneAt: feb.toISOString() },
      ],
    });
    const t = createTracker(collection, seed);
    const plain = createTracker(collection, { done: seed.done.map(({ visits: _visits, ...done }) => done) });

    // Three times in all: the first is the entry's own day, and the two later ones are in order.
    expect(t.entries.i0.doneAt).toBe(jan.toISOString());
    expect(visitsOf(t.entries.i0).map(({ id }) => id)).toEqual(['v2', 'v3']);
    expect(visitsOf(t.entries.i0)[1].note).toBe('Lyon by train.');
    const view = toViews(collection, t).find(({ id }) => id === 'i0')!;
    expect([view.doneAt, ...view.visits!.map(({ at }) => at)]).toEqual([jan.toISOString(), later[1].at, later[0].at]);
    // None given is none kept, not an empty list.
    expect(t.entries.i1).not.toHaveProperty('visits');
    expect(t.entries.i2).not.toHaveProperty('visits');

    // Nothing that is counted or scored knows they are there.
    const bare = ({ visits: _visits, ...entry }: Tracker['entries'][string]) => entry;
    expect({ ...t, entries: { ...t.entries, i0: bare(t.entries.i0) } }).toEqual(plain);
    const counted = (views: ItemView[]) => views.map(({ visits: _visits, ...rest }) => rest);
    expect(counted(toViews(collection, t))).toEqual(counted(toViews(collection, plain)));
    expect(statsOf(toViews(collection, t))).toEqual(statsOf(toViews(collection, plain)));
  });

  it('gives the example France its three trips and one first day', () => {
    const countries = sampleCollections.find(({ id }) => id === 'countries')!;
    const seeded = sampleSeeds.countries.done!.find(({ itemId }) => itemId === 'france')!;
    const t = createTracker(countries, sampleSeeds.countries);
    const france = toViews(countries, t).find(({ id }) => id === 'france')!;
    const days = [france.doneAt!, ...france.visits!.map(({ at }) => at)];
    expect(days).toHaveLength(3);
    expect(france.doneAt).toBe(seeded.doneAt);
    expect([...days].sort()).toEqual(days);
    // One country, however often: the same count as with no going back at all.
    const without = { ...sampleSeeds.countries, done: sampleSeeds.countries.done!.map(({ visits: _visits, ...done }) => done) };
    expect(statsOf(toViews(countries, t))).toEqual(statsOf(toViews(countries, createTracker(countries, without))));
  });

  it('passes over a seeded visit that makes no sense, or that is there twice', () => {
    const t = createTracker(collection, {
      done: [
        {
          itemId: 'i0',
          doneAt: jan.toISOString(),
          visits: [
            { id: 'a', at: '2025-08-30T10:00:00.000Z' },
            { id: 'a', at: '2025-09-30T10:00:00.000Z' },
            { id: '', at: '2025-10-30T10:00:00.000Z' },
            { id: 'b', at: 'some day' },
          ],
        },
        // The same thing seeded twice: the second is passed over, and its visits with it.
        { itemId: 'i0', doneAt: feb.toISOString(), visits: [{ id: 'c', at: '2026-01-01T10:00:00.000Z' }] },
      ],
      // Not done, so there is nothing to have gone back to.
      due: [{ itemId: 'i1', on: '2027-01-01' }],
    });
    expect(visitsOf(t.entries.i0)).toEqual([{ id: 'a', at: '2025-08-30T10:00:00.000Z' }]);
    expect(t.entries.i1).not.toHaveProperty('visits');
  });

  it('does not mutate the collection or seed', () => {
    const seed = deepFreeze({ done: [{ itemId: 'i0', doneAt: jan.toISOString() }], queueFirst: ['i2'] });
    expect(() => createTracker(collection, seed)).not.toThrow();
  });
});

describe('tick', () => {
  it('marks the item done with an ISO date and removes it from the queue', () => {
    const t = tick(fresh(), 'i1', jan);
    expect(t.entries.i1).toEqual({ itemId: 'i1', status: 'done', doneAt: '2025-01-10T12:00:00.000Z' });
    expect(t.queue).toEqual(['i0', 'i2', 'i3']);
  });

  it('returns the same tracker when the item is already done', () => {
    const once = deepFreeze(tick(fresh(), 'i1', jan));
    expect(tick(once, 'i1', feb)).toBe(once);
  });

  it('keeps a note written before the tick', () => {
    const t = tick(deepFreeze(setNote(fresh(), 'i1', 'soon')), 'i1', jan);
    expect(t.entries.i1.note).toBe('soon');
  });
});

describe('untick', () => {
  it('returns the item to the top of the queue, keeping only its note', () => {
    const t = untick(ratedTracker(), 'i0');
    expect(t.entries.i0).toEqual({ itemId: 'i0', status: 'todo', note: 'great' });
    expect(t.queue).toEqual(['i0', 'i1', 'i2', 'i3']);
    expect(t.ratings).toEqual(emptyRatings());
  });

  it('puts a later item above earlier ones', () => {
    const t = untick(deepFreeze(tick(fresh(), 'i2', jan)), 'i2');
    expect(t.queue).toEqual(['i2', 'i0', 'i1', 'i3']);
  });

  it('returns the same tracker for an item that is not done', () => {
    const t = fresh();
    expect(untick(t, 'i0')).toBe(t);
  });
});

describe('setDoneAt', () => {
  it('changes the date of a done item', () => {
    const t = setDoneAt(ratedTracker(), 'i0', feb);
    expect(t.entries.i0).toMatchObject({ doneAt: feb.toISOString(), note: 'great', sentiment: 'loved' });
  });

  it('returns the same tracker for a to-do item', () => {
    const t = fresh();
    expect(setDoneAt(t, 'i0', feb)).toBe(t);
  });
});

describe('setNote', () => {
  it('trims the note on a to-do item', () => {
    const t = setNote(fresh(), 'i0', '  hello  ');
    expect(t.entries.i0).toEqual({ itemId: 'i0', status: 'todo', note: 'hello' });
    expect(t.queue).toEqual(['i0', 'i1', 'i2', 'i3']);
  });

  it.each(['', '   \n\t'])('clears the note for %j without undoing the item', (note) => {
    const t = setNote(ratedTracker(), 'i0', note);
    expect(t.entries.i0).not.toHaveProperty('note');
    expect(t.entries.i0.status).toBe('done');
  });
});

describe('applyRating', () => {
  it('stores the sentiment on the entry and places the item in the band', () => {
    const t = ratedTracker();
    expect(t.entries.i0.sentiment).toBe('loved');
    expect(t.ratings.loved).toEqual(['i0']);
  });

  it('leaves the tracker unchanged for an item that is not done', () => {
    const t = fresh();
    expect(applyRating(t, beginRating(t.ratings, 'i0', 'loved'))).toBe(t);
  });

  it('moves a re-rated item to its new band', () => {
    const start = ratedTracker();
    const t = applyRating(start, beginRating(start.ratings, 'i0', 'meh'));
    expect(t.ratings).toEqual({ loved: [], liked: [], meh: ['i0'] });
    expect(t.entries.i0.sentiment).toBe('meh');
  });

  it('places the item according to the answers given', () => {
    const start = deepFreeze(tick(ratedTracker(), 'i1', feb));
    const t = applyRating(start, answer(beginRating(start.ratings, 'i1', 'loved'), 'worse'));
    expect(t.ratings.loved).toEqual(['i0', 'i1']);
  });
});

describe('addItem and removeCustomItem', () => {
  it('adds a typed item to the bottom of the queue', () => {
    const t = addItem(fresh(), custom);
    expect(t.customItems).toEqual([custom]);
    expect(t.queue).toEqual(['i0', 'i1', 'i2', 'i3', 'mine']);
    expect(ids(allItems(collection, t).map((i) => ({ ...i, status: 'todo' })))).toEqual(t.queue);
  });

  it('does not add the same custom item twice', () => {
    const t = deepFreeze(addItem(fresh(), custom));
    expect(addItem(t, custom)).toBe(t);
  });

  it('removes a custom item along with its entry, queue slot and rating', () => {
    let t = deepFreeze(tick(deepFreeze(addItem(fresh(), custom)), 'mine', jan));
    t = deepFreeze(applyRating(t, beginRating(t.ratings, 'mine', 'liked')));
    expect(removeCustomItem(t, 'mine')).toEqual(createTracker(collection));
  });

  it('removes a queued custom item', () => {
    const t = removeCustomItem(deepFreeze(addItem(fresh(), custom)), 'mine');
    expect(t.queue).toEqual(['i0', 'i1', 'i2', 'i3']);
    expect(t.customItems).toEqual([]);
  });

  it('will not remove a collection item', () => {
    const t = fresh();
    expect(removeCustomItem(t, 'i0')).toBe(t);
  });
});

describe('toViews', () => {
  it('lists to-do items in queue order with 1-based ranks, then done most recent first', () => {
    const t = deepFreeze({
      ...createTracker(collection, {
        done: [
          { itemId: 'i0', doneAt: jan.toISOString() },
          { itemId: 'i1', doneAt: feb.toISOString() },
        ],
        queueFirst: ['i3'],
      }),
    });
    const views = toViews(collection, t);
    expect(ids(views)).toEqual(['i3', 'i2', 'i1', 'i0']);
    expect(views.map((v) => v.rank)).toEqual([1, 2, undefined, undefined]);
  });

  it('gives a score and sentiment only to rated items', () => {
    const t = deepFreeze(tick(ratedTracker(), 'i1', feb));
    const views = toViews(collection, t);
    const rated = views.find((v) => v.id === 'i0')!;
    expect(rated).toMatchObject({ score: 10, sentiment: 'loved', note: 'great', title: 'Item 0' });
    expect(views.find((v) => v.id === 'i1')).not.toHaveProperty('score');
    expect(views.find((v) => v.id === 'i2')).not.toHaveProperty('score');
  });

  it('includes the note of a queued to-do item', () => {
    const t = deepFreeze(setNote(fresh(), 'i2', 'hi'));
    expect(toViews(collection, t).find((v) => v.id === 'i2')?.note).toBe('hi');
  });

  it('shows items missing from the queue as to-do at the end', () => {
    const views = toViews(deepFreeze(makeCollection(6)), fresh());
    expect(ids(views)).toEqual(['i0', 'i1', 'i2', 'i3', 'i4', 'i5']);
    expect(views.map((v) => v.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(views[5].status).toBe('todo');
  });

  it('keeps the note of a to-do item that is missing from the queue', () => {
    const t = deepFreeze(setNote(fresh(), 'i4', 'remember'));
    expect(toViews(makeCollection(5), t).find((v) => v.id === 'i4')?.note).toBe('remember');
  });

  it('never lists an item twice, even if the queue repeats it or holds a done or unknown id', () => {
    const t = deepFreeze({
      ...tick(fresh(), 'i0', jan),
      queue: ['i1', 'i1', 'i0', 'ghost', 'i2', 'i3'],
    });
    const views = toViews(collection, t);
    expect(ids(views)).toEqual(['i1', 'i2', 'i3', 'i0']);
    expect(views.map((v) => v.rank)).toEqual([1, 2, 3, undefined]);
  });

  it('orders done items by instant when seeded dates use different UTC offsets', () => {
    const t = createTracker(collection, {
      done: [
        { itemId: 'i0', doneAt: '2025-01-02T01:00:00+05:00' }, // 2025-01-01T20:00Z
        { itemId: 'i1', doneAt: '2025-01-01T22:00:00Z' },
      ],
    });
    expect(ids(toViews(collection, t)).slice(-2)).toEqual(['i1', 'i0']);
  });

  it('includes done custom items', () => {
    const t = tick(deepFreeze(addItem(fresh(), custom)), 'mine', jan);
    expect(toViews(collection, deepFreeze(t)).at(-1)).toMatchObject({ id: 'mine', status: 'done' });
  });
});

describe('statsOf and nextUp', () => {
  it('reports zero percent for an empty list', () => {
    expect(statsOf([])).toEqual({ total: 0, done: 0, todo: 0, percent: 0 });
    expect(nextUp([])).toBeNull();
  });

  it.each([
    [1, 33],
    [2, 67],
    [3, 100],
  ])('rounds %i of 3 done to %i percent', (done, percent) => {
    let t = createTracker(makeCollection(3));
    for (let i = 0; i < done; i++) t = tick(t, `i${i}`, jan);
    expect(statsOf(toViews(makeCollection(3), t))).toEqual({ total: 3, done, todo: 3 - done, percent });
  });

  it('returns the top of the queue as next up', () => {
    const t = createTracker(collection, { queueFirst: ['i2'] });
    expect(nextUp(toViews(collection, t))?.id).toBe('i2');
  });

  it('returns null when everything is done', () => {
    const one = makeCollection(1);
    expect(nextUp(toViews(one, tick(createTracker(one), 'i0', jan)))).toBeNull();
  });
});
