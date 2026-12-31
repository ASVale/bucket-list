import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop, Text as Letters } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { colour } from './palette';

/** Thirty-two points, long and short, each half dark and half light. */
function star(points: number, first: number, long: number, short: number): { dark: string; light: string } {
  let [dark, light] = ['', ''];
  const at = (angle: number, r: number) => `${(Math.sin(angle) * r).toFixed(2)} ${(-Math.cos(angle) * r).toFixed(2)}`;
  const gap = Math.PI / points;
  for (let i = 0; i < points; i++) {
    const a = first + (i / points) * Math.PI * 2;
    dark += `M0 0L${at(a, long)}L${at(a + gap, short)}Z`;
    light += `M0 0L${at(a, long)}L${at(a - gap, short)}Z`;
  }
  return { dark, light };
}

/** A pocket compass left lying on the sheet, a brass one, lit from the top left like everything else. */
export const Compass = memo(function Compass({ size, needle, label, text, hint, onPress, disabled }: {
  size: number;
  /** Degrees from north. */
  needle: SharedValue<number>;
  label: string;
  /** The same, on the slip under it. */
  text: string;
  hint: string;
  onPress(): void;
  disabled?: boolean;
}) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${needle.get()}deg` }] }));
  const art = useMemo(() => {
    let [long, short] = ['', ''];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const [x, y] = [Math.sin(a), -Math.cos(a)];
      const from = i % 6 === 0 ? 34.4 : i % 2 === 0 ? 36 : 36.8;
      const d = `M${(x * from).toFixed(2)} ${(y * from).toFixed(2)}L${(x * 38).toFixed(2)} ${(y * 38).toFixed(2)}`;
      if (i % 6 === 0) long += d;
      else short += d;
    }
    return { long, short, minor: star(8, Math.PI / 8, 18, 5.4), half: star(4, Math.PI / 4, 22.5, 6), major: star(4, 0, 27.5, 6) };
  }, []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      aria-disabled={disabled}
      style={({ pressed }) => ({ minWidth: size, paddingTop: size - 4, alignItems: 'flex-end', transform: [{ scale: pressed ? 0.965 : 1 }] })}>
      <Svg width={size * 1.24} height={size * 1.24} viewBox="-62 -62 124 124" style={{ position: 'absolute', right: -size * 0.12, top: -size * 0.12 }}>
        <Defs>
          <RadialGradient id="cm-shade" cx="50%" cy="50%" r="50%">
            <Stop offset="0.72" stopColor="#3A2812" stopOpacity="0.5" /><Stop offset="1" stopColor="#3A2812" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="cm-brass" x1="0.15" y1="0.05" x2="0.85" y2="0.95">
            <Stop offset="0" stopColor="#FFF1C2" /><Stop offset="0.28" stopColor="#DDB362" /><Stop offset="0.62" stopColor="#9A6E28" /><Stop offset="1" stopColor="#5C3D11" />
          </LinearGradient>
          <LinearGradient id="cm-well" x1="0.15" y1="0.05" x2="0.85" y2="0.95">
            <Stop offset="0" stopColor="#58390F" /><Stop offset="0.5" stopColor="#A2762F" /><Stop offset="1" stopColor="#F5DC9C" />
          </LinearGradient>
          <RadialGradient id="cm-dial" cx="42%" cy="38%" r="68%">
            <Stop offset="0" stopColor="#FDF8E8" /><Stop offset="0.75" stopColor="#F1E6C8" /><Stop offset="1" stopColor="#D8C69B" />
          </RadialGradient>
        </Defs>
        <Circle cx={4.5} cy={7} r={54} fill="url(#cm-shade)" />
        {/* The bow it hangs from, and its stem. */}
        <G transform="rotate(32)">
          <Path d="M-4 -47V-53H4V-47Z" fill="url(#cm-brass)" stroke="#4A300C" strokeWidth={0.7} />
          <Path d="M0 -52.5a5.4 5.4 0 1 1 0.01 0Z" transform="translate(0 0.6)" fill="none" stroke="#5C3D11" strokeWidth={3.1} />
          <Path d="M0 -52.5a5.4 5.4 0 1 1 0.01 0Z" transform="translate(0 0.6)" fill="none" stroke="#D9AE5C" strokeWidth={1.9} />
        </G>
        <Circle r={48.5} fill="url(#cm-brass)" stroke="#4A300C" strokeWidth={0.8} />
        {/* Milled edge. */}
        <Circle r={46.6} fill="none" stroke="#5C3D11" strokeWidth={2.4} strokeDasharray={[0.7, 1.33]} opacity={0.5} />
        <Circle r={43.4} fill="url(#cm-well)" />
        <Circle r={40.4} fill="url(#cm-dial)" stroke="#4A300C" strokeWidth={0.6} />
        <Circle r={38} fill="none" stroke="#4E4230" strokeWidth={0.45} />
        <Circle r={29.2} fill="none" stroke="#4E4230" strokeWidth={0.35} />
        <Path d={art.short} stroke="#4E4230" strokeWidth={0.45} />
        <Path d={art.long} stroke="#4E4230" strokeWidth={0.9} />
        {([['minor', '#8C7B58'], ['half', '#6B7F86'], ['major', '#4E4230']] as const).map(([which, dark]) => (
          <G key={which}>
            <Path d={art[which].light} fill="#F8F0DA" stroke={dark} strokeWidth={0.4} strokeLinejoin="round" />
            <Path d={art[which].dark} fill={dark} stroke={dark} strokeWidth={0.4} strokeLinejoin="round" />
          </G>
        ))}
        {(['N', 'E', 'S', 'W'] as const).map((letter, i) => (
          <Letters
            key={letter}
            x={[0, 31.7, 0, -31.7][i]}
            y={[-29.4, 2.4, 34.2, 2.4][i]}
            fontSize={letter === 'N' ? 8 : 6.8}
            fontFamily={font.fell.smallCaps}
            fill={letter === 'N' ? '#A32D21' : '#3E3220'}
            stroke="#F5ECD2"
            strokeWidth={0.1}
            textAnchor="middle">
            {letter}
          </Letters>
        ))}
      </Svg>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 0, top: 0, width: size, height: size }, turn]}>
        <Svg width={size} height={size} viewBox="-50 -50 100 100">
          <Path d="M1.4 2L5 3L2.6 -32L-0.6 3Z" fill="#2A1C0A" opacity={0.22} transform="translate(1.6 2.4)" />
          <Path d="M0 -34L4.1 0H0Z" fill="#8F2015" /><Path d="M0 -34L-4.1 0H0Z" fill="#D34A38" />
          <Path d="M0 32L4.1 0H0Z" fill="#1E2A33" /><Path d="M0 32L-4.1 0H0Z" fill="#465966" />
          <Circle r={3.5} fill="#C99B4A" stroke="#4A300C" strokeWidth={0.7} /><Circle cx={-0.9} cy={-0.9} r={1.1} fill="#FFF1C2" />
        </Svg>
      </Animated.View>
      {/* The glass over it all. */}
      <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, width: size, height: size }}>
        <Svg width={size} height={size} viewBox="-50 -50 100 100">
          <Path d="M-35.5 -10A37 37 0 0 1 -4 -36.7Q-23 -27 -35.5 -10Z" fill="#FFFFFF" opacity={0.5} />
          <Path d="M20 32.5A38 38 0 0 0 34 18Q28.500 27 20 32.500Z" fill="#FFFFFF" opacity={0.28} />
          <Circle r={40.4} fill="none" stroke="#3A2812" strokeWidth={1.6} opacity={0.16} />
        </Svg>
      </View>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.slip}>{text}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // Wider than the compass, if the word on it is a long one.
  slip: {
    paddingHorizontal: 7, paddingTop: 1, paddingBottom: 2, fontFamily: font.fell.smallCaps, fontSize: 14.5, lineHeight: 18, color: colour.ink,
    backgroundColor: colour.card, borderWidth: 0.9, borderColor: colour.ink, borderRadius: 2,
  },
});
