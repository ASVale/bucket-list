import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { colors } from '../../tokens';
import { cardLook } from '../cardLook';
import { Doodle } from '../Doodle';
import { artUnit, useLettering } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** Where the writing starts on each cut of paper. */
const TOP = { card: 9, pad: 20, sticky: 13, tag: 23 } as const;

/**
 * Any list without a dressed form: an index card, a page off a pad, a sticky
 * note or a parcel tag, with a drawing of what it is about. Held down, it lies
 * flat under the finger.
 */
export function IndexCardMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const { cut, stock, doodle, tilt } = cardLook(collection, ours);
  const pad = 13 * u;
  const top = cut === 'pad' || cut === 'tag' ? TOP[cut] : TOP[cut] * u;
  const textW = width - pad * 2;
  const name = setName(collection.title, { width: textW, height: height * 0.54, ratio: 0.545, leading: 1.08, min: 11.5, max: 28 * u * k, lines: 3 });
  const under = top + name.lines * name.size * 1.08 + 6 * u;
  const left = height - under;
  const drawing = Math.max(18 * u, Math.min(56 * u, left - 10 * u));
  const line = 17 * u;
  const ruled = cut === 'card' || cut === 'pad' ? Math.max(0, Math.floor((left - 5) / line)) : 0;

  const paper = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt * (1 - press.get())}deg` }, { translateY: press.get() * 3 }],
  }));

  return (
    <Animated.View
      style={[
        { width, height, paddingHorizontal: pad, paddingTop: top },
        cut === 'tag' ? null : [styles.paper, { backgroundColor: stock }],
        cut === 'sticky' && styles.sticky,
        cut === 'pad' && styles.pad,
        paper,
      ]}>
      {cut === 'tag' ? <TagShape width={width} height={height} stock={stock} /> : null}
      {cut === 'pad' ? <Wire width={width} /> : null}
      {cut === 'sticky' ? <View style={styles.gum} /> : null}
      {Array.from({ length: ruled }, (_, at) => <View key={at} style={[styles.rule, at === 0 && cut === 'card' && styles.red, { top: under + at * line }]} />)}
      <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.08, width: textW }]} numberOfLines={3}>
        {name.text}
      </Text>
      <View style={{ position: 'absolute', right: 11 * u, bottom: 7 * u }}>
        <Doodle name={doodle} size={drawing} color={cut === 'tag' ? '#7A5A2C' : colors.pencil} />
      </View>
    </Animated.View>
  );
}

/** The wire binding along the top of a pad. */
function Wire({ width }: { width: number }) {
  const loops = Math.max(5, Math.floor((width - 16) / 13));
  const step = (width - 16) / (loops - 1);
  let holes = '';
  let wire = '';
  for (let i = 0; i < loops; i++) {
    const x = 8 + step * i;
    holes += `M${x - 2.2} 9a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0`;
    wire += `M${x} 9Q${x + 3.5} 2 ${x} -3Q${x - 3} -4 ${x - 2.4} 2`;
  }
  return (
    <Svg width={width} height={18} style={styles.wire}>
      <Path d={holes} fill="#8E887A" />
      <Path d={wire} fill="none" stroke="#5F5B52" strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

/** A manila parcel tag: cut corners, a reinforced hole, a loop of string. */
function TagShape({ width: w, height: h, stock }: { width: number; height: number; stock: string }) {
  const c = Math.min(22, w * 0.17);
  const d = `M${c} 0H${w - c}L${w} ${c}V${h - 4}Q${w} ${h} ${w - 4} ${h}H4Q0 ${h} 0 ${h - 4}V${c}Z`;
  return (
    <Svg width={w + 12} height={h + 16} style={styles.shape}>
      <Path d={d} fill="#3C2814" opacity={0.09} transform="translate(4 9)" />
      <Path d={d} fill="#3C2814" opacity={0.14} transform="translate(2 4)" />
      <Path d={d} fill={stock} />
      <Circle cx={w / 2} cy={11} r={6.5} fill="#C98F4E" />
      <Circle cx={w / 2} cy={11} r={3} fill={colors.paper} />
      <Path
        d={`M${w / 2} 11Q${w / 2 + 10} -4 ${w / 2 + 24} -5Q${w / 2 + 36} -4 ${w / 2 + 30} 3`}
        fill="none"
        stroke="#9A7B4A"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  paper: { borderRadius: 4, boxShadow: '3px 7px 12px rgba(50,40,20,0.25)' },
  // Stuck down along the top, lifting at the foot.
  sticky: { borderRadius: 1, borderBottomRightRadius: 16, boxShadow: '4px 11px 12px rgba(50,40,20,0.27)' },
  gum: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, backgroundColor: 'rgba(60,40,0,0.05)' },
  pad: { borderTopLeftRadius: 5, borderTopRightRadius: 5, boxShadow: '1px 2px 0px #E2DED4, 3px 8px 13px rgba(50,40,20,0.27)' },
  wire: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  shape: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.4, color: colors.ink },
  rule: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(90,110,150,0.2)' },
  red: { height: 1.5, backgroundColor: colors.margin },
});
