import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { keepInStep } from './index';

const EVERY_MS = 20_000;

/** While this list is in front: what was done on it on another device comes in by itself. With no account it does nothing. */
export function useKeepInStep(): void {
  useFocusEffect(useCallback(() => {
    keepInStep(EVERY_MS / 2);
    const timer = setInterval(() => keepInStep(EVERY_MS / 2), EVERY_MS);
    return () => clearInterval(timer);
  }, []));
}
