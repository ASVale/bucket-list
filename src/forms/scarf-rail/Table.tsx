import { Pressable, StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { useClubhouse } from './clubhouse';
import { noticeSheet } from './draw/paper';
import { pinSheet } from './draw/room';
import { C } from './palette';
import { TABLE_ROW, tableHeight, type Standing } from './rows';
import { shortGroup } from './wording';

/** The groups as a league table, by how much of each has been done. Typed up and pinned to the wall. */
export function Table({ groups, width, only, onOnly }: { groups: Standing[]; width: number; only: string | null; onOnly(group: string | null): void }) {
  const { m, words } = useClubhouse();
  const by = m.grown;
  const h = tableHeight(groups.length, by);
  const [figure, share, place] = [{ width: 32 * by }, { width: 34 * by }, { width: 16 * by }];
  // Level on share, whoever has more of them; then as they came.
  const table = [...groups].sort((a, b) => b.done / b.total - a.done / a.total || b.done - a.done);
  return (
    <View style={{ width, height: h, transform: [{ rotate: '-0.7deg' }] }}>
      <SheetImage sheet={noticeSheet(width, h)} />
      <SheetImage sheet={pinSheet()} x={9} y={7} />
      <SheetImage sheet={pinSheet()} x={width - 23} y={9} />
      <Text maxFontSizeMultiplier={PAINTED} style={styles.title}>{words.table}</Text>
      <View style={[styles.row, styles.head, { height: 18 * by }]}>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.small, styles.group]}> </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.small, styles.figure, figure]}>Up</Text>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.small, styles.figure, figure]}>Bare</Text>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.small, styles.figure, share]}>%</Text>
      </View>
      {table.map(({ group, done, total }, at) => (
        <Pressable
          key={group}
          accessibilityRole="button"
          accessibilityLabel={`${at + 1}. ${group}: ${done} up, ${total - done} bare. ${only === group ? 'Show them all' : 'Show only these'}`}
          onPress={() => {
            haptic.tap();
            onOnly(only === group ? null : group);
          }}
          style={[styles.row, { height: TABLE_ROW, borderTopWidth: at ? StyleSheet.hairlineWidth : 0 }, only === group && styles.chosen]}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.figure, styles.place, place]}>{at + 1}</Text>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.name, styles.group]}>{width < 240 * by ? shortGroup(group) : group}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.number, styles.figure, figure]}>{done}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.number, styles.figure, figure]}>{total - done}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.number, styles.figure, share, { color: C.claretInk }]}>{Math.round((done / total) * 100)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.anton.regular, fontSize: 21, lineHeight: 30, letterSpacing: 0.8, textTransform: 'uppercase', color: C.claretInk, textAlign: 'center', marginTop: 9 },
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, paddingHorizontal: 2, borderTopColor: 'rgba(60,45,20,0.45)' },
  head: { borderBottomWidth: 1.2, borderBottomColor: C.claretInk },
  chosen: { backgroundColor: 'rgba(201,164,65,0.35)' },
  small: { fontFamily: font.barlow.semibold, fontSize: 11, letterSpacing: 0.4, color: C.inkSoft },
  group: { flex: 1 },
  name: { fontFamily: font.barlow.semibold, fontSize: 16, color: C.ink, letterSpacing: 0.1 },
  number: { fontFamily: font.barlow.semibold, fontSize: 16, color: C.ink, fontVariant: ['tabular-nums'] },
  figure: { textAlign: 'right' },
  place: { textAlign: 'left', fontFamily: font.barlow.semibold, fontSize: 13, color: C.inkSoft },
});
