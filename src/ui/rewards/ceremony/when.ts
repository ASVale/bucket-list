/** When not to interrupt. */
import { Keyboard, Platform, TextInput } from 'react-native';

/**
 * Whole jobs, cards being filled in, signing up, the year's own story, and
 * everywhere something can be deleted, left or blocked: a ceremony must never
 * arrive under a finger on its way to one of those buttons. It waits until
 * they have moved on. Written as in the file names, and each covers what is
 * below it. A new page that asks before losing something belongs here.
 */
const BUSY = [
  '(onboarding)', 'new', 'import', 'letterboxd', 'premium', 'settings',
  'me/edit', 'me/avatar', 'me/titles', 'me/year', 'me/book', 'wrapped',
  'friends', 'group', 'user', 'community',
  'list/[id]/item', 'list/[id]/rate', 'list/[id]/picture', 'list/[id]/edit', 'list/[id]/settings', 'list/[id]/timeline', 'list/[id]/together',
];

/** `path` is the route's segments joined with a slash. */
export function isBusy(path: string): boolean {
  return BUSY.some((place) => path === place || path.startsWith(`${place}/`));
}

/** Is someone in the middle of writing something? */
export function isTyping(): boolean {
  if (Platform.OS === 'web') {
    const on = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
    return !!on && (on.isContentEditable || on.matches('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button])'));
  }
  // Android leaves the field focused after its keyboard has been put away.
  if (Platform.OS === 'android') return Keyboard.isVisible();
  // An iPad with a keyboard attached shows none on screen.
  return Keyboard.isVisible() || TextInput.State.currentlyFocusedInput() != null;
}
