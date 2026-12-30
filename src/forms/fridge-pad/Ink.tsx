import { memo, useMemo } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { STRIKE, strikePath } from './biro';
import { colour } from './palette';

/**
 * Handwriting. The system's text size is already in the sizes given (the
 * ruling grows with it), so the text itself must not scale a second time.
 */
export function Hand({ size, tone = colour.ink, weight = 'bold', style, ...props }: TextProps & {
  size: number;
  tone?: string;
  weight?: keyof typeof font.caveat;
}) {
  return (
    <Text
      allowFontScaling={false}
      {...props}
      style={[{ fontFamily: font.caveat[weight], fontSize: size, color: tone, includeFontPadding: false }, style]}
    />
  );
}

export interface StrikeLook {
  seed: number;
  /** 1 drawn left to right, -1 right to left. */
  way: 1 | -1;
  /** Degrees it leans, from how the finger moved. */
  lean: number;
}

/**
 * The line through a word. The whole line is there from the start behind a
 * window that slides open, so drawing it moves two views and paints nothing.
 */
export const Strike = memo(function Strike({ width, look, twice, x = 0, y, shown, way, lean }: {
  width: number;
  look: StrikeLook;
  /** The other person strikes twice, in red. */
  twice: boolean;
  x?: number;
  /** Middle of the line. */
  y: number;
  /** 0 to 1. Leave out for a line already drawn. */
  shown?: SharedValue<number>;
  /** The direction and lean while a finger is still drawing it. */
  way?: SharedValue<number>;
  lean?: SharedValue<number>;
}) {
  const full = width + STRIKE.over * 2;
  const d = useMemo(() => strikePath(width, look.seed, twice), [width, look.seed, twice]);
  const window = useAnimatedStyle(() => ({
    transform: [{ translateX: -(way ? way.value : look.way) * full * (1 - (shown ? shown.value : 1)) }],
    // A window shut to nothing still shows a hairline on some screens.
    opacity: shown && shown.value <= 0.004 ? 0 : 1,
  }));
  const line = useAnimatedStyle(() => ({
    transform: [{ translateX: (way ? way.value : look.way) * full * (1 - (shown ? shown.value : 1)) }],
  }));
  const tilt = useAnimatedStyle(() => ({ transform: [{ rotate: `${lean ? lean.value : look.lean}deg` }] }));
  const ink = (
    <Svg width={full} height={STRIKE.height}>
      <Path d={d} fill={twice ? colour.red : colour.blue} opacity={0.93} />
    </Svg>
  );
  const place = {
    left: x - STRIKE.over,
    top: y - STRIKE.middle,
    width: full,
    height: STRIKE.height,
  };
  return (
    <Animated.View pointerEvents="none" style={[styles.mark, place, tilt]}>
      <Animated.View style={[styles.window, window]}>
        <Animated.View style={line}>{ink}</Animated.View>
      </Animated.View>
    </Animated.View>
  );
});

/** The same line, drawn a while ago and lying still. */
export const Struck = memo(function Struck({ width, look, twice, x, y }: { width: number; look: StrikeLook; twice: boolean; x: number; y: number }) {
  const full = width + STRIKE.over * 2;
  const d = useMemo(() => strikePath(width, look.seed, twice), [width, look.seed, twice]);
  return (
    <View pointerEvents="none" style={[styles.mark, { left: x - STRIKE.over, top: y - STRIKE.middle, width: full, height: STRIKE.height, transform: [{ rotate: `${look.lean}deg` }] }]}>
      <Svg width={full} height={STRIKE.height}>
        <Path d={d} fill={twice ? colour.red : colour.blue} opacity={0.93} />
      </Svg>
    </View>
  );
});

const PEN = { w: 122, h: 14 };

/** The biro itself, its point at 0, 0, leaning the way a right hand holds it. */
export const Biro = memo(function Biro() {
  return (
    <View pointerEvents="none" style={styles.biro}>
      <Svg width={PEN.w + 8} height={PEN.h + 14}>
        <Rect x={16} y={11} width={104} height={9} rx={4} fill="#1E3C32" opacity={0.16} />
        <Path d={`M0 7L11 3.6V10.4Z`} fill="#C9CDD2" />
        <Path d="M0 7L4 5.7V8.3Z" fill={colour.blue} />
        <Rect x={11} y={2.2} width={15} height={9.6} rx={1.4} fill={colour.blue} />
        <Rect x={26} y={1.6} width={80} height={10.8} rx={2} fill="#DCEAF5" stroke="#9FB6CC" strokeWidth={0.8} />
        <Rect x={28} y={6} width={76} height={2.2} fill={colour.blue} />
        <Rect x={28} y={2.8} width={76} height={1.8} fill="#FFFFFF" opacity={0.85} />
        <Rect x={105} y={1} width={16} height={12} rx={3} fill={colour.blue} />
        <Rect x={92} y={-0.4} width={25} height={3} rx={1.4} fill="#1D3391" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  mark: { position: 'absolute', overflow: 'visible' },
  window: { overflow: 'hidden', width: '100%', height: '100%' },
  biro: {
    position: 'absolute',
    left: 0,
    top: -PEN.h / 2,
    transformOrigin: `0px ${PEN.h / 2}px`,
    transform: [{ rotate: '38deg' }],
  },
});
