import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { font } from '@/theme/fonts';

import { FellPaper, hash, topOnRidge } from '../../launcher/art/Ground';
import { useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A fell: its own stretch of the skyline in cut paper, the flag on its top. */
export function FellItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const metres = item.facts?.heightM;
  const name = setName(item.title, { width: width - (small ? 16 : 34), height: small ? 32 : 60 * t, ratio: 0.48, leading: 1.04, min: small ? 12 : 20, max: (small ? 19 : 34) * t, lines: 2 });
  const foot = Math.round(name.lines * name.size * 1.04 + (small ? 18 : 32) * t);
  const high = typeof metres !== 'number' ? '' : small ? `${metres} m` : `${metres} m, ${Math.round(metres * 3.28084).toLocaleString('en-GB')} ft`;
  const top = topOnRidge(item.id);
  // Not on this skyline: some other piece of it, always the same one.
  const across = 250;
  const middle = top ? top[1] : 130 + (hash(item.id) % 460);
  const from = Math.max(0, Math.min(720 - across, middle - across / 2));
  return (
    <View style={[styles.card, { width, height }]}>
      <LinearGradient colors={['#A9C8CE', '#E6E3CC', '#F8E3B4']} style={[StyleSheet.absoluteFill, styles.sky]} />
      <View style={styles.paper}><FellPaper width={width} height={height} foot={foot} from={from} across={across} done={[]} next={item} marks={small ? 1 : 1.7} /></View>
      <View style={[styles.words, { height: foot }]}>
        <Words set face={font.dmSerif.regular} size={name.size} colour="#F3ECDA" leading={1.04} lines={2} align="center">{name.text}</Words>
        {high ? <Words set face={font.mono.medium} size={largerLine(high, small ? 10.5 : 14, t, width - 16)} colour="#FFE2A0" leading={1.35}>{high}</Words> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 2, boxShadow: '3px 8px 13px rgba(16,30,34,0.32), 0px 2px 2px rgba(16,30,34,0.28)' },
  sky: { borderRadius: 2 },
  paper: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 2 },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
