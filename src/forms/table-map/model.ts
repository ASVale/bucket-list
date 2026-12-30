import type { ItemView } from '@/core';

import { inBox } from './geo';
import { MAT } from './drawn/london';
import { showingOn, whereaboutsOf, type Showing, type Whereabouts } from './places';
import type { MapPin, ProviderId } from './provider/types';

/**
 * What the form knows about each place besides what the list says: where it is,
 * and whether the map now showing may draw it and can.
 */
export interface Placed {
  where: Whereabouts | null;
  showing: Showing;
  /** It has a position this map may draw, but the position is beyond the edge of our own drawing. */
  offMat: boolean;
}

export type WhyNot = 'nowhere' | 'google-only' | 'stale' | 'off-mat';

export function placedOn(provider: ProviderId, item: ItemView, today: Date): Placed {
  const where = whereaboutsOf(item);
  const showing = showingOn(provider, where, today);
  return { where, showing, offMat: provider === 'drawn' && showing.shown && !inBox(MAT, showing) };
}

/** Why a place has no pin on the map now showing; null when it has one. */
export function whyNot(placed: Placed): WhyNot | null {
  if (!placed.showing.shown) return placed.showing.why;
  return placed.offMat ? 'off-mat' : null;
}

/** One line for a row or a card, saying why a place is not on the map and what would put it there. */
export function whyNotWords(why: WhyNot): string {
  switch (why) {
    case 'nowhere':
      return 'Not on the map yet';
    case 'google-only':
      return 'Found with Google: only Google’s map may show where it is';
    case 'stale':
      return 'Its place needs fetching again from Google';
    case 'off-mat':
      return 'Beyond the edge of our drawing';
  }
}

export interface Tally {
  onMap: number;
  nowhere: number;
  googleOnly: number;
  stale: number;
  offMat: number;
}

export function pinsOf(
  items: readonly ItemView[],
  placed: ReadonlyMap<string, Placed>,
  nextId: string | undefined,
): { pins: MapPin[]; tally: Tally } {
  const pins: MapPin[] = [];
  const tally: Tally = { onMap: 0, nowhere: 0, googleOnly: 0, stale: 0, offMat: 0 };
  for (const item of items) {
    const at = placed.get(item.id);
    const why = at ? whyNot(at) : 'nowhere';
    if (why === 'nowhere') tally.nowhere++;
    else if (why === 'google-only') tally.googleOnly++;
    else if (why === 'stale') tally.stale++;
    else if (why === 'off-mat') tally.offMat++;
    if (why || !at || !at.showing.shown) continue;
    tally.onMap++;
    pins.push({
      id: item.id,
      lat: at.showing.lat,
      lng: at.showing.lng,
      title: item.title,
      ...(item.group ? { cuisine: item.group } : {}),
      done: item.status === 'done',
      ...(item.id === nextId ? { next: true } : {}),
    });
  }
  return { pins, tally };
}

/** A sentence about what is not on the map, for under it; '' when everything is. */
export function missingWords(tally: Tally, nouns: string): string {
  const parts: string[] = [];
  const say = (count: number, words: string) => count > 0 && parts.push(`${count} ${words}`);
  say(tally.nowhere, 'with no place yet');
  say(tally.googleOnly, 'only Google’s map may show');
  say(tally.stale, 'needing a fresh fix from Google');
  say(tally.offMat, 'beyond the edge of the paper');
  if (parts.length === 0) return '';
  return `Not on this map: ${parts.join(', ')}. They are all in the list of ${nouns} below.`;
}

/** The 4-figure number in red on a guest check: always the same for the same place. */
export function serialOf(id: string): string {
  let hash = 0;
  for (let at = 0; at < id.length; at++) hash = (hash * 31 + id.charCodeAt(at)) >>> 0;
  return `No. ${String(1000 + (hash % 9000))}`;
}
