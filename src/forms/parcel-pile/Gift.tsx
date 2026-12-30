import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { ItemId } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, dayMonthYear, score } from '../shared/dates';
import { SheetImage } from '../shared/SheetImage';
import { tagSheet } from './draw/cupboard';
import { gumSheet } from './draw/parcel';
import { giftSheet } from './draw/present';
import { fitHand } from './hand';
import { noAt, usePileMotion } from './motion';
import { C } from './palette';
import { decoyFor } from './Parcel';
import { NOBODY, TAG_H, groupOf, type GiftSpec } from './rows';
import { leanOf } from './seed';
import { Written } from './Written';
import type { PileWords } from './wording';

const YEAR = { w: 48, h: 22 };

export interface GiftLook {
  gift: GiftSpec;
  /** Its share of the shelf, and how far down the shelf is. */
  place: number;
  shelf: number;
  words: PileWords;
  hidden: boolean;
}

/** A wrapped one on its shelf, with its tag hanging in front saying what it was. */
export const GiftFace = memo(function GiftFace({ gift, place, shelf, words, hidden }: GiftLook) {
  const { item, w, h, shape, paper } = gift;
  const [tagW, whom] = [place - 6, groupOf(item)];
  const name = fitHand(hidden ? decoyFor(item.id, words) : item.title, { width: tagW - 42, lines: 2, max: 20, min: 15 });
  const over = Math.round(place / 2 - 24);
  return (
    <>
      <SheetImage sheet={giftSheet(shape, paper, w, h)} x={(place - w) / 2} y={shelf - h} />
      {gift.year ? (
        <View style={[styles.year, { top: shelf - h - 15 }]}>
          <SheetImage sheet={gumSheet(YEAR.w, YEAR.h, 4)} />
          <Text allowFontScaling={false} style={styles.yearWords}>{gift.year}</Text>
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: 3, top: shelf - 32, width: tagW, height: TAG_H, transformOrigin: '17px center', transform: [{ rotate: `${leanOf(item.id, 2.4)}deg` }] }}>
        <SheetImage sheet={tagSheet(tagW, TAG_H, { rise: 62, over })} />
        <View style={styles.words}>
          <Written text={name} colour={C.marker} seed={item.id} />
          <Text numberOfLines={1} allowFontScaling={false} style={styles.small}>
            {[whom, dayMonth(item.doneAt), item.score !== undefined && !hidden ? score(item.score) : ''].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
    </>
  );
});

export const Gift = memo(function Gift({ out, onTake, height, ...look }: GiftLook & {
  out: boolean;
  height: number;
  onTake(id: ItemId, event: GestureResponderEvent, tilt: number): void;
}) {
  const { gift: { item, x }, words, hidden, place } = look;
  const whom = groupOf(item);
  const label = hidden
    ? `${decoyFor(item.id, words)}, ${words.hidden}`
    : [item.title, whom === NOBODY ? '' : words.forWhom(whom), `${words.done} ${dayMonthYear(item.doneAt)}`.trim(), item.score !== undefined && `scored ${score(item.score)}`, item.picture && 'has a picture']
        .filter(Boolean).join(', ');
  const { no, refused, lift, coming } = usePileMotion();
  const moved = useAnimatedStyle(() => {
    const turned = no.value;
    const risen = lift.value;
    return { transform: [{ translateX: refused.value === item.id ? noAt(turned) : 0 }, { translateY: coming.value === item.id ? risen * -4 : 0 }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: 0, width: place, height, opacity: out ? 0 : 1 }, moved]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={(event) => onTake(item.id, event, 0)}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && { transform: [{ translateY: 1.5 }] }]}>
        <GiftFace {...look} />
      </Pressable>
    </Animated.View>
  );
});

export const shelfOf = (rowHeight: number, plank: number) => rowHeight - plank - 34;

const styles = StyleSheet.create({
  words: { position: 'absolute', left: 32, right: 4, top: 0, bottom: 0, justifyContent: 'center' },
  year: { position: 'absolute', left: 4, width: YEAR.w, height: YEAR.h, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-3deg' }] },
  yearWords: { fontFamily: font.barlow.bold, fontSize: 14, lineHeight: 17, letterSpacing: 0.8, color: C.red, fontVariant: ['tabular-nums'] },
  small: { fontFamily: font.patrick.regular, fontSize: 13.5, lineHeight: 17, color: C.pencil },
});
