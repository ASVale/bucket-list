import type { ItemView } from '@/core';

import { buildShelves, findMove, rackOrder, shiftAt, summarise, type RackPlace } from '../model';
import { hopPath, idlePick, livePick, pickReducer } from '../pick';

const view = (id: string, status: 'todo' | 'done', facts?: ItemView['facts']): ItemView => ({
  id,
  title: id,
  status,
  ...(facts ? { facts } : {}),
});
// 'A' is filled, 'a' is empty; the id is the lower-case letter.
const places = (text: string): RackPlace[] =>
  [...text].map((c) => ({ id: c.toLowerCase(), filled: c !== c.toLowerCase() }));

describe('rack order and shelves', () => {
  const done = [view('new', 'done'), view('old', 'done')];
  const todo = [view('n1', 'todo'), view('n2', 'todo'), view('n3', 'todo')];

  it('puts filled first, oldest first, then the queue', () => {
    expect(rackOrder(done, todo).map((item) => item.id)).toEqual(['old', 'new', 'n1', 'n2', 'n3']);
  });

  it('splits into shelves and marks next', () => {
    const shelves = buildShelves(rackOrder(done, todo), 'n1', 4);
    expect(shelves.map((shelf) => shelf.containers.length)).toEqual([4, 1]);
    expect(shelves[0].containers[2]).toMatchObject({ slot: 2, column: 2, isNext: true, filled: false });
    expect(shelves[1].containers[0]).toMatchObject({ slot: 4, shelf: 1, column: 0 });
    expect(buildShelves([], null, 4)).toEqual([]);
  });
});

describe('summarise', () => {
  it('ignores items without the fact and keeps the first on a tie', () => {
    const done = [
      view('c', 'done', { tempC: 9 }),
      view('b', 'done'),
      view('x', 'done', { tempC: 'cold' }),
      view('a', 'done', { tempC: 9 }),
      view('z', 'done', { tempC: 14 }),
    ];
    const summary = summarise(done, 'tempC');
    expect(summary).toMatchObject({ count: 3, min: 9, max: 14 });
    expect(summary?.minItem.id).toBe('a');
    expect(summary?.readings.map((reading) => reading.item.id)).toEqual(['z', 'a', 'c']);
  });
  it('is null with nothing to sum up', () => {
    expect(summarise([view('a', 'done')], 'tempC')).toBeNull();
    expect(summarise([], 'tempC')).toBeNull();
  });
});

describe('findMove', () => {
  it.each([
    ['ticked from down the queue', 'ABcdef', 'ABEcdf', { id: 'e', from: 4, to: 2, isFilled: true }],
    ['ticked where it stands', 'ABcd', 'ABCd', { id: 'c', from: 2, to: 2, isFilled: true }],
    ['ticked second in the queue', 'ABcd', 'ABDc', { id: 'd', from: 3, to: 2, isFilled: true }],
    ['undone', 'ABCde', 'BCade', { id: 'a', from: 0, to: 2, isFilled: false }],
    ['undone, neighbours', 'ABc', 'Bac', { id: 'a', from: 0, to: 1, isFilled: false }],
    ['made next', 'Abcde', 'Aebcd', { id: 'e', from: 4, to: 1, isFilled: false }],
  ])('%s', (_name, before, after, expected) => {
    expect(findMove(places(before), places(after))).toMatchObject(expected);
  });
  it('is null when nothing or too much changed', () => {
    expect(findMove(places('ABc'), places('ABc'))).toBeNull();
    expect(findMove(places('ab'), places('abc'))).toBeNull();
    expect(findMove(places('abcdef'), places('fbcdea'))).toBeNull();
    expect(findMove(places('abc'), places('abd'))).toBeNull();
    expect(findMove([], [])).toBeNull();
  });
});

describe('shiftAt', () => {
  it('shifts only what lay between', () => {
    const slots = [0, 1, 2, 3, 4, 5];
    expect(slots.map((slot) => shiftAt(slot, { from: 4, to: 1 }))).toEqual([0, 0, -1, -1, -1, 0]);
    expect(slots.map((slot) => shiftAt(slot, { from: 1, to: 4 }))).toEqual([0, 1, 1, 1, 0, 0]);
    expect(slots.map((slot) => shiftAt(slot, null))).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('hopPath', () => {
  const ids = Array.from({ length: 60 }, (_, index) => `i${index}`);
  it.each([
    [60, 0, 0],
    [60, 0, 59],
    [60, 50, 3],
    [60, 10, 14],
    [2, 0, 1],
    [3, 2, 2],
  ])('ends on the target without standing still (%i, %i → %i)', (count, start, target) => {
    const path = hopPath(ids.slice(0, count), start, target);
    expect(path[path.length - 1]).toBe(`i${target}`);
    expect(path.length).toBeGreaterThan(4);
    expect(path.every((id, index) => index === 0 || id !== path[index - 1])).toBe(true);
  });
  it('copes with one candidate and with a target that is not there', () => {
    expect(hopPath(['a'], 0, 0)).toEqual(['a']);
    expect(hopPath(['a'], 0, -1)).toEqual([]);
    expect(hopPath([], 0, 0)).toEqual([]);
  });
});

describe('pick machine', () => {
  const item = view('a', 'todo');
  const rolled = pickReducer(idlePick, { type: 'rolled', pool: 'todo', item, path: ['b', 'a'] });

  it('goes idle → shuffling → revealed → idle', () => {
    expect(rolled).toMatchObject({ phase: 'shuffling', itemId: 'a', roll: 1 });
    const landed = pickReducer(rolled, { type: 'landed' });
    expect(landed.phase).toBe('revealed');
    expect(pickReducer(landed, { type: 'dismissed' })).toMatchObject({ phase: 'idle', itemId: null });
    expect(pickReducer(idlePick, { type: 'landed' }).phase).toBe('idle');
  });
  it('stays idle and says so when nothing qualifies', () => {
    const empty = pickReducer(idlePick, { type: 'rolled', pool: 'todo', item: null, path: [] });
    expect(empty).toMatchObject({ phase: 'idle', nothingToPick: true, itemId: null });
  });
  it('reads as idle once the pick is ticked or removed underneath it', () => {
    expect(livePick(rolled, () => item).item).toBe(item);
    expect(livePick(rolled, () => view('a', 'done')).state.phase).toBe('idle');
    expect(livePick(rolled, () => undefined).item).toBeNull();
  });
});
