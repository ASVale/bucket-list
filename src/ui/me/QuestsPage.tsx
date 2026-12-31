import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { POINTS } from '@/core/rewards';
import { useRewards, useRewardsStore, useWeeklyQuests } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { Badge } from '../rewards/art';
import { CellLabel } from '../rewards/BadgeCell';
import { count, inWords, mondayOf } from '../rewards/words';
import { TextButton } from '../sketch/buttons';
import { BackButton, useBack } from '../social/bits';
import { colors, space } from '../tokens';
import { Part, sage, SagePaper } from './look';
import { Quests } from './Quests';

const RULES = [
  ['Where they come from', 'Your own lists, and what you haven’t done in a while. Everybody’s three are different.'],
  ['What they give', `${POINTS.quest} points each, on top of whatever the thing itself is worth.`],
  ['If you don’t', 'Nothing happens. On Monday there are three new ones.'],
] as const;

/** The week's three suggestions, and how they work. */
export function QuestsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = useBack('/me');
  const { width: screen, gutter } = useLayout();
  const hydrated = useStore((state) => state.hydrated);
  const quests = useWeeklyQuests();
  const all = useRewards((state) => state.badges.find(({ id }) => id === 'three-for-three'));
  const everDone = useRewards((state) => state.breakdown.quests) / POINTS.quest;
  const week = useRewards((state) => state.streak.recent[state.streak.recent.length - 1]?.week);
  const ready = useRewardsStore((state) => state.hydrated);
  const width = Math.min(screen - insets.left - insets.right - gutter * 2, 760);
  const side = width >= 660;
  const done = quests.filter(({ progress }) => progress.done).length;
  return (
    <View style={styles.fill}>
      <SagePaper />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxxl }}>
        {hydrated && ready ? (
          <View style={{ width }}>
            <BackButton onPress={back} />
            <Text style={styles.title} accessibilityRole="header">Three for this week</Text>
            <Text style={styles.line}>
              {done === 3 ? 'All three done. ' : done > 0 ? `${inWords(done)} done. ` : 'Small suggestions, not homework. '}
              {week === undefined ? '' : `The next three arrive on Monday ${mondayOf(week + 1)}.`}
            </Text>
            <View style={styles.quests}><Quests side={side} /></View>
            <View style={[styles.lower, side && styles.lowerSide]}>
              <Part title="How it works" style={side ? styles.half : undefined}>
                {RULES.map(([name, text]) => (
                  <View key={name} style={styles.rule}>
                    <Text style={styles.ruleName}>{name}</Text>
                    <Text style={styles.ruleText}>{text}</Text>
                  </View>
                ))}
              </Part>
              <Part title="For doing all three" note={everDone > 0 ? `You have done ${count(everDone, 'suggestion')} so far.` : undefined} style={side ? styles.half : undefined}>
                <View style={styles.cells}>
                  {all?.tiers.map((tier) => (
                    <View key={tier.tier} style={styles.cell} accessible accessibilityLabel={`${tier.how} ${tier.earned ? 'Earned' : 'Not yet earned'}`}>
                      <Badge id="three-for-three" tier={tier.tier} size={Math.min(84, (side ? width / 2 : width) / 4)} state={tier.earned ? 'earned' : 'blind'} />
                      <CellLabel room={(side ? width / 2 : width) / 3 - 20} muted={!tier.earned}>{tier.earned ? 'Earned' : `${Math.min(all.value, tier.goal)} of ${tier.goal}`}</CellLabel>
                    </View>
                  ))}
                </View>
                <TextButton label="See the badge" onPress={() => router.push('/me/trophies/three-for-three' as Href)} style={styles.link} />
              </Part>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sage.paper },
  title: { fontFamily: font.inter.bold, fontSize: 34, lineHeight: 41, letterSpacing: -1, color: colors.ink },
  line: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: sage.pencil, marginTop: 2 },
  quests: { marginTop: space.xl },
  lower: { marginTop: 32, gap: 30 },
  lowerSide: { flexDirection: 'row', gap: 36 },
  half: { flex: 1 },
  rule: { marginBottom: space.md },
  ruleName: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  ruleText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil },
  cells: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: space.md },
  link: { marginTop: space.sm },
});
