import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors } from '../tokens';
import { Lined } from '../Lined';

/** A rectangle with its corners bitten in, `inset` from the edge. */
function labelPath(width: number, height: number, inset: number, bite: number): string {
  const [l, t, r, b] = [inset, inset, width - inset, height - inset];
  return (
    `M${l + bite} ${t}H${r - bite}Q${r - bite} ${t + bite} ${r} ${t + bite}V${b - bite}` +
    `Q${r - bite} ${b - bite} ${r - bite} ${b}H${l + bite}Q${l + bite} ${b - bite} ${l} ${b - bite}` +
    `V${t + bite}Q${l + bite} ${t + bite} ${l + bite} ${t}Z`
  );
}

const HEIGHT = 58;
const BORDER = '#B4363B';

/** An old-fashioned gummed label with a name already written on it. */
export function GummedLabel({
  title,
  seed,
  chosen,
  onPress,
}: {
  title: string;
  seed: number;
  chosen: boolean;
  onPress: () => void;
}) {
  const [{ width, height }, setSize] = useState({ width: 0, height: HEIGHT });
  const tilt = ((seed * 7) % 5) * 0.55 - 1.1;
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={chosen}
      accessibilityLabel={`Start with ${title}`}
      onPress={() => {
        haptic.thud();
        onPress();
      }}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
      style={({ pressed }) => [
        styles.label,
        { transform: [{ rotate: `${tilt}deg` }, { scale: pressed ? 0.96 : 1 }] },
      ]}>
      {width > 0 ? (
        <View style={StyleSheet.absoluteFill} aria-hidden>
          <Svg width={width} height={height + 4}>
            <Path d={labelPath(width, height, 1, 8)} fill="#3C2814" opacity={0.13} x={1.5} y={3} />
            <Path d={labelPath(width, height, 1, 8)} fill={chosen ? colors.highlighter : '#FFFEFA'} stroke="#DDD5C2" strokeWidth={0.8} />
            <Path d={labelPath(width, height, 5, 8)} fill="none" stroke={BORDER} strokeWidth={2.2} />
            <Path d={labelPath(width, height, 8.5, 8)} fill="none" stroke={BORDER} strokeWidth={0.8} />
          </Svg>
        </View>
      ) : null}
      <Lined numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={styles.title}>
        {title}
      </Lined>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { flexGrow: 1, minWidth: 122, minHeight: HEIGHT, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11 },
  // Padded: a single line is clipped at its box, and Caveat's last letter leans out of it.
  title: { paddingHorizontal: 6, fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 26, color: '#1D2B53' },
});
