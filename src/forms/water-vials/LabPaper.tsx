import { Canvas, Fill, FractalNoise } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { palette } from './palette';

/** Pale lab paper: a faint measuring grid under a little tooth. */
export const LabPaper = memo(function LabPaper() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[palette.mistTop, palette.mistBottom]} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="vialGrid" width={50} height={50} patternUnits="userSpaceOnUse">
            <Path
              d="M10 0V50M20 0V50M30 0V50M40 0V50M0 10H50M0 20H50M0 30H50M0 40H50"
              stroke="#7FAFAE"
              strokeOpacity={0.13}
              strokeWidth={0.5}
            />
            <Path d="M0 0H50M0 0V50" stroke="#6FA3A3" strokeOpacity={0.26} strokeWidth={0.8} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#vialGrid)" />
      </Svg>
      {/* Not the shared Grain: this never changes, so on web it hands its WebGL
          context back once drawn. A page may hold 16, and the shelves need them. */}
      <Canvas __destroyWebGLContextAfterRender style={styles.grain}>
        <Fill opacity={0.22} blendMode="overlay">
          <FractalNoise freqX={0.75} freqY={0.75} octaves={3} seed={2} />
        </Fill>
      </Canvas>
    </View>
  );
});

const styles = StyleSheet.create({
  grain: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
});
