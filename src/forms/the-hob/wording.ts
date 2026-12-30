import { countOf, type RecipeFilter, type Collection } from '@/core';

import { capital, oneOf, wordsFor } from '../words';

/** "45 min", "1 hr", "1 hr 30". */
export function timeIn(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest}`;
}

/** The same, to be read out. */
export function timeAloud(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  return [hours && countOf(hours, 'hour'), rest && countOf(rest, 'minute')].filter(Boolean).join(' ');
}

export const TIMES: { max?: number; figure: string; label: string; short: string; tag: string }[] = [
  { max: 20, figure: '20', label: 'Up to 20 min', short: '20 min or less', tag: '20 min' },
  { max: 40, figure: '40', label: 'Up to 40 min', short: '40 min or less', tag: '40 min' },
  { max: 60, figure: '60', label: 'Up to an hour', short: 'An hour or less', tag: 'An hour' },
  { figure: 'any', label: 'Any time', short: 'Any time', tag: 'Any time' },
];

/** "feta and lemon", "feta, lemon and 2 more". */
export function listed(names: readonly string[], most = 3, word = 'and'): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length > most) return `${names.slice(0, most - 1).join(', ')} ${word} ${names.length - most + 1} others`;
  return `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;
}

export type Words = ReturnType<typeof wordsOn>;

/** Everything the hob says. Kitchen talk is only for lists of things to cook. */
export function wordsOn(collection: Collection) {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'the-hob');
  const thing = home ? 'dish' : noun;
  return {
    home, noun, nouns, done, Done, todo, thing,
    things: home ? 'dishes' : nouns,
    tonight: home ? 'tonight' : 'next up',
    asked: `${Done}?`,
    turnOff: 'turn it off',
    nextOn: home ? 'Next on the hob' : 'Next in line',
    waiting: home ? 'Waiting their turn' : 'After those',
    rest: `The rest of the ${nouns}`,
    /** Of a dish nobody has written up. */
    noRecipe: home ? 'no recipe written yet' : '',
    unknown: home ? 'No recipe written yet' : 'Nothing written down',
    unknownWhy: 'so nobody can say if these fit',
    freeRings: (count: number) => (count === 1 ? 'one ring free' : `${count} rings free`),
    makeNext: home ? 'Put it on next' : 'Make it next',
    light: home ? 'Light it' : 'Make it next',
    empty: home ? 'Nothing on the hob' : 'Nothing on yet',
    emptyWhy: home ? 'Four cold rings and a full box of matches.' : 'Four empty rings and a full box of matches.',
    addFirst: `Add your first ${noun}`,
    closed: home ? 'Kitchen closed' : 'All done',
    closedWhy: `Every last one ${done}. Put your feet up.`,
    nothingFits: 'Nothing fits',
    first: 'first that fits',
    putBack: 'Put it back',
    clear: 'Clear the lot',
    howAbout: 'how about',
    old: 'an old favourite',
    striking: 'here goes',
    accept: home ? 'Tonight, then' : 'Make it next',
    again: 'Strike another',
    seeAgain: 'See how it went',
    together: 'Take a vote',
    recipe: 'Recipe',
    strike: 'Strike a light',
    strikeWhy: home ? 'let it choose the tea' : 'let it choose for you',
    strikeOld: 'for an old favourite',
    strikeLabel: (many: number, old: boolean) => `Strike a light: pick ${old ? 'an old favourite' : oneOf(noun)} for me, out of ${many}`,
    end: (count: number) => (count === 1 ? `Just the one ${todo}` : `That’s all ${count} ${todo}`),
    endFits: (count: number, of: number) => `${count} of ${of} fit`,
    endDone: (count: number) => (count === 1 ? `One ${done}, and the rack is started` : `${count} ${done}, all washed up`),
    addAnother: `Add another ${noun}`,
    bareRack: home ? 'Clean plates, for now' : `Nothing ${done} yet`,
    bareRackWhy: home ? 'Each dish gets a plate of its own up here.' : `Each ${noun} gets a place of its own up here.`,
    timer: 'Time to cook',
    jars: 'What’s in it',
    anything: 'Anything',
  };
}

/** What the filter asks for, in a sentence: "an hour or less, with feta and lemon". */
export function askedFor({ maxMinutes, ingredients, any }: RecipeFilter, nameOf: (key: string) => string): string {
  const time = TIMES.find(({ max }) => max !== undefined && max === maxMinutes)?.short.toLowerCase();
  const names = ingredients.map(nameOf);
  return capital([time, names.length > 0 && `with ${listed(names, 4, any ? 'or' : 'and')}`].filter(Boolean).join(', '));
}
