import type { ItemView } from '@/core';

import { layoutOf } from '../metrics';
import { doneRows, offsetsOf, rowHeight, shortName, todoRows } from '../rows';

const ROW = { head: rowHeight('head'), link: rowHeight('link'), items: rowHeight('items') };

const item = (id: string, group: string, more: Partial<ItemView> = {}): ItemView =>
  ({ id, title: id, group, status: 'todo', position: 0, ...more }) as ItemView;
const words = { shortlist: 'The shortlist', rest: 'Still under the leaf', noShortlist: 'Nowhere shortlisted.', todo: 'to visit' };

const japan = item('japan', 'Asia', { shortlisted: true });
const peru = item('peru', 'South America', { shortlisted: true });
const chad = item('chad', 'Africa');
const mali = item('mali', 'Africa');
const laos = item('laos', 'Asia');
const france = item('france', 'Europe', { status: 'done', doneAt: '2024-07-03T15:00:00.000Z' });
const spain = item('spain', 'Europe', { status: 'done', doneAt: '2025-02-01T15:00:00.000Z' });
const malta = item('malta', 'Europe', { status: 'done' });
// In the order the list has its continents.
const all = [chad, mali, japan, laos, france, spain, malta, peru];

const idsOf = (rows: ReturnType<typeof doneRows>) => rows.flatMap((row) => (row.kind === 'items' ? row.items.map((one) => one.id) : []));

describe('the to-visit tab', () => {
  it('puts the shortlist first, then everything else under its continent, more quietly', () => {
    const { rows, sections } = todoRows({ shortlist: [japan, peru], rest: [chad, mali, laos], items: all, columns: 1, words, keepsShortlist: true });
    expect(rows.map((row) => (row.kind === 'head' ? `# ${row.title}` : row.kind === 'items' ? row.items.map((one) => one.id).join('+') : row.kind))).toEqual([
      '# The shortlist', 'japan', 'peru', '# Africa', 'chad', 'mali', '# Asia', 'laos',
    ]);
    expect(rows.filter((row) => row.kind === 'items').map((row) => row.kind === 'items' && row.quiet)).toEqual([false, false, true, true, true]);
    const africa = sections.find((section) => section.title === 'Africa')!;
    expect(africa).toMatchObject({ short: 'AFR', done: 0, total: 2, at: 3 });
    expect(sections.find((section) => section.title === 'Europe')).toMatchObject({ done: 3, total: 3, at: -1 });
  });

  it('draws no second part when there is no rest', () => {
    const { rows } = todoRows({ shortlist: [japan, peru], rest: [], items: [japan, peru], columns: 1, words, keepsShortlist: true });
    expect(rows.filter((row) => row.kind === 'head')).toHaveLength(1);
  });

  it('says how to fill an empty shortlist, on a list that keeps one', () => {
    const kept = todoRows({ shortlist: [], rest: [chad], items: [chad], columns: 1, words, keepsShortlist: true }).rows;
    expect(kept.map((row) => row.kind)).toEqual(['head', 'note', 'head', 'items']);
    const plain = todoRows({ shortlist: [], rest: [chad], items: [chad], columns: 1, words, keepsShortlist: false }).rows;
    expect(plain.some((row) => row.kind === 'note')).toBe(false);
  });

  it('leaves nothing out, however many there are and however many abreast', () => {
    const many = Array.from({ length: 195 }, (_, index) => item(`c${index}`, ['Africa', 'Asia', 'Europe'][index % 3]));
    for (const columns of [1, 2, 3]) {
      const { rows } = todoRows({ shortlist: many.slice(0, 4), rest: many.slice(4), items: many, columns, words, keepsShortlist: true });
      expect(new Set(idsOf(rows)).size).toBe(195);
      expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
    }
  });
});

describe('the visited tab', () => {
  it('goes by year, with the undated last and the way to the timeline first', () => {
    const rows = doneRows({ done: [spain, malta, france], columns: 1, link: true });
    expect(rows.map((row) => (row.kind === 'head' ? row.title : row.kind === 'items' ? row.items[0].id : row.kind))).toEqual([
      'link', '2025', 'spain', '2024', 'france', 'Some time or other', 'malta',
    ]);
  });

  it('needs no heading for a single year, and no link with nothing done', () => {
    expect(doneRows({ done: [spain], columns: 1, link: false }).map((row) => row.kind)).toEqual(['items']);
    expect(doneRows({ done: [], columns: 1, link: true })).toEqual([]);
  });
});

it('knows where every row starts', () => {
  const rows = doneRows({ done: [spain, france], columns: 1, link: true });
  expect(offsetsOf(rows)).toEqual([0, ROW.link, ROW.link + ROW.head, ROW.link + ROW.head + ROW.items, ROW.link + 2 * ROW.head + ROW.items, ROW.link + 2 * ROW.head + 2 * ROW.items]);
});

it('shortens a continent for the index', () => {
  expect(['North America', 'Oceania', 'Premier League', 'Éire & beyond'].map(shortName)).toEqual(['N.AM', 'OCE', 'PREM', 'ÉIRE']);
});

describe('the layout', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  it('is a drawer under the map on a phone, with buttons a thumb can find', () => {
    const phone = layoutOf({ width: 393, height: 852 }, { ...none, top: 47, bottom: 34 });
    expect(phone).toMatchObject({ kind: 'phone', columns: 1, panel: null });
    expect(phone.sheet!.peek).toBeLessThan(phone.sheet!.half);
    expect(phone.sheet!.half).toBeLessThan(phone.sheet!.full);
    expect(phone.sheet!.full).toBeLessThanOrEqual(852);
    expect(phone.card.width).toBeLessThanOrEqual(393 - 20);
  });

  it('fits the smallest phone', () => {
    const small = layoutOf({ width: 320, height: 568 }, none);
    expect(small.sheet!.half).toBeLessThan(568 - small.top - 120);
    expect(small.card.left).toBeGreaterThanOrEqual(0);
  });

  it('has two columns on an iPad standing up and a panel at the side on one lying down', () => {
    expect(layoutOf({ width: 820, height: 1180 }, none)).toMatchObject({ kind: 'tall', columns: 2 });
    const wide = layoutOf({ width: 1180, height: 820, column: { left: 0, width: 1100 } }, none);
    expect(wide).toMatchObject({ kind: 'wide', sheet: null });
    expect(wide.margin.left).toBeGreaterThan(wide.panel!.width);
    // The host's own tabs stand down the right from the top: the map's buttons sit
    // in the corner below them, and the card stops short of both.
    expect(wide.tabs).toBe(80);
    expect(wide.knobs.top).toBeGreaterThan(820 / 2);
    expect(wide.card.left + wide.card.width).toBeLessThanOrEqual(1180 - 10 - 44);
    // Standing up, the tabs are beside the map's buttons, not over them.
    const tall = layoutOf({ width: 820, height: 1180, column: { left: 0, width: 750 } }, none);
    expect(tall.knobs.right).toBeGreaterThanOrEqual(70);
  });
});
