import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { BookSpine, Glasses, SpineArt, type Cloth } from '../art/Book';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

/** The list's own volume: claret cloth, stamped in gold. */
const OWN: Cloth = { cloth: '#6B1E2A', ink: '#F0D690', second: '#C99F47', seed: 0 };
/** How each lies: in from the left and short of the right, as shares of the width. */
const LIE: readonly (readonly [number, number])[] = [[0.05, 0.03], [0, 0.07], [0.08, 0], [0.02, 0.05]];

function Lying({ item, width, height, out, ribbon, press }: { item: ItemView; width: number; height: number; out: number; ribbon: boolean; press: SharedValue<number> }) {
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: press.get() * out }] }));
  return <Animated.View style={slide}><BookSpine item={item} width={width} height={height} ribbon={ribbon} /></Animated.View>;
}

/**
 * Books: the pile by the bed. The list's own volume is on top with somebody's
 * glasses on it, and the next few are under it, ribbon in the one that is next.
 * Held down, that one starts to come out.
 */
export function BooksMiniature({ collection, stats, next, todo, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const glasses = compact ? 0 : 17;
  const most = compact ? 2 : 3;
  const narrow = compact === true && width < 115;
  const under = (todo ?? (next ? [next] : [])).slice(0, most);
  // Given more height than it asked for, the books are thicker: all of them.
  const each = compact ? 21 : Math.max(28, Math.min(38, (height - glasses - 72) / 3));
  const pile = under.length * (each + 1);
  const topH = height - glasses - pile - 4;
  const name = setName(collection.title, {
    width: width * 0.93 - (compact ? 28 : 42), height: topH - (compact ? 24 : 27) * k, ratio: 0.57, leading: 1.05, min: compact ? 12 : 15, max: (compact ? 21 : 27) * k, lines: compact ? 3 : 2,
  });
  const topW = width * 0.95;
  return (
    <View style={{ width, height, justifyContent: 'flex-end', paddingBottom: 4 }}>
      {glasses ? <View style={styles.glasses}><Glasses width={62} /></View> : null}
      <View style={{ width: topW, height: topH, marginLeft: width * 0.02, alignItems: 'center', justifyContent: 'center', marginBottom: 1, zIndex: 9 }}>
        <SpineArt width={topW} height={topH} look={OWN} />
        <Svg width={topW} height={topH} style={styles.stamp}>
          <Path d={`M${compact ? 15 : 18} 5H${topW - (compact ? 15 : 18)}M${compact ? 15 : 18} ${topH - 5}H${topW - (compact ? 15 : 18)}`} stroke="#C99F47" strokeWidth={0.9} />
        </Svg>
        <Words face={font.dmSerif.regular} size={name.size} set colour="#F0D690" leading={1.05} lines={3} align="center" style={{ maxWidth: topW - (compact ? 22 : 40) }}>{name.text}</Words>
        <Words face={font.jost.bold} size={compact ? 10.5 : 11.5} colour="#E6CFA0" leading={1.4} track={0.3} align="center">
          {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
        </Words>
      </View>
      {under.map((item, i) => {
        const [left, right] = LIE[i].map((share) => (narrow ? share * 0.4 : share));
        return (
          <View key={item.id} style={{ marginLeft: width * left, marginBottom: 1, zIndex: most - i }}>
            {i === 0 ? (
              <Svg width={14} height={each + 22} style={[styles.ribbon, narrow && styles.ribbonNarrow]}>
                <Path d="M2 0H10L10.5 34L6 29.5L1.5 35Z" fill="#7C1712" transform="translate(1.5 1.5)" opacity={0.5} />
                <Path d="M2 0H10L10.5 34L6 29.5L1.5 35Z" fill="#B3261E" />
                <Path d="M3.4 0L3.6 31" stroke="#E06A5C" strokeWidth={0.9} />
              </Svg>
            ) : null}
            <Lying item={item} width={width * (1 - left - right)} height={each} out={i === 0 ? 11 : 0} ribbon={i === 0 || (narrow)} press={press} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  glasses: { position: 'absolute', right: 26, top: 0, zIndex: 10 },
  stamp: { position: 'absolute', left: 0, top: 0 },
  // It hangs out of the pages, over the front of the books below.
  ribbon: { position: 'absolute', right: 18, top: 8, zIndex: 3, overflow: 'visible' },
  // At the very end, clear of the titles.
  ribbonNarrow: { right: 5 },
});
