import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Says something to whoever is using a screen reader, once. For what has just
 * happened and is not otherwise read out: a tick, an undo, what the matches chose.
 *
 * An iPhone is asked to wait its turn (`queue`), so that two things said together
 * are both heard. The browser's own is in `announce.web.ts`.
 *
 * For words that are on the page and change there, use `Live` instead.
 */
export function announce(words: string): void {
  const text = words.trim();
  if (!text) return;
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  else AccessibilityInfo.announceForAccessibility(text);
}
