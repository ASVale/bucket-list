import type { Item } from '@/core';

import { lookOfDraft, sameList, type Unmade } from '../previewData';

const items: Item[] = [{ id: 'a', title: 'Middlemarch' }, { id: 'b', title: 'Emma' }];
const draft = (more: Partial<Unmade> = {}): Unmade => ({
  title: 'Books to read',
  kind: 'queue',
  ranked: false,
  wording: { done: 'read', todo: 'to read', noun: 'book' },
  items,
  ...more,
});

describe('whether two looks show the same list', () => {
  const look = lookOfDraft(draft(), 'bedside-books');

  it('is so when only the style differs', () => {
    expect(sameList(look, lookOfDraft(draft(), 'beer-mats'))).toBe(true);
  });

  it('is not when anything that is drawn differs', () => {
    const others: Partial<Unmade>[] = [
      { title: 'Books' },
      { kind: 'set' },
      { ranked: true },
      { wording: { done: 'finished', todo: 'to read', noun: 'book' } },
      { items: items.slice(1) },
      { items: [items[0], { id: 'b', title: 'Persuasion' }] },
    ];
    for (const other of others) expect(sameList(look, lookOfDraft(draft(other), 'bedside-books'))).toBe(false);
  });
});
