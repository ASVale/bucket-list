/**
 * The oldest and the newest of the films, series or books: a dressmaker's
 * tape measure unrolled down a tailor's cloth, marked in years instead of
 * inches. A swing ticket is pinned to it at each end, and the length between
 * them is written on the cloth in chalk.
 *
 * The tape is to scale: every mark on it is a year (or the same number of
 * years as its neighbour), so where a decade falls is where it was.
 *
 * How it copes with what a year can hold (see also the README):
 *  - ten years or a thousand: the marks are single years, fives, tens or
 *    hundreds, whichever can be told apart, and the numbers thin out with them;
 *  - a long title: up to four lines on its ticket, smaller, then cut;
 *  - a short phone: the scissors and thimble are put away and the tape is shorter.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Shade, Weave } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../tokens';

export const YEAR_SPAN_INK = ink.onDark;
const CLOTH = '#46304E';
const CLOTH_DARK = '#2C1C33';
const CHALK = '#F1EAF2';
const TAPE = '#F2C73D';
const PRINT = '#3A2A08';
const THREAD = '#7E1F3C';

export function YearSpan({ stat, place }: CardProps<'year-span'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3300);
  return <Cloth stage={stage} clock={clock} stat={stat} />;
}

/** Where the tape lies, and how wide it is. */
const TAPE_X = 34;
const TAPE_W = 56;
const TIP = 24;
const COIL = 34;

const Cloth = memo(function Cloth({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'year-span'> }) {
  const { topic, oldest, newest, years } = stat.data;
  const things = topic === 'book' ? 'books' : topic === 'film' ? 'films' : 'series';
  const over = stage.top + OVER;
  const tall = Math.max(0, Math.min(1, (stage.clear - 580) / 200));

  const labelTop = over + 17;
  const labelH = 58 + 8 * tall;
  const head = wrapToFit(stat.headline, face.italic, { width: 286, size: 34, least: 20, lines: 1 });

  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 24;
  const captionTop = captionBottom - captionOf(caption).height;

  const top = labelTop + labelH + 18 + 10 * tall;
  const end = captionTop - 20 - 10 * tall - COIL;
  const from = top + TIP + 12;
  const to = end - 14;
  const length = end - top;
  const marks = useMemo(() => marking(oldest.year, newest.year, from, to, top, end), [oldest.year, newest.year, from, to, top, end]);

  const open = useDerivedValue(() => {
    const k = span(clock.value, 350, 1500);
    return k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
  });

  const ticketH = 82 + 8 * tall;
  const firstY = from - 26;
  const lastY = to - ticketH + 26;
  const chalkTop = firstY + ticketH;
  const middle = lastY - chalkTop;
  const roomy = middle > 226;
  const figure = Math.min(sizeToFit(num(years), face.display, 176, 112, 40), Math.max(46, (roomy ? middle - 118 : middle - 44) * 0.86));
  const block = figure * 0.74 + 30;
  const figureBase = chalkTop + (roomy ? 26 : (middle - block) / 2) + figure * 0.74;
  const swing = usePoke('swing');
  const wob = usePoke('wob');
  const tools: Box = [146, figureBase + 42, 214, lastY - figureBase - 52];

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={CLOTH}
      grain={0.42}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="yspLight" cx="24%" cy="10%" r="100%">
              <Stop offset="0" stopColor="#8A6796" stopOpacity={0.62} />
              <Stop offset="0.5" stopColor="#5A3F64" stopOpacity={0.25} />
              <Stop offset="1" stopColor="#170C1C" stopOpacity={0.62} />
            </RadialGradient>
            <LinearGradient id="yspFold" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#150A1A" stopOpacity={0} />
              <Stop offset="0.48" stopColor="#150A1A" stopOpacity={0.34} />
              <Stop offset="0.54" stopColor="#B894C6" stopOpacity={0.22} />
              <Stop offset="1" stopColor="#B894C6" stopOpacity={0} />
            </LinearGradient>
            <Pattern id="yspStripe" width={27} height={7} patternUnits="userSpaceOnUse">
              <Path d="M13.500 .800v4.600" stroke="#D9C8E0" strokeOpacity={0.3} strokeWidth={1} strokeLinecap="round" />
            </Pattern>
            <Weave />
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#yspStripe)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#lapWeave)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#yspLight)" />
          <Path d={`M300 0h90L300 ${stage.h}h-110z`} fill="url(#yspFold)" opacity={0.7} />
          {stage.left > 40 ? <Path d={`M${-stage.left + 20} 0h110l60 ${stage.h}H${-stage.left + 40}z`} fill="url(#yspFold)" opacity={0.6} /> : null}
          {/* Tacking down one side: long loose stitches in white cotton. */}
          <Path d={`M17 0V${stage.h}`} stroke="#150A1A" strokeOpacity={0.5} strokeWidth={2.400} strokeDasharray="17 9" strokeDashoffset={-1.5} />
          <Path d={`M16 0V${stage.h}`} stroke="#F4EEDF" strokeOpacity={0.8} strokeWidth={1.700} strokeDasharray="17 9" strokeLinecap="round" />
        </Room>
      }>
      <Over y={over} color="#E6D6EA">{`The oldest and newest ${things}`}</Over>

      <Arrive clock={clock} kind="slap" at={60} box={[26, labelTop, 341, labelH]}>
        <WovenLabel y={labelTop} h={labelH} />
        <Words x={197.500} y={labelTop + labelH / 2 + head.size * 0.31 + 1} align="centre" w={320} face={face.italic} size={head.size} color="#fff">{head.lines[0]}</Words>
        <Words x={196.500} y={labelTop + labelH / 2 + head.size * 0.31} align="centre" w={320} face={face.italic} size={head.size} color={THREAD}>{head.lines[0]}</Words>
      </Arrive>

      <Unroll box={[TAPE_X - 10, top - 10, TAPE_W + 30, length + 10]} open={open}>
        <TapeStrip top={top} end={end} marks={marks} from={from} to={to} />
        {marks.numbers.map(({ year, y }) => (
          <Words key={year} x={TAPE_X + TAPE_W - 6} y={y + 4.600} align="right" w={40} face={face.poster} size={13} color={PRINT}>{String(year)}</Words>
        ))}
      </Unroll>
      <Coil open={open} y={end} far={length + 10} />

      {/* The length between them, in tailor's chalk. */}
      <Arrive clock={clock} kind="fade" at={1900} box={[96, chalkTop, 280, middle]}>
        <Art>
          <Path d={`M100 ${from + 1}q12 1 11 13V${(from + to) / 2 - 14}q0 13 13 14-13 1-13 14V${to - 14}q1 12-11 13`} stroke={CHALK} strokeOpacity={0.85} strokeWidth={2.600} fill="none" strokeLinecap="round" />
        </Art>
        <Words x={248} y={figureBase} align="centre" w={250} face={face.display} size={figure} color={CHALK}>{num(years)}</Words>
        <Words x={248} y={figureBase + 26} align="centre" w={230} face={face.hand} size={26} color={CHALK}>{`${years === 1 ? 'year' : 'years'} between them`}</Words>
        <Art box={[136, chalkTop, 230, Math.max(20, figureBase + 36 - chalkTop)]}>
          <Defs>
            <Pattern id="yspFleck" width={61} height={57} patternUnits="userSpaceOnUse">
              <Path d={FLECKS} stroke="#533A5C" strokeWidth={1.050} strokeLinecap="round" />
            </Pattern>
          </Defs>
          <Rect x={136} y={chalkTop} width={230} height={Math.max(20, figureBase + 36 - chalkTop)} fill="url(#yspFleck)" opacity={0.85} />
        </Art>
      </Arrive>

      {roomy ? (
        <Arrive clock={clock} kind="land" at={700} box={tools}>
          <Part box={tools} style={wob.style}>
            <Tools box={tools} />
          </Part>
        </Arrive>
      ) : null}

      <Arrive clock={clock} kind="slap" at={900} turn={-1.4} pivot={[TAPE_X + 28, from]} box={[112, firstY, 254, ticketH]}>
        <Part box={[112, firstY, 254, ticketH]} pivot={[TAPE_X + 28, from]} style={swing.style}>
          <Ticket y={firstY} h={ticketH} pin={from} thing={oldest} label="The oldest" tint="#7E1F3C" />
        </Part>
      </Arrive>
      <Arrive clock={clock} kind="slap" at={2150} turn={1.2} pivot={[TAPE_X + 28, to]} box={[112, lastY, 254, ticketH]}>
        <Ticket y={lastY} h={ticketH} pin={to} thing={newest} label="The newest" tint="#1F5A61" />
      </Arrive>

      <Arrive clock={clock} kind="rise" at={2450} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F6EEF8" soft="#D3C0DA" />
      </Arrive>
      <Poke box={[120, firstY, 240, ticketH]} onPoke={swing.poke} />
      {roomy ? <Poke box={tools} onPoke={wob.poke} /> : null}
    </Card>
  );
});

interface Marks {
  numbers: { year: number; y: number }[];
  long: string;
  middle: string;
  short: string;
}

/** Where the marks of the tape fall: a number where there is room for one, and as many marks between as can be told apart. */
function marking(oldest: number, newest: number, from: number, to: number, top: number, end: number): Marks {
  const per = (to - from) / Math.max(1, newest - oldest);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((many) => many * per >= 34) ?? 1000;
  const lead = step === 1 ? 1 : [1, 2, 5, 10, 20, 50, 100].find((many) => step % many === 0 && many * per >= 4.2) ?? step;
  const half = step % 2 === 0 && (step / 2) % lead === 0 ? step / 2 : 0;
  const numbers: Marks['numbers'] = [];
  let [long, middle, short] = ['', '', ''];
  const first = Math.ceil((oldest - (from - top - TIP - 3) / per) / lead) * lead;
  for (let year = first; ; year += lead) {
    const y = from + (year - oldest) * per;
    if (y > end - 2) break;
    const at = `M${TAPE_X} ${y.toFixed(1)}h`;
    if (year % step === 0) {
      long += `${at}17`;
      // Never under the red thread that marks one of the two years, nor the string that ties its ticket on.
      if (y - from > 24 && to - y > 22 && y < end - 8) numbers.push({ year, y });
    } else if (half && year % half === 0) middle += `${at}13`;
    else short += `${at}8`;
  }
  return { numbers, long, middle, short };
}

/** The tape itself, brass tip at the top. */
const TapeStrip = memo(function TapeStrip({ top, end, marks, from, to }: { top: number; end: number; marks: Marks; from: number; to: number }) {
  const h = end - top + 6;
  return (
    <Art>
      <Defs>
        <LinearGradient id="yspTape" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#D9A922" />
          <Stop offset="0.12" stopColor="#FADB6B" />
          <Stop offset="0.6" stopColor={TAPE} />
          <Stop offset="1" stopColor="#D09C1B" />
        </LinearGradient>
        <LinearGradient id="yspTip" x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor="#9B7424" />
          <Stop offset="0.3" stopColor="#FFF3C2" />
          <Stop offset="0.6" stopColor="#D8AE4C" />
          <Stop offset="1" stopColor="#7E5A14" />
        </LinearGradient>
      </Defs>
      <Path d={`M${TAPE_X + 4} ${top + 4}h${TAPE_W + 6}v${h}h-${TAPE_W + 6}z`} fill="#150A1A" opacity={0.26} />
      <Path d={`M${TAPE_X + 2} ${top + 2}h${TAPE_W + 2}v${h}h-${TAPE_W + 2}z`} fill="#150A1A" opacity={0.3} />
      <Rect x={TAPE_X} y={top} width={TAPE_W} height={h} fill="url(#yspTape)" />
      <Path d={`M${TAPE_X + 1.8} ${top + TIP}v${h}M${TAPE_X + TAPE_W - 1.8} ${top + TIP}v${h}`} stroke="#A87A10" strokeOpacity={0.6} strokeWidth={0.700} />
      <Path d={marks.short} stroke={PRINT} strokeWidth={0.900} />
      <Path d={marks.middle} stroke={PRINT} strokeWidth={1.100} />
      <Path d={marks.long} stroke={PRINT} strokeWidth={1.500} />
      {/* A red thread across it at each of the two years. */}
      <Path d={`M${TAPE_X} ${from}h${TAPE_W}M${TAPE_X} ${to}h${TAPE_W}`} stroke="#B3202F" strokeWidth={2.600} />
      <Path d={`M${TAPE_X} ${from - 0.7}h${TAPE_W}M${TAPE_X} ${to - 0.7}h${TAPE_W}`} stroke="#F08A7A" strokeWidth={0.700} strokeDasharray="3 2" />
      <Path d={`M${TAPE_X - 1} ${top + 3}q0-3 3-3h${TAPE_W - 4}q3 0 3 3v${TIP - 3}h-${TAPE_W + 2}z`} fill="url(#yspTip)" />
      <Path d={`M${TAPE_X - 1} ${top + TIP}h${TAPE_W + 2}`} stroke="#5E420C" strokeWidth={1.200} />
      <Circle cx={TAPE_X + TAPE_W / 2} cy={top + 10} r={4.600} fill="#6E4D10" />
      <Circle cx={TAPE_X + TAPE_W / 2} cy={top + 10.600} r={3.500} fill={CLOTH_DARK} />
      <Path d={`M${TAPE_X + 8} ${top + 18}h.01M${TAPE_X + TAPE_W - 8} ${top + 18}h.01`} stroke="#6E4D10" strokeWidth={3} strokeLinecap="round" />
    </Art>
  );
});

/** The rest of the tape, still rolled, which travels down ahead of what has been laid out. */
function Coil({ open, y, far }: { open: { value: number }; y: number; far: number }) {
  const { u } = useOrigin();
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - open.value) * far * u }] }));
  const [x, w] = [TAPE_X - 1.5, TAPE_W + 3];
  return (
    <Part box={[x - 6, y - 8, w + 22, COIL + 22]} style={style}>
      <Art>
        <Defs>
          <LinearGradient id="yspRoll" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#B98612" />
            <Stop offset="0.26" stopColor="#FFE78E" />
            <Stop offset="0.55" stopColor="#E9BC35" />
            <Stop offset="1" stopColor="#80590A" />
          </LinearGradient>
        </Defs>
        <Rect x={x + 5} y={y + 5} width={w + 6} height={COIL + 6} rx={7} fill="#150A1A" opacity={0.26} />
        <Rect x={x + 3} y={y + 3} width={w + 3} height={COIL + 2} rx={6} fill="#150A1A" opacity={0.32} />
        <Rect x={x} y={y - 4} width={w} height={COIL + 4} rx={3} fill="url(#yspRoll)" />
        <Path d={`M${x} ${y + 3}h8M${x} ${y + 9.5}h8M${x} ${y + 16}h14M${x} ${y + 22}h8M${x} ${y + 26.5}h8`} stroke={PRINT} strokeOpacity={0.75} strokeWidth={1} />
        <Path d={`M${x + 1} ${y + COIL - 6}h${w - 2}M${x + 1} ${y + COIL - 3}h${w - 2}`} stroke="#5E420C" strokeOpacity={0.55} strokeWidth={0.800} />
        <Path d={`M${x + 4} ${y + 5}h${w - 8}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.600} strokeLinecap="round" />
      </Art>
    </Part>
  );
}

/** A satin label sewn to the cloth, for the heading. */
const WovenLabel = memo(function WovenLabel({ y, h }: { y: number; h: number }) {
  return (
    <Art>
      <Defs>
        <LinearGradient id="yspSatin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFBF0" />
          <Stop offset="0.45" stopColor="#EFE3CB" />
          <Stop offset="0.6" stopColor="#FBF4E4" />
          <Stop offset="1" stopColor="#DCCBAA" />
        </LinearGradient>
        <Pattern id="yspRib" width={6} height={2.200} patternUnits="userSpaceOnUse">
          <Path d="M0 .500h6" stroke="#9C8256" strokeOpacity={0.24} strokeWidth={0.700} />
        </Pattern>
      </Defs>
      <Shade x={30} y={y} w={333} h={h} far={5} color="#150A1A" strength={0.5} />
      <Rect x={30} y={y} width={333} height={h} rx={1.500} fill="url(#yspSatin)" />
      <Rect x={30} y={y} width={333} height={h} rx={1.500} fill="url(#yspRib)" />
      <Path d={`M46 ${y + 6}h301M46 ${y + h - 6}h301`} stroke={THREAD} strokeOpacity={0.75} strokeWidth={1.300} />
      <Path d={`M42 ${y}v${h}M351 ${y}v${h}`} stroke="#8D7448" strokeOpacity={0.35} strokeWidth={0.800} />
      {/* Sewn down at both ends. */}
      <Path d={`M36 ${y + 4}v${h - 8}M357 ${y + 4}v${h - 8}`} stroke={THREAD} strokeWidth={1.900} strokeDasharray="5 3.600" strokeLinecap="round" />
    </Art>
  );
});

/** A swing ticket, tied with thread to a pin through the tape. */
function Ticket({ y, h, pin, thing, label, tint }: { y: number; h: number; pin: number; thing: { title: string; year: number }; label: string; tint: string }) {
  const x = 122;
  const w = 238;
  // The fewest lines that keep it a fair size, and never more than fit inside the printed border.
  const fitted = (lines: number, least: number) => wrapToFit(thing.title, face.bookItalic, { width: 114, size: Math.min(18, (h - 38) / (1.14 * lines)), least, lines });
  const whole = (lines: number, least: number) => {
    const tried = fitted(lines, least);
    return tried.lines.join(' ') === thing.title ? tried : null;
  };
  const title = whole(1, 15) ?? whole(2, 13.5) ?? whole(3, 11.5) ?? fitted(4, 9.5);
  const lead = title.size * 1.14;
  const block = 15 + title.lines.length * lead;
  const first = y + (h - block) / 2 + 8;
  const year = sizeToFit(String(thing.year), face.display, 76, 34, 20);
  const mid = y + h / 2;
  return (
    <>
      <Art box={[TAPE_X, y - 12, 340, h + 26]}>
        <Defs>
          <LinearGradient id="yspCard" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFDF6" />
            <Stop offset="1" stopColor="#E9DFCB" />
          </LinearGradient>
          <RadialGradient id="yspPin" cx="35%" cy="30%" r="80%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.4" stopColor="#F0E6EE" />
            <Stop offset="1" stopColor="#A08CA6" />
          </RadialGradient>
        </Defs>
        <Path d={`M${x + 5} ${y + 7}h${w}v${h}H${x + 5}l-9-10V${y + 17}z`} fill="#150A1A" opacity={0.24} />
        <Path d={`M${x + 3} ${y + 4}h${w}v${h}H${x + 3}l-9-10V${y + 14}z`} fill="#150A1A" opacity={0.26} />
        <Path d={`M${x + 4} ${y}h${w - 7}q3 0 3 3v${h - 6}q0 3-3 3H${x + 4}l-12-13V${y + 13}z`} fill="url(#yspCard)" />
        <Path d={`M${x + 24} ${y + 5.500}h${w - 30}v${h - 11}h-${w - 30}z`} fill="none" stroke={tint} strokeWidth={1.100} />
        <Path d={`M${x + 108} ${y + 14}v${h - 28}`} stroke={tint} strokeOpacity={0.5} strokeWidth={0.900} />
        <Circle cx={x + 8} cy={mid} r={7} fill={tint} />
        <Circle cx={x + 8} cy={mid} r={3.600} fill={CLOTH_DARK} />
        {/* The thread, round the pin and through the eyelet. */}
        <Path d={`M${TAPE_X + 30} ${pin + 3}Q${x - 26} ${mid + 14} ${x + 8} ${mid + 2}`} stroke="#150A1A" strokeOpacity={0.4} strokeWidth={2} fill="none" />
        <Path d={`M${TAPE_X + 28} ${pin}Q${x - 28} ${mid + 11} ${x + 8} ${mid}M${TAPE_X + 28} ${pin}Q${x - 20} ${mid - 15} ${x + 8} ${mid}`} stroke="#F4EEDF" strokeWidth={1.500} fill="none" />
        <Path d={`M${TAPE_X + 28} ${pin}l13 9`} stroke="#150A1A" strokeOpacity={0.35} strokeWidth={2.200} strokeLinecap="round" />
        <Circle cx={TAPE_X + 28} cy={pin} r={5.600} fill="url(#yspPin)" />
      </Art>
      <Words x={x + 66} y={mid + year * 0.36} align="centre" w={90} face={face.display} size={year} color={tint}>{String(thing.year)}</Words>
      <Words x={x + 113} y={first} w={118} face={face.over} size={9} spacing={1.5} color="#7A6A5C">{label.toUpperCase()}</Words>
      {title.lines.map((line, at) => (
        <Words key={at} x={x + 113} y={first + 6 + (at + 0.84) * lead} w={128} face={face.bookItalic} size={title.size} color="#2B1C2E">{line}</Words>
      ))}
    </>
  );
}

/** What else is on the table when there is room for it: shears, a thimble, a button or two and the chalk. */
const Tools = memo(function Tools({ box }: { box: Box }) {
  const [x, y, w, h] = box;
  const k = Math.min(w / 214, h / 120);
  return (
    <Part box={[x + (w - 214 * k) / 2, y + (h - 120 * k) / 2, 214 * k, 120 * k]} view={[0, 0, 214, 120]}>
      <Art>
        <Defs>
          <LinearGradient id="yspSteel" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FAFCFD" />
            <Stop offset="0.5" stopColor="#AEB8C0" />
            <Stop offset="1" stopColor="#6B7780" />
          </LinearGradient>
          <LinearGradient id="yspThimble" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#7C878E" />
            <Stop offset="0.3" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor="#6B7780" />
          </LinearGradient>
        </Defs>
        {/* Dressmaking shears, a little open. */}
        <G transform="rotate(-9 107 50)">
          <G fill="#150A1A" opacity={0.3} transform="translate(5 8)">
            <Path d="M88 38L206 40q-52 16-108 18zM88 56l116-26q-40-8-104 10z" />
          </G>
          <G fill="none" stroke="#150A1A" strokeOpacity={0.3} strokeWidth={10} transform="translate(5 8)">
            <Path d="M96 48Q74 34 58 28M96 46Q76 60 60 66" />
            <Ellipse cx={36} cy={22} rx={25} ry={14} transform="rotate(14 36 22)" />
            <Ellipse cx={34} cy={72} rx={30} ry={15} transform="rotate(-12 34 72)" />
          </G>
          <Path d="M92 57L204 27q-44-6-108 11z" fill="url(#yspSteel)" />
          <Path d="M96 55L204 27" stroke="#fff" strokeOpacity={0.9} strokeWidth={1.200} />
          <G fill="none" stroke="#1C1418" strokeWidth={10.500} strokeLinecap="round">
            <Path d="M100 47Q76 62 60 66" />
            <Ellipse cx={34} cy={72} rx={30} ry={15} transform="rotate(-12 34 72)" />
          </G>
          <Path d="M88 36L207 42q-54 17-112 17z" fill="url(#yspSteel)" />
          <Path d="M92 38L207 42" stroke="#59646C" strokeWidth={1} />
          <Path d="M98 56Q160 54 207 42" stroke="#fff" strokeWidth={1.400} fill="none" />
          <G fill="none" stroke="#2A1F25" strokeWidth={10.500} strokeLinecap="round">
            <Path d="M100 48Q76 34 58 28" />
            <Ellipse cx={36} cy={22} rx={25} ry={14} transform="rotate(14 36 22)" />
          </G>
          <Path d="M14 14q12-9 32-3M8 66q12-13 38-14M66 30q14 5 24 12" stroke="#fff" strokeOpacity={0.4} strokeWidth={2.200} fill="none" strokeLinecap="round" />
          <Circle cx={101} cy={47.500} r={6} fill="#5E6970" />
          <Circle cx={100.500} cy={47} r={4.800} fill="#E3E9EC" />
          <Path d="M97.500 49.500l6-5" stroke="#4C565D" strokeWidth={1.400} />
        </G>
        {/* A thimble. */}
        <Ellipse cx={166} cy={111} rx={21} ry={5} fill="#150A1A" opacity={0.4} />
        <Path d="M148 106l4-30q2-10 11-10t11 10l4 30q-15 6-30 0z" fill="url(#yspThimble)" />
        <Path d="M147 104q16 6 32 0v4q-16 6-32 0z" fill="#DCE3E7" />
        <Path d="M156 76h.01M162 76h.01M168 76h.01M155 82h.01M161 82h.01M167 82h.01M173 82h.01M154 88h.01M160 88h.01M166 88h.01M172 88h.01M153 94h.01M160 94h.01M167 94h.01M174 94h.01M159 71h.01M166 71h.01" stroke="#4C565D" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" />
        {/* Two buttons and the chalk that did the writing. */}
        <Circle cx={118} cy={105} r={10.500} fill="#150A1A" opacity={0.35} />
        <Circle cx={116} cy={102} r={10.500} fill="#1F6C70" />
        <Circle cx={116} cy={102} r={7.400} fill="none" stroke="#7CC0BF" strokeWidth={1.200} />
        <Path d="M113.500 99.500h.01M118.500 99.500h.01M113.500 104.500h.01M118.500 104.500h.01" stroke="#0A2A2C" strokeWidth={2.600} strokeLinecap="round" />
        <Circle cx={96} cy={92} r={8} fill="#150A1A" opacity={0.35} />
        <Circle cx={94} cy={90} r={8} fill="#C2486A" />
        <Circle cx={94} cy={90} r={5.500} fill="none" stroke="#F0A8BC" strokeWidth={1} />
        <Path d="M92 88h.01M96 88h.01M92 92h.01M96 92h.01" stroke="#4A0F22" strokeWidth={2} strokeLinecap="round" />
        <Path d="M190 80l20 6-8 20-19-9z" fill="#150A1A" opacity={0.35} transform="translate(3 4)" />
        <Path d="M190 80l20 6-8 20-19-9z" fill="#FBF7FC" />
        <Path d="M202 106l8-20 2 2-7 20z" fill="#C6B8CC" />
      </Art>
    </Part>
  );
});

const FLECKS = Array.from({ length: 330 }, (_, at) => `M${(((at * 0.7549 + wobble(at, 5) * 0.2 + 1) % 1) * 61).toFixed(1)} ${(((at * 0.5698 + wobble(at, 8) * 0.2 + 1) % 1) * 57).toFixed(1)}h.01`).join('');
