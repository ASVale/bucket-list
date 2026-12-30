import type { ItemView } from '@/core';

import type { Row } from '../../engines/rows';
import { slipMetrics } from '../metrics';
import { backBy, imprint, lineOf, shelfMark, slipLines, typedWidth, wobble } from '../slip';

const item = (id: string, more: Partial<ItemView> = {}): ItemView => ({ id, title: id, status: 'todo', ...more });
const todo = (...ids: string[]): Row[] =>
  ids.map((id, index) => ({ id, item: item(id), status: index === 0 ? 'next' : 'queued', position: index + 1 }));
const done = (...ids: string[]): Row[] =>
  ids.map((id, index) => ({ id, item: item(id, { status: 'done' }), status: 'done', position: index + 1 }));
const keys = (lines: ReturnType<typeof slipLines>) => lines.filter((line) => line.kind === 'book').map((line) => line.key);

describe('slipLines', () => {
  test('runs oldest return first, then the book on loan, then the queue', () => {
    const lines = slipLines(todo('c', 'd'), done('b', 'a'), 0);
    expect(keys(lines)).toEqual(['a', 'b', 'c', 'd']);
    expect(lineOf('c', lines)).toBe(2);
    expect(lineOf('nope', lines)).toBe(-1);
    expect(lineOf(undefined, lines)).toBe(-1);
  });

  test('ticking the book on loan leaves every row where it was', () => {
    const before = keys(slipLines(todo('c', 'd'), done('b', 'a'), 0));
    const after = keys(slipLines(todo('d'), done('c', 'b', 'a'), 0));
    expect(after).toEqual(before);
  });

  test('fills the slip with unused lines, and always leaves a few', () => {
    expect(slipLines([], [], 8)).toHaveLength(8);
    expect(slipLines(todo('a'), [], 8)).toHaveLength(8);
    expect(slipLines(todo('a', 'b', 'c'), [], 1)).toHaveLength(6);
  });

  test('is struck "all returned" only when everything is', () => {
    const struck = (lines: ReturnType<typeof slipLines>) => lines.some((line) => line.kind === 'finished');
    expect(struck(slipLines([], done('a'), 0))).toBe(true);
    expect(struck(slipLines([], [], 9))).toBe(false);
    expect(struck(slipLines(todo('b'), done('a'), 9))).toBe(false);
  });
});

describe('backBy', () => {
  test('pencils in the day, or the time when it is today', () => {
    expect(backBy(item('a', { dueOn: '2027-01-03', due: 'soon' }))).toEqual({ text: 'back by 3 Jan', late: false });
    expect(backBy(item('a', { dueOn: '2027-01-03', due: 'today' }))?.text).toBe('back today');
    expect(backBy(item('a', { dueOn: '2027-01-03', dueAt: '18:00', due: 'today' }))?.text).toBe('back by 18:00');
    expect(backBy(item('a', { dueOn: '2027-01-03', due: 'overdue' }))).toEqual({ text: 'was due 3 Jan', late: true });
  });

  test('says nothing without a date, or once it is back', () => {
    expect(backBy(item('a'))).toBeNull();
    expect(backBy(item('a', { dueOn: 'rubbish' }))).toBeNull();
    expect(backBy(item('a', { dueOn: '2027-01-03', status: 'done' }))).toBeNull();
  });
});

test('shelf marks and imprints cope with what is missing', () => {
  expect(shelfMark(item('a', { subtitle: 'George Eliot' }))).toBe('ELI');
  expect(shelfMark(item('a', { title: 'The Hobbit' }))).toBe('HOB');
  expect(imprint(item('a', { facts: { year: 1871, pages: 880 } }))).toBe('1871, 880 pages');
  expect(imprint(item('a', { facts: { year: 1871 } }))).toBe('1871');
  expect(imprint(item('a'))).toBe('');
});

test('a row is always crooked in the same way, and within bounds', () => {
  for (const id of ['middlemarch', 'dune-novel', '', 'x']) {
    expect(wobble(id, 1)).toBe(wobble(id, 1));
    expect(Math.abs(wobble(id, 2))).toBeLessThanOrEqual(1);
  }
});

describe('slipMetrics', () => {
  test.each([[320, 568], [393, 852], [430, 932], [520, 1180], [520, 820]])('%s by %s fits together', (width, height) => {
    const m = slipMetrics(width, height, { top: 20, bottom: 20 }, 2);
    expect(m.columns.title + m.columns.returned + m.columns.mark).toBe(m.slip.width);
    expect(m.slip.top + m.listTop + m.listHeight).toBeCloseTo(m.pocket.top, 0);
    // The book on loan and a line either side are always in sight.
    expect(m.listHeight / m.rowHeight).toBeGreaterThan(3);
    expect(m.lead).toBeLessThan(m.listHeight / m.rowHeight - 1);
    expect(m.card.rise).toBeLessThan(m.pocket.top);
  });
});

describe('typedWidth', () => {
  // Measured in Special Elite. Guessing short would cut a title off.
  test.each([
    ['And Then There Were None', 24 * 0.538],
    ['Pride and Prejudice', 19 * 0.538],
    ['Books to read', 13 * 0.529],
  ])('allows at least the real width of %s, and little more', (title, real) => {
    expect(typedWidth(title)).toBeGreaterThanOrEqual(real);
    expect(typedWidth(title)).toBeLessThan(real * 1.12);
  });
});
