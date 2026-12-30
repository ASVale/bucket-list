import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

const H = 188;

function Card(props: { title: string; tab: string; tabX: number; top: number; tint: string; turn: number }) {
  const { title, tab, tabX, top, tint, turn } = props;
  return (
    <View style={[styles.card, { top, transform: [{ rotate: `${turn}deg` }] }]}>
      <Svg width={136} height={96} style={styles.art}>
        <Path d={`M0 13H${tabX}L${tabX + 4} 0H${tabX + 42}L${tabX + 46} 13H136V96H0Z`} fill="#2A1E0C" opacity={0.16} transform="translate(1 -1.5)" />
        <Path d={`M0 13H${tabX}L${tabX + 4} 0H${tabX + 42}L${tabX + 46} 13H136V96H0Z`} fill={tint} />
        <Path d="M0 31H136" stroke="#D05A4E" strokeWidth={0.9} />
        <Path d="M0 40H136M0 49H136" stroke="#9DB6C6" strokeWidth={0.7} />
      </Svg>
      <T style={[styles.tab, { left: tabX + 1 }]}>{tab}</T>
      <T style={styles.title}>{title}</T>
    </View>
  );
}

/** Recipes: a dented enamel tin of index cards. Cooked ones come out stained. */
export function RecipeTin() {
  return (
    <View style={{ width: DRAWN, height: H }}>
      <Svg width={DRAWN} height={H} style={styles.art}>
        <Path d="M12 52H160V80H12Z" fill="#7B2A20" />
      </Svg>
      <Card title="Tarte tatin" tab="Puddings" tabX={82} top={-4} tint="#F3DDC4" turn={1.6} />
      <Card title="Fish pie" tab="Mains" tabX={42} top={27} tint="#DDE8D8" turn={-1.2} />
      <Card title="Shakshuka" tab="Tonight" tabX={6} top={58} tint="#FFFBEF" turn={0.8} />
      <Svg width={DRAWN} height={H} style={styles.art}>
        <Defs>
          <LinearGradient id="tin" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#D65A45" />
            <Stop offset="0.16" stopColor="#E9806B" />
            <Stop offset="0.3" stopColor="#CB4B38" />
            <Stop offset="1" stopColor="#9E3022" />
          </LinearGradient>
        </Defs>
        {/* A splash of sauce on tonight's card. */}
        <Path d="M129 84q7 -5 11 1q2 7 -5 8q-8 1 -6 -9ZM143 95a2 2 0 1 0 0.1 0Z" fill="#C4442B" opacity={0.55} />
        <Path d="M10 108H168V186H14Z" fill="#2A1E0C" opacity={0.25} />
        <Path d="M6 102H164L160 180Q160 184 156 184H14Q10 184 10 180Z" fill="url(#tin)" />
        <Path d="M4 100H166V106H4Z" fill="#F0E4CF" />
        <Path d="M4 106H166" stroke="#7B2A20" strokeWidth={1} />
        <Path d="M146 150q6 -3 7 4q0 6 -6 5q-5 -2 -1 -9Z" fill="#3A1C16" />
        <Path d="M145 148q8 -4 10 5" stroke="#F3A999" strokeWidth={1} fill="none" />
        <Rect x={38} y={112} width={92} height={46} rx={2} fill="#F6EDD8" />
        <Path d="M41 115H127V155H41Z" fill="none" stroke="#A3392A" strokeWidth={1} />
      </Svg>
      <T style={styles.label}>Our kitchen</T>
      <T style={styles.count}>23 cooked</T>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  card: { position: 'absolute', left: 18, width: 136, height: 96 },
  tab: {
    position: 'absolute',
    top: 1,
    width: 46,
    paddingRight: 0,
    textAlign: 'center',
    fontFamily: font.inter.semibold,
    fontSize: 7.5,
    lineHeight: 12,
    color: '#4B2A1E',
  },
  title: { position: 'absolute', left: 8, top: 11, fontFamily: font.caveat.bold, fontSize: 18, lineHeight: 22, color: '#22345E' },
  label: {
    position: 'absolute',
    left: 38,
    width: 92,
    top: 116,
    textAlign: 'center',
    fontFamily: font.caveat.bold,
    fontSize: 20,
    lineHeight: 24,
    color: '#7B2A20',
  },
  count: {
    position: 'absolute',
    left: 38,
    width: 92,
    top: 140,
    textAlign: 'center',
    fontFamily: font.mono.medium,
    fontSize: 8.5,
    color: '#7B2A20',
  },
});
