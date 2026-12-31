import { topicOf } from '@/core/rewards/topics';
import type { Topic } from '@/core/rewards/types';
import type { Collection, CollectionId } from '@/core';

import type { HomeTab } from './homeStore';

/** The broad headings bucket lists stand under, in the order they come. */
export type HeadingId = 'watch' | 'food' | 'travel' | 'sport' | 'else';
const ORDER: readonly HeadingId[] = ['watch', 'food', 'travel', 'sport', 'else'];

/** Which heading each topic the app knows belongs under. Jobs and presents to look back on are rare enough to have none. */
const UNDER: Record<Topic, HeadingId> = {
  film: 'watch',
  series: 'watch',
  book: 'watch',
  album: 'watch',
  recipe: 'food',
  restaurant: 'food',
  pub: 'food',
  country: 'travel',
  ground: 'sport',
  swim: 'sport',
  walk: 'sport',
  diy: 'else',
  gift: 'else',
};

/** For a list about none of those topics: words that still say plainly where somebody would look for it. */
const WORDS: readonly [HeadingId, readonly string[]][] = [
  ['watch', ['play', 'plays', 'theatre', 'theatres', 'musical', 'musicals', 'opera', 'operas', 'gig', 'gigs', 'concert', 'concerts', 'music', 'podcast', 'podcasts', 'comic', 'comics', 'documentary', 'documentaries', 'poem', 'poems']],
  ['food', ['food', 'foods', 'eat', 'wine', 'wines', 'beer', 'beers', 'whisky', 'whiskies', 'cocktail', 'cocktails', 'cheese', 'cheeses', 'coffee', 'bakery', 'bakeries', 'brunch', 'curry', 'curries', 'pizza', 'pizzas']],
  ['travel', ['capital', 'capitals', 'city', 'cities', 'state', 'states', 'county', 'counties', 'island', 'islands', 'heritage', 'wonder', 'wonders', 'cathedral', 'cathedrals', 'castle', 'castles', 'museum', 'museums', 'gallery', 'galleries', 'station', 'stations', 'airport', 'airports', 'lighthouse', 'lighthouses', 'beach', 'beaches', 'travel', 'travels', 'trip', 'trips', 'holiday', 'holidays', 'borough', 'boroughs', 'town', 'towns', 'landmark', 'landmarks', 'continent', 'continents']],
  ['sport', ['sport', 'sports', 'marathon', 'marathons', 'parkrun', 'parkruns', 'race', 'races', 'run', 'runs', 'running', 'circuit', 'circuits', 'summit', 'summits', 'climb', 'climbs', 'cycle', 'cycling', 'ride', 'rides', 'golf', 'ski', 'skiing', 'surf', 'surfing', 'camping', 'campsite', 'campsites', 'kayak', 'bird', 'birds', 'garden', 'gardens', 'outdoors']],
];

const wordsOf = (text: string) => text.toLowerCase().split(/[^a-z0-9\u00df-\u024f]+/);

export function headingOf(collection: Pick<Collection, 'title' | 'wording' | 'formId'>): HeadingId {
  const topic = topicOf(collection);
  if (topic) return UNDER[topic];
  for (const said of [wordsOf(collection.wording.noun), wordsOf(collection.title)]) {
    const found = WORDS.find(([, words]) => said.some((word) => words.includes(word)));
    if (found) return found[0];
  }
  return 'else';
}

function titleOf(heading: HeadingId, lists: readonly Collection[], alone: boolean): string {
  switch (heading) {
    case 'watch':
      return lists.some((list) => topicOf(list) === 'album') ? 'Films, books and music' : 'Films, telly and books';
    case 'food':
      return 'Food and drink';
    case 'travel':
      return 'Travel';
    case 'sport':
      return 'Sport and outdoors';
    case 'else':
      return alone ? 'Your lists' : 'Everything else';
  }
}

export interface Section {
  id: HeadingId | 'pinned' | 'all';
  /** Null for a few lists of different kinds, which need no headings to be found. */
  title: string | null;
  lists: Collection[];
}

/** Under this many lists, a heading for nearly every one is more to read than the lists are. */
const WORTH_HEADINGS = 8;

/**
 * Bucket lists under their headings. The headings come in one order for good, and the
 * lists under each in their owner's, so nothing moves unless it is moved.
 * Pinned ones come first, under a heading of their own.
 */
export function bucketSections(lists: readonly Collection[], pinned: readonly CollectionId[]): Section[] {
  const first = lists.filter(({ id }) => pinned.includes(id));
  const rest = lists.filter(({ id }) => !pinned.includes(id));
  const under = new Map<HeadingId, Collection[]>();
  for (const list of rest) {
    const heading = headingOf(list);
    under.set(heading, [...(under.get(heading) ?? []), list]);
  }
  const top: Section[] = first.length > 0 ? [{ id: 'pinned', title: 'Pinned', lists: first }] : [];
  if (rest.length === 0) return top;
  if (rest.length < WORTH_HEADINGS && under.size * 2 > rest.length) {
    return [...top, { id: 'all', title: first.length > 0 ? 'The rest' : null, lists: rest }];
  }
  return [
    ...top,
    ...ORDER.flatMap((id): Section[] => {
      const within = under.get(id);
      return within ? [{ id, title: titleOf(id, within, under.size === 1 && first.length === 0), lists: within }] : [];
    }),
  ];
}

/** Errands have no headings: the pinned ones come first, and all in their owner's order. */
export function errandOrder(lists: readonly Collection[], pinned: readonly CollectionId[]): Collection[] {
  const isPinned = ({ id }: Collection) => pinned.includes(id);
  return [...lists.filter(isPinned), ...lists.filter((list) => !isPinned(list))];
}

/** The same ids with one moved a place along, or null at either end. */
export function moved(ids: readonly string[], id: string, by: -1 | 1): string[] | null {
  const from = ids.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export interface Group {
  id: string;
  title: string | null;
  lists: Collection[];
}

/** The lists of one tab, cut up as they are on it: a list is moved among those it stands with. */
export function groupsOf(tab: HomeTab, lists: readonly Collection[], pinned: readonly CollectionId[]): Group[] {
  if (tab === 'lookBack') return bucketSections(lists, pinned);
  const ordered = errandOrder(lists, pinned);
  const first = ordered.filter(({ id }) => pinned.includes(id));
  if (first.length === 0) return [{ id: 'errands', title: null, lists: ordered }];
  const rest = ordered.slice(first.length);
  return [{ id: 'pinned', title: 'Pinned', lists: first }, ...(rest.length > 0 ? [{ id: 'errands', title: 'The rest', lists: rest }] : [])];
}

/** The order after moving a list a place up or down among those it stands with, or null where it is at the end already. */
export function placeAlong(
  tab: HomeTab,
  lists: readonly Collection[],
  pinned: readonly CollectionId[],
  id: CollectionId,
  by: -1 | 1,
): string[] | null {
  const group = groupsOf(tab, lists, pinned).find((one) => one.lists.some((list) => list.id === id));
  return group ? moved(group.lists.map((list) => list.id), id, by) : null;
}

/** Cut into rows of so many. */
export function inRows<T>(all: readonly T[], across: number): T[][] {
  return Array.from({ length: Math.ceil(all.length / across) }, (_, row) => all.slice(row * across, (row + 1) * across));
}
