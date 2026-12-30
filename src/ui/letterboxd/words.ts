/** Everything said about Letterboxd that depends on numbers or on what went wrong. */
import { countOf } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import type { Change, Fate, Library, Part } from '@/core/letterboxd';
import type { Trouble } from '@/services/letterboxd';
import type { News } from '@/state/letterboxd';
import { dayMonthYear } from '@/forms/shared/dates';

import { number, things } from '../import/words';

export const PART_NAMES: Record<Part, string> = {
  watched: 'Watched', diary: 'Diary', ratings: 'Ratings', reviews: 'Reviews', watchlist: 'Watchlist',
};

/** Inside a sentence that has begun with a number in words. */
const few = (count: number) => (count > 9 ? number(count) : countOf(count, 'film').split(' ')[0].toLowerCase());
const films = (count: number) => (count > 9 ? `${number(count)} films` : countOf(count, 'film'));

/** "★★★★½" */
export const starsText = (stars: number) => '★'.repeat(Math.floor(stars)) + (stars % 1 ? '½' : '');
export const starsSpoken = (stars: number) => `${String(stars).replace('.5', ' and a half').replace(/^0 and /, '')} ${stars === 1 || stars === 0.5 ? 'star' : 'stars'}`;

const DID: Record<Change, string> = {
  ticked: 'Ticked', date: 'New date', rating: 'Rated', review: 'Review added', tags: 'Tags added',
};
export const changesText = (changes: readonly Change[]) => upperFirst(changes.map((change) => DID[change]).join(', ').toLowerCase());

export interface Sorted {
  fresh: Fate[];
  changed: Fate[];
  same: Fate[];
}

export const sortFates = (fates: readonly Fate[]): Sorted => ({
  fresh: fates.filter(({ outcome }) => outcome === 'new'),
  changed: fates.filter(({ outcome }) => outcome === 'changed'),
  same: fates.filter(({ outcome }) => outcome === 'same'),
});

/** On the button that does it. */
export function bringFilmsLabel({ fresh, changed }: Sorted): string {
  if (fresh.length === 0 && changed.length === 0) return 'Nothing new to bring in';
  if (fresh.length === 0) return `Bring ${films(changed.length)} up to date`;
  return `Bring in ${films(fresh.length)}${changed.length > 0 ? `, update ${few(changed.length)}` : ''}`;
}

/** What was left out or altered on the way, a line each. */
export function libraryNotes(library: Library, fates: readonly Fate[]): string[] {
  const { nameless, unread, shortened, olderReviews, over } = library;
  const undated = fates.filter(({ film, outcome }) => outcome === 'new' && film.seen && film.days.length === 0).length;
  const keptNotes = fates.filter(({ kept }) => kept.includes('review')).length;
  const keptRatings = fates.filter(({ kept }) => kept.includes('rating')).length;
  const is = (count: number, one: string, many: string) => `${things(count, 'film')} ${count === 1 ? one : many}`;
  return [
    undated > 0 && `${is(undated, 'is', 'are')} not in your diary, so ${undated === 1 ? 'it comes' : 'they come'} in ticked with no date. Letterboxd only knows the day you marked ${undated === 1 ? 'it' : 'them'}.`,
    keptNotes > 0 && `${is(keptNotes, 'has', 'have')} a note of your own already. That stays, and the review is left behind.`,
    keptRatings > 0 && `${is(keptRatings, 'is', 'are')} rated here already. Your rating here stays as it is.`,
    olderReviews > 0 && `${olderReviews === 1 ? 'One older review' : `${number(olderReviews)} older reviews`} of films you reviewed again ${olderReviews === 1 ? 'stays' : 'stay'} behind. The latest comes in.`,
    shortened > 0 && `${shortened === 1 ? 'One review is' : `${number(shortened)} reviews are`} longer than a note can be, so ${shortened === 1 ? 'it is' : 'they are'} cut at 2,000 letters and marked as shortened.`,
    unread > 0 && `${unread === 1 ? 'One date or rating' : `${number(unread)} dates or ratings`} made no sense and ${unread === 1 ? 'was' : 'were'} left out.`,
    nameless > 0 && `${nameless === 1 ? 'One line' : `${number(nameless)} lines`} had no film on ${nameless === 1 ? 'it' : 'them'}.`,
    over > 0 && `10,000 films is the most that can be read at once. ${number(over)} more ${over === 1 ? 'line was' : 'lines were'} left behind.`,
  ].filter((line): line is string => Boolean(line));
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 24 * 60 * 60 * 1000;
const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const daysAgo = (iso: string, now: Date) => Math.round((startOf(now) - startOf(new Date(iso))) / DAY);

/** "this morning"-sort of day, to follow "since". */
function sinceWhen(iso: string, now: Date): string {
  const ago = daysAgo(iso, now);
  if (ago <= 0) return 'earlier today';
  if (ago === 1) return 'yesterday';
  return ago < 7 ? DAYS[new Date(iso).getDay()] : dayMonthYear(iso);
}

/** "3 films from Letterboxd since Tuesday" */
export function newsText({ added, changed, since }: News, now: Date): string {
  const what = added > 0 ? films(added) : `${films(changed)} brought up to date`;
  const also = added > 0 && changed > 0 ? ` and ${few(changed)} brought up to date` : '';
  return `${upperFirst(what)}${also} from Letterboxd${since ? ` since ${sinceWhen(since, now)}` : ''}`;
}

/** "Last checked today at 14:05" */
export function checkedText(iso: string, now: Date, did = 'checked'): string {
  const at = new Date(iso);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const ago = daysAgo(iso, now);
  return `Last ${did} ${ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : dayMonthYear(iso)} at ${time}.`;
}

export const troubleWords = (trouble: Trouble, username: string): { title: string; advice: string } =>
  ({
    unknown: { title: `Nobody there is called ${username}`, advice: 'It is the name in the address of your profile, after letterboxd.com/. Disconnect and try it again.' },
    closed: { title: 'Letterboxd would not show it', advice: 'Your diary may be private, or Letterboxd may be turning the app away. You can still bring in the file it gives you.' },
    busy: { title: 'Letterboxd is busy', advice: 'Nothing is wrong at your end. It will be tried again the next time you open the list.' },
    offline: { title: 'No answer', advice: 'Are you online? It will be tried again the next time you open the list. Nothing on the list has changed.' },
    changed: { title: 'It could not be read', advice: 'Letterboxd has changed how it writes its diaries, so nothing was brought in. An update to the app should put it right. The file it gives you may still work.' },
  })[trouble];
