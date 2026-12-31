import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { clothOf, Glasses, SpineArt, type Cloth } from '../art/Book';
import { artUnit, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** The list's own volume: claret cloth, stamped in gold. */
const OWN: Cloth = { cloth: '#6B1E2A', ink: '#F0D690', second: '#C99F47', seed: 0 };
/** A group's: the same, in blue. */
const SECOND: Cloth = { ...OWN, cloth: '#1F4E79' };
/** How each lies: in from the left and short of the right, as shares of the width. */
const LIE = [[0.05, 0.03], [0, 0.07]] as const;

function Lying({ look, width, height, out, press }: { look: Cloth; width: number; height: number; out: number; press: SharedValue<number> }) {
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: press.get() * out }] }));
  return <Animated.View style={[{ width, height }, slide]}><SpineArt width={width} height={height} look={look} /></Animated.View>;
}

/**
 * Books: the pile by the bed. The list's own volume is on top, with somebody's
 * glasses on it where there is room, and two more are under it, a ribbon in one.
 * Held down, that one starts to come out.
 */
export function BooksMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const glasses = height < 150 ? 0 : 17;
  const each = Math.round(20 * u);
  const topH = height - glasses - (each + 1) * 2 - 4;
  const topW = width * 0.95;
  const inset = 15 * u;
  const name = setName(collection.title, { width: topW - inset * 2 - 6, height: topH - 18 * u, ratio: 0.55, leading: 1.03, min: 10.5, max: 32 * u * k, lines: 3, fewer: 0.88 });
  return (
    <View style={{ width, height, justifyContent: 'flex-end', paddingBottom: 4 }}>
      {glasses ? <View style={styles.glasses}><Glasses width={62} /></View> : null}
      <View style={{ width: topW, height: topH, marginLeft: width * 0.02, alignItems: 'center', justifyContent: 'center', marginBottom: 1, zIndex: 9 }}>
        <SpineArt width={topW} height={topH} look={ours ? SECOND : OWN} />
        <Svg width={topW} height={topH} style={styles.stamp}>
          <Path d={`M${inset} 5H${topW - inset}M${inset} ${topH - 5}H${topW - inset}`} stroke="#C99F47" strokeWidth={0.9} />
        </Svg>
        <Words face={font.dmSerif.regular} size={name.size} set colour="#F0D690" leading={1.03} lines={3} align="center" style={{ maxWidth: topW - inset * 2 }}>{name.text}</Words>
      </View>
      {LIE.map(([left, right], i) => (
        <View key={left} style={{ marginLeft: width * left, marginBottom: 1, zIndex: 2 - i }}>
          {i === 0 ? (
            <Svg width={14} height={each + 22} style={styles.ribbon}>
              <Path d="M2 0H10L10.5 34L6 29.5L1.5 35Z" fill="#7C1712" transform="translate(1.5 1.5)" opacity={0.5} />
              <Path d="M2 0H10L10.5 34L6 29.5L1.5 35Z" fill="#B3261E" />
              <Path d="M3.4 0L3.6 31" stroke="#E06A5C" strokeWidth={0.9} />
            </Svg>
          ) : null}
          <Lying look={clothOf({ id: `${collection.id}/${i}` })} width={width * (1 - left - right)} height={each} out={i === 0 ? 11 : 0} press={press} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  glasses: { position: 'absolute', right: 26, top: 0, zIndex: 10 },
  stamp: { position: 'absolute', left: 0, top: 0 },
  // It hangs out of the pages, over the front of the book below.
  ribbon: { position: 'absolute', right: 18, top: 8, zIndex: 3, overflow: 'visible' },
});
