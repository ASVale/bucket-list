import {
  ago, dayHeading, inCommonLine, pastTense, problemOf, sentenceList, suggestionReason, tallyLine, waitWords,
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
  expect(suggestionReason(['Rachel Marlowe'], ['films'])).toBe('Friends with Rachel. You both like films');
  expect(suggestionReason([], ['football', 'pubs'])).toBe('Likes football and pubs and bars, like you');
  expect(inCommonLine(['films'], ['films', 'tv'], 1)).toBe('You both like films · 1 list in common');
  expect(inCommonLine([], ['tv'], 0)).toBe('');
});

test('a tally names you last and is never a ranking', () => {
  const tally = [{ id: 'me', name: 'Alex', count: 5 }, { id: 'r', name: 'Rachel Marlowe', count: 7 }];
  expect(tallyLine(tally, 'me')).toBe('Rachel ticked 7, you ticked 5');
  expect(tallyLine([], 'me')).toMatch(/first/);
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
