import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import type { RackSummary } from '../engines/rack';
import { stamp } from '../shared/dates';
import { css, lookOf, tempOf } from './look';
import { palette } from './palette';
import type { VialWords } from './wording';

const STRIP = { width: 104, height: 58, shown: 7 };

/**
 * The card from the field notebook: the last swim in the swimmer's own words,
 * and the temperatures of the latest swims, each in that water's colour.
 */
export function FieldNotes({
  latest,
  summary,
  next,
  words,
  onOpen,
}: {
  latest: ItemView | null;
  summary: RackSummary | null;
  next: ItemView | null;
  words: VialWords;
  onOpen: (id: string) => void;
}) {
  const subject = latest ?? next;
  if (!subject) return null;
  const quote = latest
    ? (latest.note ?? 'Nothing written down yet.')
    : words.nothingYet;
  const heading = latest ? `${words.last}  ${stamp(latest.doneAt)}`.trim() : 'FIELD NOTES';
  const caption = latest
    ? latest.title
    : [`Up first: ${next?.title}`, next ? tempOf(next) : ''].filter(Boolean).join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Field notes. ${caption}. ${quote}${latest?.picture ? ' It has a picture.' : ''}`}
      onPress={() => onOpen(subject.id)}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ rotate: '-0.5deg' }, { scale: 0.985 }] }]}>
      <View style={styles.margin} />
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.heading}>
          {heading}
        </Text>
        <Text
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={2}
          style={[styles.quote, !latest?.note && { color: palette.soft }]}>
          {quote}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.caption}>
          {caption}
        </Text>
      </View>
      {latest?.picture ? <Print picture={latest.picture} size={50} tilt={4} /> : null}
      {summary && summary.count > 1 ? <TemperatureStrip summary={summary} /> : null}
    </Pressable>
  );
}

function TemperatureStrip({ summary }: { summary: RackSummary }) {
  const readings = summary.readings.slice(-STRIP.shown);
  const values = readings.map((reading) => reading.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const floor = STRIP.height - 13;
  const y = (value: number) =>
    high === low ? 27 : floor - 7 - ((value - low) / (high - low)) * (floor - 23);
  const gap = (STRIP.width - 14) / readings.length;
  // Label the ends of the range once each, at the latest swim that reached it.
  const labelled = new Set([values.lastIndexOf(high), values.lastIndexOf(low)]);

  return (
    <Svg width={STRIP.width} height={STRIP.height}>
      <Line x1={3} x2={STRIP.width - 3} y1={floor} y2={floor} stroke={palette.glass} strokeWidth={1} />
      {readings.map(({ item, value }, index) => {
        const x = 7 + gap * (index + 0.5);
        const colour = css(lookOf(item).rgb);
        return [
          <Line key={`l${item.id}`} x1={x} x2={x} y1={floor} y2={y(value)} stroke={colour} strokeWidth={3} strokeLinecap="round" />,
          <Circle key={`c${item.id}`} cx={x} cy={y(value)} r={4.2} fill={colour} stroke={palette.paper} strokeWidth={1.2} />,
          labelled.has(index) ? (
            <SvgText key={`t${item.id}`} x={x} y={y(value) - 7} fontFamily={font.mono.medium} fontSize={9} fill={palette.soft} textAnchor="middle">
              {`${value}°`}
            </SvgText>
          ) : null,
        ];
      })}
      <SvgText x={STRIP.width / 2} y={STRIP.height - 2} fontFamily={font.mono.regular} fontSize={8.5} fill={palette.soft} textAnchor="middle">
        oldest to latest
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 9,
    backgroundColor: palette.paper,
    borderRadius: 3,
    transform: [{ rotate: '-0.5deg' }],
    boxShadow: '0px 0px 0px 0.5px rgba(120, 112, 86, 0.3), 1px 3px 7px rgba(23, 59, 68, 0.18)',
  },
  margin: {
    position: 'absolute',
    left: 12,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(196, 92, 84, 0.45)',
  },
  words: { flex: 1, minWidth: 0 },
  heading: { fontFamily: font.mono.medium, fontSize: 9.5, letterSpacing: 0.4, color: palette.soft },
  quote: { fontFamily: font.caveat.semibold, fontSize: 19, lineHeight: 20, color: palette.ink, marginTop: 2 },
  caption: { fontFamily: font.inter.medium, fontSize: 11, color: palette.soft, marginTop: 2 },
});
