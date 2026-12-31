import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useId, useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';

import { haptic } from '@/forms/shared/haptics';

import { DISMISS_ON_DRAG } from '../keyboard';
import { colors, minTouch, space } from '../tokens';
import { LabelHolder, LabelText, WOOD, WoodGrain } from './wood';

export interface Pane {
  /** How much of the window this drawer has. */
  width: number;
  /** The cabinet is standing beside it, so nothing needs a way back to it. */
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
 * An open drawer: its front along the top, its lining, and what is kept in it.
 * `parent` is where Back goes if there is nothing behind this page; a page
 * without one is a drawer itself and goes back to the cabinet.
 */
export function DrawerPage({ title, parent, left, right, children }: {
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
  const back = !beside || parent !== undefined;

  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />
      <Lining />
      <View style={[styles.front, { paddingTop: insets.top + 9 }]}>
        <WoodGrain />
        <View style={styles.bar}>
          <View style={styles.side}>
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
          </View>
          <LabelHolder style={styles.holder}>
            <View accessible accessibilityRole="header" accessibilityLabel={title}>
              <LabelText title={title} large room={width - minTouch * 2 - 50} />
            </View>
          </LabelHolder>
          <View style={styles.side} />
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

/** Drawer paper: sage, with a small sprig printed on it. */
function Lining() {
  const id = `lining${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.lining} aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={44} height={44} patternUnits="userSpaceOnUse">
            <Path
              d="M11 17V8M11 13Q7 12 6 8Q10 8 11 12M11 11Q15 10 16 6Q12 6 11 10M33 39V30M33 35Q29 34 28 30Q32 30 33 34M33 33Q37 32 38 28Q34 28 33 32"
              fill="none"
              stroke="#9DAE96"
              strokeWidth={1}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lining: { ...StyleSheet.absoluteFill, backgroundColor: '#D5DDCD' },
  front: {
    backgroundColor: WOOD.face,
    borderBottomWidth: 3,
    borderBottomColor: '#8C6431',
    paddingBottom: 9,
    paddingHorizontal: 6,
    zIndex: 1,
    // Falls into the drawer, over what is in it.
    boxShadow: '0px 6px 12px rgba(30,20,4,0.38)',
  },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  side: { width: minTouch },
  back: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  holder: { flexShrink: 1, marginHorizontal: 'auto', paddingHorizontal: 16 },
  columns: { flexDirection: 'row', gap: 28 },
  column: { flex: 1, minWidth: 0, gap: space.xl },
});
