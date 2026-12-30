import { addItem, createTracker, startAgain, tick, untickInPlace, type Collection, type Tracker } from '@/core';

import { carriedOver } from '../carriedOver';

const list = {
  id: 'shop', title: 'Shop', kind: 'checklist', ranked: false, formId: 'fridge-pad',
  wording: { todo: 'to get', done: 'got', noun: 'item' },
  items: [{ id: 'milk', title: 'Milk' }, { id: 'eggs', title: 'Eggs' }],
} as unknown as Collection;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 29, 10, minute));
const typed = (minute: number) => `custom-${at(minute).getTime().toString(36)}-0000abc`;
const type = (tracker: Tracker, minute: number) => addItem(tracker, { id: typed(minute), title: 'Typed' });

describe('carriedOver', () => {
  test('says nothing in the first round', () => {
    expect(carriedOver(createTracker(list), list)).toBeUndefined();
  });

  test('new items stay new through ticks and unticks, until the next round', () => {
    let tracker = type(createTracker(list), 0); // ticked
    tracker = tick(tracker, typed(0), at(1));
    tracker = type(tracker, 2); // typed after the last tick, and left
    tracker = startAgain(tracker, list, at(3));
    const before = ['milk', 'eggs', typed(0), typed(2)].sort();
    expect(carriedOver(tracker, list)?.sort()).toEqual(before);

    tracker = type(tracker, 4);
    tracker = tick(tracker, 'milk', at(5));
    tracker = untickInPlace(tracker, list, 'milk');
    expect(tracker.order).toContain(typed(4));
    expect(carriedOver(tracker, list)?.sort()).toEqual(before);

    tracker = startAgain(tick(tracker, 'milk', at(6)), list, at(7));
    expect(carriedOver(tracker, list)).toContain(typed(4));
  });
});
