import { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { squiggle } from '../../sketch/paths';
import { useLettering } from '../art/Words';
import { BLANK, setName, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

const LINE = 23;
const BLUE = '#2743B8';

/** Shopping: a pad under a magnet, the last thing got struck off. Held down, its foot lifts. */
export function FridgePadMiniature(props: MiniatureProps) {
  const k = useLettering();
  const { collection, stats, next, latest, todo, compact, width, height, press } = props;
  // Its own id: the same pad can be drawn on a page hidden behind this one.
  const shine = `mini-magnet-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const w = width - 10;
  const h = height - 12;
  const text = compact ? 12 : 27;
  const name = setName(collection.title, {
    width: w - text - 8, ratio: k > 1 ? 0.68 : 0.56, leading: 1.14, min: compact ? 11 : 13, max: (compact ? 18 : 20) * k, lines: 3,
    height: compact ? h - 38 * k : 46 * k,
  });
  const pad = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.6 + press.get() * 0.8}deg` }] }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { rotateX: `${press.get() * 16}deg` }] }));
  const count = !stats ? BLANK
    : stats.total === 0 ? 'nothing yet'
      : stats.todo === 0 ? `all ${collection.wording.done}` : `${stats.todo} ${collection.wording.todo}`;

  // What was got last, struck out, then as many of the next as there are lines for.
  const top = compact ? 0 : 23 + name.lines * name.size * 1.14;
  const lines = compact ? 0 : Math.max(0, Math.floor((h - top - LINE * k - 8) / (LINE * k)));
  const rows = [
    ...(latest ? [{ item: latest, got: true }] : []),
    ...(todo ?? (next ? [next] : [])).map((item) => ({ item, got: false })),
  ].slice(0, lines);

  return (
    <Animated.View style={[{ width, height, paddingTop: 9, paddingLeft: 3 }, pad]}>
      <View style={[styles.stack, { width: w, height: h }]} />
      <Animated.View style={[styles.sheet, { width: w, height: h, transformOrigin: `${w / 2}px 0px` }, sheet]}>
        <View style={[styles.binding, { height: compact ? 7 : 9 }]} />
        {compact ? null : <View style={[styles.margin, { left: text - 7, top }]} />}
        <Text allowFontScaling={false}
          numberOfLines={3}
          style={[styles.title, { marginLeft: text, marginRight: 6, fontSize: name.size, lineHeight: name.size * 1.14, marginTop: compact ? 16 : 14 }]}>
          {name.text}
        </Text>
        {compact ? null : <View style={[styles.double, { marginLeft: text }]} />}
        {Array.from({ length: lines }, (_, at) => {
          const row = rows[at];
          return (
            <View key={at} style={[styles.line, { height: LINE * k }]}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.item, { marginLeft: text }, row?.got && styles.got]}>
                {row ? shortTitle(row.item) : BLANK}
              </Text>
              {row?.got ? (
                <Svg width={w - text - 14} height={12} style={{ position: 'absolute', left: text - 4, top: 8 * k }}>
                  <Path
                    d={squiggle(Math.min(w - text - 18, shortTitle(row.item).length * 7.6 * k + 8), 6)}
                    fill="none" stroke={BLUE} strokeWidth={1.8} strokeLinecap="round" transform="translate(0 2)"
                  />
                </Svg>
              ) : null}
            </View>
          );
        })}
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.count, compact ? { left: text, bottom: 6 } : { right: 12, bottom: 5 }]}>
          {count}
        </Text>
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
  binding: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#C23F2C' },
  margin: { position: 'absolute', bottom: 0, width: 1, backgroundColor: '#E59A8F' },
  title: { fontFamily: font.yeseva.regular, color: '#B93A28' },
  double: { height: 3.5, marginRight: 8, marginTop: 3, borderTopWidth: 1.4, borderBottomWidth: 0.8, borderColor: '#B93A28' },
  line: { borderBottomWidth: 1, borderBottomColor: '#C3D4E8' },
  item: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: LINE, color: '#1E2A4A' },
  got: { color: '#666C86' },
  count: { position: 'absolute', fontFamily: font.caveat.bold, fontSize: 18, lineHeight: 21, color: BLUE },
});
