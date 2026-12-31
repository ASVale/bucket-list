import { grown, PAINTED, PLAIN } from '../textScale';

it('grows with the device, never below the usual size and never past the most', () => {
  expect([0.8, 1, 1.2, 1.35, 2, 3.1].map((scale) => grown(scale, PAINTED))).toEqual([1, 1, 1.2, 1.35, 1.35, 1.35]);
  expect([1.35, 2, 3.1].map((scale) => grown(scale, PLAIN))).toEqual([1.35, 2, 2]);
  expect(grown(undefined, PLAIN)).toBe(1);
});
