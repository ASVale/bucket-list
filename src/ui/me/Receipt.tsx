import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { isBeginner } from './FirstBadge';
import { sage } from './look';

const zigzag = (up: boolean) =>
  `M0 ${up ? 8 : 0}${Array.from({ length: 30 }, (_, i) => `L${i * 10 + 5} ${up ? 0 : 8}L${i * 10 + 10} ${up ? 8 : 0}`).join('')}Z`;

/** Everything so far, as the till would print it. */
export function Receipt() {
  const counts = useRewards((state) => state.counts);
  const points = useRewards((state) => state.points);
  const beginner = useRewards(isBeginner);
  const rows: [string, number][] = [
    ['Things done', counts.ticks],
    ['Lists started', counts.listsStarted],
    ['Lists finished', counts.listsFinished],
    ['Things rated', counts.ratings],
    ['Notes written', counts.notes],
    ['Badges', counts.badges],
    ['Awards', counts.awards],
  ];
  return (
    <View style={styles.shadow}>
      <Svg width="100%" height={8} viewBox="0 0 300 8" preserveAspectRatio="none"><Path d={zigzag(true)} fill={colors.card} /></Svg>
      <View style={styles.paper}>
        <Text style={styles.head}>All your own work</Text>
        {beginner ? <Text style={styles.nothing}>Nothing rung up yet. It’s added up here as you go.</Text> : rows.map(([label, value]) => (
          <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.dots} />
            <Text style={styles.value}>{value.toLocaleString('en-GB')}</Text>
          </View>
        ))}
        <View style={styles.total} accessible accessibilityLabel={`Points: ${points}`}>
          <Text style={styles.totalText}>Points</Text>
          <Text style={styles.totalText}>{points.toLocaleString('en-GB')}</Text>
        </View>
        <Text style={styles.thanks}>Nothing to pay. Points can’t be bought.</Text>
      </View>
      <Svg width="100%" height={8} viewBox="0 0 300 8" preserveAspectRatio="none"><Path d={zigzag(false)} fill={colors.card} /></Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { width: '100%', maxWidth: 360, alignSelf: 'center', filter: `drop-shadow(1px 4px 5px ${sage.shadow})` },
  paper: { backgroundColor: colors.card, paddingHorizontal: space.xl, paddingVertical: space.md, marginVertical: -0.5 },
  head: { fontFamily: font.mono.bold, fontSize: 16, lineHeight: 24, color: colors.ink, textAlign: 'center', marginBottom: space.sm },
  nothing: { fontFamily: font.mono.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, textAlign: 'center', marginVertical: space.sm },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 6, minHeight: 25 },
  label: { flexShrink: 1, fontFamily: font.mono.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  dots: { flex: 1, borderBottomWidth: 1, borderStyle: 'dotted', borderBottomColor: colors.pencil, marginBottom: 4 },
  value: { fontFamily: font.mono.bold, fontSize: 14, color: colors.ink },
  total: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.ink, marginTop: space.sm, paddingTop: space.sm },
  totalText: { fontFamily: font.mono.bold, fontSize: 19, lineHeight: 26, color: colors.ink },
  thanks: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 17, color: colors.pencil, textAlign: 'center', marginTop: space.sm },
});
