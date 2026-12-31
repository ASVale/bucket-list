import type { Item } from '@/core';

import { checkBeforePublishing, type PublishDraft } from '../publishCheck';

const item = (id: string, title: string, more: Partial<Item> = {}): Item => ({ id, title, ...more });
const draft: PublishDraft = {
  title: 'Rivers', description: 'Cold ones.', interests: ['swimming'],
  wording: { noun: 'river', done: 'swum', todo: 'to swim' }, items: [item('a', 'The Wye')],
};

test('a sound list goes out', () => {
  expect(checkBeforePublishing(draft)).toBeNull();
});

test('it needs a name, a description, a topic and something on it', () => {
  const problems = checkBeforePublishing({ ...draft, title: ' ', description: '', interests: [], items: [] });
  expect(problems).toMatchObject({ title: expect.any(String), description: expect.any(String), interests: expect.any(String) });
  expect(problems!.items).toHaveLength(1);
});

test('everything other people would read is looked at, and the item is named', () => {
  const parts: [string, (text: string) => Partial<Item>][] = [
    ['second line', (text) => ({ subtitle: text })],
    ['section', (text) => ({ group: text })],
    ['tag', (text) => ({ tags: ['fine', text] })],
    ['fact', (text) => ({ facts: { note: text } })],
    ['fact', (text) => ({ facts: { [text]: 'fine' } })],
  ];
  for (const [part, more] of parts) {
    for (const [text, why] of [['http://a.com', 'web address'], ['a\u202eb', 'back to front']] as const) {
      const [line, ...others] = checkBeforePublishing({ ...draft, items: [item('a', 'The Wye', more(text))] })!.items;
      expect(others).toEqual([]);
      expect(line).toContain(`The ${part}`);
      expect(line).toContain('“The Wye”');
      expect(line).toContain(why);
    }
  }
  expect(checkBeforePublishing({ ...draft, wording: { ...draft.wording, done: 'x'.repeat(41) } })?.wording).toContain('too long');
  expect(checkBeforePublishing({ ...draft, wording: { ...draft.wording, done: 'www.a.com' } })?.wording).toContain('web address');
  expect(checkBeforePublishing({ ...draft, wording: { ...draft.wording, noun: ' ' } })?.wording).toContain('blank');
  expect(checkBeforePublishing({ ...draft, title: 'Ri\u202evers' })?.title).toContain('back to front');
});

test('a list too big for the shelf says so, and names what is too long', () => {
  const many = Array.from({ length: 2001 }, (_, at) => item(`i${at}`, `River ${at}`));
  expect(checkBeforePublishing({ ...draft, items: many })?.items).toEqual(['2,000 things is the most a public list can hold.']);
  const long = item('a', 'Rice', { details: { kind: 'recipe', ingredients: [], method: Array.from({ length: 30 }, () => '味'.repeat(500)) } });
  expect(checkBeforePublishing({ ...draft, items: [long] })?.items).toEqual(['There is too much written about “Rice”. Shorten it first.']);
});
