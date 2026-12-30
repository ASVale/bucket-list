import { router } from 'expo-router';

/** The address of a list. Ids can come from elsewhere, so they are escaped. */
export const listPath = (listId: string) => `/list/${encodeURIComponent(listId)}` as const;

/**
 * Open a list, or one thing on it, from anywhere outside that list. The anchor
 * puts the list itself behind the item's card, where two pushes in a row would
 * leave nothing there.
 */
export function openOnList(listId: string, itemId?: string) {
  if (itemId) router.push(`${listPath(listId)}/item/${encodeURIComponent(itemId)}`, { withAnchor: true });
  else router.push(listPath(listId));
}
