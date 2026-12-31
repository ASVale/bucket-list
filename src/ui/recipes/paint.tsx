import { useId, useState, type ReactNode } from 'react';
import { Lined } from '../Lined';
import { StyleSheet, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { LiveText } from '../a11y/Live';

/**
 * What the recipe pages are made of: the same oak and slate as the specials
 * board, and on it cards from the recipe tin, a till docket and a brass clip.
 * Drawn with SVG, because a screen may not use Skia from the start.
 */
export const kitchen = {
  slate: '#25332E',
  slateEdge: '#1A2420',
  chalk: '#F4F1E8',
  dusty: '#BFD3C9',
  pink: '#FF9EB5',
  yellow: '#FFE28A',
  green: '#9BE7C4',
  oak: '#6B4423',
  oakDark: '#3F2611',
  oakLight: '#93643A',
  brass: '#D9B45A',
  brassDark: '#7A5A1C',
  /** A card from the tin, its ruling, and the blue-black ink it is written in. */
  card: '#FFFBEF',
  ruling: '#C6D6DE',
  redLine: '#D05A4E',
  ink: '#23364F',
  print: '#1F1D1A',
  /** Secondary print on card or docket: 5:1. */
  soft: '#6A6253',
  docket: '#FFFEFA',
  note: '#FFE98F',
} as const;

const STAVE = 58;
const STAVES = ['#80512E', '#8C5C35', '#77492A', '#875632', '#7C4F2D', '#91623A'];
/** The same every time for the same number, so the wood never moves. */
const vary = (seed: number) => {
  const wave = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return wave - Math.floor(wave);
};

/** The worktop: oak staves glued edge to edge, oiled and knife-marked. */
export function Worktop() {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const id = `oak${useId().replace(/\W/g, '')}`;
  const pieces: ReactNode[] = [];
  for (let row = 0; row * STAVE < height; row++) {
    const y = row * STAVE;
    let x = -vary(row) * 260;
    for (let at = 0; x < width; at++) {
      const seed = row * 31 + at;
      const w = 230 + vary(seed + 5) * 260;
      const grain = Array.from({ length: 4 }, (_, line) => {
        const at0 = y + 7 + line * 13 + vary(seed + line) * 7;
        const bow = (vary(seed + line + 40) - 0.5) * 13;
        return `M${x + 2} ${at0}Q${x + w * 0.45} ${at0 + bow} ${x + w - 2} ${at0 + bow * 0.2}`;
      }).join('');
      pieces.push(
        <G key={`${row}-${at}`}>
          <Rect x={x} y={y} width={w} height={STAVE} fill={STAVES[Math.floor(vary(seed + 9) * STAVES.length)]} />
          <Path d={grain} stroke="#4A2B14" strokeOpacity={0.34} strokeWidth={1.1} fill="none" />
          <Path d={`M${x + w} ${y}v${STAVE}M${x} ${y + STAVE}h${w}`} stroke="#371F0D" strokeOpacity={0.75} strokeWidth={1.2} />
          <Path d={`M${x} ${y + 0.9}h${w}`} stroke="#D7A877" strokeOpacity={0.3} strokeWidth={0.9} />
        </G>,
      );
      x += w;
    }
  }
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: '#80512E' }]}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize((old) => (old.width === layout.width && old.height === layout.height ? old : { width: layout.width, height: layout.height }))
      }>
      <Svg width={width} height={height} style={styles.art}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFE2B8" stopOpacity="0.2" />
            <Stop offset="0.5" stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#1C0E04" stopOpacity="0.42" />
          </LinearGradient>
        </Defs>
        {pieces}
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
      <Grain opacity={0.2} frequency={0.5} stretch={14} octaves={3} seed={6} blendMode="srcOver" />
    </View>
  );
}

/** Slate in an oak frame. */
export function Slate({ children, style, frame = 9 }: { children?: ReactNode; style?: StyleProp<ViewStyle>; frame?: number }) {
  return (
    <View style={[styles.slateFrame, { padding: frame }, style]}>
      <View style={styles.slate}>
        <Wiped />
        <Grain opacity={0.1} frequency={0.8} octaves={2} seed={3} blendMode="srcOver" />
        {children}
      </View>
    </View>
  );
}

/** Where the eraser has been: long thin streaks of dust, the same size on any board. */
function Wiped() {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const passes = Array.from({ length: Math.ceil(height / 74) }, (_, at) => {
    const y = at * 74 + vary(at + 2) * 50;
    const [from, to] = [vary(at + 8) * width * 0.45 - 30, width * (0.6 + vary(at + 15) * 0.5)];
    const bow = (vary(at + 21) - 0.5) * 34;
    return { from, to, y, bow, wide: 9 + vary(at + 30) * 15 };
  });
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
      <Svg width={width} height={height}>
        {passes.map(({ from, to, y, bow, wide }) =>
          [-0.42, -0.1, 0.24, 0.5].map((off, line) => (
            <Path
              key={`${y}${line}`}
              d={`M${from + line * 13} ${y + off * wide}Q${(from + to) / 2} ${y + bow + off * wide} ${to - line * 21} ${y + bow * 0.4 + off * wide}`}
              stroke="#DCE8E1"
              strokeWidth={wide * (line % 2 ? 0.5 : 0.24)}
              fill="none"
              opacity={line % 2 ? 0.026 : 0.034}
            />
          )),
        )}
      </Svg>
    </View>
  );
}

/** Written on slate. Caveat's letters lean out of their box, hence the padding. */
export function Chalk({ size, tone = kitchen.chalk, style, ...text }: TextProps & { size: number; tone?: string; style?: StyleProp<TextStyle> }) {
  return (
    <Lined
      maxFontSizeMultiplier={PLAIN}
      {...text}
      style={[
        {
          fontFamily: font.caveat.bold,
          fontSize: size,
          lineHeight: Math.round(size * 1.12),
          color: tone,
          paddingHorizontal: 5,
          textShadowColor: 'rgba(244,241,232,0.28)',
          textShadowRadius: 2,
          textShadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    />
  );
}

/** A stroke of chalk under a heading, drawn to whatever width it is given. */
export function ChalkLine({ color = kitchen.yellow, width = 150 }: { color?: string; width?: number }) {
  return (
    <Svg aria-hidden width={width} height={9} style={{ marginLeft: 4 }}>
      <Path d={`M3 6Q${width * 0.3} 1 ${width * 0.62} 4T${width - 3} 3`} stroke={color} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.9} />
      <Path d={`M7 7Q${width * 0.4} 4 ${width - 12} 5`} stroke={color} strokeWidth={0.9} strokeLinecap="round" strokeDasharray="7 3 2 4" fill="none" opacity={0.6} />
    </Svg>
  );
}

const TAB = 30;

/** A card from the recipe tin: a tab, a red line, and a splash or two if it has been cooked from. */
export function TinCard({ tab, tabAt = 18, tilt = 0, splashed = false, children, style }: {
  tab: string;
  /** How far along the tab is. */
  tabAt?: number;
  tilt?: number;
  splashed?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <View style={[styles.tab, { marginLeft: tabAt }]}>
        <Lined accessibilityRole="header" numberOfLines={1} style={styles.tabText}>
          {tab}
        </Lined>
      </View>
      <View style={styles.card}>
        <Grain opacity={0.13} frequency={0.85} seed={11} blendMode="srcOver" style={styles.cardGrain} />
        {splashed ? <Splashes /> : null}
        {children}
      </View>
    </View>
  );
}

function Splashes() {
  return (
    <View pointerEvents="none" style={styles.splashes}>
      <Svg width={120} height={104}>
        <Path d="M66 24q14 -9 21 3q4 15 -11 18q-17 1 -10 -21Z" fill="#C4442B" opacity={0.15} />
        <Circle cx={98} cy={52} r={4.6} fill="#C4442B" opacity={0.18} />
        <Circle cx={54} cy={49} r={2.2} fill="#C4442B" opacity={0.2} />
        <Circle cx={60} cy={76} r={20} fill="none" stroke="#9B6B32" strokeWidth={3.4} opacity={0.1} />
      </Svg>
    </View>
  );
}

/** The front edge of the worktop, where the main button is. */
export function Ledge({ children, foot, notice }: { children: ReactNode; foot: number; notice?: string }) {
  return (
    <View style={[styles.ledge, { paddingBottom: Math.max(foot, 12) }]}>
      <Grain opacity={0.2} frequency={0.55} stretch={16} seed={8} blendMode="srcOver" />
      {notice ? <LiveText how="assertive" style={styles.notice}>{notice}</LiveText> : null}
      <View style={styles.ledgeRow}>{children}</View>
    </View>
  );
}

/** An amount and its unit are never parted at the end of a line. */
export const held = (text: string) => text.replace(/([\d½⅓⅔¼¾⅛]) (?=[a-z½⅓⅔¼¾⅛])/gi, '$1\u00a0');

/** Till paper, torn off along its teeth. */
export function Docket({ children, tilt = 0, style }: { children: ReactNode; tilt?: number; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  const teeth = Math.max(1, Math.round(width / 9));
  const step = width / teeth;
  const edge = Array.from({ length: teeth }, () => `l${step / 2} 6l${step / 2} -6`).join('');
  return (
    <View style={[styles.docketHang, { transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <View style={styles.docket} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <Grain opacity={0.1} frequency={0.9} seed={4} blendMode="srcOver" />
        {children}
      </View>
      {width > 0 ? (
        <Svg width={width} height={7} style={styles.teeth}>
          <Path d={`M0 0${edge}Z`} fill={kitchen.docket} />
        </Svg>
      ) : null}
      <Clip />
    </View>
  );
}

/** A sprung brass clip. */
function Clip() {
  const id = `clip${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" style={styles.clip}>
      <Svg width={54} height={26}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F4DB94" />
            <Stop offset="0.5" stopColor="#D1A74C" />
            <Stop offset="1" stopColor="#8C6A26" />
          </LinearGradient>
        </Defs>
        <Path d="M4 12Q4 8 8 8H20Q21 1 27 1T34 8H46Q50 8 50 12V21Q50 24 47 24H7Q4 24 4 21Z" fill="#000000" opacity={0.28} transform="translate(1 2)" />
        <Path d="M4 12Q4 8 8 8H20Q21 1 27 1T34 8H46Q50 8 50 12V21Q50 24 47 24H7Q4 24 4 21Z" fill={`url(#${id})`} />
        <Circle cx={27} cy={7} r={2.6} fill="#5B4313" />
        <Path d="M7 11H47" stroke="#FFF4CC" strokeWidth={1} opacity={0.8} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0 },
  ledge: {
    paddingTop: 12, paddingHorizontal: 16, backgroundColor: '#4E3019',
    boxShadow: '0px -7px 14px rgba(15,7,1,0.42), inset 0px 1.5px 0px rgba(255,214,165,0.5), inset 0px -16px 22px rgba(20,9,2,0.45)',
  },
  notice: {
    alignSelf: 'center', marginBottom: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: kitchen.note, textAlign: 'center',
    fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: '#5A1F16',
  },
  ledgeRow: { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  slateFrame: {
    backgroundColor: kitchen.oakLight,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: kitchen.oakDark,
    boxShadow: '0px 10px 22px rgba(24,11,2,0.55), inset 0px 1.5px 0px rgba(255,226,184,0.5), inset 0px -2px 3px rgba(30,14,3,0.5)',
  },
  slate: {
    flexGrow: 1,
    flexShrink: 1,
    backgroundColor: kitchen.slate,
    borderRadius: 3,
    overflow: 'hidden',
    boxShadow: 'inset 0px 4px 10px rgba(0,0,0,0.55), 0px 0px 0px 1px rgba(26,13,4,0.8)',
  },
  tab: {
    alignSelf: 'flex-start',
    maxWidth: '80%',
    minHeight: TAB,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: -1,
    backgroundColor: kitchen.card,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    boxShadow: '0px -2px 5px rgba(24,11,2,0.28)',
  },
  tabText: { fontFamily: font.mono.bold, fontSize: 12, color: kitchen.soft },
  card: {
    backgroundColor: kitchen.card,
    borderRadius: 4,
    paddingBottom: 14,
    boxShadow: '0px 10px 20px rgba(24,11,2,0.42), 0px 1px 2px rgba(24,11,2,0.5)',
  },
  cardGrain: { borderRadius: 4, overflow: 'hidden' },
  splashes: { position: 'absolute', right: 0, top: 0 },
  docketHang: { filter: 'drop-shadow(0px 7px 9px rgba(24,11,2,0.45))' },
  docket: { backgroundColor: kitchen.docket },
  teeth: { marginTop: -0.5 },
  clip: { position: 'absolute', top: -13, left: 0, right: 0, alignItems: 'center' },
});
