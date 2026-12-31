import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { RealArt, useHasArt } from '../shared/RealArt';
import { bindingOf, pagesOf, yearOf } from './binding';
import { Cover } from './covers/Cover';
import { Lettering } from './covers/Lettering';
import { light, mix, readable } from './palette';
import { runOf } from './seed';
import { setType, type SetType } from './typeset';
import type { BedWords } from './wording';

export interface FrontActions {
  finish(id: string): void;
  makeNext(id: string): void;
  undo(id: string): void;
  open(id: string): void;
  /** Only for one the dark chose. */
  dip?(): void;
  together?(): void;
}

/** The solid button, and the row of plain ones under it. */
const [MAIN, ROW] = [48, 44];

/** What is written on the band, and how much room it needs. */
function bandOf(item: ItemView, width: number, words: BedWords, dipped: boolean, grown: number) {
  const done = item.status === 'done';
  const inner = width - 44;
  const seen = 1 + (item.visits?.length ?? 0);
  const date = done ? setType(words.finished(dayMonthYear(item.doneAt)) + (seen > 1 ? `, ${words.times(seen)}` : ''), 'caveat', { width: inner, height: 26 * grown, lines: 1, max: 23 * grown, min: 15, lead: 1.08 }) : null;
  const note = item.note ? setType(`“${item.note}”`, 'caveat', { width: inner, height: 42 * grown, lines: 2, max: 20 * grown, min: 15, lead: 1.02 }) : null;
  const pages = pagesOf(item);
  const due = !done && item.dueOn ? `by ${dayMonthYear(item.dueOn)}` : '';
  const facts = [due, yearOf(item), pages && `${pages} pages`, item.group].filter(Boolean).join('  ·  ');
  const small = facts ? setType(facts, 'jostMedium', { width: inner, height: 32 * grown, lines: grown > 1 ? 2 : 1, max: 12.5 * grown, min: 9, track: 0.02 }) : null;
  const noteY = 13 + (date ? date.height + 1 : 0);
  const smallY = noteY + (note ? note.height + 4 : 0);
  const height = smallY + (small ? small.height + 6 : 0) + (done && !dipped ? 0 : Math.round(MAIN * grown) + 2) + Math.round(ROW * grown) + 2 + 5;
  return { done, date, note, small, dateY: 13, noteY, smallY, height };
}

/**
 * The book, out and facing you. What can be done with it is printed on a band
 * of paper round the foot of it, the kind booksellers put on and nobody knows
 * whether to keep.
 */
export function Front({ collection, item, width, height, words, isNext, dipped, actions }: {
  collection: Collection;
  item: ItemView;
  width: number;
  height: number;
  words: BedWords;
  isNext: boolean;
  dipped: boolean;
  actions: FrontActions;
}) {
  const b = bindingOf(item);
  const grown = useGrown();
  const band = bandOf(item, width, words, dipped, grown);
  const { done, date, note, small, dateY, noteY, smallY } = band;
  const cloth = light(b.cloth) > 0.36 ? b.deep : b.cloth;
  const print = '#2A2017';
  const marks = score(item.score);
  const foot = band.height + 14;

  return (
    <View style={{ width, height }}>
      <Jacket collection={collection} item={item} width={width} height={height} foot={foot} cloth={b.cloth} />
      {marks ? <Seal text={marks} x={width - 82 - (grown - 1) * 36} y={height - foot - 76 - (grown - 1) * 36} colour={cloth} /> : null}
      <View style={{ position: 'absolute', left: 0, bottom: 14, width, height: band.height }}>
        <Svg width={width} height={band.height + 8} style={[styles.all, { top: -4 }]}>
          <Path d={`M0 7H${width}V${band.height + 7}H0Z`} fill="#0A0604" opacity={0.35} />
          <Path d={`M0 4.6L${width * 0.4} 4L${width} 4.8V${band.height + 3.4}L${width * 0.6} ${band.height + 4}L0 ${band.height + 3.2}Z`} fill="#F5ECD6" />
          <Path d={`M0 9H${width}M0 ${band.height - 1.5}H${width}`} stroke={cloth} strokeWidth={2} />
          <Path d={`M0 11.8H${width}M0 ${band.height - 4.2}H${width}`} stroke={cloth} strokeWidth={0.6} />
          {/* It has been folded round the hinge and the fore-edge for a while. */}
          <Path d={`M0 4.6H${width * 0.045}V${band.height + 3.3}H0Z`} fill="#5A4524" opacity={0.22} />
          <Path d={`M${width - 5} 4.7H${width}V${band.height + 3.4}H${width - 5}Z`} fill="#5A4524" opacity={0.16} />
        </Svg>
        <Lettered set={date} face="caveat" colour="#22356B" y={dateY} width={width} />
        <Lettered set={note} face="caveat" colour="#22356B" y={noteY} width={width} />
        <Lettered set={small} face="jostMedium" colour="#5E4F3A" y={smallY} width={width} />
        <View style={{ position: 'absolute', left: 22, right: 12, bottom: 5 }}>
          {dipped ? (
            <Main label={words.takeIt} title={item.title} cloth={cloth} onPress={() => actions.makeNext(item.id)} width={width - 34} />
          ) : done ? null : (
            <Main label={words.finish} title={item.title} cloth={cloth} onPress={() => actions.finish(item.id)} width={width - 34} />
          )}
          <View style={[styles.row, { height: Math.round(ROW * grown) }]}>
            {dipped ? (
              <>
                <Quiet label={words.pickAgain} onPress={() => actions.dip?.()} colour={print} />
                {actions.together ? <Quiet label={words.together} onPress={actions.together} colour={print} /> : null}
              </>
            ) : done ? (
              <Quiet label={words.undo} onPress={() => actions.undo(item.id)} colour={print} />
            ) : isNext ? (
              <View style={styles.quiet}><Text maxFontSizeMultiplier={PAINTED} numberOfLines={grown > 1 ? 2 : 1} style={[styles.quietText, { color: '#6A5A43' }]}>{words.isNext}</Text></View>
            ) : (
              <Quiet label={words.next} onPress={() => actions.makeNext(item.id)} colour={print} />
            )}
            {dipped && actions.together ? null : <Quiet label={words.card} spoken={`Open ${item.title}`} onPress={() => actions.open(item.id)} colour={print} />}
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * The real cover where there is one, whole, above the paper band, on the book's
 * own cloth; until it arrives, the drawn one. The person's picture comes first.
 */
function Jacket({ collection, item, width, height, foot, cloth }: {
  collection: Collection;
  item: ItemView;
  width: number;
  height: number;
  foot: number;
  cloth: string;
}) {
  const real = useHasArt(collection, item) && !item.picture;
  if (!real) return <Cover item={item} width={width} height={height} foot={foot} />;
  const room = height - foot;
  return (
    <View style={{ width, height, backgroundColor: cloth, borderTopRightRadius: 3, borderBottomRightRadius: 3 }}>
      <RealArt collection={collection} item={item} width={width} height={room} fit="contain" fallback={<Cover item={item} width={width} height={room} />} />
    </View>
  );
}

function Lettered({ set, face, colour, y, width }: { set: SetType | null; face: 'caveat' | 'jostMedium'; colour: string; y: number; width: number }) {
  return set ? <Lettering set={set} face={face} colour={colour} x={24} y={y + 2} width={width - 44} /> : null;
}

/** Printed solid, with a rule inside it, like the price panel on a jacket. */
function Main({ label, title, cloth, width, onPress }: { label: string; title: string; cloth: string; width: number; onPress(): void }) {
  const ink = readable('#F6EAD0', cloth);
  const h = Math.round(MAIN * useGrown());
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${title}`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ height: h, marginBottom: 2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <Svg width={width} height={h} style={styles.all}>
        <Path d={`M1 2.5L${width * 0.5} 2L${width - 0.5} 2.8L${width} ${h - 3}L${width * 0.3} ${h - 2.4}L0.5 ${h - 3}Z`} fill={cloth} />
        <Path d={`M9 6.5H${width - 9}Q${width - 9} 10.5 ${width - 5} 10.5V${h - 11}Q${width - 9} ${h - 11} ${width - 9} ${h - 7}H9Q9 ${h - 11} 5 ${h - 11}V10.5Q9 10.5 9 6.5Z`} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={0.9} />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit style={[styles.main, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

function Quiet({ label, spoken, colour, onPress }: { label: string; spoken?: string; colour: string; onPress(): void }) {
  const grown = useGrown();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.quiet, pressed && { opacity: 0.5 }]}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={grown > 1 ? 2 : 1} style={[styles.quietText, { color: colour }]}>{label}</Text>
      <View style={[styles.under, { backgroundColor: mix(colour, '#F5ECD6', 0.55) }]} />
    </Pressable>
  );
}

/** A gummed seal with a pinked edge: what it was given. For bigger figures it is a bigger seal. */
function Seal({ text, x, y, colour }: { text: string; x: number; y: number; colour: string }) {
  const grown = useGrown();
  const run = runOf(Math.round(x * 7));
  const [r, points] = [32, 26];
  const d = `M${Array.from({ length: points * 2 }, (_, at) => {
    const angle = (at / (points * 2)) * Math.PI * 2;
    const far = at % 2 ? r : r - 3 + run() * 0.5;
    return `${(36 + Math.cos(angle) * far).toFixed(1)} ${(36 + Math.sin(angle) * far).toFixed(1)}`;
  }).join('L')}Z`;
  return (
    <View accessible accessibilityLabel={`${text} out of 10`} style={{ position: 'absolute', left: x, top: y, width: 72, height: 72, transform: [{ rotate: '-9deg' }, { scale: grown }] }}>
      <Svg width={72} height={72} style={styles.all}>
        <Path d={d} fill="#0A0604" opacity={0.4} transform="translate(1.5 3)" />
        <Path d={d} fill="#E5B94E" />
        <Path d="M9 30A28 28 0 0 1 40 8.5" stroke="#FFF3CB" strokeOpacity={0.7} strokeWidth={1.6} fill="none" />
        <Path d="M10.5 36a25.5 25.5 0 1 0 51 0a25.5 25.5 0 1 0 -51 0" fill="none" stroke="#6B4A10" strokeWidth={0.9} />
        <Path d="M23 44.5H49" stroke="#6B4A10" strokeWidth={0.7} />
      </Svg>
      <Text allowFontScaling={false} style={[styles.seal, { color: readable(colour, '#E5B94E') }]}>{text}</Text>
      <Text allowFontScaling={false} style={styles.outOf}>out of 10</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { position: 'absolute', left: 0, top: 0 },
  row: { flexDirection: 'row' },
  main: { fontFamily: font.jost.semibold, fontSize: 17, lineHeight: 22, letterSpacing: 0.5, paddingHorizontal: 14 },
  quiet: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  quietText: { fontFamily: font.jost.medium, fontSize: 15, lineHeight: 20, letterSpacing: 0.2, textAlign: 'center' },
  under: { height: 1, width: 34, marginTop: 1 },
  seal: { position: 'absolute', left: 0, right: 0, top: 14, textAlign: 'center', fontFamily: font.playfair.bold, fontSize: 24, lineHeight: 30, fontVariant: ['lining-nums'] },
  outOf: { position: 'absolute', left: 0, right: 0, top: 45, textAlign: 'center', fontFamily: font.jost.semibold, fontSize: 8, lineHeight: 10, letterSpacing: 0.2, color: '#4E350A' },
});
