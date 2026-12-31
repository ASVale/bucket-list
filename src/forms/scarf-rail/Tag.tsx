import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { SheetImage } from '../shared/SheetImage';
import { haptic } from '../shared/haptics';
import { swing, useClubhouse } from './clubhouse';
import { AGES, eyelet, stringSheet, tagSheet } from './draw/paper';
import { RAIL, STRING, type TagSize } from './metrics';
import { C } from './palette';
import { Pin } from './Pin';
import { shortDay } from './wording';

/** Holding a tag this long is as good as saying you have been. */
export const HOLD_MS = 520;

/** The tag itself: what it is printed with, and what somebody has written on it. */
export const Tag = memo(function Tag({ item, size, big }: { item: ItemView; size: TagSize; big: boolean }) {
  const { m, hookOf, badgeOf } = useClubhouse();
  const badge = badgeOf(item);
  const { w, h, name, hand } = size;
  const by = m.grown;
  const hook = hookOf(item);
  const ink = big ? C.shortlistInk : C.manilaInk;
  const day = shortDay(item.dueOn);
  const type = fitted(item.title, (w - 10) / by, name, big ? 3 : 2, 0.5, 10);
  // What is left for the writing, once the name has gone on one line or two.
  const over = item.title.length * type * by * 0.47 > w - 12;
  const writes = over ? 2 : 3;
  const pen = fitted(item.subtitle ?? '', (w - 16) / by, hand, writes, 0.43, 11.5);
  // Written by hand, so never quite level.
  const slope = ((hook * 37) % 7) / 3 - 1;
  return (
    <View style={{ width: w, height: h }}>
      <SheetImage sheet={tagSheet(big ? 'yellow' : 'manila', w, h, hook % AGES)} />
      <View style={[styles.words, { paddingTop: eyelet(w) * 2 + 4 }]}>
        <Text
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={big ? 3 : 2}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.name, { fontSize: type, lineHeight: type, color: ink }, type < 13 && { letterSpacing: -0.15 }]}>
          {item.title}
        </Text>
        {item.subtitle ? (
          <Text
            maxFontSizeMultiplier={PAINTED}
            numberOfLines={writes}
            style={[styles.hand, { fontSize: pen, lineHeight: pen * 0.95, transform: [{ rotate: `${slope}deg` }] }]}>
            {item.subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.foot, { height: 14 * by, borderTopColor: big ? 'rgba(58,43,6,0.45)' : 'rgba(63,48,24,0.4)' }]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.number, { color: ink }]}>{`No. ${hook}`}</Text>
        {day ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.day}>{day}</Text> : null}
      </View>
      {badge ? (
        <View pointerEvents="none" style={styles.badge}>
          <Pin item={item} url={badge.url} size={Math.round(w * 0.3)} />
        </View>
      ) : null}
    </View>
  );
});

/** Small enough that the longest word goes on one line: Barlow Condensed's capitals are a little under half as wide as tall. */
export function nameSize(title: string, room: number, most: number): number {
  const longest = Math.max(...title.split(/[\s-]+/).map((word) => word.length), 1);
  return Math.max(10, Math.min(most, Math.floor((room / (longest * (longest > 11 ? 0.55 : 0.5))) * 2) / 2));
}

/** The largest size that gets it onto so many lines without cutting it short. `per` is the width of a letter, in ems. */
export function fitted(text: string, room: number, most: number, lines: number, per: number, least: number): number {
  const words = text.split(/\s+/);
  for (let size = most; size > least; size -= 0.5) {
    const fits = room / (size * per);
    let [line, used] = [1, 0];
    for (const { length } of words) {
      if (used && used + 1 + length > fits) [line, used] = [line + 1, length];
      else used += (used ? 1 : 0) + length;
      if (length > fits) line = Infinity;
    }
    if (line <= lines) return size;
  }
  return least;
}

export const TagCell = memo(function TagCell({ item, along, big, out }: { item: ItemView; along: number; big: boolean; out: boolean }) {
  const { m, words, ready, take, hang, gust, lookOf, hookOf } = useClubhouse();
  const size = big ? m.big : m.small;
  const look = lookOf(item);
  const lean = ((hookOf(item) * 53) % 9) / 2 - 2;
  const held = useSharedValue(0);
  const sway = useAnimatedStyle(() => {
    const now = gust.value;
    const tug = held.value;
    return {
      transform: [
        { rotate: `${lean * (1 - tug) + swing(now, along, 5) + Math.sin(tug * 26) * tug * 2.4}deg` },
        { translateY: tug * 5 },
        { scale: 1 + tug * 0.05 },
      ],
    };
  });
  const label = [
    item.title, item.subtitle, item.dueOn ? shortDay(item.dueOn) : null, words.notBeen, big ? words.shortlist : null, 'Take the tag down',
  ].filter(Boolean).join('. ');
  return (
    <View style={{ width: size.cell, alignItems: 'center' }}>
      <Animated.View style={[{ marginTop: RAIL.hook + 1, width: size.w, transformOrigin: 'top center' }, sway]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={`Hold for: ${words.went}`}
          delayLongPress={HOLD_MS}
          onPressIn={() => {
            ready(item);
            held.set(withTiming(1, { duration: HOLD_MS, easing: Easing.in(Easing.quad) }));
          }}
          onPressOut={() => held.set(withTiming(0, { duration: 160 }))}
          onLongPress={() => {
            haptic.thud();
            hang(item);
          }}
          onPress={(event) => take(item, event, 'tag')}
          style={{ marginTop: STRING, opacity: out ? 0 : 1 }}>
          <Tag item={item} size={size} big={big} />
        </Pressable>
        <View pointerEvents="none" style={[styles.string, { left: size.w / 2 - 11, opacity: out ? 0 : 1 }]}>
          <SheetImage sheet={stringSheet(look, STRING + Math.round(eyelet(size.w)))} />
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  words: { flex: 1, paddingHorizontal: 5, alignItems: 'center' },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.3, textAlign: 'center', alignSelf: 'stretch' },
  hand: { fontFamily: font.caveat.bold, color: C.biro, textAlign: 'center', paddingHorizontal: 3, marginTop: 3, alignSelf: 'stretch' },
  foot: {
    position: 'absolute', left: 6, right: 6, bottom: 4, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  number: { fontFamily: font.mono.medium, fontSize: 9, letterSpacing: 0.2, opacity: 0.8 },
  day: { fontFamily: font.barlow.bold, fontSize: 11, color: '#A01F2E' },
  // Pinned to the shoulder, clear of the name and of the writing.
  badge: { position: 'absolute', right: -3, top: -5 },
  string: { position: 'absolute', top: 0 },
});
