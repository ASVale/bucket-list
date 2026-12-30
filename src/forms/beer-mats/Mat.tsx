import { memo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { BoardSlot } from '../engines/board';
import { ChalkRing } from './ChalkRing';
import { FlippingMat } from './FlippingMat';
import { describe, MatBack, MatFace, MatShadow } from './MatSides';
import type { Rect } from './metrics';
import { RIFFLE_AT, useBarMotion } from './motion';
import { layOf } from './palette';
import type { Hand } from './useFlipping';
import type { BarWords } from './wording';

export interface MatProps {
  slot: BoardSlot;
  /** Down the whole bar, and where its own row starts. */
  rect: Rect;
  rowTop: number;
  wording: BarWords;
  /** Set while this mat is the one being turned over. */
  hand: Hand | null;
  /** Taken off the bar by "whose round?". */
  away: boolean;
  onPressIn(slot: BoardSlot): void;
  onPressOut(): void;
  onPress(slot: BoardSlot): void;
  onFlip(slot: BoardSlot): void;
  onLand(rect: Rect): void;
  onSettled(slot: BoardSlot): void;
}

/** A mat lying on the bar. Tap to open it; hold it to flip it. */
export const Mat = memo(function Mat({
  slot,
  rect,
  rowTop,
  wording,
  hand,
  away,
  onPressIn,
  onPressOut,
  onPress,
  onFlip,
  onLand,
  onSettled,
}: MatProps) {
  const { lift, knock, knockX, knockY, riffle, riffleIds } = useBarMotion();
  const { item, id } = slot;
  const { size } = rect;
  const { tilt } = layOf(id);
  const held = hand !== null;
  const cx = rect.x + size / 2;
  const cy = rect.y + size / 2;

  const style = useAnimatedStyle(() => {
    let y = 0;
    let turn = tilt;
    let scale = 1;
    let shown = 1;
    // The knock runs outwards through the wood and makes the others jump.
    const beat = knock.get();
    if (beat > 0 && beat < 1 && !held) {
      const dx = cx - knockX.get();
      const dy = cy - knockY.get();
      const far = Math.sqrt(dx * dx + dy * dy) / size;
      const near = Math.max(0, 1 - far / 3.6);
      const local = Math.max(0, Math.min(1, beat * 2.1 - far * 0.28));
      const jump = Math.sin(Math.PI * local) * near * (1 - beat * 0.35);
      y -= jump * 7;
      turn += jump * (dx > 0 ? 3.2 : -3.2);
    }
    const along = riffle.get();
    if (along > 0 && along < 1) {
      const ids = riffleIds.get();
      let step = 0;
      while (step < ids.length - 1 && along >= RIFFLE_AT[step + 1]) step += 1;
      // The rest go into shadow while the light passes over one at a time.
      if (ids[step] !== id) shown = 1 - 0.5 * Math.min(1, along * 7);
      else {
        const from = RIFFLE_AT[step];
        const to = RIFFLE_AT[step + 1] ?? 1;
        const hop = Math.sin(Math.PI * Math.min(1, (along - from) / (to - from)));
        y -= hop * 13;
        scale += hop * 0.09;
      }
    }
    return {
      opacity: away || (held && lift.get() > 0.04) ? 0 : shown,
      transform: [{ translateY: y }, { rotate: `${turn}deg` }, { scale }],
    };
  }, [tilt, held, away, cx, cy, size, id]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={describe(item, slot.isNext, wording)}
      accessibilityHint={slot.got ? undefined : `Opens it. Hold to flip the mat once ${wording.done}.`}
      accessibilityActions={slot.got ? [] : [{ name: 'flip', label: `Flip the mat: ${wording.done}` }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'flip') onFlip(slot);
      }}
      onPressIn={() => onPressIn(slot)}
      onPressOut={onPressOut}
      onPress={() => onPress(slot)}
      style={[styles.cell, { left: rect.x, top: rect.y - rowTop, width: size, height: size }, held && styles.raised]}>
      {slot.isNext && !held ? <ChalkRing key={id} size={size} shape={item} /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <MatShadow item={item} size={size} />
        {slot.got ? <MatFace item={item} size={size} /> : <MatBack item={item} size={size} isNext={slot.isNext} />}
      </Animated.View>
      {hand ? <FlippingMat key={hand.key} slot={slot} hand={hand} rect={rect} tilt={tilt} onLand={onLand} onSettled={onSettled} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  cell: { position: 'absolute' },
  raised: { zIndex: 20 },
});
