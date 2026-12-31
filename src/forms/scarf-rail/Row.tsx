import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useClubhouse } from './clubhouse';
import { Invite } from './Invite';
import { FullHouse, Held } from './Held';
import { C } from './palette';
import type { Standing, WallRow } from './rows';
import { ScarfCell } from './Scarf';
import { Table } from './Table';
import { TagCell } from './Tag';
import { Rail, Wall } from './Wall';

/** One stretch of the wall, brickwork and all. */
export const Row = memo(function Row({ row, groups, only, onOnly }: { row: WallRow; groups: Standing[]; only: string | null; onOnly(group: string | null): void }) {
  const { m } = useClubhouse();
  return (
    <View style={{ width: m.list.w, height: row.h }}>
      <Wall width={m.list.w} height={row.h} top={row.top} />
      <Contents row={row} groups={groups} only={only} onOnly={onOnly} />
    </View>
  );
});

function Contents({ row, groups, only, onOnly }: { row: WallRow; groups: Standing[]; only: string | null; onOnly(group: string | null): void }) {
  const { m, pull } = useClubhouse();
  const { w } = m.list;
  switch (row.kind) {
    case 'held':
      return <Held item={row.item} chosen={row.chosen} out={pull.isOut(row.item.id)} />;
    case 'full':
      return <FullHouse total={row.total} />;
    case 'sign':
      return (
        <View style={[styles.sign, { height: row.h, width: w }]}>
          {row.big ? <View style={styles.stripe} /> : null}
          <View style={styles.line}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.name, row.big && styles.bigName]}>{row.title}</Text>
            <View style={styles.rule} />
            {row.note.length < 24 ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.count}>{row.note}</Text> : null}
          </View>
          {row.note.length < 24 ? null : <Text maxFontSizeMultiplier={PAINTED} numberOfLines={m.grown > 1 && m.width < 350 && row.note.length > 36 ? 2 : 1} adjustsFontSizeToFit style={styles.note}>{row.note}</Text>}
        </View>
      );
    case 'tags': {
      const { across, cell } = row.big ? m.big : m.small;
      return (
        <>
          <Rail width={w} cell={cell} across={across} />
          <View style={[styles.hooks, { paddingLeft: (w - across * cell) / 2 }]}>
            {row.items.map((item, at) => <TagCell key={item.id} item={item} along={at / across} big={row.big} out={pull.isOut(item.id)} />)}
          </View>
        </>
      );
    }
    case 'scarves': {
      const { across, cell } = m.scarf;
      return (
        <>
          <Rail width={w} cell={cell} across={across} />
          <View style={[styles.hooks, { paddingLeft: (w - across * cell) / 2 }]}>
            {row.items.map((item, at) => <ScarfCell key={item.id} item={item} along={at / across} out={pull.isOut(item.id)} />)}
          </View>
        </>
      );
    }
    case 'how':
      return <Text maxFontSizeMultiplier={PAINTED} style={styles.how}>{row.text}</Text>;
    case 'say': {
      const { across, cell } = m.scarf;
      return (
        <>
          {row.bare ? <Rail width={w} cell={cell} across={across} /> : null}
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.say, m.grown > 1 && { marginHorizontal: 16 }]}>{row.text}</Text>
        </>
      );
    }
    case 'table':
      return (
        <View style={styles.table}>
          <Table groups={groups} width={m.grown > 1 ? Math.min(w - 24, Math.round(330 * m.grown)) : Math.min(w - 40, 330)} only={only} onOnly={onOnly} />
        </View>
      );
    case 'invite':
      return <Invite item={row.item} />;
    case 'rail':
      return <Rail width={w} cell={m.scarf.cell} across={m.scarf.across} />;
    case 'end':
      return null;
  }
}

const styles = StyleSheet.create({
  hooks: { flexDirection: 'row' },
  sign: { justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 5 },
  stripe: { position: 'absolute', left: 0, right: 0, top: 6, height: 5, backgroundColor: C.claretInk, opacity: 0.85, borderBottomWidth: 1.5, borderBottomColor: C.gold },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  // Signwriter's paint, straight on the brick.
  name: { flexShrink: 1, fontFamily: font.anton.regular, fontSize: 21, lineHeight: 29, letterSpacing: 1.1, textTransform: 'uppercase', color: C.claretInk },
  bigName: { fontSize: 24, lineHeight: 32 },
  rule: { flex: 1, height: 1.5, marginTop: 3, backgroundColor: C.claretInk, opacity: 0.55 },
  count: { fontFamily: font.barlow.bold, fontSize: 15, lineHeight: 20, letterSpacing: 0.6, marginTop: 2, color: C.manilaInk },
  note: { fontFamily: font.barlow.semibold, fontSize: 14.5, lineHeight: 17, letterSpacing: 0.2, color: C.manilaInk },
  how: { paddingHorizontal: 14, paddingTop: 4, fontFamily: font.barlow.semibold, fontSize: 15, lineHeight: 18, letterSpacing: 0.1, color: C.manilaInk },
  say: { marginTop: 86, marginHorizontal: 40, fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 31, textAlign: 'center', color: C.biro },
  table: { alignItems: 'center', paddingTop: 18 },
});
