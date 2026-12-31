import AsyncStorage from '@react-native-async-storage/async-storage';

import { catalogue } from '@/forms/catalogue';
import { runEraseHooks } from '@/services/backend';

import { dressOf, facesOf, SHEET } from '../dress';
import { openedAs, putAwayTold, showAs, understood, VIEWS_KEY, whichView } from '../view';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

test('a group’s list opens on the group’s page of it, until its full design is chosen', () => {
  expect(whichView(true, [], 'pubs')).toBe('shared');
  expect(whichView(true, ['films'], 'pubs')).toBe('shared');
  expect(whichView(true, ['pubs'], 'pubs')).toBe('dressed');
});

test('a list of one’s own is always as it is, whatever was chosen', () => {
  expect(whichView(false, [], 'pubs')).toBe('dressed');
  expect(whichView(false, ['pubs'], 'pubs')).toBe('dressed');
});

test('an old address finds the group’s list it meant', () => {
  const of = (groupId: string, originId?: string) => ({ visibility: 'group', groupId, originId }) as never;
  const meta = { pubs: { visibility: 'private' } as never, 'g1-pubs': of('g1', 'pubs'), 'g2-pubs': of('g2', 'pubs') };
  expect(openedAs(meta, 'g1', 'pubs')).toBe('g1-pubs');
  expect(openedAs(meta, 'g2', 'g2-pubs')).toBe('g2-pubs');
  expect(openedAs(meta, 'g1', 'g2-pubs')).toBeNull();
  expect(openedAs(meta, 'g3', 'pubs')).toBeNull();
});

test('what was saved is read back, and nonsense is nothing', () => {
  expect(understood('{"full":["a","b"],"told":["c"]}')).toEqual({ full: ['a', 'b'], told: ['c'] });
  for (const saved of [null, 'x', '{}', '3', 'null', '[]']) expect(understood(saved)).toEqual({ full: [], told: [] });
  expect(understood('{"full":["a",4,null],"told":7}')).toEqual({ full: ['a'], told: [] });
});

const saved = async () => JSON.parse((await AsyncStorage.getItem(VIEWS_KEY)) ?? '');

test('the choice is kept for each list, taken back, and gone when everything is erased', async () => {
  showAs('a', 'dressed');
  showAs('b', 'dressed');
  showAs('b', 'dressed');
  expect(await saved()).toEqual({ full: ['a', 'b'], told: [] });
  showAs('a', 'shared');
  putAwayTold('b');
  putAwayTold('b');
  expect(await saved()).toEqual({ full: ['b'], told: ['b'] });
  await runEraseHooks();
  showAs('c', 'dressed');
  expect(await saved()).toEqual({ full: ['c'], told: [] });
});

/** WCAG contrast between two `#RRGGBB` colours. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

test.each(Object.keys(catalogue))('the head of %s can be read, and its lettering is known', (formId) => {
  const dress = dressOf(formId);
  expect(contrast(dress.ink, dress.ground)).toBeGreaterThanOrEqual(7);
  expect(facesOf(dress)).toEqual([dress.title.fontFamily, dress.names]);
});

test('everything on the paper can be read, just ticked or not', () => {
  for (const ink of [SHEET.head, SHEET.name, SHEET.small, SHEET.count]) {
    for (const ground of [SHEET.paper, SHEET.fresh]) expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
  }
});
