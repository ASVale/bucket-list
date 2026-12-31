import IconArrowBackUp from '@tabler/icons-react-native/IconArrowBackUp';
import IconPhotoPlus from '@tabler/icons-react-native/IconPhotoPlus';
import IconX from '@tabler/icons-react-native/IconX';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { ItemPicture, ItemView } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { deepOf, isPale } from './chart/colour';
import { DRY, RING, WET } from './palette';
import { BuoyMark, FloatMark, Lifebuoy, LineButton, Waves } from './parts';
import { kindName, sizeOf } from './regions';
import { Depths, Shafts } from './Tide';
import type { ChartWords } from './wording';

export interface CardProps {
  item: ItemView;
  words: ChartWords;
  /** The colour of its water. */
  colour: string;
  /** The part of the world it is filed under, where the list is filed that way. */
  region: string;
  isNext: boolean;
  /** The picker has just come up in it. */
  picked: boolean;
  canShortlist: boolean;
  /** Not drawn anywhere on the chart. */
  offMap: boolean;
  /** Given while it is being ticked: how far under it has gone, 0 to 1. */
  diving: SharedValue<number> | null;
  /** The ring was let go of too soon just now. */
  nudged: boolean;
  maxHeight: number;
  /** Go in, without being held for it: for a screen reader, which cannot hold. */
  onDive(): void;
  /** The ring is taken hold of; and let go of, whether or not the water had closed over. */
  onHoldStart(): void;
  onHoldEnd(): void;
  onUndo(): void;
  onOpen(): void;
  onFlag(): void;
  onMakeNext(): void;
  onAgain(): void;
  onClose(): void;
  onLayout?(height: number): void;
}

interface Call {
  key: string;
  at: string | undefined;
  note?: string;
  picture?: ItemPicture;
}

/** Every time they went in, the first time first. */
function callsOf(item: ItemView): Call[] {
  if (item.status !== 'done') return [];
  return [
    { key: 'first', at: item.doneAt, note: item.note, picture: item.picture },
    ...(item.visits ?? []).map((visit, index) => ({ key: `again-${index}`, at: visit.at, note: visit.note, picture: visit.picture })),
  ];
}

const ACTIVATE = [{ name: 'activate' as const }];

/** The strip of water a dry card stands in, with the ring afloat on it. */
const STRIP = 70;
const RING_SIZE = 58;
const SKY = 38;

/**
 * A water's card, seen as the drawing Alex liked best saw everything: half
 * under. Above the line it is dry: grey sky, pale stone, slate lettering, and
 * a strip of the water waiting at its foot with the ring afloat on it. Hold
 * the ring and the water comes up over the card as it comes up over the
 * chart; a water that has been swum stays under, in its own colour, with the
 * light coming down through it.
 */
export function Card(props: CardProps) {
  const { item, words, colour, region, isNext, picked, canShortlist, offMap, diving, nudged, maxHeight, onDive, onHoldStart, onHoldEnd, onUndo, onOpen, onFlag, onMakeNext, onAgain, onClose, onLayout } = props;
  // In larger letters the line on the sky takes two, and the sky is deeper by as much.
  const larger = useWindowDimensions().fontScale > 1;
  const sky = larger ? SKY + 18 : SKY;
  const [bodyHeight, setBodyHeight] = useState(0);
  const held = useRef(false);
  // The finger that held the ring is still down when the card turns over: in a
  // browser its letting go can land as a press on whatever is now under it.
  const heldAt = useRef(0);
  const afterHold = (act: () => void) => () => {
    if (Date.now() - heldAt.current > 2600) act();
  };
  const [width, setWidth] = useState(0);
  const measure = (event: LayoutChangeEvent) => {
    setWidth(Math.round(event.nativeEvent.layout.width));
    onLayout?.(event.nativeEvent.layout.height);
  };
  const done = item.status === 'done';
  const short = !done && canShortlist && !!item.shortlisted;
  const calls = callsOf(item);
  const kind = words.home ? kindName(item.facts?.kind) : '';
  const kicker = picked
    ? words.picked
    : [kind, words.home ? sizeOf(item.facts?.areaKm2) : '', item.subtitle, region].filter(Boolean).join('  ·  ') || (done ? words.Done : words.Todo);
  // What the ring has come up in is news; a card that was asked for is not.
  const Kicker = picked ? LiveText : Text;
  const temp = words.home && typeof item.facts?.tempC === 'number' ? item.facts.tempC : null;
  const top = isPale(colour) ? deepOf(colour, 0.34) : deepOf(colour, 0.08);
  const under = { top, middle: deepOf(colour, 0.42), bottom: deepOf(colour, 0.7) };

  const rise = useAnimatedStyle(() => {
    const t = diving ? diving.get() : 0;
    return { height: STRIP - 8 + (Math.max(bodyHeight, STRIP) - STRIP + 12) * t };
  });
  const crest = useAnimatedStyle(() => {
    const t = diving ? diving.get() : 0;
    return { bottom: STRIP - 12 + (Math.max(bodyHeight, STRIP) - STRIP + 12) * t };
  });
  const afloat = useAnimatedStyle(() => {
    const t = diving ? diving.get() : 0;
    return {
      bottom: STRIP - 8 - RING_SIZE / 2 + (Math.max(bodyHeight, STRIP) - STRIP + 12) * t,
      transform: [{ rotate: `${-5 + Math.sin(t * 9) * 7}deg` }, { translateY: Math.sin(t * 14) * 3 }],
    };
  });

  const title = (wet: boolean) => (
    <View style={styles.top}>
      <View style={styles.titles}>
        <Text
          accessibilityRole={wet === done ? 'header' : undefined}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={PAINTED}
          style={[styles.title, wet ? styles.titleWet : null]}>
          {item.title}
        </Text>
        <Text numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={[styles.state, wet ? { color: WET.sand } : null]}>
          {(done
            ? [words.been(dayMonthYear(item.doneAt)), calls.length > 1 ? words.times(calls.length) : ''].filter(Boolean).join('  ·  ')
            : offMap
              ? words.offMap
              : isNext
                ? 'Next up'
                : short
                  ? 'On the shortlist'
                  : `Not ${words.done} yet`
          ).toUpperCase()}
        </Text>
      </View>
      {temp !== null ? (
        <View style={styles.temp} accessible accessibilityLabel={`${temp} degrees, typical for the season`}>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.tempText, wet ? { color: WET.cream } : null]}>
            {temp}
            <Text maxFontSizeMultiplier={PAINTED} style={styles.tempUnit}>°C</Text>
          </Text>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.tempNote, wet ? { color: WET.sand } : null]}>
            TYPICAL
          </Text>
        </View>
      ) : done && item.score !== undefined ? (
        <View style={styles.score} accessible accessibilityLabel={`Scored ${score(item.score)} out of ten`}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.scoreText}>
            {score(item.score)}
          </Text>
        </View>
      ) : null}
    </View>
  );

  /** A water still to do, above the line (`wet` false) or the same thing as the water comes over it. */
  const dryFace = (wet: boolean) => (
    <View pointerEvents={wet ? 'none' : 'auto'} aria-hidden={wet} importantForAccessibility={wet ? 'no-hide-descendants' : 'auto'} style={styles.face}>
      {title(wet)}
      {words.honest ? (
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.honest, wet ? { color: WET.sand } : null]}>
          {words.honest}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        {canShortlist ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={short ? `Take ${item.title} off the shortlist` : `Put ${item.title} on the shortlist`}
            aria-pressed={short}
            onPress={() => {
              haptic.step();
              onFlag();
            }}
            style={({ pressed }) => [styles.flag, { borderColor: short ? RING.red : wet ? WET.rule : DRY.faint, opacity: pressed ? 0.55 : 1 }]}>
            <BuoyMark on={short} ink={wet ? WET.quiet : DRY.quiet} />
          </Pressable>
        ) : null}
        {picked ? (
          <LineButton wet={wet} label={words.pickAgain} onPress={onAgain} style={styles.grow} />
        ) : isNext ? (
          <View style={[styles.isNext, styles.grow]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.isNextText}>
              this one’s next!
            </Text>
          </View>
        ) : (
          <LineButton wet={wet} label={width > 0 && width < 330 ? 'Next up' : 'Make it next'} accessibilityLabel={`Make ${item.title} next`} onPress={onMakeNext} style={styles.grow} />
        )}
        <LineButton wet={wet} quiet label="Open" onPress={onOpen} hint="Opens it: a date, a note, a picture" />
      </View>
      <View style={styles.stripRoom} />
    </View>
  );

  const pictures = calls.flatMap((call) => (call.picture ? [call.picture] : []));
  return (
    <View onLayout={measure} style={[styles.card, { maxHeight }]}>
      <View style={[styles.sky, { height: sky }]}>
        <Kicker numberOfLines={larger ? 2 : 1} maxFontSizeMultiplier={PAINTED} {...(picked ? { says: `${words.picked} ${item.title}` } : null)} style={[styles.kicker, picked && { color: RING.redDeep }]}>
          {kicker.toUpperCase()}
        </Kicker>
      </View>

      {done ? (
        <View style={styles.under}>
          <Depths {...under} />
          <Shafts />
          <ScrollView style={styles.scroll} contentContainerStyle={styles.wetInside} showsVerticalScrollIndicator={false}>
            {title(true)}
            {calls.length === 1 && item.note ? (
              <Text maxFontSizeMultiplier={PAINTED} style={styles.note}>
                “{item.note}”
              </Text>
            ) : null}
            {pictures.length > 0 && calls.length === 1 ? (
              <View style={styles.prints}>
                {pictures.map((picture, index) => (
                  <Print key={picture.id} picture={picture} size={72} tilt={index % 2 ? 2.5 : -2} label={`A picture of ${item.title}. Open it`} onPress={onOpen} />
                ))}
              </View>
            ) : null}
            {calls.length > 1 ? (
              <View style={styles.calls}>
                {calls.map((call, index) => (
                  <View key={call.key} style={styles.call}>
                    <View style={styles.callRail}>
                      {index < calls.length - 1 ? <View style={styles.callRope} /> : null}
                      <FloatMark state="done" colour={colour} size={22} />
                    </View>
                    <View style={styles.callWords}>
                      <Text maxFontSizeMultiplier={PAINTED} style={styles.callWhen}>
                        {(dayMonthYear(call.at) || 'Some time or other').toUpperCase()}
                        {index === 0 ? '  ·  FIRST TIME IN' : ''}
                      </Text>
                      {call.note ? (
                        <Text maxFontSizeMultiplier={PAINTED} style={styles.callNote}>
                          “{call.note}”
                        </Text>
                      ) : null}
                    </View>
                    {call.picture ? <Print picture={call.picture} size={46} tilt={index % 2 ? 3 : -3} label={`A picture of ${item.title}. Open it`} onPress={onOpen} /> : null}
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.buttons}>
              <LineButton wet label={words.again} onPress={afterHold(onOpen)} icon={<IconPhotoPlus size={17} color={WET.cream} strokeWidth={2} />} hint="Opens it: add a picture, a note, or another time" style={styles.grow} />
              <LineButton wet quiet label="Undo" onPress={afterHold(onUndo)} icon={<IconArrowBackUp size={16} color={WET.sand} strokeWidth={1.8} />} hint={`Lets it drain: not ${words.done} after all`} />
            </View>
          </ScrollView>
          <View pointerEvents="none" style={styles.line}>
            <Waves width={width} colour={top} height={12} />
          </View>
        </View>
      ) : (
        <View onLayout={(event) => setBodyHeight(Math.round(event.nativeEvent.layout.height))} style={styles.dry}>
          {dryFace(false)}
          {/* The water, and under it the same card as it looks once it is in. */}
          <Animated.View pointerEvents="none" style={[styles.water, rise]}>
            <Depths {...under} />
            <Shafts />
            <View style={[styles.sunk, { height: bodyHeight }]}>{dryFace(true)}</View>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.crest, crest]}>
            <Waves width={width} colour={top} height={12} />
          </Animated.View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${words.dive}: ${item.title}`}
            accessibilityHint={words.diveHint}
            accessibilityActions={ACTIVATE}
            onAccessibilityAction={onDive}
            onPressIn={() => {
              held.current = true;
              heldAt.current = Date.now();
              onHoldStart();
            }}
            onPressOut={onHoldEnd}
            onPress={() => {
              // Pressed without ever being touched: a screen reader. It cannot hold, so it need not.
              if (!held.current) onDive();
              held.current = false;
            }}
            style={styles.strip}>
            {({ pressed }) => (
              <Animated.View style={styles.ask}>
                <View style={{ opacity: pressed ? 0.65 : 1 }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PAINTED} style={styles.askText}>
                  {diving ? words.diving : nudged ? words.diveShort : words.dive}
                </Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PAINTED} style={styles.askHint}>
                  {words.diveHint.toUpperCase()}
                </Text>
                </View>
              </Animated.View>
            )}
          </Pressable>
          <Animated.View pointerEvents="none" style={[styles.ring, afloat]}>
            <Lifebuoy size={RING_SIZE} under={0.5} water={top} id={`dry-${item.id}`} />
          </Animated.View>
        </View>
      )}

      {done ? (
        <View pointerEvents="none" style={[styles.bob, { top: sky + 4 - 20 }]}>
          <Lifebuoy size={40} under={0.5} water={top} id={`done-${item.id}`} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Put ${item.title} away`}
        onPress={() => {
          haptic.tap();
          onClose();
        }}
        style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
        <IconX size={19} color={DRY.soft} strokeWidth={1.9} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: '#E7DFD3',
    borderWidth: 1,
    borderColor: DRY.coast,
    boxShadow: '2.5px 5px 0px rgba(40,50,62,0.22), 5px 12px 22px rgba(40,50,62,0.3)',
  },
  sky: { paddingLeft: 16, paddingRight: 46, justifyContent: 'center', backgroundColor: DRY.skyHigh, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(60,70,84,0.3)' },
  kicker: { fontFamily: font.barlow.bold, fontSize: 12, lineHeight: 15, letterSpacing: 1.9, color: DRY.soft },
  close: { position: 'absolute', right: 0, top: -3, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dry: { backgroundColor: '#E7DFD3' },
  face: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  titles: { flex: 1, gap: 3 },
  title: { fontFamily: font.cormorant.boldItalic, fontSize: 36, lineHeight: 37, color: DRY.ink, paddingRight: 6 },
  titleWet: { color: WET.cream, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  state: { fontFamily: font.barlow.semibold, fontSize: 12.5, lineHeight: 16, letterSpacing: 1.4, color: DRY.quiet },
  temp: { alignItems: 'flex-end' },
  tempText: { fontFamily: font.barlow.medium, fontSize: 46, lineHeight: 46, color: DRY.ink, letterSpacing: -0.4 },
  tempUnit: { fontFamily: font.barlow.semibold, fontSize: 17, lineHeight: 30 },
  tempNote: { fontFamily: font.barlow.semibold, fontSize: 10.5, lineHeight: 12, letterSpacing: 1.6, color: DRY.quiet, marginTop: -2 },
  score: { minWidth: 46, height: 46, borderRadius: 23, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: WET.cream, backgroundColor: 'rgba(4,16,20,0.25)' },
  scoreText: { fontFamily: font.barlow.bold, fontSize: 19, lineHeight: 23, color: WET.cream },
  honest: { fontFamily: font.cormorant.semiboldItalic, fontSize: 14, lineHeight: 16.5, color: DRY.quiet },
  buttons: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  grow: { flex: 1 },
  flag: { width: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1.4, borderRadius: 22 },
  isNext: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  isNextText: { fontFamily: font.caveat.semibold, fontSize: 23, lineHeight: 27, color: RING.red, transform: [{ rotate: '-3deg' }], paddingHorizontal: 5 },
  stripRoom: { height: STRIP + 16 },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  sunk: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  crest: { position: 'absolute', left: -12, right: 0, height: 12, overflow: 'hidden' },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0, height: STRIP + 14, justifyContent: 'flex-end', cursor: 'pointer' },
  ask: { height: STRIP - 10, marginLeft: 16 + RING_SIZE + 12, marginRight: 14, justifyContent: 'center' },
  askText: { fontFamily: font.cormorant.boldItalic, fontSize: 22, lineHeight: 25, color: WET.cream, paddingRight: 4 },
  askHint: { fontFamily: font.barlow.semibold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.3, color: WET.sand },
  ring: { position: 'absolute', left: 14, width: RING_SIZE, height: RING_SIZE },
  under: { flexShrink: 1, overflow: 'hidden', paddingTop: 8 },
  line: { position: 'absolute', left: -12, right: 0, top: -4, height: 12, overflow: 'hidden' },
  bob: { position: 'absolute', right: 52, transform: [{ rotate: '8deg' }] },
  scroll: { flexGrow: 0 },
  wetInside: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, gap: 10 },
  note: { fontFamily: font.caveat.semibold, fontSize: 22, lineHeight: 26, color: WET.cream, paddingRight: 5 },
  prints: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingVertical: 4, paddingLeft: 4 },
  calls: { paddingTop: 2 },
  call: { flexDirection: 'row', gap: 8, minHeight: 44 },
  callRail: { width: 22, alignItems: 'center' },
  callRope: { position: 'absolute', top: 11, bottom: -11, width: 2, borderLeftWidth: 2, borderLeftColor: 'rgba(233,223,203,0.4)', borderStyle: 'dashed' },
  callWords: { flex: 1, paddingBottom: 10, paddingTop: 2 },
  callWhen: { fontFamily: font.barlow.semibold, fontSize: 12, lineHeight: 17, letterSpacing: 1.3, color: WET.sand },
  callNote: { fontFamily: font.caveat.semibold, fontSize: 20, lineHeight: 23, color: WET.cream, paddingRight: 5 },
});
