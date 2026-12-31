import { LinearGradient } from 'expo-linear-gradient';
import { memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { dayMonth } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { CardFrame, Plate, Projector, SwelledRule, Upward } from './Drawn';
import type { CreditsLayout } from './layout';
import { C } from './palette';
import { evenText, face, fitLabel, fitName, leading, setAside, type Fitted } from './type';
import type { Wording } from './wording';

/** How long the card is held for before the credits roll. */
const HOLD_MS = 760;
const TRACK = 0.05;
const PLATE = 48;
const plateHeight = (scale: number) => Math.round(PLATE * scale);
/** The line over the name: "Tonight’s feature presentation". */
const topLine = (words: Wording, width: number, scale: number) => fitLabel(words.top, width - 84, 12 * scale, 0.18, scale);

/** The plate clears the fans in the corners: between them, or on a narrow card above them. */
const plateAt = (width: number) => (width < 330 ? { side: 24, up: 42 } : { side: 38, up: 28 });

export interface CardFit { name: Fitted; asideLines: number; aside: string; asideSize: number; height: number }

/** The card's own setting, and so how tall it must be. */
export function fitCard(item: ItemView | null, width: number, layout: CreditsLayout, words: Wording): CardFit {
  const room = width - 56;
  const { type, scale } = layout;
  if (!item) return { name: { size: 26 * scale, lines: 1, text: '' }, asideLines: 3, aside: '', asideSize: 16 * scale, height: Math.round(272 * scale) };
  const name = fitName(item.title, room, Math.round(type.card), 15, 5, TRACK);
  const due = item.dueOn ? `${item.due === 'overdue' ? 'was due' : 'by'} ${dayMonth(item.dueOn)}` : '';
  const aside = setAside([...words.cardAside(item), due], room, 16 * scale);
  const asideLines = Math.min(4, aside.lines);
  const height = 24 + topLine(words, width, scale).lines * 18 * scale + 10 + name.lines * leading(name.size) + 8 + 12 + 8 + asideLines * 21 * scale + 16 + plateHeight(scale) + plateAt(width).up;
  return { name, asideLines, aside: aside.text, asideSize: aside.size, height: Math.round(height) };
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
  const fit = fitCard(item, width, layout, words);
  const top = topLine(words, width, scale);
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
  const plate = plateAt(width);
  const plateW = width - plate.side * 2;

  return (
    <Animated.View entering={FadeIn.duration(reduced ? 120 : 520)} style={{ width, height, opacity: gone ? 0 : 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[words.top, item.title, fit.aside, item.picture ? 'has a picture' : ''].filter(Boolean).join(', ')}
        accessibilityHint={`Opens its card. Hold to roll the credits: ${words.done}`}
        onPressIn={press}
        onPressOut={release}
        onPress={() => {
          if (Date.now() - since.current < 420) onOpen(item);
        }}
        style={[styles.card, styles.pressable, { width, height }]}>
        {photo && !tall ? (
          <View style={styles.still}>
            <Art art={photo} width={width - 13} height={height - 13} />
            <LinearGradient colors={['rgba(8,7,5,0.8)', 'rgba(8,7,5,0.74)', 'rgba(8,7,5,0.88)']} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        <CardFrame width={width} height={height} />
        <Animated.View style={[styles.inside, { width: width - 56 }, rising]}>
          {tall ? (
            <View style={styles.above}>
              {photo ? <View style={styles.print}><Art art={photo} width={width - 90} height={Math.round((width - 90) / 1.85)} /></View> : art ? null : <Projector width={Math.min(196, width * 0.68)} />}
            </View>
          ) : null}
          <Text style={[styles.label, { fontSize: top.size, lineHeight: 18 * scale }]} numberOfLines={top.lines} adjustsFontSizeToFit allowFontScaling={false}>
            {top.text}
          </Text>
          <View ref={name} collapsable={false} style={styles.nameBox}>
            <Text style={[styles.name, { fontSize: fit.name.size, lineHeight: leading(fit.name.size), letterSpacing: fit.name.size * TRACK }]} numberOfLines={fit.name.cut} allowFontScaling={false}>
              {fit.name.text}
            </Text>
          </View>
          <SwelledRule width={Math.min(168, width * 0.46)} />
          {fit.aside ? (
            <Text style={[styles.aside, { fontSize: fit.asideSize, lineHeight: 21 * scale, marginTop: 8 }]} numberOfLines={fit.asideLines} allowFontScaling={false}>
              {fit.aside}
            </Text>
          ) : null}
        </Animated.View>
        <View style={{ height: plateHeight(scale) + plate.up - 8 }} />
      </Pressable>
      {/* Beside the card's own button and not inside it: a screen reader needs to find both. */}
      <View style={[styles.plate, { bottom: plate.up, left: plate.side }]}>
        <PlateButton label={words.roll} says={words.rollLabel(item)} width={plateW} scale={scale} icon onPress={roll}>
          <Animated.View style={[styles.fill, filling]} />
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

export function PlateButton({ label, says, width, scale, icon, onPress, children }: {
  label: string; says?: string; width: number; scale: number; icon?: boolean; onPress(): void; children?: React.ReactNode;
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
      <Plate width={width} height={height} look="gold" />
      {icon ? <View><Upward /></View> : null}
      <PlateWords label={label} width={width - (icon ? 56 : 34)} size={13.5} scale={scale} color={C.lit} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  // Held down, it must not be taken for text being selected (a browser's own idea).
  pressable: { userSelect: 'none' } as ViewStyle,
  still: { position: 'absolute', left: 6.5, top: 6.5, right: 6.5, bottom: 6.5, overflow: 'hidden' },
  above: { marginBottom: 30 },
  print: { padding: 3, borderWidth: 0.8, borderColor: 'rgba(246,241,226,0.55)' },
  inside: { alignItems: 'center' },
  label: { fontFamily: face.role, color: C.gold, letterSpacing: 1.95, textAlign: 'center' },
  nameBox: { alignSelf: 'stretch', marginTop: 10, marginBottom: 8 },
  // The room round it is for its glow, which the edge of the text would cut.
  name: { padding: 22, margin: -22, fontFamily: face.name, color: C.lamp, textAlign: 'center', textShadowColor: 'rgba(255,244,214,0.42)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  script: { fontFamily: face.script, color: C.lamp, textAlign: 'center', paddingHorizontal: 14, textShadowColor: 'rgba(255,244,214,0.42)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  aside: { fontFamily: face.aside, color: C.soft, textAlign: 'center' },
  plate: { position: 'absolute' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 12 },
  clip: { position: 'absolute', left: 6, right: 6, top: 3, bottom: 3, overflow: 'hidden' },
  fill: { flex: 1, backgroundColor: 'rgba(242,201,107,0.34)', transformOrigin: 'left' },
  buttonText: { fontFamily: face.name, textAlign: 'center', flexShrink: 1 },
});
