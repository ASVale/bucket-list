/**
 * What a list is about, read from the list itself. Badges are declared against
 * these topics, so they work for the sample lists, community lists and lists
 * people make themselves, and no badge knows the id of any list.
 */
import type { Collection } from '../types';

import type { Topic, TopicTraits } from './types';

export const TOPICS: readonly TopicTraits[] = [
  { topic: 'film', words: ['film', 'films', 'movie', 'movies'], forms: ['cinema-tickets', 'end-credits'] },
  {
    topic: 'series',
    words: ['series', 'tv', 'television', 'boxset', 'sitcom', 'sitcoms'],
    forms: ['tape-shelf'],
  },
  {
    topic: 'book',
    words: ['book', 'books', 'novel', 'novels', 'read', 'reads', 'reading'],
    forms: ['bedside-books'],
  },
  { topic: 'album', words: ['album', 'albums', 'vinyl', 'lp', 'lps'], forms: [] },
  {
    topic: 'recipe',
    words: ['recipe', 'recipes', 'dish', 'dishes', 'meal', 'meals', 'bake', 'bakes'],
    forms: ['chalkboard-menu', 'the-hob'],
  },
  {
    topic: 'restaurant',
    words: ['restaurant', 'restaurants', 'cafe', 'cafes', 'café', 'cafés', 'eatery'],
    forms: ['table-map'],
  },
  { topic: 'country', words: ['country', 'countries'], forms: ['departure-board', 'world-map'] },
  {
    topic: 'ground',
    words: ['ground', 'grounds', 'stadium', 'stadiums', 'football'],
    forms: ['sticker-album', 'scarf-rail'],
  },
  {
    topic: 'pub',
    words: ['pub', 'pubs', 'bar', 'bars', 'taproom', 'taprooms', 'brewery', 'breweries'],
    forms: ['beer-mats'],
  },
  {
    topic: 'swim',
    words: ['swim', 'swims', 'swum', 'water', 'waters', 'lido', 'lidos', 'lake', 'lakes'],
    not: ['park', 'parks'],
    forms: ['water-vials', 'water-map'],
  },
  {
    topic: 'walk',
    words: [
      'walk', 'walks', 'hike', 'hikes', 'trail', 'trails', 'hill', 'hills', 'mountain',
      'mountains', 'fell', 'fells', 'munro', 'munros', 'wainwright', 'wainwrights', 'peak', 'peaks', 'park', 'parks',
    ],
    not: ['theme', 'water', 'amusement', 'skate'],
    forms: ['contour-map', 'fell-skyline'],
  },
  {
    topic: 'diy',
    words: ['diy', 'job', 'jobs', 'repair', 'repairs', 'project', 'projects', 'renovation'],
    forms: [],
  },
  { topic: 'gift', words: ['gift', 'gifts', 'present', 'presents'], forms: ['parcel-pile'] },
];

/** Nouns that say nothing about the subject. */
const VAGUE = ['', 'item', 'thing', 'one', 'entry', 'place', 'to', 'do'];

// Spelt out because not every JavaScript engine on phones knows \p{L}.
const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9\u00df-\u024f]+/);

/**
 * The topic of a list, or null. The noun its owner chose ("film") decides; then
 * its title ("Countries I've been to"). The form it is shown in settles it only
 * when the noun says nothing: a "thing" on beer mats is most likely a pub, but
 * a "concert" on cinema tickets is not a film.
 */
export function topicOf(
  collection: Pick<Collection, 'title' | 'wording' | 'formId'>,
): Topic | null {
  const noun = wordsOf(collection.wording.noun);
  const title = wordsOf(collection.title);
  const allowed = TOPICS.filter(
    ({ not }) => !not?.some((word) => noun.includes(word) || title.includes(word)),
  );
  const found =
    allowed.find(({ words }) => noun.some((word) => words.includes(word))) ??
    allowed.find(({ words }) => title.some((word) => words.includes(word))) ??
    (noun.every((word) => VAGUE.includes(word))
      ? allowed.find(({ forms }) => forms.includes(collection.formId))
      : undefined);
  return found?.topic ?? null;
}

/** The first of `keys` that is a finite number among an item's facts. */
export function numericFact(
  facts: Record<string, string | number> | undefined,
  keys: readonly string[],
): number | undefined {
  if (!facts) return undefined;
  for (const key of keys) {
    const value = facts[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

/** Names facts go by, so badges and the year in review read the same ones. */
export const FACT = {
  minutes: ['minutes', 'runtime', 'runtimeMinutes'],
  year: ['year', 'firstPublished'],
  pages: ['pages'],
  tempC: ['tempC'],
  height: ['heightM', 'elevationM', 'metres'],
} as const;
