import { Canvas, Group, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { memo, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import type { Camera } from '@/maps/canvas/useCamera';
import type { View as Where } from '@/maps/geo/view';

import type { Furniture } from './furniture';
import type { Layout } from './layout';
import { linesAt } from './print';
import type { FaceOf } from './Printed';

/** How much is drawn beyond each edge of the map, as a part of it: as far as most drags go. */
const BEYOND = 0.22;

/**
 * What was printed, as lines, for a sheet at rest close in. It is drawn once
 * for each place the map stops at and then slid about as it is; past its edges
 * the picture of the whole sheet shows, until the map stops again.
 */
export const Lines = memo(function Lines({ layout, of, face, camera, shown }: { layout: Layout; of: Furniture; face: FaceOf; camera: Camera; shown: boolean }) {
  const { settled, k, tx, ty } = camera;
  const { w, h } = layout.map;
  const [drawn, setDrawn] = useState<{ at: Where; picture: SkPicture } | null>(null);
  const at = useSharedValue<Where>(settled);
  const seen = useSharedValue(0);
  const wanted = shown && settled.k > 1.06;

  useEffect(() => {
    // Out of sight while it is drawn again, or for one frame it would be in the wrong place.
    let second = 0;
    const first = requestAnimationFrame(() => {
      seen.set(0);
      if (!wanted) return;
      setDrawn({ at: settled, picture: linesAt(layout, of, face, settled.k) });
      second = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => {
          at.set(settled);
          seen.set(1);
        });
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [at, face, layout, of, seen, settled, wanted]);

  const slide = useAnimatedStyle(() => {
    const from = at.get();
    const grow = k.get() / from.k;
    const [wide, tall] = [w * (1 + BEYOND * 2), h * (1 + BEYOND * 2)];
    const [left, top] = [(-w * BEYOND - from.tx) * grow + tx.get(), (-h * BEYOND - from.ty) * grow + ty.get()];
    return {
      opacity: seen.get(),
      transform: [{ translateX: left + ((grow - 1) * wide) / 2 }, { translateY: top + ((grow - 1) * tall) / 2 }, { scale: grow }],
    };
  });
  if (!drawn) return null;
  const { at: view, picture } = drawn;
  return (
    <Animated.View pointerEvents="none" style={[styles.lines, slide]}>
      <Canvas style={{ width: w * (1 + BEYOND * 2), height: h * (1 + BEYOND * 2) }}>
        <Group transform={[{ translateX: view.tx + w * BEYOND }, { translateY: view.ty + h * BEYOND }, { scale: view.k }]} clip={Skia.XYWHRect(0, 0, w, h)}>
          <Picture picture={picture} />
        </Group>
      </Canvas>
    </Animated.View>
  );
});

const styles = StyleSheet.create({ lines: { position: 'absolute', left: 0, top: 0 } });
