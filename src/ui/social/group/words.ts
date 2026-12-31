/** What a group's screens say that depends on data. Pure, and tested. */
import type { Wording } from '@/core';
import { dayMonth, dayMonthYear } from '@/forms/shared/dates';
import type { Activity } from '@/services/backend/types';

import { daysAgo, firstName, pastTense, sentenceList } from '../words';

/** Somebody, as far as a sentence needs them. Null when they have left, or are blocked. */
export type Named = { id: string; displayName: string } | null;

export const nameOf = (person: Named, myId: string): string =>
  !person ? 'someone' : person.id === myId ? 'you' : firstName(person.displayName);
export const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

/** "today", "yesterday", "28 Dec", and with its year when that is not this one. */
export function onDay(iso: string, now: Date): string {
  const days = daysAgo(iso, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return new Date(iso).getFullYear() === now.getFullYear() ? dayMonth(iso) : dayMonthYear(iso);
}

/** "ticked by Rachel, 28 Dec" */
export const tickedBy = (tick: { by: Named | undefined; at: string }, myId: string, now: Date): string =>
  tick.by === undefined ? `ticked ${onDay(tick.at, now)}` : `ticked by ${nameOf(tick.by, myId)}, ${onDay(tick.at, now)}`;

/** @param people how many have joined, you among them */
export const doneFor = (people: number): string =>
  people < 2 ? 'Done' : people === 2 ? 'Done for both of you' : 'Done for everyone';
export const tickFor = (people: number): string =>
  people < 2 ? 'Tick it off' : people === 2 ? 'Tick it off for both of you' : 'Tick it off for everyone';

/** "Rachel has done this", "You and Rachel have done this": by themselves, and not for the group. */
export function doneThemselves(people: readonly { id: string; displayName: string }[], myId: string): string {
  if (people.length === 0) return '';
  const names = [...people].sort((a, b) => Number(b.id === myId) - Number(a.id === myId)).map((one) => nameOf(one, myId));
  const said = capital(names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} others` : sentenceList(names));
  return `${said} ${names.length > 1 || names[0] === 'you' ? 'have' : 'has'} done this`;
}

/** The heads of the two parts of a list, in its own words: "To try" and "Been". */
export const todoHead = ({ todo }: Pick<Wording, 'todo'>): string => capital(todo.trim() || 'to do');
export function doneHead({ done }: Pick<Wording, 'done'>): string {
  const word = done.trim().toLowerCase();
  return word === 'eaten at' || word === 'visited' || word === 'been to' ? 'Been' : capital(word || 'done');
}

/** Under the few that are shown: "13 more to try". */
export const moreTo = (n: number, { todo }: Pick<Wording, 'todo'>): string => (/^to /i.test(todo) ? `${n} more ${todo.toLowerCase()}` : `${n} more`);

/** In the empty box under a thing: who would read it. */
export function sayTo(others: readonly string[]): string {
  if (others.length === 0) return 'Say something about it';
  return others.length > 2 ? 'Say something to everyone' : `Say something to ${sentenceList(others)}`;
}
export const seenBy = (others: readonly string[], group: string): string =>
  others.length === 0 ? `Anyone who joins ${group} can read these.` : others.length > 2 ? `Everyone in ${group} can read these.` : `${sentenceList(others)} can read these.`;

/** "You and Rachel", "You, Rachel, Tom and 4 others", "Just you so far". */
export function whoIsIn(others: readonly string[]): string {
  if (others.length === 0) return 'Just you so far';
  return others.length > 3 ? `You, ${others.slice(0, 2).join(', ')} and ${others.length - 2} others` : sentenceList(['You', ...others]);
}

/** "Rachel can see it now", once a list has gone in. */
export function canSee(others: readonly string[]): string {
  if (others.length === 0) return 'Whoever joins will see it';
  return others.length > 2 ? 'Everyone can see it now' : `${sentenceList(others)} can see it now`;
}

/** What a personal list says of a thing a group ticked: "Ticked with Rachel and me". */
export const tickedWith = (group: string | null): string => (group ? `Ticked with ${group}` : 'Ticked with a group');

/** The last thing that happened on a list of a group's. */
export type Happened = { kind: 'ticked'; who: string; what: string; at: string } | { kind: 'added'; who: string };

export function lastHappened(
  progress: { list: { items: readonly { id: string; title: string }[] }; ticks: Readonly<Record<string, { by: Named; at: string }>> } | undefined,
  addedBy: Named,
  myId: string,
): Happened {
  let latest: { id: string; by: Named; at: string } | null = null;
  for (const [id, tick] of Object.entries(progress?.ticks ?? {})) {
    if (!latest || Date.parse(tick.at) > Date.parse(latest.at)) latest = { id, ...tick };
  }
  const what = latest && progress?.list.items.find((item) => item.id === latest.id)?.title;
  if (latest && what) return { kind: 'ticked', who: capital(nameOf(latest.by, myId)), what, at: latest.at };
  return { kind: 'added', who: capital(nameOf(addedBy, myId)) };
}

/*
 * What linking a list to a group's shows of it. The privacy notice says the same
 * (`src/ui/settings/legal/privacyPolicy.ts`): change one and change the other.
 */
export const SHARE_ONE = 'Yours stays as it is. The group’s starts with nothing ticked, and what you do together is ticked on yours too.';
export const SHOWN = 'People in the group can see which of these you’ve done yourself, and when. They never see your notes or ratings.';
export const shownBy = (group: string): string =>
  `This is linked to a list in ${group}. People in that group can see which things you’ve ticked here, and when. They never see your notes or ratings.`;
/** A list by its name, without saying "list" twice: "London pubs list", "Shopping list". */
export const asList = (title: string): string => (/\blist$/i.test(title.trim()) ? title.trim() : `${title.trim()} list`);
export const linkedTo = (mine: string): string => `Linked to your own ${asList(mine)}. What’s ticked here is ticked there too.`;
export const NOT_SHOWN = 'Kept apart from your own lists. The group can’t see what you’ve done yourself, and what’s ticked here isn’t ticked on yours.';
export const NO_OWN = 'You have no list of your own like this one. Keep one and what’s ticked here is ticked there too, and the group can see what you’ve done yourself, and when.';
/** Said once it has been stopped, from the person's own list. */
export const stoppedFor = (group: string): string =>
  `${group} can’t see it any more, and what’s ticked there won’t be ticked on yours. Your list stays exactly as it is. You can link the two again in the settings of the group’s list.`;

/** What a new group could be called, from who is asked in: "Rachel and me". Null when it is for them to think of. */
export const suggestedName = (names: readonly string[]): string | null =>
  names.length === 0 || names.length > 2 ? null : names.length === 1 ? `${names[0]} and me` : `${names[0]}, ${names[1]} and me`;

/** Under a friend's name, the last thing they did: "Climbed Wansfell, 27 Dec". Null when there is nothing. */
export function lastDid(did: Activity | undefined, now: Date): string | null {
  if (!did) return null;
  const when = onDay(did.at, now);
  switch (did.kind) {
    case 'ticked': return `${capital(pastTense(did.list.wording.done))} ${did.item.title}, ${when}`;
    case 'completed': return `Finished ${did.list.title}, ${when}`;
    case 'published': return `Shared ${did.list.title}, ${when}`;
    case 'badge': return `Earned a badge, ${when}`;
  }
}

/** Said before joining, since a list like one of theirs is linked by itself: now, and any put in later. */
export const ON_JOINING = 'If you have a list like one of the group’s, the two are linked: they can see which of those things you’ve done yourself, and when. They never see your notes or ratings, and you can stop it in either list’s settings.';

/** While nobody else has joined: "Rachel has been asked, and hasn’t answered yet." */
export const waitingFor = (names: readonly string[]): string =>
  `${sentenceList(names)} ${names.length === 1 ? 'has been asked, and hasn’t' : 'have been asked, and haven’t'} answered yet.`;
