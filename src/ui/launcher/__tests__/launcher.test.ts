import { cardLook } from '../cardLook';
import { arrange, type Span } from '../arrange';
import { fitSize, flapLines, isLight, progressLine, setName } from '../format';

const spanOf = (id: string): Span => (id.startsWith('w') ? 'wide' : 'half');

describe('arrange', () => {
  it('pairs halves across a wide object', () => {
    expect(arrange(['w1', 'h1', 'w2', 'h2', 'h3', 'h4'], spanOf)).toEqual([
      ['w1'],
      ['h1', 'h2'],
      ['w2'],
      ['h3', 'h4'],
    ]);
  });

  it('leaves an odd half alone and copes with nothing', () => {
    expect(arrange(['h1', 'w1'], spanOf)).toEqual([['h1'], ['w1']]);
    expect(arrange([], spanOf)).toEqual([]);
  });
});

describe('format', () => {
  it('writes progress in the list’s own words', () => {
    const wording = { done: 'watched', todo: 'to watch', noun: 'film' };
    expect(progressLine({ total: 30, done: 12, todo: 18, percent: 40 }, wording)).toBe('12 of 30 watched');
    expect(progressLine(null, wording).trim()).toBe('');
  });

  it('fits text between limits', () => {
    expect(fitSize('ab', 100, 0.5, 10, 30)).toBe(30);
    expect(fitSize('a'.repeat(100), 100, 0.5, 10, 30)).toBe(10);
  });

  it('lays a name over the flaps without breaking a word', () => {
    expect(flapLines('Countries', 2, 8, 14)).toEqual({ lines: ['COUNTRIES'], across: 9 });
    expect(flapLines('Every London borough', 2, 8, 14)).toEqual({ lines: ['EVERY LONDON', 'BOROUGH'], across: 12 });
    // Too long: it stops after a word, and never on "in" or "the".
    expect(flapLines('World Heritage in the United Kingdom', 2, 8, 12).lines).toEqual(['WORLD', 'HERITAGE']);
    expect(flapLines('Llanfairpwllgwyngyll', 1, 8, 12).lines).toEqual(['LLANFAIRPWL.']);
  });

  it('shrinks a name, then wraps it, then stops after a whole word', () => {
    const room = { width: 100, ratio: 0.5, min: 10, max: 20, lines: 2 };
    expect(setName('Countries', room)).toEqual({ text: 'Countries', size: 20, lines: 1 });
    expect(setName('Swims in Cornwall', room)).toMatchObject({ text: 'Swims in Cornwall', lines: 2 });
    expect(setName('Swims in Cornwall and all of Devon so far', room)).toEqual({ text: 'Swims in Cornwall and all of Devon\u2026', size: 10, lines: 2 });
    expect(setName('Swims in Cornwall', { ...room, height: 12 })).toEqual({ text: 'Swims in Cornwall', size: 11, lines: 1 });
  });

  it('tells light from dark', () => {
    expect([isLight('#FFFFFF'), isLight('#1D3A6E'), isLight('red')]).toEqual([true, false, false]);
  });
});

it.each([
  ['The Munros', 'Munro', 'tree'],
  ['World Heritage Sites in Spain', 'site', 'temple'],
  ['The 88 constellations', 'constellation', 'star'],
  ['The chemical elements', 'element', 'flask'],
  ['Shakespeare’s plays', 'play', 'stage'],
  ['World Marathon Majors', 'marathon', 'tick'],
])('draws something that suits "%s" on its card, or a plain tick', (title, noun, doodle) => {
  const wording = { done: 'done', todo: 'to do', noun };
  expect(cardLook({ id: title, title, kind: 'set', wording }).doodle).toBe(doodle);
});
