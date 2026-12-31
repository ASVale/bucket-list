import { act, renderHook } from '@testing-library/react-native';

import { giveCalendar, noteFirstOpen, useCalendarGiven } from '../calendarGiven';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
/** Only what is asked of it here: the real one brings every store and form with it, and these tests load it time after time. */
jest.mock('@/services/backend', () => {
  const hooks: (() => void)[] = [];
  return { onErase: (hook: () => void) => void hooks.push(hook), runEraseHooks: () => hooks.forEach((hook) => hook()) };
});

const KEY = 'bucket-list/calendar';
const at = (day: string) => new Date(`${day}T12:00:00`);

/** The app opened again, with this on the device: every file is loaded anew. */
async function opened(saved: string | null, day: string, { broken = false } = {}) {
  jest.resetModules();
  const storage = jest.requireMock('@react-native-async-storage/async-storage');
  const device = storage.default ?? storage;
  await device.clear();
  if (saved !== null) await device.setItem(KEY, saved);
  device.setItem.mockClear();
  if (broken) device.getItem.mockRejectedValueOnce(new Error('no'));
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loading it is what asks storage
  const given = require('../calendarGiven') as typeof import('../calendarGiven');
  await given.noteFirstOpen(at(day));
  const writes = () => device.setItem.mock.calls.filter(([key]: [string]) => key === KEY);
  return { ...given, device, writes, kept: async () => JSON.parse((await device.getItem(KEY)) ?? 'null') };
}

it('tells the screens', async () => {
  const { result } = await renderHook(() => useCalendarGiven());
  await act(async () => {
    await noteFirstOpen(at('2026-03-05'));
    giveCalendar();
  });
  expect(result.current).toEqual({ read: true, firstOpen: '2026-03-05', given: true });
});

it('writes down the first day once, and keeps it', async () => {
  const first = await opened(null, '2026-03-05');
  expect(await first.kept()).toEqual({ firstOpen: '2026-03-05', given: false });
  await first.noteFirstOpen(at('2026-03-09'));
  expect(await first.kept()).toEqual({ firstOpen: '2026-03-05', given: false });
  first.giveCalendar();
  expect(await first.kept()).toEqual({ firstOpen: '2026-03-05', given: true });
  const later = await opened(JSON.stringify(await first.kept()), '2026-09-01');
  expect(later.writes()).toEqual([]);
});

it('starts again from today where what is kept is damaged, or has not come yet', async () => {
  for (const saved of ['{', '7', '{"firstOpen":"soon"}', '{"firstOpen":"2031-01-01"}']) {
    expect(await (await opened(saved, '2026-03-05')).kept()).toMatchObject({ firstOpen: '2026-03-05', given: false });
  }
  expect(await (await opened('{"firstOpen":"2031-01-01","given":true}', '2026-03-05')).kept()).toEqual({ firstOpen: '2026-03-05', given: true });
});

it('carries on without it, and writes nothing over it, when storage will not answer', async () => {
  const { writes } = await opened('{"firstOpen":"2025-01-01","given":true}', '2026-03-05', { broken: true });
  expect(writes()).toEqual([]);
});

it('forgets it with everything else', async () => {
  const { device, writes, kept, noteFirstOpen } = await opened('{"firstOpen":"2026-01-01","given":true}', '2026-03-05');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the same copy as the file under test
  const { runEraseHooks } = require('@/services/backend') as typeof import('@/services/backend');
  device.setItem.mockClear();
  await runEraseHooks();
  expect(writes()).toEqual([]);
  // Nothing of what was there is left in memory to be written back.
  await noteFirstOpen(at('2026-03-09'));
  expect(await kept()).toEqual({ firstOpen: '2026-03-09', given: false });
});
