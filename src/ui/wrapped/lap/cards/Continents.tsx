/**
 * Continents: a well-travelled suitcase, with a sticker for every continent
 * on the person's list.
 *
 * The stickers of earlier years are on it already, faded and rubbed; this
 * year's are slapped on one after another, each with a little count of the
 * countries; a continent reached for the first time is bright and glossy and
 * stamped. One not reached yet is a chalked outline where it would go.
 * Poked by the handle, the case hops.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one section or a dozen: the stickers are laid out in rows of up to three
 *    and drawn to fit; past twelve, those reached come first and the rest are
 *    left off;
 *  - a list grouped some other way: any name that is not a continent's gets a
 *    plain globe with the name on it;
 *  - a short phone: a shorter case, the same stickers smaller.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Circle, ClipPath, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import type { FontName } from '@/theme/fonts';

import { Pool, Stud, Tube } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../tokens';

export const CONTINENTS_INK = ink.onDark;
const WALL = '#B9573C';
const HIDE = '#8E5128';
const MOST = 12;

type Data = StatOf<'continents'>['data'];

export function Continents({ stat, place }: CardProps<'continents'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3200);
  return <Landing stage={stage} clock={clock} stat={stat} />;
}

interface Sticker {
  name: string;
  ever: number;
  now: number;
  first: boolean;
}

function stickersOf({ ever, period, firsts }: Data): Sticker[] {
  const all = ever.map(({ name, count }) => ({ name, ever: count, now: period.find((one) => one.name === name)?.count ?? 0, first: firsts.includes(name) }));
  if (all.length <= MOST) return all;
  return [...all.filter((one) => one.ever > 0), ...all.filter((one) => one.ever === 0)].slice(0, MOST);
}

/** How many to a row, top to bottom. */
const ROWS: Record<number, number[]> = { 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3], 11: [4, 3, 4], 12: [4, 4, 4] };

const Landing = memo(function Landing({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'continents'> }) {
  const stickers = useMemo(() => stickersOf(stat.data), [stat.data]);
  const caption = { ...sentences(stat.line), size: 17, softSize: 15 };
  const captionBottom = stage.bottom - 14;
  const floor = captionBottom - captionOf(caption).height - 40;
  const lines = titled(stat.headline);
    const titleHigh = lines.reduce((sum, { size }) => sum + size * 1.06, 0);
  // The case: as tall as there is room for under its handle, up to a cabin trunk.
  const most = floor + 12 - (stage.top + 14 + titleHigh + 16) - 34;
  const h = Math.min(450, most);
  const over = stage.top + 14 + (most - h) * 0.42;
  const y = floor + 12 - h;
  const [x, w] = [24, 345];
  const hop = usePoke('hop');
  const spots = useMemo(() => laidOut(stickers.length, [x + 20, y + 20, w - 40, h - 40]), [stickers.length, x, y, w, h]);
  const fresh = stickers.flatMap((one, at) => (one.now > 0 ? [at] : []));
  const pace = Math.min(320, 1400 / Math.max(1, fresh.length));

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.22} wall={<Hall stage={stage} floor={floor} />}>
      <Arrive clock={clock} kind="rise" at={0} box={[24, over, 345, titleHigh + 8]}>
        {lines.map(({ text, size }, at) => {
          const base = over + lines.slice(0, at + 1).reduce((sum, line) => sum + line.size * 1.06, 0);
          return (
            <Part key={text} box={[24, base - size, 345, size * 1.2]}>
              <Words x={198.5} y={base + 2.5} align="centre" face={face.tall} size={size} spacing={size * 0.03} color="#5E2014" opacity={0.75}>{text}</Words>
              <Words x={196.5} y={base} align="centre" face={face.tall} size={size} spacing={size * 0.03} color={at % 2 ? '#F6C667' : '#FBEBCB'}>{text}</Words>
            </Part>
          );
        })}
      </Arrive>

      <Part box={[x, y - 34, w, h + 34]} pivot="bottom" style={hop.style}>
        <Case x={x} y={y} w={w} h={h} />
        {stickers.map((sticker, at) => {
          const { box, turn } = spots[at];
          const order = fresh.indexOf(at);
          const inside = (
            <>
              <Label sticker={sticker} at={at} />
              {sticker.now > 0 ? <Tally count={sticker.now} /> : null}
              {sticker.first ? <Stamp y={designOf(sticker.name).stamp ?? 10} /> : null}
            </>
          );
          return order < 0 ? (
            <Part key={sticker.name} box={box} view={UNIT} style={{ transform: [{ rotate: `${turn}deg` }] }}>{inside}</Part>
          ) : (
            <Arrive key={sticker.name} clock={clock} kind="slap" at={600 + order * pace} turn={turn} box={box} view={UNIT}>{inside}</Arrive>
          );
        })}
      </Part>
      <Poke box={[118, y - 40, 157, 66]} onPoke={hop.poke} />

      <Arrive clock={clock} kind="rise" at={2300} box={[0, floor + 20, 393, stage.h - floor - 20]}>
        <Caption bottom={captionBottom} {...caption} color="#FBEBCB" soft="#E5C7A4" />
      </Arrive>
    </Card>
  );
});

/** "Three countries, two continents" as the two lines of a travel poster, each as large as the wall lets it be. */
function titled(headline: string): { text: string; size: number }[] {
  const at = headline.indexOf(', ');
  const parts = at > 0 ? [headline.slice(0, at + 1), headline.slice(at + 2)] : [headline];
  return parts.map((part) => {
    const text = part.toUpperCase();
    return { text, size: sizeToFit(text, face.tall, 322, 47, 24, 0.03) };
  });
}

/** Where each sticker goes on the lid: rows, a little askew, the odd one lapping its neighbour. */
function laidOut(n: number, [x, y, w, h]: Box): { box: Box; turn: number }[] {
  const rows = ROWS[n] ?? ROWS[MOST];
  const high = h / rows.length;
  const widest = Math.max(...rows);
  const size = Math.min(high * 1.05, (w / widest) * (widest > 2 ? 0.97 : 1.06), 176);
  const out: { box: Box; turn: number }[] = [];
  rows.forEach((count, row) => {
    const step = Math.min(w / count, size * 1.32);
    for (let i = 0; i < count; i++) {
      const at = out.length;
      const cx = x + w / 2 + (i - (count - 1) / 2) * step + (wobble(at, 3) - 0.5) * 8;
      const cy = y + high * (row + 0.5) + (wobble(at, 4) - 0.5) * 6 + (i % 2 ? 4 : -4);
      out.push({ box: [cx - size / 2, cy - size / 2, size, size], turn: Math.round((wobble(at, 5) - 0.5) * 22) });
    }
  });
  return out;
}

const Hall = memo(function Hall({ stage, floor }: { stage: Stage; floor: number }) {
  const [x, w] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="landWall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C9684A" />
          <Stop offset="0.7" stopColor="#B04F36" />
          <Stop offset="1" stopColor="#8E3B28" />
        </LinearGradient>
        <RadialGradient id="landLamp" gradientUnits="userSpaceOnUse" cx={196} cy={stage.top + 40} r={430}>
          <Stop offset="0" stopColor="#FFD9A0" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#FFD9A0" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="landRug" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3E1A1B" />
          <Stop offset="1" stopColor="#552325" />
        </LinearGradient>
        <Pattern id="landPile" width={5} height={4} patternUnits="userSpaceOnUse">
          <Path d="M0 1h2.500M2.500 3h2.500" stroke="#000" strokeOpacity={0.2} strokeWidth={1} />
          <Path d="M2.500 1h2.500M0 3h2.500" stroke="#fff" strokeOpacity={0.04} strokeWidth={1} />
        </Pattern>
        <Pattern id="landBorder" width={28} height={16} patternUnits="userSpaceOnUse">
          <Path d="M0 8L7 1l7 7-7 7zM14 8l7-7 7 7-7 7z" fill="#C98B3C" />
          <Path d="M3.500 8L7 4.500l3.500 3.500L7 11.500zM17.500 8L21 4.500l3.500 3.500-3.500 3.500z" fill="#5A2325" />
        </Pattern>
      </Defs>
      <Rect x={x} width={w} height={stage.h} fill="url(#landWall)" />
      <Rect x={x} width={w} height={stage.h} fill="url(#landLamp)" />
      {/* A painted skirting, then the carpet. */}
      <Rect x={x} y={floor - 30} width={w} height={26} fill="#6E2A1E" />
      <Rect x={x} y={floor - 30} width={w} height={1.8} fill="#E99A76" opacity={0.7} />
      <Rect x={x} y={floor - 22} width={w} height={1.2} fill="#431610" opacity={0.7} />
      <Rect x={x} y={floor - 4} width={w} height={stage.h - floor + 4} fill="url(#landRug)" />
      <G transform={`translate(0 ${floor + 6})`}>
        <Rect x={x} width={w} height={16} fill="url(#landBorder)" opacity={0.8} />
      </G>
      <Rect x={x} y={floor + 3} width={w} height={1.4} fill="#C98B3C" opacity={0.8} />
      <Rect x={x} y={floor + 23.500} width={w} height={1.4} fill="#C98B3C" opacity={0.8} />
      <Rect x={x} y={floor - 4} width={w} height={stage.h - floor + 4} fill="url(#landPile)" />
      <Rect x={x} y={floor - 4} width={w} height={7} fill="#000" opacity={0.3} />
    </Room>
  );
});

/** The suitcase: tan hide with a bound and stitched edge, brass at the corners, two locks and a handle. */
const Case = memo(function Case({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const [r, b] = [x + w, y + h];
  const corner = (cx: number, cy: number, sx: number, sy: number) => (
    <G key={`${sx}${sy}`} transform={`translate(${cx} ${cy}) scale(${sx} ${sy})`}>
      <Path d="M0 44V17Q0 0 17 0H44Q42 26 26 27 27 42 0 44z" fill="#4A2413" />
      <Path d="M1.500 42V17.500Q1.500 1.500 17.500 1.500H42" stroke="#A9663A" strokeWidth={1.2} fill="none" opacity={0.7} />
      <Path d="M5 38Q22 36 22 22 36 21 38 5" stroke="#E2B27C" strokeWidth={1} strokeDasharray="3 2.200" fill="none" opacity={0.8} />
      {[
        [11, 30],
        [13, 13],
        [30, 11],
      ].map(([px, py]) => (
        <Circle key={px} cx={px} cy={py} r={2.6} fill="url(#lapStud)" stroke="#2C130A" strokeWidth={0.6} />
      ))}
    </G>
  );
  return (
    <Art box={[x - 10, y - 40, w + 40, h + 56]}>
      <Defs>
        <Stud />
        <Tube />
        <LinearGradient id="landHide" x1="0" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#B8743F" />
          <Stop offset="0.45" stopColor="#965729" />
          <Stop offset="1" stopColor="#6B391A" />
        </LinearGradient>
        <RadialGradient id="landWorn" cx="36%" cy="26%" r="75%">
          <Stop offset="0" stopColor="#F3C08A" stopOpacity={0.4} />
          <Stop offset="0.6" stopColor="#F3C08A" stopOpacity={0} />
          <Stop offset="1" stopColor="#1C0A04" stopOpacity={0.3} />
        </RadialGradient>
        <Pattern id="landGrain" width={23} height={19} patternUnits="userSpaceOnUse">
          <Path d="M2 3q3-2 5 0M11 6q2 2 5 0M18 2q2 1 3 3M5 11q2-2 5 0M15 14q3-2 5 0M1 17q2 1 4 0M9 16l3 1M20 9l1 3" stroke="#3B1A0B" strokeOpacity={0.34} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        </Pattern>
      </Defs>
      <Pool cx={x + w / 2 + 6} cy={b + 1} rx={w / 2 + 2} ry={9} strength={0.75} />
      {[
        [9, 9, 0.16],
        [5, 5, 0.2],
      ].map(([dx, dy, o]) => (
        <Rect key={dx} x={x + dx} y={y + dy} width={w} height={h - dy} rx={19} fill="#2C0D06" opacity={o} />
      ))}
      {/* The handle, on its two loops. */}
      <Path d={`M${x + w / 2 - 44} ${y + 2}v-14q0-19 20-19h48q20 0 20 19v14`} stroke="#2C130A" strokeWidth={15} fill="none" strokeLinecap="round" />
      <Path d={`M${x + w / 2 - 44} ${y + 2}v-14q0-19 20-19h48q20 0 20 19v14`} stroke="#7A4220" strokeWidth={11.5} fill="none" strokeLinecap="round" />
      <Path d={`M${x + w / 2 - 47} ${y - 2}v-11q0-19 22-20.500h50q14 .5 19 9`} stroke="#D9965A" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.75} />
      <Path d={`M${x + w / 2 - 40} ${y - 2}v-10q0-14 16-14h48q16 0 16 14v10`} stroke="#E2B27C" strokeWidth={0.9} strokeDasharray="3 2.200" fill="none" opacity={0.7} />
      {[-44, 44].map((dx) => (
        <G key={dx}>
          <Rect x={x + w / 2 + dx - 13} y={y - 9} width={26} height={11} rx={2.5} fill="url(#lapTube)" stroke="#4A2F0A" strokeWidth={0.7} />
        </G>
      ))}
      <Rect x={x} y={y} width={w} height={h} rx={19} fill={HIDE} />
      <Rect x={x} y={y} width={w} height={h} rx={19} fill="url(#landHide)" />
      <Rect x={x} y={y} width={w} height={h} rx={19} fill="url(#landGrain)" />
      <Rect x={x} y={y} width={w} height={h} rx={19} fill="url(#landWorn)" />
      {/* Knocks and scratches from every carousel it has been round. */}
      {Array.from({ length: 16 }, (_, at) => {
        const [sx, sy] = [x + 22 + wobble(at, 11) * (w - 60), y + 22 + wobble(at, 12) * (h - 44)];
        return <Path key={at} d={`M${sx.toFixed(1)} ${sy.toFixed(1)}l${((wobble(at, 13) - 0.3) * 30).toFixed(1)} ${((wobble(at, 14) - 0.5) * 14).toFixed(1)}`} stroke={at % 3 ? '#E9B98A' : '#3B1A0B'} strokeOpacity={at % 3 ? 0.3 : 0.4} strokeWidth={at % 4 ? 0.7 : 1.4} strokeLinecap="round" />;
      })}
      {/* The bound edge and its two rows of stitches. */}
      <Rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} rx={15} fill="none" stroke="#5A2E17" strokeWidth={10} />
      <Rect x={x + 0.8} y={y + 0.8} width={w - 1.6} height={h - 1.6} rx={18.5} fill="none" stroke="#C98B57" strokeOpacity={0.75} strokeWidth={1.3} />
      <Rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} rx={15} fill="none" stroke="#E2B27C" strokeOpacity={0.85} strokeWidth={1} strokeDasharray="3.600 2.600" />
      <Rect x={x + 10.500} y={y + 10.500} width={w - 21} height={h - 21} rx={10} fill="none" stroke="#2C130A" strokeOpacity={0.55} strokeWidth={1.4} />
      {[corner(x, y, 1, 1), corner(r, y, -1, 1), corner(x, b, 1, -1), corner(r, b, -1, -1)]}
      {/* Two sprung locks. */}
      {[x + 84, r - 84].map((cx) => (
        <G key={cx}>
          <Rect x={cx - 14} y={y - 2} width={30} height={19} rx={2.5} fill="#2C130A" opacity={0.45} />
          <Rect x={cx - 15} y={y - 4} width={30} height={19} rx={2.5} fill="#C39536" stroke="#4A2F0A" strokeWidth={0.8} />
          <Rect x={cx - 15} y={y - 4} width={30} height={6} rx={2.5} fill="#FFF1BC" opacity={0.85} />
          <Rect x={cx - 7} y={y + 3} width={14} height={9} rx={1.5} fill="#E3BF62" stroke="#6E4D10" strokeWidth={0.7} />
          <Circle cx={cx} cy={y + 6.500} r={1.5} fill="#2C130A" />
          <Path d={`M${cx} ${y + 6.500}v4`} stroke="#2C130A" strokeWidth={1.2} />
        </G>
      ))}
    </Art>
  );
});

/** Every sticker is drawn a hundred points across and shown at whatever size it is given. */
const UNIT: Box = [0, 0, 100, 100];

interface Design {
  /** The cut of the sticker. */
  cut: string;
  /** The coloured line inside its white border: the same cut, a little smaller about the middle. */
  ring: string;
  paper: string;
  scene: ReactNode;
  /** Where the stamp goes, if not near the top: clear of the name. */
  stamp?: number;
  name: { y: number; w: number; size: number; face: FontName; color: string; caps?: boolean };
}

const ROUND = 'M50 2a48 48 0 1 0 .01 0z';
const DESIGNS: Record<string, Design> = {
  europe: {
    cut: ROUND,
    ring: '#1F4E79',
    paper: '#F6E7B8',
    name: { y: 83, w: 56, size: 14, face: face.engravedBold, color: '#FBF1D6', caps: true },
    scene: (
      <>
        <Rect width={100} height={100} fill="#F3D583" />
        <Circle cx={68} cy={27} r={10} fill="#FBF3D8" />
        <Path d="M0 60L18 34l9 11 15-25 17 27 9-11 22 26 10-6v40H0z" fill="#5F8FB8" />
        <Path d="M42 20l-8.500 14 4 3 4-4 5 5 3-4zM18 34l-6 9 6-1 4 3 2-4zM68 36l-6 7 6 0 3 4 4-4z" fill="#FFFDF4" />
        <Path d="M42 20l17 27 9-11 22 26 10-6v40H52l-6-30z" fill="#1F4E79" opacity={0.42} />
        <Path d="M0 66q24-10 50-4t50-4v42H0z" fill="#3F7A56" />
        {/* A tower with a hat on, and a cypress or two. */}
        <Path d="M22 70V52h9v18zM20 52l6.500-10 6.500 10z" fill="#F6E7CF" />
        <Path d="M20 52l6.500-10 6.500 10z" fill="#B8402F" />
        <Rect x={25} y={56} width={3} height={5} rx={1.5} fill="#1F4E79" />
        <Path d="M74 72q-4-10 0-20 4 10 0 20zM81 72q-3-7 0-15 3 8 0 15z" fill="#1E4632" />
        <Path d="M0 70h100v30H0z" fill="#1F4E79" />
        <Path d="M0 70h100" stroke="#FBF1D6" strokeWidth={1.4} />
      </>
    ),
  },
  africa: {
    cut: 'M10 98V46Q10 3 50 3T90 46v52z',
    ring: '#8C2F1B',
    paper: '#F6E0B0',
    name: { y: 91, w: 64, size: 17, face: face.display, color: '#8C2F1B' },
    scene: (
      <>
        <Rect width={100} height={100} fill="#F2A03D" />
        <Rect width={100} height={30} fill="#E5702C" />
        <Rect y={30} width={100} height={14} fill="#EE8A34" />
        <Circle cx={54} cy={45} r={20} fill="#FBE08C" />
        <Path d="M0 60q30-5 56-2t44-3v20H0z" fill="#B5482A" />
        <Path d="M0 67q30-6 60-1t40-2v14H0z" fill="#5E2316" />
        {/* An acacia against the sun. */}
        <Path d="M41 68q3-14 0-22M42 54q-6-5-10-9M41.500 51q5-4 9-8" stroke="#331009" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M20 45q3-7 12-7 5-5 13-3 9-3 14 3 7 0 8 6-10 3-22 2-14 2-25-1z" fill="#331009" />
        <Path d="M76 68q2-7 0-12M76 59q3-2 5-5" stroke="#331009" strokeWidth={1.5} fill="none" strokeLinecap="round" />
        <Path d="M65 55q4-6 11-5 7-1 11 5-11 2-22 0z" fill="#331009" />
        <Path d="M63 25q3-3 5 0 2-3 5 0M74 31q2-2.500 4 0 2-2.500 4 0" stroke="#331009" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <Path d="M0 76h100v24H0z" fill="#F6E0B0" />
      </>
    ),
  },
  asia: {
    cut: 'M13 2h74q3 0 3 3v90q0 3-3 3H13q-3 0-3-3V5q0-3 3-3z',
    ring: '#B3202F',
    paper: '#FBF1DC',
    name: { y: 91, w: 66, size: 22, face: face.poster, color: '#B3202F', caps: true },
    scene: (
      <>
        <Rect width={100} height={100} fill="#F7E3BC" />
        {Array.from({ length: 12 }, (_, at) => (
          <Path key={at} d="M50 40L43-40h14z" fill="#E0603F" opacity={0.75} transform={`rotate(${at * 30} 50 40)`} />
        ))}
        <Circle cx={50} cy={40} r={15} fill="#C72B32" />
        <Path d="M0 74q18-3 30-22 7-10 20-10t20 10q12 19 30 22v10H0z" fill="#2C5F78" />
        <Path d="M50 42q-13 0-20 10l-3 5 6-2 5 4 5-5 7 5 6-5 5 4 4-3 6 2-1-3q-7-12-20-12z" fill="#FFFDF4" />
        {/* A stacked roof on the near bank. */}
        <Path d="M19 76v-7h14v7zM21 66v-6h10v6zM22.500 57v-5h7v5z" fill="#7A1520" />
        <Path d="M13 70q7-1 9-5h8q2 4 9 5zM16 61q6-1 7-5h6q1 4 7 5zM18 53q6-1 8-7 2 6 8 7z" fill="#2B0B10" />
        <Path d="M0 76q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0v24H0z" fill="#FBF1DC" />
        <Path d="M0 76q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0" stroke="#2C5F78" strokeWidth={1.8} fill="none" />
      </>
    ),
  },
  'north america': {
    cut: 'M50 2q12 9 34 6 8 18 8 38 0 37-42 52Q8 83 8 46q0-20 8-38 22 3 34-6z',
    ring: '#1E4632',
    paper: '#F6E7C4',
    stamp: 44,
    name: { y: 31, w: 62, size: 13, face: face.poster, color: '#FBF1D6', caps: true },
    scene: (
      <>
        <Rect width={100} height={100} fill="#F0C27A" />
        <Path d="M0 38h100v4H0z" fill="#E89B57" opacity={0.7} />
        <Path d="M0 66V52h12l3-9h15l4 12h9l3-6h11l3 7h11l4-17h14l4 15h7v14z" fill="#C2613A" />
        <Path d="M0 66v-6h100v6zM15 43h15l1 3H14zM75 39h14l1 3H74z" fill="#8F3E25" opacity={0.65} />
        <Path d="M0 66q30-5 52-1t48-1v36H0z" fill="#2F6E8C" />
        <Path d="M30 72h24M44 77h28M34 82h22" stroke="#BFE0E6" strokeWidth={1.2} strokeLinecap="round" />
        {[
          [16, 84, 1],
          [27, 90, 0.8],
          [84, 82, 1.05],
          [74, 90, 0.8],
        ].map(([px, py, k]) => (
          <Path key={px} d="M0 0v-5h-10l6-8h-4l6-8h-4l7-11 7 11h-4l6 8h-4l6 8h-10v5z" fill="#1E4632" transform={`translate(${px} ${py}) scale(${k})`} />
        ))}
        <Path d="M38 86q12 5 25 0-3 6-12.500 6T38 86z" fill="#B3202F" />
        <Path d="M0 0h100v36H0z" fill="#1E4632" />
        <Path d="M0 36h100" stroke="#F6E7C4" strokeWidth={1.5} />
        <Path d="M50 9l1.800 4h4.200l-3.400 2.700 1.300 4.300-3.900-2.600-3.900 2.600 1.300-4.300-3.400-2.700h4.200z" fill="#F0C27A" />
      </>
    ),
  },
  'south america': {
    cut: 'M31 2h38l29 29v38L69 98H31L2 69V31z',
    ring: '#0E5B4A',
    paper: '#F3EBC6',
    name: { y: 80, w: 66, size: 13.5, face: face.italic, color: '#0E5B4A' },
    scene: (
      <>
        <Rect width={100} height={100} fill="#F6C54F" />
        <Circle cx={30} cy={31} r={9} fill="#F08A3C" />
        <Path d="M0 66l24-18 10 6 20-36 9 13 7-5 30 40v10H0z" fill="#2E8B74" />
        <Path d="M54 18l9 13 7-5 30 40v10H60z" fill="#0E5B4A" opacity={0.72} />
        <Path d="M34 54l8-1 2 6 9-3M50 40l6 6 5-2" stroke="#F3EBC6" strokeOpacity={0.6} strokeWidth={1.2} fill="none" />
        {/* Leaves pushing in at the edges. */}
        <Path d="M0 72Q4 46 24 40 20 60 0 72zM0 78q12-18 32-16Q20 76 0 78zM100 74Q98 52 80 44q2 20 20 30zM100 79q-14-16-32-13 12 14 32 13z" fill="#0A4236" />
        <Path d="M2 70Q12 52 23 42M3 76q14-10 27-13M98 72Q92 56 82 46M97 77q-14-9-27-10" stroke="#59B48D" strokeWidth={0.9} fill="none" />
        {/* A macaw on the wing. */}
        <Path d="M44 34q8-9 19-9-4 7-11 9 8 2 11 9-11 0-19-7-5 3-12 3 5-4 12-5z" fill="#C7282E" transform="rotate(-14 48 34) translate(16 2) scale(0.8)" />
        <Path d="M0 66h100v34H0z" fill="#F3EBC6" />
        <Path d="M0 66h100" stroke="#0E5B4A" strokeWidth={1.6} />
      </>
    ),
  },
  oceania: {
    cut: 'M50 14C80 14 99 29 99 50S80 86 50 86 1 71 1 50s19-36 49-36z',
    ring: '#0B5E73',
    paper: '#FBF1D6',
    name: { y: 77, w: 58, size: 15, face: face.italic, color: '#FBF1D6' },
    scene: (
      <>
        <Rect width={100} height={100} fill="#FBD9A0" />
        <Rect width={100} height={34} fill="#F7B88A" />
        <Circle cx={61} cy={46} r={11} fill="#F0623C" />
        <Path d="M0 54h100v46H0z" fill="#1C94A6" />
        <Path d="M0 63q9-5 18 0t18 0 18 0 18 0 18 0 18 0v37H0z" fill="#0B5E73" />
        <Path d="M50 50h22" stroke="#FBD9A0" strokeWidth={1.4} strokeDasharray="4 2" />
        {/* An island with two palms; an outrigger under sail. */}
        <Path d="M8 56q12-9 30 0z" fill="#E9C77E" />
        <Path d="M21 53q1-12 6-20M27 53q3-7 8-11" stroke="#5B3216" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Path d="M27 33q-9-5-14 2 8-3 14-2zM27 33q-5 6-12 8 4-8 12-8zM27 33q7-6 13 0-8-1-13 0zM27 33q8 1 10 9-6-5-10-9zM27 33q0-7-6-9 1 6 6 9z" fill="#1F6B45" />
        <Path d="M35 42q6-4 10 1-6-2-10-1zM35 42q5 2 6 7-4-4-6-7zM35 42q-6-1-8 4 5-3 8-4z" fill="#1F6B45" />
        <Path d="M78 30v27M79 31q12 10 9 23l-9 1z" fill="#FBF1D6" stroke="#5B3216" strokeWidth={1.2} />
        <Path d="M69 57h22l-3 4H73zM71 64h16" fill="#5B3216" stroke="#5B3216" strokeWidth={1.3} strokeLinecap="round" />
      </>
    ),
  },
  antarctica: {
    cut: 'M27 5h46l24 45-24 45H27L3 50z',
    ring: '#20406B',
    paper: '#EAF3F5',
    name: { y: 86, w: 48, size: 12, face: face.over, color: '#20406B', caps: true },
    scene: (
      <>
        <Rect width={100} height={100} fill="#20406B" />
        <Path d="M0 20q26-12 50 2t50-6v12q-26 9-50-3T0 32z" fill="#4FC3A1" opacity={0.55} />
        <Path d="M0 32q26-10 50 4t50-6v7q-26 9-50-3T0 40z" fill="#8FE3C8" opacity={0.35} />
        {[
          [22, 14],
          [44, 11],
          [70, 14],
          [82, 40],
          [14, 44],
        ].map(([sx, sy]) => (
          <Circle key={sx} cx={sx} cy={sy} r={0.9} fill="#fff" />
        ))}
        <Path d="M18 66l8-16 9-4 7-13 10 9 6-3 8 15 12 4 4 8z" fill="#F4FBFC" />
        <Path d="M42 33l10 9 6-3 8 15 12 4 4 8H48l2-16z" fill="#9CC4D8" />
        <Path d="M0 65h100v35H0z" fill="#EAF3F5" />
        <Path d="M0 65h100" stroke="#6FA6C4" strokeWidth={1.4} />
        {/* A penguin. */}
        <Path d="M76 74q-7-1-7-12 0-9 4-12 1-6 5-6t5 6q4 4 4 13 0 10-7 11z" fill="#14233B" />
        <Path d="M76.500 73q-4-2-4-10 0-7 4.500-8 5 1 5 9 0 7-3 9z" fill="#fff" />
        <Path d="M78 48.500l4.500 1.500-4.500 1.300zM73 74h4M79 74h4" fill="#F0962E" stroke="#F0962E" strokeWidth={1.4} strokeLinecap="round" />
      </>
    ),
  },
  other: {
    cut: ROUND,
    ring: '#5C2E63',
    stamp: 16,
    paper: '#F3E6CF',
    name: { y: 56, w: 72, size: 15, face: face.engravedBold, color: '#5C2E63', caps: true },
    scene: (
      <>
        <Rect width={100} height={100} fill="#E8B04A" />
        <Circle cx={50} cy={50} r={33} fill="#5E9C92" />
        <Path d="M50 17v66M17 50h66M50 17q-24 33 0 66M50 17q24 33 0 66M22 34q28 10 56 0M22 66q28-10 56 0" stroke="#F3E6CF" strokeOpacity={0.8} strokeWidth={1.1} fill="none" />
        <Path d="M0 40h100v24H0z" fill="#F3E6CF" />
        <Path d="M0 40h100M0 64h100" stroke="#5C2E63" strokeWidth={1.3} />
      </>
    ),
  },
};

function designOf(name: string): Design {
  const key = name.toLowerCase();
  if (/antarctic/.test(key)) return DESIGNS.antarctica;
  if (/south america|latin/.test(key)) return DESIGNS['south america'];
  if (/north america|central america|caribbean/.test(key)) return DESIGNS['north america'];
  if (/oceania|australi|pacific/.test(key)) return DESIGNS.oceania;
  if (/europe/.test(key)) return DESIGNS.europe;
  if (/africa/.test(key)) return DESIGNS.africa;
  if (/asia/.test(key)) return DESIGNS.asia;
  return DESIGNS.other;
}

const about = (k: number) => `translate(50 50) scale(${k}) translate(-50 -50)`;

/** One sticker, by how it was come by: bright, rubbed, or only chalked in. */
function Label({ sticker, at }: { sticker: Sticker; at: number }) {
  const design = designOf(sticker.name);
  const { cut, ring, paper, scene, name } = design;
  const reached = sticker.ever > 0;
  const worn = reached && !sticker.first;
  const text = wrapToFit(name.caps ? sticker.name.toUpperCase() : sticker.name, name.face, { width: name.w, size: name.size, least: 6, lines: name.face === face.italic || /\s/.test(sticker.name) ? 2 : 1, single: name.size * 0.62 });
  const leading = text.size * 1.04;
  const base = name.y - ((text.lines.length - 1) * leading) / 2;
  const id = `landCut${at}`;
  if (!reached) {
    const chalk = wrapToFit(sticker.name, face.hand, { width: 72, size: 18, least: 8, lines: 2 });
    return (
      <>
        <Art>
          <Path d={cut} transform={about(0.96)} fill="#FBEBCB" fillOpacity={0.05} stroke="#FBEBCB" strokeOpacity={0.62} strokeWidth={1.7} strokeDasharray="6 3.500" strokeLinecap="round" />
        </Art>
        {chalk.lines.map((line, n) => (
          <Words key={n} x={50} y={54 + (n - (chalk.lines.length - 1) / 2) * chalk.size} align="centre" w={98} face={face.hand} size={chalk.size} color="#FBEBCB" opacity={0.78}>{line}</Words>
        ))}
      </>
    );
  }
  return (
    <>
      <Art box={[-6, -6, 116, 116]}>
        <Defs>
          <ClipPath id={id}>
            <Path d={cut} transform={about(0.9)} />
          </ClipPath>
          <LinearGradient id="landGloss" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.55} />
            <Stop offset="0.36" stopColor="#fff" stopOpacity={0.12} />
            <Stop offset="0.38" stopColor="#fff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={cut} fill="#1C0A04" opacity={0.3} transform="translate(1.500 2.600)" />
        <Path d={cut} fill="#1C0A04" opacity={0.2} transform="translate(2.600 4.200)" />
        <Path d={cut} fill={worn ? '#EFE2C4' : '#FFFDF6'} />
        <G clipPath={`url(#${id})`}>
          <Rect width={100} height={100} fill={paper} />
          {scene}
          {/* Sun and rain get to the colours first. */}
          {worn ? <Rect width={100} height={100} fill="#D9B98C" opacity={sticker.now > 0 ? 0.16 : 0.36} /> : null}
        </G>
        <Path d={cut} transform={about(0.9)} fill="none" stroke={ring} strokeWidth={2} />
        {worn ? <Wear cut={cut} at={at} old={sticker.now === 0} /> : <Path d={cut} fill="url(#landGloss)" />}
      </Art>
      {text.lines.map((line, n) => (
        <Words key={n} x={50} y={base + n * leading} align="centre" w={98} face={name.face} size={text.size} color={name.color} opacity={worn ? 0.88 : 1}>{line}</Words>
      ))}
    </>
  );
}

/** What years of being carried does to a sticker: rubbed edges, scratches, a lost corner. */
function Wear({ cut, at, old }: { cut: string; at: number; old: boolean }) {
  const id = `landRub${at}`;
  return (
    <G>
      <Defs>
        <ClipPath id={id}>
          <Path d={cut} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        {Array.from({ length: old ? 11 : 5 }, (_, n) => {
          const [x, y] = [wobble(at * 17 + n, 21) * 100, wobble(at * 17 + n, 22) * 100];
          return <Path key={n} d={`M${x.toFixed(1)} ${y.toFixed(1)}l${((wobble(n + at, 23) - 0.5) * 34).toFixed(1)} ${((wobble(n + at, 24) - 0.5) * 16).toFixed(1)}`} stroke={n % 3 ? '#F6EBD2' : '#A5683A'} strokeOpacity={0.8} strokeWidth={n % 4 ? 0.9 : 2.2} strokeLinecap="round" />;
        })}
        {old ? (
          <>
            {/* A piece gone, with the torn edge of the paper showing round it. */}
            <Path d={at % 2 ? 'M100 30L92 34l-3 8 4 6-2 9 9 4z' : 'M0 62l9 3 3 8-4 5 3 8-11 9z'} fill="#F6EBD2" transform={at % 2 ? 'translate(-3 0)' : 'translate(3 0)'} />
            <Path d={at % 2 ? 'M100 30L92 34l-3 8 4 6-2 9 9 4z' : 'M0 62l9 3 3 8-4 5 3 8-11 9z'} fill="#8E5128" />
          </>
        ) : null}
        <Path d={cut} fill="none" stroke="#C9A878" strokeOpacity={0.7} strokeWidth={2} strokeDasharray="9 14 3 7" />
      </G>
    </G>
  );
}

/** How many countries there this year, on a small round of its own. */
function Tally({ count }: { count: number }) {
  const text = `+${count}`;
  return (
    <Part box={[72, -4, 34, 34]}>
      <Art box={[68, -8, 42, 44]}>
        <Circle cx={90.500} cy={14.500} r={15} fill="#1C0A04" opacity={0.35} />
        <Circle cx={89} cy={12.500} r={15} fill="#FFFDF6" />
        <Circle cx={89} cy={12.500} r={12.800} fill="#B3202F" />
        <Path d="M80 6a11 11 0 0 1 9-4.500" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </Art>
      <Words x={88.500} y={12.500 + sizeToFit(text, face.poster, 20, 16, 9) * 0.36} align="centre" w={40} face={face.poster} size={sizeToFit(text, face.poster, 20, 16, 9)} color="#FFFDF6">{text}</Words>
    </Part>
  );
}

/** A rubber stamp across a continent reached for the first time. */
function Stamp({ y }: { y: number }) {
  return (
    <Part box={[8, y, 56, 18]} style={{ transform: [{ rotate: '-13deg' }] }}>
      <Art box={[4, y - 4, 64, 26]}>
        <Rect x={8} y={y} width={56} height={18} rx={2.5} fill="#FFFDF6" opacity={0.9} />
        <Rect x={9.500} y={y + 1.500} width={53} height={15} rx={2} fill="none" stroke="#2B3F8E" strokeWidth={1.4} />
      </Art>
      <Words x={36} y={y + 12.500} align="centre" w={70} face={face.mono} size={8} color="#2B3F8E">FIRST TIME</Words>
    </Part>
  );
}
