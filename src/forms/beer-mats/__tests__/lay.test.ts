import type { ItemView } from '@/core';

import type { BoardSection, BoardSlot } from '../../engines/board';
import { layBar, rowsOf } from '../lay';
import { measure } from '../metrics';
import { flipped, lotsOf, type Fresh } from '../useLots';

const words = { shortlist: 'the shortlist', others: 'everywhere else' };
const NONE: Fresh = new Map();

/** `count` pubs in five parts of town: every third one been to, the first four of the others shortlisted. */
function town(count: number): BoardSection[] {
  let rank = 0;
  const slots = Array.from({ length: count }, (_, index): BoardSlot => {
    const got = index % 3 === 0;
    if (!got) rank += 1;
    const item = {
      id: `pub-${index}`, title: `Pub ${index}`, group: `Area ${index % 5}`, status: got ? 'done' : 'todo',
      ...(got ? { doneAt: `2026-01-${String((index % 28) + 1).padStart(2, '0')}` } : { rank, ...(rank <= 4 && { shortlisted: true }) }),
    } as ItemView;
    return { id: item.id, item, index, position: index + 1, got, isNext: rank === 1 && !got, isExtra: false, sectionIndex: index % 5 };
  });
  return [0, 1, 2, 3, 4].map((index) => {
    const own = slots.filter(({ sectionIndex }) => sectionIndex === index);
    const got = own.filter((slot) => slot.got).length;
    return { index, title: `Area ${index}`, slots: own, got, total: own.length, complete: got === own.length };
  });
}

const SIZES = [[320, 568], [393, 852], [620, 1180], [760, 820]] as const;

describe('the bar', () => {
  test.each(SIZES)('has every one of 200 mats on it, on one tab or the other, inside the edges (%ix%i)', (width, height) => {
    const sections = town(200);
    const m = measure(width, height, { top: 0, bottom: 0 });
    const laid = (['todo', 'done'] as const).map((tab) => layBar(lotsOf({ sections }, tab, NONE, words), m, 6));
    const mats = laid.flatMap(({ rows }) => rows.flatMap((row) => row.mats));
    expect(new Set(mats.map(({ slot }) => slot.id)).size).toBe(200);
    expect(mats).toHaveLength(200);
    for (const { rect } of mats) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.size).toBeLessThanOrEqual(width);
    }
    for (const { rows, end } of laid) {
      // The list works from heights alone, so they have to add up.
      let top = 6;
      for (const row of rows) {
        expect(row.top).toBeCloseTo(top);
        for (const { rect } of row.mats) {
          expect(rect.y).toBeGreaterThanOrEqual(row.top);
          expect(rect.y + rect.size).toBeLessThanOrEqual(row.top + row.height);
        }
        top += row.height;
      }
      expect(end).toBeCloseTo(top);
    }
  });

  test('a short phone still shows at least two rows of mats', () => {
    const m = measure(320, 568, { top: 0, bottom: 0 });
    expect(m.stage.h / (m.mat * 1.13)).toBeGreaterThan(2);
  });
});

describe('the lots', () => {
  test('to do: the shortlist in its own order, then the rest by area', () => {
    const lots = lotsOf({ sections: town(30) }, 'todo', NONE, words);
    expect(lots[0]).toMatchObject({ title: 'the shortlist', hand: 'chalk', tally: '4' });
    expect(lots[0].slots.map(({ item }) => item.rank)).toEqual([1, 2, 3, 4]);
    expect(lots[1]).toMatchObject({ before: 'everywhere else', hand: 'brass' });
    expect(lots.slice(1).every(({ slots }) => slots.every(({ item }) => !item.shortlisted))).toBe(true);
  });

  test('a list with no shortlist of its own is one lot, by area, with nothing chalked over it', () => {
    const sections = town(30).map((section) => ({ ...section, slots: section.slots.map((slot) => ({ ...slot, item: { ...slot.item, shortlisted: slot.got ? undefined : (true as const) } })) }));
    const lots = lotsOf({ sections }, 'todo', NONE, words);
    expect(lots).toHaveLength(5);
    expect(lots.every(({ hand, before }) => hand === 'brass' && !before)).toBe(true);
  });

  test('done: the last been to comes first, and going back counts', () => {
    const sections = town(60);
    const last = sections[0].slots.findLast(({ got }) => got)!;
    last.item = { ...last.item, visits: [{ at: '2026-06-01' }] } as ItemView;
    expect(lotsOf({ sections }, 'done', NONE, words)[0].slots[0].id).toBe(last.id);
  });

  test('a mat just flipped stays where it was', () => {
    const before = town(30);
    const short = lotsOf({ sections: before }, 'todo', NONE, words)[0].slots;
    const second = short[1];
    const fresh = flipped(NONE, second);
    const after = before.map((section) => ({
      ...section,
      slots: section.slots.map((slot) => {
        if (slot.id === second.id) return { ...slot, got: true, item: { ...slot.item, status: 'done', rank: undefined, shortlisted: undefined } as ItemView };
        return slot.item.rank && slot.item.rank > 2 ? { ...slot, item: { ...slot.item, rank: slot.item.rank - 1 } } : slot;
      }),
    }));
    expect(lotsOf({ sections: after }, 'todo', fresh, words)[0].slots.map(({ id }) => id)).toEqual(short.map(({ id }) => id));
    expect(lotsOf({ sections: after }, 'todo', fresh, words)[0].tally).toBe('3');
  });
});

it.each([[320, 640], [393, 852], [820, 1180]])('has bigger mats, and fewer across, for bigger words at %i by %i', (width, height) => {
  const [usual, bigger] = [1, 1.35].map((grown) => measure(width, height, { top: 24, bottom: 20 }, {}, grown));
  expect(bigger.mat).toBeGreaterThanOrEqual(Math.floor(usual.mat * 1.3));
  expect(bigger.columns * bigger.mat).toBeLessThanOrEqual(width);
  expect(bigger.stage.h).toBeGreaterThan(bigger.mat);
});

test('never leaves one mat by itself under a full row', () => {
  expect(rowsOf(4, 3)).toEqual([2, 2]);
  expect(rowsOf(7, 3)).toEqual([3, 2, 2]);
  expect(rowsOf(9, 4)).toEqual([4, 3, 2]);
  expect([rowsOf(1, 3), rowsOf(5, 3), rowsOf(6, 3)]).toEqual([[1], [3, 2], [3, 3]]);
});
