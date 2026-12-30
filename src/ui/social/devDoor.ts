/**
 * A way in for the scripts that check these screens (`walk.mjs`): signs in and
 * breaks things on purpose. Development builds in a browser only; in a release
 * build `__DEV__` is false and the whole body is removed.
 */
import { Platform } from 'react-native';

if (__DEV__ && Platform.OS === 'web') {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { useSession } = require('@/state/session') as typeof import('@/state/session');
  const backend = require('@/services/backend') as typeof import('@/services/backend');
  const { socialCache } = require('@/services/backend/cache') as typeof import('@/services/backend/cache');
  const { LocalBackend } = require('@/services/backend/local/LocalBackend') as typeof import('@/services/backend/local/LocalBackend');
  const { router } = require('expo-router') as typeof import('expo-router');
  const { useRewardsStore } = require('@/state/rewards') as typeof import('@/state/rewards');
  const { useStore } = require('@/state/store') as typeof import('@/state/store');
  let offline = false;
  Object.assign(globalThis, {
    __friendsDoor: {
      useSession,
      router,
      useRewardsStore,
      useStore,
      backend,
      socialCache,
      /** Call before signing in: from then on `offline(true)` cuts the line. */
      rig: () => backend.setBackend(new LocalBackend({ isOffline: () => offline })),
      offline: (on: boolean) => (offline = on),
    },
  });
}

export {};
