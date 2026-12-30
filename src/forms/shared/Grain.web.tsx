import { StyleSheet, View, type ViewStyle } from 'react-native';

import type { GrainProps } from './Grain';
import { noiseBackground } from './noise.web';

/**
 * The browser's version of `Grain`: the same noise without Skia, which is a
 * large download there and gives every canvas its own WebGL context.
 *
 * `blendMode` has nothing to do: on native it applies within Grain's own empty
 * canvas, where every mode comes out the same.
 */
export function Grain({ opacity = 0.25, frequency = 0.9, stretch = 1, octaves = 3, seed = 2, style }: GrainProps) {
  const backgroundImage = noiseBackground({ freqX: frequency / stretch, freqY: frequency, octaves, seed });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {/* `backgroundImage` is React Native Web's; React Native's types lack it. */}
      <View style={[styles.fill, { opacity, backgroundImage } as ViewStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
