import { communityLists } from '@/data/community';
import { sampleCollections } from '@/data/sample';

import { againWords } from '../again';

const said = (done: string, noun = 'thing') => againWords({ done, noun });

it.each([
  ['watched', 'film', 'Watched it again'], ['seen', 'play', 'Saw it again'], ['swum', 'water', 'Swam it again'],
  ['read', 'book', 'Read it again'], ['climbed', 'fell', 'Climbed it again'], ['cooked', 'recipe', 'Cooked it again'],
  ['heard', 'album', 'Heard it again'], ['run', 'race', 'Ran it again'], ['given', 'present', 'Gave it again'],
  ['done', 'job', 'Did it again'], ['got', 'thing', 'Got it again'], ['got', 'ground', 'Went back'],
  ['visited', 'pub', 'Went back'], ['been', 'country', 'Went back'], ['eaten at', 'restaurant', 'Went back'],
  ['camped', 'site', 'Camped again'], [' Watched ', 'film', 'Watched it again'],
])('%s, of a %s: %s', (done, noun, words) => expect(said(done, noun)).toBe(words));

it('says something sensible of a word it has never met', () => {
  for (const word of ['ticked off', 'listened to', 'nailed it', 'ausgeliehen', 'constructor', '', '✓']) expect(said(word)).toBe('Did it again');
});

it('makes sense on every list there is', () => {
  const words = [...sampleCollections, ...communityLists].map(({ wording }) => againWords(wording));
  expect(words.length).toBeGreaterThan(40);
  // Every one is known: none falls back unless the list itself says "done".
  expect([...new Set(words)].sort()).toMatchInlineSnapshot(`
[
  "Climbed it again",
  "Cooked it again",
  "Did it again",
  "Gave it again",
  "Got it again",
  "Ran it again",
  "Read it again",
  "Saw it again",
  "Spotted it again",
  "Swam it again",
  "Walked it again",
  "Watched it again",
  "Went back",
]
`);
});
