import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { colors } from '../tokens';
import { T } from './specimens/kit';

const art = { position: 'absolute', overflow: 'visible' } as const;

/** The year book, open at a spread. Drawn 320 × 214. */
function YearBookArt() {
  return (
    <View style={{ width: 320, height: 214 }}>
      <Svg width={320} height={222} style={art}>
        <Defs>
          <LinearGradient id="book-left" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#6B5836" stopOpacity={0} />
            <Stop offset="1" stopColor="#6B5836" stopOpacity={0.3} />
          </LinearGradient>
          <LinearGradient id="book-right" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#6B5836" stopOpacity={0.24} />
            <Stop offset="1" stopColor="#6B5836" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M6 18H316V216H10Z" fill="#2A1E0C" opacity={0.24} />
        <Path d="M0 10H320V208H0Z" fill="#23423A" />
        <Path d="M0 206H320" stroke="#142A24" strokeWidth={4} />
        <Path d="M160 16Q120 2 8 6V198Q120 194 160 206Q200 194 312 198V6Q200 2 160 16Z" fill="#DAD3C0" />
        <Path d="M160 14Q120 0 10 3V194Q120 190 160 203Q200 190 310 194V3Q200 0 160 14Z" fill="#FBF7EB" />
        <Path d="M160 14Q120 0 104 3V191Q130 192 160 203Z" fill="url(#book-left)" />
        <Path d="M160 14Q180 6 200 4V193Q180 196 160 203Z" fill="url(#book-right)" />
        <Path d="M160 14V203" stroke="#8C7B58" strokeWidth={0.8} />
        {/* Twelve months as piles of ticks. */}
        <Path d="M186 176H298" stroke={colors.ink} strokeWidth={1} />
        {[5, 7, 4, 9, 11, 8, 14, 16, 10, 7, 6, 12].map((ticks, month) =>
          Array.from({ length: ticks }, (_, i) => (
            <Path
              key={`${month}-${i}`}
              d={`M${188 + month * 9.2} ${172 - i * 4.6}l6 -1`}
              stroke={month === 7 ? colors.margin : colors.ink}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          )),
        )}
        <Path d="M248 199V216L252 211L256 216V199Z" fill={colors.margin} />
      </Svg>
      <View style={[styles.stub, { left: 22, top: 58, transform: [{ rotate: '-6deg' }] }]}>
        <T style={styles.stubName}>Aftersun</T>
        <T style={styles.stubDate}>9 AUG · 9.0</T>
      </View>
      <View style={[styles.stub, { left: 52, top: 100, backgroundColor: '#F2B950', transform: [{ rotate: '4deg' }] }]}>
        <T style={styles.stubName}>Past Lives</T>
        <T style={styles.stubDate}>2 MAR · 8.5</T>
      </View>
      <View style={styles.mat}>
        <T style={styles.matName}>The Harp</T>
      </View>
      <Svg width={60} height={24} style={[art, { left: 76, top: 50 }]}>
        <Path d="M0 3H34V15H0Z" fill="#E9DFA8" opacity={0.8} transform="rotate(-18 17 9)" />
      </Svg>
      <T style={styles.heading}>Best things</T>
      <T style={styles.year}>2026</T>
      <T style={styles.sum}>109 ticks in all</T>
      {[...'JFMAMJJASOND'].map((letter, i) => (
        <T key={i} style={[styles.month, { left: 187 + i * 9.2 }]}>
          {letter}
        </T>
      ))}
    </View>
  );
}

/** Two years of ticks, plotted in ink on graph paper. Drawn 320 × 190. */
function TrendsArt() {
  const x = (i: number) => 26 + i * 25;
  const y = (v: number) => 164 - v * 7.4;
  const line = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  const last = [2, 3, 3, 5, 4, 6, 7, 6, 5, 4, 6, 8];
  const now = [5, 7, 4, 9, 11, 8, 14, 16, 10, 7, 6, 12];
  return (
    <View style={{ width: 320, height: 190 }}>
      <Svg width={320} height={196} style={art}>
        <Defs>
          <Pattern id="graph" width={12.5} height={12.5} patternUnits="userSpaceOnUse">
            <Path d="M12.5 0V12.5H0" fill="none" stroke="#A9CDBF" strokeWidth={0.7} />
          </Pattern>
        </Defs>
        <Path d="M5 8H320V196H8Z" fill="#2A1E0C" opacity={0.2} />
        <Path d="M0 0H316L318 188H1Z" fill="#F4F8F1" />
        <Path d="M0 0H316L318 188H1Z" fill="url(#graph)" />
        <Path d="M22 16V165H308" fill="none" stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" />
        <Path d={line(last)} fill="none" stroke="#7F8C86" strokeWidth={2} strokeDasharray="6 5" strokeLinejoin="round" strokeLinecap="round" />
        <Path d={line(now)} fill="none" stroke="#1D3A8A" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
        {now.map((v, i) => (
          <Circle key={i} cx={x(i)} cy={y(v)} r={2.8} fill="#1D3A8A" />
        ))}
        <Path d={`M212 34Q206 36 ${x(7) + 7} ${y(16) - 1}`} stroke={colors.margin} strokeWidth={1.4} fill="none" />
      </Svg>
      <T style={styles.peak}>16 in August</T>
      <T style={[styles.plot, { left: 262, top: 58, color: '#1D3A8A' }]}>2026</T>
      <T style={[styles.plot, { left: 226, top: 136, color: '#5B6762' }]}>2025</T>
      <T style={[styles.axis, { left: 24 }]}>Jan</T>
      <T style={[styles.axis, { left: 150 }]}>Jun</T>
      <T style={[styles.axis, { left: 288 }]}>Dec</T>
    </View>
  );
}

function Scaled({ width, drawn, height, children }: { width: number; drawn: number; height: number; children: ReactNode }) {
  const scale = width / drawn;
  return (
    <View
      style={{ width, height: height * scale, pointerEvents: 'none' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      <View style={{ width: drawn, height, transform: [{ scale }], transformOrigin: 'left top' }}>{children}</View>
    </View>
  );
}

export const YearBook = ({ width }: { width: number }) => (
  <Scaled width={width} drawn={320} height={214}>
    <YearBookArt />
  </Scaled>
);

export const Trends = ({ width }: { width: number }) => (
  <Scaled width={width} drawn={320} height={190}>
    <TrendsArt />
  </Scaled>
);

/** Fine engraved line-work for the membership card. */
export function Guilloche({ size, color, opacity = 0.35 }: { size: number; color: string; opacity?: number }) {
  const r = size / 2;
  return (
    <Svg width={size} height={size}>
      <G opacity={opacity}>
        {Array.from({ length: 18 }, (_, i) => (
          <Path
            key={i}
            d={`M${r} ${r}m-${r * 0.94} 0a${r * 0.94} ${r * 0.36} 0 1 0 ${r * 1.88} 0a${r * 0.94} ${r * 0.36} 0 1 0 -${r * 1.88} 0`}
            fill="none"
            stroke={color}
            strokeWidth={0.8}
            transform={`rotate(${i * 10} ${r} ${r})`}
          />
        ))}
        <Circle cx={r} cy={r} r={r * 0.3} fill="none" stroke={color} strokeWidth={0.8} />
      </G>
    </Svg>
  );
}

/** Two staples through the fold of the catalogue. */
export function Staple({ style }: { style?: object }) {
  return (
    <View style={[{ width: 5, height: 26 }, style]}>
      <Svg width={8} height={28} style={art}>
        <Path d="M4 3V26" stroke="#2A1E0C" strokeWidth={3} strokeLinecap="round" opacity={0.25} />
        <Path d="M2.5 1.5V24.5" stroke="#9AA0A3" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M2 2V24" stroke="#E4E8EA" strokeWidth={0.9} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Scissors on a dashed line: cut here. */
export function CutLine() {
  return (
    <View style={styles.cut} aria-hidden>
      <Svg width={30} height={18}>
        <G fill="none" stroke={colors.ink} strokeWidth={1.6} strokeLinecap="round">
          <Circle cx={6} cy={4.5} r={3.2} />
          <Circle cx={6} cy={13.5} r={3.2} />
          <Path d="M9 6L27 14M9 12L27 4" />
        </G>
      </Svg>
      <View style={styles.dashes} />
    </View>
  );
}

/** A pencilled tick for the order form and the free page. */
export function PencilTick({ size = 26, color = colors.tickGreen }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26" aria-hidden>
      <Path
        d="M4 14.5Q7 17 9.5 21.5Q14 11 23 4"
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  heading: { position: 'absolute', left: 24, top: 18, fontFamily: font.inter.bold, fontSize: 17, letterSpacing: -0.5, color: colors.ink },
  year: { position: 'absolute', left: 184, top: 12, fontFamily: font.inter.bold, fontSize: 42, lineHeight: 48, letterSpacing: -2.4, color: colors.ink },
  sum: { position: 'absolute', left: 186, top: 62, fontFamily: font.caveat.bold, fontSize: 16, color: '#1D3A8A' },
  month: { position: 'absolute', top: 178, width: 8, paddingRight: 0, textAlign: 'center', fontFamily: font.mono.medium, fontSize: 6, lineHeight: 9, color: colors.ink },
  stub: { position: 'absolute', backgroundColor: '#F6E9C9', width: 86, paddingHorizontal: 8, paddingVertical: 5, boxShadow: '1px 2px 3px rgba(40,30,10,0.3)' },
  stubName: { fontFamily: font.barlow.bold, fontSize: 15, lineHeight: 17, textTransform: 'uppercase', color: '#2A1A10' },
  stubDate: { fontFamily: font.mono.medium, fontSize: 7, color: '#765A33' },
  mat: {
    position: 'absolute',
    left: 88,
    top: 136,
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: '#0B4F3C',
    backgroundColor: '#0B4F3C',
    outlineWidth: 1,
    outlineColor: '#F6E9C9',
    outlineOffset: -5,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '9deg' }],
    boxShadow: '1px 2px 3px rgba(40,30,10,0.35)',
  },
  matName: { fontFamily: font.barlow.bold, fontSize: 9, textTransform: 'uppercase', color: '#F6E9C9' },
  peak: { position: 'absolute', left: 206, top: 16, fontFamily: font.caveat.bold, fontSize: 18, color: '#B8272C' },
  plot: { position: 'absolute', fontFamily: font.mono.bold, fontSize: 11 },
  axis: { position: 'absolute', top: 168, fontFamily: font.mono.medium, fontSize: 9, color: '#5B6762' },
  cut: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dashes: { flex: 1, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.ink },
});
