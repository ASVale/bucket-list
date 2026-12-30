import type { Item } from '@/core';

import type { LatLng, ProviderId } from './provider/types';

/**
 * Where a place is, who said so, and which maps may show it.
 *
 * THE RULE (read from Google's terms on 30 Dec 2026: `.omc/autopilot/maps-research.md`)
 *
 *  1. A place the person put on the map themselves (a dropped pin), or that came
 *     with the list, is theirs: it may be shown on any map, kept for ever, and
 *     exported with its coordinates.
 *  2. A place found with Google's search keeps Google's id for it for as long as
 *     the person likes, and its coordinates for 30 days from the day they were
 *     fetched. After that they must be fetched again by id, which needs the key.
 *  3. Google's coordinates may be drawn only on Google's map: not on our drawing,
 *     not on Apple's map. They are never exported; the file carries the person's
 *     own name for the place and a Google Maps link made from the id.
 *  4. Google's name and address for a place are never kept. The name on the list
 *     is what the person typed.
 *
 * On an item this is `lat`, `lng` and three facts: `placedBy` ('pin' | 'google'),
 * `placeId` and `locatedOn` ('YYYY-MM-DD', the day Google's coordinates were fetched).
 */
export type PlacedBy = 'list' | 'pin' | 'google';

export interface Whereabouts extends LatLng {
  by: PlacedBy;
  /** Google's id, only for a place found by search. */
  placeId?: string;
  /** 'YYYY-MM-DD'. Only for a place found by search. */
  locatedOn?: string;
}

/** Days Google's coordinates may be kept before they are fetched again. */
export const GOOGLE_KEEP_DAYS = 30;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export function isLatLng(lat: unknown, lng: unknown): boolean {
  return isNumber(lat) && isNumber(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Google's id for an item, whether or not its position is still good. */
export function placeIdOf(item: Pick<Item, 'facts'>): string | undefined {
  const id = item.facts?.placeId;
  return typeof id === 'string' && id.trim() !== '' && item.facts?.placedBy === 'google' ? id.trim() : undefined;
}

/** Where an item is and who put it there; null when it has no position at all. */
export function whereaboutsOf(item: Pick<Item, 'lat' | 'lng' | 'facts'>): Whereabouts | null {
  if (!isLatLng(item.lat, item.lng)) return null;
  const lat = item.lat as number;
  const lng = item.lng as number;
  const placeId = placeIdOf(item);
  if (placeId) {
    const on = item.facts?.locatedOn;
    return { lat, lng, by: 'google', placeId, ...(typeof on === 'string' && DAY.test(on) ? { locatedOn: on } : {}) };
  }
  return { lat, lng, by: item.facts?.placedBy === 'pin' ? 'pin' : 'list' };
}

/** 'YYYY-MM-DD' in the person's own calendar. */
export function dayOf(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days from one calendar day to another. */
function daysBetween(from: string, to: string): number {
  const at = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((at(to) - at(from)) / 86_400_000);
}

/**
 * Rule 2. Google's coordinates with no date are treated as too old: we cannot
 * show that we are allowed to keep them.
 */
export function isStale(where: Whereabouts, today: Date): boolean {
  if (where.by !== 'google') return false;
  if (!where.locatedOn) return true;
  const age = daysBetween(where.locatedOn, dayOf(today));
  return age > GOOGLE_KEEP_DAYS || age < 0;
}

export type Showing =
  | ({ shown: true } & LatLng)
  /**
   * `nowhere`: it has no position. `google-only`: rule 3. `stale`: rule 2, and
   * no way to renew it on this map.
   */
  | { shown: false; why: 'nowhere' | 'google-only' | 'stale' };

/** Whether a map may draw a place, and where. Rules 1 to 3. */
export function showingOn(provider: ProviderId, where: Whereabouts | null, today: Date): Showing {
  if (!where) return { shown: false, why: 'nowhere' };
  if (where.by !== 'google') return { shown: true, lat: where.lat, lng: where.lng };
  if (provider !== 'google') return { shown: false, why: 'google-only' };
  if (isStale(where, today)) return { shown: false, why: 'stale' };
  return { shown: true, lat: where.lat, lng: where.lng };
}

/** Rule 3: only the person's own coordinates leave the app in a file or a link. */
export function mayExportPosition(where: Whereabouts | null): where is Whereabouts {
  return where !== null && where.by !== 'google';
}

/** The facts written on a place found by search today. */
export function googleFacts(placeId: string, today: Date): Record<string, string> {
  return { placedBy: 'google', placeId, locatedOn: dayOf(today) };
}

/** The facts written on a place the person dropped a pin for. */
export const PIN_FACTS: Readonly<Record<string, string>> = { placedBy: 'pin' };

// What the form asks of its host is `PlaceExtras` in the contract (`ListFormProps.places`).
export type { NewPlace, PlaceExtras } from '../contract';

/** The store's own limits (`TEXT_LIMITS.tag`, `MOST_TAGS` in `src/state/store.ts`), which a form may not import. */
export const TAG_LENGTH = 30;
export const MOST_TAGS = 12;
export const TITLE_LENGTH = 120;

/** A tag as it will be kept: one line, trimmed, no longer than the store allows. */
export function tidyTag(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, TAG_LENGTH).trim();
}

/** Tags with one more added: no blanks, no repeats (whatever the capitals), never more than the store keeps. */
export function withTag(tags: readonly string[], more: string): string[] {
  const tag = tidyTag(more);
  if (!tag || tags.length >= MOST_TAGS) return [...tags];
  if (tags.some((one) => one.toLowerCase() === tag.toLowerCase())) return [...tags];
  return [...tags, tag];
}

export function withoutTag(tags: readonly string[], gone: string): string[] {
  return tags.filter((one) => one !== gone);
}
