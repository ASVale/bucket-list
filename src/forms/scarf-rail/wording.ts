import type { Collection } from '@/core';

import { capital, oneOf, wordsFor } from '../words';

/** What the clubhouse says: its own talk only for a list of grounds, and the list's own words for any other. */
export interface RailWords {
  home: boolean;
  /** Before the day on a scarf, for whoever cannot see that it is one: "Been Saturday 2 March 2024". */
  been: string;
  noun: string;
  nouns: string;
  /** Over the scarf held up. `due`: "Sat 14 Mar". */
  heldUp(due: string): string;
  /** The same, when nothing has been chosen and this one is only first in line. */
  suggested: string;
  shortlist: string;
  rest: string;
  restNote: string;
  hint: string;
  went: string;
  makeNext: string;
  isNext: string;
  add: string;
  remove: string;
  takeDown: string;
  hangBack: string;
  putTagBack: string;
  pick: string;
  pickNote: string;
  accept: string;
  again: string;
  notNow: string;
  pickedDone: string;
  empty: string;
  noneDone: string;
  noneHere(group: string): string;
  allDone: string;
  /** Woven into a scarf of its own when every hook is taken. */
  woven(total: number): string;
  /** Printed along the top of the card. */
  masthead: string;
  notBeen: string;
  /** Where the shortlist would be. */
  invite: string;
  table: string;
  latest: string;
  bare(count: number): string;
  hung(count: number, of: number): string;
}

export function railWords(collection: Collection): RailWords {
  const { home, noun, nouns, Done, done, todo } = wordsFor(collection, 'scarf-rail');
  const we = collection.sharedWith ? 'We’ve' : 'I’ve';
  const shared = {
    home, noun, nouns,
    been: home ? 'Been' : Done,
    shortlist: 'The shortlist',
    add: 'Put it on the shortlist',
    remove: 'Take it off the shortlist',
    takeDown: 'Take the scarf down',
    hangBack: 'Hang it back',
    putTagBack: 'Put the tag back',
    pick: 'Scarves up!',
    again: 'Again!',
    empty: `One rail, no hooks. Turn the page over and add your first ${noun}.`,
    invite: `Nothing on it yet. Take down any tag below and press “Shortlist it”.`,
    noneHere: (group: string) => `Not a scarf up for ${group} yet.`,
    latest: 'Last one up',
    table: 'The table',
    bare: (count: number) => (count === 1 ? '1 bare hook' : `${count} bare hooks`),
    hung: (count: number, of: number) => (count === of ? `all ${of} up` : `${count} of ${of} up`),
  };
  if (home) {
    return {
      ...shared,
      heldUp: (due) => (due ? `Held up for ${due}` : 'Held up for next Saturday'),
      suggested: 'Nothing picked for Saturday. How about',
      rest: 'Still to go',
      restNote: 'Take a tag down to add it to the shortlist',
      hint: `Been to one? Hold its tag and up goes the scarf.`,
      went: `${we} been`,
      makeNext: 'Hold it up for next Saturday',
      isNext: 'Held up for next Saturday',
      pickNote: 'Picks your next away day',
      accept: 'That’s next Saturday sorted',
      notNow: 'Not this week',
      pickedDone: 'Been before. Back again?',
      noneDone: 'No scarves yet. You never forget your first.',
      allDone: 'Every hook taken. Every pie eaten.',
      woven: (total) => (total === 92 ? 'DONE THE 92' : `ALL ${total} DONE`),
      masthead: 'Souvenir programme',
      notBeen: 'Not been yet',
    };
  }
  return {
    ...shared,
    heldUp: (due) => (due ? `Held up for ${due}` : 'Held up for next time'),
    suggested: 'Nothing held up yet. How about',
    rest: capital(todo),
    restNote: 'Take a tag down to add it to the shortlist',
    hint: `${Done} one? Hold its tag and up goes the scarf.`,
    went: Done,
    makeNext: 'Hold it up next',
    isNext: 'Held up next',
    pickNote: `Picks ${oneOf(noun)} for you`,
    accept: 'That’s the one',
    notNow: 'Not now',
    pickedDone: `${Done} before. Again?`,
    noneDone: 'No scarves up yet. You never forget your first.',
    allDone: `Every hook taken: all of them ${done}.`,
    woven: (total) => `ALL ${total} UP`,
    masthead: 'For the scrapbook',
    notBeen: `Not ${done} yet`,
  };
}

/** The painted-on short name of a division; anything else keeps its own. */
const SHORT: Readonly<Record<string, string>> = {
  'Premier League': 'Prem', Championship: 'Champ', 'League One': 'L1', 'League Two': 'L2',
};
export const shortGroup = (group: string): string => SHORT[group] ?? group;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parse = (iso: string | undefined): Date | null => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** "Saturday 2 March 2024". */
export function longDate(iso: string | undefined): string {
  const date = parse(iso);
  return date ? `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}` : '';
}

/** "02·03·24", as it is woven on the label. */
export function labelDate(iso: string | undefined): string {
  const date = parse(iso);
  const two = (part: number) => String(part).padStart(2, '0');
  return date ? `${two(date.getDate())}·${two(date.getMonth() + 1)}·${two(date.getFullYear() % 100)}` : '';
}

/** "Sat 14 Mar" from a day in the diary. */
export function shortDay(day: string | undefined): string {
  const date = parse(day && `${day}T12:00:00`);
  return date ? `${DAYS[date.getDay()].slice(0, 3)} ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}` : '';
}

/** The season a day falls in, which turns over in August: "2023/24". */
export function season(iso: string | undefined): string {
  const date = parse(iso);
  if (!date) return '';
  const from = date.getFullYear() - (date.getMonth() < 7 ? 1 : 0);
  return `${from}/${String((from + 1) % 100).padStart(2, '0')}`;
}
