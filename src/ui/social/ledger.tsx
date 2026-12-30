/** The ruled ledger that both "compare" and "who ticked what" are written in. */
import { StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';

import { font } from '@/theme/fonts';

import { colors, space, type as size } from '../tokens';
import { page } from './look';

export function LedgerTitle({ title, under }: { title: string; under?: string }) {
  return (
    <View style={{ marginBottom: space.sm }}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {under ? <Text style={styles.under}>{under}</Text> : null}
    </View>
  );
}

export function LedgerLine({ title, subtitle, left, right, under, first, last }: {
  title: string; subtitle?: string; left?: ReactNode; right?: ReactNode; under?: ReactNode; first?: boolean; last?: boolean;
}) {
  return (
    <View style={[styles.line, first && styles.first, last && styles.last]}>
      {left === undefined ? null : <View style={styles.column}>{left}</View>}
      <View style={styles.middle}>
        <Text style={styles.item} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text> : null}
        {under}
      </View>
      {right === undefined ? null : <View style={styles.column}>{right}</View>}
    </View>
  );
}

export const LEDGER_COLUMN = 56;

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.bold, fontSize: size.title - 2, lineHeight: 32, letterSpacing: -0.7, color: colors.ink },
  under: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: page.pencil },
  line: { flexDirection: 'row', alignItems: 'stretch', minHeight: 60, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.rule },
  first: { borderTopWidth: 2, borderTopColor: colors.ink },
  last: { borderBottomWidth: 0, marginBottom: space.xl },
  column: { width: LEDGER_COLUMN, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FBF6EA' },
  middle: { flex: 1, justifyContent: 'center', paddingHorizontal: space.md, paddingVertical: 9, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#EFC9C6' },
  item: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  sub: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: colors.pencil },
});
