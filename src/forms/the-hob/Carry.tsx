import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';

import { SheetImage } from '../shared/SheetImage';
import { helpingSheet } from './draw/pans';
import { emptyPlate, servedPlate } from './draw/plates';
import { centred } from './Flames';
import { foodOf, glazeOf } from './look';

export interface Spot {
  x: number;
  y: number;
  size: number;
}

/** A dish on its way out: from its pan, onto a plate, and up to the sign the plates are kept behind. */
export interface Trip {
  item: ItemView;
  pan: Spot;
  plate: Spot;
  to: { x: number; y: number };
  /** Before it leaves the pan. */
  wait: number;
}

/** For the lid to come off a pan in the list. */
export const LID_MS = 260;
export const DISH_MS = 380;
export const CARRY_MS = 520;
/** It sits there a moment, so that it can be seen. */
export const REST_MS = 110;
export const tripTakes = (wait: number) => wait + DISH_MS + REST_MS + CARRY_MS;

export function Carry({ item, pan, plate, to, wait }: Trip) {
  const dish = useSharedValue(0);
  const carry = useSharedValue(0);
  useEffect(() => {
    dish.set(withDelay(wait, withTiming(1, { duration: DISH_MS, easing: Easing.inOut(Easing.quad) })));
    carry.set(withDelay(wait + DISH_MS + REST_MS, withTiming(1, { duration: CARRY_MS, easing: Easing.in(Easing.cubic) })));
  }, [dish, carry, wait]);
  const food = foodOf(item.title);
  const spoon = Math.round(pan.size * 0.8);
  const helping = helpingSheet(item.title, food, spoon);
  const served = servedPlate(item.id, item.title, food, glazeOf(item.id), false, Math.round(plate.size));
  const fit = (plate.size * 0.52) / spoon;

  const moving = useAnimatedStyle(() => {
    const t = dish.value;
    return {
      opacity: t === 0 || t === 1 ? 0 : 1,
      transform: [
        { translateX: (plate.x - pan.x) * t },
        { translateY: (plate.y - pan.y) * t - Math.sin(t * Math.PI) * 38 },
        { rotate: `${t * 80}deg` },
        { scale: 1 + (fit - 1) * t + Math.sin(t * Math.PI) * 0.12 },
      ],
    };
  });
  const clean = useAnimatedStyle(() => ({ opacity: dish.value >= 1 ? 0 : 1, transform: [{ scale: 0.86 + 0.14 * Math.min(1, dish.value * 4) }] }));
  const full = useAnimatedStyle(() => {
    const t = carry.value;
    const drop = dish.value >= 1 ? 1 : 0;
    return {
      opacity: drop * (1 - Math.max(0, t - 0.85) / 0.15),
      transform: [
        { translateX: (to.x - plate.x) * t },
        { translateY: (to.y - plate.y) * t - Math.sin(t * Math.PI) * 26 },
        { rotate: `${-t * 22}deg` },
        { scale: 1 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 0.55 - t * 0.25 },
      ],
    };
  });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[centred(plate.x, plate.y, plate.size), clean]}><SheetImage sheet={emptyPlate(Math.round(plate.size))} first /></Animated.View>
      <Animated.View style={[centred(plate.x, plate.y, plate.size), full]}><SheetImage sheet={served} first /></Animated.View>
      <Animated.View style={[centred(pan.x, pan.y, spoon), moving]}>
        <View style={{ width: spoon, height: spoon, borderRadius: spoon / 2, overflow: 'hidden' }}><SheetImage sheet={helping} first /></View>
      </Animated.View>
    </View>
  );
}
