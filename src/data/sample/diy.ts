import { addDays, dateIn } from '@/core/schedule/calendar';
import type { SeedDue, TrackerSeed } from '@/core/tracker';
import type { Collection, Item } from '@/core/types';

// Sample data. Efforts and costs (in pounds) are rough guesses, not quotes.
// The order is the order to do them in.

type Effort = 'an hour' | 'an afternoon' | 'a weekend';
type Row = [id: string, title: string, room: string, effort: Effort, cost: number | null, tags: string[]];

const rows: Row[] = [
  ['fix-dripping-bath-tap', 'Fix the dripping bath tap', 'Bathroom', 'an hour', 10, ['plumbing']],
  ['rehang-wardrobe-door', 'Rehang the wardrobe door', 'Bedroom', 'an hour', null, ['two-person']],
  ['bleed-radiators', 'Bleed the radiators', 'Whole house', 'an hour', null, []],
  ['reseal-the-bath', 'Reseal round the bath', 'Bathroom', 'an afternoon', 15, []],
  ['paint-the-hallway', 'Paint the hallway', 'Hallway', 'a weekend', 80, ['needs a ladder', 'painting']],
  ['hang-the-big-mirror', 'Hang the big mirror', 'Hallway', 'an hour', 12, ['two-person', 'drilling']],
  ['replace-kitchen-tap-washer', 'Replace the kitchen tap washer', 'Kitchen', 'an hour', 5, ['plumbing']],
  ['oil-the-worktop', 'Oil the wooden worktop', 'Kitchen', 'an afternoon', 18, []],
  ['put-up-spice-shelf', 'Put up a shelf for the spices', 'Kitchen', 'an afternoon', 25, ['drilling']],
  ['clear-the-gutters', 'Clear the gutters', 'Outside', 'an afternoon', null, ['needs a ladder', 'two-person']],
  ['paint-the-front-door', 'Paint the front door', 'Outside', 'a weekend', 40, ['painting']],
  ['mend-the-back-gate', 'Mend the back gate', 'Outside', 'an afternoon', 20, []],
  ['jet-wash-the-patio', 'Jet-wash the patio', 'Garden', 'an afternoon', 35, []],
  ['build-raised-bed', 'Build a raised bed', 'Garden', 'a weekend', 60, ['two-person']],
  ['treat-the-fence', 'Treat the fence panels', 'Garden', 'a weekend', 45, ['painting']],
  ['sort-the-loft', 'Sort out the loft', 'Loft', 'a weekend', null, ['needs a ladder', 'two-person']],
  ['top-up-loft-insulation', 'Top up the loft insulation', 'Loft', 'a weekend', 150, ['needs a ladder']],
  ['change-smoke-alarm-batteries', 'Change the smoke alarm batteries', 'Whole house', 'an hour', 8, ['needs a ladder']],
  ['fix-squeaky-stair', 'Silence the squeaky stair', 'Hallway', 'an afternoon', 10, []],
  ['curtain-rail-in-bedroom', 'Put up the bedroom curtain rail', 'Bedroom', 'an afternoon', 30, ['needs a ladder', 'drilling']],
  ['assemble-bookcase', 'Assemble the new bookcase', 'Living room', 'an afternoon', null, ['two-person']],
  ['tidy-cables-behind-telly', 'Tidy the cables behind the telly', 'Living room', 'an hour', 10, []],
];

const items: Item[] = rows.map(([id, title, group, effort, cost, tags]) => {
  const item: Item = { id, title, group, facts: { effort } };
  if (cost !== null) item.facts!.cost = cost;
  if (tags.length) item.tags = tags;
  return item;
});

export const collection: Collection = {
  id: 'diy',
  title: 'Jobs around the house',
  kind: 'queue',
  formId: 'shadow-board',
  ranked: true,
  wording: { done: 'done', todo: 'to do', noun: 'job' },
  items,
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'assemble-bookcase', doneAt: '2025-02-15T16:30:00.000Z', sentiment: 'meh', note: 'Two screws left over. It is standing.' },
    { itemId: 'paint-the-front-door', doneAt: '2025-06-08T17:00:00.000Z', sentiment: 'loved', note: 'Worth the whole weekend.' },
    { itemId: 'jet-wash-the-patio', doneAt: '2026-05-23T15:00:00.000Z', sentiment: 'liked' },
    { itemId: 'change-smoke-alarm-batteries', doneAt: '2026-10-25T10:20:00.000Z' },
    { itemId: 'bleed-radiators', doneAt: '2026-11-07T11:00:00.000Z' },
    { itemId: 'clear-the-gutters', doneAt: '2024-11-17T14:00:00.000Z', sentiment: 'meh', note: 'Found a tennis ball and regret.' },
    { itemId: 'tidy-cables-behind-telly', doneAt: '2026-12-27T13:00:00.000Z' },
  ],
  queueFirst: ['fix-dripping-bath-tap', 'rehang-wardrobe-door'],
  // Counted from the day a tracker is made with this, not the day the app was
  // opened: samples can be put back at any time.
  get due(): SeedDue[] {
    const today = dateIn(new Date());
    return [
      { itemId: 'fix-dripping-bath-tap', on: addDays(today, -8) },
      { itemId: 'hang-the-big-mirror', on: today },
      { itemId: 'rehang-wardrobe-door', on: addDays(today, 3) },
      { itemId: 'reseal-the-bath', on: addDays(today, 21) },
    ];
  },
};
