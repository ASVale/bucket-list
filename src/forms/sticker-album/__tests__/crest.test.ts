import type { ItemView } from '@/core';

import { medalWords } from '../crest';

const item = (title: string, more: Partial<ItemView> = {}) => ({ id: title, title, status: 'todo', ...more }) as ItemView;

test('a medal is lettered with what a thing goes by, and the name under it says the rest', () => {
  expect(medalWords(item('Orion', { facts: { short: 'Ori' } }), 3)).toEqual({ letters: 'Ori', name: 'Orion' });
  expect(medalWords(item('M1 Crab Nebula', { facts: { short: 'M1' } }), 0)).toEqual({ letters: 'M1', name: 'Crab Nebula' });
  expect(medalWords(item('M2', { subtitle: 'Aquarius', facts: { short: 'M2' } }), 1)).toEqual({ letters: 'M2', name: 'Aquarius' });
});

test('a thing that goes by nothing shorter has its number', () => {
  const { letters, name } = medalWords(item('Something'), 7);
  expect(letters).toMatch(/^0*7$/);
  expect(name).toBe('Something');
});
