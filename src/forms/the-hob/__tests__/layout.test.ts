import type { ItemView } from '@/core';

import { answerRoom, layoutHob } from '../layout';
import { doneRows, placeRows, toDoRows, type HobRow } from '../rows';
import { wordsOn } from '../wording';

const collection = { title: 'Our kitchen', topic: 'recipe', wording: { todo: 'to try', done: 'cooked', noun: 'recipe', nouns: 'recipes' } } as unknown as Parameters<typeof wordsOn>[0];
const words = wordsOn(collection);
const items = (count: number, from = 1) =>
  Array.from({ length: count }, (_, i) => ({ id: `i${i + from}`, title: `Dish ${i + from}`, status: 'todo', rank: i + from }) as unknown as ItemView);
const shown = (rows: HobRow[]) => rows.flatMap((row) => (row.kind === 'dish' ? [row.item.id] : row.kind === 'plates' ? row.items.map(({ id }) => id) : []));

const SIZES: [string, number, number, number][] = [
  ['small phone', 320, 568, 1], ['phone', 393, 852, 1], ['phone, large type', 393, 852, 1.6], ['tablet standing', 620, 1180, 1], ['tablet lying', 760, 820, 1],
  ['small phone, large type', 320, 640, 1.35], ['tablet standing, large type', 620, 1180, 1.35], ['tablet lying, large type', 1180, 820, 1.35],
];

describe('where everything goes', () => {
  it.each(SIZES)('fits a %s', (_, width, height, type) => {
    for (const sorted of [true, false]) {
      const layout = layoutHob(width, height, { top: 0, bottom: 0 }, type, sorted);
      for (const box of [layout.list, layout.wall.signs, ...(layout.wide ? [layout.hob] : []), ...(layout.larder ? [layout.larder] : [])]) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(width);
        expect(box.y + box.h).toBeLessThanOrEqual(height);
      }
      // A finger's height, and three lines or more of the list in sight.
      expect(layout.wall.signs.h).toBeGreaterThanOrEqual(44);
      expect(layout.row).toBeGreaterThanOrEqual(50);
      expect(layout.list.h).toBeGreaterThan(layout.row * 3);
      expect(layout.rack.plate).toBeLessThan(layout.list.w / layout.rack.columns);
      expect(layout.rack.plate).toBeLessThan(layout.rack.board);
      // The tiles go on from shelf to shelf.
      expect(layout.rack.row % 62).toBe(0);
    }
  });

  it('keeps the hob and the jars out on a tablet, and off each other', () => {
    for (const [width, height] of [[620, 1180], [760, 820]]) {
      const { hob, larder, list, wide } = layoutHob(width, height, { top: 0, bottom: 0 });
      expect(wide).toBe(true);
      const apart = (a: typeof list, b: typeof list) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(larder).not.toBeNull();
      expect(apart(hob, larder!)).toBe(true);
      expect(apart(hob, list)).toBe(true);
      expect(apart(larder!, list)).toBe(true);
    }
  });

  it('makes room for the answers to a pick only where the hob has none', () => {
    expect(answerRoom(layoutHob(393, 852, { top: 0, bottom: 0 }), 0)).toBe(0);
    expect(answerRoom(layoutHob(393, 852, { top: 0, bottom: 0 }), 4)).toBeGreaterThan(92);
    expect(answerRoom(layoutHob(620, 1180, { top: 0, bottom: 0 }), 4)).toBe(0);
  });
});

describe('the lines of the list', () => {
  const none: ReadonlySet<string> = new Set();
  it('has every dish on it once, in order', () => {
    for (const count of [0, 1, 2, 3, 4, 40]) {
      const upcoming = items(count);
      const rows = toDoRows({ big: true, upcoming, unknown: [], rest: none, asked: null, total: count + 1, words });
      expect(shown(rows)).toEqual(upcoming.map(({ id }) => id));
    }
  });

  it('puts three on the hob, says how many rings are free, and the rest on boards', () => {
    const at = (count: number) => toDoRows({ big: true, upcoming: items(count), unknown: [], rest: none, asked: null, total: count + 1, words });
    expect(at(5).filter((row) => row.kind === 'dish' && row.on === 'hob')).toHaveLength(3);
    expect(at(5).some(({ kind }) => kind === 'spare')).toBe(false);
    expect(at(1).find(({ kind }) => kind === 'spare')).toMatchObject({ free: 2 });
  });

  it('sets aside, at the end and under its own heading, what nobody has written up', () => {
    const rows = toDoRows({ big: true, upcoming: items(2), unknown: items(2, 8), rest: none, asked: { fits: 3 }, total: 13, words });
    expect(shown(rows)).toEqual(['i1', 'i2', 'i8', 'i9']);
    expect(rows.find(({ key }) => key === 'unknown')).toMatchObject({ text: 'No recipe written yet' });
    expect(rows.at(-1)).toMatchObject({ text: '3 of 13 fit' });
  });

  it('keeps the rest of a ready-made set apart from the shortlist', () => {
    const rows = toDoRows({ big: true, upcoming: items(6), unknown: [], rest: new Set(['i5', 'i6']), asked: null, total: 7, words });
    const head = rows.findIndex(({ key }) => key === 'rest');
    expect(shown(rows.slice(0, head))).toEqual(['i1', 'i2', 'i3', 'i4']);
    expect(shown(rows.slice(head))).toEqual(['i5', 'i6']);
  });

  it('has every plate in the rack', () => {
    const fits = items(10);
    const rows = doneRows({ big: false, fits, unknown: items(1, 20), asked: true, total: 11, columns: 3, words });
    expect(shown(rows)).toEqual([...fits.map(({ id }) => id), 'i20']);
  });

  it('knows where each line is', () => {
    const layout = layoutHob(393, 852, { top: 0, bottom: 0 });
    const places = placeRows(toDoRows({ big: true, upcoming: items(9), unknown: [], rest: none, asked: null, total: 10, words }), layout, 0);
    places.forEach(({ offset }, at) => expect(offset).toBe(at === 0 ? 0 : places[at - 1].offset + places[at - 1].length));
  });
});
