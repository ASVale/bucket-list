import { createTracker, toViews, type Collection } from '@/core';

import { textHeight } from '../metrics';

const heightOf = (title: string, scale: number, room = 285) => {
  const collection: Collection = {
    id: 'l',
    title: 'List',
    kind: 'queue',
    formId: 'plain',
    ranked: true,
    wording: { done: 'done', todo: 'to do', noun: 'job' },
    items: [{ id: 'short', title: 'Milk' }, { id: 'long', title }],
  };
  return textHeight(toViews(collection, createTracker(collection)), room, scale, false, false);
};
// Every row leaves a line of small text (17) for the date a tick would add.
const long = 'The Assassination of Jesse James by the Coward Robert Ford';

it('keeps every row at two lines of title and one of small text while that is enough', () => {
  expect(heightOf('Severance', 2)).toBe(57);
});

it('makes every row as tall as the longest title needs in big words', () => {
  expect(heightOf('Eternal Sunshine of the Spotless Mind', 2)).toBe(60 + 17);
  expect(heightOf('Eternal Sunshine of the Spotless Mind', 2, 220)).toBeGreaterThan(60 + 17);
});

it('stops at five lines, so that one endless title does not push the others apart', () => {
  expect(heightOf(long, 2, 220)).toBe(100 + 17);
  expect(heightOf(`${long} `.repeat(4), 2)).toBe(100 + 17);
});
