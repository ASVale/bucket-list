import type { TrackerSeed } from '@/core/tracker';
import type { Collection, Item } from '@/core/types';
import { WATERS, type Water, type WaterKind } from '@/maps/data/waters';

// The world's named waters, from Natural Earth by way of scripts/waters, and
// a few small ones that no map of the world holds. `areaKm2` is the area of
// the shape on the map, not a survey. Temperatures are typical swimming-season
// figures, not readings, and coordinates of the small waters are approximate.
// Listing a water is not advice that it is safe or permitted to swim there;
// check locally. The ticks and notes below are made up.

const GROUPS: Record<WaterKind, string> = {
  ocean: 'Oceans',
  sea: 'Seas',
  'gulf-or-bay': 'Gulfs and bays',
  strait: 'Straits and channels',
  'sound-or-fjord': 'Sounds and fjords',
  lagoon: 'Lagoons',
  reef: 'Reefs',
  lake: 'Lakes',
  reservoir: 'Reservoirs',
};

/** What was already known here about waters that are also on the world's map. */
const known: Record<string, { subtitle: string; facts: Item['facts'] }> = {
  'loch-ness': { subtitle: 'Highlands', facts: { colour: '#4A2A12', tempC: 10, short: 'Loch Ness' } },
  'dead-sea': { subtitle: 'Jordan', facts: { colour: '#7CC7C0', tempC: 28, short: 'Dead Sea' } },
  'lake-annecy': { subtitle: 'France', facts: { colour: '#27B5C4', tempC: 23, short: 'Annecy' } },
};

function toItem({ id, name, kind, label: [lng, lat], areaKm2 }: Water): Item {
  return {
    id,
    title: name,
    ...(known[id] && { subtitle: known[id].subtitle }),
    group: GROUPS[kind],
    facts: { kind, ...(areaKm2 !== undefined && { areaKm2 }), ...known[id]?.facts },
    lat,
    lng,
  };
}

type SmallKind = 'lake' | 'river' | 'lido' | 'pond';
type Row = [id: string, title: string, place: string, kind: SmallKind, colour: string, tempC: number, short: string, lat: number, lng: number];

/** Waters with no shape on the world's map: drawn at their place, as their kind. */
const small: Row[] = [
  ['hampstead-ponds', 'Hampstead Ponds', 'North London', 'pond', '#4F6B3A', 16, 'Hampstead', 51.565, -0.163],
  // Natural Earth has no Windermere.
  ['windermere', 'Windermere', 'Lake District', 'lake', '#47657F', 15, 'Windermere', 54.362, -2.94],
  ['river-dart', 'River Dart', 'Devon', 'river', '#8A5A24', 14, 'River Dart', 50.515, -3.83],
  ['the-serpentine', 'The Serpentine', 'Hyde Park', 'lake', '#6E7F4E', 17, 'Serpentine', 51.505, -0.17],
  ['lake-bled', 'Lake Bled', 'Slovenia', 'lake', '#1F9E8F', 22, 'Lake Bled', 46.364, 14.095],
  ['tooting-bec-lido', 'Tooting Bec Lido', 'South London', 'lido', '#3FB6D9', 18, 'Tooting', 51.423, -0.143],
  ['jubilee-pool', 'Jubilee Pool', 'Penzance', 'lido', '#2C86C7', 19, 'Jubilee', 50.115, -5.531],
  ['grantchester-meadows', 'Grantchester Meadows', 'River Cam, Cambridge', 'river', '#7A7438', 17, 'River Cam', 52.184, 0.101],
  ['port-meadow', 'Port Meadow', 'River Thames, Oxford', 'river', '#94713F', 17, 'Port Meadow', 51.772, -1.287],
  ['llyn-padarn', 'Llyn Padarn', 'Snowdonia', 'lake', '#2F4858', 15, 'Padarn', 53.128, -4.135],
];

export const collection: Collection = {
  id: 'swims',
  title: 'Waters of the world',
  kind: 'set',
  formId: 'water-map',
  ranked: false,
  wording: { done: 'swum', todo: 'to swim', noun: 'water' },
  items: [
    ...small.map(([id, title, place, kind, colour, tempC, short, lat, lng]) => ({
      id,
      title,
      subtitle: place,
      group: 'Smaller waters',
      facts: { kind, colour, tempC, short },
      lat,
      lng,
    })),
    ...WATERS.map(toItem),
  ],
};

// Brighton Beach and Durdle Door were on this list as places of their own.
// Both are on the English Channel, so they are two of its three swims: the
// first is here, the later ones are in ./visits.
export const seed: TrackerSeed = {
  done: [
    { itemId: 'north-sea', doneAt: '2024-01-01T11:00:00.000Z', sentiment: 'meh', note: 'New Year at Whitley Bay. In and out in ninety seconds.' },
    { itemId: 'english-channel', doneAt: '2024-05-18T10:15:00.000Z', sentiment: 'liked', note: 'Brighton Beach. Pebbles hurt more than the cold. Next: Durdle Door.' },
    { itemId: 'bay-of-biscay', doneAt: '2024-07-06T15:30:00.000Z', sentiment: 'liked', note: 'Biarritz. The swell picked me up and put me down somewhere else.' },
    { itemId: 'windermere', doneAt: '2024-07-27T09:00:00.000Z', sentiment: 'liked', note: 'Kept one eye out for the ferry.' },
    { itemId: 'lake-geneva', doneAt: '2024-08-24T16:00:00.000Z', sentiment: 'liked', note: 'Off the pier at the Bains des Paquis, then fondue in a wet towel.' },
    { itemId: 'adriatic-sea', doneAt: '2024-09-28T08:00:00.000Z', sentiment: 'loved', note: 'Dubrovnik, off the rocks under the walls. A ladder straight into the deep.' },
    { itemId: 'red-sea', doneAt: '2025-02-15T07:45:00.000Z', sentiment: 'loved', note: 'Dahab. More fish than I could count, and I tried.' },
    { itemId: 'irish-sea', doneAt: '2025-05-25T13:00:00.000Z', sentiment: 'liked', note: 'Barmouth with the tide a mile out. Walked most of it.' },
    { itemId: 'tyrrhenian-sea', doneAt: '2025-06-07T18:00:00.000Z', sentiment: 'loved', note: 'Off the rocks at Cefalu at six in the evening. Warm as a bath.' },
    { itemId: 'river-dart', doneAt: '2025-08-03T11:00:00.000Z', sentiment: 'loved', note: 'Like swimming in cold tea. Wonderful.' },
    { itemId: 'balearic-sea', doneAt: '2025-09-13T12:30:00.000Z', sentiment: 'loved', note: 'A cala on Menorca, water like glass. Stayed in until my fingers wrinkled.' },
    { itemId: 'caribbean-sea', doneAt: '2026-02-07T09:30:00.000Z', sentiment: 'loved', note: 'Tobago. Pelicans diving ten feet away. Did not want to get out.' },
    { itemId: 'aegean-sea', doneAt: '2026-05-16T06:45:00.000Z', sentiment: 'loved', note: 'Naxos before breakfast. Had the whole bay to myself.' },
    { itemId: 'hampstead-ponds', doneAt: '2026-06-21T07:30:00.000Z', sentiment: 'loved', note: 'Early dip with a heron for company.' },
  ],
  queueFirst: [
    'loch-ness', 'the-serpentine', 'dead-sea', 'lake-bled', 'tooting-bec-lido', 'jubilee-pool',
    'grantchester-meadows', 'port-meadow', 'llyn-padarn', 'lake-annecy',
  ],
};
