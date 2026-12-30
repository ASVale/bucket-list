import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { fitCrop, TIGHTEST, type PictureCrop } from '@/core';

import { Cutter } from './paint';
import type { CutShape } from './words';

/** The hole as a share of the square it stands in. */
export const HOLE = 0.8;

/**
 * The picture under the cutter. A finger moves the picture, not the cutter, and
 * two bring it closer; `crop` says where it rests, and `onCrop` where it has
 * been left. Everything here can also be done with the buttons beside it.
 */
export function Stage({ uri, width, height, crop, shape, foot, stage, label, onCrop }: {
  uri: string;
  /** Of the picture. */
  width: number;
  height: number;
  crop: PictureCrop;
  shape: CutShape;
  /** Mark where the name will be printed over it. */
  foot: boolean;
  /** The side of the square to draw in. */
  stage: number;
  label: string;
  onCrop: (crop: PictureCrop) => void;
}) {
  const reduced = useReducedMotion();
  const hole = stage * HOLE;
  const edge = (stage - hole) / 2;
  const short = Math.min(width, height);
  // Laid out at the size it is when the whole of its short side is in the hole.
  const wide = (width * hole) / short;
  const tall = (height * hole) / short;

  const x = useSharedValue(crop.x);
  const y = useSharedValue(crop.y);
  const side = useSharedValue(crop.side);
  const held = useSharedValue(false);

  // Moved by a button, or by starting again.
  useEffect(() => {
    if (held.get()) return;
    const to = (value: number) => (reduced ? value : withTiming(value, { duration: 160, easing: Easing.out(Easing.quad) }));
    x.set(to(crop.x));
    y.set(to(crop.y));
    side.set(to(crop.side));
  }, [crop, reduced, held, x, y, side]);

  const place = (next: PictureCrop) => {
    'worklet';
    const { x: left, y: top, side: across } = fitCrop(next, width, height);
    x.set(left);
    y.set(top);
    side.set(across);
  };
  const rest = () => {
    'worklet';
    held.set(false);
    scheduleOnRN(onCrop, { x: x.get(), y: y.get(), side: side.get() });
  };

  const pan = usePanGesture({
    minDistance: 2,
    onActivate: () => {
      'worklet';
      held.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const s = side.get();
      place({ x: x.get() - (event.changeX * s) / wide, y: y.get() - (event.changeY * s) / tall, side: s });
    },
    onDeactivate: rest,
  });
  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      held.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const before = side.get();
      const after = Math.min(1, Math.max(TIGHTEST, before / event.scaleChange));
      // What is between the fingers stays between them.
      const px = event.focalX - edge;
      const py = event.focalY - edge;
      place({
        x: x.get() + (px * (before - after)) / wide,
        y: y.get() + (py * (before - after)) / tall,
        side: after,
      });
    },
    onDeactivate: rest,
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  const laid = useAnimatedStyle(() => {
    const zoom = 1 / side.value;
    return {
      transform: [{ translateX: edge - x.value * wide * zoom }, { translateY: edge - y.value * tall * zoom }, { scale: zoom }],
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.stage, { width: stage, height: stage }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        collapsable={false}>
        <Animated.View pointerEvents="none" style={[styles.paper, { width: wide, height: tall }, laid]}>
          <Image source={{ uri }} fadeDuration={0} accessible={false} style={{ width: wide, height: tall }} />
        </Animated.View>
        <Cutter stage={stage} size={hole} shape={shape} foot={foot} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // The browser would otherwise scroll the page, or drag the picture off as a file.
  stage: { overflow: 'hidden', touchAction: 'none', userSelect: 'none', cursor: 'grab' } as object,
  paper: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left', boxShadow: '0px 6px 18px rgba(0,0,0,0.5)' },
});
