import { Canvas, Fill, FractalNoise } from '@shopify/react-native-skia';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export interface GrainProps {
  /** 0–1. Paper sits around 0.25, chalk dust 0.4, rough card 0.5. */
  opacity?: number;
  /** Noise frequency. Higher is finer: 0.9 paper fibre, 0.35 blotchy, 0.05 clouds. */
  frequency?: number;
  /** Stretch the noise sideways (wood grain, brushed streaks). 1 = none. */
  stretch?: number;
  octaves?: number;
  /** How the noise meets what is under it. 'overlay' and 'softLight' keep colour. */
  blendMode?: 'overlay' | 'softLight' | 'multiply' | 'screen' | 'plus' | 'srcOver';
  seed?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A texture layer: real fractal noise drawn by Skia, laid over whatever is
 * beneath it. Put it as the last child of the surface it textures. It fills
 * its parent, ignores touches, and is static (drawn once), so it costs nothing
 * while the screen is idle.
 */
export function Grain({
  opacity = 0.25,
  frequency = 0.9,
  stretch = 1,
  octaves = 3,
  blendMode = 'overlay',
  seed = 2,
  style,
}: GrainProps) {
  return (
    // The wrapping View is what ignores touches: on web, Skia's Canvas does not
    // honour `pointerEvents` itself and would swallow taps meant for what is
    // beneath it. Its style must be a flat object, not an array (web again).
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Canvas style={styles.canvas}>
        <Fill opacity={opacity} blendMode={blendMode}>
          <FractalNoise freqX={frequency / stretch} freqY={frequency} octaves={octaves} seed={seed} />
        </Fill>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1 },
});
