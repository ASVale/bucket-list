import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { SheetImage } from '../shared/SheetImage';
import { dueLabel, useCabinet, useTape } from './cabinet';
import { sleeveSheet, spineLabelSheet, spineParts, spineSheet, tabSheet } from './draw/tape';
import { noteSheet } from './draw/furniture';
import { cardVeil, paperVeil } from './draw/veil';
import type { Hand } from './look';
import { C } from './palette';

/** For a title the pens have no letters for. */
function Typed({ title, hand, x, y, w, h, size }: { title: string; hand: Hand; x: number; y: number; w: number; h: number; size: number }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, justifyContent: 'center' }}>
      <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: font.caveat.bold, fontSize: size, lineHeight: size * 1.25, paddingHorizontal: 4, color: hand === 'biro' ? C.biro : C.marker }}>
        {title}
      </Text>
    </View>
  );
}

/** A bare tape on its side: the shell, its label, and the little tab. */
export const TapeSpine = memo(function TapeSpine({ item, width, quiet = false, tab = true, first = false, later = false }: {
  item: ItemView;
  width: number;
  quiet?: boolean;
  tab?: boolean;
  /** Before the rest of the pile: the one in the machine. */
  first?: boolean;
  /** After it: one that has to be scrolled to. */
  later?: boolean;
}) {
  const { faces, row: h } = useCabinet();
  const grown = useGrown();
  const { look, written, writes } = useTape(item);
  const { label, tab: at, s } = spineParts(width, h);
  const due = dueLabel(item);
  const flag = { w: Math.round(50 * grown), h: Math.round(19 * grown) };
  return (
    <View style={{ width, height: h }}>
      <SheetImage sheet={spineSheet(width, h, look.shell)} />
      {faces ? (
        <SheetImage sheet={spineLabelSheet(width, h, { ...written, quiet }, faces, writes, later)} x={label.x} y={label.y} first={first} />
      ) : (
        // Not worth painting until there is a pen to write on it with.
        <View style={{ position: 'absolute', left: label.x, top: label.y, width: label.w, height: label.h, borderRadius: 1.5, backgroundColor: quiet ? C.labelQuiet : C.label }} />
      )}
      <SheetImage sheet={paperVeil(Math.round(label.w - 2), Math.round(label.h - 2), look.veil)} x={label.x + 1} y={label.y + 1} />
      {writes ? null : <Typed title={item.title} hand={look.hand} x={label.x + 14 * s} y={label.y} w={label.w - 50 * s} h={label.h} size={20 * s} />}
      {tab ? <SheetImage sheet={tabSheet(width, h)} x={at.x} y={at.y} /> : null}
      {quiet ? <View style={[StyleSheet.absoluteFill, styles.shade]} /> : null}
      {due ? (
        <View style={[styles.flag, { left: width - 8 - flag.w, top: 4, width: flag.w, height: flag.h }]}>
          <SheetImage sheet={noteSheet(flag.w, flag.h, null)} />
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.due}>{due}</Text>
        </View>
      ) : null}
    </View>
  );
});

/** The card sleeve by itself, laid over the tape it belongs to. */
export const Sleeve = memo(function Sleeve({ item, width, first, later }: { item: ItemView; width: number; first?: boolean; later?: boolean }) {
  const { faces, row: h } = useCabinet();
  const { look, written, writes } = useTape(item);
  const { poke, s } = spineParts(width, h);
  return (
    <>
      {faces ? (
        <SheetImage sheet={sleeveSheet(width, h, written, faces, writes, later)} x={poke} first={first} />
      ) : (
        <View style={{ position: 'absolute', left: poke, top: 0, width: width - poke, height: h, borderRadius: 1.5, backgroundColor: look.card }} />
      )}
      <SheetImage sheet={cardVeil(Math.round(width - poke), h, look.veil)} x={poke} />
      {writes ? null : <Typed title={item.title} hand={look.hand} x={poke + 24 * s} y={7 * s} w={width - 140 * s} h={30 * s} size={18 * s} />}
    </>
  );
});

/** A tape in its sleeve, with its end sticking out. */
export const SleevedSpine = memo(function SleevedSpine({ item, width, later }: { item: ItemView; width: number; later?: boolean }) {
  const { row: h } = useCabinet();
  const { look } = useTape(item);
  return (
    <View style={{ width, height: h }}>
      <SheetImage sheet={spineSheet(width, h, look.shell)} />
      <Sleeve item={item} width={width} later={later} />
    </View>
  );
});

const styles = StyleSheet.create({
  shade: { backgroundColor: 'rgba(24,13,6,0.26)' },
  flag: { position: 'absolute', transform: [{ rotate: '2.5deg' }] },
  due: { fontFamily: font.caveat.bold, fontSize: 14, lineHeight: 18, textAlign: 'center', color: C.noteInk, paddingHorizontal: 3 },
});
