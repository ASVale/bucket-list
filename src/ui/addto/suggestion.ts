import type { ReactElement } from 'react';

import { foldForSearch, type Item, type ItemId, type ItemView } from '@/core';

/** The real thing somebody may mean by what they are typing: a film, a book, a series. */
export interface Suggestion {
  /** Its own, among those given. */
  key: string;
  /** Everything it is put on the list with. */
  item: Pick<Item, 'title' | 'subtitle' | 'group' | 'tags' | 'facts'>;
  /** Beside the name, small: "1999, Anthony Minghella". The item's subtitle if left out. */
  detail?: string;
  /** Its poster or cover, 36 wide and at most 54 high. The place is kept empty without one. */
  picture?: ReactElement;
  /** Where its artwork is. Not kept by this sheet: it is handed back in `onAdded`. */
  artwork?: string;
}

/** What a list of films, series or books gets besides. Without it the sheet is whole. */
export interface Suggesting {
  /** For what is written now, the likeliest first. Empty while looking, offline, or when there are none. */
  suggestions: readonly Suggestion[];
  /** What is written, each time it changes. Never waited for. */
  onText(text: string): void;
  /** One of them has been put on the list, under this id: the moment to keep its artwork. */
  onAdded?(itemId: ItemId, suggestion: Suggestion): void;
  /**
   * What was written has been put on the list as it stands. Resolves to what it
   * surely is, once that has been filled in, or null.
   */
  onTyped?(itemId: ItemId, title: string): Promise<Filled | null>;
}

export interface Filled {
  /** "1999, Anthony Minghella". */
  detail: string;
  /** "Not this one": takes it off again. */
  undo(): void;
}

/** The very thing, if it is on the list: the same name, and not from another year. */
export function onListAs({ item }: Suggestion, items: readonly ItemView[]): ItemView | undefined {
  const key = foldForSearch(item.title).trim();
  const year = item.facts?.year;
  return items.find((one) => {
    const theirs = one.facts?.year;
    return foldForSearch(one.title).trim() === key && (year === undefined || theirs === undefined || String(year) === String(theirs));
  });
}
