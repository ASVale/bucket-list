import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Place, scallops, Streets } from '../art/Ground';
import { Shade } from '../art/Shade';
import { useArtId, useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/** Where the tables are on the mat, as shares of it, none on top of another. The next one is the first. */
const TABLES = [[0.3, 0.3], [0.74, 0.2], [0.54, 0.62], [0.86, 0.56], [0.14, 0.68]] as const;

/** Restaurants: a paper placemat with the streets printed on it and a place laid at each table. Held down, the next plate is lifted. */
export function TableMapMiniature({ collection, stats, next, todo = [], done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('mat');
  const name = setName(collection.title, {
    width: width - (compact ? 22 : 30), height: (compact ? 32 : 40) * k, ratio: 0.51, leading: 1.04, min: compact ? 13 : 16, max: (compact ? 19 : 26) * k, lines: 2,
  });
  const card = Math.round(name.lines * name.size * 1.04 + (compact ? 21 : 41) * k);
  const mapH = height - card - (compact ? 6 : 8);
  const plate = compact ? 32 : 42;
  const eaten = done.slice(0, compact ? 1 : 2);
  const waiting = (todo.length ? todo : next ? [next] : []).slice(0, (compact ? 3 : 5) - eaten.length);
  const [first, ...rest] = waiting;
  const laid = [...(first ? [{ item: first, was: false }] : []), ...eaten.map((item) => ({ item, was: true })), ...rest.map((item) => ({ item, was: false }))];
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -5 }, { scale: 1 + press.get() * 0.1 }] }));
  const mat = scallops(width, height);
  return (
    <View style={{ width, height, transform: [{ rotate: '-1.4deg' }] }}>
      <Shade width={width} height={height} />
      <Svg width={width + 10} height={height + 14} style={styles.art}>
        <Defs><ClipPath id={id}><Path d={mat} /></ClipPath></Defs>
        <Path d={mat} fill="#F4EAD3" />
        <G clipPath={`url(#${id})`}><Rect y={height * 0.55} width={width} height={height} fill="#D8C8A4" opacity={0.16} /></G>
        <Rect x={4.5} y={4.5} width={width - 9} height={height - 9} fill="none" stroke="#B5402B" strokeWidth={1.5} />
        <Rect x={6.8} y={6.8} width={width - 13.6} height={height - 13.6} fill="none" stroke="#B5402B" strokeWidth={0.6} />
      </Svg>
      <View style={[styles.map, { left: 8, top: 8, width: width - 16, height: mapH }]}><Streets width={width - 16} height={mapH} /></View>
      {laid.slice(0, compact ? 3 : 5).map(({ item, was }, i) => {
        const [x, y] = TABLES[i];
        const at = { left: 8 + x * (width - 16) - plate / 2, top: 6 + y * mapH - plate / 2 + 5 };
        return (
          <Animated.View key={item.id} style={[styles.place, at, i === 0 && !was && lift]}>
            <Place size={plate} cuisine={item.group} done={was} next={i === 0 && !was} />
          </Animated.View>
        );
      })}
      <View style={[styles.card, { height: card - 4 }]}>
        <Words face={font.barlow.bold} size={name.size} set colour="#A2371F" leading={1.04} lines={2} caps align="center" track={0.5}>{name.text}</Words>
        <Words face={font.mono.medium} size={compact ? 10 : 11} colour="#5B4A3B" leading={1.35}>{compact ? shortProgress(stats) : progressLine(stats, collection.wording)}</Words>
        {compact || !next ? null : <Words face={font.barlow.bold} size={14.5} colour="#2E221B" leading={1.22}>{`Next: ${shortTitle(next)}`}</Words>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  map: { position: 'absolute', overflow: 'hidden' },
  place: { position: 'absolute' },
  card: {
    position: 'absolute', left: 8, right: 8, bottom: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5,
    backgroundColor: '#F4EAD3', borderTopWidth: 1.5, borderTopColor: '#B5402B',
  },
});
