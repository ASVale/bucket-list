import type { ItemView } from '@/core';

/**
 * Which part of the world a water is filed under in the drawer. Five hundred
 * names in one run cannot be found; the same names under "Mediterranean and
 * Black Sea" or "Lakes of Africa" can. Worked out from where the water's name
 * sits on the map, with a few plain lines drawn across the globe: good enough
 * to file by, not a hydrographer's ruling.
 */
export interface Region {
  id: string;
  /** Its heading. */
  title: string;
  /** For the row of buttons along the top of the drawer. */
  short: string;
}

export const REGIONS: readonly Region[] = [
  { id: 'own', title: 'Smaller waters', short: 'Small' },
  { id: 'north-europe', title: 'Seas of northern Europe', short: 'N. Europe' },
  { id: 'med', title: 'Mediterranean and Black Sea', short: 'Med' },
  { id: 'atlantic', title: 'The Atlantic', short: 'Atlantic' },
  { id: 'caribbean', title: 'Caribbean and the Gulf', short: 'Caribbean' },
  { id: 'arctic', title: 'The Arctic', short: 'Arctic' },
  { id: 'indian', title: 'Indian Ocean and its seas', short: 'Indian' },
  { id: 'pacific-west', title: 'Pacific: Asia and Australasia', short: 'W. Pacific' },
  { id: 'pacific-east', title: 'Pacific: the Americas', short: 'E. Pacific' },
  { id: 'southern', title: 'The Southern Ocean', short: 'Southern' },
  { id: 'lakes-europe', title: 'Lakes of Europe', short: 'Lakes: Europe' },
  { id: 'lakes-asia', title: 'Lakes of Asia', short: 'Lakes: Asia' },
  { id: 'lakes-africa', title: 'Lakes of Africa', short: 'Lakes: Africa' },
  { id: 'lakes-north-america', title: 'Lakes of North America', short: 'Lakes: N. America' },
  { id: 'lakes-south', title: 'Lakes of South America and Oceania', short: 'Lakes: South' },
];

const INLAND = new Set(['lake', 'reservoir', 'pond', 'river', 'lido']);

/**
 * The spine of the Americas, north to south: west of it the water is the
 * Pacific's. Longitude at each latitude, joined by straight lines.
 */
const DIVIDE: readonly [lat: number, lng: number][] = [
  [72, -128], [60, -128], [50, -118], [25, -105], [17, -97], [15.5, -92], [14, -88.5], [11.5, -85], [9.3, -83],
  [9, -79.5], [8, -77.5], [5, -77], [0, -75], [-15, -70], [-40, -70], [-52, -72], [-56, -68],
];

function divideAt(lat: number): number {
  if (lat >= DIVIDE[0][0]) return DIVIDE[0][1];
  for (let i = 1; i < DIVIDE.length; i++) {
    const [la1, ln1] = DIVIDE[i - 1];
    const [la2, ln2] = DIVIDE[i];
    if (lat >= la2) return ln2 + ((ln1 - ln2) * (lat - la2)) / (la1 - la2 || 1);
  }
  return DIVIDE[DIVIDE.length - 1][1];
}

function continentOf(lng: number, lat: number): string {
  if (lng < -30) return lat > 12.5 || (lng < -77.5 && lat > 7) ? 'lakes-north-america' : 'lakes-south';
  if (lng > 110 && lat < 0) return 'lakes-south';
  // Africa, less Sinai and the Levant.
  if (lat < 37.5 && lng > -20 && lng < 52 && !(lat > 27 && lng > 32.5) && !(lat > 35 && lng > 12)) return 'lakes-africa';
  if (lng < 45 && lat > 35 && !(lng > 26 && lat < 42)) return 'lakes-europe';
  return 'lakes-asia';
}

function seaOf(lng: number, lat: number): string {
  if (lat < -58) return 'southern';
  // The Caspian is a sea by name and a lake by any map.
  if (lng > 46 && lng < 56 && lat > 36 && lat < 48) return 'lakes-asia';
  // Hudson Bay and the channels above it; the White Sea.
  if (lat > 66.5 || (lat > 50 && lng > -97 && lng < -64) || (lat > 62 && lng > 31 && lng < 60)) return 'arctic';
  // The middle sea, the Black Sea and the Sea of Azov, but not Biscay.
  if (lat > 30 && lat < 47.6 && lng > -5.7 && lng < 42 && !(lng < 0.5 && lat > 42.9)) return 'med';
  if (lat >= 43 && lat <= 66.5 && lng > -14 && lng < 31) return 'north-europe';
  if (lng > -170 && lng < -30 && lng < divideAt(lat)) return 'pacific-east';
  if (lng <= -170 || lng >= 131 || (lng > 99 && lat > -9)) return 'pacific-west';
  if (lng > 20 && lat < 31) return 'indian';
  if (lat > 8 && lat < 31 && lng > -98.5 && lng < -59) return 'caribbean';
  return 'atlantic';
}

/** The region a water belongs to, from its kind and where its name sits. */
export function regionOf(item: Pick<ItemView, 'facts' | 'lat' | 'lng' | 'group'>, custom = false): string {
  const kind = String(item.facts?.kind ?? '');
  if (custom || item.group === 'Smaller waters') return 'own';
  if (item.lat === undefined || item.lng === undefined) return 'own';
  if (INLAND.has(kind)) return continentOf(item.lng, item.lat);
  return seaOf(item.lng, item.lat);
}

/** What a kind is called on a row and a card: "Gulf or bay". */
const KINDS: Record<string, string> = {
  ocean: 'Ocean',
  sea: 'Sea',
  'gulf-or-bay': 'Gulf or bay',
  strait: 'Strait',
  'sound-or-fjord': 'Sound or fjord',
  lagoon: 'Lagoon',
  reef: 'Reef',
  lake: 'Lake',
  reservoir: 'Reservoir',
  pond: 'Pond',
  river: 'River',
  lido: 'Lido',
  tarn: 'Tarn',
  pool: 'Pool',
};

export function kindName(kind: unknown): string {
  return typeof kind === 'string' ? (KINDS[kind] ?? '') : '';
}

/** "570,000 km²"; nothing where the size is not known. */
export function sizeOf(area: unknown): string {
  if (typeof area !== 'number' || !(area > 0)) return '';
  const whole = area >= 1e6 ? `${(area / 1e6).toFixed(area >= 1e7 ? 0 : 1).replace(/\.0$/, '')} million` : Math.round(area).toLocaleString('en-GB');
  return `${whole} km²`;
}
