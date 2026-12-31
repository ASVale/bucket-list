import { eachStandsFor, evenSize, heap, mixed, MOST_MARBLES } from '../cards/group/jar';

const tallyOf = (marbles: number[]) => marbles.reduce<Record<number, number>>((all, who) => ({ ...all, [who]: (all[who] ?? 0) + 1 }), {});

it('puts one marble in the jar for each thing, and a clear one for somebody who left', () => {
  expect(tallyOf(mixed([7, 8, 9, 5], 1, 1))).toEqual({ '-1': 1, 0: 7, 1: 8, 2: 9, 3: 5 });
});

it('is the same jar every time it is looked at', () => {
  expect(mixed([7, 8, 9], 2, 1)).toEqual(mixed([7, 8, 9], 2, 1));
});

it('mixes them, so that nobody’s lie in one heap', () => {
  const marbles = mixed([10, 10], 0, 1);
  expect(new Set(marbles.slice(0, 10)).size).toBe(2);
  expect(new Set(marbles.slice(10)).size).toBe(2);
});

it('lets one stand for several only when there are too many to draw, and leaves nobody out', () => {
  expect([1, 30, MOST_MARBLES].map(eachStandsFor)).toEqual([1, 1, 1]);
  for (const total of [261, 700, 3543, 40000]) expect(total / eachStandsFor(total)).toBeLessThanOrEqual(MOST_MARBLES);
  expect(eachStandsFor(3543)).toBe(20);
  expect(tallyOf(mixed([3000, 2], 0, 20))[1]).toBe(1);
});

it.each([1, 4, 30, 120, 260])('finds room for %i in the jar, none through the glass or the floor', (n) => {
  const { r, at } = heap(n, 188, 190);
  expect(at).toHaveLength(n);
  for (const { x, y } of at) {
    expect(Math.abs(x) + r).toBeLessThanOrEqual(94 + r * 0.06);
    expect(y).toBeLessThanOrEqual(-r * 0.9);
    expect(-y + r).toBeLessThanOrEqual(190 + r * 0.1);
  }
});

it('writes every name one size, but a very long one', () => {
  expect(evenSize(['Joss', 'Morgan'], 60, 27, 15)).toBe(evenSize(['Morgan', 'Joss'], 60, 27, 15));
  expect(evenSize(['Joss', 'Bartholomew-James Featherstonehaugh'], 60, 27, 15)).toBe(15);
});
