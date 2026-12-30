import { addItem, createTracker, editCustomItem, reconcile, tick } from '../tracker';
import type { Collection } from '../types';

const collection: Collection = {
  id: 'c',
  title: 'C',
  kind: 'set',
  formId: 'plain',
  ranked: true,
  wording: { done: 'seen', todo: 'to see', noun: 'thing' },
  items: ['a', 'b', 'c'].map((id) => ({ id, title: id })),
};
const start = createTracker(collection);

describe('editCustomItem', () => {
  it('changes only typed-in items', () => {
    const t = addItem(start, { id: 'mine', title: 'Mine' });
    expect(editCustomItem(t, 'mine', { subtitle: 'x' }).customItems).toEqual([
      { id: 'mine', title: 'Mine', subtitle: 'x' },
    ]);
    expect(editCustomItem(t, 'a', { title: 'no' })).toBe(t);
  });
});

describe('reconcile', () => {
  it('leaves a tracker that already fits alone', () => {
    expect(reconcile(collection, start)).toBe(start);
    const t = tick(addItem(start, { id: 'mine', title: 'Mine' }), 'b', new Date(0));
    expect(reconcile(collection, t)).toBe(t);
  });

  it('queues new items, drops vanished ones and keeps their history', () => {
    const t = tick({ ...start, queue: ['c', 'b', 'a'] }, 'a', new Date(0));
    const changed = { ...collection, items: ['b', 'd'].map((id) => ({ id, title: id })) };
    const next = reconcile(changed, t);
    expect(next.queue).toEqual(['b', 'd']);
    expect(next.entries).toEqual(t.entries);
  });
});
