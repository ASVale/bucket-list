import type { ItemView } from '@/core';

import { addToTitle, findOn, planPaste, sameAs, tellPlan } from '../plan';

const item = (title: string, more: Partial<ItemView> = {}) => ({ id: title, title, status: 'todo', ...more }) as ItemView;
const items = [item('South Africa'), item('France'), item('Côte d’Ivoire', { status: 'done' }), item('Afghanistan'), item('Spain', { shortlisted: true }), item('Chad', { group: 'Africa' })];
const SET = { kind: 'set' } as const;
const QUEUE = { kind: 'queue' } as const;

test('finds by name, without accents or capitals, the nearest first', () => {
  expect(findOn('af', items).map(({ title }) => title)).toEqual(['Afghanistan', 'South Africa', 'Chad']);
  expect(findOn('cote', items).map(({ title }) => title)).toEqual(['Côte d’Ivoire']);
  expect(findOn('  ', items)).toEqual([]);
  expect(sameAs(' FRANCE ', items)?.title).toBe('France');
});

test('sorts what was pasted into new, to choose and there already', () => {
  const text = '- France\n- Spain\n- Narnia\n\n- narnia';
  const plan = planPaste(text, SET, items, 120);
  expect([plan.add, plan.choose.map(({ title }) => title)]).toEqual([['Narnia'], ['France']]);
  expect(plan.left).toBe('Leaving out 2 already on the list or there twice.');
  expect(tellPlan(plan, 'country')).toBe('One country to add, and 1 to put on the shortlist');
  expect(planPaste(text, QUEUE, items, 120)).toMatchObject({ add: ['Narnia'], choose: [] });
  expect(tellPlan(planPaste('France\nSpain', QUEUE, items, 120), 'country')).toBe('Nothing new in that');
});

test('cuts a very long name of a list between words', () => {
  expect(addToTitle('Books')).toBe('Add to Books');
  expect(addToTitle('Every single place that Rachel has ever said we ought to go')).toBe('Add to Every single place that Rachel has…');
});
