import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { RewardsState } from '@/core/rewards';
import { useRewards, useRewardsStore, useWeeklyQuests } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import { colors, space } from '../tokens';
import { Badge } from './art';
import { gainBetween, justTicked, without } from './gain';
import { inWords } from './words';

/**
 * What ticking this off just did: a till slip in the margin of the rating card.
 * It keeps up as a rating and a note are added, never asks for anything, and is
 * not there at all if the card is opened again later.
 */
export function RewardStrip({ collectionId, itemId }: { collectionId: string; itemId: string }) {
  const fresh = useRewardsStore((state) => justTicked(state.log.events, collectionId, itemId) !== null);
  // Decided when the card opens: it must not vanish while they are writing.
  const [shown] = useState(fresh);
  // Worked out once the card has arrived, so that opening it is never held up.
  const [before, setBefore] = useState<RewardsState | null>(null);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setBefore(without(collectionId, itemId)), 60);
    return () => clearTimeout(timer);
  }, [shown, collectionId, itemId]);
  if (!shown) return null;
  return <View style={styles.slot}>{before ? <Slip before={before} collectionId={collectionId} /> : null}</View>;
}

function Slip({ before, collectionId }: { before: RewardsState; collectionId: string }) {
  const now = useRewards();
  const quests = useWeeklyQuests();
  const gain = useMemo(() => gainBetween(before, now), [before, now]);
  const reduced = useReducedMotion();
  const bump = useSharedValue(1);
  useEffect(() => {
    if (!reduced) bump.value = withDelay(120, withSequence(withTiming(1.16, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 260 })));
  }, [gain.points, reduced, bump]);
  const bumped = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }, { rotate: '-4deg' }] }));

  const { k, big, lines } = useLarger();
  const { points, reasons, week, badge } = gain;
  const nothing = points === 0 && !badge;
  const { current } = now.streak;
  // Quests are kept by the week, so one that has moved is one with progress on this list.
  const quest = quests.find(({ progress, collectionId: on }) => progress.value > 0 && (!on || on === collectionId));
  const extra = week
    ? current > 1 ? `That’s ${inWords(current).toLowerCase()} weeks running.` : 'That’s this week’s mark.'
    : quest
      ? quest.progress.done ? 'One of this week’s three is done.' : `This week’s three: ${quest.progress.value} of ${quest.progress.goal}.`
      : null;
  const says = `${points} points. ${reasons.join(', ')}. ${badge ? `${badge.name}, ${badge.won ? 'earned' : `${badge.value} of ${badge.goal}`}.` : ''} ${extra ?? ''}`;
  const live = useLive(nothing ? null : says);
  if (nothing) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(260).easing(Easing.bezier(0.215, 0.61, 0.355, 1)).reduceMotion(ReduceMotion.System)}
      accessible
      {...live}
      accessibilityLabel={says}
      style={[styles.slip, big && styles.slipTall]}>
      <Animated.View style={[styles.stamp, { minWidth: 54 * k, height: 54 * k }, bumped]}>
        <Text style={styles.points} maxFontSizeMultiplier={PLAIN}>+{points}</Text>
      </Animated.View>
      <View style={big ? styles.textUnder : styles.text}>
        <Text style={styles.reasons} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>{reasons.join('  ')}</Text>
        {badge ? (
          <View style={styles.badge}>
            <Badge id={badge.id} tier={badge.tier} size={26} state={badge.won ? 'earned' : 'blind'} />
            <Text style={styles.badgeText} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{badge.name}</Text>
            {badge.won ? <Text style={styles.won} maxFontSizeMultiplier={PLAIN}>earned</Text> : <Notches from={badge.from} value={badge.value} goal={badge.goal} />}
          </View>
        ) : null}
        {extra ? <Text style={styles.extra} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>{extra}</Text> : null}
      </View>
    </Animated.View>
  );
}

/** Progress as pencil strokes when the goal is small, and as figures when it is not. */
function Notches({ from, value, goal }: { from: number; value: number; goal: number }) {
  if (goal > 12) return <Text style={styles.count} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>{value} of {goal}</Text>;
  const width = goal * 6 + 3;
  const mark = (i: number) => `M${4 + i * 6} ${2 + (i % 2)}L${3.4 + i * 6} ${13 - (i % 3) * 0.6}`;
  const marks = (start: number, end: number) => Array.from({ length: Math.max(0, end - start) }, (_, i) => mark(start + i)).join('');
  return (
    <Svg width={width} height={15}>
      <Path d={marks(value, goal)} stroke="#CFC8B6" strokeWidth={2} strokeLinecap="round" />
      <Path d={marks(0, from)} stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
      <Path d={marks(from, value)} stroke="#C93A3F" strokeWidth={2.8} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  // The same height before and after it is filled, so nothing below it moves.
  slot: { minHeight: 78, marginTop: space.lg, marginLeft: 50, marginRight: 14 },
  slip: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: '#FFF6D3', borderRadius: 2, paddingVertical: 9, paddingLeft: 10, paddingRight: space.md, boxShadow: '1px 2px 5px rgba(70,54,16,0.2)' },
  stamp: { paddingHorizontal: 6, borderRadius: 54, borderWidth: 2.4, borderColor: '#C93A3F', alignItems: 'center', justifyContent: 'center' },
  points: { fontFamily: font.mono.bold, fontSize: 19, color: '#B3282D' },
  text: { flex: 1, minWidth: 0 },
  // Larger: the stamp above the words, which then have the whole width.
  slipTall: { flexDirection: 'column', alignItems: 'flex-start' },
  textUnder: { alignSelf: 'stretch' },
  reasons: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 17, color: '#5E4522' },
  badge: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 28 },
  badgeText: { flexShrink: 1, fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 19, color: colors.ink },
  count: { fontFamily: font.mono.medium, fontSize: 12.5, color: '#5E4522' },
  won: { fontFamily: font.mono.bold, fontSize: 12.5, color: colors.tickGreen },
  extra: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18, color: '#5E4522' },
});
