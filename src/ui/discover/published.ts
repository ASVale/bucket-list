import type { Href } from 'expo-router';

import { useCommunity } from '@/state/social';

export const publishHref = (listId: string) => `/community/publish/${encodeURIComponent(listId)}` as Href;
export const listHref = (id: string) => `/community/${encodeURIComponent(id)}` as Href;
export const sectionHref = (key: string) => `/community/shelf/${key}` as Href;

/** The published version of one of your lists, if there is one. */
export function usePublished(listId: string) {
  const mine = useCommunity({ authorId: 'me', sort: 'new' });
  return {
    ready: mine.status === 'ready' || mine.status === 'empty',
    error: mine.status === 'error' ? mine.error : null,
    refresh: mine.refresh,
    published: mine.items.find((list) => list.listId === listId) ?? null,
  };
}
