import type { Collection, SortKey, Status, Wording } from '@/core';

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Sort names in the list's own words ("Recently watched"). */
export function sortLabels(wording: Wording): Record<SortKey, string> {
  return {
    rank: 'My order',
    az: 'A–Z',
    recent: `Last ${wording.done}`,
    score: 'Best score',
    due: 'Soonest due',
  };
}

/** What moving an item to the top is called on this list. */
export const makeNextLabel = (ranked: boolean) => (ranked ? 'Do next' : 'Move to top');

/** What a list still calls doing one: "to visit". A few have another turn of phrase for it: a football ground is "need". */
const stillTo = ({ todo }: Wording) => (todo.startsWith('to ') ? todo : 'to do');

/** The two headings over what is still to do on a ready-made set. */
export const shortlistHeadings = ({ wording, sharedWith }: Pick<Collection, 'wording' | 'sharedWith'>) => ({
  chosen: sharedWith ? 'Our shortlist' : 'My shortlist',
  rest: `Everything else still ${stillTo(wording)}`,
});

/** What the page has been narrowed to. */
export interface Looking {
  status: Status | 'all';
  group?: string;
  tag?: string;
  due?: 'soon' | 'overdue';
  query: string;
}

/**
 * What a page with nothing on it says. Under a search or a filter it is only
 * ever about that: "Nothing tagged “horror” is watched". "Nothing watched yet"
 * is said of a whole list and nothing less.
 */
export function nothingHere({ status, group, tag, due, query }: Looking, wording: Wording): string {
  const said = query.trim();
  const todo = stillTo(wording);
  const state = status === 'done' ? wording.done : status === 'todo' ? `still ${todo}` : null;
  const kinds = [
    tag ? `tagged “${tag}”` : null,
    group ? `under “${group}”` : null,
    due === 'overdue' ? 'overdue' : due === 'soon' ? 'due soon' : null,
  ].filter((kind) => kind !== null);
  if (said) {
    const which = [...kinds, state].filter(Boolean).join(' and ');
    return which ? `Nothing ${which} says “${said}”` : `No line says “${said}”`;
  }
  if (kinds.length > 0) {
    return state ? `Nothing ${kinds.join(' and ')} is ${state}` : `Nothing is ${kinds.join(' and ')}`;
  }
  return status === 'done' ? `Nothing ${wording.done} yet` : `Nothing left ${todo}`;
}

/** Rounds that have a name of their own, looked for in the list's title. */
const ROUND_NAMES: [RegExp, string][] = [
  [/\b(shop|shopping|groceries|grocery)\b/i, 'shop'],
  [/\b(pack|packing|holiday|trip)\b/i, 'trip'],
  [/\b(clean|cleaning|chores)\b/i, 'clean'],
];

/** What one time through a checklist is called: "shop" for the weekly shop. */
export const roundNoun = (title: string) =>
  ROUND_NAMES.find(([pattern]) => pattern.test(title))?.[1] ?? 'round';

/** "oat milk, bin bags and 3 more" */
export function shortRoll(titles: readonly string[], most = 5): string {
  // One left over is named: "and 1 more" is no shorter than its name.
  const shown = titles.length <= most + 1 ? titles : titles.slice(0, most);
  const rest = titles.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ` and ${rest} more` : '');
}
