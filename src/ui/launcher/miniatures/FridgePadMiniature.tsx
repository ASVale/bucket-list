import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { artUnit, useArtId, useLettering } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

const BLUE = '#2743B8';

/** Shopping: a pad under a magnet, the list's name across the top sheet. Held down, its foot lifts. */
export function FridgePadMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  // Its own id: the same pad can be drawn on a page hidden behind this one.
  const shine = useArtId('magnet');
  const w = width - 10;
  const h = height - 12;
  const name = setName(collection.title, { width: w - 22 * u, height: h * 0.56, ratio: 0.62, leading: 1.06, min: 11, max: 32 * u * k, lines: 3 });
  const top = Math.round(23 * u);
  const line = Math.round(15 * u);
  const ruled = Math.max(0, Math.floor((h - top - name.lines * name.size * 1.06 - 10) / line));
  const pad = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.6 + press.get() * 0.8}deg` }] }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { rotateX: `${press.get() * 16}deg` }] }));
  return (
    <Animated.View style={[{ width, height, paddingTop: 9, paddingLeft: 3 }, pad]}>
      <View style={[styles.stack, { width: w, height: h }]} />
      <Animated.View style={[styles.sheet, { width: w, height: h, transformOrigin: `${w / 2}px 0px` }, sheet]}>
        <View style={[styles.binding, ours && { backgroundColor: BLUE }]} />
        <Text allowFontScaling={false} numberOfLines={3} style={[styles.title, { marginTop: top, fontSize: name.size, lineHeight: name.size * 1.06 }, ours && { color: BLUE }]}>
          {name.text}
        </Text>
        <View style={[styles.double, ours && { borderColor: BLUE }]} />
        {Array.from({ length: ruled }, (_, at) => <View key={at} style={[styles.line, { height: line }]} />)}
      </Animated.View>
      <Svg width={26} height={26} style={{ position: 'absolute', left: w / 2 - 8, top: 1 }}>
        <Defs>
          <RadialGradient id={shine} cx="36%" cy="30%" r="72%">
            <Stop offset="0" stopColor="#FFF6BF" />
            <Stop offset="0.42" stopColor="#F7CB24" />
            <Stop offset="1" stopColor="#B98A00" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={13} cy={14.5} rx={10} ry={9.8} fill="#1E3C32" opacity={0.28} />
        <Circle cx={10} cy={10} r={9.5} fill={`url(#${shine})`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stack: {
    position: 'absolute', left: 5, top: 11, backgroundColor: '#E4DECD',
    boxShadow: '1px 1px 0px #FDFBF3, 2px 2px 0px #DDD7C6, 4px 9px 13px rgba(40,50,40,0.34)',
  },
  sheet: { backgroundColor: '#FDFBF3', overflow: 'hidden' },
  binding: { position: 'absolute', left: 0, right: 0, top: 0, height: 8, backgroundColor: '#C23F2C' },
  title: { fontFamily: font.yeseva.regular, color: '#B93A28', textAlign: 'center', marginHorizontal: 6 },
  double: { height: 3.5, marginHorizontal: 10, marginTop: 4, borderTopWidth: 1.4, borderBottomWidth: 0.8, borderColor: '#B93A28' },
  line: { borderBottomWidth: 1, borderBottomColor: '#C3D4E8' },
});
