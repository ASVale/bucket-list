/** Addresses of the friends pages. Ids come from elsewhere, so they are escaped. */
import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { useLayout } from '../layout';

const safe = encodeURIComponent;
export const personPath = (id: string) => `/user/${safe(id)}` as Href;
export const comparePath = (id: string, listId: string) => `/user/${safe(id)}/compare/${safe(listId)}` as Href;
export const groupPath = (id: string) => `/group/${safe(id)}` as Href;
/** A group's year as a story: the newest there is to open, unless a year is given. */
export const groupYearPath = (id: string, year?: number) => `/group/${safe(id)}/wrapped${year === undefined ? '' : `?year=${year}`}` as Href;
export const publishedPath = (id: string) => `/community/${safe(id)}` as Href;

export type Selected = { person: string } | { group: string; /** With "Add a list" up: it was only just started. */ add?: '1' };
const pathOf = (one: Selected) => ('person' in one ? personPath(one.person) : groupPath(one.group)) as string;

/** The link the app was opened with, until it has been followed. */
let followed: string | null = null;
function openedWith(): string | null {
  const url = Platform.OS === 'web'
    ? (performance.getEntriesByType('navigation')[0]?.name ?? null)
    : Linking.getLinkingURL();
  return url === followed ? null : url;
}

/**
 * Show someone, or a group, in the friends tab, where on an iPad the open book
 * sits beside the rail. Puts away whatever is on top of the tabs.
 */
export function useShowInTab(): (one: Selected) => void {
  const router = useRouter();
  return useCallback((one) => router.dismissTo({ pathname: '/friends', params: one } as Href), [router]);
}

/** Go to a group from one of its lists, or just after starting it: beside the rail on an iPad, back to its page on a phone. */
export function useOpenGroup(): (id: string, add?: boolean) => void {
  const router = useRouter();
  const regular = useLayout().size === 'regular';
  const show = useShowInTab();
  return useCallback((id, add) => {
    if (regular) show({ group: id, ...(add && { add: '1' }) });
    else router.dismissTo({ pathname: '/group/[id]', params: { id, ...(add && { add: '1' }) } } as Href);
  }, [regular, router, show]);
}

/**
 * True for a page opened by its address on an iPad, which is then on its way to
 * the friends tab. Pages reached from inside the app stay where they are: they
 * have something to go back to.
 */
export function useBelongsInTab(one: Selected): boolean {
  const regular = useLayout().size === 'regular';
  const show = useShowInTab();
  const [moving] = useState(() => regular && Boolean(openedWith()?.split(/[?#]/)[0].endsWith(pathOf(one))));
  useEffect(() => {
    followed = openedWith() ?? followed;
    if (moving) show(one);
    // Once, on arriving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return moving;
}
