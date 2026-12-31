import { act, renderHook } from '@testing-library/react-native';

import { createTracker, tick, type Tracker } from '@/core';
import { noteFirstOpen } from '@/state/calendarGiven';
import { useStore } from '@/state/store';

import { useSpot } from '../useSpot';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const at = (day: string) => new Date(`${day}T12:00:00`);
const pubs = useStore.getState().lists.pubs!;

/** So many pubs, a day apart from this one. */
const been = (many: number, from: string): Tracker =>
  pubs.items.slice(0, many).reduce((tracker, { id }, i) => tick(tracker, id, new Date(at(from).getTime() + i * 86400000)), createTracker(pubs));

async function spotOn(day: string, tracker: Tracker) {
  await act(async () => useStore.setState((was) => ({ trackers: { ...was.trackers, pubs: tracker } })));
  const { result } = await renderHook(() => useSpot(at(day)));
  const { main, below, calendar } = result.current!;
  return { main, below, calendar };
}

it('has the sample until there is something of their own to see', async () => {
  await act(async () => noteFirstOpen(at('2026-06-01')));
  expect(await spotOn('2026-06-20', been(0, '2026-06-02'))).toEqual({ main: 'sample', below: false, calendar: false });
  expect(await spotOn('2026-06-20', been(5, '2026-06-02'))).toEqual({ main: 'sample', below: false, calendar: false });
  // Their own, unfinished, once it can be opened.
  expect(await spotOn('2026-06-20', been(1, '2025-06-02'))).toEqual({ main: 'wrapped', below: false, calendar: false });
});

it('gives the calendar at six, which is kept, and stands aside for their Wrapped in December and January only', async () => {
  const six = been(6, '2026-06-02');
  expect(await spotOn('2026-06-20', six)).toEqual({ main: 'calendar', below: false, calendar: true });
  expect(await spotOn('2026-06-20', been(1, '2026-06-02'))).toEqual({ main: 'calendar', below: false, calendar: true });
  expect(await spotOn('2026-11-30', six)).toEqual({ main: 'calendar', below: false, calendar: true });
  expect(await spotOn('2026-12-01', six)).toEqual({ main: 'wrapped', below: true, calendar: true });
  expect(await spotOn('2027-01-31', six)).toEqual({ main: 'wrapped', below: true, calendar: true });
  expect(await spotOn('2027-02-01', six)).toEqual({ main: 'calendar', below: false, calendar: true });
  // Nothing in the year there is to look back on: the calendar stays where it is.
  expect(await spotOn('2027-12-05', six)).toEqual({ main: 'calendar', below: false, calendar: true });
});
