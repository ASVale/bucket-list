import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { stamp } from '../shared/dates';
import { RealArt } from '../shared/RealArt';
import { SheetImage } from '../shared/SheetImage';
import { paintFirst } from '../shared/sheets';
import { tapeOf, useCabinet, useTape, type Cabinet } from './cabinet';
import {
  FACE_LABEL, FACE_TAB, PEEK, REEL, WINDOW, faceLabelSheet, faceTabSheet, glassSheet, hubSheet, packsSheet, shellSheet, sleeveFrontSheet,
} from './draw/cassette';
import { FACE, faceHeight } from './draw/size';
import { cardVeil, paperVeil, plasticVeil } from './draw/veil';
import { minutesOf, woundOf } from './look';
import { C } from './palette';
import { underOf } from './wording';

/**
 * A finger is on its spine: have its face done by the time it has come round.
 * Not before, as most tapes are never pulled out. The plastic goes first, being
 * the most of it, and the writing next.
 */
export function readyFace(item: ItemView, width: number, cabinet: Cabinet, quiet: boolean) {
  const { faces, words } = cabinet;
  if (!faces) return;
  const { look, written, writes } = tapeOf(item, cabinet);
  const stop = paintFirst([
    shellSheet(width, look.shell, faces),
    ...(item.status === 'done' ? [] : [faceLabelSheet(width, { ...written, quiet, under: underOf(item, words) }, faces, writes)]),
    packsSheet(width, woundOf(item)),
    hubSheet(width),
    glassSheet(width, minutesOf(look), faces),
    plasticVeil(width, faceHeight(width)),
  ]);
  // By then the front itself is holding them, or it was only a scroll.
  setTimeout(stop, 2500);
}

/** The face of a cassette: what you see when it is pulled out and turned over in the hand. */
export function CassetteFace({ item, width, quiet = false, tab }: { item: ItemView; width: number; quiet?: boolean; tab: boolean }) {
  const { faces, words, reduced } = useCabinet();
  const { look, written, writes } = useTape(item);
  const s = width / FACE.w;
  const label = { ...written, quiet, under: underOf(item, words) };
  // The reels are loose until a machine has hold of them, so they roll a little as it is turned.
  const roll = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) roll.set(withTiming(1, { duration: 1700, easing: Easing.out(Easing.cubic) }));
  }, [reduced, roll]);
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${-96 + roll.value * 110}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${-60 + roll.value * 91}deg` }] }));
  const hub = { position: 'absolute' as const, width: REEL.hub * 2 * s, height: REEL.hub * 2 * s, top: (REEL.y - REEL.hub) * s };
  return (
    <View style={{ width, height: faceHeight(width) }}>
      <SheetImage sheet={shellSheet(width, look.shell, faces)} first />
      <SheetImage sheet={plasticVeil(width, faceHeight(width))} first />
      <SheetImage sheet={packsSheet(width, woundOf(item))} x={WINDOW.x * s} y={WINDOW.y * s} first />
      <Animated.View style={[hub, { left: (REEL.left - REEL.hub) * s }, left]}><SheetImage sheet={hubSheet(width)} first /></Animated.View>
      <Animated.View style={[hub, { left: (REEL.right - REEL.hub) * s }, right]}><SheetImage sheet={hubSheet(width)} first /></Animated.View>
      <SheetImage sheet={glassSheet(width, minutesOf(look), faces)} x={WINDOW.x * s} y={WINDOW.y * s} first />
      <SheetImage sheet={faceLabelSheet(width, label, faces, writes)} x={FACE_LABEL.x * s} y={FACE_LABEL.y * s} first />
      <SheetImage sheet={paperVeil(Math.round(FACE_LABEL.w * s) - 4, Math.round(FACE_LABEL.h * s) - 4, look.veil)} x={FACE_LABEL.x * s + 2} y={FACE_LABEL.y * s + 2} first />
      {writes ? null : (
        <Typed item={item} box={{ left: (FACE_LABEL.x + 30) * s, top: (FACE_LABEL.y + 10) * s, width: (FACE_LABEL.w - 56) * s, height: (FACE_LABEL.h - 26) * s }} size={27 * s} />
      )}
      {tab ? <SheetImage sheet={faceTabSheet(width)} x={FACE_TAB.x * s} y={FACE_TAB.y * s} first /> : null}
    </View>
  );
}

function Typed({ item, box, size }: { item: ItemView; box: { left: number; top: number; width: number; height: number }; size: number }) {
  const { look } = useTape(item);
  return (
    <View style={[styles.typed, box]}>
      <Text allowFontScaling={false} numberOfLines={2} style={{ fontFamily: font.caveat.bold, fontSize: size, lineHeight: size, paddingHorizontal: 5, color: look.hand === 'biro' ? C.biro : C.marker }}>
        {item.title}
      </Text>
    </View>
  );
}

/** The front of the sleeve, with the finished tape sticking out of the end. The person's own picture is printed on the card. */
export function SleeveFace({ item, width, poster }: { item: ItemView; width: number; /** The list, where there is a real poster to print on the sleeve. */ poster?: Collection }) {
  const { faces, words } = useCabinet();
  const { look, written, writes } = useTape(item);
  const art = useArtwork(item);
  const s = width / FACE.w;
  const height = faceHeight(width);
  const label = { ...written, under: underOf(item, words), pictured: art !== null || Boolean(poster) };
  const print = { left: (PEEK + 24) * s, top: 14 * s, width: 172 * s, height: 98 * s };
  // A poster is taller than it is wide: its own shape, in the middle of the sleeve.
  const sheet = { left: (PEEK + (FACE.w - PEEK - 70) / 2) * s, top: 9 * s, width: 70 * s, height: 105 * s };
  return (
    <View style={{ width, height }}>
      <CassetteFace item={item} width={width} tab={false} />
      <SheetImage sheet={sleeveFrontSheet(width, label, faces, writes)} x={PEEK * s} first />
      <SheetImage sheet={cardVeil(Math.round((FACE.w - PEEK) * s), height, look.veil)} x={PEEK * s} first />
      {writes ? null : (
        <Typed item={item} box={{ left: (PEEK + 50) * s, top: 126 * s, width: 230 * s, height: 50 * s }} size={25 * s} />
      )}
      {poster ? (
        <View style={[styles.print, sheet]}>
          <RealArt collection={poster} item={item} width={sheet.width} height={sheet.height} fit="contain" fallback={<Text allowFontScaling={false} numberOfLines={2} style={[styles.billing, { fontSize: 15 * s }]}>{item.title}</Text>} />
          <View style={[StyleSheet.absoluteFill, styles.printed]} />
        </View>
      ) : art !== null ? (
        <View style={[styles.print, print]}>
          {art === 'waiting' ? null : <Art art={art} width={print.width} height={print.height} contain={art.bundled} />}
          {/* Printed on card, so it takes the card's warmth and never quite goes black. */}
          <View style={[StyleSheet.absoluteFill, styles.printed]} />
        </View>
      ) : null}
      {item.doneAt ? (
        <View style={[styles.stamp, { right: 14 * s, top: (item.score === undefined ? 34 : 84) * s, paddingHorizontal: 6 * s, paddingVertical: 2 * s }]}>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.stamped, { fontSize: 11.5 * s, lineHeight: 14 * s }]}>{stamp(item.doneAt)}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  typed: { position: 'absolute', justifyContent: 'center' },
  print: { position: 'absolute', overflow: 'hidden', backgroundColor: '#2B251C' },
  billing: { fontFamily: font.archivo.bold, color: '#F4E7C9', textAlign: 'center', paddingHorizontal: 8 },
  printed: { backgroundColor: 'rgba(236,196,130,0.14)', borderWidth: 1, borderColor: 'rgba(255,246,224,0.7)' },
  stamp: { position: 'absolute', backgroundColor: 'rgba(250,242,222,0.9)', borderWidth: 1.4, borderColor: '#A3262A', transform: [{ rotate: '-4deg' }] },
  stamped: { fontFamily: font.archivo.bold, color: '#A3262A', letterSpacing: 1.1, fontVariant: ['tabular-nums'] },
});
