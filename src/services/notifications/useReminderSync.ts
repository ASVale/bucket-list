import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { planReminders, type PlannedReminder } from '@/core';
import { deviceZone } from '@/core/rewards/calendar';
import { yearsWithTicks } from '@/core/wrapped/period';
import { myTrackers } from '@/state/rewards';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { useCollections } from '@/state/useList';

import { cancelAll, sync } from './device';

/** Long enough that ticking off a whole shopping list plans once. */
const SETTLE_MS = 1500;

function planNow(): PlannedReminder[] {
  const { order, meta, lists, trackers } = useStore.getState();
  return planReminders({
    collections: order.filter((id) => !meta[id]?.archived).map((id) => lists[id]),
    trackers,
    settings: useSettings.getState().reminders,
    yearsWithTicks: yearsWithTicks(Object.values(lists), myTrackers(trackers), deviceZone),
    now: new Date(),
  });
}

/**
 * Keeps the reminders waiting on the device in step with the lists and the
 * user's choices. Mount it once, at the root: see README.md. It never causes a
 * re-render and never asks for permission.
 */
export function useReminderSync(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const isReady = () => useStore.getState().hydrated && useSettings.getState().hydrated;
    const isOn = () => useSettings.getState().reminders.enabled;

    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      // Planning before saved lists are read would cancel everything.
      if (isReady() && isOn()) void sync(planNow());
    };
    const soon = () => {
      if (!isReady() || !isOn()) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, SETTLE_MS);
    };

    const stopLists = useStore.subscribe((state, before) => {
      if (
        state.hydrated !== before.hydrated ||
        state.trackers !== before.trackers ||
        state.lists !== before.lists ||
        state.meta !== before.meta ||
        state.order !== before.order
      ) {
        soon();
      }
    });
    const stopSettings = useSettings.subscribe((state, before) => {
      if (before.hydrated && before.reminders.enabled && !state.reminders.enabled) {
        if (timer) clearTimeout(timer);
        timer = null;
        void cancelAll();
      } else if (state !== before) {
        soon();
      }
    });
    const appState = AppState.addEventListener('change', (state) => {
      // Coming back: the date may have moved on, or permission been given.
      if (state === 'active') soon();
      // Leaving with a change not yet planned: timers stop in the background,
      // and the reminder for something just ticked must not still arrive.
      else if (timer) run();
    });
    soon();

    return () => {
      if (timer) clearTimeout(timer);
      stopLists();
      stopSettings();
      appState.remove();
    };
  }, []);
}

/**
 * The reminders that are planned, soonest first, for showing in the app (all
 * there is on web). Pass true to see the plan as if reminders were switched on.
 */
export function useReminderPlan(preview = false): PlannedReminder[] {
  const collections = useCollections();
  const trackers = useStore((state) => state.trackers);
  const lists = useStore((state) => state.lists);
  const settings = useSettings((state) => state.reminders);
  const [now] = useState(() => new Date());
  return useMemo(
    () =>
      planReminders({
        collections,
        trackers,
        settings: preview ? { ...settings, enabled: true } : settings,
        yearsWithTicks: yearsWithTicks(Object.values(lists), myTrackers(trackers), deviceZone),
        now,
      }),
    [collections, lists, trackers, settings, now, preview],
  );
}
