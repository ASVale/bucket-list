import { Linking, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { PARTS, type Leaf } from '@/core/letterboxd';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { number } from '../import/words';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { ExportDrawing, PartMark, SettingsDrawing, ZipDrawing } from './art';
import { PART_NAMES } from './words';
import { Lined } from '../Lined';

/** Room for three cards side by side. */
const ACROSS = 500;

const STEPS = [
  { Drawing: SettingsDrawing, title: 'Open your settings', text: 'Sign in at letterboxd.com in a browser. The website has this even where the app does not.' },
  { Drawing: ExportDrawing, title: 'Ask for your data', text: 'Look for the part about your data, and the button that exports it.' },
  { Drawing: ZipDrawing, title: 'Bring the zip here', text: 'It holds everything as it is. There is no need to open it first.' },
] as const;

/** The three steps out of Letterboxd. Side by side where there is room, down the page where there is not. */
export function WayOut({ width }: { width: number }) {
  const across = width >= ACROSS;
  return (
    <View>
      <View style={across ? styles.across : styles.down}>
        {STEPS.map(({ Drawing, title, text }, at) => (
          <View
            key={title}
            accessible
            accessibilityLabel={`Step ${at + 1}: ${title}. ${text}`}
            style={[styles.step, across ? styles.column : styles.row, { transform: [{ rotate: across ? `${[-0.9, 0.5, -0.4][at]}deg` : '0deg' }] }]}>
            <View style={across ? styles.wide : styles.small}><Drawing /></View>
            <View style={across ? undefined : styles.words}>
              <Text style={styles.title}><Text style={styles.number}>{at + 1} </Text>{title}</Text>
              <Text style={styles.text}>{text}</Text>
            </View>
          </View>
        ))}
      </View>
      <TextButton
        label="Go to letterboxd.com"
        accessibilityLabel="Go to letterboxd.com in your browser"
        onPress={() => void Linking.openURL('https://letterboxd.com/').catch(() => {})}
        style={across ? styles.link : undefined}
      />
    </View>
  );
}

/** What was in the zip, laid out as cards. What was not there is only an outline. */
export function Leaves({ leaves, width }: { leaves: readonly Leaf[]; width: number }) {
  // One to a row on a phone once the words are much bigger.
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  const each = width >= ACROSS ? Math.min(210, (width - space.lg * 2) / 3) : big ? width : (width - space.md) / 2;
  const unsure = leaves.filter(({ part }) => part === null);
  return (
    <View style={[styles.leaves, { gap: width >= ACROSS ? space.lg : space.md }]}>
      {PARTS.map((part, at) => {
        const leaf = leaves.find((one) => one.part === part);
        const count = leaf ? Math.max(0, leaf.sheet.rows.length - 1) + leaf.sheet.rowsOver : 0;
        return (
          <View
            key={part}
            accessible
            accessibilityLabel={`${PART_NAMES[part]}: ${leaf ? number(count) : 'not in the file'}`}
            style={[styles.leaf, leaf ? styles.there : styles.missing, { width: each, transform: [{ rotate: leaf ? `${[-1.1, 0.7, -0.5, 0.9, -0.7][at]}deg` : '0deg' }] }]}>
            <PartMark part={part} faint={!leaf} />
            <View style={styles.words}>
              <Lined style={[styles.leafName, !leaf && styles.faint]} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>{PART_NAMES[part]}</Lined>
              <Text style={leaf ? styles.count : styles.none} maxFontSizeMultiplier={PLAIN}>{leaf ? number(count) : 'Not in the file'}</Text>
            </View>
          </View>
        );
      })}
      {unsure.map(({ name, sheet }) => (
        <View key={name} accessible style={[styles.leaf, styles.there, { width: each }]}>
          <View style={styles.words}>
            <Lined style={styles.leafName} numberOfLines={1}>{name}</Lined>
            <Text style={styles.count}>{number(Math.max(0, sheet.rows.length - 1))}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  across: { flexDirection: 'row', gap: space.lg },
  down: { gap: space.md },
  step: { backgroundColor: colors.card, borderRadius: 2, boxShadow: '1px 3px 8px rgba(40,28,10,0.22)' },
  column: { flex: 1, padding: space.md, paddingBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  wide: { marginBottom: space.md },
  small: { width: 92 },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  number: { fontFamily: font.caveat.bold, fontSize: 24, color: colors.margin },
  text: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5F5A50', marginTop: 2 },
  link: { marginTop: space.md },
  leaves: { flexDirection: 'row', flexWrap: 'wrap' },
  leaf: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 72, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 2 },
  there: { backgroundColor: colors.card, boxShadow: '1px 3px 8px rgba(40,28,10,0.24)' },
  missing: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#A8A294' },
  leafName: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  faint: { color: colors.pencil },
  count: { fontFamily: font.caveat.bold, fontSize: 28, lineHeight: 32, color: '#1D2B53', paddingRight: 6 },
  none: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
});
