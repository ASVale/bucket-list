import IconArrowBackUp from '@tabler/icons-react-native/IconArrowBackUp';
import IconFlag from '@tabler/icons-react-native/IconFlag';
import IconFlagFilled from '@tabler/icons-react-native/IconFlagFilled';
import IconPhotoPlus from '@tabler/icons-react-native/IconPhotoPlus';
import IconX from '@tabler/icons-react-native/IconX';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemPicture, ItemView } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { Outline, type Shape } from './Outline';
import { POSTER } from './palette';
import { Bead, CoinArt, LeafButton, LineButton } from './parts';
import type { PosterWords } from './wording';

export interface CardProps {
  item: ItemView;
  words: PosterWords;
  /** Its outline on the poster, where it has one. */
  shape: Shape | null;
  colour: string;
  isNext: boolean;
  /** The coin has just come down on it. */
  picked: boolean;
  /** Whether the list keeps a shortlist apart from the rest. */
  canShortlist: boolean;
  /** Not drawn anywhere on the poster. */
  offMap: boolean;
  /** The leaf is coming off it now. */
  rubbing: boolean;
  /** The most room it may take, top to bottom. */
  maxHeight: number;
  onRub(): void;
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

/** Every time they went, the first time first. */
function callsOf(item: ItemView): Call[] {
  if (item.status !== 'done') return [];
  return [
    { key: 'first', at: item.doneAt, note: item.note, picture: item.picture },
    ...(item.visits ?? []).map((visit, index) => ({ key: `again-${index}`, at: visit.at, note: visit.note, picture: visit.picture })),
  ];
}

/**
 * A country's card: the label that is tied to it on the poster. What it is,
 * when, how it was, the pictures, every time they went back, and what can be
 * done about it.
 */
export function Card(props: CardProps) {
  const { item, words, shape, colour, isNext, picked, canShortlist, offMap, rubbing, maxHeight, onRub, onUndo, onOpen, onFlag, onMakeNext, onAgain, onClose, onLayout } = props;
  const larger = useWindowDimensions().fontScale > 1;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((was) => (was.width === Math.round(width) && was.height === Math.round(height) ? was : { width: Math.round(width), height: Math.round(height) }));
    onLayout?.(height);
  };
  const done = item.status === 'done';
  const short = !done && canShortlist && !!item.shortlisted;
  const calls = callsOf(item);
  const state = done ? words.Done : isNext ? 'Next up' : short ? 'On the shortlist' : words.Todo;
  const kicker = state.toUpperCase();
  const under = done
    ? [item.group, words.been(dayMonthYear(item.doneAt)), calls.length > 1 ? words.times(calls.length) : ''].filter(Boolean).join('  ·  ')
    : offMap
      ? words.offMap
      : (item.group ?? '');
  const pictures = calls.flatMap((call) => (call.picture ? [call.picture] : []));

  return (
    <View onLayout={measure} style={[styles.card, { maxHeight }]}>
      <Frame width={size.width} height={size.height} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.inside} showsVerticalScrollIndicator={false}>
        {picked ? (
          <LiveView says={`${words.tossed} ${item.title}`} style={styles.said}>
            <CoinArt size={22} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.saidText}>
              {words.tossed}
            </Text>
          </LiveView>
        ) : null}
        <View style={styles.top}>
          <View style={styles.titles}>
            <Text numberOfLines={larger ? 2 : 1} maxFontSizeMultiplier={PAINTED} style={styles.kicker}>
              {kicker}
            </Text>
            <Text accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={PAINTED} style={styles.title}>
              {item.title}
            </Text>
            {under ? (
              <Text numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={styles.when}>
                {under}
              </Text>
            ) : null}
          </View>
          <View style={styles.emblem}>
            {shape ? <Outline shape={shape} size={66} colour={done ? colour : null} /> : <Bead id={item.id} state={done ? 'done' : short ? 'short' : 'todo'} colour={colour} size={44} />}
            {done && item.score !== undefined ? (
              <View style={styles.score} accessible accessibilityLabel={`Scored ${score(item.score)} out of ten`}>
                <Text maxFontSizeMultiplier={PAINTED} style={styles.scoreText}>
                  {score(item.score)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {done && calls.length === 1 && item.note ? (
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
                  <View style={[styles.callDot, { backgroundColor: colour }]} />
                  {index < calls.length - 1 ? <View style={styles.callLine} /> : null}
                </View>
                <View style={styles.callWords}>
                  <Text maxFontSizeMultiplier={PAINTED} style={styles.callWhen}>
                    {(dayMonthYear(call.at) || 'Some time or other').toUpperCase()}
                    {index === 0 ? '  ·  FIRST TIME' : ''}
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

        {done ? (
          <View style={styles.buttons}>
            <LeafButton label={words.again} onPress={onOpen} icon={<IconPhotoPlus size={18} color={POSTER.ink} strokeWidth={2} />} hint="Opens it: add a picture, a note, or another time you went" style={styles.grow} />
            <LineButton quiet label="Undo" onPress={onUndo} icon={<IconArrowBackUp size={16} color={POSTER.soft} strokeWidth={1.8} />} hint={`Puts the leaf back: not ${words.done} after all`} />
          </View>
        ) : (
          <>
            <View style={styles.buttons}>
              <LeafButton label={rubbing ? words.rubbing : words.rub} disabled={rubbing} onPress={onRub} icon={<CoinArt size={24} />} style={styles.grow} />
            </View>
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
                  style={({ pressed }) => [styles.flag, short && styles.flagOn, { opacity: pressed ? 0.55 : 1 }]}>
                  {short ? <IconFlagFilled size={18} color={POSTER.pink} /> : <IconFlag size={18} color={POSTER.goldPale} strokeWidth={1.7} />}
                </Pressable>
              ) : null}
              {picked ? (
                <LineButton label={size.width > 0 && size.width < 330 ? 'Another' : words.tossAgain} accessibilityLabel={words.tossAgain} onPress={onAgain} style={styles.grow} />
              ) : isNext ? (
                <View style={[styles.isNext, styles.grow]}>
                  <Text maxFontSizeMultiplier={PAINTED} style={styles.isNextText}>
                    this one’s next!
                  </Text>
                </View>
              ) : (
                <LineButton label={size.width > 0 && size.width < 330 ? 'Next up' : 'Make it next'} accessibilityLabel={`Make ${item.title} next`} onPress={onMakeNext} style={styles.grow} />
              )}
              <LineButton quiet label="Open" onPress={onOpen} hint="Opens it: a date, a note, a picture" />
            </View>
          </>
        )}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Put ${item.title} away`}
        onPress={() => {
          haptic.tap();
          onClose();
        }}
        style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
        <IconX size={19} color={POSTER.soft} strokeWidth={1.8} />
      </Pressable>
    </View>
  );
}

/** The card's edge: clipped corners and a second fine rule inside the first, as on the poster's own cartouche. */
function Frame({ width, height }: { width: number; height: number }) {
  if (width <= 0 || height <= 0) return null;
  const outline = (inset: number, cut: number) =>
    `M${inset + cut} ${inset}H${width - inset - cut}L${width - inset} ${inset + cut}V${height - inset - cut}L${width - inset - cut} ${height - inset}H${inset + cut}L${inset} ${height - inset - cut}V${inset + cut}Z`;
  return (
    <Svg pointerEvents="none" width={width + 4} height={height + 8} style={styles.frame}>
      <Path d={outline(0.6, 10)} fill="#02050F" opacity={0.22} transform="translate(3 7)" />
      <Path d={outline(0.6, 10)} fill="#02050F" opacity={0.3} transform="translate(1.5 3.5)" />
      <Path d={outline(0.6, 10)} fill={POSTER.card} stroke={POSTER.gold} strokeWidth={1.2} />
      <Path d={outline(4.4, 8)} fill="none" stroke="rgba(232,207,134,0.38)" strokeWidth={0.7} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {},
  frame: { position: 'absolute', left: 0, top: 0 },
  flag: { width: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: POSTER.rule, borderRadius: 2 },
  flagOn: { borderColor: POSTER.pink },
  scroll: { flexGrow: 0 },
  inside: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 16, gap: 10 },
  said: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: -4 },
  saidText: { fontFamily: font.caveat.bold, fontSize: 22, lineHeight: 26, color: POSTER.marker, paddingRight: 5 },
  top: { flexDirection: 'row', gap: 12, paddingRight: 26 },
  titles: { flex: 1, gap: 1 },
  kicker: { fontFamily: font.jost.bold, fontSize: 10.5, lineHeight: 14, letterSpacing: 2, color: POSTER.gold },
  title: { fontFamily: font.jost.bold, fontSize: 28, lineHeight: 32, letterSpacing: -0.2, color: POSTER.cream },
  when: { fontFamily: font.dmMono.medium, fontSize: 11.5, lineHeight: 17, color: POSTER.soft },
  emblem: { width: 66, alignItems: 'center', justifyContent: 'center' },
  score: {
    position: 'absolute',
    right: -8,
    bottom: -6,
    minWidth: 34,
    minHeight: 22,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: POSTER.marker,
    transform: [{ rotate: '-5deg' }],
    boxShadow: '0px 2px 3px rgba(0,0,0,0.5)',
  },
  scoreText: { fontFamily: font.dmMono.medium, fontSize: 13, lineHeight: 17, color: POSTER.ink },
  note: { fontFamily: font.caveat.semibold, fontSize: 21, lineHeight: 25, color: POSTER.cream, paddingRight: 5 },
  prints: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingVertical: 4, paddingLeft: 4 },
  calls: { paddingTop: 2 },
  call: { flexDirection: 'row', gap: 10, minHeight: 44 },
  callRail: { width: 12, alignItems: 'center' },
  callDot: { width: 9, height: 9, borderRadius: 4.5, marginTop: 4, borderWidth: 1, borderColor: '#0B1226' },
  callLine: { flex: 1, width: 1, marginVertical: 3, backgroundColor: POSTER.rule },
  callWords: { flex: 1, paddingBottom: 10 },
  callWhen: { fontFamily: font.dmMono.medium, fontSize: 11, lineHeight: 16, letterSpacing: 0.4, color: POSTER.goldPale },
  callNote: { fontFamily: font.caveat.semibold, fontSize: 19, lineHeight: 22, color: POSTER.cream, paddingRight: 5 },
  buttons: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  grow: { flex: 1 },
  isNext: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  isNextText: { fontFamily: font.caveat.bold, fontSize: 22, lineHeight: 26, color: POSTER.marker, transform: [{ rotate: '-3deg' }], paddingHorizontal: 5 },
  close: { position: 'absolute', right: 2, top: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
