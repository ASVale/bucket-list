/**
 * One line at the top of the desk: this week's mark and the nearest thing. Kept
 * light, since it is on the first screen: no drawings from the cabinet here.
 * Before anything is done it says what the first tick will get you.
 */
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { nextUp, remainingText } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import { colors, space } from '../tokens';

export function HomeStrip({ width }: { width: number }) {
  const router = useRouter();
  const { big, lines } = useLarger();
  // `nextUp` reads all of it, and it only changes when something is done.
  const state = useRewards();
  const [next] = useMemo(() => nextUp(state, 1), [state]);
  const { recent, current, thisWeek } = state.streak;
  if (state.counts.ticks === 0 && state.counts.badges === 0) return <FirstOne width={width} />;
  if (!next) return null;
  const latest = recent.slice(width < 320 ? -4 : -6);
  // No gap for the weeks before somebody started.
  const weeks = latest.slice(Math.max(0, latest.findIndex((one) => one.state !== 'quiet')));
  const run = current > 1 ? `${current} weeks running` : thisWeek ? 'This week is ticked' : 'This week is open';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${run}. Next: ${next.name}, ${remainingText(next)}. Open Me`}
      onPress={() => {
        haptic.tap();
        router.push('/me' as Href);
      }}
      style={({ pressed }) => [styles.strip, big && styles.stripTall, { width, transform: [{ translateY: pressed ? 1 : 0 }] }]}>
      <View style={[styles.weeks, big && styles.weeksOver]}>
        {weeks.map(({ week, state: is }) => (
          <Svg key={week} width={17} height={18} viewBox="0 0 20 20" style={is === 'open' ? styles.open : undefined}>
            {is === 'ticked' ? (
              <Path d={week % 2 ? 'M3 11.5Q6 13 7.6 17Q11 8 17.6 3' : 'M2.6 10.5Q5.6 13 8 17.4Q11 9 17 4'} fill="none" stroke={colors.tickGreen} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            ) : is === 'rest' ? (
              <Path d="M4 9H14V13Q14 17 10.4 17H7.6Q4 17 4 13ZM14 10.4Q18 10 17 13Q16.4 15 14 14.6M7.6 6.6Q6.6 5 8 3M11 6.6Q10 5 11.4 3" fill="none" stroke="#8A5832" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
            ) : is === 'open' ? (
              <Path d="M4 4.6L16 4L16.4 16L3.6 16.4Z" fill="none" stroke={colors.pencil} strokeWidth={1.4} strokeDasharray="2.5 2.5" />
            ) : null}
          </Svg>
        ))}
      </View>
      {big ? null : <View style={styles.rule} />}
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{next.name}</Text>
        <Text style={styles.left} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{remainingText(next)}</Text>
      </View>
      <Svg width={10} height={16}><Path d="M2 2.4L8 8L2 13.8" fill="none" stroke={colors.pencil} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
    </Pressable>
  );
}

/** An empty place in the album, with the tick that will fill it only pencilled in. */
function FirstOne({ width }: { width: number }) {
  const router = useRouter();
  const { lines } = useLarger();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tick off anything. The first one gets you a badge. Open Me"
      onPress={() => {
        haptic.tap();
        router.push('/me' as Href);
      }}
      style={({ pressed }) => [styles.strip, { width, transform: [{ translateY: pressed ? 1 : 0 }] }]}>
      <Svg width={34} height={38} viewBox="0 0 34 38">
        <Path d="M3 3.6L31 3L31.4 35L3.4 35.4Z" fill="#F4EEDD" stroke={colors.pencil} strokeWidth={1.4} strokeDasharray="3 3" />
        <Path d="M9.6 20.6Q13 22.6 15.4 27Q18.6 17 25.4 11" fill="none" stroke={colors.faint} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <View style={styles.rule} />
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>Tick off anything</Text>
        <Text style={styles.left} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>The first one gets you a badge</Text>
      </View>
      <Svg width={10} height={16}><Path d="M2 2.4L8 8L2 13.8" fill="none" stroke={colors.pencil} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: { minHeight: 52, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: 2, paddingHorizontal: space.md, paddingVertical: 7, boxShadow: '1px 3px 7px rgba(60,46,16,0.2)' },
  weeks: { flexDirection: 'row', alignItems: 'center' },
  // Larger: the weeks above, and the whole line for the words.
  stripTall: { flexWrap: 'wrap', rowGap: 4 },
  weeksOver: { width: '100%' },
  open: { marginLeft: 2 },
  rule: { width: 1, alignSelf: 'stretch', backgroundColor: colors.margin, opacity: 0.6 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  left: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 16, color: colors.pencil },
});
