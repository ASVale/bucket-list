import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getPermission, requestPermission, type ReminderPermission } from '@/services/notifications';
import { useSettings } from '@/state/settings';

/**
 * The master switch and what the device says about it. The device is asked for
 * permission only from `turnOn`, which must be called from a tap. Its answer is
 * read again whenever the app comes back, in case it was changed in between.
 */
export function useReminderSwitch() {
  const enabled = useSettings((state) => state.reminders.enabled);
  const [permission, setPermission] = useState<ReminderPermission | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    let live = true;
    const look = () => void getPermission().then((now) => live && setPermission(now));
    look();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') look();
    });
    return () => {
      live = false;
      app.remove();
    };
  }, []);

  const turnOn = useCallback(async () => {
    setBusy(true);
    const answer = await requestPermission();
    setBusy(false);
    setPermission(answer);
    const allowed = answer === 'granted' || answer === 'unsupported';
    setRefused(!allowed);
    if (allowed) useSettings.getState().setReminders({ enabled: true });
  }, []);

  /** `useReminderSync` cancels what is waiting as soon as this changes. */
  const turnOff = useCallback(() => useSettings.getState().setReminders({ enabled: false }), []);

  return { enabled, permission, busy, refused, turnOn, turnOff };
}
