/** What Settings says of the lists and the account they are in. */
import { createTracker, type Collection } from '@/core';
import type { Trouble } from '@/services/sync/status';

import { howItStands, whatWasLeft } from '../inAccountWords';

const list: Collection = {
  id: 'l', title: 'Trip', kind: 'set', formId: 'plain', ranked: false, wording: { done: 'done', todo: 'to do', noun: 'thing' },
  items: [{ id: 'a', title: 'Boots' }, { id: 'b', title: 'Hat' }],
};

it('says that it is saved only when it is', () => {
  expect(howItStands({ state: 'saved', trouble: null }).title).toBe('Saved to your account');
  expect(howItStands({ state: 'offline', trouble: null })).toMatchObject({ title: 'Waiting for a connection', canTry: true });
  expect(howItStands({ state: 'saving', trouble: null }).title).not.toBe('Saved to your account');
});

it('has something to say of every trouble, and never that it is saved', () => {
  for (const trouble of ['signed-out', 'others-lists', 'no-copy', 'server', 'refused'] satisfies Trouble[]) {
    const { title, text } = howItStands({ state: 'problem', trouble });
    expect(title).not.toBe('Saved to your account');
    expect(text.length).toBeGreaterThan(20);
  }
});

it('names what could not be saved, and says once that a list is full', () => {
  const [lists, trackers] = [{ l: list }, { l: createTracker(list) }];
  const full = whatWasLeft([{ listId: 'l', itemId: 'a', why: 'too_many_items' }, { listId: 'l', itemId: 'b', why: 'too_many_items' }], lists, trackers);
  expect(full.map(({ what }) => what)).toEqual(['“Trip”']);
  expect(full[0]!.why).toContain('2,000');
  const churned = whatWasLeft([{ listId: 'l', itemId: 'a', why: 'too_many_removed' }, { listId: 'l', itemId: 'b', why: 'too_much_kept' }], lists, trackers);
  expect(churned.map(({ what }) => what)).toEqual(['“Trip”', '“Hat” on “Trip”']);
  expect(whatWasLeft([{ listId: 'l', itemId: 'b', why: 'unsafe_text' }], lists, trackers)[0]!.what).toBe('“Hat” on “Trip”');
  expect(whatWasLeft([{ listId: 'gone', itemId: null, why: 'x' }], lists, trackers)).toEqual([]);
});
