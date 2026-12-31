import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, space } from '../tokens';

/** Combed marbled paper, as pasted inside the cover of a good notebook. */
export function EndPaper() {
  return (
    <View pointerEvents="none" style={styles.endPaper} aria-hidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="endpaper" width={56} height={44} patternUnits="userSpaceOnUse">
            <Rect width={56} height={44} fill="#5F7F7C" />
            <Path d="M0 6Q14 26 28 6T56 6V17Q42 37 28 17T0 17Z" fill="#DDC79A" />
            <Path d="M0 17Q14 37 28 17T56 17V22Q42 42 28 22T0 22Z" fill="#A5473F" />
            <Path d="M0 28Q14 48 28 28T56 28V33Q42 53 28 33T0 33Z" fill="#E9E0C8" />
            <Path d="M0 -16Q14 4 28 -16T56 -16V-11Q42 9 28 -11T0 -11Z" fill="#E9E0C8" />
            <Path d="M0 39Q14 59 28 39T56 39V41Q42 61 28 41T0 41Z" fill="#3E5B5B" />
            <Path d="M0 -5Q14 15 28 -5T56 -5V-3Q42 17 28 -3T0 -3Z" fill="#3E5B5B" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#endpaper)" />
        {/* Aged a little, so what is pasted on it stands out. */}
        <Rect width="100%" height="100%" fill="#F0E6CE" opacity={0.46} />
      </Svg>
      <Grain opacity={0.25} frequency={0.7} blendMode="srcOver" style={styles.grain} />
      {/* The cloth hinge, plain so the list's name above it can be read. */}
      <View style={styles.hinge} />
    </View>
  );
}

/** A piece of card pasted in, with an optional printed heading. */
export function Scrap({
  title,
  children,
  colour = colors.card,
  tilt = 0,
  style,
}: {
  title?: string;
  children: ReactNode;
  colour?: string;
  tilt?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.scrap, { backgroundColor: colour, transform: [{ rotate: `${tilt}deg` }] }, style]}>
      {title ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** A wire paper clip over the top edge of whatever it is put on. */
export function PaperClip({ left = 26 }: { left?: number }) {
  const wire = { fill: 'none', strokeLinecap: 'round' } as const;
  return (
    <View pointerEvents="none" style={[styles.clip, { left }]} aria-hidden>
      <Svg width={26} height={62} viewBox="0 0 26 62">
        <Path d="M8 20V46Q8 55 14.5 55T21 46V12Q21 3 12.5 3T4 12V44" {...wire} stroke="#3C2814" strokeOpacity={0.2} strokeWidth={3} x={1.5} y={2.5} />
        <Path d="M8 20V46Q8 55 14.5 55T21 46V12Q21 3 12.5 3T4 12V44" {...wire} stroke="#8D9397" strokeWidth={2.8} />
        <Path d="M8 20V46Q8 55 14.5 55T21 46V12Q21 3 12.5 3T4 12V44" {...wire} stroke="#E2E6E8" strokeWidth={0.9} x={-0.5} />
      </Svg>
    </View>
  );
}

const TAG = '#E5CFA2';

/** A manila tag on a string. */
export function Tag({ title, children }: { title: string; children: ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const cut = 24;
  const d = `M${cut} 0H${width - 3}Q${width} 0 ${width} 3V${height - 3}Q${width} ${height} ${width - 3} ${height}H${cut}L0 ${height - cut}V${cut}Z`;
  return (
    <View
      style={styles.tag}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
      {width > 0 ? (
        <View pointerEvents="none" style={styles.behind} aria-hidden>
          <Svg width={width + 6} height={height + 8} style={styles.overflow}>
            <Path d={d} fill="#3C2814" opacity={0.22} x={3} y={5} />
            <Path d={d} fill={TAG} stroke="#C2A66F" strokeWidth={1} />
            <Path d={`M21 ${height / 2}Q-6 ${height / 2 - 34} 10 -14`} fill="none" stroke="#8B6B3A" strokeWidth={1.8} />
            <Circle cx={22} cy={height / 2} r={9} fill="#B4574E" />
            <Circle cx={22} cy={height / 2} r={4} fill="#6E8482" />
          </Svg>
        </View>
      ) : null}
      <Text maxFontSizeMultiplier={PLAIN} style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export const scrapText = StyleSheet.create({
  body: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.ink },
  quiet: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5F5A50' },
  strong: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  problem: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#B4262B' },
  good: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.tickGreen },
});

const styles = StyleSheet.create({
  endPaper: { ...StyleSheet.absoluteFill, backgroundColor: '#B9BDA9', overflow: 'hidden' },
  grain: { opacity: 0.5 },
  hinge: { height: 48, backgroundColor: colors.paper, boxShadow: '0px 2px 5px rgba(40,28,10,0.25)' },
  scrap: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.lg,
    borderRadius: 2,
    boxShadow: '2px 5px 11px rgba(40,28,10,0.3)',
  },
  title: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: colors.ink, marginBottom: space.xs },
  clip: { position: 'absolute', top: -20, zIndex: 3 },
  tag: { paddingLeft: 48, paddingRight: space.lg, paddingVertical: space.lg },
  behind: { ...StyleSheet.absoluteFill },
  overflow: { overflow: 'visible' },
});
