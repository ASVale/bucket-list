import { doneDaily, evaluateLists, makeList } from '@/core/rewards/__fixtures__/lists';

import { gainBetween } from '../gain';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const films = makeList('films', 60, { wording: { done: 'watched', todo: 'to watch', noun: 'film' } });
const after = (count: number) => evaluateLists([[films, doneDaily(films, count, '2026-03-02')]]);

it('says what a tick was worth and which badge it moved', () => {
  const gain = gainBetween(after(7), after(8));
  expect(gain).toMatchObject({ points: 10, reasons: ['+10 tick'] });
  expect(gain.badge).toMatchObject({ id: 'stub-collector', from: 7, value: 8, goal: 10, won: false });
});

it('puts a badge just earned before one that is only nearer', () => {
  expect(gainBetween(after(9), after(10)).badge).toMatchObject({ won: true });
});

it('says nothing when nothing changed', () => {
  expect(gainBetween(after(8), after(8))).toEqual({ points: 0, reasons: [], week: false, badge: null });
});
