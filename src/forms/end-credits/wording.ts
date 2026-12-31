import type { Collection, ItemView, Sentiment } from '@/core';

import { pickWords } from '../shared/pickWords';
import { oneOf, wordsFor } from '../words';
import { info } from './info';

const ONES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "three", or "14": small numbers are spelled, as a title house would. */
export const spelled = (n: number): string => ONES[n - 1] ?? String(n);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "MMXXVI": the year of the picture, at the foot of the last card. */
export function roman(year: number): string {
  const steps: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let left = year;
  return steps.reduce((out, [value, mark]) => {
    const times = Math.floor(left / value);
    left -= times * value;
    return out + mark.repeat(times);
  }, '');
}

/** "1 hr 44 min". */
export function runningTime(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  return [hours ? `${hours} hr` : '', rest || !hours ? `${rest} min` : ''].filter(Boolean).join(' ');
}

const minutesOf = (item: ItemView) => {
  const minutes = item.facts?.minutes;
  return typeof minutes === 'number' && minutes > 0 ? minutes : null;
};

/** What a whole programme runs to, and how many of it would not say. */
export function programme(items: readonly ItemView[]): { time: string; untold: number } | null {
  const known = items.flatMap((item) => minutesOf(item) ?? []);
  return known.length ? { time: runningTime(known.reduce((a, b) => a + b, 0)), untold: items.length - known.length } : null;
}

export type Band = Sentiment | 'none';

export function wordingFor(collection: Collection) {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'end-credits');
  const we = collection.sharedWith ? 'we' : 'you';
  const us = collection.sharedWith ? 'us' : 'you';
  const whose = (item: ItemView) => {
    const by = item.facts?.pickedBy;
    return typeof by === 'string' && by ? `${by}’s pick` : '';
  };
  const year = (item: ItemView) => (item.facts?.year ? String(item.facts.year) : '');
  const billing: Record<Band, [title: string, aside: string]> = {
    loved: [home ? 'Starring' : 'In the leading roles', `the ones ${we} loved`],
    liked: ['With', `the ones ${we} liked`],
    meh: ['Also appearing', `not quite for ${us}`],
    none: ['And introducing', 'no verdict yet'],
  };
  return {
    home, noun, nouns, done, Done, todo, billing,
    presents: 'presents',
    top: home ? 'Tonight’s feature presentation' : 'Top of the bill',
    roll: home ? 'Roll credits when it ends' : 'Roll the credits',
    rollLabel: (item: ItemView) => `Roll the credits on ${item.title}: ${done}`,
    coming: ['Coming attractions', info.howToTick] as const,
    topBilling: 'Give it top billing',
    rest: ['And the rest of the programme', 'not on the bill, only in the building'] as const,
    reel: (n: number, from: number, to: number) => [`Reel ${spelled(n)}`, `numbers ${from} to ${to}`] as const,
    /** Read out and not shown: "Wells, 2022", "102 minutes", "Rachel’s pick". */
    about: (item: ItemView) => [[item.subtitle, year(item)].filter(Boolean).join(', '), minutesOf(item) ? `${minutesOf(item)} minutes` : '', whose(item)].filter(Boolean),
    times: (visits: number) => `${visits === 2 ? 'twice' : `${spelled(visits)} times`} now`,
    add: `Put another ${noun} on the bill`,
    addFirst: `Bill the first ${noun}`,
    allDone: `Every ${noun} on the bill has been ${done}. The usher would like a word.`,
    nothing: ['Cast wanted', `There is nothing on the bill. Add ${oneOf(noun)} and it gets top billing.`] as const,
    noCast: ['This space reserved', `Roll the credits on ${oneOf(noun)} and its name goes up here.`] as const,
    onlyOne: 'And that is the whole programme.',
    untold: (n: number) => (n === 1 ? `one ${noun} would not say how long it is` : `${spelled(n)} ${nouns} would not say how long they are`),
    howLong: home ? 'Total running time' : 'All told',
    beenLong: home ? 'Time spent in the dark' : 'All told',
    disclaimer: home
      ? 'Any resemblance to the plots as you now remember them is purely coincidental.'
      : 'Any resemblance to how you now remember it is purely coincidental.',
    howToTick: info.howToTick,
    pick: pickWords(collection),
    scene: 'One last scene',
    take: home ? 'Make it tonight’s feature' : 'Give it top billing',
    noSting: ['No sting this time', `There is nothing left ${todo} to tease. You may collect your coat.`] as const,
    vote: home ? 'Put it to the whole row' : 'Put it to a vote',
    capital,
  };
}
export type Wording = ReturnType<typeof wordingFor>;
