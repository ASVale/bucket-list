import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, interpolate, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { scoreFor, type Happening, type Step } from '@/core/calendar';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { useLarger } from '../shell/larger';
import { InkButton } from '../sketch/buttons';
import { Drawing } from './art/Drawing';
import { Markup } from './art/Markup';
import type { Box } from './layout';
import { LEAF, PAGE } from './look';
import { Arrow, Cross, RingedScore } from './Marks';
import { Photo } from './Photo';
import { useOpening } from './useOpening';
import { dayNumber, longDate, monthYear, NO_DATE, timesWord, weekdayName } from './words';

export interface Beside {
  step: Step;
  /** What the arrow to it says. */
  label: string;
}

export interface LeafProps {
  one: Happening;
  /** The one before and the one after: of the same day, or of the nearest days. */
  before: Beside | null;
  after: Beside | null;
  /** "3 of 14", where it came from a day with more. */
  place?: string;
  onGo: (step: Step) => void;
  onItem: (one: Happening) => void;
  onClose?: () => void;
}

const STUB = 22;
/** What the leaf needs besides the drawing or the picture: its strip, the date, a name, a line under it, and the foot. */
const REST = 300;

/** The strip it was torn along. */
function Torn({ width }: { width: number }) {
  const inside = useMemo(() => {
    const holes = Math.floor(width / 24);
    const start = (width - (holes - 1) * 24) / 2;
    return `<path d="M0 0H${width}V${STUB}H0Z" fill="${PAGE.red}"/>${Array.from({ length: holes }, (_, i) => `<circle cx="${start + i * 24}" cy="11" r="3.4" fill="#5B1115"/>`).join('')}`;
  }, [width]);
  return <Markup inside={inside} width={width} height={STUB} box={[width, STUB]} />;
}

/** The day's leaf, off its block: one thing, and everything the person kept about it. */
function LeafBody({ one, before, after, place, onGo, onItem, onClose, width, height }: LeafProps & { width: number; height: number }) {
  const reduced = useReducedMotion();
  const { k, big: larger } = useLarger();
  const { item, collection, on, nth, note, picture } = one;
  const score = scoreFor(one);
  const big = Math.max(120, Math.min(width - 36, height - REST * (1 + (grown(k, 1.6) - 1) * 0.6), picture ? 330 : 210));
  return (
    <>
      <Torn width={width} />
      <View style={styles.head}>
        <View style={styles.date} accessible accessibilityRole="header" accessibilityLabel={on ? longDate(on) : NO_DATE}>
          <Text allowFontScaling={false} style={styles.numeral}>{on ? dayNumber(on) : '?'}</Text>
          <View style={styles.words}>
            <Text maxFontSizeMultiplier={1.35} style={styles.weekday}>{on ? weekdayName(on) : NO_DATE}</Text>
            {on ? <Text maxFontSizeMultiplier={1.35} style={styles.month}>{monthYear(on)}</Text> : null}
            {place ? <Text maxFontSizeMultiplier={1.35} style={styles.month}>{place}</Text> : null}
          </View>
        </View>
        {onClose ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => {
              haptic.tap();
              onClose();
            }}
            style={({ pressed }) => [styles.way, { opacity: pressed ? 0.5 : 1 }]}>
            <Cross />
          </Pressable>
        ) : null}
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.inside}>
        <Animated.View key={one.key} entering={reduced ? undefined : FadeIn.duration(200)}>
          {picture ? (
            <View style={styles.print} accessible accessibilityRole="image" accessibilityLabel="Your picture">
              <Photo picture={picture} width={big - 14} height={Math.round((big - 14) * 0.74)} />
            </View>
          ) : (
            <View aria-hidden style={styles.object}><Drawing collection={collection} item={item} size={big} /></View>
          )}
          <View style={[styles.titled, larger && styles.under]}>
            <View style={larger ? undefined : styles.words}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={styles.title}>{item.title}</Text>
              <Text maxFontSizeMultiplier={PLAIN} style={styles.list}>{collection.title}{nth > 1 ? `, ${timesWord(nth)}` : ''}</Text>
            </View>
            {score === undefined ? <Text maxFontSizeMultiplier={1.35} style={styles.unscored}>not scored</Text> : <RingedScore value={score} k={grown(k, 1.35)} />}
          </View>
          {note ? <Text maxFontSizeMultiplier={PLAIN} style={styles.note}>{note}</Text> : null}
          {on ? null : <Text maxFontSizeMultiplier={PLAIN} style={styles.list}>If the day comes back to you, its page is where to add it.</Text>}
        </Animated.View>
      </ScrollView>
      {/* Always in the same place, however much there is about each. */}
      <View style={styles.foot}>
        <InkButton label="Go to its page" accessibilityLabel={`Go to the page of ${item.title}`} onPress={() => onItem(one)} style={styles.go} />
        <View style={styles.ways}>
          <Go way="left" to={before} onGo={onGo} />
          <Go way="right" to={after} onGo={onGo} />
        </View>
      </View>
    </>
  );
}

function Go({ way, to, onGo }: { way: 'left' | 'right'; to: Beside | null; onGo: (step: Step) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={to?.label ?? (way === 'left' ? 'Nothing before this' : 'Nothing after this')}
      aria-disabled={!to}
      disabled={!to}
      onPress={() => {
        if (!to) return;
        haptic.step();
        onGo(to.step);
      }}
      style={({ pressed }) => [styles.way, { opacity: pressed ? 0.5 : 1 }]}>
      <Arrow way={way} faint={!to} />
    </Pressable>
  );
}

/** Torn off and held up over the page, out of whatever was pressed. */
export function ThingLeaf({ from, room, open, active, onClose, onGone, ...leaf }: LeafProps & {
  /** What was pressed, on the wall. */
  from: Box;
  /** Where it may go, on the wall. */
  room: Box;
  open: boolean;
  active: boolean;
  onClose: () => void;
  onGone: () => void;
}) {
  const at = useOpening(open, onGone, [340, 240]);
  const modal = useModal(onClose, { open: open && active });
  const width = Math.min(room.w, 460);
  const height = Math.min(room.h, Math.round(Math.max(470, width * 1.44) * grown(useLarger().k, 1.35)));
  const left = room.x + (room.w - width) / 2;
  const scrim = useAnimatedStyle(() => ({ opacity: at.get() }));
  const held = useAnimatedStyle(() => {
    const p = at.get();
    const middle = { x: left + width / 2, y: room.y + room.h / 2 };
    return {
      opacity: interpolate(p, [0, 0.35], [0, 1], 'clamp'),
      transform: [
        { translateX: interpolate(p, [0, 1], [from.x + from.w / 2 - middle.x, 0]) },
        { translateY: interpolate(p, [0, 1], [from.y + from.h / 2 - middle.y, 0]) },
        { rotate: `${interpolate(p, [0, 1], [-5, 0])}deg` },
        { scale: interpolate(p, [0, 1], [Math.max(0.12, from.w / width), 1]) },
      ],
    };
  });
  return (
    <View {...modal} aria-label={`${leaf.one.item.title}, ${leaf.one.on ? longDate(leaf.one.on) : NO_DATE}`} pointerEvents={open ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.room, { left, top: room.y, width, height: room.h }]}>
        <Animated.View style={[styles.leaf, { height }, held]}>
          <LeafBody {...leaf} width={width} height={height} onClose={onClose} />
        </Animated.View>
      </View>
    </View>
  );
}

/** The same, hung beside the page where there is room for it. */
export function HungLeaf({ box, leaf, onBack }: { box: Box; leaf: LeafProps | null; /** Where there is something to go back from. */ onBack?: () => void }) {
  return (
    <View role="region" aria-label="The day" onAccessibilityEscape={onBack} style={[styles.leaf, styles.hung, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
      {leaf ? <LeafBody {...leaf} width={box.w} height={box.h} /> : (
        <>
          <Torn width={box.w} />
          <Text maxFontSizeMultiplier={PLAIN} style={styles.bare}>Nothing with a date on it here.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(24,16,8,0.46)' },
  room: { position: 'absolute', justifyContent: 'center' },
  leaf: { backgroundColor: LEAF.paper, boxShadow: '0px 10px 24px rgba(8,16,12,0.45)', overflow: 'hidden' },
  hung: { position: 'absolute' },
  head: { flexDirection: 'row', alignItems: 'center', marginLeft: 18, paddingRight: 4, paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: PAGE.ink },
  date: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11 },
  numeral: { fontFamily: font.dmSerif.regular, fontSize: 60, lineHeight: 68, letterSpacing: -1.6, color: PAGE.red },
  words: { flex: 1, minWidth: 0 },
  weekday: { fontFamily: font.dmSerif.regular, fontSize: 21, lineHeight: 26, color: PAGE.ink },
  month: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: LEAF.quiet },
  way: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  inside: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10 },
  object: { alignItems: 'center' },
  print: { alignSelf: 'center', backgroundColor: '#FFFFFF', padding: 7, paddingBottom: 18, transform: [{ rotate: '-1.4deg' }], boxShadow: '1px 3px 8px rgba(30,20,8,0.3)', marginBottom: 6 },
  titled: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14 },
  under: { flexDirection: 'column', gap: 4 },
  title: { fontFamily: font.dmSerif.regular, fontSize: 25, lineHeight: 30, color: PAGE.ink },
  list: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: LEAF.quiet, marginTop: 2 },
  unscored: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: LEAF.quiet, marginTop: 7 },
  note: { fontFamily: font.caveat.semibold, fontSize: 23, lineHeight: 27, color: LEAF.pen, marginTop: 12 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingLeft: 16, paddingRight: 8, paddingTop: 6, paddingBottom: 12 },
  go: { flexShrink: 1 },
  ways: { flexDirection: 'row' },
  bare: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: PAGE.ink, padding: 18 },
});
