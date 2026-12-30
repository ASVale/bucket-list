import { useId, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { shop } from './look';

/** The shop's boarded wall. */
export function Wall() {
  // Its own id each time: in a browser, a hidden screen's pattern draws nothing.
  const id = `wall${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.wall}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={46} height={40} patternUnits="userSpaceOnUse">
            <Path d="M45 0V40" stroke={shop.groove} strokeWidth={1.6} />
            <Path d="M46.4 0V40M0.4 0V40" stroke="#E6F0F3" strokeWidth={0.9} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Grain opacity={0.14} frequency={0.7} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

const STRIPE = 34;

/** The awning over the shop front, scalloped along its edge. */
export function Awning({ width, height }: { width: number; height: number }) {
  const count = Math.max(3, Math.round(width / STRIPE / 2) * 2 + 1);
  const step = width / count;
  const drop = 13;
  const stripe = (i: number) =>
    `M${i * step} 0H${(i + 1) * step}V${height - drop}A${step / 2} ${drop} 0 0 1 ${i * step} ${height - drop}Z`;
  const every = (odd: 0 | 1) => Array.from({ length: count }, (_, i) => (i % 2 === odd ? stripe(i) : '')).join('');
  return (
    <View style={{ height, pointerEvents: 'none' }} aria-hidden>
      <Svg width={width} height={height + 14}>
        <Path d={every(0) + every(1)} fill="#2B4650" opacity={0.18} transform="translate(0 8)" />
        <Path d={every(0)} fill={shop.awning} />
        <Path d={every(1)} fill={shop.awningLight} />
        <Path d={`M0 ${height - drop}H${width}`} stroke="#2B4650" strokeWidth={1} opacity={0.22} />
      </Svg>
    </View>
  );
}

/** The name of a part of the shop, with a way to the rest of it. */
export function Sign({ title, note, more, moreLabel, onMore, children }: {
  title: string;
  note?: string;
  more?: string;
  /** Spoken instead of `more`. */
  moreLabel?: string;
  onMore?: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={styles.sign}>
      <View style={styles.signRow}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {more && onMore ? <TextButton label={more} accessibilityLabel={moreLabel} onPress={onMore} /> : null}
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </View>
  );
}

export function WallNote({ children }: { children: ReactNode }) {
  return <Text style={styles.wallNote}>{children}</Text>;
}

const styles = StyleSheet.create({
  wall: { ...StyleSheet.absoluteFill, backgroundColor: shop.wall },
  grain: { opacity: 0.5 },
  sign: { marginTop: space.xl, marginBottom: space.md },
  signRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, minHeight: 44 },
  title: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 21, lineHeight: 27, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: shop.onWall },
  wallNote: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: shop.onWall },
});
