import type { ItemView } from '@/core';

import { oneOf, wordsFor, type FormWords } from '../words';
import type { ListFormProps } from '../contract';
import { pickWords } from '../shared/pickWords';

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** Everything the sheet says, in the words of the list it is about. */
export function wording(collection: ListFormProps['collection']) {
  const words: FormWords = wordsFor(collection, 'contour-map');
  const { home, noun, nouns } = words;
  const pick = pickWords(collection);
  return {
    ...words,
    /** The cartouche. The list's own name, broken in two where it is the one it was drawn for, and not another country's. */
    title: home && /^((the|our|my|all|uk|british) )*national parks( (of|in) (the uk|britain|great britain|the united kingdom))?$/i.test(collection.title.trim()) ? (['The National Parks', 'of Great Britain'] as const) : ([collection.title, 'laid down & coloured by hand'] as const),
    tally: (done: number, total: number) =>
      total === 0 ? 'nothing on the sheet yet' : done === total ? `all ${total} coloured in` : `${done} of ${total} coloured in`,
    mapLabel: (done: number, total: number) =>
      `Map of Britain. ${done} of ${total} ${nouns} coloured in. Drag to move it, pinch to come closer. Every ${noun} is in the list below.`,
    honest: `The hills are drawn to suggest each ${noun}’s lie of the land. They are not survey contours.`,
    pencilled: 'Pencilled in',
    blank: 'Still blank',
    /** Where the shortlist would be. */
    invite: `Nothing yet. Press the ring beside ${oneOf(noun)} you fancy and it is pencilled in up here, to do first.`,
    offSheet: 'off this sheet',
    colourIn: 'Colour it in',
    hold: `Press and hold ${oneOf(noun)} on the map to colour it in.`,
    rubOut: 'Rub it out',
    makeNext: 'Make it next',
    isNext: 'Next',
    pencil: 'Pencil it in',
    unpencil: 'Rub out the pencil',
    open: 'Notes & date',
    pick,
    again: 'Pick another',
    together: 'Decide together',
    landed: (item: ItemView) => `The compass says ${item.title}.`,
    finished: {
      head: 'The sheet is finished',
      body: (total: number) => `${total === 1 ? 'The one' : `All ${inWords(total)}`} ${total === 1 ? noun : nouns}, coloured in by hand and not much over the lines.`,
      again: home ? 'It keeps. Go back to any of them whenever you like.' : 'It keeps. Any of them can be gone back to.',
    },
    empty: {
      head: 'A blank sheet',
      body: `The coast is drawn and the paints are out. It wants ${oneOf(noun)} or two.`,
      add: `Write the first ${noun} in`,
    },
    noneDone: {
      head: 'Nothing coloured in yet',
      body: `The first ${noun} is the best one. ${`Press and hold it on the map and the paint runs in.`}`,
    },
    times: (n: number) => (n === 2 ? 'twice now' : `${inWords(n)} times now`),
  };
}

export type Wording = ReturnType<typeof wording>;
