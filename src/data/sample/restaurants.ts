import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data. Every restaurant name here is fictional by design: none is meant
// to refer to a real business. The London areas are real. Colours are
// decorative.
//
// Positions are sample data too: each is the middle of its area moved a street
// or two by hand, so that the map has somewhere to put a plate. They point at
// no real premises. Tags are the kind of thing two people would file a place
// under; the list's own tags, not anybody else's.

type Price = '£' | '££' | '£££' | '££££';
type Row = [
  id: string, title: string, area: string, cuisine: string, price: Price, colour: string, short: string,
  lat: number, lng: number, tags: string[],
];

const rows: Row[] = [
  ['the-wobbling-ladle', 'The Wobbling Ladle', 'Peckham', 'British', '££', '#7A4E2D', 'Ladle', 51.4712, -0.0676, ['sunday roast', 'takes a crowd']],
  ['osteria-nonesuch', 'Osteria Nonesuch', 'Clerkenwell', 'Italian', '£££', '#8E2C2C', 'Nonesuch', 51.5243, -0.1071, ['date night', 'book ahead']],
  ['paper-lantern-otter', 'Paper Lantern Otter', 'Hackney', 'Japanese', '££', '#24445C', 'Otter', 51.5462, -0.0571, ['counter seats', 'date night']],
  ['marmalade-and-mortar', 'Marmalade & Mortar', 'Brixton', 'British', '££', '#C7772E', 'Marmalade', 51.4621, -0.1139, ['sunday roast', 'book ahead']],
  ['nonna-pigeons-kitchen', "Nonna Pigeon's Kitchen", 'Walthamstow', 'Italian', '£', '#4F6B3A', 'Pigeon', 51.5846, -0.0213, ['cheap and cheerful', 'takes a crowd']],
  ['the-saffron-bicycle', 'The Saffron Bicycle', 'Tooting', 'Indian', '£', '#D29A1F', 'Bicycle', 51.4281, -0.1663, ['cheap and cheerful', 'veggie friendly']],
  ['cardamom-lighthouse', 'Cardamom Lighthouse', 'Whitechapel', 'Indian', '££', '#3E7C73', 'Lighthouse', 51.5171, -0.0652, ['veggie friendly', 'open late']],
  ['velvet-chilli-society', 'Velvet Chilli Society', 'Southall', 'Indian', '£££', '#8B1E3F', 'Chilli Soc.', 51.5102, -0.3742, ['worth the trek', 'book ahead']],
  ['mango-umbrella', 'Mango Umbrella', 'Clapham', 'Thai', '££', '#E0952B', 'Umbrella', 51.4629, -0.1402, ['outside tables']],
  ['lemongrass-and-lark', 'Lemongrass & Lark', 'Islington', 'Thai', '££', '#6E8B3D', 'Lark', 51.5371, -0.1012, ['veggie friendly', 'outside tables']],
  ['the-tin-kettle-noodle-room', 'The Tin Kettle Noodle Room', 'Soho', 'Chinese', '£', '#566573', 'Tin Kettle', 51.5129, -0.1318, ['cheap and cheerful', 'open late', 'counter seats']],
  ['jade-heron-supper-house', 'Jade Heron Supper House', 'Greenwich', 'Chinese', '£££', '#1F6F54', 'Jade Heron', 51.4803, -0.0102, ['date night', 'worth the trek']],
  ['casa-del-tejon-azul', 'Casa del Tejón Azul', 'Borough', 'Spanish', '££', '#2C5C99', 'Tejón', 51.5021, -0.0918, ['counter seats', 'no bookings']],
  ['the-orange-thimble', 'The Orange Thimble', 'Camden', 'Spanish', '££', '#C4561D', 'Thimble', 51.5402, -0.1441, ['outside tables', 'takes a crowd']],
  ['chez-hedgehog', 'Chez Hedgehog', 'Marylebone', 'French', '££££', '#4B2E46', 'Hedgehog', 51.5192, -0.1537, ['special occasion', 'book ahead']],
  ['petit-parapluie-jaune', 'Petit Parapluie Jaune', 'Fitzrovia', 'French', '£££', '#C9A227', 'Parapluie', 51.5198, -0.1369, ['date night', 'special occasion']],
  ['taverna-of-the-sleepy-goat', 'Taverna of the Sleepy Goat', 'Wood Green', 'Greek', '££', '#2E6F95', 'Sleepy Goat', 51.5968, -0.1113, ['takes a crowd', 'worth the trek']],
  ['olive-and-anchorite', 'Olive & Anchorite', 'Balham', 'Greek', '££', '#5C6B2F', 'Anchorite', 51.4442, -0.1508, ['outside tables', 'veggie friendly']],
  ['agave-moon-canteen', 'Agave Moon Canteen', 'Shoreditch', 'Mexican', '££', '#2F7F5F', 'Agave Moon', 51.5259, -0.0791, ['open late', 'no bookings']],
  ['the-laughing-tortilla', 'The Laughing Tortilla', 'Deptford', 'Mexican', '£', '#B5412B', 'Tortilla', 51.4772, -0.0251, ['cheap and cheerful', 'no bookings']],
  ['seven-pomegranates-table', "Seven Pomegranates' Table", 'Ealing', 'Middle Eastern', '££', '#9B2335', 'Pomegranate', 51.5139, -0.3021, ['veggie friendly', 'takes a crowd']],
  ['the-fig-and-compass', 'The Fig & Compass', 'Stoke Newington', 'Middle Eastern', '££', '#5B3A5E', 'Fig', 51.5612, -0.0749, ['date night', 'veggie friendly']],
  ['kimchi-weathervane', 'Kimchi Weathervane', 'New Malden', 'Korean', '££', '#A83232', 'Weathervane', 51.4047, -0.2553, ['worth the trek']],
  ['little-pine-grill-club', 'Little Pine Grill Club', 'Kentish Town', 'Korean', '£££', '#33513F', 'Little Pine', 51.5494, -0.1422, ['book ahead', 'special occasion']],
];

export const collection: Collection = {
  id: 'restaurants',
  title: 'Places to eat',
  kind: 'queue',
  formId: 'table-map',
  ranked: true,
  sharedWith: 'Rachel',
  wording: { done: 'eaten at', todo: 'to try', noun: 'place' },
  items: rows.map(([id, title, area, group, price, colour, short, lat, lng, tags]) => ({
    id,
    title,
    subtitle: area,
    group,
    tags,
    lat,
    lng,
    facts: { price, colour, short },
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'the-saffron-bicycle', doneAt: '2025-04-12T20:00:00.000Z', sentiment: 'loved', note: 'The dosa was longer than the table.' },
    { itemId: 'casa-del-tejon-azul', doneAt: '2026-06-20T19:30:00.000Z', sentiment: 'loved', note: 'Rachel still talks about the croquetas.' },
    { itemId: 'the-tin-kettle-noodle-room', doneAt: '2024-05-03T18:45:00.000Z', sentiment: 'liked' },
    { itemId: 'agave-moon-canteen', doneAt: '2024-09-27T20:15:00.000Z', sentiment: 'liked' },
    { itemId: 'marmalade-and-mortar', doneAt: '2025-11-02T13:00:00.000Z', sentiment: 'liked', note: 'Book for Sunday lunch.' },
    { itemId: 'chez-hedgehog', doneAt: '2026-02-14T20:30:00.000Z', sentiment: 'meh', note: 'Lovely room, tiny plates.' },
    { itemId: 'mango-umbrella', doneAt: '2026-09-05T19:00:00.000Z' },
    { itemId: 'the-laughing-tortilla', doneAt: '2026-12-11T19:15:00.000Z' },
  ],
  queueFirst: ['osteria-nonesuch', 'paper-lantern-otter', 'the-wobbling-ladle'],
};
