import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

/** Books: unread ones still in brown paper and string, read ones unwrapped. */
export function Parcels() {
  return (
    <View style={{ width: DRAWN, height: 196 }}>
      <View style={styles.book}>
        <Svg width={92} height={128} style={styles.art}>
          <Rect x={3} y={6} width={88} height={122} rx={2} fill="#2A1E0C" opacity={0.3} />
          <Path d="M4 2H88V122H4Z" fill="#F2EBD9" />
          <Rect width={86} height={122} rx={2} fill="#1C6A6C" />
          <Path d="M7 0V122" stroke="#134B4D" strokeWidth={2} />
          <Path d="M1 1H85" stroke="#4C9698" strokeWidth={1} />
          <Path d="M14 8H79V114H14Z" fill="none" stroke="#E3C57A" strokeWidth={1} />
          <Path d="M36 44H57" stroke="#E3C57A" strokeWidth={1} />
        </Svg>
        <T style={styles.bookTitle}>Piranesi</T>
        <T style={styles.bookAuthor}>Susanna Clarke</T>
      </View>
      <View style={styles.parcel}>
        <Svg width={116} height={136} style={styles.art}>
          <Rect x={4} y={8} width={112} height={126} rx={2} fill="#2A1E0C" opacity={0.3} />
          <Path d="M0 2L2 0H111L112 3V125L110 127H1L0 124Z" fill="#C08F56" />
          <Path d="M0 0H112V16L56 30L0 16Z" fill="#CC9D66" />
          <Path d="M0 16L56 30L112 16" fill="none" stroke="#9A6D3A" strokeWidth={1} />
          <Path
            d="M12 40L22 70M90 44L78 62M20 112L40 96M98 110L86 88M66 118L74 104"
            stroke="#A97A44"
            strokeWidth={1}
            opacity={0.7}
          />
          <Path d="M0 78H112M44 0V127" stroke="#7A2A22" strokeWidth={3} />
          <Path d="M0 78H112M44 0V127" stroke="#F3E3C8" strokeWidth={3} strokeDasharray="4 4" />
          <Path
            d="M44 78C28 54 14 66 24 76S38 80 44 78C60 54 76 64 66 76S50 81 44 78M44 78L30 98M44 78L60 96"
            fill="none"
            stroke="#EFD9B4"
            strokeWidth={2.6}
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View style={styles.tag}>
        <Svg width={84} height={42} style={styles.art}>
          <Path d="M13 3H83V42H13L2 31V14Z" fill="#2A1E0C" opacity={0.2} />
          <Path d="M12 0H82V39H12L0 28V11Z" fill="#FBF4E2" />
          <Circle cx={10} cy={19.5} r={3} fill="#C08F56" stroke="#A5803F" />
        </Svg>
        <T style={styles.tagText}>Jane Eyre</T>
        <T style={styles.tagBy}>from Mum</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  book: { position: 'absolute', right: 0, top: 4, width: 88, height: 124, transform: [{ rotate: '5deg' }] },
  bookTitle: {
    marginTop: 20,
    marginLeft: 7,
    textAlign: 'center',
    fontFamily: font.fraunces.bold,
    fontSize: 12.5,
    color: '#EBD08A',
  },
  bookAuthor: {
    marginTop: 10,
    marginLeft: 7,
    textAlign: 'center',
    fontFamily: font.fraunces.semiboldItalic,
    fontSize: 7.5,
    color: '#EBD08A',
  },
  parcel: { position: 'absolute', left: 2, top: 62, width: 112, height: 128, transform: [{ rotate: '-4deg' }] },
  tag: { position: 'absolute', left: 74, top: 140, width: 82, height: 40, transform: [{ rotate: '7deg' }] },
  tagText: { marginLeft: 18, marginTop: 2, fontFamily: font.caveat.bold, fontSize: 15, lineHeight: 18, color: '#1D3A6E' },
  tagBy: { marginLeft: 18, fontFamily: font.caveat.medium, fontSize: 12, lineHeight: 14, color: '#8A2A22' },
});
