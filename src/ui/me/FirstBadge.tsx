import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { examplesOn } from '@/core';
import { badgeById } from '@/core/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Badge } from '../rewards/art';
import { InkButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { sage } from './look';

export const FIRST_BADGE = 'wet-ink';

/** Whether nothing has been done yet, so that the page invites instead of reporting. */
export const isBeginner = ({ counts }: { counts: { ticks: number; badges: number } }) =>
  counts.ticks === 0 && counts.badges === 0;

/** For somebody who has not ticked anything: the page of the album where the first stamp goes. */
export function FirstBadge() {
  const router = useRouter();
  const examples = useStore((state) => Object.keys(state.lists).some((id) => examplesOn(state.trackers[id]) > 0));
  return (
    <View style={styles.page}>
      <View style={styles.row}>
        <View style={styles.place}>
          <Sketch mark="box" dashed color={colors.pencil} strokeWidth={1.4} seed={4} />
          <Badge id={FIRST_BADGE} tier={1} size={92} state="blind" />
        </View>
        <View style={styles.words}>
          <Text style={styles.print} maxFontSizeMultiplier={PLAIN}>Place no. 1, kept for</Text>
          <Text style={styles.name}>{badgeById(FIRST_BADGE)?.name}</Text>
          <Text style={styles.how}>Tick off anything at all, on any list, and it’s stuck in here for good.</Text>
        </View>
      </View>
      <InkButton label="Pick something to tick" onPress={() => router.navigate('/')} />
      {examples ? (
        <Text style={styles.small}>
          The example lists came with some things ticked, to show how they look. Those don’t count. Whatever you tick does.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: colors.card, borderRadius: 3, padding: space.lg, gap: space.lg, boxShadow: `1px 4px 9px ${sage.shadow}`, transform: [{ rotate: '-0.4deg' }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  place: { padding: 12, transform: [{ rotate: '-2deg' }] },
  words: { flex: 1, minWidth: 0 },
  print: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: colors.pencil },
  name: { fontFamily: font.inter.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: colors.ink },
  how: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.pencil, marginTop: 2 },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
});
