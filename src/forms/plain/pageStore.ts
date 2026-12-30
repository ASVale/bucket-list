import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type { CalendarDate, ItemId, ItemView, Wording } from '@/core';

import type { PageMetrics } from './metrics';

/**
 * What is happening on the page right now, kept out of React state so that
 * scrolling or picking one row re-renders that row and not the other 199.
 */
export interface PageState {
  /** The stretch of the page worth drawing, in points below the toolbar. */
  from: number;
  to: number;
  /** True once the big title has scrolled under the top bar. */
  titleGone: boolean;
  /** The row whose actions are on the slip at the bottom. */
  selected: ItemId | null;
  /** The row the randomiser has circled in pencil. */
  circled: ItemId | null;
  /** The done row whose tick will be rubbed out by a second tap. */
  armed: ItemId | null;
  dragging: ItemId | null;
}

export type PageStore = StoreApi<PageState>;

export const createPageStore = (): PageStore =>
  createStore<PageState>(() => ({
    from: 0,
    to: 1200,
    titleGone: false,
    selected: null,
    circled: null,
    armed: null,
    dragging: null,
  }));

export interface PageContextValue {
  store: PageStore;
  metrics: PageMetrics;
  wording: Wording;
  ranked: boolean;
  /** Judges how late something is. */
  today: CalendarDate;
  /** Checklists: a tick comes off with one tap, because it is so easily made. */
  instant: boolean;
  /** Ready-made sets: each thing still to do can be put on the shortlist or taken off. */
  shortlist: boolean;
  /** Put it on, or take it off. */
  choose(item: ItemView): void;
  open(id: ItemId): void;
  tick(id: ItemId): void;
  /** Rub out a tick: the first call arms it, the second does it. */
  arm(id: ItemId | null): void;
  untick(id: ItemId): void;
  select(id: ItemId): void;
}

export const PageContext = createContext<PageContextValue | null>(null);

export function usePage(): PageContextValue {
  const page = useContext(PageContext);
  if (!page) throw new Error('usePage must be used inside the plain list');
  return page;
}

export function usePageState<T>(selector: (state: PageState) => T): T {
  return useStore(usePage().store, selector);
}
