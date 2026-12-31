/* eslint-disable @typescript-eslint/no-require-imports -- a mock is loaded where it is made */
import { hasShortlist, type ItemView } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import { buildFixture } from '../../fixtures';
import { propsOf } from '../../testing';
import { castLines, comingLines, letterOf, marksOf, offsetsOf } from '../bill';
import { layoutCredits, type CreditsLayout } from '../layout';
import { fitCard } from '../TitleCard';
import { evenText, fitLine, fitName, linesIn, NAMES, widthOf, type NameFace } from '../type';
import { programme, roman, runningTime, spelled, wordingFor } from '../wording';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());

const films = sampleCollections.find(({ id }) => id === 'films')!;
const pubs = sampleCollections.find(({ id }) => id === 'pubs')!;
const none = { top: 0, bottom: 0 };
const phone = layoutCredits({ width: 393, height: 852 }, none, 1, false);
const small = layoutCredits({ width: 320, height: 568 }, none, 1, true);
const flat = layoutCredits({ width: 912, height: 820, column: { left: 20, width: 760 } }, none, 1, true);
const upright = layoutCredits({ width: 696, height: 1180, column: { left: 0, width: 620 } }, none, 1, true);

function given(list: typeof films, fixture: 'sample' | 'long' | 'empty' | 'one' | 'all-done') {
  const { collection, tracker } = buildFixture(fixture, list, sampleSeeds[list.id]);
  const props = propsOf(collection, tracker);
  const words = wordingFor(collection);
  const bill = (layout: CreditsLayout) =>
    comingLines(props.shortlist ?? props.todo, props.rest ?? [], props.next, layout, words, { card: layout.beside ? null : 300, apart: hasShortlist(collection) });
  return { props, words, bill };
}
const named = (lines: ReturnType<typeof castLines>) => lines.flatMap((line) => ('item' in line ? [line.item.id] : []));

test.each(['sample', 'long'] as const)('everything still to come is on the bill, once and in order (%s)', (fixture) => {
  const { props, bill } = given(films, fixture);
  for (const layout of [phone, small, flat, upright]) expect([props.next!.id, ...named(bill(layout))]).toEqual(props.todo.map(({ id }) => id));
});

test('a long bill is broken into reels, and a short one is not', () => {
  const reels = (fixture: 'sample' | 'long') => given(films, fixture).bill(phone).filter(({ key }) => key.startsWith('reel'));
  expect(reels('sample')).toEqual([]);
  expect(reels('long')[0]).toMatchObject({ title: 'Reel two', aside: 'numbers 21 to 40' });
});

test('the rest of a ready-made set comes after what was put on the bill, under its own heading', () => {
  const { props, words } = given(pubs, 'sample');
  const [mine, rest] = [props.todo.slice(0, 2), props.todo.slice(2)];
  const lines = comingLines(mine, rest, mine[0], phone, words, { card: 300, apart: true });
  const heading = lines.findIndex(({ key }) => key === 'rest');
  expect(named(lines.slice(0, heading))).toEqual([mine[1].id]);
  expect(named(lines.slice(heading))).toEqual(rest.map(({ id }) => id));
  expect(comingLines(mine, [], mine[0], phone, words, { card: 300, apart: true }).some(({ key }) => key === 'rest')).toBe(false);
});

test('the cast is billed by verdict, best first, and nobody is left out', () => {
  const { props, words } = given(films, 'sample');
  const lines = castLines(props.done, phone, words);
  expect(lines.flatMap((line) => (line.kind === 'head' ? [line.title] : []))).toEqual(['Starring', 'With', 'Also appearing', 'And introducing']);
  expect(named(lines)[0]).toBe('past-lives');
  expect([...named(lines)].sort()).toEqual(props.done.map(({ id }) => id).sort());
});

test('says so when nobody is in the cast, or only one is on the bill', () => {
  expect(castLines([], phone, given(films, 'empty').words)).toMatchObject([{ kind: 'note' }]);
  expect(given(films, 'one').bill(phone).map(({ kind }) => kind)).toEqual(['card', 'note', 'foot']);
});

test('a card has a line for the day it is due, and none when there is no day', () => {
  const { props, words } = given(films, 'sample');
  const [top, plain] = props.todo;
  const due = { ...plain, dueOn: '2027-01-12', due: 'later' } as ItemView;
  const card = (item: ItemView) => comingLines([top, item], [], top, phone, words, { card: 300, apart: false }).find(({ kind }) => kind === 'coming')!;
  expect(card(plain)).toMatchObject({ due: '' });
  expect(card(due)).toMatchObject({ due: 'by 12 Jan' });
  expect(card({ ...due, due: 'overdue' })).toMatchObject({ due: 'was due 12 Jan' });
  expect(card(due).height).toBeGreaterThan(card(plain).height);
});

test('about eight fit on a phone, and the name on each is well over what it was (17)', () => {
  const lines = given(films, 'sample').bill(phone).filter((line) => line.kind === 'coming');
  expect(phone.roll.h / (lines.reduce((sum, { height }) => sum + height, 0) / lines.length)).toBeGreaterThan(7.5);
  for (const { name } of lines) expect(name.size / NAMES[name.face].size).toBeGreaterThan(23);
});

test('every line starts where the one before it ends', () => {
  const lines = given(films, 'long').bill(phone);
  const at = offsetsOf(lines, 6);
  expect(at[0]).toBe(6);
  expect(at[at.length - 1]).toBe(6 + lines.slice(0, -1).reduce((sum, { height }) => sum + height, 0));
});

test('the strip finds every one under a letter or a year', () => {
  expect(['The Holdovers', 'Amélie', '  A Quiet Place', '2001', 'The 39 Steps', 'A'].map(letterOf)).toEqual(['H', 'A', 'Q', '#', '#', 'A']);
  const { props, words, bill } = given(films, 'long');
  const lines = bill(phone);
  const letters = marksOf(lines, 'letter');
  expect(letters.flatMap(({ at }) => at).length).toBe(named(lines).length);
  expect(letters[letters.length - 1].key).not.toBe('#');
  expect(marksOf(castLines(props.done, phone, words), 'year').map(({ key }) => key)).toEqual(['2026']);
});

test.each(Object.keys(NAMES) as NameFace[])('a name is never broken inside a word, nor left with one short word (%s)', (face) => {
  expect(fitName('Alien', 300, 40, 18, 4, face).lines).toBe(1);
  const room = small.frame.w - 120;
  const long = fitName('The Extraordinarily Long-Named Place That Nobody Could Fit On A Label', room, 34, 14, 6, face);
  expect(long.cut).toBeUndefined();
  expect(long.text.split('\n').every((line) => widthOf(line, face, long.size, NAMES[face].track) <= room)).toBe(true);
  expect(long.text.split('\n').at(-1)!.length).toBeGreaterThan(6);
  expect(fitName('Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch', 120, 34, 17, 4, face).cut).toBeGreaterThan(1);
});

test('a sentence is set in even lines, and a label on one', () => {
  expect(evenText('Neither of us spoke on the walk home again', 220, 16).split('\n').length).toBe(2);
  expect(linesIn('one', 'italic', 16, 200)).toBe(1);
  expect(widthOf('Roll credits', 'stone', fitLine('Roll credits', 90, 13, 0.1), 0.1)).toBeLessThanOrEqual(90);
});

test('the small print adds up', () => {
  expect([roman(1999), roman(2026)]).toEqual(['MCMXCIX', 'MMXXVI']);
  expect([runningTime(104), runningTime(120), runningTime(45)]).toEqual(['1 hr 44 min', '2 hr', '45 min']);
  expect([spelled(2), spelled(14)]).toEqual(['two', '14']);
  const { props } = given(films, 'sample');
  expect(programme([props.todo[0], { ...props.todo[1], facts: undefined }])).toEqual({ time: '1 hr 44 min', untold: 1 });
  expect(programme([])).toBeNull();
});

test('the longest name goes into tonight’s card where that has a height of its own', () => {
  const { props, words } = given(films, 'sample');
  const long = { ...props.next!, title: 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label', dueOn: '2027-01-12' } as ItemView;
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    for (const layout of [flat, upright]) expect(fitCard({ ...long, id, tags: [] }, layout.card!.w, layout, words).height).toBeLessThanOrEqual(layout.card!.h);
  }
});

test('nothing on any screen overlaps', () => {
  for (const { screen, tabs, roll, dock, card, beside, wide, frame } of [phone, small, flat, upright]) {
    expect(roll.y).toBeGreaterThanOrEqual(tabs.y + tabs.h - 1);
    expect(roll.h).toBeGreaterThan(250);
    expect(frame.x + frame.w).toBeLessThanOrEqual(roll.w);
    expect(frame.w).toBeGreaterThan(260);
    expect(roll.y + roll.h).toBeLessThanOrEqual(screen.y + screen.h);
    if (!beside) expect(card).toBeNull();
    if (wide && card && card.x + card.w < roll.x) expect(card.y + card.h).toBeLessThan(dock.y);
    else expect(roll.y + roll.h).toBeLessThanOrEqual(dock.y);
  }
});
