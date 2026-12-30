import { addToTimer, clearCooking, clearKitchen, holdTimer, resumeTimer, secondsLeft, setCooking, startTimer, stopTimer, useKitchen } from '../kitchen';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockSchedule = jest.fn(async () => true);
const mockCancel = jest.fn(async () => {});
jest.mock('@/services/notifications/device', () => ({
  scheduleTimer: (...told: []) => mockSchedule(...told),
  cancelTimer: (...told: []) => mockCancel(...told),
}));
const mockSound = jest.fn();
jest.mock('../alarm', () => ({ readyAlarm: () => {}, soundAlarm: () => mockSound() }));

const SOUP = { listId: 'l', itemId: 'soup', title: 'Soup', step: 2, text: '10 minutes', seconds: 600 };
const only = () => useKitchen.getState().timers[0];

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-29T18:00:00Z') });
  jest.clearAllMocks();
  useKitchen.setState({ cooking: {}, timers: [] });
});
afterEach(() => jest.useRealTimers());

it('counts down and rings once', () => {
  startTimer(SOUP);
  jest.advanceTimersByTime(60_000);
  expect(secondsLeft(only(), Date.now())).toBe(540);
  jest.advanceTimersByTime(539_000);
  expect(mockSound).not.toHaveBeenCalled();
  jest.advanceTimersByTime(60_000);
  expect(only().rung).toBe(true);
  expect(mockSound).toHaveBeenCalledTimes(1);
});

it('gives the same timer when the same one is set again', () => {
  startTimer(SOUP);
  startTimer(SOUP);
  expect(useKitchen.getState().timers).toHaveLength(1);
});

it('does not run while it is held', () => {
  startTimer(SOUP);
  jest.advanceTimersByTime(100_000);
  holdTimer(only().id);
  jest.advanceTimersByTime(3_600_000);
  expect(secondsLeft(only(), Date.now())).toBe(500);
  expect(mockSound).not.toHaveBeenCalled();
  resumeTimer(only().id);
  jest.advanceTimersByTime(500_000);
  expect(only().rung).toBe(true);
});

it('gives another minute, before or after it rings', () => {
  startTimer(SOUP);
  addToTimer(only().id, 60);
  expect(secondsLeft(only(), Date.now())).toBe(660);
  jest.advanceTimersByTime(660_000);
  addToTimer(only().id, 60);
  expect(only().rung).toBe(false);
  expect(secondsLeft(only(), Date.now())).toBe(60);
});

it('is silent once stopped, and its notification is called off', () => {
  startTimer(SOUP);
  const { id } = only();
  stopTimer(id);
  jest.advanceTimersByTime(700_000);
  expect(mockSound).not.toHaveBeenCalled();
  expect(mockCancel).toHaveBeenCalledWith(id);
});

it('leaves nothing behind when everything is erased', () => {
  startTimer(SOUP);
  setCooking('l', 'soup', { page: 2 });
  clearKitchen();
  jest.advanceTimersByTime(700_000);
  expect(useKitchen.getState()).toEqual({ cooking: {}, timers: [] });
  expect(mockSound).not.toHaveBeenCalled();
  expect(mockCancel).toHaveBeenCalled();
});

it('clears one dish and leaves the other cooking', () => {
  startTimer(SOUP);
  startTimer({ ...SOUP, itemId: 'bread', title: 'Bread' });
  setCooking('l', 'soup', { page: 2 });
  clearCooking('l', 'soup');
  expect(useKitchen.getState().cooking).toEqual({});
  expect(useKitchen.getState().timers.map(({ title }) => title)).toEqual(['Bread']);
});
