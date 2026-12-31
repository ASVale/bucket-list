import { memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';

import type { ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { asideLeading, noteRoom, STILL, TRACK, type RollLine } from './bill';
import { CueMark, seedOf, SwelledRule, Upward } from './Drawn';
import type { CreditsLayout } from './layout';
import { C } from './palette';
import { evenText, face, fitLine, leading } from './type';
import type { Wording } from './wording';

/** What a line can be asked to do. Must not change between renders. */
export interface CreditActions {
  open(item: ItemView): void;
  roll(item: ItemView, from: ViewInstance | null): void;
  top(item: ItemView): void;
  shortlist(item: ItemView): void;
  unshortlist(item: ItemView): void;
}

interface Shared { layout: CreditsLayout; words: Wording; on: CreditActions; faint: boolean }

/** One still to come: its number on the bill, its name, who by, and the cue mark that ends it. */
export const Coming = memo(function Coming({ line, layout, words, on, faint, gone }: Shared & { line: Extract<RollLine, { kind: 'coming' }>; gone: boolean }) {
  const { item, no, name, standing } = line;
  const { cols, type } = layout;
  const box = useRef<ViewInstance>(null);
  const quiet = standing === 'rest';
  const say = [item.title, line.aside, line.role].filter(Boolean).join(', ');
  return (
    <View style={[styles.row, { height: line.height, paddingHorizontal: cols.pad, opacity: gone ? 0 : faint ? 0.26 : 1 }]}>
      <View style={{ width: cols.left + cols.gutter }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={quiet ? `Put ${item.title} on the bill` : `Give ${item.title} top billing. It is number ${no}`}
          onPress={() => {
            haptic.tap();
            if (quiet) on.shortlist(item);
            else on.top(item);
          }}
          style={({ pressed }) => [styles.left, { paddingRight: cols.gutter, opacity: pressed ? 0.55 : 1 }]}>
          <View style={[styles.number, { height: leading(name.size) }]}>
            {quiet ? null : <Upward single size={11} color={C.gold} />}
            <Text style={[styles.role, { fontSize: type.role, color: C.gold }]} allowFontScaling={false}>{quiet ? 'Bill it' : `No. ${no}`}</Text>
          </View>
          {line.role ? <Text style={[styles.role, { fontSize: type.role, lineHeight: asideLeading(type.aside), marginTop: 3 }]} allowFontScaling={false}>{line.role}</Text> : null}
        </Pressable>
        {standing === 'shortlisted' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Take ${item.title} off the bill`}
            onPress={() => on.unshortlist(item)}
            style={({ pressed }) => [styles.off, { paddingRight: cols.gutter, opacity: pressed ? 0.5 : 1 }]}>
            <Text style={[styles.asideText, { fontSize: 13.5 * layout.scale, textDecorationLine: 'underline' }]} allowFontScaling={false}>take it off</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${say}${item.picture ? ', has a picture' : ''}`}
        accessibilityHint="Opens its card"
        onPress={() => on.open(item)}
        style={({ pressed }) => [styles.middle, { width: cols.right, opacity: pressed ? 0.6 : 1 }]}>
        <View ref={box} collapsable={false}>
          <Text numberOfLines={name.cut} allowFontScaling={false} style={[styles.name, { fontSize: name.size, lineHeight: leading(name.size), letterSpacing: name.size * TRACK }, quiet && styles.quiet]}>
            {name.text}
          </Text>
        </View>
        {line.aside ? (
          <Text numberOfLines={line.asideLines} allowFontScaling={false} style={[styles.asideText, { fontSize: line.asideSize, lineHeight: asideLeading(type.aside), marginTop: 3 }]}>{line.aside}</Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.rollLabel(item)}
        onPress={() => on.roll(item, box.current)}
        style={styles.cue}>
        {({ pressed }) => <CueMark seed={seedOf(item.id)} filled={pressed} color={quiet ? C.dim : C.lamp} />}
      </Pressable>
    </View>
  );
});

/** One of the cast: the date it was on, its name, and what was said on the way home. */
export const Cast = memo(function Cast({ line, layout, words, on, faint }: Shared & { line: Extract<RollLine, { kind: 'cast' }> }) {
  const { item, name, times, note } = line;
  const { cols, type } = layout;
  const mark = score(item.score);
  const day = dayMonthYear(item.doneAt);
  // Set large, it is kept whole in its own column.
  const daySize = layout.scale > 1 ? fitLine(day, cols.left, type.role, 0.08) : type.role;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, words.done, day, mark && `${mark} out of 10`, times, note, item.picture && 'has a picture'].filter(Boolean).join(', ')}
      accessibilityHint="Opens its card"
      onPress={() => on.open(item)}
      style={({ pressed }) => [styles.cast, { height: line.height, paddingHorizontal: cols.pad, opacity: faint ? 0.26 : pressed ? 0.6 : 1 }]}>
      <View style={styles.castRow}>
        <Text numberOfLines={1} allowFontScaling={false} style={[styles.role, { width: cols.left + cols.gutter, paddingRight: cols.gutter, fontSize: daySize, lineHeight: leading(name.size) }]}>
          {day}
        </Text>
        <View style={{ width: cols.right }}>
          <Text numberOfLines={name.cut} allowFontScaling={false} style={[styles.name, { fontSize: name.size, lineHeight: leading(name.size), letterSpacing: name.size * TRACK }]}>{name.text}</Text>
          {times ? <Text numberOfLines={1} allowFontScaling={false} style={[styles.asideText, { fontSize: type.aside, lineHeight: asideLeading(type.aside) }]}>{times}</Text> : null}
        </View>
        <Text allowFontScaling={false} style={[styles.score, { fontSize: type.role + 2.5 * layout.scale, lineHeight: leading(name.size) }]}>{mark}</Text>
      </View>
      {note ? (
        <Text numberOfLines={line.noteLines} allowFontScaling={false} style={[styles.note, { width: noteRoom(layout), fontSize: type.aside + 1, lineHeight: asideLeading(type.aside + 1) }]}>{note}</Text>
      ) : null}
      {item.picture ? <Still item={item} /> : null}
    </Pressable>
  );
});

/** A frame from the evening, run beside the names as the better sort of credits do. */
function Still({ item }: { item: ItemView }) {
  const art = useArtwork(item);
  return (
    <View style={styles.still}>
      {art && art !== 'waiting' ? <Art art={art} width={STILL.w - 6} height={STILL.h - 6} /> : null}
    </View>
  );
}

export function Heading({ line, layout }: { line: Extract<RollLine, { kind: 'head' }>; layout: CreditsLayout }) {
  const { scale } = layout;
  return (
    <View style={[styles.head, { height: line.height }]}>
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styles.headTitle, { fontSize: 13.5 * scale, lineHeight: 19 * scale }]}>{line.title}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={[styles.asideText, { fontSize: 15 * scale, lineHeight: 21 * scale }]}>{line.aside}</Text>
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
  row: { flexDirection: 'row', alignItems: 'center' },
  left: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
  number: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  off: { height: 44, justifyContent: 'center', alignItems: 'flex-end' },
  middle: { minHeight: 44, alignSelf: 'stretch', justifyContent: 'center' },
  cue: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  role: { fontFamily: face.role, color: C.dim, letterSpacing: 0.9, textAlign: 'right' },
  name: { fontFamily: face.name, color: C.lamp },
  quiet: { color: C.dim, fontFamily: face.role },
  asideText: { fontFamily: face.aside, color: C.dim },
  cast: { justifyContent: 'center', alignItems: 'center' },
  castRow: { flexDirection: 'row', alignSelf: 'stretch' },
  score: { width: 46, textAlign: 'center', fontFamily: face.role, color: C.gold },
  note: { fontFamily: face.aside, color: C.soft, textAlign: 'center', marginTop: 4 },
  still: { width: STILL.w, height: STILL.h, padding: 2.5, marginTop: 10, borderWidth: 0.6, borderColor: 'rgba(246,241,226,0.5)' },
  head: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 9, paddingHorizontal: 20 },
  headTitle: { fontFamily: face.name, color: C.gold, letterSpacing: 3.6, textAlign: 'center' },
  notice: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 34 },
  noticeTitle: { fontFamily: face.name, color: C.lamp, letterSpacing: 1.4, textAlign: 'center' },
  centred: { textAlign: 'center' },
});
