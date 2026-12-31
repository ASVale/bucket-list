import type { ItemView } from '@/core';

import { ringPath, strikePath } from '../biro';
import { breakLines, trimTo, widthOf } from '../hand';
import { detailOf, joinOrder, LOOSE, orderOf, shiftAt, writePage, type PageInput, type Pen } from '../page';

const pen: Pen = { width: 250, line: 42, title: 29, small: 19, heading: 20, struck: 24 };
const todo = (id: string, group?: string, more: Partial<ItemView> = {}): ItemView => ({
  id, title: id, status: 'todo', ...(group ? { group } : {}), ...more,
});
const got = (id: string, group?: string): ItemView => ({ ...todo(id, group), status: 'done' });
const page = (items: ItemView[], more: Partial<PageInput> = {}) =>
  writePage({
    collection: { kind: 'checklist', items: [...items].sort((a, b) => (a.id < b.id ? -1 : 1)) },
    items, tab: 'todo', fresh: new Set(), held: null, missed: new Set(), usual: new Set(), pen, ...more,
  });
const outline = (items: ItemView[], more?: Partial<PageInput>) =>
  page(items, more).lines.map((line) =>
    line.kind === 'heading' ? `${line.title} ${line.count}/${line.total}`
      : line.kind === 'item' ? line.item.id : `[${line.kind}]`,
  );

describe('writePage', () => {
  const shop = [todo('c-eggs', 'Dairy'), todo('b-bagels', 'Bakery'), got('d-feta', 'Dairy'), got('a-milk', 'Dairy'), got('e-foil', 'Kitchen')];
  it('keeps aisles in shop order, with what is left on one page and what is struck on the other', () => {
    // The shop meets "a-milk" first, so Dairy comes first whatever is ticked.
    expect(outline(shop)).toEqual(['DAIRY 1/3', 'c-eggs', 'BAKERY 1/1', 'b-bagels']);
    // Got first, written first.
    expect(outline(shop, { tab: 'done' })).toEqual(['DAIRY 2/3', 'a-milk', 'd-feta', 'KITCHEN 1/1', 'e-foil']);
  });

  it('puts every one of 200 things on exactly one of the pages', () => {
    const items = Array.from({ length: 200 }, (_, at) => (at % 3 ? todo : got)(`i${at}`, at % 7 ? `Aisle ${at % 5}` : undefined));
    const both = [...orderOf(page(items)), ...orderOf(page(items, { tab: 'done' }))];
    expect(both).toHaveLength(200);
    expect(new Set(both).size).toBe(200);
  });

  it('leaves what was just put back where it was, on the page of struck things', () => {
    const after = shop.map((item) => (item.id === 'a-milk' ? { ...item, status: 'todo' as const } : item));
    const kept = page(after, { tab: 'done', fresh: new Set(['a-milk']), held: orderOf(page(shop, { tab: 'done' })) });
    expect(orderOf(kept)).toEqual(['a-milk', 'd-feta', 'e-foil']);
    expect(orderOf(page(after, { tab: 'done' }))).toEqual(['d-feta', 'e-foil']);
  });

  it('leaves what was just struck exactly where it was', () => {
    const before = page([todo('a', 'Dairy'), todo('b', 'Dairy'), todo('c', 'Dairy')]);
    const after = page([todo('a', 'Dairy'), todo('c', 'Dairy'), got('b', 'Dairy')], {
      fresh: new Set(['b']), held: orderOf(before),
    });
    expect(orderOf(after)).toEqual(['a', 'b', 'c']);
    expect(after.lines.map((line) => line.y)).toEqual(before.lines.map((line) => line.y));
  });

  it('gives things with no aisle a heading only when others have one', () => {
    expect(outline([todo('a'), todo('b')])).toEqual(['a', 'b']);
    expect(outline([todo('a', 'Dairy'), todo('b')])).toContain(`${LOOSE.toUpperCase()} 1/1`);
    expect(outline([got('a')], { tab: 'done' })).toEqual(['a']);
  });

  it('says that is the lot once the last strike has settled', () => {
    expect(outline([got('a', 'Dairy')], { fresh: new Set(['a']), held: ['a'] })).not.toContain('[lot]');
    expect(outline([got('a', 'Dairy')])).toContain('[lot]');
    expect(outline([got('a', 'Dairy')], { tab: 'done' })).not.toContain('[lot]');
    expect(outline([])).toEqual([]);
  });

  it('puts the count of a long aisle under its name when the writing is large, and only then', () => {
    const items = [todo('a', 'Fruit and vegetables'), todo('b', 'Bakery')];
    const heads = (large: boolean) => page(items, { pen: { ...pen, large } }).lines.flatMap((line) => (line.kind === 'heading' ? [line.h / pen.line] : []));
    expect(heads(false)).toEqual([1, 1]);
    expect(heads(true)).toEqual([2, 1]);
  });

  it('puts everything on whole ruled lines and inside the sheet', () => {
    const long = 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label';
    const items = Array.from({ length: 200 }, (_, at) =>
      ({ ...(at % 3 ? todo : got)(`i${at}`, at % 7 ? `Aisle ${at % 5}` : undefined), title: at % 11 ? `Thing ${at}` : long, facts: { qty: at } }));
    const { lines, height } = page(items, { missed: new Set(items.map(({ id }) => id)) });
    let y = 0;
    for (const line of lines) {
      expect(line.y).toBe(y);
      expect(line.h % pen.line).toBe(0);
      if (line.kind === 'item') {
        for (const width of line.widths) expect(width).toBeLessThanOrEqual(pen.width);
        for (const note of line.notes) expect(note.x + note.width).toBeLessThanOrEqual(pen.width);
      }
      y += line.h;
    }
    expect(height).toBe(y);
    expect(new Set(lines.map((line) => line.key)).size).toBe(lines.length);
  });

  it('knows how far tidying up above the screen would move it', () => {
    const before = page([todo('a', 'Dairy'), todo('b', 'Dairy'), todo('c', 'Dairy')]);
    const after = page([todo('b', 'Dairy'), todo('c', 'Dairy')]);
    expect(shiftAt(before, after, 84)).toBe(-42);
    expect(shiftAt(before, after, 0)).toBe(0);
  });
});

test('details say only what the item says', () => {
  expect(detailOf(todo('a'))).toBe('');
  expect(detailOf(todo('a', 'x', { facts: { qty: '6' } }))).toBe('× 6');
  expect(detailOf(todo('a', 'x', { facts: { qty: '500 g' }, subtitle: 'the big pot' }))).toBe('500 g, the big pot');
});

test('lines break between words, and only a word too long for the sheet is cut', () => {
  expect(breakLines('oat milk', 29, 250, 3)).toEqual(['oat milk']);
  const rows = breakLines('one two three four five six seven eight nine ten eleven twelve', 29, 120, 2);
  expect(rows).toHaveLength(2);
  expect(rows[1].endsWith('…')).toBe(true);
  expect(widthOf(trimTo('Donaudampfschifffahrtsgesellschaft', 29, 100), 29)).toBeLessThanOrEqual(100);
});

test('a biro line is the same for one seed and different for every other', () => {
  expect(strikePath(120, 7)).toBe(strikePath(120, 7));
  expect(new Set(Array.from({ length: 50 }, (_, seed) => strikePath(120, seed))).size).toBe(50);
  for (const d of [strikePath(3, 1), strikePath(120, 2, true), ringPath(90, 40, 3)]) expect(d).not.toMatch(/NaN|Infinity/);
});

test('something put back while strikes are settling goes to its own place', () => {
  expect(joinOrder(['a', 'c', 'd'], ['a', 'b', 'd'])).toEqual(['a', 'c', 'b', 'd']);
  expect(joinOrder(['a', 'b'], ['a', 'b', 'new'])).toEqual(['a', 'b', 'new']);
});
