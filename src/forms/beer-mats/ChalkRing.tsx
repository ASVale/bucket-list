import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';

import { C, designOf } from './palette';

const Stroke = Animated.createAnimatedComponent(Path);

/** A loop chalked round the next mat, going round nearly twice. */
export function ChalkRing({ size, shape: item }: { size: number; shape: ItemView }) {
  const reduced = useReducedMotion();
  const drawn = useSharedValue(reduced ? 1 : 0);
  const { shape, seed } = designOf(item);
  const pad = 14;
  const box = size + pad * 2;
  const c = box / 2;
  const points = Array.from({ length: 53 }, (_, i) => {
    const angle = -2.2 + (i / 52) * Math.PI * 3.75;
    const grow = size / 2 + 4.5 + (i / 52) * 2.6 + Math.sin(angle * 2.3 + seed) * 1.3;
    // A squarish loop for a square mat.
    const corner = shape === 'square' ? 1 + 0.17 * Math.sin(2 * angle) ** 2 : 1;
    return [c + Math.cos(angle) * grow * corner, c + Math.sin(angle) * grow * corner];
  });
  const d = points
    .map(([x, y], i) => {
      if (i === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
      const [bx, by] = points[i - 1];
      return `Q${bx.toFixed(1)} ${by.toFixed(1)} ${((bx + x) / 2).toFixed(1)} ${((by + y) / 2).toFixed(1)}`;
    })
    .join('');
  const length = Math.PI * 3.75 * (size / 2 + 9) * (shape === 'square' ? 1.12 : 1);

  useEffect(() => {
    if (reduced) return;
    drawn.set(withDelay(180, withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) })));
  }, [drawn, reduced]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.get()) }));

  return (
    <View pointerEvents="none" style={[styles.ring, { left: -pad, top: -pad, width: box, height: box }]}>
      <Svg width={box} height={box}>
        <Stroke d={d} fill="none" stroke={C.chalk} strokeOpacity={0.92} strokeWidth={1.9} strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={props} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ ring: { position: 'absolute' } });
