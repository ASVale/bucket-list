import { memo, useEffect, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { pluralOf, type Wording } from '@/core';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';

import { oneOf } from '../words';
import { strikePath, tickPath } from './biro';
import { fitted, hash } from './hand';
import { Hand, Strike } from './Ink';
import type { PadLayout } from './layout';
import type { PageInput, PageLine } from './page';
import { colour } from './palette';

type Heading = Extract<PageLine, { kind: 'heading' }>;

/** An aisle: underlined, and struck out once there is nothing left in it. */
export const HeadingRow = memo(function HeadingRow({ line, tab, layout, wording }: {
  line: Heading;
  tab: PageInput['tab'];
  layout: PadLayout;
  wording: Wording;
}) {
  const { pen, text, pad } = layout;
  const { title, width, total, aisle } = line;
  const still = useReducedMotion();
  const all = tab === 'done' ? line.count === total : line.count === 0;
  const finished = tab === 'todo' && all;
  const shown = useSharedValue(finished ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(finished ? 1 : 0, { duration: still ? 0 : finished ? 340 : 140 }));
  }, [finished, shown, still]);
  const count = all
    ? total === 1 ? wording.done : `all ${total} ${wording.done}`
    : tab === 'todo' ? `${line.count} ${wording.todo}` : `${line.count} of ${total}`;
  const fade = useAnimatedStyle(() => ({ opacity: 1 - shown.value * 0.36 }));
  const seed = hash(aisle);

  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${aisle}, ${count}`} style={{ width: pad.w, height: line.h }}>
      <Animated.View style={fade}>
        <Hand
          size={pen.heading}
          numberOfLines={1}
          style={{ marginLeft: text, lineHeight: pen.line, letterSpacing: pen.heading * 0.08, top: 5 }}>
          {title}
        </Hand>
        {finished ? null : (
          <Svg width={width + 6} height={7} style={{ position: 'absolute', left: text - 2, top: pen.line * 0.82 }}>
            <Path d={underline(width + 4, seed)} fill="none" stroke={colour.ink} strokeWidth={1.9} strokeLinecap="round" />
          </Svg>
        )}
      </Animated.View>
      <Strike width={width} look={{ seed, way: 1, lean: 0 }} twice={false} x={text} y={pen.line * 0.62} shown={shown} />
      <View style={[styles.count, { height: pen.line, top: line.under ? pen.line : 0 }]}>
        <Hand size={pen.small} weight="semibold" tone={all ? colour.blue : colour.note} style={{ lineHeight: pen.line, top: 5 }}>
          {count}
        </Hand>
        {all ? (
          <Svg width={23} height={18} style={{ marginTop: 3 }}>
            <Path d={tickPath(seed)} fill="none" stroke={colour.blue} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : null}
      </View>
    </View>
  );
});

function underline(width: number, seed: number): string {
  const bow = ((seed % 7) - 3) * 0.5;
  return `M2 ${(3 + bow * 0.4).toFixed(1)}Q${(width * 0.45).toFixed(1)} ${(3.4 - bow).toFixed(1)} ${width.toFixed(1)} ${(2.6 + (seed % 3) * 0.6).toFixed(1)}`;
}

/** Everything is got. Written large, because it is the best line on the sheet. */
export function LotRow({ total, layout, wording }: { total: number; layout: PadLayout; wording: Wording }) {
  const { pen, text, pad } = layout;
  const still = useReducedMotion();
  const shown = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    shown.set(withDelay(420, withTiming(1, { duration: 380 })));
  }, [shown]);
  const size = Math.min(pen.title * 1.55, pen.width / 5.4);
  const wide = size * 4.9;
  const window = useAnimatedStyle(() => ({ width: wide * shown.value }));
  const says = `That’s the lot. ${total} ${total === 1 ? wording.noun : pluralOf(wording.noun)} ${wording.done}`;
  const live = useLive(says);
  return (
    <Animated.View
      entering={still ? undefined : FadeIn.delay(140).duration(260)}
      accessible
      {...live}
      accessibilityLabel={says}
      style={{ width: pad.w, height: pen.line * 3 }}>
      <View style={{ position: 'absolute', left: text, top: pen.line * 0.42, transform: [{ rotate: '-3deg' }], transformOrigin: 'left' }}>
        <Hand size={size} tone={colour.blue} numberOfLines={1} style={{ lineHeight: pen.line * 1.4 }}>
          That’s the lot
        </Hand>
        <Animated.View style={[{ height: 26, overflow: 'hidden', marginTop: -12 }, window]}>
          <Svg width={wide} height={26}>
            <Path d={strikePath(wide - 16, 41)} fill={colour.blue} />
          </Svg>
        </Animated.View>
        <Hand size={pen.small} weight="semibold" tone={colour.note} style={{ marginTop: -4 }}>
          {`${total === 1 ? 'one thing' : `${total} things`}, all ${wording.done}`}
        </Hand>
      </View>
    </Animated.View>
  );
}

export type Field = ComponentRef<typeof TextInput>;

/** The next empty line, in pencil. Return puts it on the list and starts another. */
export function WriteRow({ field, value, empty, layout, noun, onChange, onAdd, onFocus, onBlur, onTurnOver }: {
  field: Ref<Field>;
  value: string;
  empty: boolean;
  layout: PadLayout;
  noun: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  onFocus: () => void;
  onBlur: () => void;
  /** Given when nothing can be written here: the plain side takes it instead. */
  onTurnOver?: () => void;
}) {
  const { pen, text, pad } = layout;
  const prompt = empty ? `write the first ${noun}` : 'add something';
  // Large, what is printed here is written to fit its line.
  const sized = (words: string, size: number) => (pen.large ? fitted(words, size, pen.width) : size);
  const box = { marginLeft: text, width: pen.width + 8, height: pen.line };
  if (onTurnOver) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Turn over to add ${oneOf(noun)}`}
        onPress={onTurnOver}
        style={{ width: pad.w, height: pen.line, paddingLeft: text }}>
        <Hand size={sized('turn over to add things', pen.struck)} weight="medium" tone={colour.pencil} style={{ lineHeight: pen.line, top: 4 }}>
          turn over to add things
        </Hand>
      </Pressable>
    );
  }
  return (
    <View style={{ width: pad.w }}>
      <TextInput
        ref={field}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onAdd}
        onFocus={onFocus}
        onBlur={onBlur}
        submitBehavior="submit"
        // What the web build goes by.
        blurOnSubmit={false}
        returnKeyType="done"
        autoCapitalize="sentences"
        maxLength={120}
        allowFontScaling={false}
        accessibilityLabel="Add something to the list"
        placeholder={`${prompt}…`}
        placeholderTextColor={colour.pencil}
        selectionColor={colour.blue}
        style={[styles.field, box, { fontSize: value ? pen.title * 0.93 : sized(`${prompt}…`, pen.title * 0.93) }]}
      />
      {empty ? (
        <Hand size={sized('press Return after each one', pen.small)} weight="semibold" tone={colour.note} style={{ marginLeft: text, lineHeight: pen.line }}>
          press Return after each one
        </Hand>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  count: { position: 'absolute', right: 13, flexDirection: 'row', alignItems: 'center', gap: 3 },
  field: {
    fontFamily: font.caveat.bold,
    color: colour.ink,
    padding: 0,
    paddingTop: 6,
    // Chrome ignores the width while the style is its own.
    outlineStyle: 'solid',
    outlineWidth: 0,
    includeFontPadding: false,
  },
});
