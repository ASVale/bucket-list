import { memo, useMemo, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { numberOf, type Mark } from './cuisine';
import { ink } from './palette';
import { plateSvg } from './pinArt';

/** Small pieces of the dress, shared by the menu, the guest check and the sheets. */

/** A plate from above with a cuisine's rim and letters: the key to the map, a row's bullet. */
export const Plate = memo(function Plate({ mark, size = 30, letters = true }: { mark?: Mark; size?: number; letters?: boolean }) {
  const xml = useMemo(() => plateSvg(mark, letters), [mark, letters]);
  return <SvgXml xml={xml} width={size} height={size} />;
});

/** A loop drawn round a word in biro: once and a bit, as a pen does, and never the same loop twice. */
export function loopPath(width: number, height: number, seed: number): string {
  const [cx, cy, rx, ry] = [width / 2, height / 2, width / 2 - 2, height / 2 - 2];
  const start = -2.5 + ((seed % 9) - 4) * 0.07;
  const points: [number, number][] = [];
  const steps = 18;
  for (let step = 0; step <= steps; step++) {
    const turn = start + (step / steps) * (Math.PI * 2 + 0.55);
    const wobble = 1 + (((seed >>> (step % 13)) & 3) - 1.5) * 0.028 - (step / steps) * 0.07;
    points.push([cx + Math.cos(turn) * rx * wobble, cy + Math.sin(turn) * ry * wobble + Math.sin(turn * 2 + seed) * 0.6]);
  }
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let index = 1; index < points.length - 1; index++) {
    const [x, y] = points[index];
    const [nx, ny] = points[index + 1];
    d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`;
  }
  return d;
}

interface CircledProps {
  text: string;
  /** Ringed in biro. Not ringed, a word is only written. */
  ringed?: boolean;
  onPress?: () => void;
  label?: string;
  /** For something that is chosen or not: read out, and never shown by the ring alone (the ink is heavier too). */
  chosen?: boolean;
  size?: number;
  trailing?: ReactNode;
}

/** A word in biro, with a loop round it when it is ringed. The loop is sized from the word's own length. */
export function Circled({ text, ringed = true, onPress, label, chosen, size = 21, trailing }: CircledProps) {
  // As big as the word comes out, so that the loop goes round all of it.
  const big = size * grown(useWindowDimensions().fontScale, PAINTED);
  const width = Math.max(44, text.length * big * 0.37 + 24 + (trailing ? 18 : 0));
  const height = Math.max(onPress ? 44 : 30, big + 12);
  const loop = useMemo(() => loopPath(width, Math.min(height, big + 16), numberOf(text)), [width, height, big, text]);
  const body = (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      {ringed ? (
        <Svg width={width} height={Math.min(height, big + 16)} style={styles.loop} pointerEvents="none">
          <Path d={loop} stroke={ink.biro} strokeWidth={chosen ? 1.9 : 1.3} strokeLinecap="round" fill={chosen ? `${ink.biro}14` : 'none'} />
        </Svg>
      ) : null}
      <View style={styles.circledRow}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.biro, { fontSize: size, lineHeight: size + 2, color: ringed ? ink.biro : ink.biroPale }]}>
          {text}
        </Text>
        {trailing}
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole={chosen === undefined ? 'button' : 'checkbox'}
      accessibilityLabel={label ?? text}
      aria-checked={chosen}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

interface InkButtonProps {
  label: string;
  onPress(): void;
  /** `block`: printed solid in tomato. `rule`: a ruled box. `quiet`: lettering with a rule under it. */
  kind?: 'block' | 'rule' | 'quiet';
  disabled?: boolean;
  hint?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  spoken?: string;
}

/** A button as a printer would set one: capitals in a ruled box, with the hard shadow of a letterpress block. */
export function InkButton({ label, onPress, kind = 'rule', disabled, hint, icon, style, spoken }: InkButtonProps) {
  const larger = useWindowDimensions().fontScale > 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityHint={hint}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        kind === 'block' && styles.block,
        kind === 'rule' && styles.rule,
        kind === 'quiet' && styles.quiet,
        pressed && styles.down,
        disabled && styles.off,
        style,
      ]}>
      {icon}
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={larger ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.buttonText, larger && styles.wrapped, kind === 'block' && styles.blockText]}>
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

/** The torn-off top of a sheet from a waiter's pad: a row of small teeth where the perforation was. */
export const TornEdge = memo(function TornEdge({ width, colour = ink.card }: { width: number; colour?: string }) {
  const d = useMemo(() => {
    const teeth = Math.max(8, Math.round(width / 9));
    const step = width / teeth;
    let path = 'M0 8';
    for (let tooth = 0; tooth < teeth; tooth++) {
      const high = 1.2 + ((numberOf(`tooth${tooth}`) % 5) * 0.5);
      path += `L${(tooth * step + step / 2).toFixed(1)} ${high.toFixed(1)}L${((tooth + 1) * step).toFixed(1)} 8`;
    }
    return `${path}Z`;
  }, [width]);
  return (
    <Svg width={width} height={8} style={styles.torn} pointerEvents="none">
      <Path d={d} fill={colour} />
    </Svg>
  );
});

/** A thick rule over a thin one, in tomato: the menu's way of ending a heading. */
export function DoubleRule({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} pointerEvents="none">
      <View style={styles.thick} />
      <View style={styles.thin} />
    </View>
  );
}

interface SheetProps {
  /** Small capitals over the title. */
  kicker?: string;
  title: string;
  onClose(): void;
  children: ReactNode;
  width: number;
  height: number;
  /** On an iPad it is a card in the middle of the room; on a phone it comes up from the bottom. */
  wide: boolean;
  bottomInset?: number;
  /** A number in red at the top right, as on a pad of guest checks. */
  serial?: string;
}

/**
 * Something laid over the whole form to be dealt with and put away: a sheet of
 * the menu's card. Closes on its cross, on the dimmed room behind it, and on Escape.
 */
export function Sheet({ kicker, title, onClose, children, width, height, wide, bottomInset = 0, serial }: SheetProps) {
  const reduced = useReducedMotion();
  const modal = useModal(onClose);
  const across = wide ? Math.min(520, width - 64) : width;
  return (
    // The outer layer holds nothing but the sheet, so that whatever looks for "the thing in front" finds only it.
    <View style={[StyleSheet.absoluteFill, styles.over]} pointerEvents="box-none">
      <View {...modal} aria-label={title} style={StyleSheet.absoluteFill}>
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
          <Pressable accessibilityRole="button" accessibilityLabel="Put it away" onPress={onClose} style={[StyleSheet.absoluteFill, styles.scrim]} />
        </Animated.View>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          pointerEvents="box-none"
          style={[StyleSheet.absoluteFill, wide ? styles.middle : styles.bottom]}>
          <Animated.View
            entering={reduced ? FadeIn.duration(120) : SlideInDown.duration(260)}
            exiting={reduced ? FadeOut.duration(100) : SlideOutDown.duration(200)}
            style={[styles.sheet, { width: across, maxHeight: height * (wide ? 0.86 : 0.88) }]}>
            <TornEdge width={across} />
            <View style={styles.sheetHead}>
              <View style={styles.sheetTitles}>
                {kicker ? <Text maxFontSizeMultiplier={PAINTED} style={styles.kicker}>{kicker.toUpperCase()}</Text> : null}
                <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" numberOfLines={2} style={styles.sheetTitle}>
                  {title}
                </Text>
              </View>
              {serial ? <Text maxFontSizeMultiplier={PAINTED} style={styles.serial}>{serial}</Text> : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
                <Svg width={18} height={18} viewBox="0 0 18 18">
                  <Path d="M2.5 3c4 3.6 8.6 8 12.8 12.4M15.6 2.6c-4.2 4-8.6 8.2-13 12.6" stroke={ink.sepia} strokeWidth={1.9} strokeLinecap="round" fill="none" />
                </Svg>
              </Pressable>
            </View>
            <DoubleRule style={styles.sheetRule} />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[styles.sheetBody, { paddingBottom: 22 + (wide ? 0 : bottomInset) }]}
              showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

/** A paragraph of the menu's small print. */
export function Para({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.para}>{children}</Text>
    </View>
  );
}

/** A heading inside a sheet: small tracked capitals in tomato. */
export function Label({ children }: { children: string }) {
  return (
    <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={styles.label}>
      {children.toUpperCase()}
    </Text>
  );
}

export const type = StyleSheet.create({
  /** Menu heads. */
  head: { fontFamily: font.dmSerif.regular, color: ink.sepia },
  /** What a dish is described in. */
  italic: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], color: ink.sepiaSoft },
  /** Printed labels: tracked capitals. */
  caps: { fontFamily: font.sofia.bold, color: ink.sepia, letterSpacing: 1.4 },
  /** Printed running text. */
  print: { fontFamily: font.sofia.medium, color: ink.sepia },
  /** Anything written by hand. A little room either side: the last letter's tail is cut off otherwise. */
  biro: { fontFamily: font.reenie.regular, color: ink.biro, paddingHorizontal: 5 },
  figures: { fontFamily: font.cormorant.bold, fontVariant: ['lining-nums'], color: ink.sepia },
});

const styles = StyleSheet.create({
  loop: { position: 'absolute' },
  circledRow: { flexDirection: 'row', alignItems: 'center' },
  biro: { fontFamily: font.reenie.regular, paddingHorizontal: 5 },
  pressed: { opacity: 0.55 },

  button: {
    minHeight: 46,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 2,
  },
  block: { backgroundColor: ink.tomato, borderWidth: 1.5, borderColor: ink.tomatoDeep, boxShadow: '2px 3px 0 rgba(46,34,27,0.55)' },
  rule: { backgroundColor: ink.card, borderWidth: 1.5, borderColor: ink.sepia, boxShadow: '2px 3px 0 rgba(46,34,27,0.3)' },
  quiet: { borderBottomWidth: 1.5, borderColor: ink.sepia, borderRadius: 0, paddingHorizontal: 4, minHeight: 44 },
  down: { transform: [{ translateX: 1.5 }, { translateY: 2 }], boxShadow: '0px 1px 0 rgba(46,34,27,0.4)' },
  off: { opacity: 0.4 },
  buttonText: { fontFamily: font.sofia.bold, fontSize: 15.5, lineHeight: 19, letterSpacing: 1.7, color: ink.sepia },
  wrapped: { flexShrink: 1, textAlign: 'center', paddingVertical: 4 },
  blockText: { color: ink.card },

  torn: { position: 'absolute', top: -7.5, left: 0 },
  thick: { height: 2.5, backgroundColor: ink.tomato },
  thin: { height: 1, marginTop: 2, backgroundColor: ink.tomato },

  over: { zIndex: 50 },
  scrim: { backgroundColor: 'rgba(28,18,12,0.62)' },
  bottom: { justifyContent: 'flex-end', alignItems: 'center' },
  middle: { justifyContent: 'center', alignItems: 'center' },
  sheet: { backgroundColor: ink.card, boxShadow: '0px 6px 22px rgba(0,0,0,0.45)' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 20, paddingRight: 8, paddingTop: 16 },
  sheetTitles: { flex: 1 },
  kicker: { fontFamily: font.sofia.bold, fontSize: 12.5, lineHeight: 15, letterSpacing: 2.6, color: ink.tomato, marginBottom: 2 },
  sheetTitle: { fontFamily: font.dmSerif.regular, fontSize: 25, lineHeight: 30, color: ink.sepia },
  serial: { fontFamily: font.sofia.bold, fontSize: 17, lineHeight: 22, letterSpacing: 1.2, color: ink.serial, marginTop: 14, marginRight: 4 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheetRule: { marginHorizontal: 20, marginTop: 10 },
  sheetBody: { paddingHorizontal: 20, paddingTop: 14, gap: 14 },
  para: { fontFamily: font.sofia.medium, fontSize: 16, lineHeight: 22, color: ink.sepia },
  label: { fontFamily: font.sofia.bold, fontSize: 12.5, lineHeight: 16, letterSpacing: 2.4, color: ink.tomato },
});
