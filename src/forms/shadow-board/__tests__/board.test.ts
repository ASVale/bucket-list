import type { ItemView } from '@/core';

import type { BoardPage, BoardSlot } from '../../engines/board';
import { dueTag } from '../dueTag';
import { canStencil, evenWidth, fitLines, fitStencil, labelWidth, linesFor, stencilWidth } from '../lettering';
import { measure, placeInSlot } from '../metrics';
import { rockAt, trembleAt } from '../motion';
import { BATTEN, buildRows, stackRows } from '../rows';

const rooms = (columns: number, ...counts: [title: string | null, count: number][]): BoardPage[] => {
  let index = 0;
  return counts.flatMap(([title, count]) => {
    const parts = Math.max(1, Math.ceil(count / columns));
    return Array.from({ length: parts }, (_, part) => {
      const size = Math.min(columns, count - part * columns);
      const slots = Array.from({ length: size }, () => ({ id: `job-${index}`, index: index++ }) as unknown as BoardSlot);
      return { section: { title, got: 0, total: count, complete: false }, part: part + 1, parts, slots } as unknown as BoardPage;
    });
  });
};
const sizes = { columns: 3, side: 10, usable: 300, rowHeight: 100, headHeight: 30, lead: 8 };

describe('buildRows', () => {
  test('keeps every job once, in order, inside the margins', () => {
    const rows = buildRows(rooms(3, ['Bath', 2], ['Hall', 1], ['Loft', 7], ['Shed', 3]), sizes);
    const slots = rows.flatMap((row) => row.slots);
    expect(slots.map(({ slot }) => slot.id)).toEqual(Array.from({ length: 13 }, (_, i) => `job-${i}`));
    for (const { x, w } of slots) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x + w).toBeLessThanOrEqual(310.001);
    }
  });

  test('small whole rooms share a row, and the rows stack without gaps', () => {
    const rows = buildRows(rooms(3, ['Bath', 2], ['Hall', 1], ['Loft', 4]), sizes);
    expect(rows[0].signs.map(({ title }) => title)).toEqual(['Bath', 'Hall']);
    expect(rows[1].signs.map(({ title }) => title)).toEqual(['Loft']);
    expect(rows[2].signs).toEqual([]);
    expect(rows[0].top).toBe(8);
    for (let i = 1; i < rows.length; i++) expect(rows[i].top).toBe(rows[i - 1].top + rows[i - 1].height);
    expect(rows[2].height).toBe(100);
  });

  test('no signs when no job has a room; a heading for the rest when only some have', () => {
    expect(buildRows(rooms(3, [null, 5]), sizes).flatMap((row) => row.signs)).toEqual([]);
    const mixed = buildRows(rooms(3, ['Bath', 3], [null, 2]), sizes);
    expect(mixed[1].signs[0].title).toBe('Odd jobs');
  });

  test('a single job has the whole width', () => {
    expect(buildRows(rooms(1, ['Bath', 1]), { ...sizes, columns: 1 })[0].slots[0].w).toBe(300);
  });

  test('nothing for an empty board', () => {
    expect(buildRows([], sizes)).toEqual([]);
  });
});

describe('stackRows', () => {
  test('hangs everything else below a batten, with no gap and nothing lost', () => {
    const rows = stackRows([{ says: '', pages: rooms(3, ['Bath', 2], ['Hall', 4]) }, { says: 'The rest', pages: rooms(3, ['Loft', 7]) }], sizes);
    expect(rows.flatMap((row) => row.slots)).toHaveLength(13);
    expect(rows.filter(({ batten }) => batten).map(({ batten, height }) => [batten, height])).toEqual([['The rest', BATTEN]]);
    rows.forEach((row, i) => {
      expect(row.index).toBe(i);
      if (i) expect(row.top).toBe(rows[i - 1].top + rows[i - 1].height);
    });
  });

  test('has no batten over a lot that is all there is', () => {
    expect(stackRows([{ says: '', pages: [] }, { says: 'The rest', pages: rooms(3, ['Loft', 7]) }], sizes).some(({ batten }) => batten)).toBe(false);
  });
});

describe('dueTag', () => {
  const now = new Date(2026, 11, 29, 12, 0);
  const tag = (dueOn?: string, dueAt?: string, status: ItemView['status'] = 'todo') =>
    dueTag({ status, dueOn, dueAt } as ItemView, now);

  test.each([
    ['2026-12-21', 'late', '8', 'days'],
    ['2026-12-28', 'late', '1', 'day'],
    ['2026-12-29', 'soon', 'Today', ''],
    ['2027-01-03', 'soon', '3', 'Jan'],
    ['2027-02-14', 'later', '14', 'Feb'],
    ['2028-02-01', 'later', 'Feb', '2028'],
  ])('%s is %s: %s %s', (on, tone, big, foot) => {
    expect(tag(on)).toMatchObject({ tone, big, foot });
  });

  test('nothing hangs from a job that is done or has no date', () => {
    expect(tag()).toBeNull();
    expect(tag('2026-12-21', undefined, 'done')).toBeNull();
  });

  test('a time that has gone by today is late', () => {
    expect(tag('2026-12-29', '09:00')).toMatchObject({ tone: 'late', big: 'Now' });
  });
});

describe('sizes', () => {
  test.each([[320, 568], [393, 852], [505, 1180], [820, 1180]])('%dx%d: everything in a slot stays in it', (width, height) => {
    for (const dated of [false, true]) {
      for (const total of [1, 22, 200]) {
        const m = measure(width, height, { top: 0, bottom: 0 }, { total, dated });
        const w = m.usable / m.columns;
        const { toolX, tagX, labelX, labelW } = placeInSlot(m, w, dated);
        expect(toolX).toBeGreaterThanOrEqual(0);
        expect(toolX + m.tool.w).toBeLessThanOrEqual(labelX);
        if (dated) expect(tagX + m.tag.w).toBeLessThanOrEqual(w);
        expect(labelX + labelW).toBeLessThanOrEqual(w);
        expect(Math.max(m.tool.y + m.tool.h, m.label.y + m.label.h)).toBeLessThanOrEqual(m.rowHeight);
      }
    }
  });

  test('writing shrinks before it is cut, and never too small to read', () => {
    expect(linesFor('Fix the dripping bath tap', labelWidth('Fix the dripping'))).toBe(2);
    const room = { width: 110, height: 36, size: 16 };
    expect(fitLines('Fix it', room)).toEqual({ size: 16, lines: 2 });
    expect(fitLines('Take the whole kitchen floor up and lay it again '.repeat(3), room).size).toBeCloseTo(13.76);
  });
});

describe('linesFor', () => {
  test('breaks after a hyphen, as the page does', () => {
    expect(linesFor('Jet-wash', labelWidth('Jet-was'))).toBe(2);
    expect(linesFor('Jet-wash the patio', labelWidth('Jet-wash the patio'))).toBe(1);
  });
});

describe('evenWidth', () => {
  test('leaves no word alone on the last line, and never adds a line', () => {
    const title = 'Put up the bedroom curtain rail';
    const width = evenWidth(title, 20, 180, 3);
    expect(width).toBeLessThan(180);
    expect(linesFor(title, width / 20)).toBe(linesFor(title, 180 / 20));
  });
  test('never sets a line narrower than its longest word', () => {
    const width = evenWidth('Oil the wooden worktop', 24, 100, 3);
    expect(width).toBeGreaterThan(labelWidth('worktop') * 24);
  });
  test('gives one line, or a title that is cut short, all the room', () => {
    expect(evenWidth('Fix it', 20, 180, 3)).toBe(180);
    expect(evenWidth('Take the whole kitchen floor up '.repeat(4), 20, 100, 2)).toBe(100);
  });
});

describe('stencil', () => {
  test('sets English capitals and leaves other alphabets to the font', () => {
    expect(canStencil('Jobs around the house')).toBe(true);
    expect(canStencil('家の仕事')).toBe(false);
  });
  test('breaks in two rather than shrink away', () => {
    const fit = fitStencil('Jobs around the house and the garden', { width: 150, max: 19, min: 6, maxLines: 2, twoLineMax: 12 });
    expect(fit?.lines).toHaveLength(2);
    expect((stencilWidth(fit!.lines[0]) * fit!.size) / 0.703).toBeLessThanOrEqual(150);
  });
  test('stays on one line when two would gain little', () => {
    expect(fitStencil('Jobs around the house', { width: 234, max: 19, min: 6, maxLines: 2, twoLineMax: 11.6 })?.lines).toHaveLength(1);
  });
});

describe('motion', () => {
  test('a hung tool starts at its kick and ends dead still', () => {
    expect(rockAt(0, 15)).toBe(15);
    expect(rockAt(1, 15)).toBeCloseTo(0);
    expect(trembleAt(0, 50, 20)).toBe(0);
    expect(trembleAt(1, 50, 20)).toBe(0);
  });
});
