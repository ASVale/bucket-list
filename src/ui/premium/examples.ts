/** Made-up progress for the pictures in the catalogue. Never the user's own. */
import type { Collection, FormId, ItemView, Stats } from '@/core';

export function itemExample(title: string, facts?: ItemView['facts']): ItemView {
  return { id: title, title, facts, status: 'todo' };
}

export function exampleStats(done: number, total: number): Stats {
  return { done, total, todo: total - done, percent: Math.round((done / total) * 100) };
}

export function listExample(title: string, done: string, formId: FormId, sharedWith?: string): Collection {
  return {
    id: `example-${formId}`,
    title,
    kind: 'queue',
    formId,
    ranked: true,
    wording: { done, todo: 'to go', noun: 'thing' },
    sharedWith,
    items: [],
  };
}

export const filmsExample = {
  collection: listExample('Films with Rachel', 'watched', 'end-credits', 'Rachel'),
  stats: exampleStats(31, 60),
  next: itemExample('Paddington 2'),
  latest: null,
};
