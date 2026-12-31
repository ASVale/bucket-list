import type { ItemView } from '@/core';
import { sampleCollections } from '@/data/sample';

import { bindingOf } from '../binding';
import { layPile, measure, thickness } from '../metrics';
import { contrast } from '../palette';
import { layoutSpine } from '../spineLayout';
import { fillShelves } from '../shelves';
import { setType, widthOf } from '../typeset';

const PHONE = measure(393, 852, { top: 0, bottom: 0 });
const SMALL = measure(320, 568, { top: 0, bottom: 0 });
const WIDE = measure(760, 820, { top: 0, bottom: 0 });

const book = (id: string, more: Partial<ItemView> = {}) =>
  ({ id, title: `The Book of ${id}`, subtitle: 'Somebody Orother', status: 'done', facts: {}, visits: [], ...more }) as unknown as ItemView;
const years = (counts: number[]) =>
  counts.flatMap((many, at) => Array.from({ length: many }, (_, one) => book(`${2026 - at}-${one}`, { doneAt: `${2026 - at}-06-15T12:00:00.000Z` })));

describe('type set to a measure', () => {
  it('never runs past it, and says when it had to cut', () => {
    const title = 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label';
    for (const width of [90, 140, 260]) {
      const set = setType(title, 'jostSemi', { width, height: 60, lines: 3, max: 28, min: 9 });
      for (const line of set.lines) expect(widthOf(line, 'jostSemi', set.size, set.track)).toBeLessThanOrEqual(width + 0.5);
      expect(set.height).toBeLessThanOrEqual(60.5);
    }
    expect(setType(title, 'jostSemi', { width: 90, height: 14, lines: 1, max: 28, min: 9 }).cut).toBe(true);
    expect(setType('Dune', 'jostSemi', { width: 90, height: 40, lines: 1, max: 28, min: 9 }).cut).toBe(false);
  });
});

describe('a binding', () => {
  const made = sampleCollections.find(({ id }) => id === 'books')!.items.map((item) => book(item.id, item as Partial<ItemView>));

  it('is the same every time', () => {
    for (const one of made) expect(bindingOf({ ...one })).toEqual(bindingOf(one));
  });

  it('is not the same for all of them', () => {
    expect(new Set(made.map((one) => bindingOf(one).design)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(made.map((one) => bindingOf(one).face)).size).toBeGreaterThanOrEqual(5);
  });

  it('can be read', () => {
    for (const one of made) {
      const { cloth, ink } = bindingOf(one);
      expect(contrast(cloth, ink)).toBeGreaterThanOrEqual(3);
    }
  });

  it('puts the name and the author side by side or one under the other, never on top of each other', () => {
    for (const one of made) {
      for (const length of [168, 192, 300, 350]) {
        const { title, author } = layoutSpine(one, length, thickness(one));
        if (!author) continue;
        const apart = title.x + title.set.width <= author.x || title.y + title.set.height <= author.y + 0.5;
        expect([one.title, length, apart]).toEqual([one.title, length, true]);
      }
    }
  });
});

describe('the pile', () => {
  it('holds every one, each thick enough to press', () => {
    const { books, tops } = layPile(years([200]), PHONE);
    expect(books).toHaveLength(200);
    expect(tops).toHaveLength(201);
    expect(Math.min(...books.map(({ thick }) => thick))).toBeGreaterThanOrEqual(44);
    for (const { x, length } of books) expect(x + length).toBeLessThanOrEqual(PHONE.width);
  });
});

describe('the shelves', () => {
  it.each([['phone', PHONE], ['small phone', SMALL], ['iPad', WIDE]] as const)('hold everything, in order and inside the case, on a %s', (_, m) => {
    for (const counts of [[], [1], [4, 3, 4], [1, 1, 1, 1, 1], [70, 2, 61]]) {
      const done = years(counts);
      const rows = fillShelves(done, m);
      expect(rows.flatMap(({ books }) => books.map(({ item }) => item.id))).toEqual(done.map(({ id }) => id));
      expect(rows.flatMap((row) => row.years.map(({ count }) => count))).toEqual(counts);
      for (const row of rows) {
        expect(row.books.length).toBeGreaterThan(0);
        for (const [at, { x, width }] of row.books.entries()) {
          expect(x + width).toBeLessThanOrEqual(m.shelf.width - 12);
          if (at > 0) expect(x).toBeGreaterThanOrEqual(row.books[at - 1].x + row.books[at - 1].width);
        }
        for (const [at, { x }] of row.years.entries()) if (at > 0) expect(x - row.years[at - 1].x).toBeGreaterThanOrEqual(160);
      }
    }
  });

  it('gives an iPad more than one year to a shelf when the years are thin', () => {
    expect(fillShelves(years([4, 3, 4]), WIDE).length).toBeLessThan(3);
  });
});

it('keeps the covers on the ledge clear of the pile', () => {
  for (const m of [WIDE, measure(620, 1180, { top: 24, bottom: 20 })]) expect(m.pile.x + m.pile.width).toBeLessThan(m.ledge!.x);
});

it('writes every name and author at least as big for bigger words, and cuts none that was whole', () => {
  const made = sampleCollections.find(({ id }) => id === 'books')!.items.map((item) => book(item.id, item as Partial<ItemView>));
  const bigger = [measure(393, 852, { top: 0, bottom: 0 }, 1.35), measure(320, 568, { top: 0, bottom: 0 }, 1.35)];
  [PHONE, SMALL].forEach((m, at) => {
    const [before, after] = [layPile(made, m).books, layPile(made, bigger[at]).books];
    made.forEach((one, index) => {
      const was = layoutSpine(one, before[index].length, before[index].thick).title.set;
      const is = layoutSpine(one, after[index].length, after[index].thick, 1.35).title.set;
      expect([one.title, is.cut && !was.cut, is.size >= was.size - 0.5]).toEqual([one.title, false, true]);
    });
  });
});
