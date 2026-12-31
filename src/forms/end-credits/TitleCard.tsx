import { memo, use, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { haptic } from '../shared/haptics';
import { RealArt, useHasArt } from '../shared/RealArt';
import { dueText } from './bill';
import { CutCard } from './CutCard';
import { FilmList } from './Credit';
import { CardFrame, Plate, Projector, SwelledRule, Upward } from './Drawn';
import type { CreditsLayout } from './layout';
import { lookOf } from './looks';
import { C } from './palette';
import { evenText, face, fitLabel, fitName, lettering, type Fitted } from './type';
import type { Wording } from './wording';

/** How long the card is held for before the credits roll. */
const HOLD_MS = 760;
const PLATE = 48;
const plateHeight = (scale: number) => Math.round(PLATE * scale);
/** The line over the name: "Tonight’s feature presentation". */
const topLine = (words: Wording, width: number, scale: number, taken = 0) => fitLabel(words.top, width - 84 - taken, 12 * scale, 0.18, scale);

/** The plate clears the fans in the corners: between them, or on a narrow card above them. */
const plateAt = (width: number) => (width < 330 ? { side: 24, up: 42 } : { side: 38, up: 28 });

/** Between the poster and what is beside it. */
const BESIDE = 12;

/** The height of the card with nothing on the bill, and of one with a name on it as that is set. */
export function fitCard(item: ItemView | null, width: number, layout: CreditsLayout, words: Wording, art = false): { name: Fitted | null; due: string; height: number; poster: number } {
  const { type, scale } = layout;
  if (!item) return { name: null, due: '', height: Math.round(272 * scale), poster: 0 };
  const due = dueText(item);
  const rest = 24 + topLine(words, width, scale).lines * 18 * scale + 12 + 10 + 12 + (due ? 6 + 21 * scale : 0) + 16 + plateHeight(scale) + plateAt(width).up;
  // Where the card is in the roll, its poster stands beside the name; where it has a height of its own, above it.
  let poster = art && !layout.card ? Math.round(Math.min(76, width * 0.21)) : 0;
  const set = (max: number) => fitName(item.title, width - 56 - (poster ? poster + BESIDE : 0), max, 14, 5, lookOf(item).face);
  let name = set(type.card);
  // Beside the roll the card has a height of its own, and a long name has to go into it.
  for (let max = type.card; layout.card && max > 14 && rest + name.lines * name.lead > layout.card.h; max *= 0.94) name = set(max);
  // No taller than what is beside it, so that no name further down the roll is pushed out of view.
  if (poster) poster = Math.min(poster, Math.floor((topLine(words, width, scale, poster + BESIDE).lines * 18 * scale + 12 + name.lines * name.lead + 22) / 1.5));
  return { name, due, poster, height: Math.round(rest + name.lines * name.lead) };
}

export interface TitleCardProps {
  item: ItemView | null;
  width: number;
  height: number;
  layout: CreditsLayout;
  words: Wording;
  /** Nothing on the list at all, as against all of it done. */
  empty: boolean;
  gone: boolean;
  onRoll(item: ItemView, from: ViewInstance | null): void;
  onOpen(item: ItemView): void;
  onAdd(): void;
}

/** Tonight's title card. Hold it and the credits begin to roll; let go early and they run back. */
export const TitleCard = memo(function TitleCard(props: TitleCardProps) {
  const { item, width, height, layout, words, empty, onAdd } = props;
  if (item) return <Tonight key={item.id} {...props} item={item} />;
  const { scale } = layout;
  const [title, text] = empty ? words.nothing : ['The End', words.allDone];
  return (
    <View style={[styles.card, { width, height }]}>
      <CardFrame width={width} height={height} />
      <Text allowFontScaling={false} style={empty ? [styles.name, { fontSize: 28 * scale, lineHeight: 38 * scale }] : [styles.script, { fontSize: 56 * scale, lineHeight: 72 * scale }]}>{title}</Text>
      <SwelledRule width={128} />
      <Text allowFontScaling={false} style={[styles.aside, { fontSize: 16 * scale, lineHeight: 21 * scale, marginTop: 8, marginBottom: 16 }]}>{evenText(text, width - 56, 16 * scale)}</Text>
      <PlateButton label={empty ? words.addFirst : words.add} width={width - 76} scale={scale} onPress={onAdd} />
    </View>
  );
});

function Tonight({ item, width, height, layout, words, gone, onRoll, onOpen }: TitleCardProps & { item: ItemView }) {
  const { scale } = layout;
  const collection = use(FilmList);
  const has = useHasArt(collection, item);
  const fit = fitCard(item, width, layout, words, has);
  const look = lookOf(item);
  const top = topLine(words, width, scale, fit.poster ? fit.poster + BESIDE : 0);
  const art = useArtwork(item);
  const reduced = useReducedMotion();
  const name = useRef<ViewInstance>(null);
  const hold = useSharedValue(0);
  const since = useRef(0);

  const roll = () => onRoll(item, name.current);
  const press = () => {
    since.current = Date.now();
    hold.set(withDelay(170, withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (finished) => {
      if (!finished) return;
      hold.set(withTiming(0, { duration: 240 }));
      scheduleOnRN(roll);
    })));
  };
  const release = () => hold.set(withTiming(0, { duration: 200 }));

  const rising = useAnimatedStyle(() => {
    const at = hold.get();
    return { opacity: 1 - at * 0.45, transform: [{ translateY: reduced ? 0 : -34 * at * at }] };
  });
  const filling = useAnimatedStyle(() => ({ transform: [{ scaleX: hold.get() }] }));
  const photo = art && art !== 'waiting' ? art : null;
  // On a card with room to spare: a still from the evening, or the machine that will show it.
  const tall = height - fit.height > 150;
  const above = has && tall && !fit.poster ? Math.min(height - fit.height - 30, 300) : 0;
  const inside = width - 56 - (fit.poster ? fit.poster + BESIDE : 0);
  const sheet = (w: number) => (
    <RealArt collection={collection} item={item} width={w} height={Math.round(w * 1.5)} fit="cover" fallback={<View style={[styles.sheetBlank, { width: w, height: Math.round(w * 1.5), borderColor: look.ink }]} />} />
  );
  const plate = plateAt(width);
  const plateW = width - plate.side * 2;

  return (
    <Animated.View entering={FadeIn.duration(reduced ? 120 : 520)} style={{ width, height, opacity: gone ? 0 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[words.top, item.title, ...words.about(item), fit.due, item.picture ? 'has a picture' : ''].filter(Boolean).join(', ')}
        accessibilityHint={`Opens its card. Hold to roll the credits: ${words.done}`}
        onPressIn={press}
        onPressOut={release}
        onPress={() => {
          if (Date.now() - since.current < 420) onOpen(item);
        }}
        style={[styles.card, styles.pressable, { width, height }]}>
        <CutCard look={look} width={width} height={height} bordered />
        {/* Printed in the card's own colour, so that the lettering reads on it as it does on the paper. */}
        {photo && !tall ? (
          <View style={styles.still}>
            <Art art={photo} width={width - 13} height={height - 13} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: look.ground, opacity: 0.9 }]} />
          </View>
        ) : null}
        <CardFrame width={width} height={height} line={look.ink} corner={look.ink} inset={5} />
        <Animated.View style={[styles.inside, { width: width - 56 }, fit.poster ? styles.beside : null, rising]}>
          {fit.poster ? <View style={[styles.print, { borderColor: look.ink }]}>{sheet(fit.poster - 8)}</View> : null}
          <View style={[styles.inside, { width: inside }]}>
          {above ? (
            <View style={styles.above}><View style={[styles.print, { borderColor: look.ink }]}>{sheet(Math.round(Math.min(width - 90, above / 1.5)))}</View></View>
          ) : tall ? (
            <View style={styles.above}>
              {photo ? <View style={[styles.print, { borderColor: look.ink }]}><Art art={photo} width={width - 90} height={Math.round((width - 90) / 1.85)} /></View> : art ? null : <Projector width={Math.min(196, width * 0.68)} color={look.ink} body={look.ground} />}
            </View>
          ) : null}
          <Text style={[styles.label, { color: look.ink, fontSize: top.size, lineHeight: 18 * scale }]} numberOfLines={top.lines} adjustsFontSizeToFit allowFontScaling={false}>
            {top.text}
          </Text>
          <View ref={name} collapsable={false} style={styles.nameBox}>
            {fit.name ? <Text style={[lettering(fit.name), styles.centred, { color: look.ink }]} numberOfLines={fit.name.cut} allowFontScaling={false}>{fit.name.text}</Text> : null}
          </View>
          <SwelledRule width={Math.min(168, width * 0.46)} color={look.ink} />
          {fit.due ? <Text style={[styles.aside, { color: look.ink, fontSize: 16 * scale, lineHeight: 21 * scale, marginTop: 6 }]} allowFontScaling={false}>{fit.due}</Text> : null}
          </View>
        </Animated.View>
        <View style={{ height: plateHeight(scale) + plate.up - 8 }} />
      </Pressable>
      {/* Beside the card's own button and not inside it: a screen reader needs to find both. */}
      <View style={[styles.plate, { bottom: plate.up, left: plate.side }]}>
        <PlateButton label={words.roll} says={words.rollLabel(item)} width={plateW} scale={scale} color={look.ink} icon onPress={roll}>
          <Animated.View style={[styles.fill, { backgroundColor: look.ink }, filling]} />
        </PlateButton>
      </View>
    </Animated.View>
  );
}

/** The lettering of a plate: tracked in proportion, so that a smaller one is not all gaps. */
const TRACKED = 0.11;

export function PlateWords({ label, width, size, scale, color }: { label: string; width: number; size: number; scale: number; color: string }) {
  const set = fitLabel(label, width, size * scale, TRACKED, scale);
  return (
    <Text
      numberOfLines={set.lines}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      allowFontScaling={false}
      style={[styles.buttonText, { color, fontSize: set.size, letterSpacing: set.size * TRACKED }, set.lines > 1 && { lineHeight: set.size * 1.2 }]}>
      {set.text}
    </Text>
  );
}

export function PlateButton({ label, says, width, scale, color, icon, onPress, children }: {
  label: string; says?: string; width: number; scale: number; color?: string; icon?: boolean; onPress(): void; children?: React.ReactNode;
}) {
  const height = plateHeight(scale);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.button, { width, height, opacity: pressed ? 0.65 : 1 }]}>
      <View style={styles.clip}>{children}</View>
      <Plate width={width} height={height} look="line" color={color} />
      {icon ? <View><Upward color={color} /></View> : null}
      <PlateWords label={label} width={width - (icon ? 56 : 34)} size={13.5} scale={scale} color={color ?? C.lit} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  // Held down, it must not be taken for text being selected (a browser's own idea).
  pressable: { userSelect: 'none' } as ViewStyle,
  still: { position: 'absolute', left: 6.5, top: 6.5, right: 6.5, bottom: 6.5, overflow: 'hidden' },
  above: { marginBottom: 30 },
  beside: { flexDirection: 'row', gap: BESIDE },
  sheetBlank: { borderWidth: 0.8, opacity: 0.4 },
  print: { padding: 3, borderWidth: 0.8 },
  inside: { alignItems: 'center' },
  label: { fontFamily: face.role, color: C.gold, letterSpacing: 1.95, textAlign: 'center' },
  nameBox: { alignSelf: 'stretch', marginTop: 12, marginBottom: 10 },
  centred: { textAlign: 'center', paddingLeft: 6, marginLeft: -6 },
  // The room round it is for its glow, which the edge of the text would cut.
  name: { padding: 22, margin: -22, fontFamily: face.name, color: C.lamp, textAlign: 'center', textShadowColor: 'rgba(255,244,214,0.42)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  script: { fontFamily: face.script, color: C.lamp, textAlign: 'center', paddingHorizontal: 14, textShadowColor: 'rgba(255,244,214,0.42)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  aside: { fontFamily: face.aside, color: C.soft, textAlign: 'center' },
  plate: { position: 'absolute' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 12 },
  clip: { position: 'absolute', left: 6, right: 6, top: 3, bottom: 3, overflow: 'hidden' },
  fill: { flex: 1, opacity: 0.3, transformOrigin: 'left' },
  buttonText: { fontFamily: face.name, textAlign: 'center', flexShrink: 1 },
});
