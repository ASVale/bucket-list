/**
 * What the app and the page holding Google's map say to each other. Every
 * message is one line of JSON with a `t` that names it. The same messages are
 * used on the web (the page script runs in the app's own page) and on a phone
 * (it runs in a web view), so what is tested here is what runs in both.
 *
 * Nothing that arrives is trusted: `decodeFromPage` and `decodeToPage` give
 * null for anything that is not exactly one of these, with every number finite
 * and in range and every string no longer than it has any reason to be.
 */

/** One marker: a place, or a pile of several. `html` is our own drawing from `../pinArt`. */
export interface PagePin {
  id: string;
  lat: number;
  lng: number;
  html: string;
  /** What a screen reader says for it. */
  label: string;
  /** Which lies on top where two overlap. */
  z: number;
}

export type ToPage =
  | { t: 'pins'; pins: PagePin[] }
  | { t: 'select'; id: string | null }
  | { t: 'fly'; lat: number; lng: number; zoom: number }
  | { t: 'fit'; south: number; west: number; north: number; east: number }
  | { t: 'pad'; top: number; bottom: number; left: number; right: number }
  | { t: 'dropping'; on: boolean }
  | { t: 'suggest'; q: number; text: string }
  | { t: 'resolve'; q: number; placeId: string }
  | { t: 'locate'; q: number; placeId: string }
  | { t: 'cancel' };

export interface PageSuggestion {
  placeId: string;
  main: string;
  secondary: string;
}

export type FromPage =
  | { t: 'ready' }
  | { t: 'failed'; why: string }
  | { t: 'camera'; lat: number; lng: number; zoom: number }
  | { t: 'press'; id: string }
  | { t: 'map'; lat: number; lng: number }
  | { t: 'suggestions'; q: number; list: PageSuggestion[] }
  | { t: 'resolved'; q: number; placeId: string; lat: number; lng: number }
  | { t: 'located'; q: number; lat: number; lng: number }
  | { t: 'error'; q: number; why: string };

/** The most of anything a message may carry. */
export const LIMITS = {
  /** A whole message, in characters. Two thousand pins of our drawing fit with room to spare. */
  message: 4_000_000,
  pins: 2000,
  id: 200,
  html: 20_000,
  label: 300,
  /** What is typed into the search. */
  text: 120,
  placeId: 300,
  why: 300,
  suggestions: 10,
  line: 200,
  zoom: 22,
  pad: 4000,
  q: 1_000_000_000,
} as const;

export function encode(message: ToPage | FromPage): string {
  return JSON.stringify(message);
}

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high;
const lat = (value: unknown): value is number => num(value, -90, 90);
const lng = (value: unknown): value is number => num(value, -180, 180);
const str = (value: unknown, most: number, least = 0): value is string =>
  typeof value === 'string' && value.length >= least && value.length <= most;
const count = (value: unknown): value is number => num(value, 0, LIMITS.q) && Number.isInteger(value);

function parse(text: unknown): Loose | null {
  if (typeof text !== 'string' || text.length === 0 || text.length > LIMITS.message) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isObject(value) && typeof value.t === 'string' ? value : null;
  } catch {
    return null;
  }
}

function pin(value: unknown): PagePin | null {
  if (!isObject(value)) return null;
  const { id, html, label, z } = value;
  if (!str(id, LIMITS.id, 1) || !lat(value.lat) || !lng(value.lng)) return null;
  if (!str(html, LIMITS.html, 1) || !str(label, LIMITS.label) || !num(z, -1_000_000, 1_000_000)) return null;
  return { id, lat: value.lat, lng: value.lng, html, label, z };
}

/** What the app sent, as the page (or a test) reads it. */
export function decodeToPage(text: unknown): ToPage | null {
  const m = parse(text);
  if (!m) return null;
  switch (m.t) {
    case 'pins': {
      if (!Array.isArray(m.pins) || m.pins.length > LIMITS.pins) return null;
      const pins = m.pins.map(pin);
      if (pins.some((one) => one === null)) return null;
      if (new Set(pins.map((one) => one!.id)).size !== pins.length) return null;
      return { t: 'pins', pins: pins as PagePin[] };
    }
    case 'select':
      return m.id === null || str(m.id, LIMITS.id, 1) ? { t: 'select', id: m.id } : null;
    case 'fly':
      return lat(m.lat) && lng(m.lng) && num(m.zoom, 0, LIMITS.zoom) ? { t: 'fly', lat: m.lat, lng: m.lng, zoom: m.zoom } : null;
    case 'fit':
      return lat(m.south) && lat(m.north) && lng(m.west) && lng(m.east) && m.south <= m.north
        ? { t: 'fit', south: m.south, west: m.west, north: m.north, east: m.east }
        : null;
    case 'pad': {
      const side = (value: unknown): value is number => num(value, 0, LIMITS.pad);
      return side(m.top) && side(m.bottom) && side(m.left) && side(m.right)
        ? { t: 'pad', top: m.top, bottom: m.bottom, left: m.left, right: m.right }
        : null;
    }
    case 'dropping':
      return typeof m.on === 'boolean' ? { t: 'dropping', on: m.on } : null;
    case 'suggest':
      return count(m.q) && str(m.text, LIMITS.text, 1) ? { t: 'suggest', q: m.q, text: m.text } : null;
    case 'resolve':
      return count(m.q) && str(m.placeId, LIMITS.placeId, 1) ? { t: 'resolve', q: m.q, placeId: m.placeId } : null;
    case 'locate':
      return count(m.q) && str(m.placeId, LIMITS.placeId, 1) ? { t: 'locate', q: m.q, placeId: m.placeId } : null;
    case 'cancel':
      return { t: 'cancel' };
    default:
      return null;
  }
}

function suggestion(value: unknown): PageSuggestion | null {
  if (!isObject(value)) return null;
  const { placeId, main, secondary } = value;
  if (!str(placeId, LIMITS.placeId, 1) || !str(main, LIMITS.line) || !str(secondary, LIMITS.line)) return null;
  return { placeId, main, secondary };
}

/** What the page sent, as the app reads it. */
export function decodeFromPage(text: unknown): FromPage | null {
  const m = parse(text);
  if (!m) return null;
  switch (m.t) {
    case 'ready':
      return { t: 'ready' };
    case 'failed':
      return str(m.why, LIMITS.why) ? { t: 'failed', why: m.why } : null;
    case 'camera':
      return lat(m.lat) && lng(m.lng) && num(m.zoom, 0, LIMITS.zoom) ? { t: 'camera', lat: m.lat, lng: m.lng, zoom: m.zoom } : null;
    case 'press':
      return str(m.id, LIMITS.id, 1) ? { t: 'press', id: m.id } : null;
    case 'map':
      return lat(m.lat) && lng(m.lng) ? { t: 'map', lat: m.lat, lng: m.lng } : null;
    case 'suggestions': {
      if (!count(m.q) || !Array.isArray(m.list) || m.list.length > LIMITS.suggestions) return null;
      const list = m.list.map(suggestion);
      return list.some((one) => one === null) ? null : { t: 'suggestions', q: m.q, list: list as PageSuggestion[] };
    }
    case 'resolved':
      return count(m.q) && str(m.placeId, LIMITS.placeId, 1) && lat(m.lat) && lng(m.lng)
        ? { t: 'resolved', q: m.q, placeId: m.placeId, lat: m.lat, lng: m.lng }
        : null;
    case 'located':
      return count(m.q) && lat(m.lat) && lng(m.lng) ? { t: 'located', q: m.q, lat: m.lat, lng: m.lng } : null;
    case 'error':
      return count(m.q) && str(m.why, LIMITS.why) ? { t: 'error', q: m.q, why: m.why } : null;
    default:
      return null;
  }
}
