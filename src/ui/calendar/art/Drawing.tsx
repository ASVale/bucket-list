import { memo } from 'react';

import type { Collection, Item } from '@/core';

import { Markup } from './Markup';
import { thingOf } from './thing';
import { drawn } from './things';

const BOX = [100, 100] as const;
/** From this size a thing has its own words on it. */
const READABLE = 70;

/** The same thing is on its square, on the sill and in its day's leaf, and on every page that is turned back to. */
const kept = new WeakMap<Item, { collection: Collection; small?: string; big?: string }>();

function insideOf(collection: Collection, item: Item, big: boolean): string {
  let mine = kept.get(item);
  // Renaming the list, or what it is about, changes what its things are drawn as.
  if (mine?.collection !== collection) kept.set(item, (mine = { collection }));
  return (mine[big ? 'big' : 'small'] ??= drawn(thingOf(collection, item), big));
}

/** One thing drawn as itself. A picture: whatever holds it says its name. */
export const Drawing = memo(function Drawing({ collection, item, size, big = size >= READABLE }: {
  collection: Collection;
  item: Item;
  size: number;
  /** With its own words on it. */
  big?: boolean;
}) {
  return <Markup inside={insideOf(collection, item, big)} width={size} height={size} box={BOX} />;
});
