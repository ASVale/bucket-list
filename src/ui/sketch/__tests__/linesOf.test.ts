import { linesOf } from '../linesOf';

it('counts the lines words take, breaking only between words', () => {
  expect(linesOf('', 10)).toBe(1);
  expect(linesOf('Past Lives', 10)).toBe(1);
  expect(linesOf('Past Lives', 9)).toBe(2);
  expect(linesOf('The Lord of the Rings', 11)).toBe(2);
});

it('carries a word that is too long over the next lines', () => {
  expect(linesOf('Llanfairpwllgwyngyll', 8)).toBe(3);
  expect(linesOf('In Llanfairpwllgwyngyll now', 8)).toBe(4);
});
