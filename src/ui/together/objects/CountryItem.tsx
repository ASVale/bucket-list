import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Shade } from '../../launcher/art/Shade';
import { worldSpot } from '../../launcher/art/shapes';
import { useLettering, Words } from '../../launcher/art/Words';
import { ScratchWorld } from '../../launcher/art/World';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A country: the piece of the scratch map it is on, with its own leaf rubbed off. */
export function CountryItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const pad = small ? 5 : 10;
  const name = setName(item.title, { width: width - pad * 4, height: small ? 30 : 56 * t, ratio: 0.72, leading: 1.04, min: small ? 8.5 : 15, max: (small ? 15 : 27) * t, lines: 2 });
  const foot = Math.round(name.lines * name.size * 1.04 + (small ? 9 : (item.group ? 34 : 20) * t));
  const [w, h] = [width - pad * 2, height - foot - pad];
  // A neighbourhood of it: about a sixth of the way round the world.
  const across = small ? 128 : 165;
  const down = (h / w) * across;
  const at = item.lat !== undefined && item.lng !== undefined ? worldSpot(item.lat, item.lng) : null;
  const crop = at
    ? { x: Math.max(0, Math.min(720 - across, at.x - across / 2)), y: Math.max(4, Math.min(333 - down, at.y - down / 2)), w: across, h: down }
    : { x: 18, y: 12, w: 690, h: 305 };
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.sheet, { width, height }]}>
        <View style={{ marginLeft: pad, marginTop: pad, width: w, height: h, overflow: 'hidden' }}>
          <ScratchWorld width={w} height={h} crop={crop} done={[item]} next={item} />
        </View>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path d={`M${pad} ${pad}h${w}v${h}h${-w}z`} fill="none" stroke="#E8CF86" strokeOpacity={0.75} strokeWidth={small ? 0.7 : 1.1} />
        </Svg>
        <View style={[styles.words, { height: foot }]}>
          <Words set face={font.jost.bold} size={name.size} colour="#F1DC9A" leading={1.04} lines={2} caps track={name.size * 0.1} align="center">{name.text}</Words>
          {item.group && !small ? <Words set face={font.mono.medium} size={largerLine(item.group, 12.5, t, width - pad * 2)} colour="#C3CCE0" leading={1.3}>{item.group}</Words> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: '#14213D', borderRadius: 1.5 },
  words: { alignItems: 'center', justifyContent: 'center' },
});
