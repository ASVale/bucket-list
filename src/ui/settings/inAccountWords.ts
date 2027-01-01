/** What to say about the lists and the account they are in. */
import { allItems, CAPS, type Collection, type CollectionId, type Tracker } from '@/core';
import type { SyncStatus, Trouble } from '@/services/sync';

const TROUBLE: Record<Trouble, { title: string; text: string; canTry: boolean }> = {
  'signed-out': {
    title: 'You need to sign in again',
    text: 'Your lists are safe on this device, but nothing new reaches your account until you sign out and in again with the same Google account.',
    canTry: false,
  },
  'others-lists': {
    title: 'These are somebody else’s lists',
    text: 'The lists on this device are in another account, so they are not being put in yours. Sign out, and choose to remove them from this device. They stay in the other account.',
    canTry: false,
  },
  'no-copy': {
    title: 'No room on this device',
    text: 'Before your lists go to your account a copy of them is made here, and there was no room for it. Nothing has been sent or changed. Take away a few pictures, then try again.',
    canTry: true,
  },
  server: {
    title: 'Not saved to your account yet',
    text: 'Something is wrong at our end. Your changes are safe on this device, and it goes on trying by itself.',
    canTry: true,
  },
  refused: {
    title: 'Some things are too big to save',
    text: 'They are safe on this device, but your other devices will not have them. Everything else is saved to your account.',
    canTry: true,
  },
};

export function howItStands({ state, trouble }: Pick<SyncStatus, 'state' | 'trouble'>): { title: string; text: string; canTry: boolean } {
  if (state === 'problem' && trouble) return TROUBLE[trouble];
  if (state === 'offline') {
    return { title: 'Waiting for a connection', text: 'What you change is safe on this device, and goes to your account when there is one.', canTry: true };
  }
  if (state === 'saving') return { title: 'Saving to your account', text: 'Your last changes are on their way.', canTry: false };
  return { title: 'Saved to your account', text: 'Your lists are the same on every device you sign in on. Pictures stay on the device you added them on.', canTry: false };
}

/** The words the database has for it (supabase/migrations). */
function reason(why: string): string {
  switch (why) {
    case 'too_many_items':
      return `A list can have ${CAPS.items_on_a_list.toLocaleString('en-GB')} things in your account. Take some off, or put them on another list.`;
    case 'list_too_big':
      return 'There is too much written on this list. Shorten a few notes or recipes.';
    case 'too_many_lists':
      return `You can have ${CAPS.lists_each} lists in your account. Delete one you have finished with.`;
    case 'unsafe_text':
      return 'There are hidden characters in what is written. Type it again by hand.';
    case 'too_many_visits':
      return 'It has been gone back to more times than can be saved.';
    case 'too_many_removed':
      return 'So many things have been added and taken off again that no more can be saved. Delete a list you have finished with, or make a new one.';
    case 'too_much_kept':
      return 'Your account can’t keep any more about where your pictures and notes belong.';
    default:
      return 'This could not be saved as it is. Shorten what is written, or take out anything unusual.';
  }
}

/** Each list and thing that something could not be saved of, and why. At most a handful. */
export function whatWasLeft(refused: SyncStatus['refused'], lists: Record<CollectionId, Collection>, trackers: Record<CollectionId, Tracker>, most = 6) {
  const rows = refused.flatMap(({ listId, itemId, why }) => {
    const [list, tracker] = [lists[listId], trackers[listId]];
    if (!list || !tracker) return [];
    const item = itemId === null ? undefined : allItems(list, tracker).find(({ id }) => id === itemId);
    // Many things over the most a list can have are one thing to be told.
    const isList = !item || why === 'too_many_items' || why === 'too_many_removed';
    return [{ key: `${listId} ${isList ? why : itemId}`, what: isList ? `“${list.title}”` : `“${item.title}” on “${list.title}”`, why: reason(why) }];
  });
  return rows.filter(({ key }, at) => rows.findIndex((one) => one.key === key) === at).slice(0, most);
}
