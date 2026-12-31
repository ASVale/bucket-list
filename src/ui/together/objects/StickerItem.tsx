import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fitTitle } from '@/forms/cinema-tickets/print';
import { Overprint } from '@/forms/sticker-album/Overprint';
import { isShiny, strongest } from '@/forms/sticker-album/palette';
import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { textFact } from '../../launcher/format';
import { Art } from '../../pictures/Art';
import { useArtwork } from '../../pictures/useArtwork';
import { largerLine } from './larger';
import type { ItemObjectProps } from './shared';

/** A football ground: the club's foil sticker, fresh out of the packet. */
export function StickerItem({ item, width, height, small }: ItemObjectProps) {
  const t = useLettering();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const a = textFact(item, 'colourA') ?? '#1D4ED8';
  const b = textFact(item, 'colourB') ?? '#F3F3F3';
  const number = item.facts?.number;
  const art = useArtwork(item, 'crests');
  const photo = art !== 'waiting' && art && !art.bundled ? art : null;
  const pad = small ? 5 : 8;
  // A little foil shows round a photograph.
  const print = { width: width - pad * 3, height: height * 0.76 - pad * 3 };
  const shield = height * (small ? 0.46 : 0.48);
  const usual = fitTitle(item.title, width - 26, 2, small ? 21 : 32, 12);
  // Larger where it goes on one line: the label has no room for a deeper pair.
  const type = Math.max(usual, fitTitle(item.title, width - 26, 1, (small ? 21 : 32) * t, 12));
  return (
    <View style={[styles.sticker, { width, height, padding: small ? 5 : 8 }]}>
      <LinearGradient
        colors={['#FFD9F0', '#FFF3B0', '#B8F5E0', '#B9D4FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.foil}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={styles.shimmer}>
          <Path d="M-10 60L60 -10H76L-10 76ZM10 100L100 10V22L22 100Z" fill="#FFFFFF" opacity={0.4} />
        </Svg>
        {photo ? (
          <View style={styles.photo}>
            <Art art={photo} width={print.width} height={print.height} />
            <Overprint id={id} a={a} b={b} tint={strongest(a, b)} shiny={isShiny(item.id)} x={0} y={0} {...print} badge={Math.min(print.width, print.height) * 0.25} />
          </View>
        ) : art === 'waiting' ? null : art ? (
          <Art art={art} width={shield} height={shield} contain />
        ) : (
        <Svg width={shield * 0.86} height={shield} viewBox="0 0 86 100">
          <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill={b} />
          <Path d="M4 4H43V97Q4 80 4 54Z" fill={a} />
          <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill="none" stroke="#FFFFFF" strokeWidth={6} />
          <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill="none" stroke="#1B1B1B" strokeWidth={2} />
          <Path d="M14 12H34L20 60Q14 54 14 46Z" fill="#FFFFFF" opacity={0.24} />
        </Svg>
        )}
        {number === undefined || photo ? null : (
          <Text style={[styles.number, small && styles.smallNumber, { fontSize: (small ? 11 : 14) * t }]} allowFontScaling={false}>
            {number}
          </Text>
        )}
      </LinearGradient>
      <View style={[styles.label, { minHeight: height * 0.24 }]}>
        <Text style={[styles.title, { fontSize: type, lineHeight: type * 1.02 }]} allowFontScaling={false} numberOfLines={2}>
          {item.title}
        </Text>
        {small || !item.subtitle ? null : (
          <Text style={[styles.ground, { fontSize: largerLine(item.subtitle, 11.5, t, width - 20), lineHeight: 17 * t }]} allowFontScaling={false} numberOfLines={1}>
            {item.subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sticker: { backgroundColor: '#FFFFFF', borderRadius: 7, boxShadow: '4px 11px 16px rgba(40,30,10,0.34)' },
  foil: { flex: 1, borderRadius: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shimmer: { position: 'absolute', left: 0, top: 0 },
  photo: { overflow: 'hidden' },
  number: { position: 'absolute', left: 9, top: 7, fontFamily: font.mono.medium, color: '#1B1B1B' },
  smallNumber: { left: 6, top: 4 },
  label: { alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  title: { fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center', color: '#1B1B1B', includeFontPadding: false },
  ground: { fontFamily: font.mono.medium, color: '#5C5746' },
});
