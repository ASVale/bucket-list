import type { FormId } from '@/core';

import type { EngineId } from './contract';
import * as bedsideBooks from './bedside-books/info';
import * as contourMap from './contour-map/info';
import * as endCredits from './end-credits/info';
import * as fellSkyline from './fell-skyline/info';
import * as parcelPile from './parcel-pile/info';
import * as scarfRail from './scarf-rail/info';
import * as tableMap from './table-map/info';
import * as tapeShelf from './tape-shelf/info';
import * as theHob from './the-hob/info';
import * as waterMap from './water-map/info';
import * as worldMap from './world-map/info';

/**
 * Facts about each form that do not need its code: used to choose a form, to
 * colour the screen before the form has drawn, and in tests. The components
 * themselves are joined on in `registry.ts`.
 */
export interface FormInfo {
  id: FormId;
  /** Human name shown when choosing a form. */
  name: string;
  engine: EngineId;
  /** Status-bar text colour that reads on this form's header. */
  statusBar: 'light' | 'dark';
  /** Colour shown behind the form while it flips or loads. */
  backdrop: string;
  /**
   * On an iPad or a wide window: how wide a stage the form lays itself out for,
   * beside the lists rail (it gets less in an upright iPad, never less than 560).
   * `edgeToEdge` forms are given the whole room and draw it themselves, keeping
   * the list in the `column` that `useStageDimensions()` tells them.
   */
  stage?: { regular: number; edgeToEdge?: true };
  /** The form has the two tabs, to-do first (`shared/tabs.ts`): the contract check then holds it to them. */
  tabs?: true;
  /** Id of the ready-made list it was drawn for: what `/dev/<id>` and the style picker show it with. */
  drawnFor?: string;
  /** Lower-case topic words that suggest this form for a new list, and are at home in it (`words.ts`). */
  topics: string[];
  /** Words that are at home in it too, though another form is the one suggested for them. */
  alsoAtHome?: readonly string[];
}

/** How a style behaves, in the words of someone showing it to a friend. */
export interface StyleInfo {
  /** What the list becomes. */
  becomes: string;
  ticking: string;
  picking: string;
}

export const DEFAULT_FORM: FormId = 'plain';

export const catalogue: Record<FormId, FormInfo> = {
  'tape-shelf': tapeShelf.info,
  'end-credits': endCredits.info,
  'the-hob': theHob.info,
  'world-map': worldMap.info,
  'scarf-rail': scarfRail.info,
  'beer-mats': {
    id: 'beer-mats',
    name: 'Beer mats',
    engine: 'board',
    tabs: true,
    statusBar: 'light',
    backdrop: '#5A3A22',
    stage: { regular: 760 },
    topics: ['pub', 'pubs', 'bar', 'bars', 'beer', 'beers', 'brewery', 'breweries', 'ale', 'ales', 'taproom', 'taprooms', 'pint', 'pints', 'cider', 'inn', 'inns'],
  },
  'fell-skyline': fellSkyline.info,
  'water-map': waterMap.info,
  'bedside-books': bedsideBooks.info,
  'fridge-pad': {
    id: 'fridge-pad',
    name: 'Fridge pad',
    engine: 'rows',
    tabs: true,
    statusBar: 'dark',
    backdrop: '#BCD7CC',
    stage: { regular: 760 },
    topics: ['shopping', 'shop', 'groceries', 'grocery', 'supermarket', 'supermarkets'],
  },
  'shadow-board': {
    id: 'shadow-board',
    name: 'Shadow board',
    engine: 'board',
    tabs: true,
    statusBar: 'dark',
    backdrop: '#C39A63',
    stage: { regular: 760 },
    topics: ['diy', 'job', 'jobs', 'house', 'home', 'repair', 'repairs', 'fix', 'garden', 'gardening', 'decorating', 'renovation', 'chores', 'workshop'],
  },
  'table-map': tableMap.info,
  'contour-map': contourMap.info,
  'parcel-pile': parcelPile.info,
  // Not chosen for any ready-made list. Kept for people to choose: suggested for nothing, at home where they were.
  'cinema-tickets': {
    id: 'cinema-tickets',
    name: 'Cinema tickets',
    engine: 'queue',
    statusBar: 'light',
    backdrop: '#3B0D14',
    stage: { regular: 760, edgeToEdge: true },
    drawnFor: 'films',
    topics: [],
    alsoAtHome: [...endCredits.info.topics, ...tapeShelf.info.topics],
  },
  'chalkboard-menu': {
    id: 'chalkboard-menu',
    name: 'Chalkboard menu',
    engine: 'queue',
    statusBar: 'light',
    backdrop: '#6B4423',
    stage: { regular: 760 },
    drawnFor: 'recipes',
    topics: [],
    alsoAtHome: theHob.info.topics,
  },
  'departure-board': {
    id: 'departure-board',
    name: 'Departure board',
    engine: 'rows',
    statusBar: 'light',
    backdrop: '#0B0B0C',
    stage: { regular: 760 },
    drawnFor: 'countries',
    topics: [],
    alsoAtHome: worldMap.info.topics,
  },
  'sticker-album': {
    id: 'sticker-album',
    name: 'Sticker album',
    engine: 'board',
    statusBar: 'dark',
    backdrop: '#EFEBDD',
    stage: { regular: 760 },
    drawnFor: 'grounds',
    topics: [],
    alsoAtHome: scarfRail.info.topics,
  },
  'water-vials': {
    id: 'water-vials',
    name: 'Vials of water',
    engine: 'rack',
    statusBar: 'dark',
    backdrop: '#E9F2EF',
    stage: { regular: 760 },
    drawnFor: 'swims',
    topics: [],
    alsoAtHome: waterMap.info.topics,
  },
  'date-due-slip': {
    id: 'date-due-slip',
    name: 'Date-due slip',
    engine: 'rows',
    statusBar: 'dark',
    backdrop: '#D6C7A2',
    stage: { regular: 760 },
    drawnFor: 'books',
    topics: [],
    alsoAtHome: bedsideBooks.info.topics,
  },
  plain: {
    id: 'plain',
    name: 'Plain list',
    engine: 'plain',
    statusBar: 'dark',
    backdrop: '#F5F3EE',
    topics: [],
  },
};

/** The form to use for a stored form id; anything unknown gets the default. */
export function resolveFormId(id: string | null | undefined): FormId {
  return id && Object.prototype.hasOwnProperty.call(catalogue, id) ? (id as FormId) : DEFAULT_FORM;
}

/**
 * Suggest a form for a new list from its title. The form whose topic words
 * appear most often wins; ties go to the form listed first ("TV to watch" gets
 * tapes, "Lake District peaks" the skyline); no match gives the default. Matching is on whole words, case-insensitive.
 */
export function suggestForm(title: string): FormId {
  const words = title.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  let best: FormId = DEFAULT_FORM;
  let bestHits = 0;
  for (const info of Object.values(catalogue)) {
    const hits = words.filter((word) => info.topics.includes(word)).length;
    if (hits > bestHits) {
      best = info.id;
      bestHits = hits;
    }
  }
  return best;
}
