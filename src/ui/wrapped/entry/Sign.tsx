/**
 * The lap of honour's signboard in small: the cream board with its claret
 * border and the year, hung by a cord from one brass stud. The same sign that
 * opens the story (`docs/mockups/wrapped/a-lap-of-honour.html`, card 1), drawn
 * in SVG with its lettering as text. Nothing here is pressed or read aloud: the
 * card it sits on says what it is.
 */
import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

/** The colours of the wall the story hangs on, and of the sign. From the prototype. */
// Its own copy, not `../lap/tokens`: that file brings the cards' lettering metrics into the home and Me screens.
export const lap = {
  wallLight: '#55796C',
  wall: '#33544B',
  wallDark: '#1B302B',
  rail: '#476A5E',
  railLight: '#7FA194',
  railShade: '#20362F',
  board: '#EFE3C2',
  boardEdge: '#CDBD92',
  claret: '#8E1F2B',
  gold: '#C4963A',
  gilt: '#D2A445',
  green: '#22382F',
  cord: '#D8C89B',
  cream: '#F1E7CB',
  pale: '#C3D0BE',
  kraft: '#E6D3A3',
} as const;

const LETTERING = [font.barlow.semibold, font.yeseva.regular, font.caveat.bold] as const;

/** The drawing is 252 units wide, as the board is in the prototype. */
const UNITS = 252;
/** From the stud down to the board's top edge, unless the cord is let out. */
const RISE = 42;
const BOARD = { titled: 158, plain: 118 } as const;
/** How far a tied-on label hangs below the board. */
const LABEL = 46;

export type SignKind = keyof typeof BOARD;

export function signHeight(width: number, kind: SignKind, label = false, rise = RISE): number {
  return Math.ceil(((rise + BOARD[kind] + (label ? LABEL : 8)) * width) / UNITS);
}

export interface SignProps {
  year: number;
  width: number;
  /** `titled` has THE LAP OF HONOUR over the year; `plain` is the year alone, for a sign too small to read it on. */
  kind: SignKind;
  /** A luggage label tied to the corner, in handwriting: "so far". */
  label?: string;
  /** Not hung yet: the stud, and where the sign will go pencilled in. */
  pencilled?: boolean;
  /** What it hangs against, for the cord and the shadow: the green wall, or a sheet of paper. */
  on: 'wall' | 'paper';
  /** How far below the stud the board hangs, in the drawing's units. */
  rise?: number;
}

export function Sign({ year, width, kind, label, pencilled = false, on, rise = RISE }: SignProps) {
  const ready = useFontsReady(LETTERING);
  // Its own: a browser finds nothing in the first of two by one name, when that one is on a page that is hidden.
  const stud = `lapEntryStud${useId().replace(/\W/g, '')}`;
  const u = width / UNITS;
  const tall = BOARD[kind];
  const height = signHeight(width, kind, !!label, rise);
  const foot = rise + tall;
  /** A line never thinner than this many points, however small the sign. */
  const line = (units: number, least: number) => Math.max(units, least / u);
  const cord = on === 'wall' ? lap.cord : '#7D6F4B';
  const shade = on === 'wall' ? '#0B1512' : '#2C361E';
  const pencil = '#4C5643';
  // A very small board has a border that is thick for its size, so its year is set smaller.
  const yearSize = (kind === 'titled' ? 84 : u < 0.3 ? 68 : 80) * u;
  const yearTop = (rise + (kind === 'titled' ? 56 : 14)) * u;
  const yearBox = 92 * u;

  return (
    <View aria-hidden style={{ width, height, transformOrigin: 'top center', transform: [{ rotate: '-1.4deg' }] }}>
      <Svg width={width} height={height} viewBox={`0 0 ${UNITS} ${(height / u).toFixed(2)}`}>
        <Defs>
          <RadialGradient id={stud} cx="35%" cy="30%" r="80%">
            <Stop offset="0" stopColor="#FFF3C4" />
            <Stop offset="0.45" stopColor="#E2BC5E" />
            <Stop offset="1" stopColor="#8C661C" />
          </RadialGradient>
        </Defs>
        <Path
          d={`M126 7L28 ${rise + 4}M126 7L224 ${rise + 4}`}
          stroke={pencilled ? pencil : cord}
          strokeWidth={line(1.5, 1)}
          strokeDasharray={pencilled ? `${line(5, 3)} ${line(5, 3)}` : undefined}
          strokeLinecap="round"
          fill="none"
        />
        {pencilled ? (
          <Rect
            x={3} y={rise + 1} width={244} height={tall - 2} rx={5}
            fill="#F4EEDD" fillOpacity={0.5}
            stroke={pencil} strokeWidth={line(1.6, 1.2)} strokeDasharray={`${line(7, 3.5)} ${line(6, 3)}`}
          />
        ) : (
          <>
            <Rect x={8} y={rise + 8} width={244} height={tall} rx={6} fill={shade} opacity={0.1} />
            <Rect x={5} y={rise + 4} width={244} height={tall} rx={5} fill={shade} opacity={0.16} />
            <Rect x={2} y={rise} width={244} height={tall} rx={5} fill={lap.boardEdge} />
            <Rect x={2} y={rise} width={244} height={tall - line(2, 1)} rx={5} fill={lap.board} />
            <Rect x={4} y={rise + 1} width={240} height={line(2.4, 1)} rx={1} fill="#FFFFFF" opacity={0.6} />
            <Rect x={11} y={rise + 9} width={226} height={tall - 18} rx={2} fill="none" stroke={lap.claret} strokeWidth={line(2.2, 1.3)} />
            {u >= 0.4 ? <Rect x={16} y={rise + 14} width={216} height={tall - 28} rx={1} fill="none" stroke={lap.claret} strokeWidth={line(0.8, 0.6)} /> : null}
            {kind === 'titled' ? (
              <>
                <Path d={`M46 ${rise + 51}h62M140 ${rise + 51}h62`} stroke={lap.green} strokeWidth={line(1, 0.7)} />
                <Path d={`M124 ${rise + 46}l5 5-5 5-5-5z`} fill={lap.gold} />
              </>
            ) : null}
            {label ? (
              <G transform={`rotate(6 150 ${foot + 12})`}>
                <Path d={`M160 ${foot - 1}H248V${foot + 31}H160L150 ${foot + 21}V${foot + 9}Z`} fill={shade} opacity={0.2} />
                <Path d={`M160 ${foot - 4}H246V${foot + 28}H160L150 ${foot + 18}V${foot + 6}Z`} fill={lap.kraft} />
                <Path d={`M160 ${foot + 27.4}H246`} stroke="#B9A06A" strokeWidth={line(1.2, 0.7)} opacity={0.7} />
                <Circle cx={162} cy={foot + 12} r={5.6} fill="#B5473E" />
                <Circle cx={162} cy={foot + 12} r={2.3} fill="#3B2A1E" />
                <Path d={`M162 ${foot + 12}Q158 ${foot + 2} 171 ${foot - 12}`} stroke={cord} strokeWidth={line(1.3, 0.9)} fill="none" strokeLinecap="round" />
              </G>
            ) : null}
          </>
        )}
        <Circle cx={126} cy={7} r={line(4.6, 2.6)} fill={`url(#${stud})`} />
        <Circle cx={126} cy={7} r={line(4.6, 2.6)} fill="none" stroke="#6B4E12" strokeWidth={line(0.6, 0.5)} opacity={0.7} />
      </Svg>
      {ready ? (
        <>
          {kind === 'titled' && !pencilled ? (
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={{
                position: 'absolute', left: -2 * u, width, top: (rise + 22) * u, textAlign: 'center',
                fontFamily: font.barlow.semibold, fontSize: 15 * u, lineHeight: 20 * u, letterSpacing: 4.2 * u, paddingLeft: 4.2 * u, color: lap.green,
              }}>
              THE LAP OF HONOUR
            </Text>
          ) : null}
          {pencilled ? null : (
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={{
                position: 'absolute', left: 1.4 * u, width, top: yearTop + 3.2 * u, textAlign: 'center',
                fontFamily: font.yeseva.regular, fontSize: yearSize, lineHeight: yearBox, letterSpacing: u, color: lap.gilt,
              }}>
              {year}
            </Text>
          )}
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={{
              position: 'absolute', left: -2 * u, width, top: yearTop, textAlign: 'center',
              fontFamily: font.yeseva.regular, fontSize: yearSize, lineHeight: yearBox, letterSpacing: u,
              color: pencilled ? pencil : lap.claret, opacity: pencilled ? 0.42 : 1,
            }}>
            {year}
          </Text>
          {label && !pencilled ? (
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={{
                position: 'absolute', left: 166 * u, width: 80 * u, top: (foot + 3.5) * u, textAlign: 'center',
                fontFamily: font.caveat.bold, fontSize: 25 * u, lineHeight: 28 * u, color: '#2A2118', transform: [{ rotate: '6deg' }],
              }}>
              {label}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
