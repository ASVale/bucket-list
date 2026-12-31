import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { colors } from '../../tokens';

/** How wide the tape is. */
export const TAPE = 54;

/** A dressmaker's tape has two sides: cream for what is ahead, yellow for what is behind. */
export const SIDES = {
  ahead: { face: '#FCF7E8', edge: '#D3C7A8', mark: '#5A5343' },
  behind: { face: '#F7D452', edge: '#C99F1C', mark: '#4A3A08' },
} as const;
export type Side = keyof typeof SIDES;

const TICK = 8;

/** Graduations that carry on from one piece to the next. */
function ticks(top: number, height: number): string {
  let path = '';
  for (let y = (TICK - (top % TICK)) % TICK; y < height; y += TICK) {
    const count = Math.round((top + y) / TICK);
    const length = count % 5 === 0 ? 14 : 7;
    path += `M${TAPE - 1} ${y}h${-length}`;
  }
  return path;
}

interface LengthProps {
  top: number;
  height: number;
  side: Side;
  /** Printed on the tape: a day of the month, or a month's name. */
  print?: string;
  heavy?: boolean;
}

/** A stretch of tape. */
export const Length = memo(function Length({ top, height, side, print, heavy = false }: LengthProps) {
  const { face, edge, mark } = SIDES[side];
  return (
    <View style={[styles.length, { height, backgroundColor: heavy ? mark : face, borderColor: edge }]} aria-hidden>
      <Svg width={TAPE} height={height} style={styles.marks}>
        {heavy ? null : <Path d={ticks(top, height)} stroke={mark} strokeWidth={1} opacity={0.75} />}
        <Path
          d={`M4.5 0V${height}`}
          stroke={heavy ? face : edge}
          strokeWidth={1}
          strokeDasharray="4 3"
          strokeDashoffset={top % 7}
          opacity={heavy ? 0.5 : 1}
        />
      </Svg>
      {print ? (
        <Text
          // Printed on the tape, so no bigger than the tape is wide; the words beside it grow all the way.
          maxFontSizeMultiplier={print.length > 3 ? 1 : PAINTED}
          style={[heavy ? styles.month : styles.day, { color: heavy ? face : mark }]}>
          {print}
        </Text>
      ) : null}
    </View>
  );
});

/** The brass end, with the hole it hangs by. */
export function Tip({ height }: { height: number }) {
  const { face, edge } = SIDES.ahead;
  const metal = height - 12;
  return (
    <Svg width={TAPE} height={height} aria-hidden>
      <Rect x={0.5} y={metal - 1} width={TAPE - 1} height={height - metal + 2} fill={face} />
      <Path d={`M0.5 ${metal}V${height}M${TAPE - 0.5} ${metal}V${height}`} stroke={edge} />
      <Path d={`M1 ${metal}V6Q1 1 6 1H${TAPE - 6}Q${TAPE - 1} 1 ${TAPE - 1} 6V${metal}Z`} fill="#C9B070" stroke="#8C7434" />
      <Path d={`M3 5H${TAPE - 3}`} stroke="#F2E3B0" strokeWidth={2} />
      <Path d={`M2 ${metal - 3}H${TAPE - 2}`} stroke="#8C7434" strokeWidth={1.5} />
      <Circle cx={TAPE / 2} cy={metal / 2 + 0.5} r={4} fill={colors.paper} stroke="#8C7434" />
    </Svg>
  );
}

/** Where empty months are tucked away: the tape doubled over on itself. */
export function Fold({ top, height, side }: { top: number; height: number; side: Side }) {
  const { face, edge, mark } = SIDES[side];
  const mid = height / 2;
  const w = TAPE;
  return (
    <Svg width={w + 8} height={height} aria-hidden style={styles.over}>
      <Path d={`M0.5 0H${w - 0.5}V${mid + 7}H0.5Z`} fill={face} stroke={edge} />
      <Path d={ticks(top, mid + 6)} stroke={mark} opacity={0.75} />
      {/* The underside showing where it doubles back. */}
      <Path d={`M0.5 ${mid + 7}L6 ${mid - 5}H${w + 5}L${w - 0.5} ${mid + 7}Z`} fill={edge} opacity={0.95} />
      <Path d={`M6 ${mid - 5}H${w + 5}`} stroke={mark} opacity={0.45} />
      <Path d={`M0.5 ${mid + 1}H${w - 0.5}V${height}H0.5Z`} fill={face} stroke={edge} />
      <Path d={`M0 ${mid + 1}H${w}V${mid + 7}H0Z`} fill={mark} opacity={0.14} />
      <G y={mid + 1}>
        <Path d={ticks(top + mid + 1, height - mid - 1)} stroke={mark} opacity={0.75} />
      </G>
    </Svg>
  );
}

/** Today: the tape turns over, cream side to yellow. */
export function Twist({ height }: { height: number }) {
  const { ahead, behind } = SIDES;
  const w = TAPE;
  const m = height / 2;
  return (
    <Svg width={w} height={height} aria-hidden style={styles.over}>
      <Path d={`M4 ${m + 5}C22 ${m + 15} 38 ${m + 13} ${w + 2} ${m + 3}V${m + 12}C40 ${m + 22} 18 ${m + 22} 2 ${m + 13}Z`} fill={colors.ink} opacity={0.1} />
      {/* The yellow side comes up from under the cream. */}
      <Path
        d={`M${w - 0.5} ${height}C${w - 0.5} ${m + 26} ${w - 8} ${m + 8} 14 ${m - 9}L3 ${m - 2}C-0.5 ${m + 8} 0.5 ${m + 22} 0.5 ${height}`}
        fill={behind.face}
        stroke={behind.edge}
      />
      <Path d={`M3 ${m - 2}C12 ${m + 6} 26 ${m + 14} ${w - 5} ${m + 20}L${w - 12} ${m + 8}L14 ${m - 9}Z`} fill={behind.mark} opacity={0.18} />
      <Path
        d={`M0.5 0C0.5 ${m - 26} 6 ${m - 12} ${w - 12} ${m + 9}L${w - 2} ${m - 1}C${w + 0.5} ${m - 8} ${w - 0.5} ${m - 22} ${w - 0.5} 0`}
        fill={ahead.face}
        stroke={ahead.edge}
      />
      <Path d={`M8 ${m - 17}C18 ${m - 8} 30 ${m} ${w - 12} ${m + 9}L${w - 6} ${m + 3}C36 ${m - 6} 22 ${m - 14} 8 ${m - 17}Z`} fill={ahead.edge} opacity={0.55} />
    </Svg>
  );
}

/** What has not been unrolled: the oldest end of the tape, coiled. */
export function Coil({ height }: { height: number }) {
  const { face, edge, mark } = SIDES.behind;
  const [cx, cy, r] = [44, height - 48, 40];
  return (
    <Svg width={100} height={height} aria-hidden>
      <Ellipse cx={cx + 4} cy={cy + r + 3} rx={r} ry={5} fill={colors.ink} opacity={0.1} />
      <Path d={`M0.5 0H${TAPE - 0.5}V${cy - 28}Q${TAPE} ${cy - 10} ${cx + r - 6} ${cy - 12}L4 ${cy}Q0.5 ${cy - 6} 0.5 ${cy - 20}Z`} fill={face} stroke={edge} />
      <Circle cx={cx} cy={cy} r={r} fill={face} stroke={edge} strokeWidth={1.5} />
      {[33, 26.5, 20, 13.5].map((radius, index) => (
        <Path
          key={radius}
          d={`M${cx + radius} ${cy}A${radius} ${radius} 0 1 1 ${cx + radius - 0.6} ${cy - 5}`}
          fill="none"
          stroke={index % 2 ? edge : mark}
          strokeOpacity={index % 2 ? 1 : 0.45}
          strokeWidth={1.4}
        />
      ))}
      <Circle cx={cx} cy={cy} r={7} fill={colors.paper} stroke={mark} strokeOpacity={0.5} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  length: { width: TAPE, borderLeftWidth: 1, borderRightWidth: 1, justifyContent: 'center' },
  marks: { position: 'absolute', left: -1, top: 0 },
  over: { overflow: 'visible' },
  day: { fontFamily: font.mono.bold, fontSize: 18, letterSpacing: -1, marginLeft: 9 },
  month: { fontFamily: font.mono.bold, fontSize: 14, letterSpacing: 0.5, marginLeft: 10 },
});
