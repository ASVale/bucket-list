/**
 * The list that grew the most: a village green at the end of a summer's day,
 * and its wooden scoreboard. The list's name is painted across the front; the
 * year's figure is on the big tin plates, with where it stood before and now
 * beside it; and every other list is hung underneath, in order.
 *
 * The plates are hooked on one lot at a time, the top list's first. A poke
 * rattles the big ones.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two lists or twenty: the board stands on the grass and grows upwards. Rows
 *    close up to a least pitch, and past that the last says "and 3 more" with
 *    their sum;
 *  - a short board leaves the sky and the trees to be looked at;
 *  - a list with no end has no "out of" plates;
 *  - a long list name: two lines on the front, one line in a row, cut at the last.
 */
import { memo, useMemo } from 'react';
import { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Pool } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wobble, wrapToFit } from '../tokens';

export const TOP_LIST_INK = ink.onLight;
const SKY = '#A9C8D3';

const X = 24;
const W = 345;
const MID = X + W / 2;
const ROW = 30;
const LEAST_ROW = 21.5;
const PLATE = '#1B2320';
const CHALK = '#F5F0DF';
const BOARD = '#14211C';

interface Row {
  name: string;
  count: number;
}

function rowsOf(stat: StatOf<'top-list'>, most: number): Row[] {
  const all = stat.data.lists.map(({ cast, added }) => ({ name: cast.listTitle, count: added }));
  if (all.length <= most) return all;
  const kept = all.slice(0, most - 1);
  const rest = all.slice(kept.length);
  return [...kept, { name: `and ${rest.length} more`, count: rest.reduce((sum, { count }) => sum + count, 0) }];
}

export function TopList({ stat, place, wrapped }: CardProps<'top-list'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2700);
  return <Green stage={stage} clock={clock} stat={stat} label={wrapped.period.label} />;
}

const Green = memo(function Green({ stage, clock, stat, label }: { stage: Stage; clock: Clock; stat: StatOf<'top-list'>; label: string }) {
  const { added, before, after, of } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(caption).height;
  const tall = Math.max(0, Math.min(1, (stage.clear - 600) / 180));

  const plan = useMemo(() => {
    const ground = captionTop - 14 - 12 * tall;
    const least = stage.top + OVER + 12;
    const sign = wrapToFit(stat.headline, face.display, { width: W - 44, size: 29, least: 17, lines: 2, single: 21 });
    const signH = sign.lines.length * sign.size * 1.12 + 21;
    const roof = 30;
    const legs = 16 + 10 * tall;
    const innings = 112;
    const fixed = roof + signH + innings + 20 + legs;
    const room = ground - least - fixed;
    const rows = rowsOf(stat, Math.max(2, Math.floor(room / LEAST_ROW)));
    const pitch = Math.max(LEAST_ROW, Math.min(rows.length > 5 ? ROW : 37, room / rows.length));
    // What is spare goes first to bigger plates for the winner.
    const more = Math.max(0, Math.min(rows.length > 5 ? 34 : 62, room - rows.length * pitch));
    const high = innings + more;
    const top = ground - (fixed + more + rows.length * pitch);
    return { ground, sign, signH, roof, legs, rows, pitch, high, top, foot: ground - legs };
  }, [stage, stat, captionTop, tall]);

  const { ground, sign, signH, roof, rows, pitch, high, top, foot } = plan;
  const panel = top + roof + signH;
  const rowsTop = panel + high + 8;
  const horizon = ground - 34;

  const figures = String(added);
  const bigH = high - 24;
  const bigLeft = X + 20;
  const tallies: [string, number][] = [['BEFORE', before], ['NOW', after], ...(of === undefined ? [] : [['OUT OF', of] as [string, number]])];
  const tallyPitch = (high - 10) / 3;
  const tallyTop = panel + 7 + ((3 - tallies.length) * tallyPitch) / 2;
  // The winner's plates have what the three small tallies leave them.
  const beside = 62 + Math.max(...tallies.map(([, value]) => String(value).length)) * 23.500;
  const more = figures.length < 3;
  const bigW = Math.min(88, (W - 48 - beside - (more ? 44 : 0)) / figures.length - 5, bigH * 0.72);
  // The weathervane is left off when the words over the card need its sky.
  const vane = top - 32 > stage.top + OVER + 4 || label.length <= 4;
  const swing = usePoke('wob');

  const hung = rows.map((row, at) => {
    const y = rowsTop + at * pitch;
    const h = Math.min(27, pitch - 5);
    const w = h * 0.74;
    const digits = String(row.count);
    const size = Math.min(20, pitch * 0.62);
    const name = wrapToFit(row.name.toUpperCase(), face.over, { width: W - 74 - digits.length * w, size, least: size * 0.72, lines: 1, spacing: 0.08 });
    const from = X + W - 20 - digits.length * (w + 2.2);
    return { y, h, size, name, first: at === 0, plates: [...digits].map((digit, n): PlateAt => ({ x: from + n * (w + 2.2), y, w, h, digit, gold: at === 0 })) };
  });
  const band = Math.max(1, Math.ceil(hung.length / 5));

  return (
    <Card stage={stage} spoken={stat.spoken} ground={SKY} grain={0.16} wall={<Outfield stage={stage} horizon={horizon} />}>
      <Over y={stage.top + OVER} color="#21413E">{`Close of play, ${label}`}</Over>

      <Art>
        <Defs>
          <Pattern id="topBoards" width={60} height={11} patternUnits="userSpaceOnUse">
            <Rect width={60} height={11} fill="#EFE7CF" />
            <Path d="M0 .5h60" stroke="#9C927A" strokeWidth={1} />
            <Path d="M0 1.8h60" stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
          </Pattern>
          <Pattern id="topFelt" width={13} height={9} patternUnits="userSpaceOnUse">
            <Path d="M0 8.500h13M6.500 0v8.500" stroke="#0C1512" strokeOpacity={0.45} strokeWidth={1} />
            <Path d="M0 .7h13" stroke="#fff" strokeOpacity={0.1} strokeWidth={0.9} />
          </Pattern>
          <LinearGradient id="topPaint" x1="0" y1="0" x2="1" y2="0.4">
            <Stop offset="0" stopColor="#2C6A4C" />
            <Stop offset="1" stopColor="#1C4C37" />
          </LinearGradient>
          <LinearGradient id="topBlack" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#22332C" />
            <Stop offset="1" stopColor={BOARD} />
          </LinearGradient>
          <LinearGradient id="topGlow" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFD98A" stopOpacity={0.3} />
            <Stop offset="0.5" stopColor="#FFD98A" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#0B1A14" stopOpacity={0} />
            <Stop offset="1" stopColor="#0B1A14" stopOpacity={0.22} />
          </LinearGradient>
        </Defs>

        {/* The evening shadow it throws across the grass. */}
        <Path d={`M${X + 30} ${ground}L${X + W - 12} ${ground}L${X + W + 46} ${ground + 15}L${X + 104} ${ground + 15}Z`} fill="#16301A" opacity={0.28} />
        {/* Legs, and the brace between them. */}
        <Path d={`M${X + 30} ${foot - 4}L${X + W - 40} ${ground - 3}M${X + W - 30} ${foot - 4}L${X + 40} ${ground - 3}`} stroke="#4B3A25" strokeWidth={4} />
        {[X + 24, X + W - 36].map((x) => (
          <G key={x}>
            <Rect x={x} y={foot - 6} width={12} height={ground - foot + 7} fill="#6A5335" />
            <Rect x={x} y={foot - 6} width={3} height={ground - foot + 7} fill="#A78553" />
            <Rect x={x} y={foot - 6} width={12} height={7} fill="#000" opacity={0.35} />
          </G>
        ))}

        {/* The hut: weatherboard, its black panel, its green front. */}
        <Rect x={X} y={top + roof - 4} width={W} height={foot - top - roof + 4} fill="url(#topBoards)" />
        <Rect x={X} y={panel - 2} width={W} height={foot - panel + 2} fill="url(#topPaint)" />
        <Rect x={X + 7} y={panel + 3} width={W - 14} height={foot - panel - 12} fill="url(#topBlack)" />
        <Path d={`M${X + 7} ${foot - 9}v-${foot - panel - 12}h${W - 14}`} fill="none" stroke="#07100C" strokeWidth={2.4} />
        <Path d={`M${X + 8} ${foot - 9}h${W - 15}v-${foot - panel - 12}`} fill="none" stroke="#5E9A78" strokeOpacity={0.6} strokeWidth={1} />
        <Path d={`M${X + 17} ${panel + high + 1}h${W - 34}`} stroke={CHALK} strokeOpacity={0.42} strokeWidth={1.2} />
        {rows.slice(1).map((_, at) => (
          <Path key={at} d={`M${X + 17} ${rowsTop + (at + 1) * pitch - 1.4}h${W - 34}`} stroke={CHALK} strokeOpacity={0.09} strokeWidth={0.8} />
        ))}

        {/* The front: a painted name board. */}
        <Rect x={X + 6} y={top + roof + 3} width={W - 12} height={signH - 8} rx={1.5} fill="url(#topPaint)" />
        <Rect x={X + 9.5} y={top + roof + 6.5} width={W - 19} height={signH - 15} rx={1} fill="none" stroke="#E9D9A2" strokeWidth={1.1} />
        <Path d={`M${X + 6} ${top + roof + signH - 4}h${W - 12}v2h-${W - 12}z`} fill="#3B4A3E" opacity={0.5} />
        {[X + 14, X + W - 14].map((x) => (
          <Circle key={x} cx={x} cy={top + roof + signH / 2 - 1} r={1.7} fill="#E9D9A2" />
        ))}

        {/* The roof, its bargeboard and a finial. */}
        <Path d={`M${X - 9} ${top + roof}L${X + 16} ${top + 5}H${X + W - 16}L${X + W + 9} ${top + roof}Z`} fill="#4C5A55" />
        <Path d={`M${X - 9} ${top + roof}L${X + 16} ${top + 5}H${X + W - 16}L${X + W + 9} ${top + roof}Z`} fill="url(#topFelt)" />
        <Path d={`M${X + 16} ${top + 5}H${X + W - 16}`} stroke="#93A29A" strokeWidth={2.4} />
        <Rect x={X - 9} y={top + roof - 3} width={W + 18} height={6} fill="#F6F0DC" />
        <Rect x={X - 9} y={top + roof + 2} width={W + 18} height={1.4} fill="#9C927A" />
        <Rect x={X} y={top + roof + 3.4} width={W} height={5} fill="#1C2A20" opacity={0.26} />
        <Rect x={X} y={top + roof + 3} width={W} height={foot - top - roof - 3} fill="url(#topGlow)" />
        {vane ? <Vane x={X + W - 62} y={top + 5} /> : null}
      </Art>

      {sign.lines.map((line, at) => (
        <Words key={at} x={MID} y={top + roof + 3 + (signH - 8) / 2 + sign.size * 0.34 + (at - (sign.lines.length - 1) / 2) * sign.size * 1.12} align="centre" face={face.display} size={sign.size} color="#F9F0D2">{line}</Words>
      ))}

      {/* The winner's figures. */}
      <Part box={[X, panel, 220, high]} pivot={[bigLeft + 60, panel + 8]} style={swing.style}>
        {[...figures].map((digit, at) => (
          <Arrive key={at} clock={clock} kind="drop" at={250 + at * 170} turn={(wobble(at, 4) - 0.5) * 2.4} pivot="top" box={[bigLeft + at * (bigW + 5), panel + 12, bigW, bigH]}>
            <Plate x={bigLeft + at * (bigW + 5)} y={panel + 12} w={bigW} h={bigH} digit={digit} big />
          </Arrive>
        ))}
      </Part>
      {more ? <Words x={bigLeft + figures.length * (bigW + 5) + 4} y={panel + 12 + bigH - 3} face={face.over} size={13} spacing={2} color="#E8CF86">MORE</Words> : null}
      {tallies.map(([name, value], at) => {
        const digits = String(value);
        const y = tallyTop + at * tallyPitch;
        const h = tallyPitch - 7;
        const w = Math.min(21, h * 0.72);
        const right = X + W - 20;
        const box: Box = [right - digits.length * (w + 2.5), y, digits.length * (w + 2.5), h];
        return (
          <Part key={name} box={[box[0] - 60, y, box[2] + 60, h]}>
            <Words x={box[0] - 7} y={y + h / 2 + 4.4} align="right" face={face.over} size={12} spacing={1.6} color={CHALK} opacity={0.82}>{name}</Words>
            <Arrive clock={clock} kind="drop" at={800 + at * 130} box={box}>
              {[...digits].map((digit, n) => (
                <Plate key={n} x={box[0] + n * (w + 2.5)} y={y} w={w} h={h} digit={digit} />
              ))}
            </Arrive>
          </Part>
        );
      })}

      {/* Every list, in order. Their plates go up a few rows at a time: a band is one moving thing and one drawing, however many rows it has. */}
      {hung.map(({ y, h, size, name, first }, at) => (
        <Words key={at} x={X + 21} y={y + h / 2 + size * 0.35} face={face.over} size={name.size} spacing={name.size * 0.08} color={first ? '#F0D88E' : CHALK} opacity={first ? 1 : 0.92}>{name.lines[0]}</Words>
      ))}
      {Array.from({ length: Math.ceil(hung.length / band) }, (_, at) => {
        const plates = hung.slice(at * band, (at + 1) * band).flatMap((row) => row.plates);
        const left = Math.min(...plates.map(({ x }) => x));
        const [from, last] = [plates[0], plates[plates.length - 1]];
        return (
          <Arrive key={at} clock={clock} kind="drop" at={1150 + at * 170} box={[left - 2, from.y - 3, X + W - 14 - left, last.y + last.h + 8 - from.y]}>
            <Art>
              {plates.map((plate, n) => (
                <Tin key={n} {...plate} />
              ))}
            </Art>
            {plates.map((plate, n) => (
              <Numeral key={n} {...plate} />
            ))}
          </Arrive>
        );
      })}

      {/* Spare plates, left against the leg. */}
      <Art box={[X + 30, ground - 36, 92, 44]}>
        <Pool cx={X + 74} cy={ground + 3} rx={32} ry={3.4} color="#16301A" strength={0.5} />
        <G transform={`rotate(-9 ${X + 60} ${ground})`}>
          <Rect x={X + 50} y={ground - 27} width={22} height={29} rx={1.4} fill="#0D1512" />
          <Rect x={X + 50.6} y={ground - 26.4} width={20.8} height={27.8} rx={1.2} fill="none" stroke="#60736A" strokeWidth={0.8} />
        </G>
        <G transform={`rotate(-17 ${X + 80} ${ground})`}>
          <Rect x={X + 68} y={ground - 26} width={22} height={29} rx={1.4} fill="#1F2A26" />
          <Rect x={X + 68.600} y={ground - 25.400} width={20.8} height={27.8} rx={1.2} fill="none" stroke="#7E9187" strokeWidth={0.8} />
          <Circle cx={X + 79} cy={ground - 22.500} r={1.3} fill="#5C7F45" />
          <Path d={`M${X + 83} ${ground - 17.500}q-8 1 -8.200 8.500q0 4.800 4.200 4.800t4.200 -4.400t-4.200 -4.400q-3.400 0 -4.100 3`} fill="none" stroke={CHALK} strokeWidth={2.7} opacity={0.92} />
        </G>
      </Art>
      <Art box={[0, ground - 14, 393, 24]}>
        <Path d={tufts(ground)} stroke="#5E8B3C" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      </Art>

      <Arrive clock={clock} kind="rise" at={2050} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FCF6DD" soft="#E3E6BE" />
      </Arrive>
      <Poke box={[X + 8, panel + 4, bigLeft - X + figures.length * (bigW + 5), high - 8]} onPoke={swing.poke} />
    </Card>
  );
});

interface PlateAt {
  x: number;
  y: number;
  w: number;
  h: number;
  digit: string;
  big?: boolean;
  gold?: boolean;
}

/** A tin plate on its nail, with a numeral painted on it. */
function Plate(plate: PlateAt) {
  return (
    <>
      <Art box={[plate.x - 2, plate.y - 3, plate.w + 6, plate.h + 8]}>
        <Tin {...plate} />
      </Art>
      <Numeral {...plate} />
    </>
  );
}

function Tin({ x, y, w, h, big }: PlateAt) {
  return (
    <>
      <Rect x={x + (big ? 2.4 : 1)} y={y + (big ? 3.4 : 1.6)} width={w} height={h} rx={big ? 3 : 1.4} fill="#000" opacity={0.45} />
      <Rect x={x} y={y} width={w} height={h} rx={big ? 3 : 1.4} fill={PLATE} />
      <Path d={`M${x + 0.6} ${y + h - 1.5}V${y + 1}H${x + w - 1}`} fill="none" stroke="#8FA39A" strokeOpacity={0.75} strokeWidth={big ? 1.2 : 0.7} />
      <Path d={`M${x} ${y + h * 0.42}L${x + w} ${y + h * 0.1}V${y + 1}H${x}Z`} fill="#fff" opacity={0.05} />
      <Circle cx={x + w / 2} cy={y + (big ? 5 : 1.6)} r={big ? 2.3 : 0.9} fill={big ? '#D8CDA8' : '#8FA39A'} />
    </>
  );
}

function Numeral({ x, y, w, h, digit, big, gold }: PlateAt) {
  const size = Math.min(h * 0.98, w * 1.5);
  return <Words x={x + w / 2} y={y + h / 2 + size * 0.36 + (big ? 2.5 : 0.6)} align="centre" w={w * 2} face={face.poster} size={size} color={gold ? '#F0D88E' : CHALK}>{digit}</Words>;
}

/** An iron weathervane: an arrow and its letters. */
function Vane({ x, y }: { x: number; y: number }) {
  return (
    <G stroke="#25332F" strokeWidth={1.6} fill="none" strokeLinecap="round">
      <Path d={`M${x} ${y}v-27`} />
      <Path d={`M${x - 11} ${y - 10}h22`} strokeWidth={1.2} />
      <Path d={`M${x - 20} ${y - 20.500}h33`} />
      <Path d={`M${x + 13} ${y - 24.500}l9 4 -9 4zM${x - 20} ${y - 20.500}l-6 -5h7l5 5 -5 5h-7z`} fill="#25332F" strokeWidth={0.6} />
      <Circle cx={x} cy={y - 28} r={1.8} fill="#C39536" stroke="none" />
      <Circle cx={x - 12.500} cy={y - 10} r={1.4} fill="#25332F" stroke="none" />
      <Circle cx={x + 12.500} cy={y - 10} r={1.4} fill="#25332F" stroke="none" />
    </G>
  );
}

/** Across, down from the top of the stage, and how large. */
const SWIFTS = [[92, 196, 1], [128, 178, 0.75], [262, 214, 0.85], [152, 226, 0.6]] as const;

const tufts = (ground: number) =>
  Array.from({ length: 34 }, (_, at) => {
    const x = 22 + at * 10.6 + wobble(at, 2) * 7;
    const y = ground + 3 + wobble(at, 3) * 4;
    return `M${x.toFixed(1)} ${y.toFixed(1)}l-2 -${(4 + wobble(at, 5) * 5).toFixed(1)}M${(x + 1).toFixed(1)} ${y.toFixed(1)}l${(wobble(at, 6) * 3).toFixed(1)} -${(5 + wobble(at, 7) * 5).toFixed(1)}`;
  }).join('');

/** The sky, the trees round the green, a white fence, and the mown grass. */
const Outfield = memo(function Outfield({ stage, horizon }: { stage: Stage; horizon: number }) {
  const [left, wide] = [-stage.left, stage.span];
  const trees = useMemo(() => {
    const back: string[] = [];
    const front: string[] = [];
    const lit: string[] = [];
    const round = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;
    for (let x = left - 20, at = 0; x < left + wide + 40; x += 34, at++) {
      back.push(round(x + wobble(at, 1) * 14, horizon - 58 - wobble(at, 2) * 42, 30 + wobble(at, 3) * 12));
      const [fx, fy, r] = [x + 12 + wobble(at, 4) * 12, horizon - 30 - wobble(at, 5) * 26, 25 + wobble(at, 6) * 10];
      front.push(round(fx, fy, r));
      lit.push(round(fx - r * 0.3, fy - r * 0.36, r * 0.56));
    }
    return { back: back.join(''), front: front.join(''), lit: lit.join('') };
  }, [left, wide, horizon]);
  const stripes = useMemo(() => {
    const deep = stage.h - horizon;
    const reach = Math.ceil(Math.max(wide / 26, 12));
    return Array.from({ length: reach }, (_, n) => {
      const at = (n - Math.floor(reach / 2)) * 2;
      const [a, b] = [196 + at * 15, 196 + (at + 1) * 15];
      const [c, d] = [196 + (at + 1) * 66, 196 + at * 66];
      return `M${a} ${horizon}H${b}L${c} ${horizon + deep}H${d}Z`;
    }).join('');
  }, [wide, horizon, stage.h]);
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="topSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8DB8CB" />
          <Stop offset="0.55" stopColor="#C7DAD3" />
          <Stop offset="1" stopColor="#F8E2B0" />
        </LinearGradient>
        <RadialGradient id="topSun" cx="4%" cy="86%" r="85%">
          <Stop offset="0" stopColor="#FFE7A6" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#FFE7A6" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="topGrass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7FA04B" />
          <Stop offset="0.35" stopColor="#4B7A37" />
          <Stop offset="0.7" stopColor="#2F5F2C" />
          <Stop offset="1" stopColor="#234D26" />
        </LinearGradient>
        <Pattern id="topFence" width={11} height={26} patternUnits="userSpaceOnUse" y={horizon - 18}>
          <Rect y={7} width={11} height={2.4} fill="#E9E4CF" />
          <Rect y={15} width={11} height={2.4} fill="#E9E4CF" />
          <Path d="M2.500 22V4l2.500-3 2.500 3v18z" fill="#FBF7E8" />
          <Path d="M6.600 22V3.400l.9 .8V22z" fill="#B9B699" />
        </Pattern>
      </Defs>
      <Rect x={left} width={wide} height={horizon + 4} fill="url(#topSky)" />
      <Rect x={left} width={wide} height={horizon + 4} fill="url(#topSun)" />
      {/* Long evening cloud. */}
      <Path d={`M${left} ${stage.top + 96}q90 -14 170 -4t190 -8 170 6 260 -10v9q-140 10 -250 6t-190 9 -190 -4 -160 8z`} fill="#fff" opacity={0.34} />
      <Path d={`M${left + 60} ${stage.top + 132}q120 -12 210 -3t230 -5q-110 14 -230 12t-210 -4z`} fill="#FFF3D2" opacity={0.42} />
      {/* Swifts, and a church tower over the trees. */}
      <Path d={SWIFTS.map(([x, y, k]) => `M${x - 9 * k} ${stage.top + y - 3 * k}q${5 * k} ${-1.5 * k} ${9 * k} ${3 * k}q${3 * k} ${-5 * k} ${9 * k} ${-5 * k}q${-5 * k} ${2 * k} ${-8 * k} ${7.500 * k}q${-4 * k} ${-4 * k} ${-10 * k} ${-5 * k}z`).join('')} fill="#34504F" opacity={0.7} />
      <Path d={`M434 ${horizon - 60}v-72h4v-6h4v6h5v-6h4v6h5v-6h4v6h4v72z`} fill="#8FA39A" />
      <Path d={`M456 ${horizon - 60}v-72h8v72z`} fill="#75897F" />
      <Path d={`M445 ${horizon - 112}v-7a3.500 3.500 0 0 1 7 0v7z`} fill="#5E726B" />
      <Path d={`M449 ${horizon - 138}v-14m0 1.500l8 2.500-8 2.500`} stroke="#5E726B" strokeWidth={1.2} fill="#5E726B" />
      <Path d={trees.back} fill="#7E9C78" />
      <Rect x={left} y={horizon - 40} width={wide} height={44} fill="#5F8455" />
      <Path d={trees.front} fill="#4C7345" />
      <Path d={trees.lit} fill="#8FA757" opacity={0.6} />
      <Rect x={left} y={horizon - 20} width={wide} height={24} fill="#3E6338" />
      <Rect x={left} y={horizon - 18} width={wide} height={22} fill="url(#topFence)" />
      <Rect x={left} y={horizon} width={wide} height={stage.h - horizon} fill="url(#topGrass)" />
      <Path d={stripes} fill="#C9D77A" opacity={0.13} />
      <Rect x={left} y={horizon} width={wide} height={7} fill="#1B3A1E" opacity={0.25} />
    </Room>
  );
});
