import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { FellPaper } from '../art/Ground';
import { useArtId, useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Lake District peaks: the skyline itself, cut out of five papers, the sun
 * behind it. Held down, the sun comes up.
 */
export function FellsMiniature({ collection, stats, next, done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('sun');
  const name = setName(collection.title, {
    width: width - (compact ? 20 : 26), ratio: 0.47, leading: 1.06, min: compact ? 13 : 17, max: (compact ? 21 : 27) * k, height: (compact ? 30 : 32) * k, lines: width < 150 ? 2 : 1,
  });
  const foot = Math.round(name.lines * name.size * 1.06 + (compact ? 17 : 21) * k);
  const sun = compact ? 30 : 44;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -9 }] }));
  // Phones get the middle of it, from Pillar to Helvellyn; the wider the object, the more of the range.
  const across = Math.min(720, Math.max(300, width * (compact ? 1.9 : 1.75)));
  const from = Math.max(0, Math.min(720 - across, 262 - across * 0.4));
  return (
    <View style={{ width, height }}>
      <Animated.View style={[{ position: 'absolute', left: width * 0.66, top: compact ? 1 : 2 }, rise]}>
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
      <FellPaper width={width} height={height} foot={foot} from={from} across={across} done={done} next={next} marks={compact ? 0.8 : 1} />
      <View style={[styles.words, { height: foot, paddingHorizontal: compact ? 10 : 13 }]}>
        <Words face={font.dmSerif.regular} size={name.size} set colour="#F3ECDA" leading={1.06} lines={2}>{name.text}</Words>
        <View style={styles.line}>
          {compact || !next ? null : <Words face={font.dmSerif.regular} size={13.5} colour="#FFE2A0" leading={1.2} style={styles.next}>{`Next: ${shortTitle(next)}`}</Words>}
          <Words face={font.mono.medium} size={compact ? 10.5 : 11} colour="#C6D6D3" leading={1.3}>{compact ? shortProgress(stats) : progressLine(stats, collection.wording)}</Words>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  under: { position: 'absolute', left: 1, right: 1, bottom: 0, borderRadius: 1, boxShadow: '3px 8px 13px rgba(16,30,34,0.36), 0px 2px 2px rgba(16,30,34,0.3)' },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'center', paddingBottom: 3 },
  // At the right: an example list has a label stuck over the other corner.
  line: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14 },
  next: { flexShrink: 1 },
});
