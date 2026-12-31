import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { ItemView, Verdict } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors, space } from '../tokens';
import { INDENT } from './Sheet';
import { capitalise } from './words';

const SWAP_MS = 210;

export interface HeadToHeadProps {
  subject: ItemView;
  opponent: ItemView;
  /** The list's word for done: "watched". */
  doneWord: string;
  onAnswer: (verdict: Verdict) => void;
  onEnough: () => void;
}

/**
 * Two index cards side by side; tap the better one. The card being compared
 * against is then whisked away and the next one dealt in its place.
 */
export function HeadToHead({ subject, opponent, doneWord, onAnswer, onEnough }: HeadToHeadProps) {
  const reduced = useReducedMotion();
  // Too big to stand side by side, so one lies above the other.
  const { scale, large } = useWordSize();
  /** 1 = dealt on the table, 0 = off to the right. */
  const dealt = useSharedValue(0);
  const liftSubject = useSharedValue(0);
  const liftOpponent = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<(() => void) | null>(null);

  // A new opponent has arrived: deal it in and put the cards back down.
  useEffect(() => {
    dealt.set(reduced ? withTiming(1, { duration: 160 }) : withSpring(1, { damping: 16, stiffness: 200 }));
    liftSubject.set(withTiming(0, { duration: 160 }));
    liftOpponent.set(0);
  }, [opponent.id, dealt, liftSubject, liftOpponent, reduced]);

  // Closing the sheet mid-swap must not lose the answer just given.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      waiting.current?.();
      waiting.current = null;
    },
    [],
  );

  const choose = (verdict: Verdict) => {
    if (waiting.current) return;
    haptic.tap();
    if (verdict === 'better') liftSubject.set(withTiming(1, { duration: 90 }));
    else liftOpponent.set(withTiming(1, { duration: 90 }));
    dealt.set(withTiming(0, { duration: SWAP_MS, easing: Easing.in(Easing.quad) }));
    waiting.current = () => onAnswer(verdict);
    timer.current = setTimeout(() => {
      const answer = waiting.current;
      waiting.current = null;
      answer?.();
    }, SWAP_MS);
  };

  const subjectStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: reduced ? 0 : liftSubject.value * -8 },
      { rotate: `${-1.8 + (reduced ? 0 : liftSubject.value * 1.8)}deg` },
    ],
  }));

  const opponentStyle = useAnimatedStyle(() => {
    const away = reduced ? 0 : 1 - dealt.value;
    return {
      opacity: Math.max(0, Math.min(1, dealt.value * 1.6)),
      transform: [
        { translateX: away * 170 },
        { translateY: away * -24 - (reduced ? 0 : liftOpponent.value * 8) },
        { rotate: `${2.2 + away * 16}deg` },
      ],
    };
  });

  const size = 34 + 14 * (scale - 1);
  const or = (
    <View
      pointerEvents="none"
      style={[styles.or, { width: size, height: size, borderRadius: size / 2 }, large && styles.orBetween]}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.orText}>or</Text>
    </View>
  );

  return (
    <View>
      <View style={[styles.table, large && styles.tableLarge]}>
        <Animated.View style={[large ? null : styles.slot, subjectStyle]}>
          <IndexCard
            item={subject}
            tag="This one"
            line={subject.subtitle ?? subject.group ?? ''}
            highlighted
            onPress={() => choose('better')}
          />
        </Animated.View>
        {large ? or : null}
        <Animated.View style={[large ? null : styles.slot, opponentStyle]}>
          <IndexCard
            item={opponent}
            tag={capitalise(doneWord)}
            line={dayMonthYear(opponent.doneAt)}
            onPress={() => choose('worse')}
          />
        </Animated.View>
        {large ? null : or}
      </View>
      <TextButton
        label="That’s enough"
        accessibilityLabel="That’s enough, give it a score now"
        onPress={onEnough}
        style={styles.enough}
      />
    </View>
  );
}

function IndexCard(props: {
  item: ItemView;
  tag: string;
  line: string;
  highlighted?: boolean;
  onPress: () => void;
}) {
  const { item, tag, line, highlighted = false, onPress } = props;
  const { large } = useWordSize();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title} was better`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, large && styles.cardLarge, pressed && styles.cardPressed]}>
      <View style={styles.tagRow}>
        {highlighted ? (
          <Sketch mark="swipe" color={colors.highlighter} seed={6} style={styles.tagSwipe} />
        ) : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.tag}>{tag}</Text>
      </View>
      <View style={styles.redLine} />
      <Text maxFontSizeMultiplier={PLAIN} style={styles.cardTitle} numberOfLines={large ? undefined : 4}>
        {item.title}
      </Text>
      <View style={styles.rules}>
        <View style={styles.rule} />
        <Text maxFontSizeMultiplier={PLAIN} style={styles.cardLine} numberOfLines={large ? undefined : 1}>
          {line || ' '}
        </Text>
        <View style={styles.rule} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The cards lie on top of the sheet, so they run across its margin.
  table: { flexDirection: 'row', gap: 14, marginLeft: 18 - INDENT, marginRight: -4, paddingVertical: 10 },
  tableLarge: { flexDirection: 'column', gap: 0, marginRight: 0 },
  slot: { flex: 1 },
  card: {
    flex: 1,
    minHeight: 168,
    backgroundColor: '#FFFFFF',
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.rule,
    paddingHorizontal: 13,
    paddingTop: 9,
    paddingBottom: 11,
    boxShadow: '2px 6px 14px rgba(60,48,24,0.18)',
  },
  cardLarge: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', minHeight: 0 },
  cardPressed: { boxShadow: '1px 2px 5px rgba(60,48,24,0.25)', backgroundColor: colors.paper },
  tagRow: { alignSelf: 'flex-start', paddingHorizontal: 4, marginLeft: -4 },
  tagSwipe: { top: 1, bottom: 0 },
  tag: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 16, color: colors.ink },
  redLine: { height: 1, backgroundColor: colors.margin, marginTop: 5, marginHorizontal: -13 },
  cardTitle: {
    fontFamily: font.inter.semibold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: colors.ink,
    marginTop: 9,
  },
  rules: { marginTop: 'auto', paddingTop: 8 },
  rule: { height: 1, backgroundColor: colors.rule },
  cardLine: { fontFamily: font.mono.regular, fontSize: 11, lineHeight: 22, color: colors.pencil },
  or: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -17,
    marginTop: -7,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orBetween: { position: 'relative', left: 0, top: 0, marginLeft: 0, marginTop: 0, marginVertical: -13, alignSelf: 'center', zIndex: 2 },
  orText: { fontFamily: font.inter.semibold, fontSize: 13, color: colors.card },
  enough: { marginTop: space.xs },
});
