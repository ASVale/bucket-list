import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, Pattern, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

const H = 212;

/** Countries: a passport page, stamped once for each country you have been to. */
export function PassportPage() {
  return (
    <View style={{ width: DRAWN, height: H }}>
      <Svg width={DRAWN} height={H + 6} style={styles.art}>
        <Defs>
          <Pattern id="passport-waves" width={34} height={9} patternUnits="userSpaceOnUse">
            <Path d="M0 4.5Q8.5 -2 17 4.5T34 4.5" fill="none" stroke="#C98E9B" strokeWidth={0.7} />
            <Path d="M0 7Q8.5 0.5 17 7T34 7" fill="none" stroke="#8FB2C4" strokeWidth={0.7} />
          </Pattern>
        </Defs>
        <Rect x={3} y={7} width={DRAWN - 3} height={H - 3} rx={9} fill="#2A1E0C" opacity={0.26} />
        <Rect width={DRAWN - 1} height={H} rx={9} fill="#5B1626" />
        <Path d={`M0 0H158Q166 0 166 8V${H - 13}Q166 ${H - 5} 158 ${H - 5}H0Z`} fill="#F6EDE7" />
        <Path d={`M0 0H158Q166 0 166 8V${H - 13}Q166 ${H - 5} 158 ${H - 5}H0Z`} fill="url(#passport-waves)" opacity={0.65} />
        <Path d={`M0 0H16V${H - 5}H0Z`} fill="#7A4B3A" opacity={0.1} />
        <Path d={`M0 0H5V${H - 5}H0Z`} fill="#7A4B3A" opacity={0.16} />
      </Svg>

      <View style={[styles.stamp, { left: 16, top: 14, transform: [{ rotate: '-9deg' }] }]}>
        <Svg width={88} height={52} style={styles.art}>
          <Ellipse cx={44} cy={26} rx={42} ry={24} fill="none" stroke="#24439B" strokeWidth={2.2} />
          <Ellipse cx={44} cy={26} rx={37} ry={19.5} fill="none" stroke="#24439B" strokeWidth={0.9} />
        </Svg>
        <T style={[styles.country, { width: 88, marginTop: 11, color: '#24439B' }]}>Portugal</T>
        <T style={[styles.date, { width: 88, color: '#24439B' }]}>14 MAR 26</T>
      </View>

      <View style={[styles.stamp, { left: 78, top: 66, transform: [{ rotate: '7deg' }] }]}>
        <Svg width={80} height={52} style={styles.art}>
          <Path d="M2 2H78V50H2Z" fill="none" stroke="#B3202E" strokeWidth={2.4} />
          <Path d="M6 18H74" stroke="#B3202E" strokeWidth={1} />
          <Path d="M12 13L16 6L20 13M60 13L64 6L68 13" fill="none" stroke="#B3202E" strokeWidth={1.4} />
        </Svg>
        <T style={[styles.country, { width: 80, marginTop: 18, color: '#B3202E' }]}>Morocco</T>
        <T style={[styles.date, { width: 80, color: '#B3202E' }]}>02 OCT 25</T>
      </View>

      <View style={[styles.stamp, { left: 18, top: 100, transform: [{ rotate: '-5deg' }] }]}>
        <Svg width={72} height={72} style={styles.art}>
          <Circle cx={36} cy={36} r={33} fill="none" stroke="#27694C" strokeWidth={2.2} strokeDasharray="60 1.4 38 2" />
          <Path d="M20 24L28 14L34 22L42 11L53 24Z" fill="none" stroke="#27694C" strokeWidth={1.6} />
          <Path d="M8 48H64" stroke="#27694C" strokeWidth={1} />
        </Svg>
        <T style={[styles.country, { width: 72, marginTop: 24, color: '#27694C' }]}>Norway</T>
        <T style={[styles.date, { width: 72, marginTop: 6, color: '#27694C' }]}>19 JUL 25</T>
      </View>

      <View style={[styles.stamp, { left: 94, top: 142, transform: [{ rotate: '-3deg' }] }]}>
        <Svg width={64} height={44} style={styles.art}>
          <Path
            d="M8 2H56L62 8V36L56 42H8L2 36V8Z"
            fill="none"
            stroke="#8A8478"
            strokeWidth={1.4}
            strokeDasharray="4 4"
          />
        </Svg>
        <T style={[styles.country, { width: 64, marginTop: 8, fontSize: 15, color: '#6F695D' }]}>Japan</T>
        <T style={[styles.date, { width: 64, color: '#6F695D' }]}>next</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  stamp: { position: 'absolute' },
  country: {
    fontFamily: font.barlow.bold,
    fontSize: 16,
    lineHeight: 17,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  date: { fontFamily: font.mono.bold, fontSize: 9, lineHeight: 11, textAlign: 'center' },
});
