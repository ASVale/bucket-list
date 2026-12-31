import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { BritainSheet, Contours, MapBorder } from '../art/Ground';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/** The printed panel a survey sheet has its title in. */
function Cartouche({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width + 4} height={height + 5} style={styles.art}>
      <Rect x={1.5} y={2.5} width={width} height={height} fill="#3A2E1D" opacity={0.22} />
      <Rect width={width} height={height} fill="#F7F0DE" stroke="#3A2E1D" strokeWidth={0.9} />
      <Path d={`M6 2.6H${width - 6}Q${width - 6} 6 ${width - 2.6} 6V${height - 6}Q${width - 6} ${height - 6} ${width - 6} ${height - 2.6}H6Q6 ${height - 6} 2.6 ${height - 6}V6Q6 6 6 2.6Z`} fill="none" stroke="#3A2E1D" strokeWidth={0.7} />
    </Svg>
  );
}

/**
 * National parks: a survey sheet of Britain with the hills coloured in where
 * they have been walked. Small, it is one hill close to. Held down, the pencil
 * that did the colouring rolls.
 */
export function ContourMiniature({ collection, stats, next, todo = [], done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const roll = useAnimatedStyle(() => ({ transform: [{ rotate: `${-58 + press.get() * 9}deg` }, { translateX: press.get() * 3 }] }));
  const plateW = compact ? width - 18 : Math.round(width * 0.46);
  const name = setName(collection.title, {
    width: plateW - (compact ? 14 : 16), height: (compact ? (width < 100 ? 38 : 32) : 62) * k, ratio: 0.55, leading: 1.04, min: compact ? 11 : 12, max: (compact ? 16 : 19) * k, lines: compact && width >= 100 ? 2 : 3,
  });
  const plateH = Math.round(name.lines * name.size * 1.04 + (compact ? 22 : 27) * k);
  const sea = compact ? '#EFE6CC' : '#DDE8E1';
  return (
    <View style={{ width, height, transform: [{ rotate: '1.1deg' }] }}>
      <View style={[styles.sheet, { width, height, backgroundColor: sea }]}>
        {compact ? (
          <View style={{ position: 'absolute', left: width * -0.32, top: height * -0.12 }}>
            <Contours size={width * 1.62} washed={done.length > 0} turn={64} line={0.7} />
          </View>
        ) : (
          <View style={{ position: 'absolute', left: -2, top: 9 }}>
            <BritainSheet width={width * 0.74} height={height - 18} done={done} todo={todo} next={next} />
          </View>
        )}
      </View>
      <MapBorder width={width} height={height} inset={compact ? 3 : 4} />
      <View style={[styles.plate, compact ? { left: 9, top: 9 } : { right: 11, top: 12 }, { width: plateW, height: plateH }]}>
        <Cartouche width={plateW} height={plateH} />
        <Words face={font.fell.smallCaps} size={name.size} set colour="#3A2E1D" leading={1.04} lines={3} align="center">{name.text}</Words>
        <Words face={font.mono.medium} size={compact ? 9.5 : 10} colour="#A3301F" leading={1.35} align="center">{compact || plateW < 92 ? shortProgress(stats) : progressLine(stats, collection.wording).replace(collection.wording.done, '').trim()}</Words>
      </View>
      {compact || !next ? null : (
        <View style={[styles.next, { width: width * 0.36 }]}>
          <Words face={font.fell.smallCaps} size={11.5} colour="#BE3427" align="right">next</Words>
          <Words face={font.fell.smallCaps} size={13.5} colour="#3A2E1D" lines={2} leading={1.02} align="right">{shortTitle(next)}</Words>
        </View>
      )}
      {compact ? (
        <Animated.View style={[styles.pencil, roll]}>
          <Svg width={58} height={14} viewBox="0 0 58 14">
            <Path d="M3 9L46 9L57 12L46 14L3 14Z" fill="#2A1D10" opacity={0.25} />
            <Path d="M2 2H45V10H2Q0 6 2 2Z" fill="#5E8F4E" />
            <Path d="M2 2H45V4.6H1.2Z" fill="#8CBB76" />
            <Path d="M1.2 7.6H45V10H2Z" fill="#3F6A34" />
            <Path d="M45 2L56 6L45 10Q43 6 45 2Z" fill="#EBCB9A" />
            <Path d="M52.5 4.7L57 6L52.5 7.3Z" fill="#3F6A34" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', overflow: 'hidden', boxShadow: '3px 8px 13px rgba(50,40,20,0.32), 0px 1px 2px rgba(50,40,20,0.3)' },
  art: { position: 'absolute', left: 0, top: 0 },
  plate: { position: 'absolute', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  next: { position: 'absolute', right: 13, bottom: 13 },
  pencil: { position: 'absolute', right: -10, bottom: 18 },
});
