import type { TrackerSeed } from '@/core/tracker';
import type { Collection, Item } from '@/core/types';

// Sample data: a shop that is part-way round. Generic groceries only.

type Row = [id: string, title: string, qty?: string];

const aisles: [group: string, rows: Row[]][] = [
  ['Fruit and veg', [
    ['bananas', 'Bananas', '6'],
    ['apples', 'Apples', '6'],
    ['lemons', 'Lemons', '2'],
    ['onions', 'Onions', '1 kg'],
    ['garlic', 'Garlic'],
    ['carrots', 'Carrots', '500 g'],
    ['potatoes', 'Potatoes', '2 kg'],
    ['spinach', 'Spinach', '200 g'],
    ['tomatoes', 'Tomatoes', '6'],
  ]],
  ['Bakery', [
    ['sourdough-loaf', 'Sourdough loaf', '1'],
    ['bagels', 'Bagels', '4'],
    ['wraps', 'Wraps', '8'],
  ]],
  ['Dairy and eggs', [
    ['milk', 'Semi-skimmed milk', '4 pints'],
    ['eggs', 'Eggs', '12'],
    ['butter', 'Butter', '250 g'],
    ['cheddar', 'Mature cheddar', '400 g'],
    ['greek-yoghurt', 'Greek yoghurt', '500 g'],
    ['feta', 'Feta', '200 g'],
  ]],
  ['Meat and fish', [
    ['chicken-thighs', 'Chicken thighs', '6'],
    ['salmon-fillets', 'Salmon fillets', '2'],
    ['streaky-bacon', 'Streaky bacon', '200 g'],
  ]],
  ['Cupboard', [
    ['pasta', 'Pasta', '500 g'],
    ['basmati-rice', 'Basmati rice', '1 kg'],
    ['chopped-tomatoes', 'Chopped tomatoes', '4 tins'],
    ['chickpeas', 'Chickpeas', '2 tins'],
    ['olive-oil', 'Olive oil'],
    ['porridge-oats', 'Porridge oats', '1 kg'],
    ['coffee', 'Ground coffee', '250 g'],
    ['tea-bags', 'Tea bags', '80'],
    ['dark-chocolate', 'Dark chocolate', '2'],
  ]],
  ['Frozen', [
    ['frozen-peas', 'Frozen peas', '1 kg'],
    ['ice-cream', 'Vanilla ice cream'],
  ]],
  ['Household', [
    ['washing-up-liquid', 'Washing-up liquid'],
    ['toilet-roll', 'Toilet roll', '9'],
    ['bin-bags', 'Bin bags'],
    ['dishwasher-tablets', 'Dishwasher tablets', '30'],
  ]],
];

const items: Item[] = aisles.flatMap(([group, rows]) =>
  rows.map(([id, title, qty]) => {
    const item: Item = { id, title, group };
    if (qty) item.facts = { qty };
    return item;
  }),
);

export const collection: Collection = {
  id: 'shopping',
  title: 'Weekly shop',
  kind: 'checklist',
  formId: 'fridge-pad',
  ranked: false,
  sharedWith: 'Rachel',
  wording: { done: 'got', todo: 'to get', noun: 'item' },
  items,
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'bananas', doneAt: '2026-12-28T16:02:00.000Z' },
    { itemId: 'apples', doneAt: '2026-12-28T16:03:00.000Z' },
    { itemId: 'lemons', doneAt: '2026-12-28T16:04:00.000Z' },
    { itemId: 'onions', doneAt: '2026-12-28T16:05:00.000Z' },
    { itemId: 'carrots', doneAt: '2026-12-28T16:06:00.000Z' },
    { itemId: 'spinach', doneAt: '2026-12-28T16:08:00.000Z' },
    { itemId: 'sourdough-loaf', doneAt: '2026-12-28T16:11:00.000Z', note: 'Last one on the shelf.' },
    { itemId: 'milk', doneAt: '2026-12-28T16:15:00.000Z' },
    { itemId: 'eggs', doneAt: '2026-12-28T16:16:00.000Z' },
  ],
};
