import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import type { WallLayout } from './layout';
import { PAGE } from './look';
import { Arrow } from './Marks';

/** Room at each end of the row for an arrow. */
export const ARROW = 48;

/**
 * The month's name between the two arrows, as printed on the page. What is
 * pressed lies over it and stays put while the page is turned: see `Turners`.
 */
export function TitleRow({ name, year, layout, before, after, opens = true }: {
  name: string;
  year?: string;
  layout: Pick<WallLayout, 'title' | 'wide' | 'page' | 'k'>;
  /** Whether there is a page either way. */
  before: boolean;
  after: boolean;
  /** It leads to the other months. */
  opens?: boolean;
}) {
  const { title, wide, page, k } = layout;
  const small = (wide ? 22 : 17) * (k > 1 ? 1 + (k - 1) * 0.6 : 1);
  const room = page.w - ARROW * 2 - (year ? small * 2.3 + 10 : 0) - (opens ? 24 : 0);
  const size = Math.min((wide ? 46 : 33) * (k > 1 ? 1 + (k - 1) * 0.6 : 1), room / (name.length * 0.52));
  return (
    <View aria-hidden pointerEvents="none" style={[styles.row, { height: title }]}>
      <View style={styles.end}><Arrow way="left" size={24} faint={!before} /></View>
      <View style={styles.name}>
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.month, { fontSize: size, lineHeight: size * 1.3 }]}>{name}</Text>
        {year ? <Text allowFontScaling={false} style={[styles.year, { fontSize: small, lineHeight: small * 1.3 }]}>{year}</Text> : null}
        {opens ? <View style={styles.down}><Arrow way="down" size={17} /></View> : null}
      </View>
      <View style={styles.end}><Arrow way="right" size={24} faint={!after} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  end: { width: ARROW, alignItems: 'center' },
  name: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  month: { fontFamily: font.dmSerif.regular, color: PAGE.ink, letterSpacing: -0.3 },
  year: { fontFamily: font.jost.semibold, color: PAGE.red },
  down: { alignSelf: 'center', marginLeft: -3 },
});
