import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Place, scallops, Streets } from '../art/Ground';
import { Shade } from '../art/Shade';
import { artUnit, useArtId, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** Where the tables are on the mat, as shares of it, none on top of another. */
const TABLES = [[0.3, 0.3], [0.74, 0.2], [0.54, 0.62], [0.86, 0.56], [0.14, 0.68]] as const;

/** Restaurants: a paper placemat with the streets printed on it and a place laid at each table. Held down, one plate is lifted. */
export function TableMapMiniature({ collection, todo = [], done = [], ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('mat');
  const u = artUnit(width, height);
  const name = setName(collection.title, { width: width - 28 * u, height: height * 0.42, ratio: 0.51, leading: 1, min: 13, max: 34 * u * k, lines: 2 });
  const card = Math.round(name.lines * name.size + 15 * u);
  const mapH = height - card - 7;
  const plate = Math.min(42, mapH * 0.52);
  // Plates rimmed for what is cooked where, or for nowhere in particular.
  const tables = [...todo.slice(0, 2), ...done.slice(0, 3)];
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -5 }, { scale: 1 + press.get() * 0.1 }] }));
  const print = ours ? '#2F5D4A' : '#B5402B';
  const mat = scallops(width, height);
  return (
    <View style={{ width, height, transform: [{ rotate: '-1.4deg' }] }}>
      <Shade width={width} height={height} />
      <Svg width={width + 10} height={height + 14} style={styles.art}>
        <Defs><ClipPath id={id}><Path d={mat} /></ClipPath></Defs>
        <Path d={mat} fill="#F4EAD3" />
        <G clipPath={`url(#${id})`}><Rect y={height * 0.55} width={width} height={height} fill="#D8C8A4" opacity={0.16} /></G>
        <Rect x={4.5} y={4.5} width={width - 9} height={height - 9} fill="none" stroke={print} strokeWidth={1.5} />
        <Rect x={6.8} y={6.8} width={width - 13.6} height={height - 13.6} fill="none" stroke={print} strokeWidth={0.6} />
      </Svg>
      <View style={[styles.map, { left: 8, top: 8, width: width - 16, height: mapH }]}><Streets width={width - 16} height={mapH} /></View>
      {TABLES.map(([x, y], i) => {
        const at = { left: 8 + x * (width - 16) - plate / 2, top: 6 + y * mapH - plate / 2 + 5 };
        return (
          <Animated.View key={i} style={[styles.place, at, i === 0 && lift]}>
            <Place size={plate} cuisine={tables[i]?.group ?? `${i}`} done={i > 1} />
          </Animated.View>
        );
      })}
      <View style={[styles.card, { height: card - 4, borderTopColor: print }]}>
        <Words face={font.barlow.bold} size={name.size} set colour={ours ? print : '#A2371F'} leading={1} lines={2} caps align="center" track={0.4}>{name.text}</Words>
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
    backgroundColor: '#F4EAD3', borderTopWidth: 1.5,
  },
});
