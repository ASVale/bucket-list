import { mayExportPosition, type Whereabouts } from './places';

/**
 * Links that open a place in Google Maps or Apple Maps. No key is needed for
 * either. A link is only followed when the person presses its button, and what
 * it carries is all that leaves the app: the name they gave the place and,
 * depending on the rule in `places.ts`, its area, its position or Google's id.
 *
 * Formats read from Google's "Maps URLs" and Apple's "Unified map URLs"
 * documentation on 30 Dec 2026 (`.omc/autopilot/maps-research.md`).
 */
export interface LinkPlace {
  /** The person's own name for it. */
  title: string;
  /** "Clerkenwell". */
  area?: string;
  where: Whereabouts | null;
}

const enc = encodeURIComponent;
const coord = (value: number) => String(Math.round(value * 1e6) / 1e6);

/** What to search for: the name, and the area when there is one, so that the right branch comes up. */
function searchText({ title, area }: LinkPlace): string {
  return [title.trim(), area?.trim()].filter(Boolean).join(', ');
}

/**
 * Google Maps. A place found by search opens by Google's own id for it (the
 * name goes along because the link format insists on a query). Anything else is
 * searched for by name and area: a dropped pin's coordinates would open a bare
 * spot on the map, when what is wanted is the place itself.
 */
export function googleLink(place: LinkPlace): string {
  const base = 'https://www.google.com/maps/search/?api=1';
  if (place.where?.by === 'google' && place.where.placeId) {
    return `${base}&query=${enc(place.title.trim())}&query_place_id=${enc(place.where.placeId)}`;
  }
  return `${base}&query=${enc(searchText(place))}`;
}

/**
 * Apple Maps. A place the person positioned opens as a pin at that spot with
 * their name on it. One found with Google's search is searched for by name:
 * Google's coordinates are not ours to hand to another map (rule 3).
 */
export function appleLink(place: LinkPlace): string {
  if (mayExportPosition(place.where)) {
    return `https://maps.apple.com/place?coordinate=${coord(place.where.lat)},${coord(place.where.lng)}&name=${enc(place.title.trim())}`;
  }
  return `https://maps.apple.com/search?query=${enc(searchText(place))}`;
}

/** Only these two hosts are ever opened from a card. */
export function isMapLink(url: string): boolean {
  return url.startsWith('https://www.google.com/maps/') || url.startsWith('https://maps.apple.com/');
}

/** The terms and privacy pages named in the first-use notice. Opened only when pressed. */
export const LEGAL = {
  googleTerms: 'https://maps.google.com/help/terms_maps.html',
  googlePrivacy: 'https://policies.google.com/privacy',
  applePrivacy: 'https://www.apple.com/legal/privacy/',
  googleDemoKey: 'https://developers.google.com/maps/documentation/javascript/demo-key',
  myMaps: 'https://www.google.com/mymaps',
} as const;

const KNOWN: readonly string[] = Object.values(LEGAL);

/** A link a sheet may open: one of the pages above, exactly. */
export const isKnownLink = (url: string): boolean => KNOWN.includes(url);
