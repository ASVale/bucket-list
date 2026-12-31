import type { ItemView } from '@/core';

import { lengthOf, lookOf, minutesOf, woundOf } from '../look';
import { measure, ROW } from '../metrics';
import { rowsOf } from '../rows';
import { factsOf, runOf, said, underOf } from '../wording';

const item = (id: string, more: Partial<ItemView> = {}) => ({ id, title: `Title ${id}`, status: 'todo', ...more }) as ItemView;
const words = { home: true, done: 'watched', Done: 'Watched', todo: 'to watch' } as unknown as Parameters<typeof said>[1];

describe('a tape', () => {
  it('looks the same every time it is asked for', () => {
    expect(lookOf(item('a'), true)).toEqual(lookOf(item('a'), true));
  });

  it('is only ever in one hand when one person keeps the list', () => {
    const hands = (shared: boolean) => new Set(Array.from({ length: 40 }, (_, at) => lookOf(item(`t${at}`), shared).hand));
    expect(hands(false)).toEqual(new Set(['marker']));
    expect(hands(true).size).toBe(2);
  });

  it('is wound as far as is known, and no further', () => {
    expect(woundOf(item('a'))).toBe(0);
    expect(woundOf(item('a', { status: 'done' }))).toBe(1);
    expect(woundOf(item('a', { facts: { seasons: 4 } }))).toBe(0);
    expect(woundOf(item('a', { facts: { seasons: 4, seasonsSeen: 1 } }))).toBe(0.25);
    expect(woundOf(item('a', { facts: { seasons: 4, seasonsSeen: 9 } }))).toBe(1);
  });

  it('is long enough for what is on it', () => {
    expect([undefined, 1, 3, 9].map(lengthOf)).toEqual(['E-180', 'E-120', 'E-180', 'E-240']);
    expect(minutesOf({ length: 'E-240' })).toBe(240);
  });
});

describe('what is written on it', () => {
  it('says how many series there are, and nothing where it is not known', () => {
    expect([1, 2, 5].map(runOf)).toEqual(['just the one', '1 and 2', '1 to 5']);
    expect(underOf(item('a', { group: 'Drama', facts: { seasons: 5 } }), words)).toBe('drama, series 1 to 5');
    expect(underOf(item('a'), words)).toBe('');
  });

  it('counts going back to it', () => {
    const facts = factsOf(item('a', { status: 'done', doneAt: '2026-04-19T20:00:00Z', visits: [{ at: '2026-06-01T20:00:00Z' }] as ItemView['visits'] }), words, 'E-180');
    expect(facts.map(({ caption }) => caption)).toEqual(['Watched', 'And again']);
    expect(facts[1].value).toMatch(/^twice in all/);
  });
});

describe('the pile', () => {
  const many = Array.from({ length: 201 }, (_, at) => item(`t${at}`));

  it.each([1, 2])('has every tape in it once, %i to a row', (columns) => {
    const rows = rowsOf(many.slice(0, 5), many.slice(5), columns, 'the rest');
    const ids = rows.flatMap((row) => (row.kind === 'tapes' ? row.items.map(({ id }) => id) : []));
    expect(ids).toEqual(many.map(({ id }) => id));
    expect(rows.filter(({ kind }) => kind === 'board')).toHaveLength(1);
  });

  it('has no board across it when there is nothing to divide', () => {
    expect(rowsOf(many, [], 1, 'the rest').every(({ kind }) => kind === 'tapes')).toBe(true);
  });
});

describe('the cabinet', () => {
  it.each([[320, 568], [393, 852], [430, 932], [744, 1133], [820, 1180], [1024, 1366], [1180, 820], [1366, 1024]])('fits %i by %i', (width, height) => {
    const m = measure(width, height, { top: 24, bottom: 20 }, 2);
    expect(m.pile.h).toBeGreaterThan(ROW * 2);
    expect(m.pile.x + m.pile.w).toBeLessThanOrEqual(width);
    expect(m.tape * m.columns).toBeLessThan(m.pile.w);
    expect(m.deck.y + m.deck.h).toBeLessThan(m.foot.y);
    expect(m.foot.y + m.foot.h).toBe(height);
    if (!m.floor) expect(m.pile.y + m.pile.h).toBe(m.foot.y);
    if (m.telly && m.screen) expect(m.screen.x + m.screen.w).toBeLessThan(m.telly.w - 40);
  });
});

describe('bigger words', () => {
  it.each([[320, 640], [393, 852], [820, 1180]])('have taller tapes to be on, and still fit %i by %i', (width, height) => {
    const [usual, bigger] = [1, 1.35].map((grown) => measure(width, height, { top: 24, bottom: 20 }, 2, grown));
    expect([usual.row, bigger.row]).toEqual([ROW, 59]);
    expect(bigger.tape).toBeGreaterThanOrEqual(usual.tape);
    expect(bigger.foot.y + bigger.foot.h).toBe(height);
    expect(bigger.pile.h).toBeGreaterThan(bigger.row * 2);
  });
});
