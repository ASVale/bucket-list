import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { ALSO_FREE, ALWAYS_FREE, COMPARISON, MEMBERSHIP } from './copy';
import { PencilTick, Trends, YearBook } from './drawings';
import { Body, Heading, Leaf } from './Leaf';

/** What nobody will ever be charged for. Comes before anything is sold. */
export function FreePage({ open }: { open: boolean }) {
  return (
    <Leaf style={styles.index}>
      <View style={styles.margin} />
      <Heading>Free, and staying free</Heading>
      <Body>You can use Bucket List for years and never need the rest of this catalogue.</Body>
      <View style={styles.promises}>
        {ALWAYS_FREE.map((promise) => (
          <View key={promise.title} style={[styles.promise, open && styles.promiseOpen]}>
            <View style={[styles.tick, open && styles.tickOpen]}>
              <PencilTick />
            </View>
            <Text style={[styles.promiseTitle, open && styles.promiseTitleOpen]}>{promise.title}</Text>
            <Text style={styles.promiseLine}>{promise.line}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.also}>{ALSO_FREE}</Text>
    </Leaf>
  );
}

export function YearPage({ width }: { width: number }) {
  return (
    <Leaf>
      <Heading>Your year, bound</Heading>
      <Body>
        Credits, beer mats and scarves from the whole year, laid out as pages. Past years too, and a file to print.
      </Body>
      <View style={styles.picture}>
        <YearBook width={Math.min(width, 400)} />
      </View>
      <Text style={styles.subheading} accessibilityRole="header">
        And the long view
      </Text>
      <Body style={{ marginTop: 2 }}>Every year you have kept a list, side by side.</Body>
      <View style={styles.picture}>
        <Trends width={Math.min(width, 400)} />
      </View>
      <Text style={styles.example}>Example pages, with made-up figures.</Text>
    </Leaf>
  );
}

/** Everything, side by side, with nothing hidden in the small print. */
export function ComparisonPage() {
  return (
    <Leaf>
      <Heading>Side by side</Heading>
      <View style={[styles.row, styles.headRow]} aria-hidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.column, styles.columnHead]}>Free</Text>
        <Text style={[styles.column, styles.columnHead]}>{MEMBERSHIP}</Text>
      </View>
      {COMPARISON.map((entry) => (
        <View
          key={entry.feature}
          style={styles.entry}
          accessible
          accessibilityLabel={`${entry.feature}. Free: ${entry.free ?? 'not included'}. ${MEMBERSHIP}: ${entry.member}.`}>
          <Text style={styles.feature}>{entry.feature}</Text>
          <View style={styles.row}>
            <Text style={styles.column}>{entry.free ?? 'Not included'}</Text>
            <Text style={[styles.column, styles.member]}>{entry.member}</Text>
          </View>
        </View>
      ))}
      <Body style={styles.shared}>
        If one person on a shared list has {MEMBERSHIP}, everyone on it sees the list in its extra style.
      </Body>
    </Leaf>
  );
}

const styles = StyleSheet.create({
  index: { paddingLeft: 58 },
  margin: { position: 'absolute', left: 43, top: 0, bottom: 0, width: 1.5, backgroundColor: colors.margin },
  promises: { marginTop: space.lg },
  promise: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  tick: { position: 'absolute', left: -47, top: 11 },
  promiseTitle: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  promiseOpen: { paddingVertical: 22 },
  tickOpen: { top: 23 },
  promiseTitleOpen: { fontSize: 22, lineHeight: 30, letterSpacing: -0.4 },
  promiseLine: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: '#4A463D' },
  also: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 23, color: '#4A463D', marginTop: space.lg },
  picture: { alignItems: 'center', marginTop: space.xl },
  subheading: {
    fontFamily: font.inter.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: colors.ink,
    marginTop: space.xxl,
  },
  example: { fontFamily: font.inter.regular, fontSize: 14, color: colors.pencil, marginTop: space.lg },
  row: { flexDirection: 'row', gap: space.lg },
  headRow: { marginTop: space.lg, paddingBottom: space.sm, borderBottomWidth: 2, borderBottomColor: colors.ink },
  columnHead: { fontFamily: font.inter.bold, color: colors.ink },
  column: { flex: 1, fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: '#4A463D' },
  entry: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.rule },
  feature: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: colors.pencil },
  member: { fontFamily: font.inter.semibold, color: colors.ink },
  shared: { marginTop: space.lg },
});
