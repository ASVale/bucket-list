import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Contours, hash, MapBorder } from '../../launcher/art/Ground';
import { Shade } from '../../launcher/art/Shade';
import { useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A national park: a corner of the survey sheet, its hills washed in once they have been walked. */
export function HillItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const seed = hash(item.id);
  const plateW = width * (small ? 0.86 : 0.78);
  const name = setName(item.title, { width: plateW - (small ? 12 : 30), height: small ? 34 : 60 * t, ratio: 0.55, leading: 1.02, min: small ? 11 : 18, max: (small ? 17 : 29) * t, lines: 2 });
  const detail = item.subtitle ?? item.group;
  const plateH = Math.round(name.lines * name.size * 1.02 + (small ? 10 : (detail ? 38 : 22) * t));
  const across = Math.max(width, height) * 1.5;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.sheet, { width, height }]}>
        <View style={{ position: 'absolute', left: (width - across) / 2 + ((seed % 9) - 4) * width * 0.03, top: (height - across) / 2 - height * 0.12 }}>
          <Contours size={across} washed turn={seed % 360} line={small ? 0.7 : 1.1} />
        </View>
      </View>
      <MapBorder width={width} height={height} inset={small ? 3 : 6} />
      <View style={[styles.plate, { left: (width - plateW) / 2, width: plateW, height: plateH, bottom: small ? 10 : 20 }]}>
        <Svg width={plateW + 4} height={plateH + 5} style={StyleSheet.absoluteFill}>
          <Rect x={1.5} y={2.5} width={plateW} height={plateH} fill="#3A2E1D" opacity={0.3} />
          <Rect width={plateW} height={plateH} fill="#F7F0DE" stroke="#3A2E1D" strokeWidth={1} />
          <Path d={`M6 3H${plateW - 6}Q${plateW - 6} 6 ${plateW - 3} 6V${plateH - 6}Q${plateW - 6} ${plateH - 6} ${plateW - 6} ${plateH - 3}H6Q6 ${plateH - 6} 3 ${plateH - 6}V6Q6 6 6 3Z`} fill="none" stroke="#3A2E1D" strokeWidth={0.7} />
        </Svg>
        <Words set face={font.fell.smallCaps} size={name.size} colour="#3A2E1D" leading={1.02} lines={2} align="center">{name.text}</Words>
        {detail && !small ? <Words set face={font.mono.medium} size={largerLine(detail, 12, t, plateW - 16)} colour="#A3301F" leading={1.4} align="center">{detail}</Words> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', overflow: 'hidden', backgroundColor: '#EFE6CC' },
  plate: { position: 'absolute', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
