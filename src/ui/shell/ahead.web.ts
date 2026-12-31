/**
 * In a browser every route is a file of its own, fetched when it is first shown.
 * React holds a screen back for 300 ms after showing a gap in its place, so a
 * route that is fetched while its place is already on screen costs far more than
 * the fetch. These have the code in before the screen is asked for.
 */
const root = () => import('@/app/_layout');
const tabs = () => import('@/app/(tabs)/_layout');
const home = () => import('@/app/(tabs)/index');
const listLayout = () => import('@/app/list/[id]/_layout');
const list = () => import('@/app/list/[id]/index');
const rate = () => import('@/app/list/[id]/rate/[itemId]');
const add = () => import('@/app/list/[id]/add');
const item = () => import('@/app/list/[id]/item/[itemId]');

const settle = (loads: (() => Promise<unknown>)[]) =>
  // One that fails is left to the router, which tries again and says so.
  Promise.allSettled(loads.map((load) => load()));

/** What the first page is made of. Never rejects. */
export function fetchFirstScreens(address: string): Promise<unknown> {
  // Without the folder the app is served from, if it is in one.
  const base = process.env.EXPO_BASE_URL ?? '';
  const path = base && address.startsWith(`${base}/`) ? address.slice(base.length) : address;
  if (path === '/') return settle([root, tabs, home]);
  if (/^\/list\/[^/]+\/?$/.test(path)) return settle([root, tabs, listLayout, list]);
  return settle([root]);
}

/**
 * The sheets a list opens over itself: "how was it?" half a second after a tick,
 * an item's own page, and the one for adding. Fetched when asked for, the first tick of a visit
 * waited some 350 ms for the rating sheet beyond the pause that is meant. Call
 * it when a list has come to rest.
 */
export function fetchListSheets(): void {
  void settle([rate, item, add]);
}

/** What is most likely to be opened next. Call it when the first screen is up. */
export function fetchNextScreens(): void {
  void settle([listLayout, list]);
}
