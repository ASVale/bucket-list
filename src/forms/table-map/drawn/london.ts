import { THAMES_LONDON } from '@/maps/data/thames';

import { metresBetween, type Box } from '../geo';
import type { LatLng } from '../provider/types';

/**
 * What is printed on the placemat: London's areas by name, its larger parks,
 * its postal districts and the river.
 *
 * Source and accuracy. The river through the middle is `src/maps/data/thames.ts`
 * (bridge positions; see that file). Everything else here was typed by hand from
 * general knowledge of London: the middle of each area to the nearest few
 * hundred metres, parks as rough ovals. No map data (Ordnance Survey,
 * OpenStreetMap, Google) was copied or traced. It is a drawing to find a
 * restaurant's neighbourhood on, and says so in its own margin; it is not for
 * finding a street.
 */

/** The edge of the paper. */
export const MAT: Box = { south: 51.338, west: -0.452, north: 51.642, east: 0.152 };

/** Where the map opens when it has nothing better to show: Charing Cross, all of inner London in view. */
export const CHARING_CROSS: LatLng = { lat: 51.5074, lng: -0.1246 };

export interface Area extends LatLng {
  name: string;
  /** 1: lettered at every zoom. 2: from about half-way in. 3: only close up. */
  tier: 1 | 2 | 3;
}

const area = (name: string, lat: number, lng: number, tier: 1 | 2 | 3): Area => ({ name, lat, lng, tier });

export const AREAS: readonly Area[] = [
  // The middle
  area('Soho', 51.5136, -0.1345, 1),
  area('Covent Garden', 51.5117, -0.1232, 3),
  area('Mayfair', 51.5098, -0.1475, 2),
  area('Marylebone', 51.5205, -0.1525, 2),
  area('Fitzrovia', 51.5192, -0.1385, 3),
  area('Bloomsbury', 51.5225, -0.1255, 3),
  area('Holborn', 51.5176, -0.1175, 3),
  area('Clerkenwell', 51.5238, -0.1058, 2),
  area('The City', 51.5142, -0.0905, 1),
  area('Shoreditch', 51.5262, -0.0782, 2),
  area('Whitechapel', 51.5168, -0.0645, 2),
  area('Borough', 51.5012, -0.0928, 2),
  area('Bermondsey', 51.4975, -0.0705, 3),
  area('Waterloo', 51.5032, -0.1128, 3),
  area('Westminster', 51.4988, -0.1335, 1),
  area('Pimlico', 51.4892, -0.1392, 3),
  area('Chelsea', 51.4872, -0.1687, 2),
  area('Kensington', 51.4995, -0.1932, 1),
  area('Notting Hill', 51.5108, -0.2015, 2),
  area('Paddington', 51.5172, -0.1765, 3),
  area("King's Cross", 51.5318, -0.1232, 3),
  area('Vauxhall', 51.4862, -0.1235, 3),
  area('Elephant & Castle', 51.4945, -0.1005, 3),
  // North
  area('Camden', 51.5392, -0.1428, 1),
  area('Islington', 51.5385, -0.1028, 1),
  area('Kentish Town', 51.5502, -0.1412, 3),
  area('Hampstead', 51.5565, -0.1785, 2),
  area('Highgate', 51.5712, -0.1482, 3),
  area('Holloway', 51.5535, -0.1165, 3),
  area('Finsbury Park', 51.5645, -0.1062, 3),
  area('Crouch End', 51.5795, -0.1235, 3),
  area('Muswell Hill', 51.5905, -0.1442, 3),
  area('Wood Green', 51.5975, -0.1097, 2),
  area('Tottenham', 51.5885, -0.0722, 2),
  area('Finchley', 51.5995, -0.1875, 2),
  area('Golders Green', 51.5725, -0.1945, 3),
  area('Hendon', 51.5835, -0.2265, 3),
  area('Kilburn', 51.5372, -0.1915, 3),
  area('Willesden', 51.5492, -0.2295, 3),
  area('Wembley', 51.5525, -0.2965, 2),
  area('Harrow', 51.5802, -0.3345, 1),
  area('Edgware', 51.6135, -0.2755, 3),
  area('Barnet', 51.6305, -0.2005, 2),
  area('Enfield', 51.6285, -0.0805, 2),
  // East
  area('Hackney', 51.5452, -0.0553, 1),
  area('Dalston', 51.5462, -0.0752, 3),
  area('Stoke Newington', 51.5622, -0.0762, 2),
  area('Bethnal Green', 51.5272, -0.0552, 3),
  area('Bow', 51.5292, -0.0205, 3),
  area('Stratford', 51.5422, -0.0032, 1),
  area('Leyton', 51.5605, -0.0152, 3),
  area('Walthamstow', 51.5832, -0.0202, 1),
  area('Wanstead', 51.5765, 0.0285, 3),
  area('Ilford', 51.5592, 0.0745, 2),
  area('East Ham', 51.5392, 0.0525, 3),
  area('Barking', 51.5392, 0.0815, 3),
  area('Canary Wharf', 51.5052, -0.0202, 2),
  area('Wapping', 51.5062, -0.0585, 3),
  area('Chingford', 51.6305, 0.0015, 3),
  // South-east
  area('Greenwich', 51.4812, -0.0092, 1),
  area('Deptford', 51.4782, -0.0262, 3),
  area('Rotherhithe', 51.4972, -0.0495, 3),
  area('Peckham', 51.4742, -0.0692, 1),
  area('Camberwell', 51.4742, -0.0932, 3),
  area('New Cross', 51.4762, -0.0372, 3),
  area('Lewisham', 51.4622, -0.0102, 2),
  area('Blackheath', 51.4662, 0.0085, 3),
  area('Woolwich', 51.4892, 0.0655, 2),
  area('Eltham', 51.4512, 0.0525, 3),
  area('Catford', 51.4442, -0.0202, 3),
  area('Forest Hill', 51.4392, -0.0532, 3),
  area('Dulwich', 51.4472, -0.0852, 2),
  area('Crystal Palace', 51.4182, -0.0782, 2),
  area('Bromley', 51.4062, 0.0155, 1),
  area('Croydon', 51.3762, -0.0992, 1),
  // South-west
  area('Brixton', 51.4613, -0.1156, 1),
  area('Clapham', 51.4622, -0.1382, 2),
  area('Battersea', 51.4702, -0.1672, 2),
  area('Balham', 51.4432, -0.1522, 3),
  area('Tooting', 51.4275, -0.1682, 2),
  area('Streatham', 51.4292, -0.1312, 3),
  area('Wandsworth', 51.4572, -0.1922, 3),
  area('Putney', 51.4612, -0.2172, 2),
  area('Fulham', 51.4802, -0.1972, 2),
  area('Wimbledon', 51.4214, -0.2064, 1),
  area('Mitcham', 51.4032, -0.1682, 3),
  area('Sutton', 51.3622, -0.1942, 2),
  area('New Malden', 51.4042, -0.2562, 2),
  area('Kingston', 51.4102, -0.2972, 1),
  area('Richmond', 51.4612, -0.3012, 1),
  area('Twickenham', 51.4472, -0.3322, 3),
  area('Barnes', 51.4722, -0.2422, 3),
  // West
  area('Hammersmith', 51.4922, -0.2232, 2),
  area("Shepherd's Bush", 51.5052, -0.2242, 3),
  area('Chiswick', 51.4922, -0.2632, 2),
  area('Acton', 51.5082, -0.2742, 3),
  area('Ealing', 51.5132, -0.3042, 1),
  area('Brentford', 51.4862, -0.3082, 3),
  area('Southall', 51.5112, -0.3762, 1),
  area('Hounslow', 51.4682, -0.3612, 2),
  area('Greenford', 51.5292, -0.3552, 3),
];

/** The nearest area to a place, for the line under a new pin's name; null when it is off the mat altogether. */
export function nearestArea(place: LatLng): Area | null {
  let best: Area | null = null;
  let least = Infinity;
  for (const one of AREAS) {
    const metres = metresBetween(place, one);
    if (metres < least) [best, least] = [one, metres];
  }
  return least <= 6_000 ? best : null;
}

/** An area by the name a list gives it, whatever the capitals. */
export function areaNamed(name: string | undefined): Area | undefined {
  const wanted = name?.trim().toLowerCase();
  return wanted ? AREAS.find((one) => one.name.toLowerCase() === wanted) : undefined;
}

export interface Park extends LatLng {
  name: string;
  /** Half its width and half its height, in metres. */
  across: number;
  down: number;
  /** Degrees it is turned, clockwise. */
  turn: number;
  /** Named on the mat from this tier of closeness (as `Area.tier`). */
  tier: 1 | 2 | 3;
}

const park = (name: string, lat: number, lng: number, across: number, down: number, turn = 0, tier: 1 | 2 | 3 = 3): Park => ({
  name, lat, lng, across, down, turn, tier,
});

export const PARKS: readonly Park[] = [
  park('Hyde Park', 51.5073, -0.1695, 1150, 480, -4, 2),
  park("Regent's Park", 51.5313, -0.1565, 700, 680, 0, 2),
  park('Hampstead Heath', 51.5625, -0.1625, 850, 900, 20, 2),
  park('Richmond Park', 51.4425, -0.2745, 1650, 1750, 10, 1),
  park('Wimbledon Common', 51.4345, -0.2335, 850, 1250, -15, 2),
  park('Bushy Park', 51.4135, -0.3385, 1300, 950, 15, 2),
  park('Greenwich Park', 51.4769, 0.0012, 450, 520, -8, 3),
  park('Victoria Park', 51.5362, -0.0385, 800, 330, 18, 3),
  park('Battersea Park', 51.4791, -0.1565, 560, 380, 0, 3),
  park('Clapham Common', 51.4585, -0.1492, 520, 480, 0, 3),
  park('Finsbury Park', 51.5722, -0.1012, 400, 380, 0, 3),
  park('Hackney Marshes', 51.5562, -0.0285, 520, 620, -10, 3),
  park('Brockwell Park', 51.4512, -0.1072, 380, 420, 0, 3),
  park('Alexandra Park', 51.5942, -0.1302, 620, 330, -8, 3),
  park('Crystal Palace Park', 51.4222, -0.0692, 480, 460, 0, 3),
  park('Peckham Rye', 51.4572, -0.0612, 300, 520, 6, 3),
  park('Wanstead Flats', 51.5562, 0.0272, 950, 380, 5, 3),
  park('Kew Gardens', 51.4772, -0.2962, 560, 760, 30, 3),
  park('Tooting Common', 51.4322, -0.1462, 480, 560, -20, 3),
  park('Blackheath', 51.4702, 0.0092, 620, 420, 0, 3),
  park('Olympic Park', 51.5432, -0.0162, 420, 820, 5, 3),
  park("St James's", 51.5032, -0.1352, 480, 190, -18, 3),
  park('Holland Park', 51.5032, -0.2032, 230, 330, 0, 3),
  park('Primrose Hill', 51.5392, -0.1602, 250, 240, 0, 3),
  park('Dulwich Park', 51.4452, -0.0782, 330, 300, 0, 3),
  park('Burgess Park', 51.4832, -0.0832, 640, 170, -6, 3),
  park('Epping Forest', 51.6252, 0.0252, 700, 1500, 25, 2),
  park('Osterley Park', 51.4892, -0.3522, 640, 600, 0, 3),
  park('Trent Park', 51.6352, -0.1352, 900, 500, 0, 3),
  park('Mitcham Common', 51.3942, -0.1422, 650, 520, 10, 3),
];

/** London's postal districts, as the large pale letters of the mat. Where each is lettered, not its limits. */
export const DISTRICTS: readonly (LatLng & { code: string })[] = [
  { code: 'N', lat: 51.582, lng: -0.108 },
  { code: 'NW', lat: 51.567, lng: -0.228 },
  { code: 'W', lat: 51.512, lng: -0.248 },
  { code: 'SW', lat: 51.442, lng: -0.186 },
  { code: 'SE', lat: 51.442, lng: -0.032 },
  { code: 'E', lat: 51.553, lng: 0.012 },
];

/**
 * The river from one edge of the mat to the other: [lat, lng, width in metres],
 * going downstream. Between Teddington and Woolwich it is the surveyed line;
 * above Teddington (to Hampton and the western edge) and below Woolwich (to
 * Barking Creek and the eastern edge) a few points carry it on from general
 * knowledge, good to a few hundred metres, so that it runs off the paper as a
 * river on a map should.
 */
export const RIVER: readonly (readonly [lat: number, lng: number, width: number])[] = [
  [51.4062, -0.452, 70],
  [51.4048, -0.418, 70], // Sunbury
  [51.4078, -0.385, 70],
  [51.4118, -0.362, 70], // Hampton
  [51.4037, -0.3425, 70], // Hampton Court Bridge
  [51.3955, -0.327, 70], // Thames Ditton
  [51.3948, -0.311, 72],
  [51.4035, -0.3085, 72],
  [51.4113, -0.3086, 75], // Kingston Bridge
  [51.4215, -0.3085, 75],
  ...THAMES_LONDON,
  [51.4995, 0.0725, 500], // Gallions Reach
  [51.508, 0.0865, 540],
  [51.5132, 0.103, 580], // Barking Creek
  [51.5128, 0.126, 620], // Crossness
  [51.5098, 0.152, 660],
];
