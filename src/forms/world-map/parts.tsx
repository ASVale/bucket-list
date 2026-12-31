import { memo, useState, type ComponentType, type ReactNode, useId } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { LEAF, POSTER, WOOD } from './palette';

/** A stable number from a string, for wear that is the same every time. */
export function seedOf(text: string, salt = 0): number {
  let value = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return (value ^ (value >>> 15)) >>> 0;
}

/**
 * One of the two wooden bars a poster hangs between. Beech, oiled, with the
 * grain running along it, a chamfer that catches the light and the two brass
 * magnets that hold the paper.
 */
export const Rail = memo(function Rail({ width, height = 15, seed = 1 }: { width: number; height?: number; seed?: number }) {
  if (width <= 0) return null;
  const lines = [];
  for (let i = 0; i < 5; i++) {
    const y = 2.5 + ((height - 5) * i) / 4 + ((seedOf('grain', seed + i) % 10) / 10 - 0.5);
    const bend = ((seedOf('bend', seed + i) % 20) / 10 - 1) * 1.6;
    const from = (seedOf('from', seed + i) % 100) / 100;
    lines.push(
      <Path
        key={i}
        d={`M${width * from * 0.3} ${y}C${width * 0.3} ${y + bend} ${width * 0.62} ${y - bend} ${width * (0.8 + from * 0.2)} ${y + bend * 0.4}`}
        stroke={WOOD.grain}
        strokeWidth={0.6 + (i % 2) * 0.3}
        fill="none"
      />,
    );
  }
  const knot = width * (0.18 + (seedOf('knot', seed) % 50) / 100);
  return (
    <View pointerEvents="none" style={[styles.rail, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="wm-wood" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={WOOD.light} />
            <Stop offset="0.45" stopColor={WOOD.mid} />
            <Stop offset="1" stopColor={WOOD.dark} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#wm-wood)" />
        {lines}
        <Path d={`M${knot - 5} ${height * 0.55}q5 -3.4 10 0q-5 3.4 -10 0Z`} fill="none" stroke={WOOD.grain} strokeWidth={0.7} />
        <Rect x={0} y={0.4} width={width} height={1} fill={WOOD.shine} />
        <Rect x={0} y={height - 1.2} width={width} height={1.2} fill="rgba(40,20,5,0.45)" />
        {[22, width - 22].map((x) => (
          <G key={x}>
            <Circle cx={x} cy={height / 2} r={3.4} fill="#8F7334" />
            <Circle cx={x} cy={height / 2} r={2.7} fill="#D9BE74" />
            <Circle cx={x - 0.8} cy={height / 2 - 0.9} r={0.9} fill="rgba(255,255,255,0.75)" />
          </G>
        ))}
      </Svg>
    </View>
  );
});

/** A label cut from gold leaf: clipped corners, a pressed rule inside its edge, and the light across it. */
export function LeafLabel({ width, height, cut = 6, pale = false, lift = 0 }: { width: number; height: number; cut?: number; pale?: boolean; lift?: number }) {
  if (width <= 0 || height <= 0) return null;
  const outline = (inset: number, c: number) =>
    `M${inset + c} ${inset}H${width - inset - c}L${width - inset} ${inset + c}V${height - inset - c}L${width - inset - c} ${height - inset}H${inset + c}L${inset} ${height - inset - c}V${inset + c}Z`;
  // The light is from the top left: those two edges catch it, the other two are in their own shade.
  const lit = `M0.6 ${height - cut - 0.4}V${cut + 0.4}L${cut + 0.4} 0.6H${width - cut - 0.4}`;
  const shaded = `M${width - cut} 0.6L${width - 0.6} ${cut}V${height - cut}L${width - cut} ${height - 0.6}H${cut}L0.8 ${height - cut}`;
  const flecks = [];
  for (let i = 0; i < Math.round(width / 9); i++) {
    const x = 4 + (seedOf('fx', i) % Math.max(1, Math.round(width - 8)));
    const y = 3 + (seedOf('fy', i) % Math.max(1, Math.round(height - 6)));
    flecks.push(<Circle key={i} cx={x} cy={y} r={0.55} fill="#FFFBE6" opacity={0.75} />);
  }
  return (
    <Svg pointerEvents="none" width={width + lift + 2} height={height + lift * 2 + 2} style={styles.leaf}>
      <Defs>
        <LinearGradient id="wm-leaf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="150">
          {LEAF.map((colour, index) => (
            <Stop key={index} offset={index / (LEAF.length - 1)} stopColor={colour} />
          ))}
        </LinearGradient>
      </Defs>
      {lift > 0 ? (
        <>
          <Path d={outline(0, cut)} fill="#02050F" opacity={0.2} transform={`translate(${lift * 0.7} ${lift * 1.7})`} />
          <Path d={outline(0, cut)} fill="#02050F" opacity={0.3} transform={`translate(${lift * 0.4} ${lift})`} />
          <Path d={outline(0, cut)} fill="#6B4E12" transform="translate(0.6 1.4)" />
        </>
      ) : null}
      <Path d={outline(0, cut)} fill="url(#wm-leaf)" opacity={pale ? 0.9 : 1} />
      {flecks}
      <Path d={shaded} fill="none" stroke="rgba(92,62,8,0.55)" strokeWidth={1.1} />
      <Path d={lit} fill="none" stroke="rgba(255,252,232,0.8)" strokeWidth={1.1} />
      <Path d={outline(3.4, Math.max(2, cut - 2))} fill="none" stroke="rgba(90,62,10,0.5)" strokeWidth={0.8} />
      <Path d={outline(4.2, Math.max(2, cut - 2.4))} fill="none" stroke="rgba(255,250,225,0.35)" strokeWidth={0.6} />
    </Svg>
  );
}

/** The poster's main button: a leaf label that goes down when pressed. */
export function LeafButton(props: {
  label: string;
  /** What is read out, where the label is cut short. */
  spoken?: string;
  onPress(): void;
  icon?: ReactNode;
  height?: number;
  disabled?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { label, onPress, icon, disabled = false, hint, style } = props;
  const height = Math.round((props.height ?? 48) * grown(useWindowDimensions().fontScale, PAINTED));
  const [width, setWidth] = useState(0);
  const measure = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.spoken ?? label}
      accessibilityHint={hint}
      aria-disabled={disabled}
      disabled={disabled}
      onLayout={measure}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.leafButton,
        { height, opacity: disabled ? 0.5 : 1 },
        style,
      ]}>
      {({ pressed }) => (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: pressed ? 1.5 : 0 }] }]}>
            <LeafLabel width={width} height={height} lift={pressed ? 0.8 : 2.6} />
          </View>
          {icon ? <View style={{ transform: [{ translateY: pressed ? 1.5 : 0 }] }}>{icon}</View> : null}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PAINTED} style={[styles.leafText, { transform: [{ translateY: pressed ? 1.5 : 0 }] }]}>
            {label.toUpperCase()}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** A second button: the same label printed in gold line on the card, not leafed. */
export function LineButton(props: { label: string; onPress(): void; icon?: ReactNode; style?: StyleProp<ViewStyle>; hint?: string; quiet?: boolean; accessibilityLabel?: string }) {
  const { label, onPress, icon, style, hint, quiet = false, accessibilityLabel } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.lineButton, quiet && styles.lineQuiet, { opacity: pressed ? 0.6 : 1 }, style]}>
      {icon}
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.lineText, quiet && { color: POSTER.soft }]}>
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** A round control on the map: enamelled navy in a gold bezel. */
export function Knob({ icon: IconOf, label, onPress, selected = false }: { icon: Icon; label: string; onPress(): void; selected?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={selected || undefined}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.knobTouch, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <View style={[styles.knob, selected && { backgroundColor: POSTER.gold }]}>
        <View style={styles.knobRing} />
        <IconOf size={19} color={selected ? POSTER.ink : POSTER.goldPale} strokeWidth={1.9} />
      </View>
    </Pressable>
  );
}

/** The same enamel with its name on: for the one control that has to be read. */
export function Plaque({ icon: IconOf, label, hint, onPress }: { icon: Icon; label: string; hint?: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.plaqueTouch, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <View style={styles.plaque}>
        <IconOf size={17} color={POSTER.goldPale} strokeWidth={2} />
        <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.plaqueText}>
          {label.toUpperCase()}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * What a thing is, as a bead of the poster: leaf if not yet, the ink beneath
 * with a crumb or two of leaf left if done, polished and ringed if shortlisted,
 * flagged if next.
 */
export const Bead = memo(function Bead(props: { id: string; state: 'todo' | 'short' | 'next' | 'done'; colour: string; size?: number }) {
  const { id, state, colour, size = 22 } = props;
  const r = 7.2;
  // Its own name for its paint: one borrowed from a bead that is hidden comes out black.
  const paint = `wm-bead-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (state === 'done') {
    const a = (seedOf(id, 5) % 360) * (Math.PI / 180);
    const crumbs = [0, 1.9, 3.7].map((turn, index) => {
      const angle = a + turn;
      return <Circle key={index} cx={11 + Math.cos(angle) * (r - 1.2)} cy={11 + Math.sin(angle) * (r - 1.2)} r={index === 1 ? 1.2 : 0.8} fill="#F6E3A1" />;
    });
    return (
      <Svg width={size} height={size} viewBox="0 0 22 22" aria-hidden>
        <Circle cx={11.8} cy={12.4} r={r} fill="rgba(0,0,0,0.4)" />
        <Circle cx={11} cy={11} r={r} fill={colour} stroke="#0E1730" strokeWidth={0.9} />
        {crumbs}
        <Path d="M7.6 11.2l2.3 2.4l4.6 -5" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" aria-hidden>
      <Defs>
        <LinearGradient id={paint} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F6E3A1" />
          <Stop offset="0.5" stopColor="#C9A341" />
          <Stop offset="1" stopColor="#A9822A" />
        </LinearGradient>
      </Defs>
      <Circle cx={11.8} cy={12.4} r={state === 'todo' ? 5.4 : r} fill="rgba(0,0,0,0.4)" />
      <Circle cx={11} cy={11} r={state === 'todo' ? 5.4 : r} fill={state === 'todo' ? `url(#${paint})` : '#F3E2A6'} stroke="#0E1730" strokeWidth={0.9} />
      <Path d={state === 'todo' ? 'M7.8 9.6A3.6 3.6 0 0 1 10.4 7.4' : 'M6.6 9.2A4.8 4.8 0 0 1 10 6.2'} stroke="rgba(255,255,255,0.85)" strokeWidth={1.1} strokeLinecap="round" fill="none" />
      {state === 'todo' ? null : <Circle cx={11} cy={11} r={9.6} fill="none" stroke={POSTER.cream} strokeWidth={1} strokeDasharray="2.6 2.1" />}
      {state === 'next' ? (
        <>
          <Path d="M11 11V2.2" stroke="#0E1730" strokeWidth={1.3} strokeLinecap="round" />
          <Path d="M11 2.2L17.6 4.6L11 7Z" fill={POSTER.pink} stroke="#0E1730" strokeWidth={0.7} strokeLinejoin="round" />
        </>
      ) : null}
    </Svg>
  );
});

/** The coin the leaf is taken off with: nobody's currency, a star and a milled edge. */
export function CoinArt({ size = 26, tails = false }: { size?: number; tails?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="-13 -13 26 26" aria-hidden>
      <Defs>
        <LinearGradient id="wm-coin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F2F4F5" />
          <Stop offset="0.5" stopColor="#C2C8CC" />
          <Stop offset="1" stopColor="#8D959A" />
        </LinearGradient>
      </Defs>
      <Circle r={12.4} fill="#6E767B" />
      <Circle r={11.8} fill="url(#wm-coin)" />
      <Circle r={11.4} fill="none" stroke="#7C8388" strokeWidth={1.3} strokeDasharray="1 1.45" />
      <Circle r={8.4} fill="none" stroke="#8F969B" strokeWidth={0.7} />
      {tails ? (
        <Path d="M-4.6 2.6C-3 -4.4 3 -4.4 4.6 2.6M-5.6 2.6H5.6M-2.4 4.6H2.4" stroke="#7C8388" strokeWidth={1.1} strokeLinecap="round" fill="none" />
      ) : (
        <Path d="M0 -5.5L1.6 -1.7L5.5 -1.7L2.4 0.8L3.5 4.8L0 2.5L-3.5 4.8L-2.4 0.8L-5.5 -1.7L-1.6 -1.7Z" fill="#7C8388" />
      )}
      <Path d="M-8.6 -3.4A9.4 9.4 0 0 1 -2.6 -9" stroke="rgba(255,255,255,0.8)" strokeWidth={1.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  leaf: { position: 'absolute', left: 0, top: 0 },
  rail: { boxShadow: '0px 3px 5px rgba(0,0,0,0.45)' },
  leafButton: { minWidth: 120, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  leafText: { flexShrink: 1, fontFamily: font.jost.bold, fontSize: 13.5, lineHeight: 18, letterSpacing: 2.1, color: POSTER.ink, paddingLeft: 2.1 },
  lineButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: POSTER.gold,
    borderRadius: 2,
  },
  lineQuiet: { borderColor: POSTER.rule },
  lineText: { fontFamily: font.jost.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 1.7, color: POSTER.goldPale, paddingLeft: 1.7 },
  knobTouch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  knob: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: POSTER.card,
    borderWidth: 1.4,
    borderColor: POSTER.gold,
    boxShadow: '0px 3px 6px rgba(0,0,0,0.5)',
  },
  plaqueTouch: { minHeight: 44, justifyContent: 'center' },
  plaque: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, borderRadius: 19, backgroundColor: POSTER.card, borderWidth: 1.4, borderColor: POSTER.gold, boxShadow: '0px 3px 6px rgba(0,0,0,0.5)' },
  plaqueText: { fontFamily: font.jost.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1.3, color: POSTER.goldPale },
  knobRing: { position: 'absolute', left: 2.4, top: 2.4, right: 2.4, bottom: 2.4, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(232,207,134,0.5)' },
});
