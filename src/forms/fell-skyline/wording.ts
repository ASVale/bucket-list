import type { ItemView } from '@/core';
import type { Direction } from '@/data/terrain/lakes';

import type { ListFormProps } from '../contract';
import { pickWords } from '../shared/pickWords';
import { capital, oneOf, wordsFor, type FormWords } from '../words';
import { info } from './info';

/** The seven Pictorial Guides, in the order they were written. */
export const GUIDES = [
  'Eastern Fells', 'Far Eastern Fells', 'Central Fells', 'Southern Fells', 'Northern Fells', 'North Western Fells', 'Western Fells',
] as const;

const FACING: Record<Direction, string> = { north: 'north', east: 'east', south: 'south', west: 'west' };
const STANDING: Record<Direction, string> = { north: 'south', east: 'west', south: 'north', west: 'east' };

export const feet = (metres: number) => Math.round(metres * 3.28084).toLocaleString('en-GB');

const TIMES = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times'];

/**
 * Everything the form says. On the list it was drawn for it talks like a
 * walker; on anybody else's it keeps to "tops" and "the skyline", which are
 * true of whatever is drawn there, and to the list's own words for the rest.
 */
export function wording(collection: ListFormProps['collection']) {
  const words: FormWords = wordsFor(collection, 'fell-skyline');
  const { home, noun, nouns, done, Done, todo } = words;
  return {
    ...words,
    fly: 'Fly the skyline',
    flyShort: 'Fly it',
    flyHint: home
      ? 'Drag to glide along the fells. Drag down to fly on into them, up to draw back. Press a summit to see which it is.'
      : `Drag to glide along. Drag down to fly on, up to draw back. Press a top to see which ${noun} it is.`,
    tally: (count: number, total: number) =>
      total === 0 ? 'nothing here yet' : count === total ? `all ${total} ${done}` : `${count} of ${total} ${done}`,
    picture: (count: number, total: number, from: Direction | null) =>
      home && from
        ? `The Lake District fells drawn from the ${STANDING[from]}, looking ${FACING[from]}. ${count} of ${total} climbed, and the sun is on those.`
        : `${collection.title} drawn as a skyline, one top for each ${noun}. ${count} of ${total} ${done}, and the sun is on those.`,
    looking: (from: Direction) => `Looking ${FACING[from]}`,
    turn: (to: Direction) => `Turn to look ${FACING[to]}`,
    quarter: (from: Direction) => FACING[from].charAt(0).toUpperCase(),
    /** A group, as its row and its chip say it. */
    guide: (group: string | undefined) => {
      if (!group) return null;
      const at = home ? GUIDES.indexOf(group as (typeof GUIDES)[number]) : -1;
      return at < 0 ? { number: null, name: group, short: group } : { number: at + 1, name: `The ${group}`, short: group.replace(/ Fells$/, '') };
    },
    allGuides: home ? 'All seven books' : 'All of them',
    anyHeight: 'Any height',
    onList: 'On our list',
    theRest: home ? 'The rest of the fells' : `Every other ${noun}`,
    restHint: home ? 'Press one, then “Add to our list”.' : `Press one to put it on the list.`,
    add: 'Add to our list',
    takeOff: 'Take off our list',
    makeNext: 'Make it next',
    isNext: 'Up next',
    again: 'Went again',
    entry: 'Date, note & photo',
    close: 'Put the card away',
    notYet: `Not ${done} yet`,
    doneOn: (when: string) => (when ? `${Done} ${when}` : Done),
    times: (item: ItemView) => {
      const count = 1 + (item.visits?.length ?? 0);
      return count > 1 ? `${done} ${TIMES[count] ?? `${count} times`}` : '';
    },
    hold: home ? 'Stood on it? Press and hold the summit.' : `Press and hold the top to mark it ${done}.`,
    holdLabel: (title: string) => `Mark ${title} ${done}. Press and hold, or press twice.`,
    tick: `${Done} it`,
    ticked: home ? 'The cloud is off it. A cairn goes up.' : `${Done}.`,
    seenFrom: (from: Direction) => `seen from the ${STANDING[from]}`,
    madeUp: 'drawn from imagination',
    pick: pickWords(collection),
    howToTick: info.howToTick,
    chaseAgain: 'Pick again',
    together: 'Decide together',
    landed: 'The sunbeam has stopped on',
    nothingToChase: `Nothing left for the sunbeam to find.`,
    glide: { left: 'Glide left', right: 'Glide right', on: 'Fly on', back: 'Fall back', closer: 'Closer', wider: 'Wider' },
    empty: {
      head: 'A clear horizon',
      body: `Nothing is on this list yet. Add the first ${noun} and it will stand up on the skyline.`,
      add: `Add ${oneOf(noun)}`,
    },
    noneDone: {
      head: `None ${done} yet`,
      body: home ? 'The first one gets a cairn and the evening sun. They all do, after that.' : `The first one gets the evening sun on it. They all do, after that.`,
    },
    allDone: {
      head: home ? 'Every summit in the sun' : 'The whole skyline in the sun',
      body: (total: number) =>
        home
          ? `${total === 1 ? 'The one fell' : `All ${total} fells`}, climbed. Fly along and look at them.`
          : `${total === 1 ? `The one ${noun}` : `All ${total} ${nouns}`}, ${done}. Fly along and look at them.`,
    },
    noMatch: { head: 'None like that', body: 'Nothing fits both of those at once.', clear: 'Clear the filters' },
    tabTodo: capital(todo),
  };
}

export type Wording = ReturnType<typeof wording>;
