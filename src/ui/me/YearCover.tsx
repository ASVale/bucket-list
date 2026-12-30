import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

const LETTERING = [font.fraunces.bold] as const;

/** The year's diary: cloth cover, gilt year, a ribbon hanging out of the foot. */
export function YearCover({ year, width }: { year: number; width: number }) {
  const ready = useFontsReady(LETTERING);
  const height = width * 1.32;
  return (
    <View aria-hidden style={{ width, height: height + width * 0.1 }}>
      <Svg width={width} height={height + width * 0.1} viewBox="0 0 100 142" style={StyleSheet.absoluteFill}>
        <Path d="M66 126H74V142L70 137L66 142Z" fill="#C93A3F" />
        <Path d="M6 6H96Q99 6 99 9V129Q99 132 96 132H6Z" fill="#26331F" opacity={0.25} />
        <Path d="M8 5H95V128H8Z" fill="#FBF3DF" />
        <Path d="M8 122H95M8 124.6H95M94 7V127M92.4 7V127" stroke="#D9CBA5" strokeWidth={0.8} />
        <Path d="M4 2H89Q92 2 92 5V121Q92 124 89 124H4Q1 124 1 121V5Q1 2 4 2Z" fill="#1F4D43" />
        <Path d="M4 2H13V124H4Q1 124 1 121V5Q1 2 4 2Z" fill="#17392F" />
        <Path d="M20 10H85V116H20ZM23 13H82V113H23Z" fill="none" stroke="#D9AE4A" strokeWidth={0.9} />
        <Path d="M20 10L30 20M85 10L75 20M20 116L30 106M85 116L75 106M52.5 84Q46 78 52.5 70Q59 78 52.5 84ZM52.5 84V94M45 89Q52 86 52.5 94Q53 86 60 89" fill="none" stroke="#D9AE4A" strokeWidth={0.9} />
      </Svg>
      <Text
        allowFontScaling={false}
        style={{ position: 'absolute', left: width * 0.2, right: width * 0.15, top: height * 0.24, textAlign: 'center', fontFamily: ready ? LETTERING[0] : font.inter.bold, fontSize: width * 0.235, lineHeight: width * 0.32, color: '#E9C468' }}>
        {year}
      </Text>
    </View>
  );
}
