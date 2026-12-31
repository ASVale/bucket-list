import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ItemView, Stats } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { setName } from '@/ui/launcher/format';

import type { RackSummary } from '../engines/rack';
import { catalogue } from '../catalogue';
import { ChromeButton } from '../shared/ChromeButton';
import { palette } from './palette';
import type { VialWords } from './wording';

export function Header({
  title,
  stats,
  summary,
  next,
  words,
  top,
  width,
  onBack,
  onAdd,
  onFlip,
}: {
  title: string;
  stats: Stats;
  summary: RackSummary | null;
  next: ItemView | null;
  words: VialWords;
  top: number;
  width: number;
  onBack: () => void;
  onAdd: () => void;
  onFlip: () => void;
}) {
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const max = Math.min(38, width * 0.096);
  // Between the two corner buttons: smaller first, then on to a second line.
  const setAt = (by: number, most: number) => setName(title, { width: (width - 136) / by, ratio: 0.52, min: Math.min(24, max) / by, max: most, lines: 2 });
  const usual = setAt(1, max);
  // Never more than `text` larger than usual, even where a second line would allow it.
  const name = text > 1 ? setAt(text, usual.size) : usual;
  const measurements = [
    `${stats.done} of ${stats.total}`,
    ...(summary ? [`coldest ${summary.min}°C`] : []),
  ].join(' \u00B7 ');

  return (
    <View style={{ paddingTop: top + 4 }}>
      <View style={styles.row}>
        <ChromeButton kind="back" onPress={onBack} color={palette.ink} />
        <View style={styles.words}>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={PAINTED}
            numberOfLines={2}
            style={[styles.title, { fontSize: name.size, lineHeight: name.size * (name.lines > 1 ? 1.08 : 1.22) }]}>
            {name.text}
          </Text>
          {stats.total > 0 ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.measurements}>
              {measurements}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ChromeButton kind="add" onPress={onAdd} color={palette.ink} />
          <ChromeButton kind="flip" onPress={onFlip} color={palette.ink} />
        </View>
      </View>
      {next ? (
        <View style={[styles.hint, styles.hintWraps]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.hintText}>{catalogue['water-vials'].howToTick}</Text>
        </View>
      ) : stats.total > 0 ? (
        <View style={styles.hint}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.finished}>
            {words.finished}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 6 },
  words: { flex: 1, paddingLeft: 2, minWidth: 0 },
  title: { fontFamily: font.fraunces.semiboldItalic, color: palette.ink, letterSpacing: -0.3 },
  measurements: { fontFamily: font.mono.regular, fontSize: 13, lineHeight: 18, color: palette.soft },
  hint: { height: 32, flexDirection: 'row', alignItems: 'center', paddingLeft: 48, paddingRight: 12 },
  // In larger letters it takes two lines.
  hintWraps: { height: 'auto', minHeight: 32, paddingBottom: 4 },
  hintText: { fontFamily: font.inter.regular, fontSize: 12.5, color: palette.soft },
  finished: { fontFamily: font.fraunces.semiboldItalic, fontSize: 17, color: palette.tealDeep },
});
