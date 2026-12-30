import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { BadgeFamily } from '@/core/rewards/types';
import { font } from '@/theme/fonts';

import { colors } from '../tokens';

/** The baize each drawer is lined with. */
export const FELT: Record<BadgeFamily | 'awards' | 'levels', string> = {
  doing: '#355C4B',
  finishing: '#6E2F3B',
  variety: '#3B5470',
  opinions: '#5A3A5C',
  chance: '#7A4A2B',
  dates: '#2F5F66',
  people: '#7C3D34',
  calendar: '#444C70',
  subjects: '#4A5A2F',
  awards: '#3A2430',
  levels: '#5B4A34',
};

/** A shallow wooden drawer lined with felt. `open` ends continue in the next row. */
export function Tray({ felt, children, first = true, last = true, style }: {
  felt: string;
  children: ReactNode;
  first?: boolean;
  last?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.wood,
        first && styles.first,
        last && styles.last,
        { paddingTop: first ? 9 : 0, paddingBottom: last ? 10 : 0 },
        style,
      ]}>
      <View style={[styles.felt, { backgroundColor: felt }, first ? styles.feltShade : null]}>{children}</View>
    </View>
  );
}

/** The paper label under a compartment. */
export function CellLabel({ children, note, marked = false }: { children: string; note?: string; marked?: boolean }) {
  return (
    <View style={[styles.label, marked && styles.marked]}>
      <Text style={styles.name} numberOfLines={3} maxFontSizeMultiplier={1.12}>{children}</Text>
      {note ? <Text style={styles.note} numberOfLines={2} maxFontSizeMultiplier={1.12}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wood: { backgroundColor: '#9A6A3C', paddingHorizontal: 9, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#BC8A58' },
  first: { borderTopLeftRadius: 6, borderTopRightRadius: 6, borderTopWidth: 2, borderTopColor: '#C4935F' },
  last: { borderBottomLeftRadius: 6, borderBottomRightRadius: 6, borderBottomWidth: 4, borderBottomColor: '#6B4423', boxShadow: '2px 6px 10px rgba(40,34,16,0.3)' },
  felt: { flexDirection: 'row' },
  feltShade: { boxShadow: 'inset 0px 7px 9px rgba(0,0,0,0.42)' },
  label: { alignSelf: 'center', maxWidth: '100%', backgroundColor: '#F7F0DC', borderRadius: 1, paddingHorizontal: 5, paddingVertical: 3, marginTop: 5, boxShadow: '0px 1px 2px rgba(0,0,0,0.35)' },
  marked: { backgroundColor: colors.highlighter },
  name: { fontFamily: font.inter.semibold, fontSize: 11.5, lineHeight: 14, color: colors.ink, textAlign: 'center' },
  note: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 14, color: '#5E594F', textAlign: 'center' },
});
