import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { hasRecipe, totalMinutes, type ItemView, type RecipeFilter } from '@/core';

import { dayMonth } from '../shared/dates';
import { markAs } from '../words';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { emptyPlate } from './draw/plates';
import { sillSheet } from './draw/room';
import { centred, Flames, Steam } from './Flames';
import { HobTop, IronRow } from './Iron';
import { Knob } from './Knob';
import { answerRoom, type HobLayout } from './layout';
import { C } from './palette';
import { Pan } from './Pan';
import { Tape, TapeButton } from './Tape';
import type { Words } from './wording';
import { timeAloud, timeIn } from './wording';
import { Letter } from './Words';

/** What the big ring has on it. */
export type Show =
  | { kind: 'dish'; item: ItemView; caption: string; lit: boolean; how: 'next' | 'first' | 'picked' }
  /** The matches are choosing: names go by. */
  | { kind: 'trying'; title: string; at: number; caption: string }
  | { kind: 'note'; title: string; text: string };

export interface Answer {
  words: string;
  label?: string;
  strong?: boolean;
  act: 'accept' | 'again' | 'back' | 'open' | 'together' | 'flip' | 'clear' | { ask: RecipeFilter };
}

export interface BigProps {
  layout: HobLayout;
  words: Words;
  show: Show;
  answers: Answer[];
  onAnswer(answer: Answer): void;
  gas: SharedValue<number>;
  /** Being dished up: it is left as it stands while the plate goes. */
  serving: boolean;
  /** Nothing of the hob follows below it, so it has its own front edge. */
  closed: boolean;
  onServe(item: ItemView): void;
  onOpen(item: ItemView): void;
  onRecipe?(item: ItemView): void;
  onLight(item: ItemView): void;
}

/** The lit ring: the dish at the top of the list, its lid off, with the knob that turns it off. */
export const Big = memo(function Big({ layout, words, show, answers, onAnswer, gas, serving, closed, onServe, onOpen, onRecipe, onLight }: BigProps) {
  const { hob, big, grow } = layout;
  const { pan } = big;
  const item = show.kind === 'dish' ? show.item : null;
  const lit = show.kind === 'dish' && show.lit;
  const extra = answerRoom(layout, answers.length);
  const h = hob.h + extra;
  const box = big.words;
  const minutes = item ? totalMinutes(item) : undefined;
  const facts = item ? [minutes && timeIn(minutes), item.group, item.dueOn && `for ${dayMonth(item.dueOn)}`].filter(Boolean).join('  ·  ') : '';
  const recipe = item && onRecipe && hasRecipe(item) ? () => onRecipe(item) : null;
  const caption = show.kind === 'note' ? '' : show.caption;
  const captionW = Math.round(caption.length * 8.6 * grow + 24);
  const titleText = show.kind === 'dish' ? show.item.title : show.title;
  const titleSize = big.title * (titleText.length > 44 ? 0.78 : titleText.length > 26 ? 0.9 : 1);
  // Large, no larger than gets the longest word on to a line.
  const longest = Math.max(...titleText.split(/\s+/).map((word) => word.length));
  const lettered = grow > 1 ? Math.max(titleSize, Math.min(titleSize * grow, box.w / (longest * 0.56))) : titleSize;
  const knob = item && item.status === 'todo' && show.kind === 'dish' && show.how === 'next';

  return (
    <View style={{ width: hob.w, height: h }}>
      <HobTop w={hob.w} h={hob.h} x={pan.x} y={pan.y} r={pan.size / 2} />
      {extra > 0 ? <View style={{ position: 'absolute', left: 0, top: hob.h }}><IronRow w={hob.w} h={extra} from={40} /></View> : null}
      {closed ? <SheetImage sheet={sillSheet(hob.w)} y={h} /> : null}
      <Flames x={pan.x} y={pan.y} r={pan.size / 2} gas={gas} lit={lit} />
      {show.kind === 'trying' ? <Sparks key={show.at} x={pan.x} y={pan.y} size={pan.size} at={show.at} /> : null}
      {item ? (
        <OnTheRing key={item.id} x={pan.x} y={pan.y} size={pan.size}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[item.title, minutes && timeAloud(minutes), item.group, lit && show.kind === 'dish' && show.how === 'next' && words.tonight, hasRecipe(item) && 'has a recipe'].filter(Boolean).join(', ')}
            onPress={() => onOpen(item)}>
            <Pan item={item} size={pan.size} open first />
          </Pressable>
        </OnTheRing>
      ) : null}
      {item && lit ? <Steam x={pan.x} y={pan.y} size={pan.size} /> : null}

      <View pointerEvents="box-none" style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, opacity: serving ? 0.35 : 1 }}>
        {caption ? (
          <View style={big.tall ? { alignSelf: 'center' } : { marginLeft: -5 }}>
            <Tape w={captionW} h={Math.round(25 * grow)} tone={C.tape} tilt={-2.2}>
              <Letter as="pen" size={17 * grow} colour={C.tapeInk} align="center" numberOfLines={1}>{caption}</Letter>
            </Tape>
          </View>
        ) : null}
        <Animated.View key={show.kind === 'trying' ? show.at : titleText} entering={FadeIn.duration(show.kind === 'trying' ? 60 : 220)} style={{ marginTop: 6 }}>
          <Letter
            as="name"
            accessibilityRole="header"
            size={lettered}
            leading={1.1}
            colour={C.ironInk}
            align={big.tall ? 'center' : undefined}
            numberOfLines={big.tall ? (answers.length > 0 ? 1 : 2) : 3}>
            {titleText}
          </Letter>
        </Animated.View>
        {(facts && !(big.tall && answers.length > 0)) || show.kind === 'note' ? (
          <Letter as="small" size={15 * grow} colour={C.ironSoft} leading={1.25} track={1} align={big.tall ? 'center' : undefined} numberOfLines={show.kind === 'note' ? (grow > 1 ? 6 : 4) : 1} style={{ marginTop: 4 }}>
            {show.kind === 'note' ? show.text : facts}
          </Letter>
        ) : null}
      </View>

      {knob ? (
        <View pointerEvents="box-none" style={[styles.controls, { right: 13, top: hob.h - big.knob - 24 }]}>
          <View pointerEvents="none" style={{ alignItems: 'flex-end', marginRight: 9, marginBottom: 3, opacity: serving ? 0.3 : 1 }}>
            <Letter as="sign" size={14 * grow} caps track={7} colour={C.hot}>{words.asked}</Letter>
            <Letter as="small" size={14 * grow} colour={C.ironInk}>{words.turnOff}</Letter>
          </View>
          <Knob size={big.knob} gas={gas} on={lit && !serving} label={`${markAs(item.title, words.done)}. Turn it off`} onOff={() => onServe(item)} />
        </View>
      ) : null}
      {item && show.kind === 'dish' && show.how === 'first' && !serving ? (
        <View pointerEvents="box-none" style={[styles.controls, { right: 14, left: big.tall ? 18 : box.x - 5, top: hob.h - 14 - 44 * grow, justifyContent: 'space-between' }]}>
          <TapeButton w={Math.min(168, box.w - 48)} words={words.light} size={16} strong tilt={-1} onPress={() => onLight(item)} />
          <PlateButton size={34} label={markAs(item.title, words.done)} onPress={() => onServe(item)} />
        </View>
      ) : null}
      {recipe && show.kind === 'dish' && show.how !== 'first' ? (
        <TapeButton
          w={(hob.w < 330 ? 62 : 76) * grow} h={32} words={words.recipe} size={16} tilt={3} label={`Recipe for ${item!.title}`} onPress={recipe}
          // Clear of the flames: beside the caption, or where the knob would be. Large, there is no room beside the caption, but some under the pan.
          style={[{ position: 'absolute' }, big.tall || (show.how === 'next' && grow === 1) ? { right: 10, top: 5 } : show.how === 'next' ? { left: 14, top: hob.h - 48 } : { right: 10, top: hob.h - 56 }]}
        />
      ) : null}

      {answers.length > 0 ? (
        <Animated.View
          entering={FadeIn.delay(160).duration(220)}
          style={[styles.answers, big.tall ? { left: 14, right: 14, bottom: 12 } : { left: 14, right: 14, top: hob.h + 3, height: extra - 6 }]}>
          {answers.map((one, at) => (
            <TapeButton
              key={one.words}
              w={answers.length === 1 ? Math.min(220 * grow, hob.w - 28) : Math.floor((hob.w - 28 - 10) / 2)}
              h={46}
              words={one.words}
              label={one.label}
              strong={one.strong}
              tilt={[-0.9, 0.7, 0.6, -0.6][at % 4]}
              which={at}
              onPress={() => onAnswer(one)}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
});

/** Set down on the ring from the side, with the weight of it. */
function OnTheRing({ x, y, size, children }: { x: number; y: number; size: number; children: React.ReactNode }) {
  const still = useReducedMotion();
  const down = useSharedValue(still ? 1 : 0);
  useEffect(() => down.set(withSpring(1, { damping: 15, stiffness: 170 })), [down]);
  const style = useAnimatedStyle(() => {
    const t = down.value;
    return { opacity: Math.min(1, t * 2), transform: [{ translateX: (1 - t) * size * 0.7 }, { translateY: (1 - t) * -size * 0.12 }, { rotate: `${(1 - t) * 14}deg` }, { scale: 1 + (1 - t) * 0.1 }] };
  });
  return <Animated.View style={[centred(x, y, size), style]}>{children}</Animated.View>;
}

/** The igniter: a crack of blue-white at one port, then the next. */
function Sparks({ x, y, size, at }: { x: number; y: number; size: number; at: number }) {
  const on = useSharedValue(0);
  useEffect(() => on.set(withSequence(withTiming(1, { duration: 30 }), withTiming(0, { duration: 130 }))), [on]);
  const style = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.6 + on.value * 0.6 }] }));
  const turn = ((at * 100 + 40) * Math.PI) / 180;
  const [sx, sy] = [x + Math.cos(turn) * size * 0.27, y + Math.sin(turn) * size * 0.27];
  return (
    <Animated.View pointerEvents="none" style={[centred(sx, sy, 46), style]}>
      {[12, 58, 103, 151].map((angle, i) => (
        <View key={angle} style={{ position: 'absolute', left: 22, top: 3 + i * 3, width: 2, height: 40 - i * 6, borderRadius: 1, backgroundColor: i % 2 ? '#9FD4FF' : '#FFFFFF', transform: [{ rotate: `${angle}deg` }] }} />
      ))}
    </Animated.View>
  );
}

/** A clean plate at the end of the line. Pressing it is how anything in the list is ticked. */
export function PlateButton({ size, label, onPress, hidden }: { size: number; label: string; onPress(): void; hidden?: boolean }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={false}
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: 50, height: 50, alignItems: 'center', justifyContent: 'center', opacity: hidden ? 0 : 1, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
      <View pointerEvents="none" style={{ width: size, height: size }}><SheetImage sheet={emptyPlate(size)} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  answers: { position: 'absolute', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'center', rowGap: 5 },
});
