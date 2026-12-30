import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { FormId } from '@/core';
import { haptic } from '@/forms/shared/haptics';

import { MiniObject } from '../styles/MiniObject';
import type { ObjectLook } from '../styles/previewData';
import { World } from '../styles/World';

const TURN_MS = 170;
const FLOOD_MS = 620;

/**
 * The thing being made, lying where it belongs. When the name gives the topic
 * away the blank card turns over into its object and the place it lives in
 * floods out from underneath it.
 */
export function Stage({
  look,
  formId,
  width,
  height,
  top = 0,
  foot = 0,
  objectHeight,
}: {
  look: ObjectLook;
  formId: FormId;
  width: number;
  height: number;
  /** Space at the top taken by the status bar and the controls. */
  top?: number;
  /** Space at the bottom that something else lies over. */
  foot?: number;
  /** Limit the object to a band at the top, leaving room beneath it. */
  objectHeight?: number;
}) {
  const reduced = useReducedMotion();
  // What is on show now, and what it is standing on until the flood is over.
  const [shown, setShown] = useState(formId);
  const [settled, setSettled] = useState(formId);
  const under = reduced ? formId : settled;
  const turn = useSharedValue(0);
  const flood = useSharedValue(0);
  const latest = useRef(formId);

  useEffect(() => {
    if (latest.current === formId) return;
    latest.current = formId;
    if (reduced) return;
    flood.set(0);
    flood.set(withTiming(1, { duration: FLOOD_MS, easing: Easing.bezier(0.3, 0, 0.2, 1) }));
    turn.set(
      withSequence(
        withTiming(90, { duration: TURN_MS, easing: Easing.in(Easing.quad) }),
        withTiming(-90, { duration: 0 }),
        withSpring(0, { damping: 13, stiffness: 130 }),
      ),
    );
    const swap = setTimeout(() => {
      setShown(formId);
      haptic.thud();
    }, TURN_MS);
    return () => clearTimeout(swap);
  }, [formId, reduced, turn, flood]);

  // The old place is only cleared away once the new one covers it.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(formId);
      setShown(formId);
    }, FLOOD_MS + 40);
    return () => clearTimeout(timer);
  }, [formId]);
  // Closed again, out of sight, ready for the next change.
  useEffect(() => {
    if (settled === latest.current) flood.set(0);
  }, [settled, flood]);

  const card = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { translateY: -Math.sin((Math.abs(turn.get()) * Math.PI) / 180) * 10 },
      { rotateY: `${turn.get()}deg` },
    ],
  }));

  const band = (objectHeight ?? height - foot) - top;
  const centre = { x: width / 2, y: top + band / 2 };
  const reach = Math.ceil(Math.hypot(Math.max(centre.x, width - centre.x), Math.max(centre.y, height - centre.y))) + 4;
  const hole = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.01, flood.get()) }] }));
  // Undoes the hole's scale, so the place stands still while it is uncovered.
  const still = useAnimatedStyle(() => ({ transform: [{ scale: 1 / Math.max(0.01, flood.get()) }] }));
  const place = useMemo(
    () => ({
      hole: {
        position: 'absolute' as const,
        left: centre.x - reach,
        top: centre.y - reach,
        width: reach * 2,
        height: reach * 2,
        borderRadius: reach,
        overflow: 'hidden' as const,
      },
      still: { width: reach * 2, height: reach * 2 },
      inner: { position: 'absolute' as const, left: reach - centre.x, top: reach - centre.y, width, height },
    }),
    [centre.x, centre.y, reach, width, height],
  );

  return (
    <View style={[styles.stage, { width, height }]} aria-hidden>
      <World formId={under} />
      {formId !== under ? (
        <Animated.View style={[place.hole, hole]}>
          <Animated.View style={[place.still, still]}>
            <View style={place.inner}>
              <World formId={formId} />
            </View>
          </Animated.View>
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.object, { top, height: band }, card]}>
        <MiniObject
          look={look}
          formId={reduced ? formId : shown}
          roomWidth={width - 44}
          roomHeight={Math.max(40, band - 24)}
          maxScale={1.6}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden', pointerEvents: 'none' },
  object: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
});
