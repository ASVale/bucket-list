import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { Drawn, Words } from './Drawn';
import { TAG, TAG_STRING, tagSheet } from './draw/board';
import { pegSheet } from './draw/tools';
import type { DueTag } from './dueTag';
import { trembleAt, useBoardMotion } from './motion';
import { QUIET } from './quiet';
import { leanOf } from './seed';

export interface SwingTagProps {
  id: string;
  tag: DueTag;
  /** Within the slot. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where the slot is on the board, for how hard a knock shakes it. */
  boardX: number;
  boardY: number;
  /** Large enough to hang down over the tape that says "Do next". */
  over: boolean;
  /** Its job has just been done: it drops off. */
  falling: boolean;
  onPress(): void;
}

/** A card tag on a loop of string. Late ones never quite hang still, but never lean too far to read. */
export const SwingTag = memo(function SwingTag({ id, tag, x, y, w, h, boardX, boardY, over, falling, onPress }: SwingTagProps) {
  const reduced = useReducedMotion();
  const { sway, knock, knockX, knockY } = useBoardMotion();
  const drop = useSharedValue(0);
  useEffect(() => {
    drop.set(falling ? withTiming(1, { duration: reduced ? 120 : 460, easing: Easing.in(Easing.quad) }) : 0);
  }, [drop, falling, reduced]);

  const late = tag.tone === 'late';
  const lean = leanOf(`${id}tag`, 0.7) + 0.7;
  const phase = leanOf(`${id}sway`, Math.PI);
  const cx = boardX + x + w / 2;
  const cy = boardY + y;
  const swing = useAnimatedStyle(() => {
    const far = Math.hypot(knockX.get() - cx, knockY.get() - cy);
    // Two swings of different lengths, so it does not tick like a clock.
    const around = sway.get() * Math.PI * 2;
    const idle = late && !reduced ? Math.sin(around * 2 + phase) * 1.1 + Math.sin(around * 3 + phase * 2) * 0.4 : 0;
    const gone = drop.get();
    return {
      opacity: gone > 0.7 ? (1 - gone) / 0.3 : 1,
      transform: [
        { translateY: reduced ? 0 : gone * 96 },
        { translateX: reduced ? 0 : gone * 10 },
        { rotate: `${lean + idle + trembleAt(knock.get(), far, 26) + (reduced ? 0 : gone * 64)}deg` },
      ],
    };
  });

  const colours = TAG[tag.tone];
  const peg = pegSheet(4.8);
  // The top line fills the tag; capitals here run to about half their size.
  const small = Math.min(w * 0.27, (w - 7) / (tag.top.length * 0.485));
  const big = tag.big.length > 3 ? w * 0.36 : tag.big.length > 2 ? w * 0.46 : w * 0.62;
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h + TAG_STRING, zIndex: over ? 1 : undefined }}>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'center top' }, swing]}>
        <Pressable
          // Its job's name has the date in it, so this would be a second thing to swipe past.
          {...QUIET}
          hitSlop={{ top: 4, right: 8, bottom: 2, left: 0 }}
          onPress={onPress}
          style={StyleSheet.absoluteFill}>
          <Drawn sheet={tagSheet(tag.tone, w, h)} />
          <View style={[styles.print, { top: TAG_STRING + w * 0.33 }]}>
            <Words numberOfLines={1} style={[styles.small, { color: colours.ink, fontSize: small, lineHeight: w * 0.26 }]}>
              {tag.top}
            </Words>
            <Words numberOfLines={1} style={[styles.big, { color: colours.ink, fontSize: big, lineHeight: w * 0.52 }]}>
              {tag.big}
            </Words>
            {tag.foot ? (
              <Words numberOfLines={1} style={[styles.small, { color: colours.ink, fontSize: w * 0.27, lineHeight: w * 0.27 }]}>
                {tag.foot}
              </Words>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
      <Drawn sheet={peg} x={(w - peg.w) / 2} y={-peg.h * 0.6} />
    </View>
  );
});

const styles = StyleSheet.create({
  print: { position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' },
  small: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.2 },
  big: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: -0.2 },
});
