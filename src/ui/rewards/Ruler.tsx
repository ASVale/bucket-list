import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

const HEIGHT = 25;

/**
 * How far along something is: a wooden ruler as long as the goal, with a pencil
 * line where you have got to. Short goals have a mark for every one.
 */
export function Ruler({ value, goal }: { value: number; goal: number }) {
  const [width, setWidth] = useState(0);
  const marks = goal <= 30 ? goal : 20;
  const major = goal <= 12 ? 1 : 5;
  const room = width - 34;
  const x = (at: number) => 5 + (room * at) / marks;
  const here = 5 + room * Math.min(1, value / goal);
  let [long, short] = ['', ''];
  for (let i = 0; i <= marks; i++) {
    if (i % major === 0 || i === marks) long += `M${x(i).toFixed(1)} 0V9`;
    else short += `M${x(i).toFixed(1)} 0V5`;
  }
  return (
    <View
      aria-hidden
      style={styles.ruler}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 60 ? (
        <Svg width={width} height={HEIGHT + 8} style={styles.marks}>
          <Path d={`M0 8H${here}V${HEIGHT + 8}H0Z`} fill="#D9A95B" opacity={0.42} />
          <Path d={long} stroke="#5E4522" strokeWidth={1.1} transform="translate(0 8)" />
          <Path d={short} stroke="#5E4522" strokeWidth={0.8} transform="translate(0 8)" />
          <Path d={`M${here - 0.6} 1Q${here + 1} 12 ${here} ${HEIGHT + 6}`} fill="none" stroke="#C93A3F" strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      ) : null}
      <Text style={styles.goal} allowFontScaling={false}>{goal}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ruler: { height: HEIGHT, backgroundColor: '#F0D9A6', borderRadius: 2, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 5, borderBottomWidth: 2, borderBottomColor: '#CFAE6C' },
  marks: { position: 'absolute', left: 0, top: -8 },
  goal: { fontFamily: font.mono.bold, fontSize: 11, color: '#5E4522' },
});
