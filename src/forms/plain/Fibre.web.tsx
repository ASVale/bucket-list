import { StyleSheet, View, type ViewStyle } from 'react-native';

import { noiseBackground } from '../shared/noise.web';
import { FIBRE } from './fibreNoise';

/** Paper fibre without Skia: see `Grain.web.tsx`. */
export function Fibre() {
  return <View style={[styles.fill, { backgroundImage: noiseBackground(FIBRE) } as ViewStyle]} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, opacity: 0.16 },
});
