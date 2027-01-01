import IconX from '@tabler/icons-react-native/IconX';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemView } from '@/core';
import type { Direction } from '@/data/terrain/lakes';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { CAIRN, PENNANT, POLE, shapeOf, SunWash, useWashId } from './Outline';
import { land, paper, sky } from './palette';
import { metresOf } from './range/model';
import { besides, feet, type Wording } from './wording';

const DRAWING_H = 132;
/** How long a finger has to stay on the top. */
const HOLD_MS = 900;

interface Props {
  item: ItemView;
  w: Wording;
  heights: ArrayLike<number> | null;
  /** Which way the outline is seen from; null when the ground is made up. */
  from: Direction | null;
  width: number;
  isNext: boolean;
  /** The list keeps a shortlist apart from the rest, so a thing can be put on it. */
  keepsList: boolean;
  /** The sunbeam chose it. */
  beamed: boolean;
  reduced: boolean;
  onClose(): void;
  onTick(id: string): void;
  onShortlist(id: string): void;
  onUnshortlist(id: string): void;
  onMakeNext(id: string): void;
  onOpen(id: string): void;
  onChaseAgain(): void;
  onTogether?(): void;
}

const CLOUD = 'M-36 7c-10 0-13-13-2-15 1-10 14-13 20-6 6-9 22-8 24 3 10-1 13 14 2 18z';
const CLOUD_UNDER = 'M-30 4.5c10 2 44 2 58 0';

/** One thing's card: its own outline, how high it is, whether it has been done, and what can be done about it. */
export const Card = memo(function Card(props: Props) {
  const { item, w, heights, from, width, isNext, keepsList, beamed, reduced, onClose, onTick, onShortlist, onUnshortlist, onMakeNext, onOpen, onChaseAgain, onTogether } = props;
  const done = item.status === 'done';
  const inner = width - 28;
  const shape = useMemo(() => shapeOf(heights, inner, DRAWING_H, undefined, 34, 8), [heights, inner]);
  const metres = metresOf(item);
  const prominence = typeof item.facts?.prominenceM === 'number' ? item.facts.prominenceM : null;
  const guide = w.guide(item.group);
  const when = done ? dayMonthYear(item.doneAt) : '';
  const marks = done ? score(item.score) : '';
  const times = done ? w.times(item) : '';
  const sunId = useWashId('CardSun');

  // ── The tick: a finger kept on the top until the cloud has gone ──────────
  const hold = useSharedValue(done ? 1 : 0);
  const [lifted, setLifted] = useState(false);
  const after = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(after.current), []);
  useEffect(() => {
    // Another thing on the same card, or this one ticked or put back from outside.
    hold.set(done ? 1 : 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the card is kept and given another thing
    setLifted(false);
    clearTimeout(after.current);
  }, [item.id, done, hold]);

  const finish = useCallback(() => {
    setLifted(true);
    haptic.ticked();
    clearTimeout(after.current);
    // The cairn is looked at for a moment before the host's sheet comes up over it.
    after.current = setTimeout(() => onTick(item.id), reduced ? 0 : 620);
  }, [item.id, onTick, reduced]);

  const press = useCallback(
    (ms: number) => {
      if (done || lifted) return;
      haptic.tap();
      hold.set(
        withTiming(1, { duration: ms * (1 - hold.get()), easing: Easing.linear }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(finish);
        }),
      );
    },
    [done, lifted, hold, finish],
  );
  const release = useCallback(() => {
    if (done || lifted) return;
    hold.set(withTiming(0, { duration: 260 }));
  }, [done, lifted, hold]);

  const cloudStyle = useAnimatedStyle(() => {
    const t = hold.get();
    return { opacity: 1 - t * t, transform: [{ translateY: -t * 30 }, { translateX: t * 16 }, { scale: 1 + t * 0.22 }] };
  });
  const sunStyle = useAnimatedStyle(() => ({ opacity: hold.get() }));
  const cairnStyle = useAnimatedStyle(() => ({ opacity: hold.get() > 0.97 ? 1 : 0, transform: [{ translateY: (1 - Math.min(1, hold.get() * 1.02)) * -8 }] }));
  const barStyle = useAnimatedStyle(() => ({ opacity: hold.get() > 0 && hold.get() < 1 ? 1 : 0, transform: [{ scaleX: Math.max(0.001, hold.get()) }] }));

  const caption = from ? `${w.seenFrom(from)} · 2.5 km across` : w.madeUp;
  const flagged = !done && !!item.shortlisted && keepsList;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(260)}
      exiting={reduced ? undefined : FadeOutDown.duration(180)}
      style={[styles.card, { width }]}>
      <View style={styles.top}>
        <View style={styles.topWords}>
          {beamed ? <LiveText says={`${w.landed} ${item.title}`} maxFontSizeMultiplier={PAINTED} style={styles.beamed}>{w.landed}</LiveText> : null}
          {guide ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.guide}>
              {guide.number ? `Book ${guide.number} · ${guide.name}` : guide.name}
            </Text>
          ) : metres && besides(item) ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.guide}>{besides(item)}</Text>
          ) : null}
          <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={styles.title}>
            {item.title}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={w.close}
          hitSlop={8}
          onPress={() => {
            haptic.tap();
            onClose();
          }}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <IconX size={18} color={paper.ink} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={[styles.drawing, { height: DRAWING_H }]}>
        {shape ? (
          <>
            <Svg width={inner} height={DRAWING_H} viewBox={`0 0 ${inner} ${DRAWING_H}`}>
              <Defs>
                <LinearGradient id="fellCardSky" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={sky.high} stopOpacity={0.5} />
                  <Stop offset="1" stopColor={sky.horizon} stopOpacity={0.5} />
                </LinearGradient>
                <LinearGradient id="fellCardGround" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#3F5961" stopOpacity={1} />
                  <Stop offset="0.55" stopColor="#6F8A92" stopOpacity={1} />
                  <Stop offset="1" stopColor={land.mist} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Path d={`M0 0H${inner}V${DRAWING_H}H0Z`} fill="url(#fellCardSky)" />
              <Path d={shape.ground} fill="url(#fellCardGround)" />
              <Path d={shape.hatch} fill="none" stroke={land.ink} strokeWidth={0.8} strokeLinecap="round" opacity={0.5} />
              <Path d={shape.ridge} fill="none" stroke={land.ink} strokeWidth={1.5} strokeLinejoin="round" />
            </Svg>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, sunStyle]}>
              <Svg width={inner} height={DRAWING_H} viewBox={`0 0 ${inner} ${DRAWING_H}`}>
                <Defs>
                  <SunWash id={sunId} shape={shape} reach={inner * 0.25} />
                </Defs>
                <Path d={shape.ground} fill={`url(#${sunId})`} />
                <Path d={shape.hatch} fill="none" stroke={land.ink} strokeWidth={0.8} strokeLinecap="round" opacity={0.5} />
                <Path d={shape.ridge} fill="none" stroke={land.ink} strokeWidth={1.5} strokeLinejoin="round" />
              </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.onTop, { left: shape.top.x - 20, top: shape.top.y - 36 }, cairnStyle]}>
              <Svg width={40} height={40} viewBox="-20 -34 40 40">
                <Path d={CAIRN} fill={land.stone} transform="scale(1.9)" />
                <Path d="M-10 1l2.2-5.6 6.2-1.1-1.4 5.9z" fill={land.stoneLit} opacity={0.75} />
              </Svg>
            </Animated.View>
            {flagged ? (
              <View pointerEvents="none" style={[styles.onTop, { left: shape.top.x - 20, top: shape.top.y - 36 }]}>
                <Svg width={40} height={40} viewBox="-20 -34 40 40">
                  <Path d={POLE} stroke={land.pole} strokeWidth={0.8} transform="scale(1.9)" />
                  <Path d={PENNANT} fill={land.pennant} transform="scale(1.9)" />
                </Svg>
              </View>
            ) : null}
            {!done ? (
              <Animated.View pointerEvents="none" style={[styles.cloud, { left: shape.top.x - 48, top: shape.top.y - 26 }, cloudStyle]}>
                <Svg width={96} height={40} viewBox="-48 -22 96 40">
                  <Path d={CLOUD} fill="#FBF8EE" stroke={land.ink} strokeWidth={0.9} strokeOpacity={0.55} />
                  <Path d={CLOUD_UNDER} fill="none" stroke="#B9BDB0" strokeWidth={1.6} strokeLinecap="round" />
                </Svg>
              </Animated.View>
            ) : null}
          </>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.bar, barStyle]} />
        {!done ? (
          // The finger's own way to tick it. Readers and keyboards use the button below, which does the same.
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPressIn={() => press(HOLD_MS)}
            onPressOut={release}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </View>

      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.caption}>{caption}</Text>

      <View style={styles.facts}>
        {metres ? (
          <View style={styles.heightBox}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.metres}>
              {metres}
              <Text maxFontSizeMultiplier={PAINTED} style={styles.unit}> m</Text>
            </Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.feet}>{feet(metres)} ft</Text>
            {prominence ? <Text maxFontSizeMultiplier={PAINTED} style={styles.clear}>stands {prominence} m clear</Text> : null}
          </View>
        ) : item.subtitle ? (
          <Text numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={styles.subtitle}>{item.subtitle}</Text>
        ) : null}
        <View style={styles.state}>
          {done ? (
            <>
              <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.when}>{w.doneOn(when)}</Text>
              {marks || times ? (
                <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.marks}>{[marks, times].filter(Boolean).join('  ·  ')}</Text>
              ) : null}
            </>
          ) : (
            <Text maxFontSizeMultiplier={PAINTED} style={styles.hint}>{lifted ? w.ticked : isNext ? `${w.isNext}. ${w.hold}` : w.hold}</Text>
          )}
        </View>
        {done && item.picture ? <Print picture={item.picture} size={54} tilt={4} /> : null}
      </View>
      {done && item.note ? (
        <Text numberOfLines={3} maxFontSizeMultiplier={PAINTED} style={styles.note}>“{item.note}”</Text>
      ) : null}

      <View style={styles.buttons}>
        {done ? (
          <>
            <Button label={w.again} strong onPress={() => onOpen(item.id)} />
            <Button label={w.entry} onPress={() => onOpen(item.id)} />
          </>
        ) : (
          <>
            <Button label={w.tick} spoken={w.holdLabel(item.title)} strong onPress={() => press(reduced ? 1 : 560)} />
            {keepsList && !item.shortlisted ? <Button label={w.add} onPress={() => onShortlist(item.id)} /> : null}
            {!isNext ? <Button label={w.makeNext} onPress={() => onMakeNext(item.id)} /> : null}
            {keepsList && item.shortlisted && !beamed ? <Button label={w.takeOff} quiet onPress={() => onUnshortlist(item.id)} /> : null}
            {beamed ? null : <Button label={w.entry} quiet onPress={() => onOpen(item.id)} />}
          </>
        )}
        {beamed ? <Button label={w.chaseAgain} quiet onPress={onChaseAgain} /> : null}
        {beamed && onTogether ? <Button label={w.together} quiet onPress={onTogether} /> : null}
      </View>
    </Animated.View>
  );
});

function Button({ label, spoken, strong, quiet, onPress }: { label: string; spoken?: string; strong?: boolean; quiet?: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.button, strong && styles.buttonStrong, quiet && styles.buttonQuiet, pressed && styles.pressed]}>
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.buttonLabel, strong && styles.buttonLabelStrong, quiet && styles.buttonLabelQuiet]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: paper.sheet, borderRadius: 10, borderWidth: 1, borderColor: paper.edge, paddingHorizontal: 13, paddingTop: 11, paddingBottom: 12,
    shadowColor: '#0C1618', shadowOpacity: 0.34, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 16,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  topWords: { flex: 1, minWidth: 0 },
  beamed: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 21, color: paper.gold, marginBottom: 1 },
  guide: { fontFamily: font.sofia.bold, fontSize: 12.5, letterSpacing: 1.5, textTransform: 'uppercase', color: paper.red },
  title: { fontFamily: font.dmSerif.regular, fontSize: 28, lineHeight: 32, color: paper.ink, marginTop: 1 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: paper.edge, marginTop: -2, marginRight: -3 },
  drawing: { marginTop: 8, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: paper.edge, backgroundColor: paper.sheetDeep },
  onTop: { position: 'absolute', width: 40, height: 40 },
  cloud: { position: 'absolute', width: 96, height: 40 },
  caption: {
    alignSelf: 'flex-end', marginTop: 3, fontFamily: font.franklin.mediumItalic, fontSize: 10.5, color: paper.faint,
  },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: paper.gold, transformOrigin: 'left' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4, minHeight: 44 },
  heightBox: { flexShrink: 0 },
  metres: { fontFamily: font.dmMono.medium, fontSize: 25, lineHeight: 28, color: paper.ink, letterSpacing: -0.8 },
  unit: { fontSize: 14, color: paper.soft },
  feet: { fontFamily: font.dmMono.medium, fontSize: 11, color: paper.soft, letterSpacing: -0.2 },
  clear: { fontFamily: font.dmMono.medium, fontSize: 10, color: paper.faint, letterSpacing: -0.2, marginTop: 1 },
  subtitle: { flexShrink: 1, fontFamily: font.franklin.medium, fontSize: 13.5, lineHeight: 18, color: paper.soft },
  state: { flex: 1, minWidth: 0, borderLeftWidth: 1, borderLeftColor: paper.rule, paddingLeft: 12 },
  when: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 23, color: paper.pencil },
  marks: { fontFamily: font.sofia.semibold, fontSize: 12.5, letterSpacing: 0.9, textTransform: 'uppercase', color: paper.slate, marginTop: 1 },
  hint: { fontFamily: font.franklin.mediumItalic, fontSize: 12.5, lineHeight: 17, color: paper.soft },
  note: { fontFamily: font.caveat.medium, fontSize: 19, lineHeight: 22, color: paper.pencil, marginTop: 6 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 11 },
  button: { height: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.2, borderColor: paper.ink },
  buttonStrong: { backgroundColor: paper.ink },
  buttonQuiet: { borderColor: paper.edge },
  buttonLabel: { fontFamily: font.sofia.bold, fontSize: 14.5, letterSpacing: 0.9, textTransform: 'uppercase', color: paper.ink },
  buttonLabelStrong: { color: paper.sheet },
  buttonLabelQuiet: { color: paper.soft },
  pressed: { opacity: 0.65 },
});
