import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { DeskPaper } from '../launcher/DeskPaper';
import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { colors, space, type } from '../tokens';
import { BackMark } from './BackMark';
import { ListsPane } from './ListsPane';
import { detour, resetFlow, type Page } from './flow';
import { KeeperCard } from './KeeperCard';
import { pageWidth } from './StepPage';
import { generalProblem } from './words';
import { LiveText } from '../a11y/Live';

let leaving: ReturnType<typeof setTimeout> | undefined;

/**
 * The paper that sign-up happens on. The card being filled in lies on it the
 * whole way through; the questions are pages laid beside it (wide) or under it
 * (phone).
 */
export function OnboardingShell() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const layout = useLayout();
  const { size, width, gutter } = layout;
  const segments = useSegments() as string[];
  const inside = segments[0] === '(onboarding)';
  const page = ((inside && segments[1]) || 'welcome') as Page;
  const loading = useSession((state) => state.status === 'loading');
  const startError = useSession((state) => state.startError);

  // The root layout starts the session; this only helps if it has not yet.
  useEffect(() => {
    if (useSession.getState().status === 'loading') void useSession.getState().start();
  }, []);

  useEffect(() => {
    if (loading || !inside) return;
    const elsewhere = detour(page);
    if (elsewhere) router.replace(elsewhere);
  }, [page, inside, loading, router]);

  // Whatever was typed is forgotten when sign-up is left, by any door.
  // (Not at once: refreshing code while developing unmounts for a moment too.)
  useEffect(() => {
    clearTimeout(leaving);
    return () => {
      leaving = setTimeout(resetFlow, 50);
    };
  }, []);

  const wide = size === 'regular';
  const welcome = page === 'welcome';
  const margin = size === 'medium' ? (width - 520) / 2 : Math.min(gutter, 16);

  if (loading) {
    return (
      <View style={styles.desk}>
        <DeskPaper />
        {startError ? (
          <View style={styles.stuck}>
            <LiveText style={styles.stuckText}>
              {generalProblem(startError)}
            </LiveText>
            <InkButton label="Try again" onPress={() => void useSession.getState().start()} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.desk, wide && styles.beside]}>
      <DeskPaper />
      {welcome ? null : wide ? (
        <ListsPane key="lists" page={page} width={width - pageWidth(layout)} />
      ) : (
        <View
          key="strip"
          style={[styles.strip, { paddingTop: insets.top + space.sm, paddingHorizontal: margin }]}>
          <BackMark page={page} />
          <KeeperCard page={page} width={(size === 'medium' ? 520 : width - margin * 2) - 48} small />
        </View>
      )}
      <View
        key="page"
        style={welcome ? styles.fill : wide ? [styles.sheet, { width: pageWidth(layout) }] : [styles.fill, styles.laid]}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: reduced ? 'fade' : 'slide_from_right',
            contentStyle: { backgroundColor: colors.card },
          }}>
          <Stack.Screen name="welcome" options={{ contentStyle: { backgroundColor: 'transparent' } }} />
        </Stack>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.paper },
  beside: { flexDirection: 'row' },
  fill: { flex: 1 },
  strip: { flexDirection: 'row', alignItems: 'flex-start', paddingBottom: space.md, zIndex: 2 },
  laid: { boxShadow: '0px -2px 10px rgba(50,40,20,0.16)' },
  sheet: { boxShadow: '-6px 0px 24px rgba(50,40,20,0.18)' },
  stuck: { flex: 1, justifyContent: 'center', alignSelf: 'center', maxWidth: 360, padding: space.xl, gap: space.lg },
  stuckText: { fontFamily: font.inter.medium, fontSize: type.body, lineHeight: 23, color: colors.ink },
});
