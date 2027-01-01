/**
 * Where community list content comes from.
 *
 * Official lists are read from an index of light entries whose items load only
 * when a list is opened: the ones generated from open data, then the starters.
 */
import type { Collection, CollectionId, FormId, ListKind, Wording } from '@/core';
import { communityLists } from '@/data/community';
import { sampleCollections } from '@/data/sample';

import type { DataSource } from '../types';
import { demoLists } from './demoLists';

export interface CommunityIndexEntry {
  id: string;
  title: string;
  description: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  itemCount: number;
  /** Ids from `INTERESTS`. */
  interests: string[];
  source?: DataSource;
  /** The items, loaded on demand. */
  load: () => Promise<Collection>;
  /** Only for lists published by a person. */
  authorId?: string;
}

/**
 * How the starter lists read when nobody's name is on them. Starter lists not
 * here (the weekly shop, gift ideas) are personal and are not published.
 */
const starterDetails: Record<CollectionId, { title: string; description: string; interests: string[] }> = {
  films: {
    title: 'Thirty films to see with someone',
    description: 'A mixed bag for two on a sofa: old favourites, quiet ones and a bear in a duffel coat.',
    interests: ['films'],
  },
  recipes: {
    title: 'Twenty things to cook at home',
    description: 'Weeknight quick, weekend slow, and pudding.',
    interests: ['cooking'],
  },
  countries: {
    title: 'Every country',
    description: 'All of them. No rush.',
    interests: ['travel'],
  },
  grounds: {
    title: 'Football teams',
    description: 'A match at every ground in the top four divisions in England and Wales.',
    interests: ['football', 'sport'],
  },
  pubs: {
    title: 'Forty London pubs',
    description: 'Old, small, riverside or odd. Good for a walk between them.',
    interests: ['pubs', 'cities'],
  },
  books: {
    title: 'Books worth the shelf space',
    description: 'Novels mostly. Some short, some very much not.',
    interests: ['books'],
  },
  tv: {
    title: 'Series to get lost in',
    description: 'For the long evenings, one episode at a time or otherwise.',
    interests: ['tv'],
  },
  parks: {
    title: 'UK National Parks',
    description: 'Every one of them. Boots optional, waterproofs not.',
    interests: ['walking', 'nature', 'travel'],
  },
  fells: {
    title: 'Lake District peaks',
    description: 'All 214 Wainwrights, from the one you can do before lunch to the one with the ridge.',
    interests: ['walking', 'nature'],
  },
  swims: {
    title: 'Swimming spots',
    description: 'Lakes, lidos, rivers and sea. Check locally that it is safe and allowed before you get in.',
    interests: ['swimming', 'nature'],
  },
};

/** The starter lists as community lists, so that there is always something. */
const starterIndex: CommunityIndexEntry[] = sampleCollections.flatMap((collection) => {
  const details = starterDetails[collection.id];
  if (!details) return [];
  const { sharedWith: _private, ...shared } = collection;
  return [{
    ...details,
    id: collection.id,
    kind: collection.kind,
    formId: collection.formId,
    wording: collection.wording,
    itemCount: collection.items.length,
    load: async () => ({ ...shared, title: details.title }),
  }];
});

export const officialIndex: readonly CommunityIndexEntry[] = [...communityLists, ...starterIndex];

/** Where two lists have the same id, the first wins. */
export const communityIndex: readonly CommunityIndexEntry[] = [
  ...new Map([...officialIndex, ...demoLists].reverse().map((entry) => [entry.id, entry])).values(),
].reverse();
