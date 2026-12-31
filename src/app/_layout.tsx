import { Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { warmEngine } from '@/forms/shared/engine';
import { forgetSaved } from '@/forms/shared/saved';
import { onErase } from '@/services/backend';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { watchWording } from '@/state/wording';
import { startFonts, stationeryFonts } from '@/theme/fonts';
import { loadFonts, useFontsReady } from '@/theme/loading';
import { NoticeHost } from '@/ui/privacy/NoticeHost';
import { SavingHost } from '@/ui/saving/SavingHost';
import { BarHost, ScreenRoom } from '@/ui/shell/Bar';
import { CeremonySlot } from '@/ui/shell/CeremonySlot';
import { fetchNextScreens } from '@/ui/shell/ahead';
import { mayDraw } from '@/ui/shell/entry';
import { EntryGuard } from '@/ui/shell/EntryGuard';
import { clearFirstPaint } from '@/ui/shell/firstPaint';
import { presentationOf, screenOptionsFor } from '@/ui/shell/screens';
import { SheetFrame } from '@/ui/shell/SheetFrame';
import { RootSpilt, ScreenCatch } from '@/ui/shell/Spilt';
import { StartUp } from '@/ui/shell/StartUp';
import { SocialRewards } from '@/ui/social/useSocialRewards';
import { colors } from '@/ui/tokens';

SplashScreen.preventAutoHideAsync();
// Who is here is found out while the fonts load, not after. EntryGuard acts on it.
void useSession.getState().start();

/** Whatever breaks, there is a way back: never a blank page. */
export { RootSpilt as ErrorBoundary };

/** Opening a link straight to a list or a sheet still has home behind it. */
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  // Only what the first screen is set in; everything else loads when needed.
  const ready = useFontsReady(startFonts);
  // Artwork kept for next time (in a browser) is a copy of what the lists say:
  // it goes when the device is cleared, and when anything is taken off a list.
  useEffect(() => {
    const forget = () => void forgetSaved().catch(() => {});
    const stops = [onErase(forgetSaved), watchWording(useStore, forget)];
    return () => stops.forEach((stop) => stop());
  }, []);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.paper }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Screens />
        <StartUp />
        <SocialRewards />
        <NoticeHost />
        <SavingHost />
        <CeremonySlot />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Screens() {
  const status = useSession((state) => state.status);
  const segments = useSegments() as string[];
  const onSettled = useCallback(() => {
    SplashScreen.hideAsync();
    clearFirstPaint();
    // With the first screen up, fetch what the sheets and other screens use;
    // on web, also the list screen and the engine the forms are drawn with.
    setTimeout(() => {
      void loadFonts(stationeryFonts).then(warmEngine);
      fetchNextScreens();
    }, 400);
  }, []);
  return (
    <EntryGuard onSettled={onSettled}>
      <BarHost>
        {/* How each route arrives is decided by its name: see screens.ts. */}
        <Stack
          screenOptions={({ route }) => ({
            headerShown: false,
            contentStyle: { backgroundColor: presentationOf(route.name) === 'sheet' ? 'transparent' : colors.paper },
            ...screenOptionsFor(route.name, { os: Platform.OS }),
          })}
          screenLayout={({ route, children }) =>
            // Not even under a cover: see mayDraw.
            !mayDraw(status, route.name, segments) ? (
              <></>
            ) : route.name === 'list/[id]' ? (
              // Its own layout gives each of its screens their room.
              <ScreenCatch>{children}</ScreenCatch>
            ) : (
              <ScreenRoom name={route.name}>
                {presentationOf(route.name) === 'sheet' ? (
                  <SheetFrame>
                    <ScreenCatch>{children}</ScreenCatch>
                  </SheetFrame>
                ) : (
                  <ScreenCatch>{children}</ScreenCatch>
                )}
              </ScreenRoom>
            )
          }
        />
      </BarHost>
    </EntryGuard>
  );
}
