import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { useLive } from '@/ui/a11y/Live';

import { catalogue } from '../catalogue';
import { haptic } from '../shared/haptics';
import { Chalk, Mark } from './Drawn';
import { ems, squeezed } from './hand';
import type { BoardLayout } from './layout';
import { doodleFor, doodleSheet, dotSheet, outlineSheet, patchSheet, ringSheet } from './marks';
import { colour } from './palette';

const HOLD_MS = 430;
const RING = 32;

/** The foot of the special box when there is a dish to be cooked. */
export function ChalkOff({ item, verb, dish, struck, layout, onStrike }: {
  item: ItemView; verb: string;
  /** The board is a menu, so there is a dish to draw. */
  dish: boolean; struck: boolean; layout: BoardLayout; onStrike: () => void;
}) {
  const { scale, grown } = layout;
  const held = useSharedValue(0);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  useEffect(() => {
    held.set(withTiming(struck ? 1 : 0, { duration: struck ? 120 : 240 }));
  }, [struck, held]);

  const dot = useAnimatedStyle(() => ({ opacity: Math.min(1, held.value * 3), transform: [{ scale: 0.25 + held.value * 0.75 }] }));
  // How to tick is what is written here; a press that was too short points at it.
  const words = struck ? `${verb[0].toUpperCase()}${verb.slice(1)}!` : catalogue['chalkboard-menu'].howToTick;
  const live = useLive(words, { arrives: false });
  const letGo = () => {
    if (!struck) held.set(withTiming(0, { duration: 160 }));
  };
  return (
    <Animated.View entering={FadeIn.duration(260)} style={{ flexDirection: 'row', alignItems: 'center', height: Math.round(62 * grown) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Chalk off: ${item.title}`}
        accessibilityHint={`Press and hold to mark it as ${verb}`}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={onStrike}
        disabled={struck}
        delayLongPress={HOLD_MS}
        onPressIn={() => {
          haptic.tap();
          held.set(withTiming(0.86, { duration: HOLD_MS }));
        }}
        onPressOut={letGo}
        onPress={() => {
          setHint(true);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setHint(false), 2600);
        }}
        onLongPress={() => {
          held.set(withTiming(1, { duration: 80 }));
          onStrike();
        }}
        style={{ width: 46, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Mark sheet={ringSheet(RING, colour.white, 2.6)} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, dot]}>
          <Mark sheet={dotSheet(RING - 14)} />
        </Animated.View>
      </Pressable>
      <Chalk
        size={15 * scale}
        weight="semibold"
        tone={hint ? colour.yellow : colour.dusty}
        {...live}
        numberOfLines={4}
        style={{ flex: 1, lineHeight: Math.round(15 * scale) }}>
        {words}
      </Chalk>
      <Animated.View key={item.id} entering={FadeIn.delay(300).duration(300)} exiting={FadeOut.duration(1)} style={{ transform: [{ rotate: '4deg' }, { scale: 0.88 }], marginRight: -4, marginTop: -10 }}>
        <Mark sheet={doodleSheet(dish ? doodleFor(item) : 'star')} />
      </Animated.View>
    </Animated.View>
  );
}

function Choice({ label, kind, w, layout, onPress }: {
  label: string; kind: 'solid' | 'outline' | 'words'; w: number; layout: BoardLayout; onPress: () => void;
}) {
  const { scale, grown } = layout;
  const h = Math.round(44 * grown);
  const sheet = kind === 'solid' ? patchSheet(w, Math.round(38 * grown)) : kind === 'outline' ? outlineSheet(w, Math.round(36 * grown)) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: w, height: h, alignItems: 'center', justifyContent: 'center',
        opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      {sheet ? <Mark sheet={sheet} x={0} y={(h - sheet.h) / 2} /> : null}
      <Chalk
        size={squeezed(label, (kind === 'solid' ? 23 : 20) * scale, w - 12, grown)}
        tone={kind === 'solid' ? colour.slateEdge : kind === 'outline' ? colour.white : colour.dusty}
        style={kind === 'words' ? { textDecorationLine: 'underline' } : kind === 'solid' ? { textShadowRadius: 0 } : undefined}>
        {label}
      </Chalk>
    </Pressable>
  );
}

export interface Answer {
  yes: string;
  onYes: () => void;
  onAgain: () => void;
  onNo: () => void;
  /** Given when the dish has its recipe written down. */
  onRecipe?: () => void;
  /** Put it to a secret ballot instead. */
  onTogether?: () => void;
}

const TOGETHER = 'Choose it together instead';
/** The same with something beside it. */
const TOGETHER_SHORT = 'Choose together';
const RECIPE = 'See the recipe';

/** The foot of the box when a pick is waiting for an answer. */
export function Answers({ answer, layout }: { answer: Answer; layout: BoardLayout }) {
  const { box, scale, grown } = layout;
  const room = box.w - 24;
  /** Two side by side give way to each other when their words are bigger. */
  const pair = (a: number, b: number) => {
    const by = grown > 1 ? Math.min(1, (room - 6) / (a + b)) : 1;
    return [Math.floor(a * by), Math.floor(b * by)];
  };
  const again = pair(Math.round(ems('Wipe and pick again') * 20 * scale + 28), Math.round(98 * scale + 6))[0];
  const [recipeW, togetherW] = pair(Math.round(ems(RECIPE) * 20 * scale + 28), answer.onTogether ? Math.round(ems(TOGETHER_SHORT) * 20 * scale + 16) : 0);
  const widest = Math.round(Math.min(room, ems(answer.yes) * 23 * scale + 48));
  return (
    <Animated.View entering={FadeIn.delay(620).duration(240)} style={{ alignItems: 'center', marginTop: 4 }}>
      <Choice kind="solid" label={answer.yes} w={widest} layout={layout} onPress={answer.onYes} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <Choice kind="outline" label="Wipe and pick again" w={again} layout={layout} onPress={answer.onAgain} />
        <Choice kind="words" label="Never mind" w={Math.min(98 * scale + 6, room - again - 6)} layout={layout} onPress={answer.onNo} />
      </View>
      {answer.onRecipe ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Choice kind="outline" label={RECIPE} w={recipeW} layout={layout} onPress={answer.onRecipe} />
          {answer.onTogether ? (
            <Choice kind="words" label={TOGETHER_SHORT} w={togetherW} layout={layout} onPress={answer.onTogether} />
          ) : null}
        </View>
      ) : answer.onTogether ? (
        <Choice kind="words" label={TOGETHER} w={Math.round(Math.min(room, ems(TOGETHER) * 20 * scale + 24))} layout={layout} onPress={answer.onTogether} />
      ) : null}
    </Animated.View>
  );
}
