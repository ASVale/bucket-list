/**
 * The longest quiet spell, and what ended it: a pair of walking boots in the
 * cupboard under the stairs. The days are chalked up on the boards behind
 * them in fives, one stroke to a day; then the boots stamp, the dust comes
 * off, the cobweb gives way and the spider is left holding the thread. A poke
 * makes them stamp again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - four weeks or most of a year: the chalk marks are as large as there is
 *    room for and get smaller together, and there is always one for every day;
 *  - a long title in the headline: three lines, smaller, then an ellipsis;
 *  - a short phone: the boots shrink first, then the chalk.
 */
import { memo, useMemo } from 'react';
import { interpolate, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num, type StatOf } from '@/core/wrapped';

import { Pool } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wobble, wrapToFit } from '../tokens';

export const COMEBACK_INK = ink.onDark;
const WALL = '#4B4740';
const CHALK = '#F1EDE0';
const ARRIVAL = 3600;
/** When the boots come down. */
const STAMP = 2050;

/** A bundle of five in chalk, at its full size. */
const GATE = { w: 41, h: 34, row: 44 };
/** The boots' own drawing, stood on y = 0. */
const BOOTS: Box = [-34, -168, 300, 186];

interface Marks {
  s: number;
  rows: { d: string; soft: string; y: number }[];
  height: number;
}

/** Every day as a stroke, in bundles of five, as large as will fit in `room`. */
function chalked(days: number, width: number, room: number): Marks {
  const gates = Math.ceil(days / 5);
  let s = 1.42;
  const columns = (at: number) => Math.floor((width + 8 * at) / (GATE.w * at));
  while (s > 0.4 && Math.ceil(gates / columns(s)) * GATE.row * s > room) s -= 0.02;
  const across = columns(s);
  const count = Math.ceil(gates / across);
  const rows = Array.from({ length: count }, (_, row) => {
    const [d, soft]: [string[], string[]] = [[], []];
    for (let gate = row * across; gate < Math.min(gates, (row + 1) * across); gate++) {
      const x = (gate - row * across) * GATE.w * s;
      const here = Math.min(5, days - gate * 5);
      for (let n = 0; n < here; n++) {
        const j = (k: number) => (wobble(gate * 5 + n, k) - 0.5) * 3 * s;
        const line =
          n < 4
            ? `M${(x + (3 + n * 7.6) * s + j(1)).toFixed(1)} ${(2 * s + j(2)).toFixed(1)}q${j(3).toFixed(1)} ${(16 * s).toFixed(1)} ${j(4).toFixed(1)} ${((GATE.h - 3) * s).toFixed(1)}`
            : `M${(x - 3 * s).toFixed(1)} ${((GATE.h - 7) * s + j(1)).toFixed(1)}q${(16 * s).toFixed(1)} ${(-9 * s + j(2)).toFixed(1)} ${(33 * s).toFixed(1)} ${(-19 * s + j(3)).toFixed(1)}`;
        d.push(line);
        if (n % 2 === 0) soft.push(line);
      }
    }
    return { d: d.join(''), soft: soft.join(''), y: row * GATE.row * s };
  });
  return { s, rows, height: count * GATE.row * s };
}

export function Comeback({ stat, place }: CardProps<'comeback'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Cupboard stage={stage} clock={clock} stat={stat} />;
}

const Cupboard = memo(function Cupboard({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'comeback'> }) {
  const { days } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const title = wrapToFit(stat.headline, face.hand, { width: 333, size: 41, least: 25, lines: 3, single: 33 });
  const leading = title.size * 0.94;
  const head = over + 14 + title.size * 0.72;
  const marksTop = head + (title.lines.length - 1) * leading + 26;
  const stand = captionTop - 34;
  const skirting = stand - 34;
  // What is between the headline and the floor is the chalk's and the boots'.
  const room = stand - marksTop - 34;
  const k = Math.max(0.72, Math.min(1.22, (room - 96) / 168));
  const marks = useMemo(() => chalked(days, 330, Math.max(56, Math.min(176, room - 168 * k))), [days, room, k]);
  // On a tall phone the chalk comes down a little towards the boots.
  const chalkTop = marksTop + Math.max(0, room - marks.height - 30 - 168 * k) * 0.22;
  const label = chalkTop + marks.height + 20;
  const boots: Box = [196 - 116 * k + BOOTS[0] * k, stand + BOOTS[1] * k, BOOTS[2] * k, BOOTS[3] * k];
  const each = Math.min(260, 1300 / marks.rows.length);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.28}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="bootsWall" x1="0" y1="0" x2="1" y2="0.25">
              <Stop offset="0" stopColor="#35322D" />
              <Stop offset="0.55" stopColor="#565149" />
              <Stop offset="1" stopColor="#6D665A" />
            </LinearGradient>
            <Pattern id="bootsBoards" width={327.5} height={900} patternUnits="userSpaceOnUse">
              <Path d="M.8 0v900M66.300 0v900M131.800 0v900M197.300 0v900M262.800 0v900" stroke="#161310" strokeOpacity={0.7} strokeWidth={1.6} />
              <Path d="M2.500 0v900M68 0v900M133.500 0v900M199 0v900M264.500 0v900" stroke="#fff" strokeOpacity={0.1} strokeWidth={1.2} />
              <Path d="M18 0q4 160 -1 330t3 570M41 0q-5 200 2 410t-3 490M84 0q6 240 0 440t2 460M112 0q-7 160 0 380t-2 520M150 0q-3 210 3 400t-4 500M181 0q5 190 -2 420t3 480M215 0q-4 170 3 300t-5 600M246 0q3 260 -4 460t4 440M283 0q5 130 -2 350t3 550M309 0q-4 250 2 430t-3 470" stroke="#1D1A15" strokeOpacity={0.17} strokeWidth={1.1} fill="none" />
              <Path d="M30 296q6 11 0 23q-6 -12 0 -23M31 290q11 17 0 35M29 290q-11 17 0 35M165 132q6 11 0 23q-6 -12 0 -23M166 126q11 17 0 35M164 126q-11 17 0 35M231 452q6 11 0 23q-6 -12 0 -23M232 446q11 17 0 35M230 446q-11 17 0 35" stroke="#1D1A15" strokeOpacity={0.3} strokeWidth={1} fill="none" />
            </Pattern>
            <Pattern id="bootsTiles" width={78} height={44} patternUnits="userSpaceOnUse" x={0} y={skirting + 14}>
              <Rect width={78} height={44} fill="#6F3B2A" />
              <Rect x={0.8} y={0.8} width={37.4} height={20.4} fill="#7E4431" />
              <Rect x={39.8} y={22.8} width={37.4} height={20.4} fill="#7A412F" />
              <Rect x={39.8} y={0.8} width={37.4} height={20.4} fill="#5A2F24" />
              <Rect x={0.8} y={22.8} width={37.4} height={20.4} fill="#5E3226" />
              <Path d="M0 0h78M0 22h78M0 0v44M39 0v44" stroke="#2A1610" strokeWidth={1.4} />
            </Pattern>
            <LinearGradient id="bootsFloor" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#120A07" stopOpacity={0.1} />
              <Stop offset="0.45" stopColor="#120A07" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#120A07" stopOpacity={0.8} />
            </LinearGradient>
            <LinearGradient id="bootsBeam" x1="1" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFE2A8" stopOpacity={0.34} />
              <Stop offset="1" stopColor="#FFE2A8" stopOpacity={0.04} />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#bootsWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#bootsBoards)" />
          <Rect x={-stage.left} y={skirting - 14} width={stage.span} height={30} fill="#2C2823" />
          <Rect x={-stage.left} y={skirting - 14} width={stage.span} height={1.6} fill="#8B8272" opacity={0.7} />
          <Rect x={-stage.left} y={skirting - 6} width={stage.span} height={1.200} fill="#000" opacity={0.4} />
          <Rect x={-stage.left} y={skirting + 14} width={stage.span} height={stage.h - skirting} fill="url(#bootsTiles)" />
          <Rect x={-stage.left} y={skirting + 14} width={stage.span} height={stage.h - skirting} fill="url(#bootsFloor)" />
          {/* The door has been opened: a wedge of the hall light, with the dust hanging in it. */}
          <Path d={`M${stage.span - stage.left} ${marksTop - 80}L${stage.span - stage.left} ${stand + 14}L60 ${stand + 30}L96 ${skirting + 14}z`} fill="url(#bootsBeam)" />
          <Path d={`M${stage.span - stage.left} ${marksTop + 10}L${stage.span - stage.left} ${stand + 2}L120 ${stand + 22}L150 ${skirting + 14}z`} fill="url(#bootsBeam)" opacity={0.7} />
          {Array.from({ length: 34 }, (_, n) => (
            <Circle key={n} cx={150 + wobble(n, 2) * 240} cy={stand - 20 - wobble(n, 3) * 190} r={0.5 + wobble(n, 5) * 0.9} fill="#FFE9BE" opacity={0.2 + wobble(n, 7) * 0.4} />
          ))}
        </Room>
      }>
      <Over y={over} color="#E2B870">In the cupboard under the stairs</Over>
      {title.lines.map((line, n) => (
        <Words key={n} x={30} y={head + n * leading} w={345} face={face.hand} size={title.size} color={CHALK} opacity={0.95}>{line}</Words>
      ))}

      {marks.rows.map((row, n) => (
        <Tally key={n} clock={clock} from={420 + n * each} ms={each} box={[30, chalkTop + row.y - 3, 340, GATE.row * marks.s]} row={row} s={marks.s} />
      ))}
      <Arrive clock={clock} kind="fade" at={1750} box={[30, label - 26, 200, 36]}>
        <Words x={31} y={label} w={200} face={face.hand} size={24} color="#F4C95D">{`${num(days)} days`}</Words>
      </Arrive>

      <Boots box={boots} clock={clock} />

      <Arrive clock={clock} kind="rise" at={2600} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F6EDDA" soft="#CDBCA4" />
      </Arrive>
    </Card>
  );
});

/** A row of the days, chalked up from the left. */
const Tally = memo(function Tally({ clock, from, ms, box, row, s }: { clock: Clock; from: number; ms: number; box: Box; row: Marks['rows'][number]; s: number }) {
  const open = useDerivedValue(() => span(clock.value, from, ms));
  return (
    <Unroll box={box} open={open} grow="right">
      <Part box={box} view={[-5, -3, box[2], box[3]]}>
        <Art>
          <Path d={row.d} stroke={CHALK} strokeWidth={Math.max(1.5, 2.9 * s)} strokeLinecap="round" fill="none" opacity={0.86} />
          <Path d={row.d} stroke="#4B4740" strokeWidth={Math.max(0.7, 1.1 * s)} strokeDasharray="1.2 4.6 0.8 6.4" fill="none" opacity={0.6} />
          <Path d={row.soft} stroke={CHALK} strokeWidth={5 * s} strokeLinecap="round" fill="none" opacity={0.1} />
        </Art>
      </Part>
    </Unroll>
  );
});

const UPPER = 'M3 -13C-1 -38 7 -66 3 -110Q30 -121 62 -112C63 -92 68 -78 80 -65C96 -53 122 -52 139 -41C152 -33 157 -24 157 -13z';
const TONGUE = 'M44 -111C48 -128 58 -134 77 -128C76 -112 82 -88 98 -66L70 -62z';
const SOLE = 'M-3 -15H158Q163 -15 162 -7L161 0H150L148 -3.500H138L136 0H124L122 -3.500H112L110 0H98L96 -3.500H86L84 0H62L58 -5H46L44 0H34L32 -3.500H22L20 0H-1Q-5 -7 -3 -15z';

/** One boot, side on, facing right. */
function Boot({ far }: { far?: boolean }) {
  const eyelets: [number, number][] = [[57, -104], [59.5, -93], [63.5, -82.500], [69.5, -73], [77.5, -64.500]];
  return (
    <G>
      <Path d={TONGUE} fill={far ? '#6B3A1C' : '#8C4F28'} />
      <Path d="M50 -120q8 -8 22 -5" stroke="#E7B07A" strokeOpacity={0.5} strokeWidth={1.4} fill="none" />
      <Path d={UPPER} fill={far ? 'url(#bootsLeatherFar)' : 'url(#bootsLeather)'} />
      {/* The heel piece and the toe cap, each with its double row of stitches. */}
      <Path d="M2 -58C22 -56 34 -38 35 -13H3C0 -32 1 -44 2 -58z" fill="#5A2C12" opacity={0.5} />
      <Path d="M3.500 -61C25 -58 37 -39 38 -14" stroke="#F0C48E" strokeOpacity={0.75} strokeWidth={0.9} strokeDasharray="2.4 1.6" fill="none" />
      <Path d="M157 -13C157 -24 152 -33 139 -41C131 -46 123 -48.500 114 -50C107 -38 108 -24 111 -13z" fill="#5A2C12" opacity={0.36} />
      <Path d="M112 -51C104 -38 105 -24 108 -14" stroke="#F0C48E" strokeOpacity={0.75} strokeWidth={0.9} strokeDasharray="2.4 1.6" fill="none" />
      {/* The padded collar. */}
      <Path d="M3 -110Q30 -121 62 -112L62.500 -101Q32 -110 4.500 -99z" fill={far ? '#3E2010' : '#4E2813'} />
      <Path d="M4.500 -104.500Q30 -115 62 -106.500" stroke="#000" strokeOpacity={0.35} strokeWidth={1} fill="none" />
      <Path d="M4 -96Q31 -107 60 -98" stroke="#F0C48E" strokeOpacity={0.6} strokeWidth={0.9} strokeDasharray="2.4 1.6" fill="none" />
      {/* The facing the laces go through. */}
      <Path d="M50 -100C52 -84 60 -66 76 -54" stroke="#F0C48E" strokeOpacity={0.7} strokeWidth={0.9} strokeDasharray="2.4 1.6" fill="none" />
      {/* Creases across the instep, and the shine on the toe and the heel. */}
      <Path d="M70 -58q8 6 7 16M80 -57q8 5 8 13M34 -92q10 10 6 24" stroke="#3A1A08" strokeOpacity={0.4} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      <Path d="M121 -41Q138 -38 146 -27" stroke="#FFE3BC" strokeOpacity={far ? 0.25 : 0.75} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <Path d="M12 -90Q15 -72 11.500 -64" stroke="#FFE3BC" strokeOpacity={far ? 0.2 : 0.5} strokeWidth={4} strokeLinecap="round" fill="none" />
      {/* Laces, in red. */}
      {eyelets.map(([x, y], n) => (
        <G key={n}>
          <Circle cx={x} cy={y} r={2.5} fill="#8C661C" />
          <Circle cx={x - 0.4} cy={y - 0.4} r={1.6} fill="#F6E6A8" />
          <Path d={`M${x} ${y}q8 -5 ${12 + n} -2.500`} stroke="#5E1410" strokeWidth={4} strokeLinecap="round" fill="none" />
          <Path d={`M${x} ${y}q8 -5.500 ${12 + n} -3`} stroke="#C8322A" strokeWidth={2.6} strokeLinecap="round" fill="none" />
        </G>
      ))}
      <Path d="M70 -106q-22 -9 -25 4q2 11 25 -2q14 -16 24 -7q5 11 -22 8M69 -104q-7 12 -5 24M71 -104q11 7 12 20" stroke="#5E1410" strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M70 -106.500q-22 -9 -25 4q2 11 25 -2q14 -16 24 -7q5 11 -22 8M69 -104.500q-7 12 -5 24M71 -104.500q11 7 12 20" stroke="#D43B31" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d={SOLE} fill="#1B1512" />
      <Path d="M-3 -15H158Q162.500 -15 162 -10H-4z" fill="#40332A" />
      <Path d="M-1 -13H159" stroke="#EFD9B0" strokeWidth={1.1} strokeDasharray="3 2" />
    </G>
  );
}

const SPIDER: Box = [234, -158, 30, 100];

/** The pair, under their dust until they come down. */
const Boots = memo(function Boots({ box, clock }: { box: Box; clock: Clock }) {
  const hop = usePoke('hop');
  const { u } = useOrigin();
  const scale = (box[2] / BOOTS[2]) * u;
  const stamp = useAnimatedStyle(() => {
    const k = span(clock.value, STAMP - 330, 560);
    return { transform: [{ translateY: interpolate(k, [0, 0.35, 0.6, 0.78, 1], [0, -26, 0, -5, 0]) * scale }, { rotate: `${interpolate(k, [0, 0.35, 0.6, 1], [0, -5, 0, 0])}deg` }] };
  });
  const dust = useAnimatedStyle(() => ({ opacity: 1 - span(clock.value, STAMP, 420) }));
  // The web lets go of the boots, and falls back towards the stick it was tied to.
  const web = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, STAMP - 60, 520));
    return { opacity: 1 - span(clock.value, STAMP + 160, 360), transform: [{ rotate: `${-k * 38}deg` }, { scaleX: 1 - k * 0.45 }] };
  });
  const rags = useAnimatedStyle(() => ({ opacity: span(clock.value, STAMP + 260, 300) }));
  const spider = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, STAMP + 120, 900));
    return { transform: [{ translateY: (1 - k) * -46 * scale }, { rotate: `${Math.sin(k * 9) * (1 - k) * 14}deg` }] };
  });
  const cloud = useAnimatedStyle(() => {
    const k = span(clock.value, STAMP, 1150);
    return { opacity: k === 0 ? 0 : interpolate(k, [0, 0.12, 1], [0, 0.75, 0]), transform: [{ scale: 0.55 + easeOut(k) * 0.62 }] };
  });

  return (
    <Part box={box} view={BOOTS}>
      <Art box={[-60, -196, 350, 220]}>
        <Defs>
          <LinearGradient id="bootsStick" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#3E2612" />
            <Stop offset="0.4" stopColor="#A9743F" />
            <Stop offset="1" stopColor="#4A2C14" />
          </LinearGradient>
          <RadialGradient id="bootsTin" cx="35%" cy="25%" r="90%">
            <Stop offset="0" stopColor="#D65A45" />
            <Stop offset="1" stopColor="#7C1F18" />
          </RadialGradient>
        </Defs>
        {/* A thumbstick leaning in the corner. */}
        <Path d="M254 -6L272 -196" stroke="#0E0A07" strokeOpacity={0.35} strokeWidth={9} strokeLinecap="round" transform="translate(7 5)" />
        <Path d="M248 -4L266 -196" stroke="url(#bootsStick)" strokeWidth={7} strokeLinecap="round" />
        <Path d="M247.500 -4L249 -20" stroke="#B7BDC1" strokeWidth={7.6} />
        <Path d="M252 -60l4 -3M256 -108l3.500 -2M251 -150l0 0" stroke="#2A170A" strokeWidth={2} strokeLinecap="round" />
        {/* The shadow of the pair on the tiles. */}
        <Pool cx={112} cy={0} rx={122} ry={9} strength={0.8} />
        <Ellipse cx={92} cy={2} rx={92} ry={5} fill="#000" opacity={0.45} />
      </Art>

      <Part box={BOOTS} pivot={[60, 0]} style={hop.style}>
        <Part box={BOOTS} pivot={[60, 0]} style={stamp}>
          <Art box={[-60, -196, 350, 220]}>
            <Defs>
              <LinearGradient id="bootsLeather" x1="0" y1="0" x2="0.7" y2="1">
                <Stop offset="0" stopColor="#D08A4C" />
                <Stop offset="0.5" stopColor="#A9622E" />
                <Stop offset="1" stopColor="#6E3816" />
              </LinearGradient>
              <LinearGradient id="bootsLeatherFar" x1="0" y1="0" x2="0.7" y2="1">
                <Stop offset="0" stopColor="#8A552B" />
                <Stop offset="1" stopColor="#4B2510" />
              </LinearGradient>
            </Defs>
            <G transform="translate(56 -9) scale(0.97)">
              <Boot far />
            </G>
            <Boot />
          </Art>
          <Part box={BOOTS} style={dust}>
            <Art box={[-60, -196, 350, 220]}>
              <G transform="translate(56 -9) scale(0.97)">
                <Path d={UPPER} fill="#A49A8A" opacity={0.62} />
                <Path d={TONGUE} fill="#A49A8A" opacity={0.62} />
              </G>
              <Path d={TONGUE} fill="#B4AA99" opacity={0.6} />
              <Path d={UPPER} fill="#B4AA99" opacity={0.62} />
              <Path d="M-3 -15H158Q163 -15 162 -7L161 0H-1Q-5 -7 -3 -15z" fill="#B4AA99" opacity={0.45} />
              <Path d="M118 -50Q138 -44 150 -30M4 -112Q30 -122 60 -113" stroke="#DDD5C6" strokeOpacity={0.7} strokeWidth={5} strokeLinecap="round" fill="none" />
              {Array.from({ length: 40 }, (_, n) => (
                <Circle key={n} cx={6 + wobble(n, 2) * 140} cy={-18 - wobble(n, 3) * (n % 3 ? 30 : 84)} r={0.7 + wobble(n, 6)} fill="#EDE6D8" opacity={0.6} />
              ))}
            </Art>
          </Part>
        </Part>
      </Part>

      {/* The cobweb, slung from the stick to the collar and the toe. */}
      <Part box={[120, -190, 146, 180]} pivot={[263, -168]} style={web}>
        <Art>
          <Web />
        </Art>
      </Part>
      <Part box={[214, -190, 60, 130]} style={rags}>
        <Art>
          <Path d="M263 -168q-14 22 -9 44M261 -150q-11 12 -17 34M259 -132q-5 14 -4 28M256 -146q-6 3 -9 1M254 -130q-5 4 -8 2" stroke="#EFEADB" strokeOpacity={0.6} strokeWidth={0.9} fill="none" strokeLinecap="round" />
        </Art>
      </Part>
      <Part box={SPIDER} pivot="top" style={spider}>
        <Art>
          <Path d="M249 -158V-86" stroke="#EFEADB" strokeOpacity={0.75} strokeWidth={0.8} />
          <Path d="M249 -80l-9 -7l-3 5M249 -78l-10 -1l-2 6M249 -76l-8 5v6M249 -80l9 -7l3 5M249 -78l10 -1l2 6M249 -76l8 5v6" stroke="#17120E" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Ellipse cx={249} cy={-80} rx={4.6} ry={5.6} fill="#17120E" />
          <Circle cx={249} cy={-73.500} r={3.2} fill="#17120E" />
          <Path d="M247.500 -83q1.500 -2 3.500 -1" stroke="#fff" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" fill="none" />
        </Art>
      </Part>
      <Part box={[-40, -70, 290, 90]} pivot={[105, 0]} style={cloud}>
        <Art>
          <Defs>
            <RadialGradient id="bootsPuff" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#EDE4D2" stopOpacity={0.85} />
              <Stop offset="0.55" stopColor="#DDD2BE" stopOpacity={0.45} />
              <Stop offset="1" stopColor="#CFC4B0" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {PUFFS.map(([cx, cy, r], n) => (
            <Circle key={n} cx={cx} cy={cy} r={r * 1.7} fill="url(#bootsPuff)" />
          ))}
        </Art>
      </Part>
      <Poke box={[-6, -132, 226, 132]} onPoke={hop.poke} />
    </Part>
  );
});

const PUFFS: [number, number, number][] = [[-14, -6, 20], [8, -18, 17], [40, -4, 18], [84, -8, 16], [128, -5, 19], [168, -14, 18], [206, -8, 21], [226, -22, 13], [-26, -24, 12], [186, -34, 11]];

/** Seven spokes from the corner of the stick, and the rings slung between them. */
function Web() {
  const hub = [226, -122] as const;
  const ends: [number, number][] = [[263, -168], [262, -128], [257, -76], [212, -44], [160, -58], [138, -104], [150, -128], [212, -176]];
  const ring = (k: number) =>
    ends
      .map(([x, y], n) => {
        const [px, py] = [hub[0] + (x - hub[0]) * k, hub[1] + (y - hub[1]) * k];
        const [nx, ny] = ends[(n + 1) % ends.length];
        const [qx, qy] = [hub[0] + (nx - hub[0]) * k, hub[1] + (ny - hub[1]) * k];
        const [cx, cy] = [(px + qx) / 2 + (hub[0] - (px + qx) / 2) * 0.22, (py + qy) / 2 + (hub[1] - (py + qy) / 2) * 0.22];
        return `M${px.toFixed(1)} ${py.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${qx.toFixed(1)} ${qy.toFixed(1)}`;
      })
      .join('');
  return (
    <>
      <Path d={ends.map(([x, y]) => `M${hub[0]} ${hub[1]}L${x} ${y}`).join('')} stroke="#F3EEE1" strokeOpacity={0.75} strokeWidth={0.9} />
      <Path d={[0.16, 0.3, 0.44, 0.58, 0.72, 0.86].map(ring).join('')} stroke="#F3EEE1" strokeOpacity={0.6} strokeWidth={0.7} fill="none" />
    </>
  );
}
