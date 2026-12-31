import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { ScarfArt, scarfOf } from '../../launcher/art/Scarf';
import { useLettering, Words } from '../../launcher/art/Words';
import { fitWords } from '../../launcher/format';
import { largerName } from './larger';
import type { DressedItemProps } from './shared';

/** A ground: the club's scarf laid out, and a luggage label for the ground itself. */
export function ScarfItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const look = scarfOf(item, look5(item.id));
  const across = height * (small ? 0.5 : 0.48);
  const ground = item.subtitle ?? item.group ?? item.title;
  const tagW = width * (small ? 0.76 : 0.66);
  const tagH = height * (small ? 0.36 : 0.36);
  const room = tagW - tagH * 0.62 - 8;
  const usual = fitWords(ground, room, 0.44, small ? 10 : 16, small ? 16 : 27, 2);
  // The label is as deep as it is: larger, but on two lines only as far as they go on it.
  const size = largerName(ground, usual, t, small ? 16 : 27, { width: room, height: tagH * 0.94, ratio: 0.48, leading: 1.06, lines: 2 });
  return (
    <View style={{ width, height }}>
      {/* A scarf is drawn hanging; this one is turned on its side to be read. */}
      <View style={{ position: 'absolute', left: (width - across) / 2, top: (across - width) / 2 + height * 0.05, transform: [{ rotate: '-92deg' }] }}>
        <ScarfArt look={look} width={across} height={width} flat />
      </View>
      <View style={[styles.tag, { left: width * (small ? 0.17 : 0.26), top: height * 0.6, width: tagW, height: tagH }]}>
        <Svg width={tagW + 6} height={tagH + 6} style={styles.art}>
          <Path d={`M${tagH * 0.3} 0H${tagW}V${tagH}H${tagH * 0.3}L0 ${tagH * 0.72}V${tagH * 0.28}Z`} fill="#1E1408" opacity={0.3} transform="translate(2 3)" />
          <Path d={`M${tagH * 0.3} 0H${tagW}V${tagH}H${tagH * 0.3}L0 ${tagH * 0.72}V${tagH * 0.28}Z`} fill="#E6CF9F" />
          <Path d={`M${tagH * 0.3} 0.8H${tagW}`} stroke="#FFF3D3" strokeWidth={1} />
          <Circle cx={tagH * 0.3} cy={tagH / 2} r={tagH * 0.13} fill="#B3402B" />
          <Circle cx={tagH * 0.3} cy={tagH / 2} r={tagH * 0.06} fill="#5B4A2B" />
          <Path d={`M${tagH * 0.3} ${tagH / 2}Q${-tagH * 0.1} ${tagH * 0.2} ${tagH * 0.1} ${-tagH * 0.35}`} stroke="#6B5630" strokeWidth={1.2} fill="none" />
        </Svg>
        <Words set face={font.barlow.bold} size={size} colour="#3F3018" leading={1.06} lines={2} style={{ marginLeft: tagH * 0.54, marginRight: 6 }}>{ground}</Words>
      </View>
    </View>
  );
}

/** Which of the patterns: the same for a club wherever it turns up. */
const look5 = (id: string) => [...id].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) % 9973, 7);

const styles = StyleSheet.create({
  tag: { position: 'absolute', justifyContent: 'center', transform: [{ rotate: '2.5deg' }] },
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
});
