import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { dayMonthYear, score } from '../shared/dates';
import { written } from './Names';
import { colour } from './palette';
import { LORE, parkOf, plainly, seedOf } from './parks';
import { bearings } from './place';
import { sheet } from './sheet';
import { Swatch } from './Swatch';
import type { Wording } from './wording';

export const ROW = 56;

/** How much taller a row is when it is opened. Known beforehand, so that the list can be scrolled straight to it. */
export function openedBy(item: ItemView, picked: boolean, onMap: boolean, scale = 1): number {
  return (item.status === 'done' ? 96 + (item.note ? 40 : 0) : onMap ? (scale > 1 ? 134 : 114) : 96) + (picked ? 48 : 0);
}

const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const nestFor = (id: string) => sheet.nests[parkOf(id) ?? ''] ?? sheet.hills[seedOf(id) % sheet.hills.length];

const LOOPS = [
  'M13 5C6 5.500 2.500 10 3 15.500C3.600 21.500 9 24.600 15 24C21.500 23.300 25.600 19 25 13.500C24.400 7.600 18.500 3.600 11.500 5.800',
  'M10.500 5C4.500 7 1.900 12 3.700 17C5.900 23 12 25.200 18 23C24 20.700 26.600 15 24.200 10C21.600 4.700 15.500 3.200 9 6',
];

export interface RowProps {
  item: ItemView;
  words: Wording;
  painted: boolean;
  open: boolean;
  /** The compass has just stopped at it. */
  picked: boolean;
  next: boolean;
  /** It has a place on the map. */
  onMap: boolean;
  /** The list keeps a shortlist apart from the rest. */
  pencils: boolean;
  scale: number;
  /** Room for what is otherwise only shown when the row is opened. */
  wide: boolean;
  onPress(item: ItemView): void;
  onColour(item: ItemView): void;
  onNext(item: ItemView): void;
  onOpen(item: ItemView): void;
  onPencil(item: ItemView): void;
  onRubOut(item: ItemView): void;
  onAgain(): void;
  onTogether?: () => void;
}

/** One line of the index: its hills, its name, its highest ground, and what the pencil or the pen says. */
export const Row = memo(function Row(props: RowProps) {
  const { item, words, painted, open, picked, next, onMap, pencils, scale, wide } = props;
  const lore = LORE[parkOf(item.id) ?? ''];
  const done = item.status === 'done';
  const times = 1 + (item.visits?.length ?? 0);
  const year = item.facts?.year;
  // Its other name goes on the second line, where there is room for it.
  const name = lore ? lore.letter ?? plainly(item.title) : item.title;
  const other = lore ? /\(([^)]+)\)\s*$/.exec(item.title)?.[1] : undefined;
  const under = lore
    ? `${other ? `${other}  ·  ` : ''}${lore.metres > 0 ? `${lore.high}, ${grouped(lore.metres)} m` : `Highest ground: ${lore.high}`}`
    : item.subtitle ?? item.group ?? (onMap ? '' : words.offSheet);
  const right = done ? written(item.doneAt) : '';
  const bits = [
    // Cut short above; whole here.
    !lore && item.title.length > 28 ? item.title : null,
    lore ? `${grouped(lore.km2)} km²` : null,
    lore && year ? `since ${year}` : null,
    lore ? `start from ${lore.town[0]}` : null,
    !lore && item.group && item.group !== under ? item.group : null,
    onMap ? null : `${words.offSheet}: it is kept here instead`,
  ].filter(Boolean);
  const label = [
    item.title,
    done ? `${words.Done}${item.doneAt ? ` ${dayMonthYear(item.doneAt)}` : ''}` : next ? 'next' : item.shortlisted && pencils ? 'on the shortlist' : words.todo,
    under, item.picture ? 'has a picture' : '',
  ].filter(Boolean).join(', ');
  return (
    <View style={{ height: (ROW + (open ? openedBy(item, picked, onMap, scale) : 0)) * scale, backgroundColor: open ? 'rgba(255,253,245,.72)' : 'transparent' }}>
      <View style={[styles.line, { height: ROW * scale }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} aria-expanded={open} onPress={() => props.onPress(item)} style={({ pressed }) => [styles.main, pressed && { opacity: 0.65 }]}>
          <Swatch nest={nestFor(item.id)} painted={painted} size={46} />
          <View style={styles.words}>
            <View style={styles.titled}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} adjustsFontSizeToFit={scale > 1} minimumFontScale={0.75} style={[styles.title, name.length > 22 && { fontSize: 17 }]}>{name}</Text>
              <View style={styles.dots} />
            </View>
            {under ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={scale > 1 ? 2 : 1} style={styles.under}>{under}{done && times > 1 ? `  ·  ${words.times(times)}` : ''}</Text> : null}
          </View>
          {wide && lore ? (
            <View style={styles.wide}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.fact}>{`${grouped(lore.km2)} km²  ·  start from ${lore.town[0]}`}</Text>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.aside}>{lore.aside}</Text>
            </View>
          ) : null}
          {done ? (
            <View style={styles.right}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.date} numberOfLines={1}>{right}</Text>
              {item.score !== undefined ? <Text maxFontSizeMultiplier={PAINTED} style={styles.score}>{score(item.score)}<Text maxFontSizeMultiplier={PAINTED} style={styles.outOf}> of 10</Text></Text> : null}
            </View>
          ) : null}
        </Pressable>
        {!done && next ? (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.next} numberOfLines={1}>next!</Text>
        ) : null}
        {!done && pencils ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.shortlisted ? `${words.unpencil}: take ${item.title} off the shortlist` : `${words.pencil}: put ${item.title} on the shortlist`}
            onPress={() => props.onPencil(item)}
            style={({ pressed }) => [styles.pencil, pressed && { opacity: 0.5 }]}>
            <Svg width={28} height={28} viewBox="0 0 28 28">
              <Path d={LOOPS[seedOf(item.id) % 2]} fill="none" stroke={item.shortlisted ? colour.pencil : '#9C8E70'} strokeWidth={item.shortlisted ? 2 : 1} strokeLinecap="round" strokeDasharray={item.shortlisted ? undefined : [1.6, 2.6]} />
              {item.shortlisted ? <Path d="M9 14.500L12.500 18.300C14 14.500 16.500 11.300 20 9" fill="none" stroke={colour.pencil} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" /> : <Path d="M14 10V18M10 14H18" stroke="#7A6C50" strokeWidth={1.1} strokeLinecap="round" />}
            </Svg>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <View style={styles.more}>
          <View style={styles.facts}>
            <View style={{ flex: 1 }}>
              {bits.length > 0 ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lore && !(scale > 1) ? 1 : 2} style={styles.fact}>{bits.join('  ·  ')}</Text> : null}
              {item.lat !== undefined && item.lng !== undefined ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.bearing}>{bearings(item.lat, item.lng)}</Text> : null}
              {done || !onMap ? null : <Text maxFontSizeMultiplier={PAINTED} numberOfLines={scale > 1 ? 2 : 1} style={styles.hold}>{words.hold}</Text>}
              {done && item.note ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.note}>{item.note}</Text> : null}
            </View>
            {done && item.picture ? <Kept item={item} /> : null}
          </View>
          <View style={{ flex: 1 }} />
          {picked ? (
            <View style={styles.buttons}>
              <Quiet text={words.again} label={words.again} onPress={props.onAgain} />
              {props.onTogether ? <Quiet text={words.together} label={words.together} onPress={props.onTogether} /> : null}
            </View>
          ) : null}
          <View style={styles.buttons}>
            {done ? null : <Painted text={words.colourIn} label={`${words.colourIn}: ${item.title}, ${words.done}`} onPress={() => props.onColour(item)} />}
            {done ? null : next ? null : <Ringed text={words.makeNext} label={`${words.makeNext}: ${item.title}`} onPress={() => props.onNext(item)} />}
            <Quiet text={words.open} label={`${words.open}: ${item.title}`} onPress={() => props.onOpen(item)} />
            {done ? <Quiet text={words.rubOut} label={`${words.rubOut}: ${item.title} was not ${words.done} after all`} onPress={() => props.onRubOut(item)} /> : null}
          </View>
        </View>
      ) : null}
      <View pointerEvents="none" style={styles.rule} />
    </View>
  );
});

/** Their own picture of it, stuck in beside the note. */
function Kept({ item }: { item: ItemView }) {
  const art = useArtwork(item);
  return (
    <View style={styles.print}>
      {art && art !== 'waiting' ? <Art art={art} width={54} height={54} /> : <View style={{ width: 54, height: 54, backgroundColor: '#E6DCC2' }} />}
    </View>
  );
}

const button = ({ pressed }: { pressed: boolean }) => [styles.button, pressed && { opacity: 0.6 }];

/** A dab of three washes with the words over it. */
function Painted({ text, label, onPress }: { text: string; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={button}>
      <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 120 44" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M6 9C22 3 44 8 62 5S104 3 114 9S118 32 113 37S80 38 58 40S16 42 7 37S2 14 6 9Z" fill="#B4D094" />
        <Path d="M13 13C30 8 50 12 68 10S100 8 107 13S110 29 106 33S78 34 56 35S20 37 13 33S9 17 13 13Z" fill="#E8DD9A" />
        <Path d="M30 16C46 13 62 15 76 14S96 15 98 19S97 27 92 29S62 30 48 30S27 30 25 26S26 18 30 16Z" fill="#E7C184" />
        <Path d="M6 9C22 3 44 8 62 5S104 3 114 9S118 32 113 37S80 38 58 40S16 42 7 37S2 14 6 9Z" fill="none" stroke="#6E8A4E" strokeWidth={0.9} opacity={0.7} />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.does}>{text}</Text>
    </Pressable>
  );
}

function Ringed({ text, label, onPress }: { text: string; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={button}>
      <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 120 44" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M30 6C12 8 3 15 4 23C5 34 30 40 62 39C96 38 117 31 116 20C115 9 86 3 52 5C38 6 26 8 18 12" fill="none" stroke={colour.pencil} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.does, { color: '#A32D21' }]}>{text}</Text>
    </Pressable>
  );
}

function Quiet({ text, label, onPress }: { text: string; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={button}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.quiet}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 6 },
  main: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1, minWidth: 0 },
  titled: { flexDirection: 'row', alignItems: 'baseline' },
  title: { fontFamily: font.fell.regular, fontSize: 18.5, lineHeight: 23, color: colour.ink, flexShrink: 1 },
  dots: { flex: 1, minWidth: 8, marginLeft: 6, marginRight: 2, borderBottomWidth: 1.2, borderStyle: 'dotted', borderColor: '#A5966F', transform: [{ translateY: -3 }] },
  under: { fontFamily: font.fell.italic, fontSize: 14, lineHeight: 18, color: colour.small },
  right: { alignItems: 'flex-end', minWidth: 74 },
  date: { fontFamily: font.caveat.semibold, fontSize: 19, lineHeight: 22, color: colour.biro, paddingHorizontal: 4 },
  score: { fontFamily: font.fell.regular, fontSize: 14, lineHeight: 17, color: colour.ink, paddingRight: 4 },
  outOf: { fontFamily: font.fell.italic, color: colour.small, fontSize: 13 },
  wide: { width: 250 },
  aside: { fontFamily: font.reenie.regular, fontSize: 20, lineHeight: 21, color: '#5F5B55' },
  next: { fontFamily: font.reenie.regular, fontSize: 25, lineHeight: 28, color: colour.pencil, paddingHorizontal: 4, transform: [{ rotate: '-5deg' }] },
  pencil: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  more: { flex: 1, paddingHorizontal: 12, paddingBottom: 8 },
  facts: { flexDirection: 'row', gap: 12, paddingLeft: 54 },
  fact: { fontFamily: font.fell.italic, fontSize: 14, lineHeight: 18, color: colour.ink },
  bearing: { fontFamily: font.fell.regular, fontSize: 13, lineHeight: 17, color: colour.small },
  hold: { fontFamily: font.fell.italic, fontSize: 14, lineHeight: 19, color: '#96301F' },
  note: { fontFamily: font.caveat.semibold, fontSize: 18, lineHeight: 20, color: colour.biro, paddingRight: 5 },
  print: { padding: 3, paddingBottom: 6, backgroundColor: '#FFFEFA', transform: [{ rotate: '2.4deg' }], boxShadow: '1px 2px 3px rgba(60,40,15,.35)', height: 63, marginTop: -4 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-start', gap: 4, marginHorizontal: -6 },
  button: { height: 46, flexGrow: 0, flexShrink: 1, minWidth: 72, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  does: { fontFamily: font.fell.smallCaps, fontSize: 15.5, lineHeight: 22, color: colour.ink },
  quiet: { fontFamily: font.fell.italic, fontSize: 15.5, lineHeight: 22, color: colour.ink, textDecorationLine: 'underline', textDecorationColor: '#A5966F' },
  rule: { position: 'absolute', left: 10, right: 10, bottom: 0, height: 0.7, backgroundColor: '#CDBF9A' },
});
