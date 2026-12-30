import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '../layout';
import { colors, radius } from '../tokens';

const MAX_WIDTH = 560;
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The card a sheet route is shown on in a browser: up from the foot on a narrow
 * window, a centred card on a wide one. A press outside it, or Escape, puts it
 * away. On a device the system draws the sheet and this adds nothing.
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && router.canGoBack()) router.back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  const entering = reduced
    ? FadeIn.duration(120)
    : centred
      ? ZoomIn.withInitialValues({ transform: [{ scale: 0.95 }] }).duration(200)
      : SlideInDown.duration(260);

  return (
    <View style={[styles.room, centred ? styles.centre : styles.foot]}>
      <Animated.View entering={FadeIn.duration(160)} style={styles.scrim} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close this card"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        entering={entering}
        accessibilityViewIsModal
        style={[
          styles.card,
          centred
            ? { height: Math.min(height * 0.88, 820), borderRadius: radius.sheet }
            : { height: height * 0.94, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
        ]}>
        <SafeAreaInsetsContext.Provider value={centred ? NO_INSETS : { ...NO_INSETS, bottom: insets.bottom }}>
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
