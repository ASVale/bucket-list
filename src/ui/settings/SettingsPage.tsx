import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { DISMISS_ON_DRAG } from '../keyboard';
import { sage } from '../me/look';
import { useLarger, wholeWords } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';

export interface Pane {
  /** How much of the window the page has. */
  width: number;
  /** The menu is beside it, so nothing needs a way back to it. */
  beside: boolean;
}

const PaneContext = createContext<Pane>({ width: 0, beside: false });
export const PaneProvider = PaneContext.Provider;
export const usePane = () => useContext(PaneContext);

/** Wide enough for two columns of cards. */
const TWO_COLUMNS = 760;

const Scroller = createContext<{ toEnd: () => void; to: (y: number) => void }>({ toEnd: () => {}, to: () => {} });
/** Bring the foot of the page, or a point on it, into view. */
export const useScroller = () => useContext(Scroller);

/**
 * A page of settings: its name along the top, and cards under it. `parent` is
 * where Back goes if there is nothing behind this page; a page without one is
 * on the menu itself and goes back to that.
 */
export function SettingsPage({ title, parent, left, right, children }: {
  title: string;
  parent?: string;
  /** Two columns where they fit, one after the other where they do not. */
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, beside } = usePane();
  const scroller = useRef<ScrollViewInstance>(null);
  const two = Boolean(right) && width >= TWO_COLUMNS;
  const gutter = width >= 600 ? 28 : width < 360 ? 12 : 16;
  const measure = Math.min(width - gutter * 2, two ? 960 : 600);
  const { k } = useLarger();
  const size = wholeWords(title, 24 * k, width - gutter * 2 - minTouch, 0.56);
  const back = !beside || parent !== undefined;

  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />
      <View style={[styles.head, { paddingTop: insets.top + space.sm }]}>
        <View style={[styles.bar, { width: measure }]}>
            {back ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => {
                  haptic.tap();
                  if (router.canGoBack()) router.back();
                  else router.replace((parent ?? '/settings') as Href);
                }}
                style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
                <IconChevronLeft size={24} color={colors.ink} strokeWidth={2.2} />
              </Pressable>
            ) : null}
          <Text style={[styles.title, { fontSize: size, lineHeight: size * 1.3 }]} allowFontScaling={false} accessibilityRole="header">{title}</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Scroller.Provider
          value={{
            toEnd: () => scroller.current?.scrollToEnd({ animated: true }),
            to: (y) => scroller.current?.scrollTo({ y: Math.max(0, y - space.lg), animated: true }),
          }}>
          <ScrollView
            ref={scroller}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DISMISS_ON_DRAG}
            contentContainerStyle={{
              width: measure,
              alignSelf: 'center',
              paddingTop: space.xl,
              paddingBottom: insets.bottom + space.xxxl,
              gap: space.xl,
            }}>
            {two ? (
              <View style={styles.columns}>
                <View style={styles.column}>{left}</View>
                <View style={styles.column}>{right}</View>
              </View>
            ) : (
              <>
                {left}
                {right}
              </>
            )}
            {children}
          </ScrollView>
        </Scroller.Provider>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  head: { backgroundColor: sage.paper, paddingBottom: space.sm },
  bar: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', minHeight: 52 },
  back: { width: minTouch, height: minTouch, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minWidth: 0, fontFamily: font.inter.bold, letterSpacing: -0.7, color: colors.ink },
  columns: { flexDirection: 'row', gap: 28 },
  column: { flex: 1, minWidth: 0, gap: space.xl },
});
