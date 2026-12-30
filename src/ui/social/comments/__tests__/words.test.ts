import { LIMITS } from '@/core';

import { counter, isLong, readers, since, whyNot } from '../words';

test('time is told in plain words', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  expect(since('2026-12-28T11:59:40Z', now)).toBe('just now');
  expect(since('2026-12-28T12:00:05Z', now)).toBe('just now');
  expect(since('2026-12-28T11:59:00Z', now)).toBe('1 minute ago');
  expect(since('2026-12-28T09:00:00Z', now)).toBe('3 hours ago');
});

test('the counter says how far over', () => {
  expect(counter(12)).toEqual({ text: `12 of ${LIMITS.comment}`, over: false });
  expect(counter(LIMITS.comment + 3)).toEqual({ text: '3 too many', over: true });
});

test('long comments are folded', () => {
  expect(isLong('short')).toBe(false);
  expect(isLong('a\n'.repeat(8))).toBe(true);
});

test('refusals and readers are explained', () => {
  expect(whyNot({ kind: 'invalid', fields: { body: 'too-many-links' } })).toContain('One web address');
  expect(whyNot({ kind: 'offline' })).toContain('no connection');
  expect(readers('group', 'Sunday club')).toBe('Everyone in “Sunday club” can read these.');
  expect(readers('private')).toBe('');
});
