/**
 * Seeing what others do while the app is open. Nothing is pushed to it, so it asks: when
 * a page is come to, and now and then while a group's own is in front. Behind another
 * page, or with the app out of sight, nothing is asked. With no server there is nobody
 * to ask about, and this does nothing.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

import { getBackend } from '@/services/backend';

export const ASK_EVERY_MS = 20_000;

/** @param often for a group's page or list: goes on asking while it is in front */
export function useLive(often: boolean): void {
  useFocusEffect(useCallback(() => {
    const backend = getBackend();
    if (!backend.refresh) return;
    const ask = () => {
      if (AppState.currentState === 'active') void backend.refresh?.();
    };
    ask();
    if (!often) return;
    const timer = setInterval(ask, ASK_EVERY_MS);
    return () => clearInterval(timer);
  }, [often]));
}
