import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Grain } from '@/forms/shared/Grain';

import { useLayout } from '../layout';
import type { Tint } from './tints';

/** A line of joined-up writing: loops and tails, no letters. */
function scrawl(x: number, y: number, letters: number, seed: number): string {
  let path = `M${x} ${y}`;
  for (let i = 0; i < letters; i++) {
    const kind = (seed * 7 + i * i * 5 + i) % 6;
    const gap = (i * 3 + seed) % 5 === 4;
    if (gap) path += 'm4 0';
    else if (kind === 0) path += 'c1.5 -2 3.5 -11 1.5 -11s-2.5 9 .5 11';
    else if (kind === 1) path += 'c1 2 .5 9 -1.5 9s0 -7 4 -9';
    else if (kind < 4) path += 'c0 -4 3 -5 3 -2s1 3 1.6 2';
    else path += 'c1 -4 2 -4 2.2 0c1 -4 2 -4 2.4 0';
  }
  return path;
}

/** Writing that has come off on the blotter, back to front. */
const GHOSTS = scrawl(4, 16, 26, 1) + scrawl(6, 33, 24, 2) + scrawl(3, 50, 17, 4) + scrawl(60, 66, 9, 5);

/**
 * The desk the voting happens on: a leather-cornered blotter in the colour of
 * whoever is choosing. Its paper fades to the new colour when that changes.
 */
export function Blotter({ tint, children }: { tint: Tint; children: ReactNode }) {
  const { size, width } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const regular = size === 'regular';
  const edge = regular ? 18 : 0;
  const corner = regular ? 104 : width < 360 ? 34 : 42;
  return (
    <View style={styles.fill}>
      <Animated.View
        key={tint.blotter}
        entering={reduced ? undefined : FadeIn.duration(260)}
        style={[StyleSheet.absoluteFill, { backgroundColor: tint.leather }]}>
        <View
          style={[
            styles.paper,
            { top: edge, left: edge, right: edge, bottom: edge, backgroundColor: tint.blotter },
            regular && styles.raised,
          ]}>
          {/* On a phone the headings are where this would be. */}
          {regular ? <Svg width={150} height={90} viewBox="0 0 125 70" style={styles.ghostA}>
            <Path d={GHOSTS} fill="none" stroke={tint.leather} strokeWidth={0.9} strokeLinecap="round" opacity={0.13} />
          </Svg> : null}
          <Svg width={190} height={110} viewBox="0 0 125 70" style={styles.ghostB}>
            <Path d={GHOSTS} fill="none" stroke={tint.leather} strokeWidth={0.8} strokeLinecap="round" opacity={0.13} />
            <Path d="M106 30A3 2.6 0 1 0 107 30ZM113 25A1.2 1.2 0 1 0 114 25Z" fill={tint.leather} opacity={0.14} />
          </Svg>
          <Grain opacity={0.4} frequency={0.75} blendMode="srcOver" style={styles.fibre} />
        </View>
        {/* Only the foot is held on a phone, where the top belongs to the controls. */}
        <Corner size={corner} tint={tint} edge={edge} at="left" foot={regular ? 0 : -insets.bottom * 0.4} />
        <Corner size={corner} tint={tint} edge={edge} at="right" foot={regular ? 0 : -insets.bottom * 0.4} />
        {regular ? (
          <>
            <Corner size={corner} tint={tint} edge={edge} at="left" top />
            <Corner size={corner} tint={tint} edge={edge} at="right" top />
          </>
        ) : null}
      </Animated.View>
      {children}
    </View>
  );
}

function Corner({ size, tint, edge, at, top = false, foot = 0 }: {
  size: number;
  tint: Tint;
  edge: number;
  at: 'left' | 'right';
  top?: boolean;
  foot?: number;
}) {
  const inset = edge * 0.55;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.corner,
        { [at]: inset },
        top ? { top: inset } : { bottom: inset + foot },
        { transform: [{ scaleX: at === 'left' ? 1 : -1 }, { scaleY: top ? -1 : 1 }] },
      ]}>
      <Svg width={size + 8} height={size + 8} viewBox="-2 -6 108 108" style={styles.over}>
        <Path d="M0 0Q14 40 46 62T100 100H0Z" fill="#1E140A" opacity={0.18} transform="translate(2 -4)" />
        <Path d="M0 0Q14 40 46 62T100 100H0Z" fill={tint.leather} />
        <Path d="M6 20Q19 48 48 68T84 94" fill="none" stroke={tint.thread} strokeWidth={1.6} strokeDasharray="4.5 3.5" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  paper: { position: 'absolute', overflow: 'hidden' },
  raised: { borderRadius: 3, boxShadow: 'inset 0px 2px 10px rgba(30,20,8,0.28)' },
  ghostA: { position: 'absolute', right: '5%', top: '7%', transform: [{ scaleX: -1 }, { rotate: '9deg' }] },
  ghostB: { position: 'absolute', left: '3%', bottom: '5%', transform: [{ scaleX: -1 }, { rotate: '-7deg' }] },
  fibre: { opacity: 0.3 },
  corner: { position: 'absolute' },
  over: { overflow: 'visible' },
});
