import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

const H = 186;

interface BadgeProps {
  id: string;
  name: string;
  size: number;
  x: number;
  y: number;
  turn: number;
  ground: string;
  water: string;
  edge: string;
  done?: boolean;
}

function Badge({ id, name, size, x, y, turn, ground, water, edge, done = true }: BadgeProps) {
  const r = size / 2;
  if (!done) {
    return (
      <View style={[styles.badge, { left: x, top: y, width: size, height: size }]}>
        <Svg width={size} height={size} style={styles.art}>
          <Circle cx={r} cy={r} r={r - 2} fill="#0F4C5C" opacity={0.12} />
          <Circle cx={r} cy={r} r={r - 2} fill="none" stroke="#FFFFFF" strokeWidth={1.8} strokeDasharray="4 4" />
        </Svg>
        <T style={[styles.name, { width: size, marginTop: r - 7 }]}>{name}</T>
      </View>
    );
  }
  return (
    <View style={[styles.badge, { left: x, top: y, width: size, height: size, transform: [{ rotate: `${turn}deg` }] }]}>
      <Svg width={size} height={size + 4} style={styles.art}>
        <Defs>
          <ClipPath id={`swim-${id}`}>
            <Circle cx={r} cy={r} r={r - 4} />
          </ClipPath>
        </Defs>
        <Circle cx={r + 1.5} cy={r + 3} r={r} fill="#0A2A33" opacity={0.35} />
        <Circle cx={r} cy={r} r={r} fill={edge} />
        <G clipPath={`url(#swim-${id})`}>
          <Rect width={size} height={size} fill={ground} />
          <Path
            d={`M0 ${r * 1.05}q${r / 4} -6 ${r / 2} 0t${r / 2} 0t${r / 2} 0t${r / 2} 0V${size}H0Z`}
            fill={water}
          />
          <Path
            d={`M0 ${r * 1.3}q${r / 4} -5 ${r / 2} 0t${r / 2} 0t${r / 2} 0t${r / 2} 0M0 ${r * 1.55}q${r / 4} -5 ${r / 2} 0t${r / 2} 0t${r / 2} 0t${r / 2} 0`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={1.2}
            opacity={0.5}
          />
        </G>
        {/* Overlocked edge: short threads all the way round. */}
        <Circle cx={r} cy={r} r={r - 2} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeDasharray="0.8 1.6" opacity={0.35} />
      </Svg>
      <T style={[styles.name, { width: size, marginTop: r * 0.48 }]}>{name}</T>
    </View>
  );
}

/** Swims: cloth badges sewn to a towel, one for each water. */
export function SwimBadges() {
  return (
    <View style={{ width: DRAWN, height: H }}>
      <Svg width={DRAWN} height={H + 6} style={styles.art}>
        <Defs>
          <Pattern id="towelling" width={4} height={4} patternUnits="userSpaceOnUse">
            <Path d="M1 0V2M3 2V4" stroke="#FFFFFF" strokeWidth={0.9} opacity={0.28} />
          </Pattern>
        </Defs>
        <Path d={`M4 8H${DRAWN}V${H + 3}H4Z`} fill="#2A1E0C" opacity={0.25} />
        <Path d={`M1 1Q60 4 110 1T${DRAWN - 2} 2V${H - 8}Q120 ${H - 11} 70 ${H - 8}T1 ${H - 8}Z`} fill="#56AEB8" />
        <Path d={`M1 18H${DRAWN - 2}V24H1ZM1 28H${DRAWN - 2}V31H1ZM1 ${H - 32}H${DRAWN - 2}V${H - 26}H1Z`} fill="#F6F1E3" />
        <Path d={`M1 1Q60 4 110 1T${DRAWN - 2} 2V${H - 8}Q120 ${H - 11} 70 ${H - 8}T1 ${H - 8}Z`} fill="url(#towelling)" />
        {Array.from({ length: 28 }, (_, i) => (
          <Path key={i} d={`M${4 + i * 6} ${H - 9}l${i % 2 ? 1 : -1} 9`} stroke="#F6F1E3" strokeWidth={2} strokeLinecap="round" />
        ))}
      </Svg>
      <Badge id="brighton" name="Brighton" size={78} x={8} y={30} turn={-7} ground="#F4B942" water="#2F7F8C" edge="#B3352E" />
      <Badge id="bled" name="Bled" size={62} x={98} y={20} turn={9} ground="#F6E3D0" water="#1F9E8F" edge="#24503E" />
      <Badge id="dart" name="Dart" size={60} x={40} y={108} turn={4} ground="#C9D8A6" water="#8A5A24" edge="#3A2A4E" />
      <Badge id="ness" name="Loch Ness" size={64} x={102} y={92} turn={0} ground="" water="" edge="" done={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  badge: { position: 'absolute' },
  name: {
    fontFamily: font.outfit.extrabold,
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
    color: '#173B44',
  },
});
