import { Canvas, Rect, Shader } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';

import type { ItemView } from '@/core';

import { vialShader } from './glass';
import type { Metrics } from './layout';
import type { Look } from './look';
import type { Stage } from './stage';
import { vialUniforms } from './Vial';
import { VialLabel } from './VialLabel';

const NOBODY: Look = { id: '', rgb: [0, 0, 0], level: 0, seed: 0, filled: false };

/**
 * The vial being carried from one place in the rack to another. Always
 * mounted and simply invisible at rest, so picking a vial up never waits for a
 * new canvas: in the same frame the shelf stops drawing it and this starts.
 */
export function CarriedVial({
  stage,
  m,
  left,
  item,
}: {
  stage: Stage;
  m: Metrics;
  left: number;
  /** For the label; the drawing takes its look from the stage. */
  item: ItemView | null;
}) {
  const { carried, progress, scrollY, pouringId, pour, cork, corkY, clock, slosh, chop, calm } = stage;
  const { perShelf, pitch, rowHeight, radius } = m;

  const uniforms = useDerivedValue(() => {
    const load = carried.value;
    if (!load) {
      return vialUniforms(m, NOBODY, {
        pour: 0, solid: 0, cork: 0, corkY: 0, bubbles: 0, time: 0, slosh: 0, chop: 0, calm: 0,
        ground: 0, alpha: 0,
      });
    }
    const p = Math.max(0, Math.min(1, progress.value - (load.key - 1)));
    const was = load.wasFilled ? 1 : 0;
    const now = load.isFilled ? 1 : 0;
    const mine = pouringId.value === load.look.id;
    const full = mine ? pour.value : was + (now - was) * p;
    // The water leans back as the vial sets off and forward as it stops.
    const swing = Math.sin(p * Math.PI * 2) * 0.24 * Math.sign(load.to - load.from || 1);
    return vialUniforms(m, load.look, {
      pour: full,
      solid: mine ? 1 : Math.min(1, full * 2.2),
      cork: mine ? cork.value : full > 0.9 ? (full - 0.9) * 10 : 0,
      corkY: mine ? corkY.value : 0,
      bubbles: 0,
      time: clock.value,
      slosh: slosh.value + swing,
      chop: chop.value + Math.sin(p * Math.PI) * 0.8,
      calm: calm.value,
      ground: 1 - Math.min(1, Math.sin(p * Math.PI) * 3),
      alpha: 1,
    });
  }, [m]);

  const place = useAnimatedStyle(() => {
    const load = carried.value;
    if (!load) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] };
    const p = Math.max(0, Math.min(1, progress.value - (load.key - 1)));
    const x = (slot: number) => left + (slot % perShelf) * pitch;
    const y = (slot: number) => Math.floor(slot / perShelf) * rowHeight;
    const arc = load.from === load.to ? 0 : Math.sin(p * Math.PI);
    return {
      opacity: 1,
      transform: [
        { translateX: x(load.from) + (x(load.to) - x(load.from)) * p },
        { translateY: y(load.from) + (y(load.to) - y(load.from)) * p - arc * radius * 1.3 - scrollY.value },
        { rotate: `${Math.sin(p * Math.PI * 2) * -4}deg` },
      ],
    };
  }, [left, pitch, rowHeight, radius]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.vial, { width: pitch, height: rowHeight }, place]}>
      <Canvas style={{ position: 'absolute', left: -4, top: 0, width: pitch + 8, height: m.canvasHeight }}>
        <Rect x={0} y={0} width={pitch + 8} height={m.canvasHeight} transform={[{ translateX: 0 }]}>
          <Shader source={vialShader} uniforms={uniforms} transform={[{ translateX: 4 }]} />
        </Rect>
      </Canvas>
      {item ? (
        <View style={{ marginTop: m.labelY }}>
          <VialLabel item={item} m={m} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ vial: { position: 'absolute', left: 0, top: 0 } });
