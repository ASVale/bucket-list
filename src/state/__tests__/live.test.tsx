import { renderHook } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getBackend, setBackend, type Backend } from '@/services/backend';

import { ASK_EVERY_MS, useLive } from '../live';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
/** No server unless a test gives one. */
jest.mock('@/config/server', () => ({ ...jest.requireActual('@/config/server'), server: null }));
/** In front for as long as it is mounted. */
jest.mock('expo-router', () => ({ useFocusEffect: (effect: () => void) => mockEffect(effect) }));
const mockEffect = useEffect;

const refresh = jest.fn(async () => {});
beforeEach(() => {
  jest.useFakeTimers();
  refresh.mockClear();
  AppState.currentState = 'active';
  setBackend({ refresh } as unknown as Backend);
});
afterEach(() => {
  setBackend(null);
  jest.useRealTimers();
});

it('asks on coming to a group, about every 20 seconds while it is in front, and no more after', async () => {
  const { unmount } = await renderHook(() => useLive(true));
  expect(refresh).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(ASK_EVERY_MS * 2);
  expect(refresh).toHaveBeenCalledTimes(3);
  await unmount();
  jest.advanceTimersByTime(ASK_EVERY_MS * 5);
  expect(refresh).toHaveBeenCalledTimes(3);
});

it('asks nothing while the app is out of sight', async () => {
  await renderHook(() => useLive(true));
  AppState.currentState = 'background';
  jest.advanceTimersByTime(ASK_EVERY_MS * 5);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('asks once on any other page', async () => {
  await renderHook(() => useLive(false));
  jest.advanceTimersByTime(ASK_EVERY_MS * 5);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('does nothing with no server', async () => {
  setBackend(null);
  const every = jest.spyOn(globalThis, 'setInterval');
  await renderHook(() => useLive(true));
  expect(getBackend().refresh).toBeUndefined();
  expect(every.mock.calls.filter(([, ms]) => ms === ASK_EVERY_MS)).toEqual([]);
});
