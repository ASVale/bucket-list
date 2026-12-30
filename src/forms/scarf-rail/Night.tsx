import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { seededFrom } from './seed';

/** An evening game: the lamps on, the far stand full, and the backs of the heads in front of you. */
export const Night = memo(function Night({ width: w, height: h }: { width: number; height: number }) {
  const random = seededFrom('night');
  const deep = Math.min(150, h * 0.17);
  const lamp = Math.min(118, w * 0.27);
  const heads = (y: number, r: number, wobble: number) => {
    const across = Math.ceil(w / (r * 2.25)) + 1;
    return Array.from({ length: across }, (_, at) => {
      const x = at * r * 2.25 - r * 0.4 + (random() - 0.5) * r;
      const top = y + (random() - 0.5) * wobble;
      const wide = r * (0.92 + random() * 0.16);
      const bobble = random() < 0.45;
      return `M${x - wide} ${top + wide}A${wide} ${wide * 1.12} 0 1 1 ${x + wide} ${top + wide}L${x + wide * 0.8} ${top + wide * 2}Q${x + wide * 2} ${top + wide * 2.2} ${x + wide * 2.3} ${top + wide * 3.4}V${h}H${x - wide * 2.3}V${top + wide * 3.4}Q${x - wide * 2} ${top + wide * 2.2} ${x - wide * 0.8} ${top + wide * 2}Z${
        bobble ? `M${x - r * 0.32} ${top - wide * 0.3}a${r * 0.32} ${r * 0.32} 0 1 1 ${r * 0.64} 0a${r * 0.32} ${r * 0.32} 0 1 1 ${-r * 0.64} 0Z` : ''
      }`;
    }).join('');
  };
  const pylon = (x: number, side: 1 | -1) => (
    <G key={side}>
      <Circle cx={x} cy={lamp * 0.42} r={lamp * 2.4} fill="url(#glare)" />
      <Path d={`M${x} ${lamp * 0.42}L${x + side * w * 0.72} ${h}H${x + side * w * 0.1}Z`} fill="#FFF3C9" opacity={0.05} />
      <Path d={`M${x - lamp * 0.12} ${lamp * 0.6}L${x - lamp * 0.24} ${h}M${x + lamp * 0.12} ${lamp * 0.6}L${x + lamp * 0.24} ${h}`} stroke="#04100F" strokeWidth={3} />
      <Rect x={x - lamp / 2} y={lamp * 0.16} width={lamp} height={lamp * 0.5} rx={3} fill="#061413" />
      {Array.from({ length: 15 }, (_, at) => (
        <Circle key={at} cx={x - lamp * 0.4 + (at % 5) * lamp * 0.2} cy={lamp * 0.25 + Math.floor(at / 5) * lamp * 0.155} r={lamp * 0.062} fill={at % 7 === 4 ? '#FFE9A8' : '#FFFDF0'} />
      ))}
    </G>
  );
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient colors={['#123236', '#0E2629', '#081517', '#040A0B']} locations={[0, 0.34, 0.7, 1]} style={StyleSheet.absoluteFill} />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="glare" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFF6D2" stopOpacity="0.5" />
            <Stop offset="0.25" stopColor="#FFF1C0" stopOpacity="0.17" />
            <Stop offset="1" stopColor="#FFF1C0" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {pylon(w * 0.1, 1)}
        {pylon(w * 0.9, -1)}
        <Path d={heads(h - deep * 0.98, deep * 0.115, deep * 0.12)} fill="#0A1E20" />
        <Path d={heads(h - deep * 0.7, deep * 0.16, deep * 0.14)} fill="#071618" />
        <Path d={heads(h - deep * 0.36, deep * 0.23, deep * 0.12)} fill="#030A0B" />
      </Svg>
    </View>
  );
});
