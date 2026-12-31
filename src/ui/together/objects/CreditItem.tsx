import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { decoFrame, DecoRule, FilmStrip, GOLD, LAMP, rays } from '../../launcher/art/FilmStrip';
import { useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A film: its title card, one frame of the reel. */
export function CreditItem({ item, width, height, small }: DressedItemProps) {
  const larger = useLettering();
  const edge = small ? 11 : 20;
  const lead = small ? 5 : 10;
  const [w, h] = [width - lead * 2, height - edge * 2];
  const [year, minutes] = [item.facts?.year, item.facts?.minutes];
  const set = (t: number) => setName(item.title, { width: w - (small ? 22 : 52), height: h - (small ? 26 : 84 + 46 * (t - 1)), ratio: 0.7, leading: 1.08, min: small ? 9 : 17, max: (small ? 17 : 32) * t, lines: 3 });
  // A long name keeps all its words, and then nothing on the card is larger.
  const t = set(larger).text === item.title ? larger : 1;
  const name = set(t);
  const foot = [year, typeof minutes === 'number' ? `${minutes} minutes` : null].filter(Boolean).join(', ');
  const by = item.subtitle ? `${item.subtitle} presents` : '';
  const step = small ? 5 : 10;
  return (
    <View style={{ width, height }}>
      <FilmStrip width={width} height={height} edge={edge} frames={[[lead, w]]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={decoFrame(lead + 5, edge + 4, w - 10, h - 8, step)} fill="none" stroke={GOLD} strokeWidth={small ? 0.8 : 1.2} />
        {small ? null : (
          <>
            <Path d={decoFrame(lead + 9, edge + 8, w - 18, h - 16, step)} fill="none" stroke={GOLD} strokeOpacity={0.4} strokeWidth={0.8} />
            <Path d={[[false, false], [true, false], [false, true], [true, true]].map(([right, low]) => rays(lead + (right ? w - 22 : 22), edge + (low ? h - 21 : 21), 16, right, low)).join('')} stroke={GOLD} strokeWidth={1.1} strokeLinecap="round" />
          </>
        )}
      </Svg>
      <View style={[styles.words, { paddingHorizontal: lead + (small ? 9 : 24) }]}>
        {!small && by ? <Words set face={font.bodoni.semiboldItalic} size={largerLine(by, 15, t, w - 96, 0.5)} colour={GOLD} align="center" style={styles.by}>{by}</Words> : null}
        <Words set face={font.cinzel.bold} size={name.size} colour={LAMP} leading={1.08} lines={3} align="center">{name.text}</Words>
        <View style={{ marginVertical: small ? 2 : 7 }}><DecoRule width={w * 0.5} /></View>
        {foot && !small ? <Words set face={font.bodoni.semiboldItalic} size={largerLine(foot, 16, t, w - 96, 0.5)} colour="#D9D0B9" align="center">{foot}</Words> : null}
        {small && year && name.lines === 1 ? <Words set face={font.bodoni.semiboldItalic} size={11 * t} colour="#D9D0B9">{String(year)}</Words> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  by: { marginBottom: 6 },
});
