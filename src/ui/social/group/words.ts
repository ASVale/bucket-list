/** What a group's screens say that depends on data. Pure, and tested. */
import type { Crossing, ItemView, Telling, Visibility, whoIsTold, Wording } from '@/core';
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
export const SHOWN = 'People in the group can see which of these you’ve done yourself, and when, with your ratings and notes. They don’t see your pictures.';
/** Instead of the above, when the person's own list is Private. */
export const OWN_PRIVATE = 'Your own list is private, so people in the group see nothing on it. They see what you write and rate on the group’s.';
/** On a person's own list, under the groups that have it too. */
export const shownThere = (isPrivate: boolean): string => (isPrivate
  ? 'What’s ticked there is ticked here too. Nobody there sees anything on yours.'
  : 'What’s ticked there is ticked here too. People there see what you’ve done on yours, and when, with your ratings and notes. They don’t see your pictures.');
/** A list by its name, without saying "list" twice: "London pubs list", "Shopping list". */
export const asList = (title: string): string => (/\blist$/i.test(title.trim()) ? title.trim() : `${title.trim()} list`);
export const linkedTo = (mine: string): string => `Linked to your own ${asList(mine)}. What’s ticked here is ticked there too.`;
export const NOT_SHOWN = 'Kept apart from your own lists. The group can’t see what you’ve done yourself, and what’s ticked here isn’t ticked on yours.';
export const NO_OWN = 'You have no list of your own like this one. Keep one and what’s ticked here is ticked there too. The group sees what you’ve done yourself, and when, with your ratings and notes, unless you make yours private.';
/** Said once a list has been made Private: what the groups with one like it no longer see. */
export const takenBack = (groups: readonly string[]): string =>
  `Private now. What you did, rated and wrote on this list is no longer shown in ${sentenceList(groups.map((one) => `“${one}”`))}. Anything you wrote on the group’s own list is still there.`;

/**
 * Asked before things are taken off a group's list. What becomes of other people's words is said of anybody: whether
 * somebody has a list of their own linked to this one is theirs to tell, and the same is said whoever is in the group.
 * @param alone nobody else has joined
 * @param kept whether what the person wrote will be on their own list. Null when they have none linked to this one
 */
export function goingFromGroup(
  things: readonly Pick<ItemView, 'id' | 'status' | 'score' | 'note' | 'picture' | 'visits' | 'dueOn' | 'details'>[],
  { alone, kept }: { alone: boolean; kept: ((itemId: string, field: Crossing) => boolean) | null },
): string {
  const many = things.length > 1;
  const s = many ? 's' : '';
  const some = (has: (thing: (typeof things)[number]) => unknown, name: string) => (things.some(has) ? [name + s] : []);
  const goes = [
    ...some(({ status }) => status === 'done', 'tick'), ...some(({ dueOn }) => dueOn, 'due date'),
    ...some(({ details }) => details?.kind === 'recipe', 'recipe'), 'comments',
  ];
  const mine = ([
    ['note', `note${s}`, ({ note }) => note],
    ['sentiment', `rating${s}`, ({ score }) => score !== undefined],
    ['pictures', `picture${s}`, ({ picture }) => picture],
    ['visits', things.some(({ visits }) => many || (visits?.length ?? 0) > 1) ? 'later visits' : 'later visit', ({ visits }) => visits?.length],
  ] as [Crossing, string, (thing: (typeof things)[number]) => unknown][]).flatMap(([field, name, has]) => {
    const on = things.filter(has);
    return on.length === 0 ? [] : [{ name, stays: on.every(({ id }) => kept?.(id, field)) }];
  });
  const said = (stays: boolean) => mine.filter((one) => one.stays === stays).map(({ name }) => name);
  const one = (names: string[]) => names.length === 1 && !many && names[0] !== 'later visits';
  const [staying, going] = [said(true), said(false)];
  return [
    `${many ? 'They go' : 'It goes'} from the group’s list, with ${many ? 'their' : 'its'} ${sentenceList(goes)}.`,
    !alone && 'Notes and ratings are kept on people’s own lists. Anyone with no list linked to this one loses theirs.',
    staying.length > 0 && `Your ${sentenceList(staying)} ${one(staying) ? 'stays' : 'stay'} on your own list.`,
    going.length > 0 && (kept === null
      ? `You have no list linked to this one, so your ${sentenceList(going)} ${one(going) ? 'goes' : 'go'} too.`
      : many ? `Not all of your ${sentenceList(going)} can be kept on your own list.` : `Your ${sentenceList(going)} ${one(going) ? 'goes' : 'go'} with it.`),
    alone && mine.length === 0 && kept !== null && 'Your own list stays as it is.',
    'It cannot be undone.',
  ].filter(Boolean).join(' ');
}

// --- What each of them thought ----------------------------------------------------------

const those = (names: readonly string[]): string =>
  names.length === 0 ? 'People in the group' : names.length > 3 ? `${names.length} people in your groups` : sentenceList(names);

/** When the thing is done, and the others have neither rated it nor written about it. */
export const nothingFrom = (others: readonly string[]): string =>
  others.length > 3 ? 'Nothing from anybody else yet.' : `Nothing from ${sentenceList(others).replace(' and ', ' or ')} yet.`;

type Heard = ReturnType<typeof whoIsTold>;
export interface Reading {
  /** The others who could read it, by first name. */
  names: readonly string[];
  /** Who can see the list it is written on. */
  visibility: Visibility;
  /** Whether a group has a list linked to this one, and whether the person is in any group at all. */
  linked: boolean;
  inGroup: boolean;
  /** Who is told of the note that is there, and of the rating: `whoIsTold`. */
  note: Heard;
  rating: Heard;
  /** It is being rated at this moment. */
  toRate?: boolean;
}

export const ONLY_YOU_PRIVATE = 'Only you can read this. This list is private.';
export const ONLY_YOU_YET = 'Only you can read this, until a group of yours has the same list.';
export const NOBODY_YET = 'Nobody else is in the group yet. Whoever joins can read this.';

/** Under the field for a note: who can read it, and what they may be told of after all. Null where there is nobody it could be. */
export function whoReads({ names, visibility, linked, inGroup, note, rating, toRate = false }: Reading): { says: string; offer: Telling[]; seen: boolean } | null {
  const only = (says: string) => ({ says, offer: [], seen: false });
  if (visibility === 'private') {
    return only([note, rating].some((one) => one === 'all' || one === 'some')
      ? 'You wrote this on a group’s list, so they can see it there. What you change here is only for you.' : ONLY_YOU_PRIVATE);
  }
  const open = visibility === 'friends' ? 'Friends can see how you rate it, but not this.' : visibility === 'public' ? 'Anyone can see how you rate it, but not this.' : '';
  if (visibility !== 'group' && !linked) return open ? only(`Only you can read this. ${open}`) : inGroup ? only(ONLY_YOU_YET) : null;
  if (note === 'example') return only('This came with the example, and only you see it.');
  const who = those(names);
  const offer: Telling[] = [...(note === 'none' ? ['note' as const] : []), ...(rating === 'none' && !toRate ? ['sentiment' as const] : [])];
  if (offer.length > 0) {
    const what = offer.length > 1 ? 'your note or your rating' : offer[0] === 'note' ? 'this note' : 'your rating';
    const write = note === null ? ` ${names.length === 1 ? names[0] : 'They'} can read a note you write now.` : '';
    return { says: `${who} can’t see ${what}. ${offer.length > 1 ? 'They’re' : 'It’s'} from before groups could.${write}`, offer, seen: false };
  }
  if (note === 'some' || rating === 'some') return { says: 'You wrote this on one group’s list, and only that group can see it.', offer: [], seen: false };
  if (names.length === 0) return only(NOBODY_YET);
  const see = rating || toRate ? ' and see your rating' : '';
  return { says: `${who} can read this${see}.${open ? ` ${open}` : ''}`, offer: [], seen: true };
}
/** "Let Rachel see it" */
export const letThemSee = (names: readonly string[], many: boolean): string =>
  `Let ${names.length === 0 || names.length > 3 ? 'my groups' : sentenceList(names)} see ${many ? 'them' : 'it'}`;

/** "8.7 out of 10 between you", for a screen reader. */
export const between = (score: string, people: number): string => (people > 1 ? `Rated ${score} out of 10 between ${people} of you` : `Rated ${score} out of 10`);

/** Asked once, about what was written before 31 December 2026. */
export const OLDER_HEAD = 'Your older notes and ratings';
export function olderWords({ notes, ratings }: { notes: number; ratings: number }): string {
  const of = (many: number, one: string) => (many ? [`${many} ${one}${many === 1 ? '' : 's'}`] : []);
  const one = notes + ratings === 1;
  return `People in a group can now see each other’s notes and ratings. You wrote ${sentenceList([...of(notes, 'note'), ...of(ratings, 'rating')])} when we said nobody would see ${one ? 'it' : 'them'}, so nobody has. Should groups with the same list see ${one ? 'it' : 'them'} now?`;
}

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
export const ON_JOINING = 'If you have a list like one of the group’s, the two are linked: they can see which of those things you’ve done yourself, and when, with your ratings and notes. If you’d rather they didn’t, make your list private in its settings.';

/** While nobody else has joined: "Rachel has been asked, and hasn’t answered yet." */
export const waitingFor = (names: readonly string[]): string =>
  `${sentenceList(names)} ${names.length === 1 ? 'has been asked, and hasn’t' : 'have been asked, and haven’t'} answered yet.`;
