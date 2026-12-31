/** "Export my data": what is in the file, by category. */
import type { DataExport } from '@/services/backend/types';

export interface Category {
  label: string;
  count: number;
  /** What is held about each, in a few words. */
  detail: string;
}

/** What is in a copy, by category. What is not in it is `data.omitted`. */
export function categoriesOf(data: DataExport): Category[] {
  const items = data.lists.flatMap((list) => list.items);
  const visits = items.flatMap((item) => item.visits ?? []);
  const uses = data.limitedActions.reduce((sum, { at }) => sum + at.length, 0);
  return [
    { label: 'Lists', count: data.lists.length, detail: 'names, and who can see each' },
    { label: 'Things on them', count: items.length, detail: 'every line, done or not' },
    { label: 'Ticked off', count: items.filter((item) => item.status === 'done').length, detail: 'with the date' },
    { label: 'Ratings', count: items.filter((item) => item.howWasIt).length, detail: 'your “how was it?”' },
    { label: 'Notes', count: items.filter((item) => item.note).length, detail: 'in full' },
    { label: 'Times you went back', count: visits.length, detail: 'the day, and what you wrote' },
    { label: 'Pictures', count: [...items, ...visits].filter((item) => item.picture).length, detail: 'your own, as files beside the data' },
    { label: 'Recipes', count: items.filter((item) => item.recipe).length, detail: 'what goes in, what to do and where it’s from' },
    { label: 'Friends', count: data.friends.length, detail: 'usernames, names and since when' },
    { label: 'Friend requests', count: data.friendRequests.length, detail: 'sent and received' },
    { label: 'Requests turned down', count: data.friendRequestsTurnedDown.length, detail: 'by you, in the last 30 days' },
    { label: 'Requests taken back', count: data.friendRequestsTakenBack.length, detail: 'by you, in the last 7 days' },
    { label: 'People blocked', count: data.blocked.length, detail: 'usernames and dates' },
    { label: 'Groups', count: data.groups.length, detail: 'members, invitations, lists and who ticked what' },
    { label: 'Comments', count: data.comments.length, detail: 'the ones you wrote' },
    { label: 'Reports', count: data.reports.length, detail: 'what about, the reason and what you said' },
    { label: 'Hidden from you', count: data.hiddenFromYou.length, detail: 'because you reported it' },
    { label: 'Lists saved', count: data.savedCommunityLists.length, detail: 'from the community, and when' },
    { label: 'Lists published', count: data.publishedLists.length, detail: 'everything on them, as published' },
    { label: 'Badges', count: data.rewards.badges.length, detail: 'when you earned them, and your level' },
    { label: 'Times noted', count: uses, detail: 'of things that may only be done so often' },
    {
      label: 'Settings and the rest',
      count: Object.keys(data.otherStoredData).length,
      detail: 'reminders, rewards, how your lists are arranged, names typed for “Choose together”, as stored',
    },
  ];
}

export const fileName = (data: DataExport, ending: 'json' | 'zip' = 'json') => `bucket-list-${data.exportedAt.slice(0, 10)}.${ending}`;

/** What came of handing it over. A phone does not say whether anything was chosen. */
export type Handed = 'downloaded' | 'shared' | 'failed';

export function sizeOf(characters: number): string {
  if (characters < 1000) return `${characters} B`;
  if (characters < 1_000_000) return `${Math.round(characters / 1000)} kB`;
  return `${(characters / 1_000_000).toFixed(1)} MB`;
}
