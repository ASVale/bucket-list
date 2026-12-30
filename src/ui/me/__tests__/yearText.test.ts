import { doneAt, makeList } from '@/core/rewards/__fixtures__/lists';
import { useStore } from '@/state/store';

import { isFreeYear, yearFromAddress } from '../yearText';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const now = new Date(2026, 11, 29);
const films = makeList('films', 5);

beforeEach(() => {
  useStore.setState({ lists: { films }, trackers: { films: doneAt(films, ['2023-05-01T12:00:00Z', '2025-05-01T12:00:00Z']) } });
});

describe('the year an address may open', () => {
  it('is only the present one without membership', () => {
    expect(yearFromAddress('2026', false, now)).toBe(2026);
    for (const past of ['2025', '2023', '2019']) expect(yearFromAddress(past, false, now)).toBe(2026);
  });

  it('is any year since the first thing done with it', () => {
    expect(yearFromAddress('2025', true, now)).toBe(2025);
    expect(yearFromAddress('2023', true, now)).toBe(2023);
    expect(yearFromAddress('2022', true, now)).toBe(2026);
    expect(yearFromAddress('2027', true, now)).toBe(2026);
  });

  it('is the present one when the address makes no sense', () => {
    for (const odd of [undefined, '', '25', '02025', '2025.0', '2e3', ' 2025', '-2025', 'year', ['2025', '2023']]) {
      expect(yearFromAddress(odd, true, now)).toBe(2026);
    }
  });

  it('counts the year just closed as free in January', () => {
    const january = new Date(2026, 0, 5);
    expect(isFreeYear(2025, january)).toBe(true);
    expect(yearFromAddress(undefined, false, january)).toBe(2025);
    expect(yearFromAddress('2026', false, january)).toBe(2026);
    expect(yearFromAddress('2023', false, january)).toBe(2025);
  });
});
