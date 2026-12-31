import { useRouter } from 'expo-router';
import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '../layout';
import { colors, radius } from '../tokens';
import { BAR_GAP, BarHeight } from './room';

const MAX_WIDTH = 560;
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The card a sheet route is shown on in a browser: up from the foot on a narrow
 * window, where it stands on the tab bar, a centred card on a wide one. A press
 * outside it, or Escape, puts it away. On a device the system draws the sheet and
 * this adds nothing.
 */
export function SheetFrame({ children }: { children: ReactNode }) {
  return Platform.OS === 'web' ? <WebSheet>{children}</WebSheet> : <>{children}</>;
}

function WebSheet({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { size, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const centred = size === 'regular';
  // The tab bar, and what is below it.
  const under = useContext(BarHeight) ? insets.bottom - BAR_GAP : 0;

  // By hand and not `useModal`: whatever is laid over this card has to hear Escape first.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !router.canGoBack()) return;
      // One card at a time, where one was opened from another.
      event.preventDefault();
      router.back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);
  const card = useRef<ViewInstance>(null);
  useEffect(() => {
    const page = card.current as unknown as HTMLElement | null;
    const before = document.activeElement as HTMLElement | null;
    if (page && !page.contains(before)) {
      page.style.outline = 'none';
      page.focus({ preventScroll: true });
    }
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const entering = reduced
    ? FadeIn.duration(120)
    : centred
      ? ZoomIn.withInitialValues({ transform: [{ scale: 0.95 }] }).duration(200)
      : SlideInDown.duration(260);

  return (
    <View style={[styles.room, centred ? styles.centre : styles.foot, { paddingBottom: under }]}>
      <Animated.View entering={FadeIn.duration(160)} style={styles.scrim} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close this card"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        ref={card}
        entering={entering}
        role="dialog"
        aria-modal
        tabIndex={-1}
        accessibilityViewIsModal
        style={[
          styles.card,
          centred
            ? { height: Math.min(height * 0.88, 820), borderRadius: radius.sheet }
            : { height: height * 0.94 - under, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
        ]}>
        <SafeAreaInsetsContext.Provider value={centred ? NO_INSETS : { ...NO_INSETS, bottom: insets.bottom - under }}>
          {children}
        </SafeAreaInsetsContext.Provider>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, alignItems: 'center' },
  centre: { justifyContent: 'center' },
  foot: { justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(27,20,10,0.42)' },
  card: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    overflow: 'hidden',
    backgroundColor: colors.card,
    boxShadow: '0px 18px 48px rgba(20,14,4,0.38)',
  },
});
