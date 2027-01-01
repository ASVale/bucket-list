/** Everything these screens say that depends on data. Pure, and tested. */
import { INTERESTS, type FormId, type Wording } from '@/core';
import type { BackendError, FriendSuggestion, NotAllowedReason, ReportReason, Standing } from '@/services/backend/types';

const PAST: Record<string, string> = {
  given: 'gave', swum: 'swam', seen: 'saw', done: 'did', 'eaten at': 'ate at', eaten: 'ate',
  got: 'got', read: 'read', heard: 'heard', made: 'made', 'been to': 'went to', ridden: 'rode',
  climbed: 'climbed', driven: 'drove', drunk: 'drank', grown: 'grew', sung: 'sang', written: 'wrote',
};

/** "watched" → "watched", "swum" → "swam". An unknown irregular gets "has". */
export function pastTense(done: string): string {
  const word = done.trim().toLowerCase();
  if (PAST[word]) return PAST[word];
  return /ed( \w+)?$/.test(word) ? word : `has ${word}`;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Whole days between a moment and now, by the calendar. */
export function daysAgo(iso: string, now: Date): number {
  return Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000);
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
];

/** The heading an entry is filed under in the scrapbook. */
export function dayHeading(iso: string, now: Date): string {
  const days = daysAgo(iso, now);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'In the last week';
  const date = new Date(iso);
  const month = MONTHS[date.getMonth()];
  if (date.getFullYear() !== now.getFullYear()) return `${month} ${date.getFullYear()}`;
  return date.getMonth() === now.getMonth() ? `Earlier in ${month}` : month;
}

export function ago(iso: string, now: Date): string {
  const days = daysAgo(iso, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  const date = new Date(iso);
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** 1 → "1 list", 2 → "2 lists" */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** ["a", "b", "c"] → "a, b and c" */
export function sentenceList(words: readonly string[]): string {
  if (words.length < 2) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

const interestNames = new Map(INTERESTS.map(({ id, name }) => [id, name]));
/** In the middle of a sentence: "TV series" keeps its capitals, "Pubs" does not. */
export function interestWord(id: string): string {
  const name = interestNames.get(id) ?? '';
  return /^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}
export const interestName = (id: string) => interestNames.get(id) ?? '';

/** Why someone is suggested: "Friends with Rachel. You both like films and pubs." */
export function suggestionReason({ mutualFriends, mutualUnnamed, sharedInterests: interests }: Pick<FriendSuggestion, 'mutualFriends' | 'mutualUnnamed' | 'sharedInterests'>): string {
  const lines: string[] = [];
  const mutual = mutualFriends.map((one) => one.displayName);
  if (mutualUnnamed) lines.push('You have a friend in common');
  else if (mutual.length > 0) {
    const names = mutual.slice(0, 2).map(firstName);
    const rest = mutual.length - names.length;
    lines.push(`Friends with ${sentenceList(rest > 0 ? [...names, `${rest} more`] : names)}`);
  }
  const shared = interests.map(interestWord).filter(Boolean);
  if (shared.length > 0) {
    const some = shared.slice(0, 3);
    lines.push(`${lines.length > 0 ? 'You both like' : 'Likes'} ${sentenceList(some)}${lines.length > 0 ? '' : ', like you'}`);
  }
  return lines.join('. ');
}

/** What you and a friend share, in one line. */
export function inCommonLine(mine: readonly string[], theirs: readonly string[], lists: number): string {
  const both = theirs.filter((id) => mine.includes(id)).map(interestWord).filter(Boolean).slice(0, 2);
  const parts: string[] = [];
  if (both.length > 0) parts.push(`You both like ${sentenceList(both)}`);
  if (lists > 0) parts.push(`${count(lists, 'list')} in common`);
  return parts.join(' · ');
}

/** "in 40 seconds", "in 12 minutes", "in 3 hours" */
export function waitWords(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds <= 90) return `in ${count(Math.max(1, seconds), 'second')}`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `in ${count(minutes, 'minute')}`;
  return `in about ${count(Math.round(minutes / 60), 'hour')}`;
}

const REFUSED: Partial<Record<NotAllowedReason, string>> = {
  'already-sent': 'You have already asked them.',
  'already-friends': 'You are already friends.',
  'you-blocked-them': 'You have blocked them. Unblock them first.',
  'no-request': 'That request is no longer there.',
  'not-friends': 'You are not friends any more.',
  'finish-sign-up': 'Finish setting up your account first.',
  'friends-only': 'You can only bring in people who are already your friends.',
  'owner-only': 'Only the person who started the group can do that.',
  'already-a-member': 'They are already in the group.',
  'already-invited': 'They have already been asked.',
  'group-full': 'The group is full: twenty people is the most it can hold.',
  'your-own': 'That one is yours.',
  yourself: 'That is you.',
  'asked-recently': 'You asked them not long ago. Leave it a while before asking again.',
  'group-list': 'That is a group’s list, so it stays with that group.',
  'not-yours-to-take-out': 'Only whoever put it here, or whoever runs the group, can take it out.',
  'nothing-in-common': 'Those two lists have nothing the same on them.',
  'own-invitation': 'That is your own invitation. Send it to a friend.',
  'too-many-invitations': 'You have ten out already, which is the most there can be. Withdraw one that you no longer need, or wait until one is used.',
  'too-many-lists': 'There is no room for another list. Take away one you have finished with first.',
};

export interface Problem {
  title: string;
  text: string;
  /** Trying the same thing again might work. */
  again: boolean;
}

export function problemOf(error: BackendError): Problem {
  switch (error.kind) {
    case 'offline':
      return { title: 'No connection', text: 'This needs the internet. Your own lists still work without it.', again: true };
    case 'rate-limited':
      return { title: 'A moment’s rest', text: `That is a lot in a short time. You can go on ${waitWords(error.retryAfterMs)}.`, again: true };
    case 'not-found':
      return { title: 'Nothing here to see', text: 'It may have been taken down, or it isn’t shared with you.', again: false };
    case 'not-signed-in':
      return { title: 'This part needs an account', text: 'Friends and groups work between people with accounts.', again: false };
    case 'not-allowed':
      return { title: 'That can’t be done', text: REFUSED[error.reason] ?? 'It isn’t allowed at the moment.', again: false };
    case 'invalid': {
      const reason = error.fields.name;
      const text =
        reason === 'empty' ? 'Give it a name first.'
        : reason === 'too-long' ? 'That name is too long: forty characters is the most.'
        : reason === 'blocked-term' ? 'Please choose a different name.'
        : error.fields.details ? 'That is too long: five hundred characters is the most.'
        : 'Something in it isn’t right. Have another look.';
      return { title: 'Not quite', text, again: false };
    }
    case 'failed':
      return { title: 'That didn’t work', text: 'Something went wrong. Nothing has been lost; try it again.', again: true };
  }
}

export function standingLine(standing: Standing, name: string): string {
  switch (standing) {
    case 'you': return 'This is you, as friends see you';
    case 'friend': return `You and ${name} are friends`;
    case 'request-sent': return `Waiting for ${name} to answer`;
    case 'request-received': return `${name} would like to be friends`;
    case 'blocked-by-you': return `You have blocked ${name}`;
    case 'none': return `You and ${name} aren’t connected`;
  }
}

/** Reasons for reporting a person, in plain words. */
export const REPORT_REASONS: readonly { id: ReportReason; label: string }[] = [
  { id: 'unkind', label: 'Unkind or bullying' },
  { id: 'hateful', label: 'Hateful' },
  { id: 'impersonation', label: 'Pretending to be someone' },
  { id: 'private-information', label: 'Shares private details' },
  { id: 'sexual', label: 'Sexual' },
  { id: 'dangerous', label: 'Dangerous or harmful' },
  { id: 'spam', label: 'Spam or selling' },
  { id: 'something-else', label: 'Something else' },
];

/** For lists that arrive without their own words. */
const WORDS_FOR: Record<FormId, Wording> = {
  'cinema-tickets': { done: 'watched', todo: 'to watch', noun: 'film' },
  'chalkboard-menu': { done: 'cooked', todo: 'to try', noun: 'recipe' },
  'departure-board': { done: 'visited', todo: 'to visit', noun: 'country' },
  'sticker-album': { done: 'got', todo: 'need', noun: 'ground' },
  'beer-mats': { done: 'visited', todo: 'to visit', noun: 'pub' },
  'shadow-board': { done: 'done', todo: 'to do', noun: 'job' },
  'water-vials': { done: 'swum', todo: 'to swim', noun: 'water' },
  'date-due-slip': { done: 'read', todo: 'to read', noun: 'book' },
  'fridge-pad': { done: 'got', todo: 'to get', noun: 'item' },
  'tape-shelf': { done: 'watched', todo: 'to watch', noun: 'series' },
  'end-credits': { done: 'watched', todo: 'to watch', noun: 'film' },
  'the-hob': { done: 'cooked', todo: 'to try', noun: 'recipe' },
  'world-map': { done: 'visited', todo: 'to visit', noun: 'country' },
  'scarf-rail': { done: 'got', todo: 'need', noun: 'ground' },
  'fell-skyline': { done: 'climbed', todo: 'to climb', noun: 'fell' },
  'water-map': { done: 'swum', todo: 'to swim', noun: 'water' },
  'bedside-books': { done: 'read', todo: 'to read', noun: 'book' },
  'table-map': { done: 'eaten at', todo: 'to try', noun: 'restaurant' },
  'contour-map': { done: 'visited', todo: 'to visit', noun: 'park' },
  'parcel-pile': { done: 'given', todo: 'to give', noun: 'present' },
  plain: { done: 'done', todo: 'to do', noun: 'thing' },
};
export const wordsFor = (formId: FormId): Wording => WORDS_FOR[formId] ?? WORDS_FOR.plain;
