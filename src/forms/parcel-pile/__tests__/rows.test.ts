import type { ItemView } from '@/core';

import { comesRound, howLong, wantedBy } from '../days';
import { fitHand, widthOf } from '../hand';
import { measure } from '../metrics';
import { giftRows, peopleOf, pileOf, pileRows, shapeOf } from '../rows';

const TODAY = '2026-12-30';
const item = (id: string, group?: string, more: Partial<ItemView> = {}): ItemView => ({ id, title: id, group, status: 'todo', ...more });
const birthday = (on: string) => ({ facts: { occasion: 'birthday', on } });
const LIST = [
  item('a', 'Dad', birthday('08-23')), item('b', 'Mum', birthday('03-09')), item('c'), item('d', 'Dad'),
  item('e', 'Sam', { status: 'done', doneAt: '2025-05-17T12:00:00Z' }),
];
const room = { width: 360, across: 1 };
const under = () => '';
const ids = (rows: ReturnType<typeof pileRows>) => rows.flatMap((row) => (row.kind === 'boxes' ? row.boxes.map((box) => box.item.id) : []));

test('a day of the year comes round again', () => {
  expect(comesRound('03-09', TODAY)).toBe('2027-03-09');
  expect(comesRound('12-30', TODAY)).toBe(TODAY);
  expect(comesRound('02-29', TODAY)).toBe('2028-02-29');
  expect(comesRound('13-40', TODAY)).toBeNull();
});

test('the person’s own date comes before the occasion’s, and an occasion counts only at home', () => {
  expect(wantedBy(item('x', 'Mum', { ...birthday('03-09'), dueOn: '2027-01-02' }), TODAY, true)).toEqual({ on: '2027-01-02', days: 3 });
  expect(wantedBy(item('x', 'Mum', { facts: { occasion: 'Christmas' } }), TODAY, true)?.on).toBe('2027-12-25');
  expect(wantedBy(item('x', 'Mum', birthday('03-09')), TODAY, false)).toBeNull();
  expect([-3, 0, 1, 10, 69, 238].map(howLong)).toEqual(['3 days ago', 'today', 'tomorrow', 'in 10 days', 'in 10 weeks', 'in 8 months']);
});

test('whoever is wanted soonest comes first; nobody in particular, then the sorted, come last', () => {
  const people = peopleOf(LIST, LIST, TODAY, true);
  expect(people.map(({ id }) => id)).toEqual(['Mum', 'Dad', '', 'Sam']);
  // Their paper goes by the list, and not by the order they are in now.
  expect(people.map(({ paper }) => paper)).toEqual([1, 0, 2, 3]);
});

test('everything is on a shelf once, on both tabs, one or two across', () => {
  const many = Array.from({ length: 200 }, (_, n) => item(`n${n}`, ['Mum', 'Dad', undefined][n % 3], n % 4 ? {} : { status: 'done', doneAt: '2026-02-02T12:00:00Z' }));
  const [todo, done] = [many.filter(({ status }) => status === 'todo'), many.filter(({ status }) => status === 'done')];
  const people = peopleOf(many, many, TODAY, true);
  for (const across of [1, 2]) {
    const rows = pileRows({ people, shortlist: todo.slice(0, 50), rest: todo.slice(50), justWrapped: new Map(), done, only: null, room: { width: 480, across }, under });
    expect(ids(rows).sort()).toEqual(todo.map(({ id }) => id).sort());
    for (const row of rows) if (row.kind === 'boxes') for (const box of row.boxes) expect(box.x + box.w).toBeLessThanOrEqual(480);
  }
  const gifts = giftRows(done, people, null, { width: 360, across: 2 }).flatMap((row) => (row.kind === 'gifts' ? row.gifts : []));
  expect(gifts.map((gift) => gift.item.id)).toEqual(done.map(({ id }) => id));
  expect(gifts.filter(({ year }) => year)).toHaveLength(1);
});

test('one just wrapped stays where it was in its pile', () => {
  const [first, ...others] = [item('1', 'Mum', { status: 'done' }), item('2', 'Mum'), item('3', 'Mum')];
  expect(pileOf('Mum', others, [first], new Map([['1', 0]])).map(({ id }) => id)).toEqual(['1', '2', '3']);
  expect(pileOf('Mum', others, [first], new Map()).map(({ id }) => id)).toEqual(['2', '3']);
});

test('no divider when there is no rest', () => {
  const people = peopleOf(LIST, LIST, TODAY, true);
  const rows = pileRows({ people, shortlist: LIST.slice(0, 4), rest: [], justWrapped: new Map(), done: [], only: null, room, under });
  expect(rows.some(({ kind }) => kind === 'rest')).toBe(false);
});

test('a long name is cut to its lines and its width', () => {
  const { lines, size } = fitHand('The Extraordinarily Long-Named Place That Nobody Could Fit On A Label', { width: 220, lines: 2, max: 25, min: 18 });
  expect(lines).toHaveLength(2);
  expect(lines[1].endsWith('…')).toBe(true);
  for (const line of lines) expect(widthOf(line, size)).toBeLessThanOrEqual(220);
});

test('paper gives nothing away except the shape', () => {
  expect(['Tickets to a gig', 'Thick walking socks', 'Bottle of gin'].map((title) => shapeOf(item('x', 'Mum', { title })))).toEqual(['envelope', 'soft', 'bottle']);
});

test('an iPad gets a door beside the shelves, and two parcels across lying down', () => {
  expect(measure(393, 852, { top: 0, bottom: 0 })).toMatchObject({ door: null, across: 1, gifts: 2 });
  const [upright, flat] = [measure(620, 1180, { top: 0, bottom: 0 }), measure(760, 820, { top: 0, bottom: 0 })];
  expect([upright.across, flat.across, flat.gifts]).toEqual([1, 2, 3]);
  expect(flat.door!.width + flat.shelf.width).toBe(760);
});

test('bigger words have bigger parcels to be on', () => {
  const heights = [1, 1.35].map((grown) => pileRows({ people: peopleOf(LIST, LIST, TODAY, true), shortlist: LIST.slice(0, 4), rest: [], justWrapped: new Map(), done: [], only: null, room: { ...room, grown }, under })
    .flatMap((row) => (row.kind === 'boxes' ? row.boxes.map((box) => box.h) : [])));
  expect(heights[1]).toHaveLength(heights[0].length);
  heights[1].forEach((h, at) => expect(h).toBeGreaterThanOrEqual(heights[0][at] * 1.3));
});
