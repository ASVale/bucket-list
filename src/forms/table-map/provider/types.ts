import type { ReactNode } from 'react';

import type { Mark } from '../cuisine';

/**
 * One interface for the three maps a list of places can be shown on:
 *
 *  - `drawn`  our own drawing of London (no key, no outside service; `../drawn`);
 *  - `google` Google's map through the Maps JavaScript API (`../google`): in the
 *             page itself on the web, inside a web view on a phone. Needs the
 *             owner's key. The only one with search by name;
 *  - `apple`  Apple's map through `react-native-maps` (`../apple`): iPhone and
 *             iPad only, no key, no search.
 *
 * Every one of them takes `MapSurfaceProps` and nothing else, so the form above
 * (filters, drawer, cards) never knows which is showing.
 */
export type ProviderId = 'drawn' | 'google' | 'apple';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Where a map is looking. `zoom` is the Web Mercator zoom Google uses: 10 is all of London, 15 a few streets. */
export interface Camera extends LatLng {
  zoom: number;
}

/** One place to mark. Its name is always the person's own name for it. */
export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
  /** What is on the plate: the item's `group`. */
  cuisine?: string;
  done: boolean;
  /** The one to do next. */
  next?: boolean;
}

/** "Go there." A map moves when `n` changes. */
export interface Flight {
  n: number;
  /** One place, or several to fit in view. */
  to: readonly LatLng[];
  /** For one place: how close. Left out, the map keeps its zoom if it is already close enough. */
  zoom?: number;
}

/** How much of the map something else is lying over, so that "the middle" is the middle of what can be seen. */
export interface Covered {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** A piece of the map's own room, in points from its top-left corner. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MapSurfaceProps {
  width: number;
  height: number;
  pins: readonly MapPin[];
  selectedId: string | null;
  flight: Flight | null;
  /** Where to start. */
  home: Camera;
  covered: Covered;
  /** A cross is in the middle of the map, for choosing where a new place goes. */
  dropping: boolean;
  onPressPin(id: string): void;
  /** Several places too close together to tell apart even at the closest zoom. */
  onPressPile(ids: readonly string[]): void;
  /** A press on the map itself, away from any pin. */
  onPressMap(at: LatLng): void;
  /** The map has come to rest. */
  onRest(camera: Camera): void;
  /** The map could not be shown (no connection, a refused key). The form falls back to the drawing and says why. */
  onFailed?(why: string): void;
  /** The marks of every cuisine on the whole list, so that a filter cannot change one's letters. */
  marks?: ReadonlyMap<string, Mark>;
  /** The list's words for its two states, read out with each pin. */
  words?: { done: string; todo: string };
  /** The list's own title, for a map that prints one. */
  title?: string;
  /** Which of its two states the list is turned to. A map that can makes the other's pins step back. */
  front?: 'todo' | 'done';
  /** Where the form's own keys stand on the map (the plus, the bell, the map's tag), so that a map which letters its own names can keep them clear. */
  keepClear?: readonly Rect[];
  /** Anything a map wants drawn over itself by the form (the cross). */
  children?: ReactNode;
}

/** One line of what Google suggests while a name is typed. Shown only while the search is open; never kept. */
export interface Suggestion {
  /** Google's place id. */
  placeId: string;
  main: string;
  secondary: string;
}

/** What is kept of a place found by search: Google's id for it, and where it is (for 30 days). */
export interface Found extends LatLng {
  placeId: string;
}

/** Search by name. Only Google's map has it. */
export interface PlaceSearch {
  /** Suggestions for what has been typed so far. One session of typing is one charge: see `google/README.md`. */
  suggest(text: string): Promise<Suggestion[]>;
  /** The chosen suggestion's id and position. Ends the session. */
  resolve(placeId: string): Promise<Found | null>;
  /** Where a place kept by id is now, to renew a position older than 30 days. */
  locate(placeId: string): Promise<LatLng | null>;
  /** The search was closed without choosing. */
  cancel(): void;
}
