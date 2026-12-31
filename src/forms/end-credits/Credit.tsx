import { createContext, memo, use, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance, type ViewStyle } from 'react-native';

import type { Collection, ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { RealArt, useHasArt } from '../shared/RealArt';
import { asideLeading, BILLED, CUE, GAP, nameRoom, noteRoom, STILL, type RollLine } from './bill';
import { CutCard } from './CutCard';
import { CueMark, SwelledRule } from './Drawn';
import type { CreditsLayout } from './layout';
import type { Look } from './looks';
import { C } from './palette';
import { evenText, face, fitName, lettering, type Fitted } from './type';
import type { Wording } from './wording';

/** How long a card is held for before it goes to the top of the bill. */
const HOLD_MS = 420;

/** What a line can be asked to do. Must not change between renders. */
export interface CreditActions {
  open(item: ItemView): void;
  roll(item: ItemView, from: ViewInstance | null): void;
  top(item: ItemView): void;
  shortlist(item: ItemView): void;
  unshortlist(item: ItemView): void;
}

/** The list the cards belong to, which is what a poster is looked up by. */
export const FilmList = createContext<Collection>(null as never);

/** A small one-sheet, and the room it and its gap take. */
const SHEET = 28;
const SHEET_ROOM = SHEET + 10;

/**
 * The poster on a card of the roll, only where the name has the room to stay set
 * exactly as it was: a long one keeps the whole card.
 */
function OneSheet({ item, name, look, layout, billed, under }: { item: ItemView; name: Fitted; look: Look; layout: CreditsLayout; billed: boolean; under: number }) {
  const collection = use(FilmList);
  const has = useHasArt(collection, item);
  if (!has) return null;
  const narrower = fitName(item.title, nameRoom(layout, billed) - SHEET_ROOM, layout.type.name, 14 * layout.scale, 6, look.face);
  if (narrower.size < name.size || narrower.lines > name.lines) return null;
  const height = Math.min(Math.round(SHEET * 1.5), under);
  return (
    <View style={styles.sheet}>
      <RealArt collection={collection} item={item} width={SHEET} height={height} fit="cover" fallback={<View style={[styles.blank, { width: SHEET, height, borderColor: look.ink }]} />} />
    </View>
  );
}

interface Shared { layout: CreditsLayout; words: Wording; on: CreditActions; faint: boolean }

const Name = ({ name, color }: { name: Fitted; color: string }) => (
  <Text numberOfLines={name.cut} allowFontScaling={false} style={[lettering(name), { color }]}>{name.text}</Text>
);

/** One still to come: its name on a card of its own, and the cue mark that ends it. Held, it goes to the top of the bill. */
export const Coming = memo(function Coming({ line, layout, words, on, faint, gone }: Shared & { line: Extract<RollLine, { kind: 'coming' }>; gone: boolean }) {
  const { item, look, name, due, standing } = line;
  const { frame, type } = layout;
  const box = useRef<ViewInstance>(null);
  const top = () => {
    haptic.thud();
    on.top(item);
  };
  return (
    <View style={[styles.row, { marginLeft: frame.x, width: frame.w, height: line.height - GAP, marginBottom: GAP, opacity: gone ? 0 : faint ? 0.26 : 1 }]}>
      <CutCard look={look} width={frame.w} height={line.height - GAP} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[item.title, ...words.about(item), due, item.picture && 'has a picture'].filter(Boolean).join(', ')}
        accessibilityHint={`Opens its card. Hold to ${words.topBilling.toLowerCase()}`}
        accessibilityActions={[{ name: 'top', label: words.topBilling }]}
        onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'top' && top()}
        delayLongPress={HOLD_MS}
        onLongPress={top}
        onPress={() => on.open(item)}
        style={({ pressed }) => [styles.name, { paddingLeft: frame.inset, opacity: pressed ? 0.6 : 1 }]}>
        <View ref={box} collapsable={false} style={styles.box}><Name name={name} color={look.ink} /></View>
        {due ? <Text numberOfLines={1} allowFontScaling={false} style={[styles.asideText, { color: look.ink, fontSize: type.aside, lineHeight: asideLeading(type.aside) }]}>{due}</Text> : null}
      </Pressable>
      <OneSheet item={item} name={name} look={look} layout={layout} billed={standing !== 'mine'} under={line.height - GAP - 8} />
      {standing === 'mine' ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={standing === 'rest' ? `Put ${item.title} on the bill` : `Take ${item.title} off the bill`}
          onPress={() => {
            haptic.tap();
            if (standing === 'rest') on.shortlist(item);
            else on.unshortlist(item);
          }}
          style={({ pressed }) => [styles.billed, { opacity: pressed ? 0.5 : 1 }]}>
          <Text style={[styles.asideText, styles.centred, { color: look.ink, fontSize: 13.5 * layout.scale, lineHeight: 16 * layout.scale }]} allowFontScaling={false}>{standing === 'rest' ? 'Bill\nit' : 'take\nit off'}</Text>
        </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={words.rollLabel(item)} onPress={() => on.roll(item, box.current)} style={styles.cue}>
        {({ pressed }) => <CueMark seed={look.seed} size={32} weight={2} filled={pressed} color={look.ink} />}
      </Pressable>
    </View>
  );
});

/** One of the cast: the same card, with what it scored where its cue mark was, and what was said on the way home. */
export const Cast = memo(function Cast({ line, layout, words, on, faint }: Shared & { line: Extract<RollLine, { kind: 'cast' }> }) {
  const { item, look, name, note } = line;
  const { frame, type, scale } = layout;
  const mark = score(item.score);
  const been = 1 + (item.visits?.length ?? 0);
  const under = Boolean(note || item.picture);
  const size = type.aside + 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, words.done, dayMonthYear(item.doneAt), mark && `${mark} out of 10`, been > 1 && words.times(been), note, item.picture && 'has a picture'].filter(Boolean).join(', ')}
      accessibilityHint="Opens its card"
      onPress={() => on.open(item)}
      style={({ pressed }) => [styles.cast, { marginLeft: frame.x, width: frame.w, height: line.height - GAP, marginBottom: GAP, opacity: faint ? 0.26 : pressed ? 0.6 : 1 }]}>
      <CutCard look={look} width={frame.w} height={line.height - GAP} />
      <View style={[styles.castRow, { paddingLeft: frame.inset }, under && styles.castTop]}>
        <View style={styles.box}><Name name={name} color={look.ink} /></View>
        <View style={styles.end}>
          <OneSheet item={item} name={name} look={look} layout={layout} billed={false} under={name.lines * name.lead + 14} />
        </View>
        <Text allowFontScaling={false} style={[styles.score, { color: look.ink, fontSize: 19.5 * scale, lineHeight: 26 * scale }]}>{mark}</Text>
      </View>
      {under ? (
        <View style={[styles.under, { paddingHorizontal: frame.inset }]}>
          {item.picture ? <Still item={item} edge={look.ink} /> : null}
          {note ? <Text numberOfLines={line.noteLines} allowFontScaling={false} style={[styles.asideText, { width: noteRoom(layout, Boolean(item.picture)), color: look.ink, fontSize: size, lineHeight: asideLeading(size) }]}>{note}</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
});

/** A frame from the evening, printed on the card with what was said of it. */
function Still({ item, edge }: { item: ItemView; edge: string }) {
  const art = useArtwork(item);
  return (
    <View style={[styles.still, { borderColor: edge }]}>
      {art && art !== 'waiting' ? <Art art={art} width={STILL.w - 6} height={STILL.h - 6} /> : null}
    </View>
  );
}

export function Heading({ line, layout }: { line: Extract<RollLine, { kind: 'head' }>; layout: CreditsLayout }) {
  const { scale } = layout;
  return (
    <View style={[styles.head, { height: line.height }]}>
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styles.headTitle, { fontSize: 13.5 * scale, lineHeight: 19 * scale }]}>{line.title}</Text>
      {/* Long enough to say how to tick: two lines, or three, evenly. */}
      <Text numberOfLines={3} allowFontScaling={false} style={[styles.asideText, styles.centred, { fontSize: 14.5 * scale, lineHeight: 19 * scale }]}>{evenText(line.aside, layout.roll.w - 48, 14.5 * scale)}</Text>
    </View>
  );
}

export function Notice({ line, layout }: { line: Extract<RollLine, { kind: 'note' }>; layout: CreditsLayout }) {
  const { scale } = layout;
  return (
    <View style={[styles.notice, { height: line.height }]}>
      {line.title ? <Text allowFontScaling={false} style={[styles.noticeTitle, { fontSize: 21 * scale, lineHeight: 28 * scale }]}>{line.title}</Text> : null}
      {line.title ? <SwelledRule width={130} /> : null}
      <Text allowFontScaling={false} style={[styles.asideText, styles.centred, { fontSize: 16 * scale, lineHeight: 22 * scale }]}>{evenText(line.text, layout.roll.w - 68, 16 * scale)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Held down, a name must not be taken for text being selected (a browser's own idea).
  row: { flexDirection: 'row', userSelect: 'none' } as ViewStyle,
  name: { flex: 1, minHeight: 44, justifyContent: 'center' },
  box: { flexShrink: 1, alignItems: 'flex-start' },
  billed: { width: BILLED, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cue: { width: CUE, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  asideText: { fontFamily: face.aside, color: C.dim },
  cast: { justifyContent: 'center' },
  castRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  castTop: { marginBottom: 9 },
  score: { width: CUE, textAlign: 'center', fontFamily: face.name },
  under: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  still: { width: STILL.w, height: STILL.h, padding: 2.5, borderWidth: 0.8 },
  head: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 9, paddingHorizontal: 20 },
  headTitle: { fontFamily: face.name, color: C.gold, letterSpacing: 3.6, textAlign: 'center' },
  notice: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 34 },
  noticeTitle: { fontFamily: face.name, color: C.lamp, letterSpacing: 1.4, textAlign: 'center' },
  centred: { textAlign: 'center' },
  // Clear of the pointer, so that the card is still what is pressed.
  sheet: { alignSelf: 'center', marginRight: 6, pointerEvents: 'none' },
  blank: { borderWidth: 0.8, opacity: 0.4 },
  end: { marginLeft: 'auto' },
});
