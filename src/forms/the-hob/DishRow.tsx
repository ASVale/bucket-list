import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { hasRecipe, totalMinutes, type ItemView } from '@/core';

import { dayMonth } from '../shared/dates';
import { markAs } from '../words';
import { haptic } from '../shared/haptics';
import { PlateButton } from './Big';
import { CARRY_MS, DISH_MS, LID_MS, REST_MS } from './Carry';
import { boardSheet } from './draw/room';
import { IronRow } from './Iron';
import { Laid, type Wait } from './Laid';
import type { HobLayout } from './layout';
import { C } from './palette';
import { Pan } from './Pan';
import { TapeButton } from './Tape';
import type { Words } from './wording';
import { timeAloud, timeIn } from './wording';
import { Letter } from './Words';

/** Where things stand along a line, whatever it is drawn on, so that the page has columns. */
export const PLATE = 34;
export function columnsOf(layout: HobLayout) {
  const { list, pan, grow } = layout;
  const narrow = list.w < 320;
  const number = Math.round((narrow ? 22 : 28) * grow);
  const middle = 6 + number + (narrow ? 28 : 34);
  return { number, pan: middle, name: middle + pan / 2 + (narrow ? 13 : 18), plate: list.w - 32, time: list.w >= 540, clock: Math.round(84 * grow) };
}

export interface DishRowProps {
  item: ItemView;
  rank: number;
  on: 'hob' | 'board';
  quiet: boolean;
  which: number;
  layout: HobLayout;
  words: Words;
  /** Its lid is off and it is on its way to a plate. */
  serving: boolean;
  /** Its pan has been pressed: asked whether it is to be next. */
  asked: boolean;
  /** For the painting, if it is below what can be seen. */
  wait: Wait;
  onServe(item: ItemView, from: ViewInstance | null): void;
  onOpen(itemId: string): void;
  onAsk(itemId: string | null): void;
  onNext(itemId: string): void;
}

/** One dish, one line: its number, its pan, its name and how long it takes, and a clean plate to tick it with. */
export const DishRow = memo(function DishRow({ item, rank, on, quiet, which, layout, words, serving, asked, wait, onServe, onOpen, onAsk, onNext }: DishRowProps) {
  const { list, row: h, pan, grow } = layout;
  const at = columnsOf(layout);
  const box = useRef<ViewInstance>(null);
  const hob = on === 'hob';
  const minutes = totalMinutes(item);
  const time = minutes ? timeIn(minutes) : '';
  const facts = [
    !at.time && time, item.group ?? item.subtitle, item.dueOn && `for ${dayMonth(item.dueOn)}`, !hasRecipe(item) && words.noRecipe,
  ].filter(Boolean);
  const [ink, soft] = hob ? [C.ironInk, C.ironSoft] : [C.boardInk, C.boardSoft];
  const size = (quiet ? 16.5 : 18) * grow;
  // The face is a little over half as wide as it is tall. One that would not fit is set smaller, on two lines.
  const long = item.title.length * size * 0.545 > at.plate - 27 - (at.time ? at.clock : 0) - at.name;
  // As many lines as there is height for.
  const most = grow > 1 ? Math.max(2, Math.floor((h - (facts.length > 0 ? 17 * grow : 0)) / (size * 0.89 * 1.2))) : 2;
  // Large, it need not be smaller to go on two.
  const full = grow > 1 && item.title.length * size * 0.545 < (at.plate - 27 - (at.time ? at.clock : 0) - at.name) * 1.6;
  // The ones below move up as the plate goes.
  const still = useReducedMotion();
  const left = useSharedValue(1);
  useEffect(() => {
    left.set(serving && !still ? withDelay(LID_MS + DISH_MS + REST_MS + 120, withTiming(0, { duration: CARRY_MS - 130, easing: Easing.inOut(Easing.quad) })) : 1);
  }, [serving, still, left]);
  const closing = useAnimatedStyle(() => ({ height: h * left.value, opacity: Math.min(1, left.value * 1.6) }));
  return (
    <Animated.View style={[{ width: list.w, overflow: serving ? 'hidden' : 'visible' }, closing]}>
    <View ref={box} collapsable={false} style={{ width: list.w, height: h }}>
      {hob ? <IronRow w={list.w} h={h} from={which * 34} rings={[{ x: at.pan, y: h / 2, r: pan / 2 }]} /> : <Laid sheet={boardSheet(list.w, h, which)} w={list.w} wait={wait} />}
      <View pointerEvents="none" style={{ position: 'absolute', left: 6, width: at.number, top: 0, bottom: 0, justifyContent: 'center' }}>
        <Letter as="figure" size={(rank > 99 ? 13 : 16) * grow} numberOfLines={1} colour={hob ? C.hot : C.redOnBoard} align="center" style={styles.figures}>{rank || ''}</Letter>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${words.makeNext}: ${item.title}`}
        aria-expanded={asked}
        onPress={() => {
          haptic.tap();
          onAsk(asked ? null : item.id);
        }}
        style={{ position: 'absolute', left: at.pan - 25, top: 0, width: 50, height: h, alignItems: 'center', justifyContent: 'center' }}>
        <Pan item={item} size={pan} open={serving} wait={wait} />
      </Pressable>
      {asked ? (
        <Animated.View entering={FadeIn.duration(140)} style={{ position: 'absolute', left: at.name - 4, top: (h - 46 * grow) / 2 }}>
          <TapeButton w={Math.min(210, at.plate - 28 - at.name)} h={46} strong words={words.makeNext} label={`${words.makeNext}: ${item.title}, now`} tilt={-1} onPress={() => onNext(item.id)} />
        </Animated.View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[`${rank ? `${rank}. ` : ''}${item.title}`, minutes && timeAloud(minutes), item.group, item.dueOn && `for ${dayMonth(item.dueOn)}`, hasRecipe(item) ? 'has a recipe' : words.noRecipe].filter(Boolean).join(', ')}
          onPress={() => onOpen(item.id)}
          style={({ pressed }) => ({
            position: 'absolute', left: at.name, right: list.w - at.plate + 27 + (at.time ? at.clock : 0), top: 0, height: h, justifyContent: 'center', opacity: serving ? 0.4 : pressed ? 0.6 : 1,
          })}>
          <Letter as="name" size={long && !full ? size * 0.89 : size} leading={long ? (full ? 1.1 : 1.2) : 1.26} colour={ink} numberOfLines={long || facts.length === 0 ? most : 1} style={{ marginBottom: -2 }}>
            {item.title}
          </Letter>
          {facts.length > 0 ? (
            <Letter as="small" size={14.5 * grow} colour={soft} track={1} leading={1.22} numberOfLines={1} style={styles.figures}>
              {!at.time && time ? <Letter as="sign" size={14.5 * grow} colour={ink} track={1}>{time}</Letter> : null}
              {!at.time && time && facts.length > 1 ? '  ·  ' : null}
              {facts.filter((one) => one !== time).join('  ·  ')}
            </Letter>
          ) : null}
        </Pressable>
      )}
      {at.time && time ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: at.plate - 27 - at.clock, width: at.clock - 6, top: 0, bottom: 0, justifyContent: 'center' }}>
          <Letter as="sign" size={17 * grow} numberOfLines={1} colour={ink} align="right" style={styles.figures}>{time}</Letter>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: at.plate - 25, top: (h - 50) / 2 }}>
        <PlateButton size={PLATE} hidden={serving} label={markAs(item.title, words.done)} onPress={() => onServe(item, box.current)} />
      </View>
    </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({ figures: { fontVariant: ['tabular-nums', 'lining-nums'] } });
