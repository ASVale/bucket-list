/* eslint-disable @typescript-eslint/no-require-imports -- mocks */
import type { ItemView } from '@/core';
import { collection } from '@/data/sample/grounds';

import { measure } from '../metrics';
import { ACROSS, KINDS, letter, lookOf, weave } from '../pattern';
import { beenRows, standings, toGoRows, type WallRow } from '../rows';
import { fitted } from '../Tag';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('react-native-reanimated', () => require('../../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../../testing').drawsNothing());
jest.mock('@/forms/shared/haptics', () => ({ haptic: {} }));

const words = {
  shortlist: 's', rest: 'r', restNote: '', how: 'Like so.', empty: '', noneDone: '',
  noneHere: () => '', bare: () => '', hung: () => '',
};
/** Every fourth one been to, the first five of the others shortlisted. */
const league = (count: number): ItemView[] =>
  Array.from({ length: count }, (_, at) => ({
    id: `g${at}`, title: `Town ${at}`, group: at % 11 === 10 ? undefined : `Division ${at % 4}`, status: at % 4 === 0 ? 'done' : 'todo',
    ...(at % 4 && at < 7 ? { shortlisted: true } : {}),
  }) as ItemView);
const SIZES = [[320, 568, 1], [393, 852, 1], [760, 1180, 1], [1180, 820, 1], [320, 640, 1.35], [393, 852, 1.35], [1180, 820, 1.35]] as const;
const on = (rows: WallRow[]) => rows.flatMap((row) => (row.kind === 'held' ? [row.item.id] : 'items' in row ? row.items.map(({ id }) => id) : []));

describe.each(SIZES)('the wall at %d by %d, words at %d', (width, height, grown) => {
  const m = measure(width, height, { top: 47, bottom: 20 }, grown);
  const items = league(200);
  const groups = standings(items, items);
  const todo = items.filter(({ status }) => status === 'todo');
  const given = { shortlist: todo.filter((one) => one.shortlisted), rest: todo.filter((one) => !one.shortlisted), next: todo[0], total: 200 };

  it('has a hook for every one, once', () => {
    const base = { m, words, groups, only: null, deep: 600 };
    expect(on(toGoRows(base, given)).sort()).toEqual(todo.map(({ id }) => id).sort());
    expect(on(beenRows(base, items.filter(({ status }) => status === 'done')))).toHaveLength(50);
  });

  it('shows one division and nothing else', () => {
    const only = 'Division 2';
    const ids = on(toGoRows({ m, words, groups, only, deep: 600 }, given));
    expect(ids.sort()).toEqual(todo.filter(({ group }) => group === only).map(({ id }) => id).sort());
  });

  it('says how to fill an empty shortlist, on a set and nowhere else', () => {
    const none = { shortlist: [], rest: todo, next: todo[0], total: 200 };
    const kinds = (keeps: boolean) => toGoRows({ m, words, groups, only: null, deep: 600 }, { ...none, keeps }).map(({ kind }) => kind);
    expect(kinds(true)).toContain('invite');
    expect(kinds(false)).not.toContain('invite');
  });

  it('hangs everything inside the wall, a finger wide or more', () => {
    for (const { across, cell } of [m.big, m.small, m.scarf]) {
      expect(cell).toBeGreaterThanOrEqual(44);
      expect(across * cell).toBeLessThanOrEqual(m.list.w);
    }
    expect(m.held.length).toBeLessThanOrEqual(m.list.w);
  });

  it('says where every row is', () => {
    const rows = toGoRows({ m, words, groups, only: null, deep: 600 }, given);
    rows.slice(1).forEach((row, at) => expect(row.top).toBe(rows[at].top + rows[at].h));
    expect(new Set(rows.map(({ key }) => key)).size).toBe(rows.length);
  });
});

it('gives larger words larger tags, and fewer of them across', () => {
  const [usual, large] = [1, 1.35].map((grown) => measure(393, 852, { top: 47, bottom: 20 }, grown));
  for (const kind of ['big', 'small'] as const) {
    expect(large[kind].h).toBeGreaterThanOrEqual(Math.floor(usual[kind].h * 1.35));
    expect(large[kind].w).toBeGreaterThan(usual[kind].w * 1.2);
    expect(large[kind].across).toBeLessThan(usual[kind].across);
  }
});

describe('the wool', () => {
  const clubs = collection.items.map((item) => ({ ...item, status: 'todo' }) as ItemView);

  it('never puts one pattern next to itself, and uses all of them', () => {
    const kinds = clubs.map((item, at) => lookOf(item, at).kind);
    kinds.slice(1).forEach((kind, at) => expect(kind).not.toBe(kinds[at]));
    expect(new Set(kinds).size).toBe(KINDS.length);
  });

  it('knits nothing off the edge, and leaves room for the name', () => {
    clubs.forEach((item, at) => {
      for (const rows of [150, 200, 330]) {
        const { blocks, from, to } = weave(lookOf(item, at), rows, 20);
        expect(to - from).toBeGreaterThan(rows * 0.25);
        blocks.forEach(({ x, y, w, h }) => {
          expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
          expect(x + w).toBeLessThanOrEqual(ACROSS);
          expect(y + h).toBeLessThanOrEqual(rows);
        });
      }
    });
  });

  it('gets any name on, however long', () => {
    const widthOf = (text: string, cap: number) => text.length * cap * 0.6;
    for (const name of ['Bury', 'Wolverhampton Wanderers', 'x'.repeat(300), 'the longest name in all of the football leagues put together']) {
      const { lines, cap } = letter(name, 120, widthOf, 22);
      expect(lines.length).toBeLessThanOrEqual(2);
      lines.forEach((line) => expect(widthOf(line, cap)).toBeLessThanOrEqual(120));
    }
  });
});

it('writes smaller sooner than cut a ground short', () => {
  expect(fitted('Anfield', 70, 17, 2, 0.43, 11.5)).toBe(17);
  expect(fitted('Hill Dickinson Stadium', 70, 17, 2, 0.43, 11.5)).toBeLessThan(17);
});
