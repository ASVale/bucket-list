import { Canvas, ColorMatrix, Fill, FractalNoise } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';

import { FIBRE } from './fibreNoise';

/** Paper fibre, filling its parent. Drawn once. */
export function Fibre() {
  return (
    <Canvas style={styles.fill}>
      <Fill>
        <FractalNoise freqX={FIBRE.freqX} freqY={FIBRE.freqY} octaves={FIBRE.octaves} seed={FIBRE.seed} />
        <ColorMatrix matrix={FIBRE.matrix} />
      </Fill>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, opacity: 0.16 },
});
