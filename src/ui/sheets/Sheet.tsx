import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  type ScrollViewInstance,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/forms/shared/haptics';
import { moment } from '@/forms/shared/moments';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors, minTouch, space, type } from '../tokens';
import { setName } from '../launcher/format';

/** Where the red margin line falls, from the left edge of the card. */
const MARGIN_X = 42;
/** Where writing starts. */
export const INDENT = MARGIN_X + 14;
export const EDGE = 20;
/** Enough unused lines to reach the foot of a tall card. */
const BLANK_LINES = 26;

/** Close the sheet, or go to the list if it was opened straight from a URL. */
export function useCloseSheet(listId: string | undefined): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(listId ? `/list/${listId}` : '/');
  }, [router, listId]);
}

const ScrollToFoot = createContext<() => void>(() => {});

/** Scrolls the card to its foot, where its confirmations appear. */
export function useScrollToFoot(): () => void {
  return useContext(ScrollToFoot);
}

export interface SheetProps {
  /** Small line above the title: which list this card belongs to. */
  eyebrow: string;
  title: string;
  closeLabel: 'Close' | 'Done';
  onClose: () => void;
  /** Written straight under the title. */
  under?: ReactNode;
  children?: ReactNode;
}

/**
 * The index card both sheets are written on: a red margin down the left, the
 * title on the top line, everything else hung off the margin.
 */
export function Sheet({ eyebrow, title, closeLabel, onClose, under, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { scale, large, width } = useWordSize();
  // Bigger still, but never so big that a word of it is broken in two.
  const size = large
    ? setName(title, { width: (Math.min(width, 560) - INDENT - EDGE) / scale, ratio: 0.58, min: 15, max: type.title, lines: 20 }).size
    : type.title;
  const scroller = useRef<ScrollViewInstance>(null);
  const [scrolled, setScrolled] = useState(false);
  const toFoot = useCallback(() => scroller.current?.scrollToEnd({ animated: true }), []);
  useEffect(() => moment('sheet-in'), []);
  // On iOS this is a native sheet that starts below the status bar, under its
  // own grabber; elsewhere it is an ordinary full-height screen.
  const top = Platform.OS === 'ios' ? 26 : insets.top + space.lg;
  return (
    <View style={styles.sheet}>
      <View style={styles.column}>
        <View style={[styles.marginLine, { left: MARGIN_X }]} />
        <View style={[styles.marginLine, { left: MARGIN_X + 3, opacity: 0.35 }]} />
        {/* Stays put, so that there is always a way out and nothing is cut by the card's round corners. */}
        <View style={[styles.head, { paddingTop: top }]}>
          <Text style={styles.eyebrow} numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={PLAIN}>
            {eyebrow}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel === 'Done' ? 'Done, close this card' : 'Close this card'}
            onPress={() => {
              haptic.tap();
              onClose();
            }}
            style={({ pressed }) => [styles.close, large && styles.closeLarge, { opacity: pressed ? 0.5 : 1 }]}>
            <Sketch mark="box" color={colors.pencil} strokeWidth={1.2} seed={8} style={styles.closeBox} />
            <Text style={styles.closeText} maxFontSizeMultiplier={PLAIN}>{closeLabel}</Text>
          </Pressable>
          {scrolled ? <View style={styles.headRule} /> : null}
        </View>
        <ScrollView
          ref={scroller}
          style={styles.fill}
          scrollEventThrottle={32}
          onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 2)}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.title, large && { fontSize: size, lineHeight: size * 1.18 }]} accessibilityRole="header">
            {title}
          </Text>
          {under ? <View style={styles.under}>{under}</View> : null}
          <View style={styles.topRule} />
          <ScrollToFoot.Provider value={toFoot}>{children}</ScrollToFoot.Provider>
          <View style={[styles.blank, { minHeight: insets.bottom + space.xxxl }]}>
            {Array.from({ length: BLANK_LINES }, (_, index) => (
              <View key={index} style={styles.blankLine} />
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

export type MarginMark = 'open' | 'done' | 'late' | 'none';

/** One entry on the card, with its state pencilled in the margin. */
export function Entry({
  mark = 'none',
  label,
  children,
}: {
  mark?: MarginMark;
  label?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.entry}>
      {mark === 'open' ? <Sketch mark="ring" seed={4} strokeWidth={1.3} style={styles.openMark} /> : null}
      {mark === 'done' ? <PencilTick /> : null}
      {mark === 'late' ? (
        <Text maxFontSizeMultiplier={PLAIN} aria-hidden style={styles.late}>
          !
        </Text>
      ) : null}
      {label ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.label} accessibilityRole="header">
          {label}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function PencilTick() {
  return (
    <View pointerEvents="none" style={styles.tick}>
      <View style={styles.tickShort} />
      <View style={styles.tickLong} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { flex: 1, backgroundColor: colors.card, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 560 },
  marginLine: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: colors.margin },
  headRule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.rule },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: INDENT,
    paddingRight: EDGE,
    gap: space.md,
  },
  eyebrow: { flex: 1, fontFamily: font.mono.medium, fontSize: 12, color: colors.pencil },
  close: { minHeight: minTouch, minWidth: 68, alignItems: 'center', justifyContent: 'center' },
  closeLarge: { minHeight: 52, paddingHorizontal: 10 },
  closeBox: { top: 5, bottom: 5 },
  closeText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  title: {
    fontFamily: font.inter.bold,
    fontSize: type.title,
    lineHeight: 33,
    letterSpacing: -0.6,
    color: colors.ink,
    marginLeft: INDENT,
    marginRight: EDGE,
    marginTop: space.xs,
  },
  under: { marginLeft: INDENT, marginRight: EDGE, marginTop: space.xs },
  topRule: {
    height: 2,
    backgroundColor: colors.ink,
    marginTop: space.md,
    marginLeft: INDENT,
    marginRight: EDGE,
  },
  entry: { marginTop: space.xl, paddingLeft: INDENT, paddingRight: EDGE },
  label: {
    fontFamily: font.inter.semibold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    marginBottom: space.sm,
  },
  // The rest of the card, ruled and empty. Clipped, so it never adds height.
  blank: { flex: 1, flexBasis: 0, overflow: 'hidden', marginLeft: INDENT, marginRight: EDGE },
  blankLine: {
    height: 34,
    flexShrink: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
    opacity: 0.6,
  },
  openMark: { left: 13, top: 4, right: undefined, bottom: undefined, width: 17, height: 17 },
  late: {
    position: 'absolute',
    left: 15,
    top: -3,
    width: 14,
    fontFamily: font.mono.bold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.margin,
  },
  tick: { position: 'absolute', left: 10, top: 2, width: 24, height: 20 },
  tickShort: {
    position: 'absolute',
    left: 3,
    top: 11,
    width: 8,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.tickGreen,
    transform: [{ rotate: '48deg' }],
  },
  tickLong: {
    position: 'absolute',
    left: 6,
    top: 8,
    width: 18,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.tickGreen,
    transform: [{ rotate: '-56deg' }],
  },
});
