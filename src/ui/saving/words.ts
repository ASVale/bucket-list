/** What to tell somebody about their lists not being saved, or not coming back. */
import { countOf, type CollectionId } from '@/core';
import type { Damage } from '@/state/saving';

export type Trouble =
  | { kind: 'refused'; what: string }
  | { kind: 'unsaved'; ids: CollectionId[]; full: boolean }
  | { kind: 'unread' }
  | { kind: 'damaged'; damage: Damage }
  | { kind: 'low' };

const named = (titles: readonly string[]) =>
  titles.length === 0 ? 'your lists'
  : titles.length > 2 ? countOf(titles.length, 'list')
  : titles.map((title) => `“${title}”`).join(' and ');

/** `titleOf` finds the name of a list, or nothing if it has gone. */
export function troubleWords(trouble: Trouble, titleOf: (id: CollectionId) => string | undefined): { title: string; text: string } {
  switch (trouble.kind) {
    case 'refused':
      return {
        title: 'There is no room for that',
        text: `${trouble.what} was not added, because this device is full. Everything you had is safe, and you can still tick things off. Take away a few pictures or a list you have finished with, and add it again.`,
      };
    case 'unsaved': {
      const what = named(trouble.ids.flatMap((id) => titleOf(id) ?? []));
      return trouble.full
        ? {
            title: 'This device is full',
            text: `Your last changes to ${what} are not saved. They are here for as long as the app is open, and what was saved before is safe. Make some room, then try again. Or keep a copy somewhere else first.`,
          }
        : {
            title: 'That would not save',
            text: `Your last changes to ${what} are here for as long as the app is open, but this device would not keep them. What was saved before is safe.`,
          };
    }
    case 'unread':
      return {
        title: 'Your lists would not open',
        text: 'They are still on this device, and nothing has been changed. What you see now is only the examples, and nothing you do to them is kept until your own lists are back.',
      };
    case 'damaged': {
      const { id, title, got, had } = trouble.damage;
      if (id === null) {
        return {
          title: 'Some old lists would not open',
          text: 'What an earlier version of the app saved is damaged. It has been put to one side, not thrown away. Going on without it lets it go for good.',
        };
      }
      const found =
        got === 0 ? 'None of what was saved for it could be read.'
        : had !== null && had > got ? `${got} of the ${had} things saved for it could be read, and ${got === 1 ? 'that is' : 'they are'} on it now.`
        : `${got === 1 ? '1 thing' : `${got} things`} could be read, and ${got === 1 ? 'it is' : 'they are'} on it now. A date or a note may be missing.`;
      return {
        title: `Part of “${title}” is damaged`,
        text: `${found} Your other lists are fine. The damaged copy has been kept, and is let go once you carry on with what is here.`,
      };
    }
    case 'low':
      return {
        title: 'Nearly out of room',
        text: 'Everything is saved so far, but this device has little room left for more. Pictures take the most. Now is a good time to take a few away, or to keep a copy of your lists somewhere else.',
      };
  }
}
