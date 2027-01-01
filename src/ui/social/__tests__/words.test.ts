import type { PersonCard } from '@/services/backend/types';

import {
  ago, dayHeading, inCommonLine, pastTense, problemOf, sentenceList, suggestionReason, waitWords,
} from '../words';

const now = new Date(2026, 11, 29, 12);
const at = (days: number) => new Date(2026, 11, 29 - days, 9).toISOString();

test('verbs read as English', () => {
  expect(['watched', 'swum', 'eaten at', 'given', 'read'].map(pastTense)).toEqual(['watched', 'swam', 'ate at', 'gave', 'read']);
  expect(pastTense('flown over')).toBe('has flown over');
});

test('entries are filed by day, then month', () => {
  expect([0, 1, 4, 20, 40, 400].map((d) => dayHeading(at(d), now))).toEqual([
    'Today', 'Yesterday', 'In the last week', 'Earlier in December', 'November', 'November 2025',
  ]);
  expect([0, 1, 5, 21].map((d) => ago(at(d), now))).toEqual(['today', 'yesterday', '5 days ago', '3 weeks ago']);
});

test('lists and reasons', () => {
  expect(sentenceList(['a', 'b', 'c'])).toBe('a, b and c');
  const why = (names: string[], sharedInterests: string[], mutualUnnamed = false) =>
    suggestionReason({ mutualFriends: names.map((displayName) => ({ displayName }) as PersonCard), mutualUnnamed, sharedInterests });
  expect(why(['Rachel Marlowe'], ['films'])).toBe('Friends with Rachel. You both like films');
  expect(why([], ['football', 'pubs'])).toBe('Likes football and pubs and bars, like you');
  // Whose friend they are is only for their friends to see.
  expect(why([], [], true)).toBe('You have a friend in common');
  expect(inCommonLine(['films'], ['films', 'tv'], 1)).toBe('You both like films · 1 list in common');
  expect(inCommonLine([], ['tv'], 0)).toBe('');
});

test('waits are said in sensible units', () => {
  expect(waitWords(400)).toBe('in 1 second');
  expect(waitWords(600_000)).toBe('in 10 minutes');
  expect(waitWords(7_200_000)).toBe('in about 2 hours');
  expect(problemOf({ kind: 'rate-limited', retryAfterMs: 5000 }).text).toContain('in 5 seconds');
});

test('a hidden thing and a missing thing read the same', () => {
  expect(problemOf({ kind: 'not-found' }).text).not.toMatch(/block/i);
  expect(problemOf({ kind: 'not-allowed', reason: 'hidden' }).text).not.toMatch(/block/i);
});
