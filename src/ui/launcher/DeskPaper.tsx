import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';

import { colors } from '../tokens';

/** The surface the objects lie on: a big sheet of squared desk paper. */
export function DeskPaper() {
  // Its own id each time: in a browser, a hidden screen's pattern draws nothing.
  const id = `desk${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.paper}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={20} height={20} patternUnits="userSpaceOnUse">
            <Path d="M20 0V20H0" fill="none" stroke="#DAD4C5" strokeWidth={0.8} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Grain opacity={0.16} frequency={0.8} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

/** A pencil left lying by the title. Decoration only. */
export function DeskPencil({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.17} viewBox="0 0 120 20" style={styles.pencil}>
      <Path d="M6 17L100 17L117 14L100 20L6 20Z" fill="#3C2814" opacity={0.14} />
      <Path d="M2 4H12V16H2Q0 16 0 13V7Q0 4 2 4Z" fill="#E58C8C" />
      <Path d="M12 4H19V16H12Z" fill="#B8B4A8" />
      <Path d="M14 4V16M17 4V16" stroke="#8E8A7E" strokeWidth={0.8} />
      <Path d="M19 4H97V8H19Z" fill="#FFE98A" />
      <Path d="M19 8H97V12H19Z" fill={colors.highlighter} />
      <Path d="M19 12H97V16H19Z" fill="#D9B92B" />
      <Path d="M97 4L114 9.2V10.8L97 16Q94 14 97 12Q94 10 97 8Q94 6 97 4Z" fill="#E9CDA0" />
      <Path d="M109 7.6L117 10L109 12.4Z" fill={colors.ink} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  paper: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
  grain: { opacity: 0.5 },
  pencil: { transform: [{ rotate: '-9deg' }], pointerEvents: 'none' },
});
