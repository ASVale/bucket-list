import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { PHOTO } from '@/forms/beer-mats/photo';
import { fitTitle } from '@/forms/cinema-tickets/print';
import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { textFact } from '../../launcher/format';
import { designOf } from '@/forms/beer-mats/palette';
import { Art } from '../../pictures/Art';
import { useArtwork, type Artwork } from '../../pictures/useArtwork';
import { largerLine, largerName } from './larger';
import type { ItemObjectProps } from './shared';

const CREAM = '#F6E9C9';

/** A pub: its beer mat, in its own colour, with the ring of a wet glass on it. */
export function MatItem(props: ItemObjectProps) {
  const art = useArtwork(props.item, 'pub-signs');
  return art && art !== 'waiting' ? <PrintedMat {...props} art={art} /> : <DrawnMat {...props} blank={art === 'waiting'} />;
}

/** One with a picture on it: the same rim and rings, and the name on the plain foot of the mat, as on the bar. */
function PrintedMat({ item, width, height, art }: ItemObjectProps & { art: Artwork }) {
  const size = Math.min(width, height);
  const { shape, colour, ink } = designOf(item);
  const inset = size * PHOTO.inset;
  const across = size - inset * 2;
  const foot = size * PHOTO.foot;
  const type = Math.min(size * 0.115, (size * 0.62) / (item.title.length * 0.47));
  const corner = (by: number) => (shape === 'round' ? size / 2 : Math.max(2, size * 0.135 - by * 0.7));
  return (
    <View style={[styles.mat, { width: size, height: size, borderRadius: corner(0), backgroundColor: colour }]}>
      <View style={{ width: across, height: across, borderRadius: corner(inset), overflow: 'hidden' }}>
        <Art art={art} width={across} height={across} />
        <View style={[styles.foot, { top: foot - inset, backgroundColor: colour, borderTopColor: ink }]}>
          <Text style={[styles.title, { marginTop: size * 0.035, fontSize: Math.max(type, size * 0.066), lineHeight: size * 0.12, color: ink, maxWidth: size * 0.66 }]} allowFontScaling={false} numberOfLines={1}>
            {item.title}
          </Text>
        </View>
        <Svg width={across} height={across} style={styles.art}>
          <Path d={`M0 0H${across * 0.62}L0 ${across * 0.8}Z`} fill="#FFF3D6" opacity={0.12} />
          <Path d={`M${across * 0.86} ${across * 0.16}A${across * 0.34} ${across * 0.34} 0 1 1 ${across * 0.6} ${across * 0.03}`} fill="none" stroke="#1E0E04" strokeWidth={size * 0.026} strokeLinecap="round" opacity={0.2} />
        </Svg>
      </View>
      <View style={[styles.printedRing, { margin: size * 0.034, borderRadius: corner(size * 0.034), borderWidth: Math.max(1, size * 0.014), borderColor: ink }]} />
    </View>
  );
}

function DrawnMat({ item, width, height, small, plain, blank }: ItemObjectProps & { blank: boolean }) {
  const t = useLettering();
  const size = Math.min(width, height);
  const r = size / 2;
  const colour = textFact(item, 'colour') ?? '#A3162A';
  const usual = fitTitle(item.title, size * 0.72, 3, small ? 26 : 46, small ? 12 : 20);
  const type = largerName(item.title, usual, t, small ? 26 : 46, { width: size * 0.72, height: size * 0.5, ratio: 0.5, leading: 1.02, lines: 3 });
  // Three lines fill the mat: the small print would run into its ring.
  const full = Math.ceil((item.title.length * usual * 0.46) / (size * 0.72)) > 2 && size < 260;
  const print = (words: string) => ({ fontSize: largerLine(words, 12, t, size * 0.6), lineHeight: 18 * t });
  const rim = small ? 5 : 9;
  return (
    <View style={[styles.mat, { width: size, height: size, borderRadius: r, backgroundColor: colour }]}>
      <View style={[styles.clip, { borderRadius: r }]}>
        {plain ? null : <Grain opacity={0.5} frequency={0.7} blendMode="srcOver" style={styles.board} />}
        <Svg width={size} height={size} style={styles.art}>
          <Path
            d={`M${r * 1.62} ${r * 0.42}A${r * 0.66} ${r * 0.66} 0 1 1 ${r * 1.2} ${r * 0.14}`}
            fill="none"
            stroke="#1E0E04"
            strokeWidth={size * 0.032}
            strokeLinecap="round"
            opacity={0.2}
          />
          <Path d={`M0 0H${size}L0 ${size}Z`} fill="#FFFFFF" opacity={0.05} />
        </Svg>
      </View>
      <Svg width={size} height={size} style={styles.art}>
        <Circle cx={r} cy={r} r={r - rim} fill="none" stroke={CREAM} strokeWidth={small ? 1.8 : 3} />
        <Circle cx={r} cy={r} r={r - rim - (small ? 4 : 7)} fill="none" stroke={CREAM} strokeWidth={0.9} />
      </Svg>
      {small || full || !item.group ? null : (
        <Text style={[styles.small, print(item.group)]} allowFontScaling={false} numberOfLines={1}>
          {item.group}
        </Text>
      )}
      <Text
        style={[styles.title, { fontSize: type, lineHeight: type * 1.02, width: size * 0.76 }]}
        allowFontScaling={false}
        numberOfLines={3}>
        {blank ? '' : item.title}
      </Text>
      {small || full || !item.subtitle ? null : (
        <>
          <View style={styles.rule} />
          <Text style={[styles.small, print(item.subtitle), { maxWidth: size * 0.6 }]} allowFontScaling={false} numberOfLines={1}>
            {item.subtitle}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mat: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '1px 3px 0px #C9B78F, 5px 13px 18px rgba(40,28,10,0.4)',
  },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', borderTopWidth: 1.5 },
  printedRing: { ...StyleSheet.absoluteFill, opacity: 0.9 },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  board: { opacity: 0.34 },
  art: { position: 'absolute', left: 0, top: 0 },
  title: {
    fontFamily: font.barlow.bold,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: CREAM,
    includeFontPadding: false,
  },
  small: { fontFamily: font.mono.medium, color: CREAM },
  rule: { width: 34, height: 2, backgroundColor: CREAM, marginVertical: 6, opacity: 0.8 },
});
