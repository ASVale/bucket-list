import type { NativeStackNavigationOptions } from 'expo-router';

export type Presentation = 'page' | 'sheet' | 'modal' | 'full' | 'list';

/** Small jobs done over the top of what you were doing. */
const SHEETS = [
  'friends/add', 'group/new', 'me/edit', 'me/avatar', 'me/titles',
  // Inside list/[id]:
  'item/[itemId]', 'rate/[itemId]', 'recipe/[itemId]/shop',
];
/** Whole jobs with their own iPad layout: they take the screen, and slide up. */
const MODALS = ['new', 'import', 'letterboxd', 'premium'];

/**
 * Opened from a sheet, and too big for one: these cover everything. Never a card
 * that can be pulled down, because a finger here is moving a picture (and in
 * Wrapped the story has its own pull down).
 */
const FULL = ['picture/[itemId]', 'picture/[itemId]/view', 'wrapped', 'group/[id]/wrapped', 'me/sample'];

/** "me/avatar/index" and "me/avatar" are the same place. */
const tidy = (name: string) => name.replace(/\/index$/, '');

export function presentationOf(name: string): Presentation {
  const route = tidy(name);
  if (SHEETS.includes(route)) return 'sheet';
  if (MODALS.includes(route)) return 'modal';
  if (FULL.includes(route)) return 'full';
  return route === 'list/[id]' ? 'list' : 'page';
}

/** How far up a sheet can rest, as fractions of the screen. */
const DETENTS: Record<string, number[]> = {
  'item/[itemId]': [0.62, 0.95],
  'rate/[itemId]': [0.7, 0.95],
  'friends/add': [0.75, 0.95],
};

/**
 * How each route arrives. One function rather than a `<Stack.Screen>` a route,
 * so a route that is added later is treated properly without touching the root
 * layout. On iOS a sheet is the system's form sheet, which is a centred card on
 * iPad. A browser has none, so there it is see-through and `SheetFrame` draws
 * the card.
 */
export function screenOptionsFor(
  name: string,
  { os, regular }: { os: string; regular: boolean },
): NativeStackNavigationOptions {
  switch (presentationOf(name)) {
    case 'sheet':
      return os === 'web'
        ? { presentation: 'transparentModal', animation: 'none' }
        : {
            presentation: 'formSheet',
            sheetAllowedDetents: DETENTS[tidy(name)] ?? [0.95],
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
          };
    case 'modal':
      return { presentation: regular ? 'fullScreenModal' : 'modal', animation: 'slide_from_bottom' };
    case 'full':
      return { presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false };
    case 'list':
      // The object is picked up rather than slid in from the side; the rest of
      // the movement is in ListStage.
      return { animation: 'fade', animationDuration: 200 };
    default:
      return ['(tabs)', '(onboarding)', 'index'].includes(name) ? { animation: 'fade' } : {};
  }
}
