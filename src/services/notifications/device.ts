/**
 * Reminders on the device: local notifications only. Nothing is sent to or
 * from a server, and no push token is ever asked for.
 *
 * What works where (expo-notifications 58.1, docs/versions/v58.0.0/sdk/
 * notifications.md in the Expo docs):
 *  - Expo Go on iOS: "Local notifications (in-app notifications) remain
 *    available in Expo Go", so permission, scheduling, cancelling and tapping
 *    are all expected to work. The library prints a warning recommending a
 *    development build; it concerns push. In Expo Go the permission belongs to
 *    the Expo Go app, and its name and icon are on the notification.
 *  - Development build / App Store build on iOS: the same, as this app.
 *  - Web: not a supported platform. Every function here does nothing and says
 *    "unsupported"; show the plan in the app instead (`useReminderPlan`).
 *
 * The library is loaded on first use, not at start-up, and never on web.
 */
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { PlannedReminder } from '@/core';
import { useSettings } from '@/state/settings';

type Library = typeof import('expo-notifications');

/** "undetermined" means the user has not been asked yet. */
export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export interface SyncResult {
  status: 'synced' | 'not-allowed' | 'unsupported' | 'failed';
  scheduled: number;
  cancelled: number;
}

/** Marks our notifications, so that `sync` never touches any others. */
const PREFIX = 'reminder/';
const CHANNEL = 'reminders';

/**
 * EXPO_OS is filled in when the app is built, so production web bundles drop
 * the library altogether.
 */
const requireLibrary = (): Library | null =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- must stay lazy, and Jest cannot run import()
  process.env.EXPO_OS === 'web' ? null : require('expo-notifications');

let loading: Promise<Library | null> | null = null;

function load(): Promise<Library | null> {
  loading ??= loadLibrary();
  return loading;
}

async function loadLibrary(): Promise<Library | null> {
  if (Platform.OS === 'web') return null;
  try {
    const library = requireLibrary();
    if (!library) return null;
    // While the app is open, show the banner but make no sound.
    library.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      // Android shows neither the permission prompt nor any notification
      // until a channel exists.
      await library.setNotificationChannelAsync(CHANNEL, {
        name: 'Reminders',
        importance: library.AndroidImportance.DEFAULT,
      });
    }
    return library;
  } catch {
    return null;
  }
}

type PermissionReply = Awaited<ReturnType<Library['getPermissionsAsync']>>;

function readPermission(library: Library, reply: PermissionReply): ReminderPermission {
  // The docs say to trust `ios.status` over the general `status` on iOS.
  const ios = library.IosAuthorizationStatus;
  switch (reply.ios?.status) {
    case ios.AUTHORIZED:
    case ios.PROVISIONAL:
    case ios.EPHEMERAL:
      return 'granted';
    case ios.DENIED:
      return 'denied';
    case ios.NOT_DETERMINED:
      return 'undetermined';
    default:
      if (reply.granted) return 'granted';
      return reply.status === 'denied' ? 'denied' : 'undetermined';
  }
}

/** Whether reminders are allowed. Never prompts. */
export async function getPermission(): Promise<ReminderPermission> {
  const library = await load();
  if (!library) return 'unsupported';
  try {
    return readPermission(library, await library.getPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

/**
 * Ask to send reminders. iOS shows its prompt once, ever, so call this only
 * when the user has just asked for reminders, never on its own. After "denied"
 * only the system settings can change it (`Linking.openSettings()`).
 */
export async function requestPermission(): Promise<ReminderPermission> {
  const library = await load();
  if (!library) return 'unsupported';
  try {
    return readPermission(
      library,
      await library.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
  } catch {
    return 'unsupported';
  }
}

/** Calls run one at a time, in order, so two syncs cannot undo each other. */
let line: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const turn = line.then(job);
  line = turn.catch(() => undefined);
  return turn;
}

/**
 * Make what is waiting on the device match the plan: cancel what is no longer
 * in it, schedule what is new or has changed, leave the rest alone. Give it
 * the whole plan from `planReminders` every time.
 */
export function sync(plan: readonly PlannedReminder[]): Promise<SyncResult> {
  return inTurn(async () => {
    const result: SyncResult = { status: 'synced', scheduled: 0, cancelled: 0 };
    const library = await load();
    if (!library) return { ...result, status: 'unsupported' };
    try {
      const allowed = readPermission(library, await library.getPermissionsAsync());
      if (allowed !== 'granted') return { ...result, status: 'not-allowed' };

      const waiting = new Map(
        (await library.getAllScheduledNotificationsAsync())
          .filter(({ identifier }) => identifier.startsWith(PREFIX))
          .map(({ identifier, content }) => [identifier, content]),
      );
      const wanted = new Set(plan.map(({ id }) => PREFIX + id));
      for (const identifier of waiting.keys()) {
        if (wanted.has(identifier)) continue;
        await library.cancelScheduledNotificationAsync(identifier);
        result.cancelled += 1;
      }

      for (const { id, fireAt, title, body, data } of plan) {
        const identifier = PREFIX + id;
        // The time is kept in `data` because each platform reports a pending
        // notification's trigger in its own shape.
        const at = fireAt.toISOString();
        const current = waiting.get(identifier);
        if (current && current.data?.at === at && current.title === title && current.body === body) {
          continue;
        }
        if (fireAt.getTime() <= Date.now()) continue;
        // Scheduling under the same identifier replaces the old one. It is not
        // cancelled first: iOS cancels in the background, and could remove the
        // new one by mistake.
        await library.scheduleNotificationAsync({
          identifier,
          content: { title, body, data: { ...data, at }, sound: 'default' },
          trigger: {
            type: library.SchedulableTriggerInputTypes.DATE,
            date: fireAt,
            channelId: CHANNEL,
          },
        });
        result.scheduled += 1;
      }
      return result;
    } catch {
      return { ...result, status: 'failed' };
    }
  });
}

/** Kitchen timers. A different prefix, so that `sync` leaves them alone. */
const TIMER = 'timer/';

/**
 * Have the phone say that a kitchen timer is up, in case the app is not on the
 * screen by then. Never asks for permission: without it, or on the web, this
 * does nothing and the timer rings on the page alone.
 */
export function scheduleTimer(id: string, fireAt: Date, title: string, body: string): Promise<boolean> {
  return inTurn(async () => {
    const library = await load();
    if (!library || fireAt.getTime() <= Date.now()) return false;
    try {
      if (readPermission(library, await library.getPermissionsAsync()) !== 'granted') return false;
      await library.scheduleNotificationAsync({
        identifier: TIMER + id,
        content: { title, body, sound: 'default' },
        trigger: { type: library.SchedulableTriggerInputTypes.DATE, date: fireAt, channelId: CHANNEL },
      });
      return true;
    } catch {
      return false;
    }
  });
}

/** Call off what `scheduleTimer` arranged. */
export function cancelTimer(id: string): Promise<void> {
  return inTurn(async () => {
    const library = await load();
    if (!library) return;
    try {
      await library.cancelScheduledNotificationAsync(TIMER + id);
    } catch {
      // It has gone off, or was never arranged.
    }
  });
}

/**
 * Cancel every reminder and clear any still showing. For turning reminders
 * off, signing out and deleting the account.
 */
export function cancelAll(): Promise<void> {
  return inTurn(async () => {
    const library = await load();
    if (!library) return;
    try {
      await library.cancelAllScheduledNotificationsAsync();
      await library.dismissAllNotificationsAsync();
    } catch {
      // Nothing useful can be done, and the next sync will put things right.
    }
  });
}

/** What a tapped reminder was about. */
export type TappedReminder = PlannedReminder['data'];

/**
 * The reminder the user has just tapped, or null; including the tap that
 * launched the app. Open it, then call the second value to say it is dealt
 * with, or it will be offered again. Always null on web and while reminders
 * are off.
 */
export function useTappedReminder(): [tapped: TappedReminder | null, clear: () => void] {
  const enabled = useSettings((state) => state.reminders.enabled);
  const [tapped, setTapped] = useState<TappedReminder | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let subscription: { remove(): void } | undefined;
    let left = false;
    void load().then((library) => {
      if (!library || left) return;
      const take = (response: ReturnType<Library['getLastNotificationResponse']>) => {
        const data = response?.notification.request.content.data;
        if (data?.to === 'wrapped') setTapped({ to: 'wrapped' });
        else if (typeof data?.collectionId === 'string') {
          setTapped({
            collectionId: data.collectionId,
            ...(typeof data.itemId === 'string' ? { itemId: data.itemId } : {}),
          });
        } else return;
        library.clearLastNotificationResponse();
      };
      try {
        subscription = library.addNotificationResponseReceivedListener(take);
        take(library.getLastNotificationResponse());
      } catch {
        // Not available here: reminders simply open the app.
      }
    });
    return () => {
      left = true;
      subscription?.remove();
    };
  }, [enabled]);

  return [tapped, useCallback(() => setTapped(null), [])];
}
