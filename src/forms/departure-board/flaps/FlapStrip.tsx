import { memo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { ADVANCE, splitOf, type CellSize } from '../metrics';
import { tonePaint, type Tone } from '../palette';
import { useFlaps } from './FlapOverlay';

export interface FlapStripProps {
  /** Already padded to the number of cells. */
  text: string;
  tone: Tone;
  size: CellSize;
  /**
   * Shown in ordinary type across blank flaps when the title has no letters
   * the flaps carry (a name in another alphabet).
   */
  raw?: string;
  style?: StyleProp<ViewStyle>;
}

const paths = new Map<string, { tiles: string; lines: string }>();

/** All of a strip's tiles as one path, so a strip at rest is a few nodes. */
function stripPaths(cells: number, { pitch, width, height }: CellSize) {
  const key = `${cells}/${pitch}/${width}/${height}`;
  const known = paths.get(key);
  if (known) return known;
  const r = 2.5;
  const half = height / 2;
  const { split, pin } = splitOf(height);
  let tiles = '';
  let lines = '';
  for (let index = 0; index < cells; index++) {
    const x = index * pitch;
    tiles +=
      `M${x + r} 0h${width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}` +
      `a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - width}a${r} ${r} 0 0 1 ${-r} ${-r}` +
      `v${2 * r - height}a${r} ${r} 0 0 1 ${r} ${-r}z`;
    lines +=
      `M${x} ${half - split / 2}h${width}v${split}h${-width}z` +
      `M${x} ${half - pin / 2}h1.2v${pin}h-1.2z` +
      `M${x + width - 1.2} ${half - pin / 2}h1.2v${pin}h-1.2z`;
  }
  const made = { tiles, lines };
  paths.set(key, made);
  return made;
}

/** A strip of split-flap cells standing still. */
export const FlapStrip = memo(function FlapStrip({ text, tone, size, raw, style }: FlapStripProps) {
  const { reduced } = useFlaps();
  const cells = text.length;
  const width = (cells - 1) * size.pitch + size.width;
  const { tiles, lines } = stripPaths(cells, size);
  const { ink, tile, line } = tonePaint[tone];
  const gradient = `flap-${tone}`;
  const advance = size.font * ADVANCE;
  const letters = {
    left: (size.width - advance) / 2,
    color: ink,
    fontSize: size.font,
    lineHeight: size.height,
    height: size.height,
    letterSpacing: size.pitch - advance,
  };
  const printed = text.replace(/ /g, '\u00A0');
  const blank = text.trim() === '';

  return (
    <View
      style={[{ width, height: size.height, overflow: 'hidden' }, style]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden>
      <Svg width={width} height={size.height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tile[0]} />
            <Stop offset="0.5" stopColor={tile[1]} />
            <Stop offset="0.5" stopColor={tile[2]} />
            <Stop offset="1" stopColor={tile[3]} />
          </LinearGradient>
        </Defs>
        <Path d={tiles} fill={`url(#${gradient})`} />
      </Svg>
      {blank ? null : (
        // Wider than the strip: the last letter's spacing would otherwise
        // count as an overflow and turn it into an ellipsis.
        <View style={[styles.letterBox, { width: width + size.pitch * 2 }]}>
          {reduced ? (
            <Animated.Text
              key={text}
              entering={FadeIn.duration(180).reduceMotion(ReduceMotion.Never)}
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.letters, letters]}>
              {printed}
            </Animated.Text>
          ) : (
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              ellipsizeMode="clip"
              style={[styles.letters, letters]}>
              {printed}
            </Text>
          )}
        </View>
      )}
      {blank && raw ? (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.raw, { lineHeight: size.height, color: ink, fontSize: size.font * 0.8 }]}>
          {raw}
        </Text>
      ) : null}
      <Svg width={width} height={size.height} style={[StyleSheet.absoluteFill, styles.untouchable]}>
        <Path d={lines} fill={line} fillOpacity={splitOf(size.height).alpha} />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  letterBox: { position: 'absolute', left: 0, top: 0 },
  letters: {
    position: 'absolute',
    top: 0,
    fontFamily: font.spaceMono.bold,
    includeFontPadding: false,
  },
  raw: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 0,
    fontFamily: font.spaceMono.bold,
    includeFontPadding: false,
  },
  untouchable: { pointerEvents: 'none' },
});
