import type { Item } from '../../types';
import { bytesOf, CAPS, detailsBytes, overfullItem, overfullList, type OneList } from '../caps';
import { hasLink, hasLinkInSmallPrint } from '../filter';

const list = (items: Item[], customItems: Item[] = []): OneList => ({ collection: { items }, tracker: { customItems, entries: {} } });
const things = (count: number, title = 'Thing'): Item[] => Array.from({ length: count }, (_, at) => ({ id: `i${at}`, title }));
const recipe = (step: string, steps = 30) => ({ kind: 'recipe' as const, ingredients: [{ name: 'salt' }], method: Array.from({ length: steps }, () => step) });

test('sizes are counted in bytes, as the database counts them', () => {
  for (const text of ['', 'plain', 'é', '味', '😀', 'a “b” 😀味é']) expect(bytesOf(text)).toBe(new TextEncoder().encode(text).length);
  expect(detailsBytes({ kind: 'recipe', ingredients: [], method: ['a', 'b'] })).toBe('{"kind": "recipe", "ingredients": [], "method": ["a", "b"]}'.length);
});

test('the longest recipe in English fits, and one twice that in bytes does not', () => {
  const longest = {
    kind: 'recipe' as const,
    ingredients: Array.from({ length: 40 }, () => ({ quantity: 'q'.repeat(30), name: 'n'.repeat(120) })),
    method: Array.from({ length: 30 }, () => 'm'.repeat(500)),
  };
  expect(detailsBytes(longest)).toBeLessThan(CAPS.details_bytes);
  const rice: Item = { id: 'a', title: 'Rice', details: recipe('味'.repeat(500)) };
  expect(overfullItem(list([rice]))).toBe(rice);
  expect(overfullItem(list([{ id: 'a', title: 'Fact', facts: { note: 'x'.repeat(CAPS.facts_bytes) } }]))?.title).toBe('Fact');
  // One that was there already does not stop anything else being written.
  expect(overfullItem(list([rice, ...things(1)]), list([rice]))).toBeNull();
});

test('a list has a most of things and of writing, and one past it can still be made smaller', () => {
  const full = things(CAPS.items_on_a_list);
  expect(overfullList(list(full))).toBeNull();
  const over = list(full, things(1));
  expect(overfullList(over)).toBe('items');
  expect(overfullList(over, list(full, things(2)))).toBeNull();
  const long = list(things(9000 / 100, 'x'.repeat(12_000)));
  expect(overfullList(long)).toBe('text');
  expect(overfullList(long, long)).toBeNull();
});

test('something too long already can be made shorter, though it is still too long', () => {
  const rice = (steps: number): Item => ({ id: 'rice', title: 'Rice', details: { kind: 'recipe', ingredients: [], method: Array.from({ length: steps }, () => 'x'.repeat(500)) } });
  expect(overfullItem(list([rice(80)]))).not.toBeNull();
  expect(overfullItem(list([rice(79)]), list([rice(80)]))).toBeNull();
  expect(overfullItem(list([rice(80)]), list([rice(80)]))).toBeNull();
  expect(overfullItem(list([rice(81)]), list([rice(80)]))).not.toBeNull();
});

test.each(['https://example.com/a', 'ftp://files.example', 'www.example', 'example.com/x', 'Example.co.uk', 'on example.org.', 'youtu.be/abc', 'evil.xyz'])(
  '%s is a web address', (text) => expect(hasLink(text)).toBe(true));
test.each(['St. John', '9.30 kick-off', 'v1.2', 'Ten a.m.', 'U.S.A.', 'J.R.R. Tolkien', 'Loved it.It was live', '1.5kg/3lb', 'film.comédie', 'Mr.Company', 'and/or', 'Swansea.com Stadium'])(
  '%s is not', (text) => expect(hasLink(text)).toBe(false));

test('a web address is found in every part of the small print, but not in the name or in where a recipe is from', () => {
  const link = 'www.example.com';
  const bad: Partial<Item>[] = [{ subtitle: link }, { group: link }, { tags: ['a', link] }, { facts: { note: link } }, { details: recipe(link) }];
  for (const part of bad) expect([part, hasLinkInSmallPrint({ id: 'a', title: 'A', ...part })]).toEqual([part, true]);
  expect(hasLinkInSmallPrint({ id: 'a', title: link, details: { ...recipe('Fry.'), source: link, sourceUrl: `https://${link}` } })).toBe(false);
});
