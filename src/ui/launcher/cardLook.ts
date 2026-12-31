import type { Collection } from '@/core';

/**
 * How a list without a dressed form looks on the home page. They are all stationery,
 * but not all the same piece of it: a shopping list is a page off a pad, a gift
 * list is a parcel tag. Each keeps its look for good, because it is worked out
 * from the list itself.
 */
export type Cut = 'card' | 'pad' | 'sticky' | 'tag';
export type Doodle = keyof typeof DOODLES;

export interface CardLook {
  cut: Cut;
  /** The colour of the paper. */
  stock: string;
  doodle: Doodle;
  /** Degrees. Everything lies at its own angle, always the same one. */
  tilt: number;
}

/** Coloured index-card stock, all light enough for ink and pencil. */
const STOCKS = ['#FFFDF8', '#DDE8EC', '#F6DFD9', '#E3EBD6', '#FBEFC4'] as const;
const STICKY = ['#FFF0A0', '#FFD3C2', '#CFE9D4'] as const;
const KRAFT = '#E2C797';
const WHITE = STOCKS[0];

/** Pencil drawings on a 24 × 24 grid, one stroke path each. */
export const DOODLES = {
  book: 'M4 5Q8 3 12 6Q16 3 20 5V19Q16 17 12 20Q8 17 4 19ZM12 6V20',
  basket: 'M3 10H21L19 20H5ZM8 10L11 4M16 10L13 4M9 13V17M12 13V17M15 13V17',
  hammer: 'M5 20L13 11M9 7L14 4L20 10L17 13Q14 8 9 7Z',
  cutlery: 'M7 3V8Q7 11 9 11Q11 11 11 8V3M9 3V21M17 21V3Q21 7 20 14H17',
  telly: 'M3 8H21V19H3ZM8 3L12 8L16 3M17.5 11.5V12M17.5 15V15.5M6 11H14V16H6Z',
  tree: 'M12 3L6 11H9L5 17H19L15 11H18ZM12 17V21',
  record: 'M12 3A9 9 0 1 0 12.1 3M12 9.5A2.5 2.5 0 1 0 12.1 9.5M6.5 9.5Q8 6.5 10.5 6',
  present: 'M4 10H20V20H4ZM3 7H21V10H3ZM12 7V20M12 7Q5 7 7 4Q9 2 12 7Q15 2 17 4Q19 7 12 7',
  suitcase: 'M4 8H20V19H4ZM9 8V5H15V8M8 8V19M16 8V19',
  flower: 'M12 12V21M12 18Q8 18 7 15M12 17Q16 17 17 14M12 12Q7 11 8 7Q10 7 12 9Q11 5 12 3Q14 5 12 9Q14 7 16 7Q17 11 12 12',
  glass: 'M7 3H17L16 21H8ZM7.5 8H16.5',
  wave: 'M3 9Q6 5 9 9T15 9T21 9M3 15Q6 11 9 15T15 15T21 15',
  star: 'M12 3L14.4 9.4L21 9.7L15.8 13.9L17.6 20.4L12 16.7L6.4 20.4L8.2 13.9L3 9.7L9.6 9.4Z',
  flask: 'M9 3H15M10 3V9L4.5 19Q4 21 6 21H18Q20 21 19.5 19L14 9V3M7.5 15H16.5',
  temple: 'M3 9L12 3L21 9ZM5 9V18M9.7 9V18M14.3 9V18M19 9V18M3 18H21V21H3Z',
  stage: 'M3 4H21M4 4V20Q9 15 9 4M20 4V20Q15 15 15 4M3 20H21',
  tick: 'M5 5H17V19H5ZM8 12L11 15.5L20 4',
} as const;

const TOPICS: { words: string; doodle: Doodle; cut?: Cut; stock?: string }[] = [
  { words: 'book books novel novels read reading library poem poems', doodle: 'book', cut: 'card', stock: WHITE },
  { words: 'shop shopping groceries grocery supermarket market', doodle: 'basket', cut: 'pad', stock: WHITE },
  { words: 'diy job jobs house repair repairs fix decorating', doodle: 'hammer', cut: 'sticky', stock: STICKY[0] },
  { words: 'restaurant restaurants eat eaten cafe cafes food dinner dinners brunch recipe recipes', doodle: 'cutlery', cut: 'card', stock: STOCKS[3] },
  { words: 'tv telly series show shows film films movie movies', doodle: 'telly', cut: 'card', stock: STOCKS[1] },
  { words: 'park parks walk walks hike hikes mountain mountains munro munros summit summits peak peaks fell fells wainwright wainwrights trail trails wood woods', doodle: 'tree', cut: 'sticky', stock: STICKY[2] },
  { words: 'album albums music gig gigs concert concerts song songs vinyl', doodle: 'record', cut: 'card', stock: STOCKS[2] },
  { words: 'gift gifts present presents christmas birthday birthdays', doodle: 'present', cut: 'tag', stock: KRAFT },
  { words: 'pack packing holiday holidays trip trips travel city cities country countries', doodle: 'suitcase', cut: 'tag', stock: KRAFT },
  { words: 'garden gardening plant plants seeds allotment', doodle: 'flower', cut: 'sticky', stock: STICKY[2] },
  { words: 'pub pubs bar bars beer beers wine wines cocktail cocktails', doodle: 'glass' },
  { words: 'heritage cathedral cathedrals castle castles temple temples ruins wonder wonders', doodle: 'temple', cut: 'card' },
  { words: 'star stars constellation constellations messier galaxies planets', doodle: 'star', cut: 'card' },
  { words: 'element elements chemistry chemical', doodle: 'flask', cut: 'card' },
  { words: 'play plays theatre theatres musical musicals', doodle: 'stage', cut: 'card' },
  { words: 'swim swims beach beaches lake lakes lido lidos', doodle: 'wave' },
];

/** A small, steady number from an id. */
function hash(text: string): number {
  let value = 7;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
  return value;
}

export function cardLook(collection: Pick<Collection, 'id' | 'title' | 'kind' | 'wording'>, ours = false): CardLook {
  const seed = hash(collection.id);
  const words = `${collection.title} ${collection.wording.noun}`.toLowerCase().match(/[a-z]+/g) ?? [];
  const topic = TOPICS.find((one) => words.some((word) => one.words.split(' ').includes(word)));
  const cut: Cut =
    collection.kind === 'checklist' ? 'pad' : (topic?.cut ?? (seed % 3 === 0 ? 'sticky' : 'card'));
  const own =
    topic?.stock ??
    (cut === 'pad' ? WHITE : cut === 'sticky' ? STICKY[seed % STICKY.length] : STOCKS[seed % STOCKS.length]);
  // A group's copy is on the next colour along, so that it can be told from your own of the same name.
  const shades: readonly string[] = cut === 'sticky' ? STICKY : STOCKS;
  const stock = ours ? shades[(shades.indexOf(own) + 1) % shades.length] : own;
  const tilt = ((seed >>> 3) % 7) * 0.6 - 1.8;
  return { cut, stock, doodle: topic?.doodle ?? 'tick', tilt };
}
