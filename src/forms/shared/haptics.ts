/**
 * Haptics with names that say what happened, so every form feels consistent.
 * All of them are safe to call anywhere: they do nothing on web, or
 * when turned off in Settings, and never throw.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettings } from '@/state/settings';

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

function run(effect: () => Promise<void>) {
  if (!supported || !useSettings.getState().haptics) return;
  effect().catch(() => {});
}

export const haptic = {
  /** A light tap: pressing a button, picking something up. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A firmer knock: something lands, snaps or sticks. */
  thud: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** The heaviest knock: a stamp, a tear completing. */
  slam: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  /** A tiny click: each step of a spinning randomiser, a drag crossing a slot. */
  step: () => run(() => Haptics.selectionAsync()),
  /** The "done" feeling: play once when a tick completes. */
  ticked: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something was undone or refused. */
  warned: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
