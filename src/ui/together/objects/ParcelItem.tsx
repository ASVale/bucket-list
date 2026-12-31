import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { priceOf } from '@/forms/parcel-pile/rows';
import { font } from '@/theme/fonts';

import { BrownParcel } from '../../launcher/art/Parcel';
import { useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A present: in brown paper, saying what it is and who for, since it is only you looking. */
export function ParcelItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const labelW = width * (small ? 0.88 : 0.84);
  const cut = small ? 9 : 18;
  const detail = [item.group ? `for ${item.group}` : null, priceOf(item)].filter(Boolean).join(', ');
  const under = (detail ? (small ? 25 : 48) : small ? 13 : 26) * t;
  const nameH = t > 1 ? Math.max(height * 0.42, height * 0.72 - under) : height * 0.42;
  const name = setName(item.title, { width: labelW - cut - (small ? 15 : 34), height: nameH, ratio: 0.5, leading: 1.02, min: small ? 12 : 20, max: (small ? 20 : 36) * t, lines: 3 });
  const labelH = Math.min(height * 0.72, name.lines * name.size * 1.02 + under);
  return (
    <View style={{ width, height }}>
      <BrownParcel width={width} height={height} side={small ? 7 : 14} stringAt={0.87} />
      <View style={{ position: 'absolute', left: width * 0.05, top: (height - labelH) / 2 + (small ? 1 : 4), width: labelW, height: labelH, transform: [{ rotate: '-2deg' }] }}>
        <Svg width={labelW + 5} height={labelH + 6} style={styles.art}>
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill="#2A1807" opacity={0.32} transform="translate(2 3)" />
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill="#F8F0DC" />
          <Path d={`M${cut + 1.5} 3H${labelW - 3}V${labelH - 3}H${cut + 1.5}L3 ${labelH - cut - 1.5}V${cut + 1.5}Z`} fill="none" stroke="#B3261E" strokeWidth={small ? 1 : 1.6} />
          <Circle cx={cut} cy={labelH / 2} r={cut * 0.36} fill="#D7A35A" stroke="#8D6635" strokeWidth={0.8} />
          <Circle cx={cut} cy={labelH / 2} r={cut * 0.17} fill="#8D6635" />
        </Svg>
        <View style={[styles.words, { paddingLeft: cut * 1.7 }]}>
          <Words set face={font.gochi.regular} size={name.size} colour="#2A1807" leading={1.02} lines={3}>{name.text}</Words>
          {detail ? <Words set face={font.gochi.regular} size={largerLine(detail, small ? 12 : 20, t, labelW - cut * 1.7 - 14, 0.5)} colour="#B3261E" leading={1.15}>{detail}</Words> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  words: { flex: 1, justifyContent: 'center', paddingRight: 8 },
});
