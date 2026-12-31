import { useRootNavigationState, useRouter, useSegments, type Href } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';

import { EraseDevice } from '../settings/EraseDevice';
import { InkButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { entryFor } from './entry';
import { BucketScreen } from '../brand/BucketLoad';

/**
 * Sends whoever is here where they belong (see `entry.ts`). The root layout has
 * already asked who that is.
 * Until that is settled the page is only the logo being written, so nobody sees a screen they
 * are about to be taken away from.
 */
export function EntryGuard({ children, onSettled }: { children: ReactNode; onSettled: () => void }) {
  const router = useRouter();
  const status = useSession((state) => state.status);
  const failed = useSession((state) => state.startError !== null);
  const segments = useSegments() as string[];
  const mounted = Boolean(useRootNavigationState()?.key);
  const to = entryFor(status, segments);
  const settled = status !== 'loading' && to === null;

  useEffect(() => {
    if (to && mounted) router.replace(to as Href);
  }, [to, mounted, router]);
  useEffect(() => {
    if (settled || failed) onSettled();
  }, [settled, failed, onSettled]);

  return (
    <View style={styles.fill}>
      {children}
      {settled ? null : <View style={styles.cover}>{failed ? <CouldNotStart /> : <BucketScreen label="Opening Bucket List" quiet />}</View>}
    </View>
  );
}

/** The device would not say who is signed in. Rare, and usually passing. */
function CouldNotStart() {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={[styles.failed, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
      <LiveView style={styles.words}>
        <Text style={styles.title} accessibilityRole="header">
          Bucket List couldn’t open
        </Text>
        <Text style={styles.text}>
          Bucket List could not read who is signed in on this device. Your lists are safe. It usually works
          the second time.
        </Text>
      </LiveView>
      <InkButton label="Try again" onPress={() => void useSession.getState().start()} style={styles.button} />
      <EraseDevice
        title="If it still won’t open"
        why="You can clear everything off this device and begin again. It needs no account."
        onShown={() => scroll.current?.scrollToEnd({ animated: true })}
        // The guard itself moves on as soon as nobody is signed in.
        onErased={() => {}}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
  failed: { flexGrow: 1, justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 460, paddingHorizontal: space.xl },
  words: { gap: space.md },
  title: { fontFamily: font.inter.bold, fontSize: 26, lineHeight: 33, letterSpacing: -0.7, color: colors.ink },
  text: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: colors.pencil },
  button: { marginTop: space.xl, marginBottom: space.xxxl },
});
