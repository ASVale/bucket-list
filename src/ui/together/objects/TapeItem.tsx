import { StyleSheet, View } from 'react-native';

import { woundOf } from '@/forms/tape-shelf/look';
import { font } from '@/theme/fonts';

import { CassetteFace, tapeOf } from '../../launcher/art/Tape';
import { useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import type { DressedItemProps } from './shared';

/** Something to watch: taped, and the name written on it. */
export function TapeItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const look = tapeOf(item, false);
  const labelH = height * 0.57;
  const name = setName(item.title, { width: width * 0.89 - (small ? 14 : 28), height: labelH * 0.64, ratio: 0.64, leading: 1.02, min: small ? 9.5 : 18, max: (small ? 19 : 36) * t, lines: 2 });
  const { year, seasons } = item.facts ?? {};
  const detail = [year, typeof seasons === 'number' ? `${seasons} series` : null].filter(Boolean).join(', ');
  return (
    <CassetteFace width={width} height={height} accent={look.accent} wound={woundOf(item)} length={small ? '' : look.length}>
      <View style={[styles.written, { height: labelH * 0.76, paddingTop: labelH * 0.1, paddingHorizontal: small ? 7 : 14 }]}>
        <Words set face={font.marker.regular} size={name.size} colour="#1C1E2A" leading={1.02} lines={2}>{name.text}</Words>
      </View>
      {detail && !small ? (
        <View style={[styles.detail, t > 1 && styles.larger]}><Words set face={font.mono.medium} size={12.5 * Math.min(t, 1.2)} colour="#4B463B" leading={1.2}>{detail}</Words></View>
      ) : null}
    </CassetteFace>
  );
}

const styles = StyleSheet.create({
  written: { justifyContent: 'center' },
  detail: { position: 'absolute', left: 14, bottom: 5 },
  // Clear of the line ruled over it.
  larger: { bottom: 1.5 },
});
