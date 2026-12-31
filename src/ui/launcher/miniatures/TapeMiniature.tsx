import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { CassetteFace, tapeOf, TapeSpine } from '../art/Tape';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/**
 * TV: a tape with the list's name on its label, wound on as far as the list has
 * got, lying on the next two to watch. Held down, its reels turn.
 */
export function TapeMiniature({ collection, stats, next, todo, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const shared = !!collection.sharedWith;
  const under = (todo ?? (next ? [next] : [])).slice(0, compact ? 1 : 2);
  const spine = compact ? 20 : 25;
  const count = compact ? shortProgress(stats) : progressLine(stats, collection.wording);
  const faceH = height - under.length * (spine + 1) - 3;
  const faceW = width * 0.97;
  const labelW = faceW * 0.89;
  const labelH = faceH * 0.57;
  const name = setName(collection.title, {
    width: labelW - 16, height: labelH * (compact ? 0.56 : 0.62), ratio: 0.63, leading: 1.02, min: compact ? 11 : 14, max: (compact ? 16 : 25) * k, lines: 2,
  });
  return (
    <View style={{ width, height }}>
      <View style={{ marginLeft: width * 0.03, zIndex: 1, marginBottom: 1, transform: [{ rotate: '-0.5deg' }] }}>
        <CassetteFace width={faceW} height={faceH} accent="#B3202A" wound={(stats?.percent ?? 0) / 100} press={press} length={compact || count.length * 6.4 * k + 52 > labelW ? '' : 'E-240'}>
          <View style={[styles.written, { height: labelH * 0.76, paddingTop: labelH * 0.1 }]}>
            <Words face={font.marker.regular} size={name.size} set colour="#1C1E2A" leading={1.02} lines={2}>{name.text}</Words>
          </View>
          <View style={styles.count}>
            <Words face={font.mono.medium} size={compact ? 9.5 : 10.5} colour="#4B463B" leading={1.15}>{count}</Words>
          </View>
        </CassetteFace>
      </View>
      {under.map((item, i) => {
        const w = width * (i ? 0.96 : 0.98);
        return (
          <View key={item.id} style={{ marginLeft: i ? width * 0.04 : 0, marginBottom: 1, transform: [{ rotate: i ? '0.4deg' : '0deg' }] }}>
            <TapeSpine width={w} height={spine} title={shortTitle(item)} accent={tapeOf(item, shared).accent} />
            {/* The yellow note on the one that is next. */}
            {i === 0 && !compact ? (
              <View style={styles.note}>
                <Svg width={36} height={22} style={StyleSheet.absoluteFill}>
                  <Path d="M1 2L33 0L34 15Q29 17 27 19L2 20Z" fill="#3A2A05" opacity={0.3} transform="translate(1.5 2)" />
                  <Path d="M1 2L33 0L34 15Q29 17 27 19L2 20Z" fill="#F5EE4A" />
                  <Path d="M34 15Q29 17 27 19L26.5 14.5Z" fill="#CFC72E" />
                </Svg>
                <Words face={font.marker.regular} size={10.5} colour="#23221A" align="center">next</Words>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  written: { paddingHorizontal: 8, justifyContent: 'center' },
  count: { position: 'absolute', left: 8, bottom: 2 },
  note: { position: 'absolute', right: 6, top: 5, width: 34, height: 20, justifyContent: 'center', transform: [{ rotate: '-5deg' }] },
});
