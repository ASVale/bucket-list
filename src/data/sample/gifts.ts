import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data. The people are fictional, the ideas generic and the prices (in
// pounds) rough guesses. Colours are decorative.

type Occasion = 'birthday' | 'Christmas' | 'just because';
type Person = 'Mum' | 'Dad' | 'Rachel' | 'Sam';
type Row = [id: string, title: string, person: Person, occasion: Occasion, price: number, colour: string];

/** Month and day: when each of them has a birthday. */
const BIRTHDAYS: Record<Person, string> = { Mum: '03-09', Sam: '05-17', Rachel: '06-14', Dad: '08-23' };

const rows: Row[] = [
  ['mum-secateurs', 'Good pair of secateurs', 'Mum', 'birthday', 30, '#4F6B3A'],
  ['mum-pottery-class', 'Pottery taster class', 'Mum', 'birthday', 55, '#B5652B'],
  ['mum-wool-throw', 'Wool throw for the armchair', 'Mum', 'Christmas', 45, '#8E3B46'],
  ['mum-bulbs', 'Bag of spring bulbs', 'Mum', 'just because', 12, '#C99A2E'],
  ['mum-photo-book', 'Photo book of the family holiday', 'Mum', 'Christmas', 35, '#3E7C73'],
  ['dad-bird-feeder', 'Bird feeder with a camera', 'Dad', 'birthday', 80, '#2F5E3E'],
  ['dad-hot-sauces', 'Box of hot sauces', 'Dad', 'Christmas', 20, '#A3162A'],
  ['dad-slippers', 'Sheepskin slippers', 'Dad', 'Christmas', 40, '#7B4B2A'],
  ['dad-match-tickets', 'Two tickets to a match', 'Dad', 'birthday', 60, '#1D3A6E'],
  ['dad-walking-socks', 'Thick walking socks', 'Dad', 'just because', 14, '#566573'],
  ['rachel-weekend-away', 'A weekend by the sea', 'Rachel', 'birthday', 250, '#1F7A8C'],
  ['rachel-fountain-pen', 'Fountain pen and ink', 'Rachel', 'Christmas', 40, '#243B6B'],
  ['rachel-flowers', 'Flowers for no reason', 'Rachel', 'just because', 18, '#C43B6B'],
  ['rachel-cooking-class', 'Pasta-making class for two', 'Rachel', 'Christmas', 110, '#C7772E'],
  ['sam-board-game', 'Co-operative board game', 'Sam', 'birthday', 35, '#5B2A86'],
  ['sam-swim-robe', 'Changing robe for cold swims', 'Sam', 'Christmas', 65, '#24445C'],
  ['sam-recipe-journal', 'Blank recipe journal', 'Sam', 'just because', 15, '#6E8B3D'],
  ['sam-gig-tickets', 'Tickets to a gig', 'Sam', 'birthday', 50, '#8B1E3F'],
];

export const collection: Collection = {
  id: 'gifts',
  title: 'Gift ideas',
  kind: 'queue',
  formId: 'parcel-pile',
  ranked: false,
  wording: { done: 'wrapped', todo: 'to find', noun: 'idea' },
  items: rows.map(([id, title, group, occasion, price, colour]) => ({
    id,
    title,
    group,
    facts: { occasion, price, colour, ...(occasion === 'birthday' ? { on: BIRTHDAYS[group] } : {}) },
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'mum-wool-throw', doneAt: '2024-12-25T10:00:00.000Z', sentiment: 'loved', note: 'She has not moved from under it since.' },
    { itemId: 'sam-board-game', doneAt: '2025-05-17T15:00:00.000Z', sentiment: 'loved' },
    { itemId: 'dad-hot-sauces', doneAt: '2025-12-25T11:00:00.000Z', sentiment: 'liked', note: 'Brave face on the third one.' },
    { itemId: 'rachel-flowers', doneAt: '2026-09-10T17:30:00.000Z', sentiment: 'loved' },
    { itemId: 'dad-slippers', doneAt: '2026-12-25T09:45:00.000Z' },
  ],
};
