import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useReminderSync, useTappedReminder } from '@/services/notifications';
import { onErase } from '@/services/backend';
import { watchPictures } from '@/services/pictures';
import { noteFirstOpen } from '@/state/calendarGiven';
import { connectRewards, refreshRewards } from '@/state/rewards';
import { flushSaves } from '@/state/saving';
import { getCollection, useStore } from '@/state/store';

import { resetHome } from '../home/homeStore';
import { openOnList } from './openOnList';

/**
 * Things that run for as long as the app is open and draw nothing: reminders
 * kept in step, a tapped reminder followed, rewards listening to the lists.
 * Permission to notify is never asked for here, only from a tap.
 */
export function StartUp() {
  useReminderSync();
  const [tapped, clear] = useTappedReminder();
  const ready = useStore((state) => state.hydrated);

  useEffect(() => {
    if (!tapped || !ready) return;
    clear();
    if ('to' in tapped) {
      router.push('/wrapped');
      return;
    }
    if (!getCollection(tapped.collectionId)) return; // deleted since
    openOnList(tapped.collectionId, tapped.itemId);
  }, [tapped, ready, clear]);

  useEffect(() => {
    const disconnect = connectRewards(useStore);
    // A new day or week may have begun while the app was away.
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshRewards();
    });
    return () => {
      disconnect();
      app.remove();
    };
  }, []);

  // Whatever is still waiting to be saved goes now, and what would not save before is tried again.
  useEffect(() => {
    const app = AppState.addEventListener('change', () => void flushSaves());
    return () => app.remove();
  }, []);

  // The day a month is counted from before there is a calendar on Me.
  useEffect(() => void noteFirstOpen(), []);

  // A picture goes when the last thing that had it does.
  useEffect(() => watchPictures(useStore), []);

  // Erasing your data clears storage; this forgets what is still in memory.
  useEffect(() => onErase(resetHome), []);

  return null;
}
