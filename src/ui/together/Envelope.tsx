import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { fitSize, HAND_ROOM } from '../launcher/format';
import { colors } from '../tokens';
import type { Tint } from './tints';

/** Height of an envelope for its width, and of its flap for its height. */
export const ENVELOPE = 0.6;
export const FLAP = 0.56;

/** Diagonal stripes for the inside, the way banks print theirs. */
function hatch(w: number, h: number): string {
  let path = '';
  for (let x = -h; x < w; x += 9) path += `M${x} ${h}L${x + h} 0`;
  return path;
}

interface PartProps {
  width: number;
  tint: Tint;
  /** 1 the flap stands open, 0 it is folded down. */
  open: SharedValue<number>;
}

/** What is behind the things in an envelope: its lined back, and the open flap. */
export function EnvelopeBack({ width: w, tint, open }: PartProps) {
  const h = w * ENVELOPE;
  const f = h * FLAP;
  const flap = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, open.value * 2 - 1) }] }));
  return (
    <View style={{ width: w, height: h }}>
      <Animated.View style={[styles.flapUp, { top: -f, width: w, height: f }, flap]}>
        <Svg width={w} height={f}>
          <Path d={`M0 ${f}L${w * 0.44} 7Q${w * 0.5} -2 ${w * 0.56} 7L${w} ${f}Z`} fill={tint.envelope} />
          <Path d={`M14 ${f}L${w * 0.455} 14Q${w * 0.5} 7 ${w * 0.545} 14L${w - 14} ${f}Z`} fill={tint.lining} />
        </Svg>
      </Animated.View>
      <View style={[styles.shadow, { width: w, height: h }]} />
      <Svg width={w} height={h} style={styles.clipped}>
        <Path d={`M0 0H${w}V${h}H0Z`} fill={tint.lining} />
        <Path d={hatch(w, h * 0.6)} stroke="#FFFFFF" strokeWidth={2.2} opacity={0.3} />
        <Path d={`M0 0H${w}V9H0Z`} fill="#1E140A" opacity={0.12} />
      </Svg>
    </View>
  );
}

/** What is in front of them: the pocket, and the flap once it is folded down. */
export function EnvelopePocket({
  width: w,
  tint,
  open,
  name,
  sealed,
  hideName = false,
}: PartProps & {
  name: string;
  /** 0 to 1: the wax going on. Leave out for an envelope that is never shut. */
  sealed?: SharedValue<number>;
  hideName?: boolean;
}) {
  const h = w * ENVELOPE;
  const f = h * FLAP;
  const flap = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, 1 - open.value * 2) }] }));
  const still = useAnimatedStyle(() => ({ opacity: open.value > 0.5 ? 1 : 0.25 }));
  const size = fitSize(name, w * 0.62, 0.42, 17, w * 0.115);
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} style={styles.over}>
        <Path d={`M0 0L${w * 0.45} ${h * 0.46}Q${w * 0.5} ${h * 0.51} ${w * 0.55} ${h * 0.46}L${w} 0V${h - 4}Q${w} ${h} ${w - 4} ${h}H4Q0 ${h} 0 ${h - 4}Z`} fill={tint.envelope} />
        <Path d={`M0 ${h}L${w * 0.45} ${h * 0.46}Q${w * 0.5} ${h * 0.41} ${w * 0.55} ${h * 0.46}L${w} ${h}Z`} fill={tint.fold} opacity={0.75} />
        <Path
          d={`M1 ${h - 2}L${w * 0.45} ${h * 0.46}Q${w * 0.5} ${h * 0.41} ${w * 0.55} ${h * 0.46}L${w - 1} ${h - 2}`}
          fill="none"
          stroke={tint.leather}
          strokeWidth={1}
          opacity={0.22}
        />
        <Path d={`M0 0L${w * 0.45} ${h * 0.46}Q${w * 0.5} ${h * 0.51} ${w * 0.55} ${h * 0.46}L${w} 0`} fill="none" stroke={tint.leather} strokeWidth={1} opacity={0.2} />
      </Svg>
      {hideName ? null : (
        <Animated.View style={[styles.name, { bottom: h * 0.09 }, still]}>
          <Text
            style={[styles.nameText, { fontSize: size, lineHeight: size * 1.15 }]}
            allowFontScaling={false}
            numberOfLines={1}>
            {name}
          </Text>
        </Animated.View>
      )}
      <Animated.View style={[styles.flapDown, { width: w, height: f + 10 }, flap]}>
        <Svg width={w} height={f + 10} style={styles.over}>
          <Path d={`M0 0L${w * 0.44} ${f - 7}Q${w * 0.5} ${f + 2} ${w * 0.56} ${f - 7}L${w} 0Z`} fill="#1E140A" opacity={0.16} transform="translate(0 5)" />
          <Path d={`M0 0L${w * 0.44} ${f - 7}Q${w * 0.5} ${f + 2} ${w * 0.56} ${f - 7}L${w} 0Z`} fill={tint.envelope} />
          <Path d={`M0 0L${w * 0.44} ${f - 7}Q${w * 0.5} ${f + 2} ${w * 0.56} ${f - 7}L${w} 0`} fill="none" stroke={tint.leather} strokeWidth={1} opacity={0.3} />
        </Svg>
      </Animated.View>
      {sealed ? (
        <WaxSeal size={w * 0.19} left={w * 0.5} top={f * 0.92} name={name} tint={tint} sealed={sealed} />
      ) : null}
    </View>
  );
}

function WaxSeal({ size, left, top, name, tint, sealed }: {
  size: number;
  left: number;
  top: number;
  name: string;
  tint: Tint;
  sealed: SharedValue<number>;
}) {
  const pressed = useAnimatedStyle(() => ({
    opacity: Math.min(1, sealed.value * 3),
    transform: [{ rotate: '-8deg' }, { scale: 1.9 - 0.9 * sealed.value }],
  }));
  return (
    <Animated.View style={[styles.seal, { left: left - size / 2, top: top - size / 2, width: size, height: size }, pressed]}>
      <Svg width={size} height={size} viewBox="0 0 60 60" style={styles.over}>
        <Path d="M30 2Q42 0 48 9Q60 14 57 28Q61 42 49 49Q42 61 29 57Q14 60 9 48Q-1 40 3 28Q1 13 13 9Q19 0 30 2Z" fill="#1E0A06" opacity={0.25} transform="translate(2 4)" />
        <Path d="M30 2Q42 0 48 9Q60 14 57 28Q61 42 49 49Q42 61 29 57Q14 60 9 48Q-1 40 3 28Q1 13 13 9Q19 0 30 2Z" fill={tint.leather} />
        <Path d="M30 10A20 20 0 1 0 30.1 10Z" fill="#000000" opacity={0.14} />
        <Path d="M12 20Q18 10 30 9" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" opacity={0.35} />
      </Svg>
      <Text style={[styles.initial, { fontSize: size * 0.5, lineHeight: size * 0.62 }]} allowFontScaling={false}>
        {[...name][0]?.toUpperCase()}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  over: { overflow: 'visible' },
  clipped: { overflow: 'hidden' },
  shadow: { position: 'absolute', left: 0, top: 0, borderRadius: 4, boxShadow: '4px 11px 17px rgba(40,30,12,0.32)' },
  flapUp: { position: 'absolute', left: 0, transformOrigin: 'center bottom' },
  flapDown: { position: 'absolute', left: 0, top: 0, transformOrigin: 'center top' },
  name: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  nameText: { fontFamily: font.caveat.bold, color: colors.ink, paddingHorizontal: HAND_ROOM, transform: [{ rotate: '-2deg' }] },
  seal: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  initial: { position: 'absolute', fontFamily: font.caveat.bold, color: '#FFFFFF', opacity: 0.9, paddingHorizontal: 4 },
});
