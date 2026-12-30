import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type DerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';

import { GoldStar } from './GoldStar';
import type { Size } from './objects/shared';

/**
 * A slip that turns over: folded paper on one side, the thing itself on the
 * other. Turned by width, not by a 3D rotation, which draws the same everywhere.
 */
export function TurnCard({ size, turn, lit, index, loves = 0, children }: {
  size: Size;
  /** 0 face down, 1 face up. */
  turn: DerivedValue<number>;
  /** Which slip the draw is resting on; -1 for none. */
  lit?: SharedValue<number>;
  index: number;
  /** Gold stars stuck on it, which show on the face. */
  loves?: number;
  children: ReactNode;
}) {
  const up = useDerivedValue(() => (lit && lit.value === index ? 1 : 0));
  const whole = useAnimatedStyle(() => ({
    transform: [
      { translateY: up.value * -9 },
      { scale: 1 + up.value * 0.05 },
      { scaleX: Math.max(0.02, Math.abs(Math.cos(turn.value * Math.PI))) },
    ],
    zIndex: up.value,
  }));
  const face = useAnimatedStyle(() => ({ opacity: turn.value > 0.5 ? 1 : 0 }));
  const back = useAnimatedStyle(() => ({ opacity: turn.value > 0.5 ? 0 : 1 }));
  const mark = useAnimatedStyle(() => ({ opacity: up.value }));
  const { width: w, height: h } = size;
  return (
    <Animated.View style={[size, whole]}>
      <Animated.View style={[styles.side, face]}>
        {children}
        {loves > 0 ? (
          <View pointerEvents="none" style={styles.stars}>
            {Array.from({ length: loves }, (_, at) => (
              <View key={at} style={{ marginLeft: at === 0 ? 0 : -14, transform: [{ rotate: `${10 + at * 16}deg` }] }}>
                <GoldStar size={w < 210 ? 32 : w < 300 ? 42 : 58} />
              </View>
            ))}
          </View>
        ) : null}
      </Animated.View>
      <Animated.View style={[styles.side, styles.slip, back]}>
        <Svg width={w} height={h} style={styles.creases}>
          <Path d={`M0 ${h * 0.5}H${w}`} stroke="#B9AF98" strokeWidth={1.2} />
          <Path d={`M0 ${h * 0.5}H${w}V${h}H0Z`} fill="#3C2814" opacity={0.05} />
          <Path d={`M${w * 0.5} 0V${h}`} stroke="#CFC6B1" strokeWidth={1} />
          <Path
            d={`M${w / 2 - 9} ${h / 2 - 12}Q${w / 2 - 7} ${h / 2 - 24} ${w / 2 + 3} ${h / 2 - 22}Q${w / 2 + 14} ${h / 2 - 17} ${w / 2 + 5} ${h / 2 - 5}Q${w / 2} ${h / 2} ${w / 2} ${h / 2 + 8}M${w / 2} ${h / 2 + 17}V${h / 2 + 18}`}
            fill="none"
            stroke="#6F6A60"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
        <Grain opacity={0.3} frequency={0.9} blendMode="srcOver" style={styles.fibre} />
        <Animated.View style={[styles.lit, mark]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  side: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  slip: { backgroundColor: '#FBF7EC', borderRadius: 3, boxShadow: '3px 7px 12px rgba(50,38,16,0.28)' },
  creases: { position: 'absolute', left: 0, top: 0 },
  fibre: { opacity: 0.25 },
  lit: { ...StyleSheet.absoluteFill, borderRadius: 3, borderWidth: 5, borderColor: '#FFE14D' },
  stars: { position: 'absolute', right: -8, top: -14, flexDirection: 'row' },
});
