import type { TrackerSeed } from '@/core/tracker';
import type { Collection } from '@/core/types';

// Sample data. Coordinates are approximate (given to 4 d.p. but not surveyed),
// and no claim is made about current opening. Mat colours and shapes are
// decorative.

const CLARET = '#A3162A';
const GREEN = '#0B4F3C';
const NAVY = '#1D3A6E';
const AMBER = '#B57A00';

type Group = 'Central' | 'East' | 'South' | 'West' | 'North';
type Row = [id: string, title: string, area: string, group: Group, short: string, lat: number, lng: number];

const rows: Row[] = [
  ['the-harp', 'The Harp', 'Covent Garden', 'Central', 'The Harp', 51.5096, -0.1259],
  ['lamb-and-flag', 'Lamb & Flag', 'Covent Garden', 'Central', 'Lamb & Flag', 51.5117, -0.1257],
  ['ye-olde-cheshire-cheese', 'Ye Olde Cheshire Cheese', 'Fleet Street', 'Central', 'Cheshire Cheese', 51.5144, -0.1074],
  ['the-lamb', 'The Lamb', 'Bloomsbury', 'Central', 'The Lamb', 51.5232, -0.119],
  ['the-blackfriar', 'The Blackfriar', 'Blackfriars', 'Central', 'The Blackfriar', 51.5121, -0.1038],
  ['the-french-house', 'The French House', 'Soho', 'Central', 'The French House', 51.5128, -0.132],
  ['the-seven-stars', 'The Seven Stars', 'Holborn', 'Central', 'The Seven Stars', 51.5147, -0.1133],
  ['cittie-of-yorke', 'Cittie of Yorke', 'Holborn', 'Central', 'Cittie of Yorke', 51.5183, -0.1125],
  ['ye-olde-mitre', 'Ye Olde Mitre', 'Hatton Garden', 'Central', 'Ye Olde Mitre', 51.5184, -0.1078],
  ['the-princess-louise', 'The Princess Louise', 'Holborn', 'Central', 'Princess Louise', 51.5174, -0.1199],
  ['the-dog-and-duck', 'The Dog and Duck', 'Soho', 'Central', 'Dog and Duck', 51.5138, -0.1317],
  ['the-salisbury', 'The Salisbury', 'Covent Garden', 'Central', 'The Salisbury', 51.5111, -0.1276],
  ['the-red-lion', 'The Red Lion', 'Westminster', 'Central', 'The Red Lion', 51.5019, -0.1262],
  ['the-grenadier', 'The Grenadier', 'Belgravia', 'Central', 'The Grenadier', 51.5016, -0.1536],
  ['the-viaduct-tavern', 'The Viaduct Tavern', 'Newgate', 'Central', 'Viaduct Tavern', 51.5167, -0.1022],
  ['fitzroy-tavern', 'Fitzroy Tavern', 'Fitzrovia', 'Central', 'Fitzroy Tavern', 51.5186, -0.1352],
  ['the-grapes', 'The Grapes', 'Limehouse', 'East', 'The Grapes', 51.5094, -0.0336],
  ['the-prospect-of-whitby', 'The Prospect of Whitby', 'Wapping', 'East', 'The Prospect', 51.507, -0.0511],
  ['town-of-ramsgate', 'Town of Ramsgate', 'Wapping', 'East', 'Town of Ramsgate', 51.5038, -0.0576],
  ['the-ten-bells', 'The Ten Bells', 'Spitalfields', 'East', 'The Ten Bells', 51.5193, -0.0742],
  ['the-blind-beggar', 'The Blind Beggar', 'Whitechapel', 'East', 'The Blind Beggar', 51.52, -0.0591],
  ['the-palm-tree', 'The Palm Tree', 'Mile End', 'East', 'The Palm Tree', 51.5265, -0.0374],
  ['the-george', 'The George', 'Southwark', 'South', 'The George', 51.5043, -0.09],
  ['the-anchor', 'The Anchor', 'Bankside', 'South', 'The Anchor', 51.5076, -0.093],
  ['the-mayflower', 'The Mayflower', 'Rotherhithe', 'South', 'The Mayflower', 51.5018, -0.0532],
  ['the-market-porter', 'The Market Porter', 'Borough', 'South', 'Market Porter', 51.5054, -0.091],
  ['the-angel', 'The Angel', 'Rotherhithe', 'South', 'The Angel', 51.501, -0.0602],
  ['trafalgar-tavern', 'Trafalgar Tavern', 'Greenwich', 'South', 'Trafalgar Tavern', 51.4837, -0.0048],
  ['the-royal-oak', 'The Royal Oak', 'Borough', 'South', 'The Royal Oak', 51.5002, -0.0924],
  ['the-dove', 'The Dove', 'Hammersmith', 'West', 'The Dove', 51.4904, -0.2344],
  ['the-swan', 'The Swan', 'Bayswater', 'West', 'The Swan', 51.5112, -0.1759],
  ['the-churchill-arms', 'The Churchill Arms', 'Kensington', 'West', 'Churchill Arms', 51.5069, -0.1948],
  ['the-windsor-castle', 'The Windsor Castle', 'Kensington', 'West', 'Windsor Castle', 51.5064, -0.1975],
  ['the-white-cross', 'The White Cross', 'Richmond', 'West', 'The White Cross', 51.4588, -0.3079],
  ['the-bulls-head', "The Bull's Head", 'Barnes', 'West', "The Bull's Head", 51.4747, -0.2531],
  ['the-spaniards-inn', 'The Spaniards Inn', 'Hampstead', 'North', 'The Spaniards', 51.5695, -0.1744],
  ['the-holly-bush', 'The Holly Bush', 'Hampstead', 'North', 'The Holly Bush', 51.5576, -0.179],
  ['the-flask', 'The Flask', 'Highgate', 'North', 'The Flask', 51.5705, -0.1501],
  ['the-island-queen', 'The Island Queen', 'Islington', 'North', 'Island Queen', 51.5343, -0.0994],
  ['the-compton-arms', 'The Compton Arms', 'Islington', 'North', 'Compton Arms', 51.5437, -0.1019],
];

const colours = [CLARET, GREEN, NAVY, AMBER];

export const collection: Collection = {
  id: 'pubs',
  title: 'London pubs',
  kind: 'set',
  formId: 'beer-mats',
  ranked: true,
  wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
  items: rows.map(([id, title, area, group, short, lat, lng], index) => ({
    id,
    title,
    subtitle: area,
    group,
    // Colours cycle for an even spread; three in every five mats are round.
    facts: { colour: colours[index % 4], shape: index % 5 < 3 ? 'round' : 'square', short },
    lat,
    lng,
  })),
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'the-harp', doneAt: '2026-03-14T20:30:00.000Z', sentiment: 'loved', note: 'Grabbed the window seat upstairs.' },
    { itemId: 'the-george', doneAt: '2026-01-11T15:00:00.000Z', sentiment: 'loved', note: 'Pint on the gallery, coats on.' },
    { itemId: 'the-blackfriar', doneAt: '2024-11-22T19:00:00.000Z', sentiment: 'loved' },
    { itemId: 'lamb-and-flag', doneAt: '2026-02-02T18:45:00.000Z', sentiment: 'liked' },
    { itemId: 'ye-olde-mitre', doneAt: '2025-05-16T17:30:00.000Z', sentiment: 'loved', note: 'Took three goes to find the alley.' },
    { itemId: 'the-anchor', doneAt: '2025-12-30T14:00:00.000Z', sentiment: 'liked' },
    { itemId: 'the-spaniards-inn', doneAt: '2024-06-09T14:30:00.000Z', sentiment: 'liked' },
    { itemId: 'the-swan', doneAt: '2025-12-12T19:30:00.000Z', sentiment: 'meh' },
    { itemId: 'the-lamb', doneAt: '2025-08-08T18:00:00.000Z' },
    { itemId: 'the-french-house', doneAt: '2025-03-07T20:00:00.000Z' },
    { itemId: 'the-market-porter', doneAt: '2024-04-13T13:00:00.000Z' },
    { itemId: 'the-churchill-arms', doneAt: '2024-09-21T16:00:00.000Z' },
  ],
  queueFirst: ['the-mayflower', 'the-grapes', 'ye-olde-cheshire-cheese', 'the-dove'],
};
