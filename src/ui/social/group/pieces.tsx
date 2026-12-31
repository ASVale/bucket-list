/** Small pieces a group's screens are made of. */
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, SlideInDown, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { Collection, CollectionId, FormId, ListKind, Wording } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useList } from '@/state/useList';
import { font } from '@/theme/fonts';

import { useLive } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { UNEVEN } from '../../home/look';
import { miniatureFor } from '../../launcher/miniatures';
import { useOurs } from '../../launcher/useOurs';
import { useLayout } from '../../layout';
import { useLarger } from '../../shell/larger';
import { Over } from '../../shell/Over';
import { colors, minTouch, space } from '../../tokens';
import { wordsFor } from '../words';

// --- A list by its picture ---------------------------------------------------

export interface TileProps {
  listId: CollectionId;
  title: string;
  width: number;
  height: number;
  formId?: FormId;
  kind?: ListKind;
  wording?: Wording;
}

/** A list as the thing it looks like, with its name on it and nothing else. */
export function Artwork({ listId, title, width, height, formId, kind = 'queue', wording, press }: TileProps & { press?: ReturnType<typeof useSharedValue<number>> }) {
  const still = useSharedValue(0);
  const list = useList(listId);
  // In the same colours as on the home page, where a group's copy is told from one's own.
  const ours = useOurs(listId);
  const own = list?.collection;
  const form = own?.formId ?? formId ?? 'plain';
  const collection = useMemo<Collection>(
    () => own ?? { id: listId, title, kind, formId: form, ranked: false, items: [], wording: wording ?? wordsFor(form) },
    [own, listId, title, kind, form, wording],
  );
  const { Component } = miniatureFor(form);
  return (
    <View
      pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width, height }}>
      <Component
        collection={collection} stats={list?.stats ?? null} next={list?.next ?? null} todo={list?.todo} latest={list?.done[0] ?? null} done={list?.done}
        ours={ours} width={width} height={height} press={press ?? still}
      />
    </View>
  );
}

/** The same, to be pressed. */
export function Tile({ label, hint, onPress, style, children, ...art }: TileProps & {
  label?: string; hint: string; onPress: () => void; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? art.title}
      accessibilityHint={hint}
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={onPress}
      style={({ pressed }) => [style, { opacity: reduced && pressed ? 0.7 : 1 }]}>
      <Artwork {...art} press={press} />
      {children}
    </Pressable>
  );
}

// --- Marks --------------------------------------------------------------------

/** A box drawn by hand, ticked in green or not. */
export function TickBox({ ticked, size = 28, ink = colors.ink }: { ticked: boolean; size?: number; ink?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <Path d="M5.6 6.4Q14 5.2 22.8 5.9Q22.2 14 23 22.6Q14 23.4 5.2 22.5Q5.9 14 5.6 6.4Z" fill="none" stroke={ink} strokeWidth={1.7} strokeLinejoin="round" />
      {ticked ? <Path d="M8.5 14.6Q11.4 16.4 13 20.2Q17 10.6 25.4 3.4" fill="none" stroke={colors.tickGreen} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}

const MARKS = {
  back: 'M15 5L8 12L15 19',
  more: 'M6 12H6.01M12 12H12.01M18 12H18.01',
  plus: 'M12 5V19M5 12H19',
  on: 'M9 5L16 12L9 19',
  comment: 'M4 5.5H20V16.5H11L6.8 20V16.5H4Z',
  close: 'M6 6L18 18M18 6L6 18',
} as const;

export function Mark({ name, size = 24, colour = colors.ink, weight = 1.9 }: { name: keyof typeof MARKS; size?: number; colour?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d={MARKS[name]} fill="none" stroke={colour} strokeWidth={name === 'more' ? weight * 1.8 : weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A picture for a button, with room for a finger round it. */
export function MarkButton({ name, label, onPress, colour, style }: {
  name: keyof typeof MARKS; label: string; onPress: () => void; colour?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.mark, style, { opacity: pressed ? 0.5 : 1 }]}>
      <Mark name={name} colour={colour} />
    </Pressable>
  );
}

// --- Buttons ------------------------------------------------------------------

/** The one thing to do on a page: ink from edge to edge. */
export function WideButton({ label, onPress, plus = false, outline = false, disabled = false, busy = false }: {
  label: string; onPress: () => void; plus?: boolean; outline?: boolean; disabled?: boolean; busy?: boolean;
}) {
  const ink = outline ? colors.ink : colors.card;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} aria-disabled={disabled} aria-busy={busy} disabled={disabled || busy}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.wide, outline ? styles.outline : styles.filled, disabled && { opacity: 0.4 },
        pressed && { transform: [{ translateY: 1.5 }, { scale: 0.99 }] },
      ]}>
      {plus ? <Mark name="plus" size={18} colour={ink} weight={2.6} /> : null}
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.wideText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

// --- What has just happened -----------------------------------------------------

export interface ToastWords {
  /** A new one each time, so that the next has its own seconds. */
  key: number;
  title: string;
  line?: string;
  tile?: Pick<TileProps, 'listId' | 'title'>;
  action?: { label: string; spoken: string; onPress: () => void };
}

let serial = 0;
export const toastKey = () => ++serial;
/** Long enough to read it, find the button and press it. Not counted while something is over the page. */
const STAYS_MS = 8000;

/** What has just happened, on a dark slip over the foot of the page, with the one thing there is to do about it. */
export function Toast({ words, bottom, onGone }: { words: ToastWords; bottom: number; onGone: (key: number) => void }) {
  const reduced = useReducedMotion();
  const { lines } = useLarger();
  const seen = useIsFocused();
  const { key, title, line, tile, action } = words;
  const live = useLive([title, line].filter(Boolean).join('. '));
  useEffect(() => {
    if (!seen) return;
    const timer = setTimeout(() => onGone(key), STAYS_MS);
    return () => clearTimeout(timer);
  }, [key, onGone, seen]);
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(220)}
      exiting={reduced ? undefined : FadeOut.duration(150)}
      style={[styles.toast, { bottom }]}>
      {tile ? <Artwork {...tile} width={58} height={44} /> : null}
      <View style={styles.toastWords} {...live}>
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(line ? 1 : 3)} style={styles.toastTitle}>{title}</Text>
        {line ? <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)} style={styles.toastLine}>{line}</Text> : null}
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={action.spoken}
          onPress={() => {
            haptic.tap();
            onGone(key);
            action.onPress();
          }}
          style={({ pressed }) => [styles.toastButton, { opacity: pressed ? 0.6 : 1 }]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.toastAction}>{action.label}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

// --- Laid over the page ------------------------------------------------------------

/**
 * A sheet of card over the page: up from the foot of a phone, in the middle of
 * anything wider. `tall` takes all the room there is, so that nothing jumps as
 * what is in it changes.
 */
export function Rise({ title, closeLabel = 'Done', onClose, onBack, tall = false, foot, children }: {
  title: string; closeLabel?: string; onClose: () => void; onBack?: () => void; tall?: boolean;
  /** Stays in view under what scrolls. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const { size, height, width } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const card = size !== 'compact';
  const edge = width < 360 ? 16 : 20;
  return (
    <Over label={title} onClose={onClose}>
      <View style={[styles.room, { paddingTop: insets.top + (card ? 28 : 44) }, card && styles.roomCard]}>
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)} style={styles.shade}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={`Close, ${title}`} accessibilityRole="button" />
        </Animated.View>
        <Animated.View
          entering={reduced ? undefined : card ? FadeInDown.duration(220) : SlideInDown.duration(280)}
          style={[styles.rise, card ? [styles.riseCard, { maxHeight: height * 0.86 }, tall && { height: Math.min(780, height * 0.86) }] : tall && { flex: 1 }]}>
          <View style={[styles.riseHead, { paddingHorizontal: edge }]}>
            {onBack ? <MarkButton name="back" label="Back" onPress={onBack} style={{ marginLeft: -12 }} /> : null}
            <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.riseTitle}>{title}</Text>
            <Pressable
              accessibilityRole="button" accessibilityLabel={closeLabel}
              onPress={() => {
                haptic.tap();
                onClose();
              }}
              style={({ pressed }) => [styles.riseClose, { opacity: pressed ? 0.5 : 1 }]}>
              <Text maxFontSizeMultiplier={PLAIN} style={styles.riseCloseText}>{closeLabel}</Text>
            </Pressable>
          </View>
          <ScrollView
            style={tall ? styles.fill : styles.shrink} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: edge, paddingBottom: foot ? space.lg : insets.bottom + space.xl }}>
            {children}
          </ScrollView>
          {foot ? <View style={[styles.riseFoot, { paddingHorizontal: edge, paddingBottom: insets.bottom + space.md }]}>{foot}</View> : null}
        </Animated.View>
      </View>
    </Over>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexGrow: 0, flexShrink: 1 },
  mark: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  wide: { minHeight: 48, paddingHorizontal: space.lg, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, ...UNEVEN },
  filled: { backgroundColor: colors.ink },
  outline: { backgroundColor: colors.card, borderWidth: 1.8, borderColor: colors.ink },
  wideText: { flexShrink: 1, textAlign: 'center', fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22 },
  toast: {
    position: 'absolute', left: 14, right: 14, maxWidth: 440, marginHorizontal: 'auto', minHeight: 60, zIndex: 30,
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingRight: 8, paddingVertical: 8,
    backgroundColor: '#22211E', ...UNEVEN, boxShadow: '0px 12px 30px rgba(30,20,5,0.4)',
  },
  toastWords: { flex: 1, minWidth: 0 },
  toastTitle: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: '#FFFFFF' },
  toastLine: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 19, color: '#D9D4C8' },
  toastButton: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  toastAction: { fontFamily: font.inter.bold, fontSize: 15, lineHeight: 20, color: colors.highlighter },
  room: { flex: 1, justifyContent: 'flex-end' },
  roomCard: { justifyContent: 'center', alignItems: 'center' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(43,36,22,0.46)' },
  rise: { flexShrink: 1, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden', boxShadow: '0 -8px 30px rgba(43,36,22,0.28)' },
  riseCard: { width: 520, borderRadius: 18 },
  riseHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingTop: 16, paddingBottom: space.sm },
  riseTitle: { flex: 1, fontFamily: font.inter.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.6, color: colors.ink },
  riseClose: { minHeight: minTouch, minWidth: minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  riseCloseText: { fontFamily: font.inter.medium, fontSize: 15.5, lineHeight: 21, color: colors.ink, textDecorationLine: 'underline' },
  riseFoot: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.card },
});
