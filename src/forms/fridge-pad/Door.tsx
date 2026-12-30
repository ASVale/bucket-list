import { memo, useEffect, useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { SheetImage } from '../shared/SheetImage';
import { fringePath } from './biro';
import type { PadLayout } from './layout';
import { colour } from './palette';
import { enamelSheet, glareSheet, PEEL, peelSheet } from './surfaces';

export const Enamel = memo(function Enamel({ width, height }: { width: number; height: number }) {
  const [across, down] = [Math.ceil(width / PEEL), Math.ceil(height / PEEL)];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.enamel]}>
      <SheetImage sheet={enamelSheet(width, height)} />
      {Array.from({ length: across * down }, (_, at) => (
        <SheetImage key={at} sheet={peelSheet()} x={(at % across) * PEEL} y={Math.floor(at / across) * PEEL} />
      ))}
      <SheetImage sheet={glareSheet(width, height)} />
    </View>
  );
});

/** The sheets still to come, seen as edges, and the shadow the pad throws on the door. */
export const Stack = memo(function Stack({ layout }: { layout: PadLayout }) {
  const { w, h } = layout.pad;
  return (
    <View style={[StyleSheet.absoluteFill, styles.still]}>
      <View style={[styles.sheet, styles.cast, { width: w, height: h, left: 6, top: 6 }]} />
      {[5, 4, 3, 2, 1].map((at) => (
        <View
          key={at}
          style={[styles.sheet, {
            width: w, height: h, left: at * 1.3, top: at * 1.3,
            backgroundColor: at % 2 ? colour.paperEdge : '#F7F3E6',
          }]}
        />
      ))}
    </View>
  );
});

/** Glued red binding, and under it what is left of the sheets already torn off. */
export const Binding = memo(function Binding({ layout, torn }: { layout: PadLayout; torn: number }) {
  const { pad, bind } = layout;
  const id = `bind${useId().replace(/\W/g, '')}`;
  return (
    <View style={[styles.binding, styles.still]}>
      <Svg width={pad.w + 10} height={bind + 14}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E0604B" />
            <Stop offset="0.18" stopColor="#CB4431" />
            <Stop offset="0.8" stopColor="#B53825" />
            <Stop offset="1" stopColor="#93291A" />
          </LinearGradient>
        </Defs>
        {/* Stubs: an older sheet's, then the last one's. */}
        <Path d={fringePath(pad.w, 10, torn + 71, false)} transform={`translate(0 ${bind - 0.6})`} fill="#4A3C20" opacity={0.17} />
        <Path d={fringePath(pad.w, 8, torn + 71, false)} transform={`translate(0 ${bind - 1})`} fill="#E9E3D2" />
        <Path d={fringePath(pad.w, 5, torn + 5, false)} transform={`translate(0 ${bind - 1})`} fill="#FAF7EC" />
        <Path d={`M7 ${bind}L${pad.w + 6.5} ${bind}V5L${pad.w} 0Z`} fill="#8A2A1B" />
        <Rect width={pad.w} height={bind} rx={1} fill={`url(#${id})`} />
        <Rect y={bind - 3} width={pad.w} height={0.9} fill="#FFFFFF" opacity={0.18} />
      </Svg>
    </View>
  );
});

export function Magnet({ size, tone }: { size: number; tone: 'yellow' | 'red' }) {
  const [light, mid, dark, rim] =
    tone === 'yellow' ? ['#FFF6BF', '#F7CB24', '#C29100', '#9A7200'] : ['#FFB0A4', '#D9503C', '#97200F', '#731508'];
  // Its own id: the form can also be drawn in a preview over itself.
  const id = `magnet${useId().replace(/\W/g, '')}`;
  const c = size / 2;
  const box = size + 14;
  return (
    <Svg width={box} height={box} style={styles.still}>
      <Defs>
        <RadialGradient id={id} cx="36%" cy="30%" r="72%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.42" stopColor={mid} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={c + 4.5} cy={c + 6.5} rx={c} ry={c * 0.97} fill="#1E3C32" opacity={0.13} />
      <Ellipse cx={c + 3} cy={c + 4} rx={c * 0.98} ry={c * 0.96} fill="#1E3C32" opacity={0.25} />
      <Circle cx={c} cy={c} r={c} fill={rim} />
      <Circle cx={c - 0.4} cy={c - 0.9} r={c - 0.9} fill={`url(#${id})`} />
      <Circle cx={c} cy={c} r={c * 0.66} fill="none" stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={1.2} />
      <Ellipse cx={c * 0.72} cy={c * 0.52} rx={c * 0.24} ry={c * 0.13} fill="#FFFFFF" opacity={0.75} transform={`rotate(-28 ${c * 0.72} ${c * 0.52})`} />
    </Svg>
  );
}

/** The pencil on its string. Press it to write something on the list. */
export function Pencil({ layout, label, onPress, nudge }: {
  layout: PadLayout;
  label: string;
  onPress: () => void;
  /** Swings whenever this changes. */
  nudge: number;
}) {
  const { x, y, w, h } = layout.pencil;
  const still = useReducedMotion();
  const swing = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    swing.set(withSequence(
      withTiming(nudge === 0 ? 2.6 : 5, { duration: 160 }),
      withSpring(0, { damping: 3.2, stiffness: 26, mass: 1 }),
    ));
  }, [nudge, still, swing]);
  const hang = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.4 - swing.value}deg` }] }));
  const c = w / 2;
  const pin = Math.round(20 * layout.scale);
  const string = h * 0.36;
  const wide = Math.max(9, w * 0.26);
  const l = c - wide / 2;
  const [top, body, tip] = [pin / 2 + string, h * 0.42, wide * 1.75];
  const end = top + 22 + body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h + 6 }}>
      <Animated.View style={[{ width: w, height: h, transformOrigin: `${c}px ${pin / 2}px` }, styles.still, hang]}>
        <Svg width={w + 8} height={h + 8}>
          <Path d={`M${l + 4} ${top + 5}H${l + wide + 4}V${end + 5}L${c + 5} ${end + tip + 6}L${l + 4} ${end + 5}Z`} fill="#1E3C32" opacity={0.2} />
          <Path d={`M${c + 2} ${pin / 2 + 2}Q${c - 7} ${pin / 2 + string * 0.45} ${c + 2} ${top + 3}`} fill="none" stroke="#1E3C32" strokeOpacity={0.18} strokeWidth={2} />
          <Path d={`M${c} ${pin / 2}Q${c - 9} ${pin / 2 + string * 0.45} ${c} ${top + 2}`} fill="none" stroke="#F6EFDC" strokeWidth={1.9} />
          <Path d={`M${c} ${pin / 2}Q${c - 9} ${pin / 2 + string * 0.45} ${c} ${top + 2}`} fill="none" stroke="#B9A97F" strokeWidth={0.7} strokeDasharray="2 2.4" />
          <Rect x={l} y={top} width={wide} height={13} rx={3} fill="#E58C8A" />
          <Rect x={l + wide * 0.62} y={top + 1} width={wide * 0.38} height={11} fill="#C96F6D" opacity={0.6} />
          <Rect x={l - 0.4} y={top + 11} width={wide + 0.8} height={11} fill="#C9CDD2" />
          <Path d={`M${l} ${top + 14}h${wide}M${l} ${top + 18.5}h${wide}`} stroke="#8D949B" strokeWidth={1} />
          <Rect x={l} y={top + 22} width={wide} height={body} fill="#F5C518" />
          <Rect x={l} y={top + 22} width={wide * 0.32} height={body} fill="#FFE27A" />
          <Rect x={l + wide * 0.68} y={top + 22} width={wide * 0.32} height={body} fill="#D9A900" />
          <Path d={`M${l} ${end}Q${l + wide * 0.17} ${end + 4} ${l + wide * 0.34} ${end}T${l + wide * 0.68} ${end}T${l + wide} ${end}L${c} ${end + tip}Z`} fill="#E9CFA4" />
          <Path d={`M${c - wide * 0.17} ${end + tip * 0.66}h${wide * 0.34}L${c} ${end + tip}Z`} fill="#2B2B2B" />
        </Svg>
      </Animated.View>
      <View style={[styles.pin, { left: c - pin / 2 }]}>
        <Magnet size={pin} tone="red" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  enamel: { overflow: 'hidden' },
  still: { pointerEvents: 'none' },
  sheet: { position: 'absolute', borderRadius: 1 },
  cast: { boxShadow: '5px 14px 24px rgba(30,60,50,0.42), 2px 4px 7px rgba(30,60,50,0.28)', backgroundColor: colour.paperEdge },
  binding: { position: 'absolute', left: 0, top: 0 },
  pin: { position: 'absolute', top: 0 },
});
