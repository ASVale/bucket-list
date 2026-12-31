import { act, renderHook } from '@testing-library/react-native';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import type { PlannedReminder } from '@/core';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';

import type * as Service from '..';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

interface Request {
  identifier: string;
  content: { title: string; body: string; data: Record<string, unknown> };
  trigger: { type: string; date: Date };
}
const mockDevice = {
  pending: new Map<string, Request>(),
  iosStatus: 2,
  tap: null as ((response: unknown) => void) | null,
  last: null as unknown,
};
const mockLibrary = {
  IosAuthorizationStatus: { NOT_DETERMINED: 0, DENIED: 1, AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined', ios: { status: mockDevice.iosStatus } })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted', ios: { status: mockDevice.iosStatus } })),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockDevice.pending.values()]),
  scheduleNotificationAsync: jest.fn(async (request: Request) => {
    mockDevice.pending.set(request.identifier, request);
    return request.identifier;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => void mockDevice.pending.delete(id)),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => mockDevice.pending.clear()),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  addNotificationResponseReceivedListener: jest.fn((listener: (response: unknown) => void) => {
    mockDevice.tap = listener;
    return { remove: () => (mockDevice.tap = null) };
  }),
  getLastNotificationResponse: jest.fn(() => mockDevice.last),
  clearLastNotificationResponse: jest.fn(() => (mockDevice.last = null)),
};
jest.mock('expo-notifications', () => mockLibrary);

const service: typeof Service = jest.requireActual('..');

const tomorrow = new Date(Date.now() + 86_400_000);
const reminder = (id: string, over: Partial<PlannedReminder> = {}): PlannedReminder => ({
  id,
  fireAt: tomorrow,
  title: 'Films',
  body: 'Dune is due tomorrow',
  data: { collectionId: 'films', itemId: id },
  ...over,
});
const pendingIds = () => [...mockDevice.pending.keys()].sort();
const response = (data: unknown) => ({ notification: { request: { content: { data } } } });

beforeEach(() => {
  mockDevice.pending.clear();
  mockDevice.iosStatus = 2;
  mockDevice.last = null;
  jest.clearAllMocks();
});

describe('sync', () => {
  it('schedules what is new, leaves what is the same and cancels what has gone', async () => {
    expect(await service.sync([reminder('a'), reminder('b')])).toEqual({ status: 'synced', scheduled: 2, cancelled: 0 });
    expect(await service.sync([reminder('a'), reminder('b')])).toEqual({ status: 'synced', scheduled: 0, cancelled: 0 });
    expect(await service.sync([reminder('b'), reminder('c')])).toEqual({ status: 'synced', scheduled: 1, cancelled: 1 });
    expect(pendingIds()).toEqual(['reminder/b', 'reminder/c']);
    expect(mockDevice.pending.get('reminder/b')!.trigger).toMatchObject({ type: 'date', date: tomorrow });
  });

  it('replaces one whose time or words changed, without cancelling it first', async () => {
    await service.sync([reminder('a'), reminder('b')]);
    const later = new Date(tomorrow.getTime() + 1000);
    const result = await service.sync([reminder('a', { fireAt: later }), reminder('b', { body: 'New' })]);
    expect(result).toEqual({ status: 'synced', scheduled: 2, cancelled: 0 });
    expect(mockDevice.pending.get('reminder/a')!.trigger.date).toBe(later);
  });

  it('leaves notifications it did not make alone, and skips times just gone', async () => {
    mockDevice.pending.set('other', { identifier: 'other' } as Request);
    await service.sync([reminder('a', { fireAt: new Date(Date.now() - 1) })]);
    expect(pendingIds()).toEqual(['other']);
  });

  it('handles overlapping calls one after the other', async () => {
    await Promise.all([service.sync([reminder('a')]), service.sync([reminder('b')]), service.sync([])]);
    expect(pendingIds()).toEqual([]);
  });

  it('schedules nothing without permission, and never asks for it', async () => {
    mockDevice.iosStatus = 1;
    expect((await service.sync([reminder('a')])).status).toBe('not-allowed');
    expect(pendingIds()).toEqual([]);
    expect(mockLibrary.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('reports a failure instead of throwing', async () => {
    mockLibrary.getAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error('no'));
    expect((await service.sync([reminder('a')])).status).toBe('failed');
    expect((await service.sync([reminder('a')])).status).toBe('synced');
  });
});

it.each([
  [0, 'undetermined'],
  [1, 'denied'],
  [2, 'granted'],
  [3, 'granted'],
  [4, 'granted'],
])('reads iOS permission %i as %s', async (status, expected) => {
  mockDevice.iosStatus = status;
  expect(await service.getPermission()).toBe(expected);
  expect(await service.requestPermission()).toBe(expected);
});

it('does nothing on web and says so', async () => {
  const os = Platform.OS;
  Platform.OS = 'web';
  try {
    let web!: typeof Service;
    jest.isolateModules(() => {
      web = jest.requireActual('..');
    });
    expect(await web.getPermission()).toBe('unsupported');
    expect(await web.requestPermission()).toBe('unsupported');
    expect((await web.sync([reminder('a')])).status).toBe('unsupported');
    await web.cancelAll();
    expect(mockLibrary.getPermissionsAsync).not.toHaveBeenCalled();
    expect(mockLibrary.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  } finally {
    Platform.OS = os;
  }
});

describe('useTappedReminder', () => {
  beforeEach(() => useSettings.getState().setReminders({ enabled: true }));

  it('gives the tap that opened the app, then later ones', async () => {
    mockDevice.last = response({ collectionId: 'films', itemId: 'dune', at: 'x' });
    const { result } = await renderHook(() => service.useTappedReminder());
    await act(async () => undefined);
    expect(result.current[0]).toEqual({ collectionId: 'films', itemId: 'dune' });
    expect(mockLibrary.clearLastNotificationResponse).toHaveBeenCalled();
    await act(async () => result.current[1]());
    expect(result.current[0]).toBeNull();
    await act(async () => mockDevice.tap!(response({ collectionId: 'pubs' })));
    expect(result.current[0]).toEqual({ collectionId: 'pubs' });
  });

  it('knows the one about Wrapped', async () => {
    const { result } = await renderHook(() => service.useTappedReminder());
    await act(async () => mockDevice.tap!(response({ to: 'wrapped', at: 'x' })));
    expect(result.current[0]).toEqual({ to: 'wrapped' });
  });

  it('ignores a notification it does not understand', async () => {
    const { result } = await renderHook(() => service.useTappedReminder());
    await act(async () => mockDevice.tap!(response({ collectionId: 7 })));
    await act(async () => mockDevice.tap!(response(undefined)));
    expect(result.current[0]).toBeNull();
  });
});

describe('useReminderSync', () => {
  const lists = () => useStore.getState();
  let leaveApp: (state: AppStateStatus) => void;
  let id: string;

  beforeEach(async () => {
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      leaveApp = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    lists().eraseAll();
    // Only the list made here: some sample lists come with dates of their own.
    lists().order.forEach(lists().deleteList);
    useSettings.getState().reset();
    useStore.setState({ hydrated: true });
    useSettings.setState({ hydrated: true });
    id = lists().createList({
      title: 'DIY',
      kind: 'queue',
      formId: 'plain',
      ranked: true,
      wording: { done: 'done', todo: 'to do', noun: 'job' },
      items: ['Paint'],
    })!;
    lists().setDue(id, lists().trackers[id].queue[0], '2098-01-01');
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
  const settle = () => act(async () => jest.advanceTimersByTimeAsync(2000));

  it('plans after changes settle, and cancels everything when switched off', async () => {
    const { unmount } = await renderHook(() => service.useReminderSync());
    await settle();
    expect(pendingIds()).toEqual([]);
    expect(mockLibrary.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();

    useSettings.getState().setReminders({ enabled: true });
    lists().renameList(id, 'Jobs');
    await settle();
    expect(mockLibrary.getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(pendingIds()).toHaveLength(3);

    lists().archiveList(id);
    await settle();
    expect(pendingIds()).toEqual([]);

    lists().unarchiveList(id);
    await settle();
    useSettings.getState().setReminders({ enabled: false });
    await act(async () => jest.advanceTimersByTimeAsync(0));
    expect(pendingIds()).toEqual([]);
    await unmount();
  });

  it('does not wait when the app is left with a change pending', async () => {
    useSettings.getState().setReminders({ enabled: true });
    const { unmount } = await renderHook(() => service.useReminderSync());
    await settle();
    expect(pendingIds()).toHaveLength(3);
    lists().tick(id, lists().trackers[id].queue[0]);
    await act(async () => {
      leaveApp('background');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(pendingIds()).toEqual([]);
    await unmount();
  });

  it('waits for saved lists before planning', async () => {
    useSettings.getState().setReminders({ enabled: true });
    useStore.setState({ hydrated: false });
    const { unmount } = await renderHook(() => service.useReminderSync());
    await settle();
    expect(mockLibrary.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    useStore.setState({ hydrated: true });
    await settle();
    expect(pendingIds()).toHaveLength(3);
    await unmount();
  });
});

describe('kitchen timers', () => {
  const { scheduleTimer, cancelTimer }: typeof import('../device') = jest.requireActual('../device');
  beforeEach(() => {
    mockDevice.pending.clear();
    mockDevice.iosStatus = 2;
    mockLibrary.requestPermissionsAsync.mockClear();
  });

  it('sets one that says which dish, and calls it off', async () => {
    await expect(scheduleTimer('a', tomorrow, 'Your kitchen timer is up', 'Fish pie, step 2')).resolves.toBe(true);
    expect(pendingIds()).toEqual(['timer/a']);
    expect(mockDevice.pending.get('timer/a')?.content.body).toBe('Fish pie, step 2');
    await cancelTimer('a');
    expect(pendingIds()).toEqual([]);
  });

  it('is not swept away when the reminders are planned afresh', async () => {
    await scheduleTimer('a', tomorrow, 'Up', '');
    await service.sync([]);
    expect(pendingIds()).toEqual(['timer/a']);
  });

  it('never asks for leave, and does nothing without it', async () => {
    mockDevice.iosStatus = 0;
    await expect(scheduleTimer('a', tomorrow, 'Up', '')).resolves.toBe(false);
    expect(mockLibrary.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(pendingIds()).toEqual([]);
  });

  it('does not set one for a time that has gone', async () => {
    await expect(scheduleTimer('a', new Date(Date.now() - 1000), 'Up', '')).resolves.toBe(false);
  });
});
