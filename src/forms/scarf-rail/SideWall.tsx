import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useClubhouse } from './clubhouse';
import { fringeOf } from './draw/scarves';
import { PinnedScarf } from './Held';
import type { Metrics } from './metrics';
import { C } from './palette';
import type { Standing } from './rows';
import { Table } from './Table';
import { longDate } from './wording';

/** The scarf that is pinned up there. */
export const latestSize = (m: Metrics) => ({ length: m.side - 24, w: 52, sag: 6 });

/** An iPad lying down has a stretch of wall to spare: the table, and the last scarf to go up. */
export function SideWall({ groups, only, onOnly, latest }: { groups: Standing[]; only: string | null; onOnly(group: string | null): void; latest: ItemView | null }) {
  const { m, words, lookOf, ready, take, pull } = useClubhouse();
  const w = m.side - 24;
  return (
    <View style={styles.side}>
      {groups.length > 1 ? <Table groups={groups.slice(0, 6)} width={w} only={only} onOnly={onOnly} /> : null}
      {latest ? (
        <View style={{ alignItems: 'center' }}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.over}>{words.latest}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${words.latest}: ${[latest.title, latest.subtitle, longDate(latest.doneAt)].filter(Boolean).join('. ')}`}
            onPressIn={() => ready(latest)}
            onPress={(event) => take(latest, event, 'held')}
            style={{ marginTop: 8, width: w, height: 58 }}>
            <PinnedScarf look={lookOf(latest)} {...latestSize(m)} out={pull.isOut(latest.id)} />
          </Pressable>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.where}>{latest.subtitle ?? latest.title}</Text>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.when}>{longDate(latest.doneAt)}</Text>
          {latest.note ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={m.grown > 1 ? 2 : 4} style={styles.note}>{`“${latest.note}”`}</Text> : null}
        </View>
      ) : null}
      <View style={{ height: fringeOf(20) }} />
    </View>
  );
}

const styles = StyleSheet.create({
  side: { flex: 1, paddingHorizontal: 12, paddingTop: 20, gap: 26 },
  over: { fontFamily: font.barlow.bold, fontSize: 15, lineHeight: 20, letterSpacing: 1.6, textTransform: 'uppercase', color: C.claretInk },
  where: { fontFamily: font.caveat.bold, fontSize: 23, lineHeight: 26, color: C.biro, marginTop: 10, paddingHorizontal: 5 },
  when: { fontFamily: font.barlow.semibold, fontSize: 14, lineHeight: 18, color: C.manilaInk },
  note: { fontFamily: font.caveat.semibold, fontSize: 19, lineHeight: 21, textAlign: 'center', color: C.manilaInk, marginTop: 6, paddingHorizontal: 6 },
});
