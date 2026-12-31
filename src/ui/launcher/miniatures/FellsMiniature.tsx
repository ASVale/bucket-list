import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { FellPaper } from '../art/Ground';
import { artUnit, useArtId, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Lake District peaks: the skyline itself, cut out of five papers, the sun
 * behind it. Held down, the sun comes up.
 */
export function FellsMiniature({ collection, done = [], width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('sun');
  const u = artUnit(width, height);
  const name = setName(collection.title, { width: width - 22 * u, height: height * 0.44, ratio: 0.47, leading: 1.04, min: 13, max: 32 * u * k, lines: 2 });
  const foot = Math.round(name.lines * name.size * 1.04 + 13 * u);
  const sun = 36 * u;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -9 }] }));
  // Phones get the middle of it, from Pillar to Helvellyn; the wider the object, the more of the range.
  const across = Math.min(720, Math.max(300, width * 1.8));
  const from = Math.max(0, Math.min(720 - across, 262 - across * 0.4));
  return (
    <View style={{ width, height }}>
      <Animated.View style={[{ position: 'absolute', left: width * 0.66, top: 1 }, rise]}>
        <Svg width={sun} height={sun}>
          <Defs>
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFE9A8" />
              <Stop offset="0.75" stopColor="#F6BE5A" />
              <Stop offset="1" stopColor="#E99A3C" />
            </RadialGradient>
          </Defs>
          <Circle cx={sun / 2 + 0.7} cy={sun / 2 + 1.2} r={sun / 2 - 2} fill="#6B4513" opacity={0.25} />
          <Circle cx={sun / 2} cy={sun / 2} r={sun / 2 - 2} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <View style={[styles.under, { top: height * 0.6 }]} />
      <FellPaper width={width} height={height} foot={foot} from={from} across={across} done={done} marks={0.9} />
      <View style={[styles.words, { height: foot, paddingHorizontal: 11 * u }]}>
        <Words face={font.dmSerif.regular} size={name.size} set colour="#F3ECDA" leading={1.04} lines={2}>{name.text}</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  under: { position: 'absolute', left: 1, right: 1, bottom: 0, borderRadius: 1, boxShadow: '3px 8px 13px rgba(16,30,34,0.36), 0px 2px 2px rgba(16,30,34,0.3)' },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'center', paddingBottom: 3 },
});
