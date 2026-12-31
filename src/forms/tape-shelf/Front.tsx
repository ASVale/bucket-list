import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { useHasArt } from '../shared/RealArt';
import { SheetImage } from '../shared/SheetImage';
import { useCabinet, useTape } from './cabinet';
import { CassetteFace, SleeveFace } from './Cassette';
import { FACE_TAB, faceTabSheet } from './draw/cassette';
import { cardSheet, sellotapeSheet } from './draw/furniture';
import { FACE, faceHeight } from './draw/size';
import { C } from './palette';
import { Sticker, stickerHeight } from './Sticker';
import { factsOf, said } from './wording';

export interface FrontActions {
  onTick(): void;
  onUntick(): void;
  onNext(): void;
  onOpen(): void;
  /** Given when it was the lucky dip that pulled it out. */
  onAgain?(): void;
  onTogether?(): void;
  /** On a ready-made set: put it on the pile, or take it off. */
  onPile?(): void;
}

type StickerProps = Omit<ComponentProps<typeof Sticker>, 'w' | 'accent' | 'tilt'>;

/** The card slips this far under the cassette. */
const TUCK = 14;
const LINE = 26;

/**
 * A tape in the hand. It arrives face on, joined to its spine, and once it has
 * come round the card it belongs with drops out from under it: what is known,
 * what was thought of it, and the keys.
 */
export function Front({ collection, item, width, height, going, inMachine, quiet, dipped, actions }: {
  collection: Collection;
  item: ItemView;
  width: number;
  height: number;
  /** On its way back to its place. */
  going: boolean;
  inMachine: boolean;
  quiet: boolean;
  dipped: boolean;
  actions: FrontActions;
}) {
  const { words, reduced } = useCabinet();
  const grown = useGrown();
  /** From one ruled line of the card to the next, and from one row of stickers. */
  const line = Math.round(LINE * grown);
  const step = stickerHeight(grown) + 8;
  const { look } = useTape(item);
  const done = item.status === 'done';
  // With a real poster to show, the tape comes out in its sleeve, the tab still at the end that sticks out.
  const poster = useHasArt(collection, item) && !item.picture;
  const tall = faceHeight(width);
  const drop = height - tall;
  const s = width / FACE.w;

  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    open.set(going ? withTiming(0, { duration: 170 }) : withDelay(430, withTiming(1, { duration: 330, easing: Easing.out(Easing.cubic) })));
  }, [going, open, reduced]);
  const held = useAnimatedStyle(() => ({ transform: [{ translateY: drop * (1 - open.value) }] }));
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: -(drop + TUCK) * (1 - open.value) }] }));

  // The tab goes, or the hole is covered, before the tape is put back.
  const [struck, setStruck] = useState(false);
  const strike = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const hit = (then: () => void) => {
    if (struck) return;
    setStruck(true);
    strike.set(withTiming(1, { duration: reduced ? 1 : 420, easing: Easing.linear }));
    timer.current = setTimeout(then, reduced ? 60 : 460);
    if (done) haptic.step();
    else haptic.slam();
  };
  const tab = useAnimatedStyle(() => {
    const t = strike.value;
    return {
      opacity: t > 0.8 ? (1 - t) * 5 : 1,
      transform: [{ translateX: -30 * t }, { translateY: -46 * t + 150 * t * t }, { rotate: `${-420 * t}deg` }, { scale: 1 + t }],
    };
  });
  const stuck = useAnimatedStyle(() => {
    const t = Math.min(1, strike.value * 2.4);
    return { opacity: Math.min(1, t * 3), transform: [{ translateY: -16 * (1 - t) }, { rotate: '-7deg' }, { scale: 1.5 - 0.5 * t }] };
  });

  const cardW = width - 18;
  const facts = factsOf(item, words, look.length).slice(0, item.note ? 3 : 4);
  const inset = 16;
  const top = 26;
  const rows = facts.length;
  const noteTop = top + rows * line;
  const keysAt = drop + TUCK - step * 2 - 6;
  const noteLines = Math.max(0, Math.min(4, Math.floor((keysAt - noteTop - 4) / line)));
  const rules = Array.from({ length: rows + noteLines }, (_, at) => top + (at + 1) * line - 3).filter((y) => y < keysAt - 4);
  const pictured = item.picture && !done;
  const ink = look.hand === 'biro' ? C.biro : C.marker;

  const across = cardW - inset * 2 - 8;
  const more = { words: 'More about it', sub: 'date, note, picture', label: `Open ${item.title}`, onPress: actions.onOpen };
  const first: StickerProps[] = done
    ? [
        { words: 'Tape over the hole', sub: `not ${words.done} after all`, label: `Not ${words.done} after all: put ${item.title} back on the pile`, onPress: () => hit(actions.onUntick) },
        more,
      ]
    : [
        { solid: true, words: words.tick, sub: 'snap the tab off', label: `Snap the tab: ${item.title} ${words.done}`, onPress: () => hit(actions.onTick) },
        inMachine ? more : { words: 'Into the machine', sub: 'next up', label: `Put ${item.title} in the machine: next up`, onPress: actions.onNext },
      ];
  const second: StickerProps[] = [
    ...(!done && !inMachine ? [actions.onPile || dipped ? { ...more, sub: undefined } : more] : []),
    ...(actions.onPile ? [{ words: item.shortlisted ? 'Off the pile' : 'On to the pile', label: item.shortlisted ? `Take ${item.title} off the pile` : `Put ${item.title} on the pile`, onPress: actions.onPile }] : []),
    ...(dipped && actions.onAgain ? [{ words: words.again, label: 'Put it back and pick again', onPress: actions.onAgain }] : []),
    ...(dipped && actions.onTogether ? [{ words: 'Ask the room', label: 'Let everyone in the room choose', onPress: actions.onTogether }] : []),
  ];

  return (
    <Animated.View style={[{ width, height }, held]}>
      <View style={[styles.slot, { top: tall - TUCK, left: 9 - 20, width: cardW + 40, height: drop + TUCK + 24 }]}>
        <Animated.View style={[{ marginLeft: 20, width: cardW, height: drop + TUCK }, card]}>
          <SheetImage sheet={cardSheet(cardW, drop + TUCK, rules)} first />
          {facts.map(({ caption, value }, at) => (
            <View key={caption} style={[styles.fact, { top: top + at * line, left: inset, right: inset + (pictured ? 92 : 0), height: line }]}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.caption, { width: 74 * grown }]}>{caption}</Text>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={grown > 1} style={[styles.value, cardW < 290 ? styles.small : null, { color: ink }]}>{value}</Text>
            </View>
          ))}
          {item.note && noteLines > 0 ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={noteLines} style={[styles.note, { top: noteTop, left: inset, right: inset + (pictured && noteTop < 100 ? 92 : 0), color: ink }]}>
              {item.note}
            </Text>
          ) : null}
          {pictured && item.picture ? (
            <View style={styles.print}><Print picture={item.picture} size={74} tilt={3.4} /></View>
          ) : null}
          <Stickers all={first} top={keysAt} width={across + 8} each={across / 2} accent={look.accent} />
          {second.length > 0 ? (
            <Stickers all={second} top={keysAt + step} width={across + 8} each={second.length === 1 ? across / 2 : (across + 8 - 8 * (second.length - 1)) / second.length} accent={look.accent} />
          ) : (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.printed, { top: keysAt + step - 2, width: cardW }]}>BE KIND, REWIND</Text>
          )}
        </Animated.View>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={said(item, words)} style={{ width, height: tall }}>
        {done || poster ? <SleeveFace item={item} width={width} poster={poster ? collection : undefined} /> : <CassetteFace item={item} width={width} quiet={quiet} tab={false} />}
        {done ? null : (
          <Animated.View style={[styles.piece, { left: FACE_TAB.x * s, top: FACE_TAB.y * s, width: FACE_TAB.w * s, height: FACE_TAB.h * s }, tab]}>
            <SheetImage sheet={faceTabSheet(width)} first />
          </Animated.View>
        )}
        {done && struck ? (
          <Animated.View style={[styles.piece, { left: 24 * s, top: 184 * s, width: 46, height: 19 }, stuck]}>
            <SheetImage sheet={sellotapeSheet(46, 19)} first />
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Stickers({ all, top, width, each, accent }: { all: StickerProps[]; top: number; width: number; each: number; accent: string }) {
  return (
    <View style={[styles.keys, { top, width }]}>
      {all.map((one, at) => <Sticker key={one.label} {...one} w={each} accent={accent} tilt={[-0.7, 0.5, -0.3][at % 3]} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', overflow: 'hidden' },
  piece: { position: 'absolute' },
  fact: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-end', gap: 9, paddingBottom: 4 },
  caption: { fontFamily: font.archivo.bold, fontSize: 9.5, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase', color: C.cardFaint },
  value: { flex: 1, fontFamily: font.caveat.bold, fontSize: 20, lineHeight: 21, paddingRight: 5 },
  small: { fontSize: 17 },
  note: { position: 'absolute', fontFamily: font.caveat.semibold, fontSize: 20, lineHeight: LINE, paddingRight: 5, paddingTop: 1 },
  print: { position: 'absolute', right: 14, top: 24 },
  keys: { position: 'absolute', left: 16, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  printed: { position: 'absolute', fontFamily: font.archivo.bold, fontSize: 11, lineHeight: 48, letterSpacing: 5, textAlign: 'center', color: C.cardFaint },
});
