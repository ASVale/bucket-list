import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

import { recipeDetails } from './recipeDetails';

// Sample data. Times are rough guides; the recipes were written for the app: see `recipeDetails.ts`.

type Row = [id: string, title: string, group: 'Starters' | 'Mains' | 'Puddings', minutes: number, tags: string[]];

const rows: Row[] = [
  ['french-onion-soup', 'French onion soup', 'Starters', 90, ['weekend']],
  ['salt-and-pepper-squid', 'Salt and pepper squid', 'Starters', 30, ['fish', 'spicy']],
  ['whipped-feta', 'Whipped feta with hot honey', 'Starters', 15, ['veggie', 'quick']],
  ['leek-and-potato-soup', 'Leek and potato soup', 'Starters', 40, ['veggie']],
  ['shakshuka', 'Shakshuka', 'Mains', 30, ['veggie', 'quick', 'spicy']],
  ['miso-aubergine', 'Miso aubergine', 'Mains', 45, ['vegan']],
  ['lamb-ragu', 'Lamb ragu', 'Mains', 210, ['weekend']],
  ['dal-makhani', 'Dal makhani', 'Mains', 180, ['veggie', 'weekend', 'spicy']],
  ['fish-pie', 'Fish pie', 'Mains', 75, ['fish']],
  ['thai-green-curry', 'Thai green curry', 'Mains', 40, ['spicy']],
  ['mushroom-risotto', 'Mushroom risotto', 'Mains', 45, ['veggie']],
  ['lemon-roast-chicken', 'Lemon roast chicken', 'Mains', 100, ['weekend']],
  ['salmon-teriyaki', 'Salmon teriyaki', 'Mains', 25, ['fish', 'quick']],
  ['chickpea-tagine', 'Chickpea tagine', 'Mains', 50, ['vegan', 'spicy']],
  ['black-bean-tacos', 'Black bean tacos', 'Mains', 25, ['vegan', 'quick', 'spicy']],
  ['tarte-tatin', 'Tarte tatin', 'Puddings', 75, ['veggie', 'weekend']],
  ['sticky-toffee-pudding', 'Sticky toffee pudding', 'Puddings', 60, ['veggie', 'weekend']],
  ['lemon-posset', 'Lemon posset', 'Puddings', 20, ['veggie', 'quick']],
  ['chocolate-fondant', 'Chocolate fondant', 'Puddings', 30, ['veggie']],
  ['rhubarb-crumble', 'Rhubarb crumble', 'Puddings', 55, ['veggie']],
];

export const collection: Collection = {
  id: 'recipes',
  title: 'Our kitchen',
  kind: 'queue',
  formId: 'the-hob',
  ranked: false,
  sharedWith: 'Rachel',
  wording: { done: 'cooked', todo: 'to try', noun: 'recipe' },
  items: rows.map(([id, title, group, minutes, tags]) => ({
    id,
    title,
    group,
    tags,
    facts: { minutes },
    details: recipeDetails[id],
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'dal-makhani', doneAt: '2025-02-09T19:00:00.000Z', sentiment: 'loved', note: 'Worth every one of the three hours.' },
    { itemId: 'miso-aubergine', doneAt: '2025-09-18T19:30:00.000Z', sentiment: 'loved' },
    { itemId: 'tarte-tatin', doneAt: '2024-10-13T20:45:00.000Z', sentiment: 'loved', note: 'The flip worked. Just.' },
    { itemId: 'lamb-ragu', doneAt: '2026-01-24T20:00:00.000Z', sentiment: 'liked' },
    { itemId: 'fish-pie', doneAt: '2026-04-03T19:15:00.000Z', sentiment: 'liked', note: 'More dill next time.' },
    { itemId: 'lemon-posset', doneAt: '2026-07-11T20:30:00.000Z' },
    { itemId: 'mushroom-risotto', doneAt: '2026-11-05T19:45:00.000Z' },
  ],
};
