import {
  createTracker,
  nextUp,
  statsOf,
  toViews,
  type Collection,
  type FormId,
  type Item,
  type ItemView,
  type ListKind,
  type Stats,
  type Wording,
} from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { catalogue } from '@/forms/catalogue';

/** Everything a miniature or a form needs to show a list. */
export interface ListLook {
  collection: Collection;
  items: ItemView[];
  todo: ItemView[];
  shortlist: ItemView[];
  rest: ItemView[];
  done: ItemView[];
  next: ItemView | null;
  stats: Stats;
  /** True when the items are examples because the list has none of its own. */
  examples: boolean;
}

/** What an object needs. No stats means nothing to boast about yet. */
export type ObjectLook = Pick<ListLook, 'collection' | 'next' | 'done'> & Partial<Pick<ListLook, 'todo'>> & { stats: Stats | null };

function look(collection: Collection, items: ItemView[], examples: boolean): ListLook {
  return {
    collection,
    items,
    todo: items.filter((item) => item.status === 'todo'),
    shortlist: items.filter((item) => item.shortlisted),
    rest: items.filter((item) => item.status === 'todo' && !item.shortlisted),
    done: items.filter((item) => item.status === 'done'),
    next: nextUp(items),
    stats: statsOf(items),
    examples,
  };
}

/**
 * Whether two looks show the same list, whatever style each is in. A look is
 * made anew with every choice, and a page of objects need not be drawn again
 * because one of them was chosen.
 */
export function sameList(a: ListLook, b: ListLook): boolean {
  if (a === b) return true;
  const one = { ...a.collection, formId: null, wording: null, items: null };
  const other = { ...b.collection, formId: null, wording: null, items: null };
  return (
    a.examples === b.examples &&
    alike(one, other) &&
    alike(a.collection.wording, b.collection.wording) &&
    alike(a.collection.items, b.collection.items) &&
    a.items.length === b.items.length &&
    a.items.every((item, at) => alike(item, b.items[at]))
  );
}

/** The same things under the same names, one level down. */
function alike(a: object, b: object): boolean {
  if (a === b) return true;
  const [left, right] = [Object.entries(a), b as Record<string, unknown>];
  return left.length === Object.keys(b).length && left.every(([name, value]) => name in b && Object.is(value, right[name]));
}

/** A list that exists, exactly as it stands. */
export function lookOf(collection: Collection, items: ItemView[]): ListLook {
  return look(collection, items, false);
}

export interface Unmade {
  title: string;
  kind: ListKind;
  ranked: boolean;
  wording: Wording;
  items: readonly Item[];
}

/** A list still being made, with only what has been written on it so far. */
export function lookOfDraft(list: Unmade, formId: FormId): ListLook {
  const collection: Collection = {
    id: 'draft',
    title: list.title || 'Your list',
    kind: list.kind,
    formId,
    ranked: list.ranked,
    wording: list.wording,
    items: [...list.items],
  };
  return look(collection, toViews(collection, createTracker(collection)), false);
}

/**
 * The same list filled with someone else's items, some of them done, so that
 * a style has something to show. Uses the sample list named, or the one the
 * style was designed around.
 */
export function withExamples(collection: Collection, formId: FormId, sampleId?: string): ListLook {
  const sample =
    sampleCollections.find((one) => one.id === sampleId) ??
    sampleCollections.find((one) => one.id === catalogue[formId].drawnFor) ??
    sampleCollections.find((one) => one.formId === formId) ??
    sampleCollections[0];
  const filled: Collection = { ...collection, formId, items: sample.items };
  return look(filled, toViews(filled, createTracker(filled, sampleSeeds[sample.id])), true);
}

/** What to show a style with: the list's own items, or examples if it is empty. */
export function lookIn(own: ListLook, formId: FormId, sampleId?: string): ListLook {
  if (own.items.length === 0) return withExamples(own.collection, formId, sampleId);
  return own.collection.formId === formId ? own : { ...own, collection: { ...own.collection, formId } };
}
