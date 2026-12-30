import type { Collection } from '@/core';

import { oneOf, wordsFor } from '../words';

/** What the rack says: the list's own words, and swimming only for a list of swims. */
export interface VialWords {
  /** "Swum": before a name and a question mark, and before a date. */
  Done: string;
  done: string;
  todo: string;
  /** What is picked, opened and gone back to: "swim", "pub". */
  one: string;
  finished: string;
  /** The heading and first line of the notes card. */
  last: string;
  nothingYet: string;
  pools: { todo: [name: string, says: string]; both: [name: string, says: string] };
  goBack: string;
  empty: { heading: string; body: string; add: string };
}

export function vialWords(collection: Collection): VialWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'water-vials');
  return {
    Done,
    done,
    todo,
    one: home ? 'swim' : noun,
    finished: `Every ${noun} ${done}`,
    last: home ? 'LAST SWIM' : 'LAST ONE',
    nothingYet: `First page. Nothing ${done} yet.`,
    pools: home
      ? { todo: ['New waters', 'Pick from new waters only'], both: ['Any water', 'Pick from any water, swum or not'] }
      : { todo: ['New ones', `Pick from new ${nouns} only`], both: ['Any of them', `Pick from all the ${nouns}, ${done} or not`] },
    goBack: `Pick ${oneOf(noun)} to go back to`,
    empty: home
      ? {
          heading: 'Clean glass, no water',
          body: 'Turn the rack over and write down the first lake, river or sea to swim.',
          add: 'Add the first water',
        }
      : {
          heading: 'Clean glass, nothing in it',
          body: `Turn the rack over and write down the first ${noun}.`,
          add: `Add the first ${noun}`,
        },
  };
}
