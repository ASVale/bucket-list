import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger, wholeWords } from '../shell/larger';
import { colors } from '../tokens';

/** The same wood and brass as the drawer under the desk on the home page. */
export const WOOD = { face: '#B98E58', edge: '#D3AC78', carcass: '#94693A', dark: '#54401F' } as const;
export const BRASS = { mid: '#D9B45C', light: '#F3DA99', dark: '#9C7424' } as const;

const GRAIN = [
  'M0 8Q70 3 150 9T300 7',
  'M0 17Q50 21 118 16T230 20T300 17',
  'M0 28Q64 25 96 30Q132 37 170 30T300 29',
  'M60 33Q96 29 120 33Q136 37 118 40Q92 44 68 39Q52 36 60 33',
  'M0 47Q90 43 160 49T300 45',
  'M0 55Q110 58 180 54T300 56',
];

/** Long, faint figure in the wood, stretched over whatever it is laid on. */
export function WoodGrain({ flip = false }: { flip?: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.still, flip && { transform: [{ scaleX: -1 }] }]} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 300 60" preserveAspectRatio="none">
        {GRAIN.map((d) => (
          <Path key={d} d={d} fill="none" stroke="#6E4817" strokeOpacity={0.2} strokeWidth={1} />
        ))}
      </Svg>
    </View>
  );
}

/** A brass frame with a card slid into it. */
export function LabelHolder({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.holder, style]}>{children}</View>;
}

export function LabelText({ title, state, large = false, room }: {
  title: string;
  state?: string;
  large?: boolean;
  /** The width there is, where a long word in larger text might not go in it. */
  room?: number;
}) {
  const { k, lines } = useLarger();
  const size = large ? 19 : 15;
  const fits = room !== undefined && k > 1 ? wholeWords(title, size * k, room, 0.56) / size : k;
  const usual = large ? 25 : 20;
  return (
    <>
      <Text style={[styles.title, large && styles.large, { fontSize: size * fits, lineHeight: usual * fits }]} allowFontScaling={false}>
        {title}
      </Text>
      {state ? (
        <Text style={styles.state} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>
          {state}
        </Text>
      ) : null}
    </>
  );
}

/** A brass cup to pull the drawer by. */
export function Pull() {
  return (
    <View style={styles.pull} aria-hidden>
      <View style={styles.pullLight} />
    </View>
  );
}

const styles = StyleSheet.create({
  still: { pointerEvents: 'none' },
  holder: {
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: BRASS.mid,
    borderRadius: 3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    boxShadow: '0px 1px 3px rgba(40,24,0,0.5)',
  },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.2, color: colors.ink, textAlign: 'center' },
  large: { letterSpacing: -0.5 },
  state: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: '#5E594F', textAlign: 'center' },
  pull: {
    width: 56,
    height: 16,
    backgroundColor: BRASS.mid,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    boxShadow: '0px 4px 5px rgba(50,30,0,0.4)',
  },
  pullLight: { height: 5, marginHorizontal: 6, marginTop: 2, borderRadius: 3, backgroundColor: BRASS.light },
});
