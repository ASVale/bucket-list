import { hasShortlist, type ItemView } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import { buildFixture } from '../../fixtures';
import { propsOf } from '../../testing';
import { castLines, comingLines, type RollLine } from '../bill';
import { layoutCredits } from '../layout';
import { COLOURWAYS, lightness, lookOf, type Look, type Paint } from '../looks';
import { fitName, NAMES } from '../type';
import { wordingFor } from '../wording';

const phone = layoutCredits({ width: 393, height: 852 }, { top: 0, bottom: 0 }, 1, false);
const contrast = (a: string, b: string) => {
  const [low, high] = [lightness(a), lightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
const thing = (id: string, tags?: string[]) => ({ id, tags }) as ItemView;
const things = Array.from({ length: 400 }, (_, at) => thing(`thing-${at}`));
const looks = (lines: readonly RollLine[]) => lines.flatMap((line) => ('look' in line ? [line.look] : []));

function rolls(id: string, fixture: 'sample' | 'long') {
  const list = sampleCollections.find((one) => one.id === id)!;
  const { collection, tracker } = buildFixture(fixture, list, sampleSeeds[id]);
  const { todo, done, next } = propsOf(collection, tracker);
  const words = wordingFor(collection);
  const [mine, rest] = hasShortlist(collection) ? [todo.slice(0, 5), todo.slice(5)] : [todo, []];
  return { next, coming: comingLines(mine, rest, next, phone, words, { card: 300, apart: rest.length > 0 }), cast: castLines(done, phone, words) };
}

test('one thing always looks the same, whatever is round it', () => {
  const kept = ({ face, colourway, touch, seed }: Look) => ({ face, colourway, touch, seed });
  const alone = new Map(things.map((item) => [item.id, kept(lookOf(item))]));
  let above: Look | undefined;
  for (const item of [...things].reverse().filter((_, at) => at % 3)) {
    above = lookOf(item, above);
    expect(kept(above)).toEqual(alone.get(item.id));
  }
});

test.each([['films', 'sample'], ['films', 'long'], ['pubs', 'long']] as const)('no card has the paper of the one above it (%s, %s)', (id, fixture) => {
  const { next, coming, cast } = rolls(id, fixture);
  for (const column of [[lookOf(next!), ...looks(coming)], looks(cast)]) {
    expect(column.length).toBeGreaterThan(5);
    column.slice(1).forEach(({ ground }, at) => expect(ground).not.toBe(column[at].ground));
  }
});

test('a name can be read on both papers of its card, printed either way, lit or not', () => {
  const read = ({ ground, shade, ink }: Paint) => Math.min(contrast(ink, ground), contrast(ink, shade));
  for (const pair of Object.values(COLOURWAYS)) for (const paint of pair) expect(read(paint)).toBeGreaterThanOrEqual(4.5);
  for (const item of things) {
    const unlit = lookOf(item, undefined, false);
    expect(read(unlit)).toBeGreaterThanOrEqual(4.5);
    // The same again under itself, which is when the other printing is used.
    expect(read(lookOf(item, unlit, false))).toBeGreaterThanOrEqual(4.5);
    expect(lookOf(item, unlit, false).ground).not.toBe(unlit.ground);
    // With no card behind it, on black.
    expect(contrast(lookOf(item).glow, '#050403')).toBeGreaterThan(6);
  }
});

test('the mood leads where there is one, and without one everything is used', () => {
  const faces = (tags?: string[]) => new Set(things.map(({ id }) => lookOf(thing(id, tags)).face));
  expect(faces().size).toBe(Object.keys(NAMES).length);
  expect(faces(['drama'])).toEqual(faces());
  expect(faces(['nothing anybody has heard of'])).toEqual(faces([]));
  expect([...faces(['drama', 'Horror'])].sort()).toEqual(['poster', 'stone', 'typed']);
  expect(faces(['romance', 'comedy'])).toEqual(faces(['comedy', 'romance']));
  expect(new Set(things.map((item) => lookOf(item).colourway)).size).toBe(Object.keys(COLOURWAYS).length);
});

test.each(['Amélie', '東京物語', '千と千尋の神隠しと七人の侍と羅生門と生きる', 'Сталкер', 'أسامة', 'Ça commence aujourd’hui', '!!!', 'ß', '🎬', ''])('any title can be set: %s', (title) => {
  for (const face of Object.keys(NAMES) as (keyof typeof NAMES)[]) {
    const { size, lines, lead } = fitName(title, 250, 40, 18, 5, face);
    expect(size).toBeGreaterThanOrEqual(16);
    expect(lines).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(lead)).toBe(true);
  }
});
