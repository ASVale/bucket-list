import { StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { CassetteFace, TapeSpine } from '../art/Tape';
import { artUnit, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/**
 * TV: a tape with the list's name on its label, wound on as far as the list has
 * got, lying on another. Held down, its reels turn.
 */
export function TapeMiniature({ collection, stats, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const spine = Math.round(17 * u);
  const under = height < 150 ? 1 : 2;
  const faceH = height - under * (spine + 1) - 3;
  const faceW = width * 0.97;
  const labelH = faceH * 0.57;
  const name = setName(collection.title, { width: faceW * 0.89 - 20, height: labelH * 0.74, ratio: 0.63, leading: 1, min: 9.5, max: 32 * u * k, lines: 3 });
  return (
    <View style={{ width, height }}>
      <View style={{ marginLeft: width * 0.03, zIndex: 1, marginBottom: 1, transform: [{ rotate: '-0.5deg' }] }}>
        <CassetteFace width={faceW} height={faceH} accent={ours ? '#1E56B0' : '#B3202A'} wound={(stats?.percent ?? 0) / 100} press={press} length="" ruled={false}>
          <View style={[styles.written, { height: labelH, paddingTop: labelH * 0.12 }]}>
            <Words face={font.marker.regular} size={name.size} set colour={ours ? '#1B3F8F' : '#1C1E2A'} leading={1} lines={3}>{name.text}</Words>
          </View>
        </CassetteFace>
      </View>
      {Array.from({ length: under }, (_, i) => (
        <View key={i} style={{ marginLeft: i ? width * 0.04 : 0, marginBottom: 1, transform: [{ rotate: i ? '0.4deg' : '0deg' }] }}>
          <TapeSpine width={width * (i ? 0.96 : 0.98)} height={spine} title="" accent={i ? '#24445C' : '#C98A1B'} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  written: { paddingHorizontal: 9, justifyContent: 'center' },
});
