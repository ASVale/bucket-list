/** Lists as objects to show beside the page: the examples, and community lists. */
import { sampleCollections } from '@/data/sample';
import type { Collection, FormId } from '@/core';
import type { CommunityListSummary } from '@/services/backend';

import { withExamples, type ObjectLook } from '../styles/previewData';
import type { DeskThing } from './flow';

/** One of the lists the app ships with, partly done, as an object. */
export function exampleThing(id: string): DeskThing | null {
  const sample = sampleCollections.find((one) => one.id === id);
  return sample ? { id, look: withExamples(sample, sample.formId, sample.id) } : null;
}

/** Objects that write out the last thing done, not just wear its colour. */
const PRINTS_NAMES: FormId[] = ['date-due-slip', 'fridge-pad'];

/** A community list nobody has started. Its items are not loaded for this. */
export function communityLook(list: CommunityListSummary): ObjectLook {
  const { id, title, kind, formId, wording, itemCount } = list;
  const collection: Collection = { id, title, kind, formId, ranked: false, wording, items: [] };
  const stats = { total: itemCount, done: 0, todo: itemCount, percent: 0 };
  const known = sampleCollections.some((one) => one.id === id);
  if (!known && formId === 'plain') return { collection, stats, next: null, done: [] };
  // The colours come from the example; its words only if it is the same list.
  const example = withExamples(collection, formId, known ? id : undefined);
  const colours = PRINTS_NAMES.includes(formId) ? [] : example.done;
  return { collection, stats, next: known ? example.next : null, done: known ? example.done : colours };
}

export const formOf = (thing: DeskThing): FormId => thing.look.collection.formId;
