import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Place, scallops, Streets } from '../../launcher/art/Ground';
import { Shade } from '../../launcher/art/Shade';
import { useArtId, useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A restaurant: a place laid on the paper mat, over the streets it is in. */
export function PlaceItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const id = useArtId('laid');
  const pad = small ? 6 : 11;
  const name = setName(item.title, { width: width - pad * 4, height: small ? 34 : 62 * t, ratio: 0.5, leading: 1.02, min: small ? 12 : 20, max: (small ? 19 : 34) * t, lines: 2 });
  const detail = [item.group, item.subtitle, item.facts?.price].filter((one) => typeof one === 'string' && one).join(' · ');
  const foot = Math.round(name.lines * name.size * 1.02 + (small ? 9 : (detail ? 36 : 20) * t));
  const mapH = height - foot - pad * 2;
  const plate = Math.min(width * 0.86, mapH * (small ? 1.3 : 1.24));
  const mat = scallops(width, height);
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width + 6} height={height + 6} style={styles.art}>
        <Defs><ClipPath id={id}><Path d={mat} /></ClipPath></Defs>
        <Path d={mat} fill="#F4EAD3" />
        <Rect x={pad - 3} y={pad - 3} width={width - pad * 2 + 6} height={height - pad * 2 + 6} fill="none" stroke="#B5402B" strokeWidth={small ? 1.2 : 2} />
      </Svg>
      <View style={{ position: 'absolute', left: pad, top: pad, width: width - pad * 2, height: mapH, overflow: 'hidden' }}>
        <Streets width={width - pad * 2} height={mapH} />
      </View>
      <View style={{ position: 'absolute', left: (width - plate) / 2, top: pad + (mapH - plate) / 2 }}>
        <Place size={plate} cuisine={item.group} done={item.status === 'done'} letters />
      </View>
      <View style={[styles.words, { height: foot, bottom: pad - 1, paddingHorizontal: pad }]}>
        <Words set face={font.barlow.bold} size={name.size} colour="#A2371F" leading={1.02} lines={2} caps align="center" track={0.4}>{name.text}</Words>
        {detail && !small ? <Words set face={font.mono.medium} size={largerLine(detail, 12.5, t, width - pad * 4)} colour="#5B4A3B" leading={1.4}>{detail}</Words> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
});
