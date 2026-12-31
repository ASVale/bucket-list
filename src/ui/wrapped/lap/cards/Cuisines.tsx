/**
 * The cuisines of the year: a spice rack on a mustard kitchen wall. A jar for
 * each cuisine, labelled by hand, most first; how full a jar is says how many
 * places it was, so the favourite is the one filled to the neck.
 *
 * What is in a jar is only a colour and a texture dealt out in order. It
 * never pretends to be that cuisine's own spice.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one or two cuisines: big jars and a short rack, spoons hung below it;
 *  - up to twelve: up to three shelves of up to four;
 *  - more than twelve: the last jar is the pantry of odds and ends, labelled
 *    with how many more there were and filled by all of them together;
 *  - all of them level: every jar is filled to the same line;
 *  - a long name: two lines on its label, smaller, then cut.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wrapToFit } from '../tokens';

export const CUISINES_INK = ink.onLight;
const WALL = '#DDA43C';
const PAINT = '#1F5A61';
const PAINT_LIT = '#2F757B';
const PAINT_DARK = '#123A41';
const DARK = '#33230A';

type Grain = 'dust' | 'seeds' | 'corns' | 'leaves' | 'flakes';
/** What the jars hold, in the order they are filled: colour, its lit side, its dark side, and how it lies. */
const SPICES: readonly { base: string; lit: string; dark: string; grain: Grain }[] = [
  { base: '#C4421F', lit: '#E8774A', dark: '#7E2210', grain: 'dust' },
  { base: '#E0A21B', lit: '#F9D26A', dark: '#99660A', grain: 'dust' },
  { base: '#5F7A35', lit: '#93AD5C', dark: '#36491B', grain: 'leaves' },
  { base: '#3B302B', lit: '#79675C', dark: '#191210', grain: 'corns' },
  { base: '#B98A4C', lit: '#E3BE86', dark: '#7A5424', grain: 'seeds' },
  { base: '#9C2430', lit: '#D65A55', dark: '#5C0F19', grain: 'flakes' },
  { base: '#8A5A34', lit: '#BD8B5E', dark: '#50301A', grain: 'dust' },
  { base: '#D9C49A', lit: '#F6EACB', dark: '#A08A5C', grain: 'seeds' },
  { base: '#C96A2B', lit: '#EF9C5C', dark: '#843C10', grain: 'flakes' },
  { base: '#7C8C54', lit: '#ACBB82', dark: '#4A572C', grain: 'seeds' },
  { base: '#6E2B45', lit: '#A6577A', dark: '#3D1123', grain: 'corns' },
  { base: '#B7A03A', lit: '#DDCB70', dark: '#75631A', grain: 'leaves' },
];

export function Cuisines({ stat, place }: CardProps<'cuisines'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  return <Rack stage={stage} clock={clock} stat={stat} />;
}

interface Pot {
  name: string;
  count: number;
  /** From 0 to 1, how full: its count against the most. */
  full: number;
  /** The pantry jar that stands for the rest. */
  rest: boolean;
  spice: number;
  /** Its place in the order they are put on the rack. */
  nth: number;
  cx: number;
}

const MOST = 12;

/** How many jars go on each shelf, top first. */
function shelving(n: number): number[] {
  if (n <= 3) return [n];
  if (n === 4) return [2, 2];
  if (n <= 6) return [3, n - 3];
  if (n <= 9) return n === 7 ? [4, 3] : n === 8 ? [4, 4] : [3, 3, 3];
  return n === 10 ? [4, 3, 3] : n === 11 ? [4, 4, 3] : [4, 4, 4];
}

const LEFT = 26;
const RIGHT = 367;

const Rack = memo(function Rack({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'cuisines'> }) {
  const { all } = stat.data;
  const over = stage.top + OVER;
  const head = wrapToFit(stat.headline, face.display, { width: 333, size: 44, least: 24, lines: 2, single: 32 });
  const headLead = head.size * 1.06;
  const headBottom = over + 12 + head.lines.length * headLead;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 24;
  const captionTop = captionBottom - captionOf(caption).height;

  const plan = useMemo(() => {
    const most = Math.max(...all.map(({ count }) => count));
    const level = all.every(({ count }) => count === most);
    const shown = all.length > MOST ? all.slice(0, MOST - 1) : all;
    const jars: Omit<Pot, 'cx' | 'nth'>[] = shown.map(({ name, count }, at) => ({ name, count, full: level ? 0.88 : count / most, rest: false, spice: at }));
    if (all.length > MOST) jars.push({ name: `and ${all.length - shown.length} more`, count: 0, full: Math.min(1, all.slice(MOST - 1).reduce((sum, { count }) => sum + count, 0) / most), rest: true, spice: MOST - 1 });
    const counts = shelving(jars.length);
    const wide = Math.max(...counts);

    // The rack takes what the words leave, up to the height its jars look right at.
    const crown = 34;
    const room = captionTop - 26 - (headBottom + 20) - crown;
    const jarW = Math.min(wide === 1 ? 150 : wide === 2 ? 122 : wide === 3 ? 92 : 73, (RIGHT - LEFT - 34) / wide - 8);
    const shelfH = Math.min(jarW * (wide <= 2 ? 1.7 : wide === 3 ? 1.85 : 1.95) + 34, room / counts.length);
    const jarH = shelfH - 30;
    const height = crown + shelfH * counts.length;
    const spare = captionTop - 26 - (headBottom + 20) - height;
    const top = headBottom + 20 + Math.min(counts.length === 1 ? 84 : 34, Math.max(0, spare * 0.34));
    const shelves = counts.map((count, row) => {
      const from = counts.slice(0, row).reduce((sum, many) => sum + many, 0);
      const floor = top + crown + shelfH * (row + 1) - 13;
      const step = (RIGHT - LEFT - 34) / count;
      const gap = Math.min(step, jarW + (wide <= 2 ? 34 : 20));
      const pots: Pot[] = jars.slice(from, from + count).map((jar, at) => ({ ...jar, nth: from + at, cx: 196.5 + (at - (count - 1) / 2) * gap }));
      return { floor, pots };
    });
    return { shelves, jarW, jarH, top, crown, bottom: top + height };
  }, [all, headBottom, captionTop]);

  const { shelves, jarW, jarH, top, crown, bottom } = plan;
  const below = captionTop - 18 - bottom;
  const rackBox: Box = [LEFT - 14, top - 10, RIGHT - LEFT + 28, bottom - top + 26];
  const each = Math.min(170, 900 / Math.max(1, shelves.reduce((sum, { pots }) => sum + pots.length, 0)));
  const first = shelves[0].pots[0];

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.3}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="cuiSun" cx="22%" cy="8%" r="95%">
              <Stop offset="0" stopColor="#FFE9A6" stopOpacity={0.75} />
              <Stop offset="0.5" stopColor="#F2C25C" stopOpacity={0.2} />
              <Stop offset="1" stopColor="#7A4A08" stopOpacity={0.36} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#cuiSun)" />
          {/* Sun through a kitchen window, lying across the wall. */}
          <G fill="#FFF3C4" opacity={0.26}>
            <Path d={`M212 0h66L142 ${stage.h}H76zM292 0h66L222 ${stage.h}h-66z`} />
          </G>
        </Room>
      }>
      <Over y={over} color={DARK}>{stat.data.places === 1 ? 'One place' : `${num(stat.data.places)} places to eat`}</Over>
      <Arrive clock={clock} kind="rise" at={80} box={[30, over + 8, 340, headBottom - over + 6]}>
        {head.lines.map((line, at) => (
          <Words key={at} x={30} y={over + 12 + (at + 0.82) * headLead} face={face.display} size={head.size} color={DARK}>{line}</Words>
        ))}
      </Arrive>

      <Part box={rackBox}>
        <Woodwork top={top} crown={crown} bottom={bottom} floors={shelves.map(({ floor }) => floor)} />
      </Part>
      {below > 74 ? <Spoons clock={clock} y={bottom} size={Math.min(1.35, (below - 10) / 104)} /> : null}

      {shelves.map(({ floor, pots }, row) => (
        <Part key={row} box={[LEFT, floor - jarH - 8, RIGHT - LEFT, jarH + 14]}>
          {pots.map((pot) => {
            const at = 350 + pot.nth * each;
            const jar = <Jar pot={pot} floor={floor} w={jarW} h={jarH} clock={clock} at={at + 520} />;
            const box: Box = [pot.cx - jarW / 2, floor - jarH, jarW, jarH];
            return (
              <Arrive key={pot.name} clock={clock} kind="drop" at={at} pivot="bottom" box={box}>
                {pot === first ? <Wobbly box={box}>{jar}</Wobbly> : jar}
              </Arrive>
            );
          })}
        </Part>
      ))}

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color={DARK} soft="#54390F" />
      </Arrive>
    </Card>
  );
});

/** The first jar, the fullest, answers a touch. */
function Wobbly({ box, children }: { box: Box; children: ReactNode }) {
  const wob = usePoke('wob');
  return (
    <>
      <Part box={box} pivot="bottom" style={wob.style}>{children}</Part>
      <Poke box={box} onPoke={wob.poke} />
    </>
  );
}

/** The rack itself: boards at the back, a shaped crown, two sides, and a shelf with a rail for each row. */
const Woodwork = memo(function Woodwork({ top, crown, bottom, floors }: { top: number; crown: number; bottom: number; floors: number[] }) {
  const back = top + crown;
  const mid = (LEFT + RIGHT) / 2;
  const crownTop = `M${LEFT + 2} ${back + 4}V${top + 20}q10-2 16-9 9-10 26-6 14 5 28 5h34q18 0 28-7 14-9 ${mid - LEFT - 134}-9 ${mid - LEFT - 148} 0 ${mid - LEFT - 134} 9 10 7 28 7h34q14 0 28-5 17-4 26 6 6 7 16 9V${back + 4}z`;
  return (
    <Art>
      <Defs>
        <LinearGradient id="cuiBack" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1C525A" />
          <Stop offset="1" stopColor="#123B42" />
        </LinearGradient>
        <LinearGradient id="cuiCrown" x1="0" y1="0" x2="1" y2="0.4">
          <Stop offset="0" stopColor="#3C868B" />
          <Stop offset="1" stopColor={PAINT} />
        </LinearGradient>
        <LinearGradient id="cuiUnder" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#04191D" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#04191D" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Shade x={LEFT} y={top + 14} w={RIGHT - LEFT} h={bottom - top - 12} far={11} color="#4A2A02" strength={0.42} />
      <Rect x={LEFT + 4} y={back - 4} width={RIGHT - LEFT - 8} height={bottom - back} fill="url(#cuiBack)" />
      {Array.from({ length: 6 }, (_, at) => LEFT + 10 + ((RIGHT - LEFT - 20) / 7) * (at + 1)).map((x) => (
        <G key={x}>
          <Path d={`M${x} ${back}V${bottom - 6}`} stroke="#07262B" strokeOpacity={0.7} strokeWidth={1.500} />
          <Path d={`M${x + 1.500} ${back}V${bottom - 6}`} stroke="#5DA3A5" strokeOpacity={0.25} strokeWidth={0.900} />
        </G>
      ))}
      {[back, ...floors.slice(0, -1).map((floor) => floor + 13)].map((y) => (
        <Rect key={y} x={LEFT + 10} y={y} width={RIGHT - LEFT - 20} height={20} fill="url(#cuiUnder)" />
      ))}
      {/* The sides, the left one lit. */}
      <Rect x={LEFT} y={back} width={11} height={bottom - back} fill={PAINT_LIT} />
      <Rect x={LEFT} y={back} width={2.200} height={bottom - back} fill="#7DB9B8" />
      <Rect x={LEFT + 11} y={back} width={5} height={bottom - back} fill="#04191D" opacity={0.3} />
      <Rect x={RIGHT - 11} y={back} width={11} height={bottom - back} fill={PAINT} />
      <Rect x={RIGHT - 11} y={back} width={1.600} height={bottom - back} fill="#5DA3A5" opacity={0.7} />
      <Path d={crownTop} fill="url(#cuiCrown)" />
      <Path d={crownTop} fill="none" stroke="#8CC4C1" strokeOpacity={0.6} strokeWidth={1.200} />
      <Path d={`M${LEFT + 2} ${back + 3.500}H${RIGHT - 2}`} stroke={PAINT_DARK} strokeWidth={2} />
      {/* A heart cut through the crown, with the wall behind it. */}
      <Path d={`M${mid} ${top + 26}q-9-6-9-12 0-5 4.500-5 3.500 0 4.500 4 1-4 4.500-4 4.500 0 4.500 5 0 6-9 12z`} fill="#8A5A12" />
      <Path d={`M${mid} ${top + 26}q-7-5-8-9.500 2-3 5-2 3.500 1 4 4 1-4 5-4 2.500 0 3 2-1 4.500-9 9.500z`} fill="#D79C34" />
      {floors.map((floor) => (
        <G key={floor}>
          <Rect x={LEFT - 5} y={floor} width={RIGHT - LEFT + 10} height={13} rx={1.500} fill={PAINT} />
          <Rect x={LEFT - 5} y={floor} width={RIGHT - LEFT + 10} height={3.200} rx={1.500} fill="#6BB0B0" />
          <Rect x={LEFT - 5} y={floor + 10} width={RIGHT - LEFT + 10} height={3} fill={PAINT_DARK} />
          <Path d={`M${LEFT + 34} ${floor + 7}q90 2 170-.500M${LEFT + 230} ${floor + 7}q40-1 84 .500`} stroke={PAINT_DARK} strokeOpacity={0.45} strokeWidth={0.900} fill="none" />
        </G>
      ))}
    </Art>
  );
});

/** One jar, drawn 100 wide and as tall as its shelf allows; the contents rise in it after it has landed. */
const Jar = memo(function Jar({ pot, floor, w, h, clock, at }: { pot: Pot; floor: number; w: number; h: number; clock: Clock; at: number }) {
  const H = (h / w) * 100;
  const box: Box = [pot.cx - w / 2, floor - h, w, h];
  const { base, lit, dark, grain } = SPICES[pot.spice % SPICES.length];
  const id = `cui${pot.rest ? 'Rest' : pot.spice}`;
  const neck = 26;
  const inside = H - 6 - (neck + 8);
  const fill = Math.max(9, inside * Math.min(1, pot.full));
  const surface = H - 6 - fill;
  const glass = `M22 ${neck - 6}h56v5q0 5 8 8 8 4 8 14V${H - 11}q0 10-10 10H16q-10 0-10-10V${neck + 21}q0-10 8-14 8-3 8-8z`;

  const labelTop = neck + 25;
  const labelH = Math.min(54, H - labelTop - 13);
  // The glass, the lid and the label are drawn 100 wide; the lettering keeps to a size that can be read.
  const least = Math.min(15, (9 * 100) / w);
  const name = wrapToFit(pot.name, face.hand, { width: 73, size: 24, least, lines: 2, single: Math.max(18, least) });
  const lead = name.size * 0.86;
  const tally = pot.rest || labelH < 40 || (name.lines.length > 1 && name.size * 1.72 + 14 > labelH) ? null : pot.count === 1 ? 'one place' : `${num(pot.count)} places`;
  const block = name.lines.length * lead + (tally ? 15 : 0);
  const first = labelTop + (labelH - block) / 2 + lead * 0.74;

  return (
    <Part box={box} view={[0, 0, 100, H]} pivot="bottom">
      <Art>
        <Ellipse cx={51} cy={H - 1.500} rx={48} ry={4} fill="#02120F" opacity={0.45} />
        <Path d={glass} fill="#CFE6E0" opacity={0.28} />
      </Art>
      <Filling clock={clock} at={at} box={[8, surface - 7, 84, fill + 8]}>
        <Art>
          <Defs>
            <LinearGradient id={`${id}Body`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={dark} />
              <Stop offset="0.24" stopColor={lit} />
              <Stop offset="0.55" stopColor={base} />
              <Stop offset="1" stopColor={dark} />
            </LinearGradient>
            <ClipPath id={`${id}Clip`}>
              <Path d={`M8 ${neck + 21}q0-9 8-13h68q8 4 8 13V${H - 12}q0 9-9 9H17q-9 0-9-9z`} />
            </ClipPath>
            <Lie id={`${id}Lie`} grain={grain} lit={lit} dark={dark} />
          </Defs>
          <G clipPath={`url(#${id}Clip)`}>
            <Path d={`M6 ${surface + 1}q14-5 30-2t28-1 30 2V${H}H6z`} fill={`url(#${id}Body)`} />
            <Path d={`M6 ${surface + 1}q14-5 30-2t28-1 30 2V${H}H6z`} fill={`url(#${id}Lie)`} />
            <Path d={`M6 ${surface + 1}q14-5 30-2t28-1 30 2`} stroke={lit} strokeWidth={2.400} fill="none" />
          </G>
        </Art>
      </Filling>
      <Art>
        <Defs>
          <LinearGradient id="cuiCork" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#A97C46" />
            <Stop offset="0.3" stopColor="#E9C791" />
            <Stop offset="1" stopColor="#94683A" />
          </LinearGradient>
          <LinearGradient id="cuiLabel" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#E6D9B8" />
            <Stop offset="0.25" stopColor="#FFFAE9" />
            <Stop offset="0.8" stopColor="#F5EBD0" />
            <Stop offset="1" stopColor="#D3C39B" />
          </LinearGradient>
        </Defs>
        {/* Cork, lip and glass. */}
        <Path d={`M27 3q23-4 46 0l-2 ${neck - 6}H29z`} fill="url(#cuiCork)" />
        <Ellipse cx={50} cy={3.800} rx={22.500} ry={2.800} fill="#F3D9A9" />
        <Path d="M36 9h.01M45 13h.01M58 8h.01M64 14h.01M51 17h.01M39 16h.01" stroke="#7D5329" strokeWidth={2} strokeLinecap="round" />
        <Rect x={19} y={neck - 9} width={62} height={7.500} rx={3.700} fill="#DDEFEA" opacity={0.75} />
        <Path d={`M23 ${neck - 7}h30`} stroke="#fff" strokeWidth={1.600} strokeLinecap="round" />
        <Path d={glass} fill="none" stroke="#E9F6F2" strokeOpacity={0.62} strokeWidth={1.800} />
        <Path d={`M12 ${neck + 25}V${H - 18}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={3} strokeLinecap="round" />
        <Path d={`M17 ${neck + 13}q3-5 9-7`} stroke="#fff" strokeOpacity={0.8} strokeWidth={2.600} strokeLinecap="round" fill="none" />
        <Path d={`M89.500 ${neck + 30}V${H - 26}`} stroke="#fff" strokeOpacity={0.28} strokeWidth={1.800} strokeLinecap="round" />
        {/* The label, stuck round the front. */}
        <Path d={`M7 ${labelTop + 1.500}q43 5 86 0v${labelH}q-43 5-86 0z`} fill="#02120F" opacity={0.25} />
        <Path d={`M6.500 ${labelTop}q43.500 4 87 0v${labelH}q-43.500 4-87 0z`} fill="url(#cuiLabel)" />
        <Path d={`M10 ${labelTop + 4}q40 3 80 0v${labelH - 7}q-40 3-80 0z`} fill="none" stroke={pot.rest ? '#7A6A44' : base} strokeWidth={1.200} />
      </Art>
      {name.lines.map((line, n) => (
        <Words key={n} x={50} y={first + n * lead + 1.500} align="centre" w={96} face={face.hand} size={name.size} color="#2B2114">{line}</Words>
      ))}
      {tally ? <Words x={50} y={first + (name.lines.length - 1) * lead + 16.500} align="centre" w={90} face={face.over} size={Math.max(8.500, (7.500 * 100) / w)} spacing={0.5} color="#6B5526">{tally}</Words> : null}
    </Part>
  );
});

/** What is in a jar, rising from its floor to its line. */
function Filling({ clock, at, box, children }: { clock: Clock; at: number; box: Box; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, at, 900));
    return { opacity: k > 0 ? 1 : 0, transform: [{ scaleY: 0.02 + k * 0.98 }] };
  });
  return <Part box={box} pivot="bottom" style={style}>{children}</Part>;
}

/** Things scattered evenly over a tile without falling into rows, each with a turn of its own. */
const strew = (n: number, seed: number, size: number) => Array.from({ length: n }, (_, at) => [((at * 0.7549 + seed * 0.31) % 1) * size, ((at * 0.5698 + seed * 0.17) % 1) * size, ((at * 0.618) % 1) * 2 - 1] as const);
const DUST = strew(26, 3, 20);
const DUST_LIT = strew(16, 9, 20);
const BITS = strew(12, 14, 20);

/** How each sort of thing lies in its jar. */
function Lie({ id, grain, lit, dark }: { id: string; grain: Grain; lit: string; dark: string }) {
  const dots = (of: typeof DUST) => of.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h.01`).join('');
  return (
    <Pattern id={id} width={20} height={20} patternUnits="userSpaceOnUse">
      {grain === 'dust' ? (
        <>
          <Path d={dots(DUST)} stroke={dark} strokeOpacity={0.5} strokeWidth={1.100} strokeLinecap="round" />
          <Path d={dots(DUST_LIT)} stroke={lit} strokeOpacity={0.8} strokeWidth={1} strokeLinecap="round" />
        </>
      ) : grain === 'corns' ? (
        <>
          {[[4, 4], [11, 3], [18, 5], [7.5, 10], [14.5, 10.500], [1.500, 11], [4, 16.500], [11, 17], [18, 17]].map(([x, y]) => (
            <G key={`${x} ${y}`}>
              <Circle cx={x} cy={y} r={3.300} fill={dark} />
              <Circle cx={x - 0.300} cy={y - 0.400} r={2.600} fill={lit} opacity={0.55} />
              <Circle cx={x - 1} cy={y - 1.200} r={0.700} fill="#fff" opacity={0.55} />
            </G>
          ))}
        </>
      ) : (
        BITS.map(([x, y, turn], at) => {
          const spin = `rotate(${(turn * 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`;
          const color = at % 2 ? lit : dark;
          if (grain === 'seeds') return <Ellipse key={at} cx={x} cy={y} rx={2.700} ry={1.100} fill={color} opacity={0.75} transform={spin} />;
          if (grain === 'leaves') return <Path key={at} d={`M${(x - 3.6).toFixed(1)} ${y.toFixed(1)}q3.600-3 7.200 0-3.600 3-7.200 0z`} fill={color} opacity={0.75} transform={spin} />;
          return <Path key={at} d={`M${(x - 2).toFixed(1)} ${(y - 1.6).toFixed(1)}l4 .600-.600 2.600-3.200-.400z`} fill={color} opacity={0.8} transform={spin} />;
        })
      )}
    </Pattern>
  );
}

/** Measuring spoons on hooks under the rack, where there is wall to hang them on. */
function Spoons({ clock, y, size }: { clock: Clock; y: number; size: number }) {
  const spoons = [
    { x: 92, long: 74, r: 13 },
    { x: 134, long: 66, r: 11 },
    { x: 172, long: 58, r: 9 },
    { x: 206, long: 51, r: 7.500 },
  ];
  return (
    <>
      <Arrive clock={clock} kind="sway" at={0} pivot="top" box={[70 - 12 * (size - 1), y, 160 * size, 110 * size]}>
        <Part box={[70 - 12 * (size - 1), y, 160 * size, 110 * size]} view={[70, 0, 160, 110]}>
          <Art>
            <Defs>
              <LinearGradient id="cuiCopper" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFD9B4" />
                <Stop offset="0.45" stopColor="#D2814A" />
                <Stop offset="1" stopColor="#7E3E18" />
              </LinearGradient>
            </Defs>
            {spoons.map(({ x, long, r }) => (
              <G key={x}>
                <Path d={`M${x + 5} 14V${long - r + 6}`} stroke="#4A2A02" strokeOpacity={0.24} strokeWidth={5} strokeLinecap="round" />
                <Circle cx={x + 5} cy={long + 7} r={r} fill="#4A2A02" opacity={0.24} />
                <Path d={`M${x} 0v5q0 6-4 6`} stroke="#5B4310" strokeWidth={2} fill="none" strokeLinecap="round" />
                <Path d={`M${x} 13V${long - r}`} stroke="#8A4A20" strokeWidth={5.500} strokeLinecap="round" />
                <Path d={`M${x - 0.8} 13V${long - r}`} stroke="#E9A472" strokeWidth={2.600} strokeLinecap="round" />
                <Circle cx={x} cy={12.500} r={1.700} fill="#6A3A12" />
                <Circle cx={x} cy={long} r={r} fill="url(#cuiCopper)" />
                <Circle cx={x + 0.6} cy={long + 0.8} r={r * 0.78} fill="#8E4A22" />
                <Path d={`M${x + r * 0.62} ${long - r * 0.1}q0 ${r * 0.55} ${-r * 0.5} ${r * 0.66}`} stroke="#F3B98A" strokeWidth={1.500} fill="none" strokeLinecap="round" />
              </G>
            ))}
          </Art>
        </Part>
      </Arrive>
      {/* A string of chillies at the other end. */}
      <Arrive clock={clock} kind="sway" at={120} pivot="top" box={[342 - 80 * size, y, 80 * size, 110 * size]}>
        <Part box={[342 - 80 * size, y, 80 * size, 110 * size]} view={[262, 0, 80, 110]}>
          <Art>
            <Path d="M302 0v16" stroke="#EAD9A8" strokeWidth={2} />
            {[
              [302, 16, 34], [303, 18, -30], [301, 34, 40], [303, 36, -36], [302, 54, 28], [302, 56, -20], [302, 66, 3],
            ].map(([x, top, turn], at) => (
              <G key={at} transform={`translate(${x} ${top}) rotate(${turn})`}>
                <Path d="M-3 6q-3 18 3 34 1 2 2 0 5-18 2-34z" fill="#4A2A02" opacity={0.2} transform="translate(4 5)" />
                <Path d="M-4 5q-4 18 4 35 1 2 2 0 6-18 3-35z" fill={at % 2 ? '#B3231C' : '#D23A24'} />
                <Path d="M-1.500 9q-2 12 2 24" stroke="#FFB49A" strokeWidth={1.500} strokeLinecap="round" fill="none" opacity={0.8} />
                <Path d="M-5 6q1-5 5.500-5T6 6q-5 3-11 0z" fill="#4E7A32" />
                <Path d="M.5 2q-1-3 0-5" stroke="#4E7A32" strokeWidth={1.800} strokeLinecap="round" />
              </G>
            ))}
          </Art>
        </Part>
      </Arrive>
    </>
  );
}
