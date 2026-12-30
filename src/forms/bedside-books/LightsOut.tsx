import { StyleSheet, Pressable } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Metrics } from './metrics';

export interface Beam {
  /** 0 lamp on, 1 out. */
  dark: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
}

/** The lamp is out, and there is one patch of light: a torch under the covers, looking for something. */
export function LightsOut({ m, beam, upright, on, onStop }: { m: Metrics; beam: Beam; upright: boolean; on: boolean; onStop(): void }) {
  const [w, h] = [Math.round(m.width * 1.2) * 2, Math.round(m.height * 1.2) * 2];
  const [rx, ry] = upright ? [74, 150] : [Math.round(m.pile.width * 0.62), 72];
  const style = useAnimatedStyle(() => ({
    opacity: beam.dark.value,
    transform: [{ translateX: beam.x.value - w / 2 }, { translateY: beam.y.value - h / 2 }],
  }));
  return (
    <Animated.View pointerEvents={on ? 'auto' : 'none'} style={[styles.all, { width: w, height: h }, style]}>
      <Svg width={w} height={h}>
        <Defs>
          <RadialGradient id="bed-torch" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform={`translate(${w / 2} ${h / 2}) scale(${rx} ${ry})`}>
            <Stop offset="0" stopColor="#FFD98C" stopOpacity={0.14} />
            <Stop offset="0.62" stopColor="#0B0F12" stopOpacity={0.24} />
            <Stop offset="1" stopColor="#04070A" stopOpacity={0.88} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#bed-torch)" />
      </Svg>
      {on ? <Pressable accessibilityRole="button" accessibilityLabel="Lamp back on" onPress={onStop} style={StyleSheet.absoluteFill} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ all: { position: 'absolute', left: 0, top: 0 } });
