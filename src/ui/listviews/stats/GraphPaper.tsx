import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

/** One small square of the paper. */
const SQUARE = 9;
const BIG = SQUARE * 10;

const small = Array.from({ length: 10 }, (_, i) => `M${i * SQUARE} 0V${BIG}M0 ${i * SQUARE}H${BIG}`).join('');

/** Graph paper: green-blue ruling, a heavier line every ten. */
export const GraphPaper = memo(function GraphPaper() {
  return (
    <View pointerEvents="none" style={styles.sheet} aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="graph-squares" width={BIG} height={BIG} patternUnits="userSpaceOnUse">
            <Path d={small} fill="none" stroke="#DCE7E1" strokeWidth={0.7} />
            <Path d={`M0 0H${BIG}M0 0V${BIG}`} fill="none" stroke="#BFD4CB" strokeWidth={1.1} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#graph-squares)" />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  sheet: { ...StyleSheet.absoluteFill, backgroundColor: '#FBFCF7' },
});
