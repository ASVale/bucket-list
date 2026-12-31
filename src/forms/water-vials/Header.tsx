import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ItemView, Stats } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { setName } from '@/ui/launcher/format';

import type { RackSummary } from '../engines/rack';
import { ChromeButton } from '../shared/ChromeButton';
import { shortName } from './look';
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
  onFlip,
  onFill,
}: {
  title: string;
  stats: Stats;
  summary: RackSummary | null;
  next: ItemView | null;
  words: VialWords;
  top: number;
  width: number;
  onBack: () => void;
  onFlip: () => void;
  /** The tap alternative to holding a vial. */
  onFill: (id: string) => void;
}) {
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const max = Math.min(38, width * 0.096);
  // Between the two corner buttons: smaller first, then on to a second line.
  const setAt = (by: number, most: number) => setName(title, { width: (width - 96) / by, ratio: 0.52, min: Math.min(24, max) / by, max: most, lines: 2 });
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
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={text > 1 ? 2 : 1} style={styles.measurements}>
              {measurements}
            </Text>
          ) : null}
        </View>
        <ChromeButton kind="flip" onPress={onFlip} color={palette.ink} />
      </View>
      {next ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Fill the vial: ${next.title}`}
          onPress={() => onFill(next.id)}
          style={({ pressed }) => [styles.hint, styles.hintTarget, text > 1 && styles.hintWraps, pressed && { opacity: 0.6 }]}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.hintText, styles.hintName]}>
            {words.Done} {shortName(next)}?
          </Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.hintText}>
            {text > 1 ? '' : ' '}Hold its vial or <Text maxFontSizeMultiplier={PAINTED} style={styles.hintLink}>tap here</Text>
          </Text>
        </Pressable>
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
  // 44 down, the extra reaching up under the counts.
  hintTarget: { height: 44, marginTop: -12, paddingTop: 12 },
  // In larger letters it takes two lines.
  hintWraps: { height: 'auto', minHeight: 44, flexWrap: 'wrap', columnGap: 4, paddingBottom: 6 },
  hintName: { flexShrink: 1 },
  hintText: { fontFamily: font.inter.regular, fontSize: 12.5, color: palette.soft },
  hintLink: { fontFamily: font.inter.semibold, color: palette.tealDeep, textDecorationLine: 'underline' },
  finished: { fontFamily: font.fraunces.semiboldItalic, fontSize: 17, color: palette.tealDeep },
});
