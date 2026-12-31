/**
 * The fullest day: the fridge door. The headline is in plastic letters, the
 * pad has the day written on it and everything done that day ticked off, and
 * each thing has left something behind under a magnet: a ticket stub, a beer
 * mat, a postcard, a recipe card.
 *
 * What is under a magnet follows what the list is about, and carries only the
 * thing's own title (and the day, where a ticket would have one).
 *
 * How it copes with what a day can hold (see also the README):
 *  - two things or three: down the right of the door, larger when there are
 *    two; a fourth and a fifth go under the pad, which shortens for them;
 *  - more than five: five under magnets, and the pad names as many as it has
 *    lines for, the last line being "and 4 more";
 *  - a long title: one line in pen, smaller, then cut short; two or three
 *    lines on what is under the magnet;
 *  - a short phone: the letters, the pad's lines and the things all shrink
 *    into the door that is left; the drawer stays under the caption.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { dateOfDay } from '@/core/rewards/calendar';
import { monthName, weekdayName } from '@/core/wrapped';
import type { ItemRef, StatOf } from '@/core/wrapped';
import { inWords } from '@/core/wrapped/words';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { emsOf, face, ink, sizeToFit, stuff, wobble, wrapToFit } from '../tokens';

import { Scene, topicsOf, type SceneTopic } from './scenes';

export const FULLEST_DAY_INK = ink.onLight;
const DOOR = '#E9E6DB';
const PEN = '#1F3F7A';
const RED = '#B3202F';
const DUST = '#3A3628';

interface Thing {
  ref: ItemRef;
  topic: SceneTopic;
}
interface Day {
  /** "Sat 14 March" for the pad, "14 MAR 2026" for a ticket. */
  penned: string;
  printed: string;
}

export function FullestDay({ stat, place, wrapped }: CardProps<'fullest-day'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3300);
  const things = useMemo(() => {
    const topicOf = topicsOf(wrapped);
    return stat.data.things.map((ref) => ({ ref, topic: topicOf(ref) }));
  }, [stat, wrapped]);
  return <Door stage={stage} clock={clock} stat={stat} things={things} />;
}

/** Plastic letters come in these, each with the colour of its side. */
const PLASTIC = [
  ['#D4432F', '#8F2417'],
  ['#E9B429', '#A77A0C'],
  ['#2E78B7', '#174B78'],
  ['#3C9A5F', '#1F6238'],
  ['#E27A2B', '#9C4A0E'],
  ['#C8417A', '#84204A'],
  ['#2A9D9A', '#126462'],
] as const;

const Door = memo(function Door({ stage, clock, stat, things }: { stage: Stage; clock: Clock; stat: StatOf<'fullest-day'>; things: Thing[] }) {
  const { year, month, day: date } = dateOfDay(stat.data.day);
  // 1 January 1970, day 0, was a Thursday.
  const weekday = weekdayName((((stat.data.day + 3) % 7) + 7) % 7);
  const day = useMemo<Day>(() => ({ penned: `${weekday.slice(0, 3)} ${date} ${monthName(month)}`, printed: `${date} ${monthName(month).slice(0, 3).toUpperCase()} ${year}` }), [weekday, date, month, year]);
  const tall = Math.max(0, Math.min(1, (stage.clear - 590) / 190));
  const over = stage.top + OVER;

  // The letters: the headline over two lines, each letter a little out of true.
  const size = 52 + 20 * tall;
  const letters = useMemo(() => {
    const words = stat.headline.toUpperCase();
    const { lines, size: at } = wrapToFit(words, face.poster, { width: 326, size, least: 30, lines: 2, spacing: 0.11 });
    let n = 0;
    return lines.flatMap((line, row) => {
      let x = 34;
      return [...line].flatMap((ch) => {
        const wide = emsOf(ch, face.poster) * at;
        const here = { ch, x: x + wide / 2, y: over + 22 + at * 0.74 + row * at * 0.98 + (wobble(n, 3) - 0.5) * 7, turn: (wobble(n, 5) - 0.5) * 13, size: at, colour: PLASTIC[(n * 3) % PLASTIC.length] };
        x += ch === ' ' ? at * 0.32 : wide + at * 0.12;
        if (ch === ' ') return [];
        n += 1;
        return [here];
      });
    });
  }, [stat.headline, size, over]);
  const lettersEnd = Math.max(...letters.map(({ y }) => y));

  const caption = { lead: stat.line };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const drawer = captionTop - 26;

  const top = lettersEnd + 16 + 12 * tall;
  const room = drawer - 12 - top;
  const plan = useMemo(() => {
    const pinned = things.slice(0, 5);
    const beside = pinned.length <= 2 ? pinned : pinned.slice(0, 3);
    const under = pinned.slice(3);
    const underH = under.length > 0 ? Math.min(132, room * 0.29) : 0;
    const padH = Math.min(room - (underH ? underH + 12 : 0), things.length <= 3 ? 330 : 400);
    const lines = Math.max(2, Math.floor((padH - 92) / 27));
    const shown = things.length <= lines ? things : things.slice(0, lines - 1);
    const more = things.length - shown.length;
    const count = shown.length + (more ? 1 : 0);
    // The last word under the list needs 70 of it: it goes in when the lines can still be a fair height.
    const foot = (padH - 92 - 70) / count >= 26;
    const pitch = Math.min(44, (padH - 92 - (foot ? 70 : 10)) / count);
    return { beside, under, underH, padH, shown, more, count, pitch, foot };
  }, [things, room]);
  const { beside, under, padH } = plan;
  // The pad sits high when there is door to spare, and the stubs run past it.
  const padTop = top + Math.max(0, room - padH - (plan.underH ? plan.underH + 12 : 0)) * 0.22;

  const slotH = room / beside.length;
  const all = things.length === 2 ? 'both,' : `all ${inWords(things.length)},`;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={DOOR}
      grain={0.3}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="fullDoor" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#D3D0C3" />
              <Stop offset="0.1" stopColor="#F3F1E9" />
              <Stop offset="0.72" stopColor="#EEEBE1" />
              <Stop offset="1" stopColor="#D2CEC0" />
            </LinearGradient>
            <LinearGradient id="fullSheen" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.55} />
              <Stop offset="0.4" stopColor="#fff" stopOpacity={0} />
              <Stop offset="1" stopColor="#4A4636" stopOpacity={0.18} />
            </LinearGradient>
            <LinearGradient id="fullChrome" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#7E858A" />
              <Stop offset="0.3" stopColor="#F6F8F8" />
              <Stop offset="0.56" stopColor="#B4BBBF" />
              <Stop offset="1" stopColor="#666D72" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#fullDoor)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#fullSheen)" />
          {/* Where the door ends and the drawer begins. */}
          <Rect x={-stage.left} y={drawer - 8} width={stage.span} height={8} fill={DUST} opacity={0.07} />
          <Rect x={-stage.left} y={drawer - 4} width={stage.span} height={4} fill={DUST} opacity={0.1} />
          <Rect x={-stage.left} y={drawer - 1.500} width={stage.span} height={1.500} fill="#fff" opacity={0.75} />
          <Rect x={-stage.left} y={drawer} width={stage.span} height={5} fill="#858171" />
          <Rect x={-stage.left} y={drawer + 5} width={stage.span} height={2} fill="#fff" opacity={0.85} />
          {/* The handle. */}
          <Rect x={17} y={padTop + padH * 0.2 + 6} width={13} height={padH * 0.72} rx={6.500} fill={DUST} opacity={0.14} />
          <Rect x={14.500} y={padTop + padH * 0.2 + 3} width={13} height={padH * 0.72} rx={6.500} fill={DUST} opacity={0.16} />
          <Rect x={11} y={padTop + padH * 0.2} width={12} height={padH * 0.72} rx={6} fill="url(#fullChrome)" stroke="#5B6166" strokeWidth={0.6} />
          <Path d={`M9 ${padTop + padH * 0.2 + 16}h16v9h-16zM9 ${padTop + padH * 0.92 - 25}h16v9h-16z`} fill="#9AA1A6" />
          <Path d={`M9 ${padTop + padH * 0.2 + 16.500}h16M9 ${padTop + padH * 0.92 - 24.500}h16`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
        </Room>
      }>
      {/* A label, punched out letter by letter. */}
      <Arrive clock={clock} kind="rise" at={80} turn={-1.2} box={[26, over - 21, 200, 32]}>
        <Art>
          <Defs>
            <LinearGradient id="fullTape" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#303034" />
              <Stop offset="0.5" stopColor="#161618" />
              <Stop offset="1" stopColor="#242427" />
            </LinearGradient>
          </Defs>
          <Rect x={31.500} y={over - 14.500} width={166} height={23} rx={1.500} fill={DUST} opacity={0.35} />
          <Rect x={30} y={over - 17} width={166} height={23} rx={1.500} fill="url(#fullTape)" />
          <Rect x={30} y={over - 17} width={166} height={1} fill="#fff" opacity={0.28} />
        </Art>
        <Words x={114} y={over - 1.200} align="centre" w={170} face={face.mono} size={12} spacing={2.4} color="#F6F4EC">THE FULLEST DAY</Words>
      </Arrive>

      {/* Dropped on in four handfuls, so the word fills in all over at once. */}
      {[0, 1, 2, 3].map((hand) => (
        <Arrive key={hand} clock={clock} kind="land" at={200 + hand * 130} box={[20, over + 8, 360, lettersEnd - over + 12]}>
          {letters.filter((_, at) => (at * 3 + (at >> 2)) % 4 === hand).map((letter, at) => (
            <Letter key={at} {...letter} />
          ))}
        </Arrive>
      ))}

      <Pad clock={clock} box={[45, padTop, 172, padH]} plan={plan} day={day} foot={plan.foot ? [all, 'in one day!'] : null} />

      {beside.map((thing, at) => (
        <Pinned key={at} clock={clock} at={1050 + at * 250} thing={thing} day={day} seed={at} cx={300 + [2, -3, 1][at]} cy={top + slotH * (at + 0.5) + (beside.length === 2 ? [6, -4][at] : 0)} room={[136, slotH - 12]} />
      ))}
      {under.map((thing, at) => (
        <Pinned key={at} clock={clock} at={1800 + at * 220} thing={thing} day={day} seed={at + 3} cx={under.length === 1 ? 134 : 82 + at * 98} cy={padTop + padH + 12 + plan.underH / 2} room={[under.length === 1 ? 132 : 98, plan.underH - 6]} />
      ))}

      <Arrive clock={clock} kind="rise" at={2700} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#24211A" soft="#4A4636" />
      </Arrive>
    </Card>
  );
});

/** One plastic letter: its shadow, its side, its face and the light along its top. */
const Letter = memo(function Letter({ ch, x, y, turn, size, colour }: { ch: string; x: number; y: number; turn: number; size: number; colour: readonly [string, string] }) {
  const k = size / 76;
  return (
    <Part box={[x - size / 2, y - size, size, size * 1.2]} style={{ transform: [{ rotate: `${turn}deg` }] }}>
      <Words x={x + 3.600 * k} y={y + 5.200 * k} align="centre" w={size * 2} face={face.poster} size={size} color={DUST} opacity={0.2}>{ch}</Words>
      <Words x={x + 2.500 * k} y={y + 3.600 * k} align="centre" w={size * 2} face={face.poster} size={size} color={DUST} opacity={0.24}>{ch}</Words>
      <Words x={x + 1.400 * k} y={y + 2 * k} align="centre" w={size * 2} face={face.poster} size={size} color={colour[1]}>{ch}</Words>
      <Words x={x - 0.900 * k} y={y - 1.200 * k} align="centre" w={size * 2} face={face.poster} size={size} color="#FFFFFF">{ch}</Words>
      <Words x={x} y={y} align="centre" w={size * 2} face={face.poster} size={size} color={colour[0]}>{ch}</Words>
    </Part>
  );
});

interface PadPlan {
  shown: Thing[];
  more: number;
  count: number;
  pitch: number;
}

/** The pad: the day, what was done on it, and a tick against each. */
const Pad = memo(function Pad({ clock, box: [x, y, w, h], plan, day, foot }: { clock: Clock; box: Box; plan: PadPlan; day: Day; foot: string[] | null }) {
  const { shown, more, count, pitch } = plan;
  const title = sizeToFit(day.penned, face.hand, w - 46, 27, 17);
  const first = y + 87;
  const pen = Math.min(31, pitch * 0.74);
  const rules = Array.from({ length: Math.floor((h - 92) / pitch) + 1 }, (_, at) => `M${x} ${first + 8 + at * pitch}h${w}`).join('');
  const lines = shown.map(({ ref }) => {
    const one = wrapToFit(ref.title, face.hand, { width: w - 46, size: pen, least: Math.min(pen, 14), lines: 1 });
    // A long one takes both halves of its line when the lines are tall enough.
    return one.size < 19 && pitch >= 34 && one.size < pen ? wrapToFit(ref.title, face.hand, { width: w - 44, size: Math.min(18, pitch * 0.44), least: 13.500, lines: 2 }) : one;
  });
  const base = (at: number) => first + 8 + (at + 1) * pitch - pitch * 0.2;
  const whole: Box = [x - 8, y - 8, w + 26, h + 26];
  const ticks: Box = [x + 2, first + 2, 32, count * pitch + 6];
  return (
    <Arrive clock={clock} kind="land" at={650} turn={-2.2} box={whole}>
      <Art>
        <Shade x={x + 1} y={y + 4} w={w} h={h} rx={2} far={9} color={DUST} strength={0.4} />
        <Rect x={x + 2} y={y + 4} width={w} height={h} rx={2} fill="#D9D4C2" />
        <Rect x={x + 1} y={y + 2} width={w} height={h} rx={2} fill="#EEEADC" />
        <Rect x={x} y={y} width={w} height={h} rx={2} fill="#FCFBF5" />
        <Rect x={x} y={y} width={w} height={42} rx={2} fill="#C8312F" />
        <Rect x={x} y={y + 38} width={w} height={4} fill="#A32322" />
        <Rect x={x} y={y} width={w} height={8} rx={2} fill="#1B1B1D" />
        <Rect x={x} y={y} width={w} height={1.500} fill="#fff" opacity={0.25} />
        <Path d={rules} stroke="#A9C4D6" strokeWidth={0.8} />
        <Path d={`M${x + 33} ${y + 42}v${h - 42}`} stroke="#E7A9A0" strokeWidth={0.8} />
        <Path d={`M${x + 38} ${first + 0.500}q36-5 66-.5t${Math.min(60, title * 2)}-2`} stroke={PEN} strokeWidth={1.600} fill="none" strokeLinecap="round" />
        {/* The bottom corner has begun to lift. */}
        <Path d={`M${x + w - 18} ${y + h}q4-8 1-12 9 2 17-5z`} fill="#F1EEE2" />
      </Art>
      <Words x={x + w / 2} y={y + 30} align="centre" w={w} face={face.poster} size={16.500} spacing={4.2} color="#FFF6E6">DON’T FORGET</Words>
      <Words x={x + 39} y={first - 6} w={w} face={face.hand} size={title} color={PEN}>{day.penned}</Words>
      {lines.map((line, at) => (
        <Part key={at} box={[x + 40, base(at) - pitch, w - 36, pitch]}>
          {line.lines.map((text, n) => (
            <Words key={n} x={x + 40} y={base(at) + (line.lines.length > 1 ? 3 - (1 - n) * line.size * 0.94 : 0)} w={w - 36} face={face.hand} size={line.size} color={PEN}>{text}</Words>
          ))}
        </Part>
      ))}
      {more ? <Words x={x + 40} y={base(shown.length)} w={w - 36} face={face.hand} size={pen} color={RED}>{`and ${inWords(more)} more`}</Words> : null}
      <Ticked clock={clock} box={ticks} count={count} pitch={pitch}>
        <Art>
          <Path
            d={Array.from({ length: count }, (_, at) => {
              const k = Math.min(1, pitch / 40);
              return `M${x + 8 + wobble(at, 2) * 2} ${base(at) - 9 * k}l${6 * k} ${9 * k} ${12 * k}-${(20 + wobble(at, 4) * 3) * k}`;
            }).join('')}
            stroke={RED}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Art>
      </Ticked>
      {foot ? (
        <Arrive clock={clock} kind="fade" at={2350} box={[x + 34, base(count) - 26, w - 30, 74]}>
          {foot.map((line, at) => (
            <Words key={at} x={x + 40} y={base(count) + 4 + at * 27} w={w - 34} face={face.hand} size={26} color={RED}>{line}</Words>
          ))}
          <Art>
            <Path d={`M${x + 40} ${base(count) + 38}q32-4 60-1t36-2M${x + 45} ${base(count) + 43}q28-3 48-1`} stroke={RED} strokeWidth={1.500} fill="none" strokeLinecap="round" />
          </Art>
        </Arrive>
      ) : null}
    </Arrive>
  );
});

/** The column of ticks, shown a line at a time: one strip, moved in steps. */
function Ticked({ clock, box, count, pitch, children }: { clock: Clock; box: Box; count: number; pitch: number; children: ReactNode }) {
  const { u } = useOrigin();
  const each = Math.min(300, 1200 / count);
  const far = box[3] * u;
  const step = (now: number) => {
    'worklet';
    const n = Math.floor(span(now, 1300, each * count) * count + 0.001);
    return n >= count ? 0 : far - n * pitch * u;
  };
  const outer = useAnimatedStyle(() => ({ transform: [{ translateY: -step(clock.value) }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ translateY: step(clock.value) }] }));
  return (
    <Part box={box} clip style={outer}>
      <Part box={box} style={inner}>
        {children}
      </Part>
    </Part>
  );
}

/** What each sort of list leaves on the fridge, and the size it is drawn at. */
const LEFT: Record<SceneTopic, { w: number; h: number; Drawn: (props: Drawing) => ReactNode }> = {
  film: { w: 134, h: 74, Drawn: Stub },
  series: { w: 104, h: 122, Drawn: Snap },
  ground: { w: 134, h: 74, Drawn: Stub },
  pub: { w: 116, h: 116, Drawn: Mat },
  country: { w: 136, h: 96, Drawn: Postcard },
  walk: { w: 104, h: 122, Drawn: Snap },
  swim: { w: 104, h: 122, Drawn: Snap },
  recipe: { w: 132, h: 96, Drawn: RecipeCard },
  restaurant: { w: 88, h: 126, Drawn: Bill },
  book: { w: 84, h: 118, Drawn: Paperback },
  album: { w: 108, h: 108, Drawn: Sleeve },
  diy: { w: 80, h: 122, Drawn: Swatch },
  gift: { w: 134, h: 70, Drawn: GiftTag },
  other: { w: 104, h: 106, Drawn: Sticky },
};
const MAGNETS = ['#2E78B7', '#E9B429', '#D4432F', '#3C9A5F', '#2B2B2E'];
const LEANS = [5.500, -6.500, 3.500, -4, 5];

interface Drawing {
  thing: Thing;
  day: Day;
  seed: number;
}

/** One thing under its magnet: it lands, and swings on the magnet when poked. */
function Pinned({ clock, at, thing, day, seed, cx, cy, room }: { clock: Clock; at: number; thing: Thing; day: Day; seed: number; cx: number; cy: number; room: readonly [number, number] }) {
  const swing = usePoke('swing');
  const { w, h, Drawn } = LEFT[thing.topic];
  const k = Math.min(1.16, room[0] / w, room[1] / (h + 8));
  const box: Box = [cx - (w / 2 + 14) * k, cy - (h / 2 + 14) * k, (w + 28) * k, (h + 34) * k];
  return (
    <>
      <Arrive clock={clock} kind="land" at={at} turn={LEANS[seed]} box={box}>
        <Part box={box} view={[-14, -14, w + 28, h + 34]} pivot={[w / 2, 5]} style={swing.style}>
          <Drawn thing={thing} day={day} seed={seed} />
          <Art box={[w / 2 - 16, -15, 36, 38]}>
            <Defs>
              <RadialGradient id="fullMagnet" cx="34%" cy="28%" r="80%">
                <Stop offset="0" stopColor="#fff" stopOpacity={0.7} />
                <Stop offset="0.4" stopColor="#fff" stopOpacity={0} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.34} />
              </RadialGradient>
            </Defs>
            <Circle cx={w / 2 + 3} cy={4} r={11} fill="#000" opacity={0.14} />
            <Circle cx={w / 2 + 1.800} cy={2} r={10.500} fill="#000" opacity={0.22} />
            <Circle cx={w / 2} cy={-1} r={9.500} fill={MAGNETS[seed]} />
            <Circle cx={w / 2} cy={-1} r={9.500} fill="url(#fullMagnet)" />
          </Art>
        </Part>
      </Arrive>
      <Poke box={[cx - (w / 2) * k, cy - (h / 2) * k, w * k, h * k]} onPoke={swing.poke} />
    </>
  );
}

const small = (text: string, width: number, size: number, spacing = 0.2) => wrapToFit(text.toUpperCase(), face.over, { width, size, least: size * 0.8, lines: 1, spacing });

/** A cinema ticket, or a claret and blue one for a match. */
function Stub({ thing, day }: Drawing) {
  const match = thing.topic === 'ground';
  const [paper, line, title] = match ? ['#C9DEE9', '#7A1F2B', '#4A141C'] : ['#F3E2B8', '#A3162A', '#1D2C4A'];
  const name = wrapToFit(thing.ref.title.toUpperCase(), face.display, { width: 78, size: 17.500, least: 8.500, lines: 2, single: 12, spacing: 0.03 });
  const two = name.lines.length > 1;
  const edge = (dx: number, dy: number) => `M${dx} ${dy}h134v27a8 8 0 0 0 0 16v31H${dx}V${dy + 43}a8 8 0 0 0 0-16z`;
  return (
    <>
      <Art>
        <Path d={edge(4, 7)} fill={DUST} opacity={0.13} />
        <Path d={edge(2, 4)} fill={DUST} opacity={0.2} />
        <Path d={edge(0, 0)} fill={paper} />
        <Path d="M0 0h134v2H0z" fill="#fff" opacity={0.5} />
        <Path d="M6 6h122v15q-16 14 0 28v19H6V49q16-14 0-28z" fill="none" stroke={line} strokeWidth={1} />
        <Path d="M33 7v60" stroke={line} strokeWidth={1} strokeDasharray="2.4 2.6" />
        {match ? <Path d="M23 25l7 3v8q0 6-7 9.500-7-3.500-7-9.500v-8z" fill={line} opacity={0.9} /> : null}
        {match ? <Path d="M20 31h6M20 36h6" stroke={paper} strokeWidth={2} /> : <Path d="M23 27l2.500 5.400 5.800.6-4.400 3.900 1.300 5.800L23 39.700l-5.200 3 1.300-5.800-4.400-3.900 5.800-.6z" fill={line} opacity={0.85} />}
      </Art>
      <Words x={80.500} y={24} align="centre" w={110} face={face.poster} size={8.500} spacing={2.700} color={line}>ADMIT ONE</Words>
      {name.lines.map((text, at) => (
        <Words key={at} x={77} y={two ? 36 + at * name.size * 1.05 : 36 + name.size * 0.42} align="centre" w={104} face={face.display} size={name.size} spacing={name.size * 0.03} color={title}>{text}</Words>
      ))}
      <Words x={80} y={61.500} align="centre" w={104} face={face.mono} size={7} spacing={0.900} color="#4A4636">{day.printed}</Words>
    </>
  );
}

/** A beer mat with the pub's name across it. */
function Mat({ thing }: Drawing) {
  const name = wrapToFit(thing.ref.title.toUpperCase(), face.display, { width: 82, size: 20, least: 8, lines: 3, single: 14, spacing: 0.02 });
  const n = name.lines.length;
  const lead = name.size * 1.06;
  const first = 58 - ((n - 1) * lead) / 2 + name.size * 0.36;
  return (
    <>
      <Art>
        <Circle cx={63} cy={66} r={58} fill={DUST} opacity={0.12} />
        <Circle cx={61} cy={62.500} r={58} fill={DUST} opacity={0.2} />
        <Circle cx={59} cy={60} r={58} fill="#C2AD7E" />
        <Circle cx={58} cy={58} r={58} fill={stuff.card} />
        <Circle cx={58} cy={58} r={50} fill="none" stroke={stuff.bottle} strokeWidth={4} />
        <Circle cx={58} cy={58} r={44.500} fill="none" stroke={stuff.bottle} strokeWidth={0.900} />
        <Path d="M36 30h14M66 30h14M36 86h14M66 86h14" stroke={stuff.bottle} strokeWidth={1} />
        <Path d="M58 25l5 5-5 5-5-5zM58 81l5 5-5 5-5-5z" fill="#B57A00" />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={`a${at}`} x={59} y={first + at * lead + 1} align="centre" w={110} face={face.display} size={name.size} spacing={name.size * 0.02} color="#D9B25A">{text}</Words>
      ))}
      {name.lines.map((text, at) => (
        <Words key={at} x={58} y={first + at * lead} align="centre" w={110} face={face.display} size={name.size} spacing={name.size * 0.02} color={stuff.matRed}>{text}</Words>
      ))}
    </>
  );
}

/** A postcard, picture side out, with the name across it in fat letters. */
function Postcard({ thing, seed }: Drawing) {
  const { size: name, lines } = wrapToFit(thing.ref.title.toUpperCase(), face.poster, { width: 114, size: 34, least: 11, lines: 3, single: 22, spacing: 0.04 });
  const first = 63 + name * 0.36 - ((lines.length - 1) * name * 1.04) / 2;
  return (
    <>
      <Art>
        <Rect x={4} y={7} width={136} height={96} rx={2} fill={DUST} opacity={0.13} />
        <Rect x={2} y={4} width={136} height={96} rx={2} fill={DUST} opacity={0.2} />
        <Rect width={136} height={96} rx={2} fill="#FBF8EE" />
      </Art>
      <Scene topic="swim" printing={seed + 1} box={[5, 5, 126, 86]} />
      <Art>
        <Rect x={5} y={5} width={126} height={86} fill="#0E2A38" opacity={0.18} />
        <Path d="M5 5h60L40 91H5z" fill="#fff" opacity={0.1} />
      </Art>
      <Words x={68} y={34} align="centre" w={136} face={face.italic} size={13} color="#FFF8E2">Greetings from</Words>
      {[true, false].map((under) =>
        lines.map((text, at) => (
          <Words key={`${under}${at}`} x={under ? 69.500 : 68} y={first + at * name * 1.04 + (under ? 1.800 : 0)} align="centre" w={150} face={face.poster} size={name} spacing={name * 0.04} color={under ? '#7A1F2B' : '#FFE9A8'}>{text}</Words>
        )),
      )}
    </>
  );
}

/** A small square print with a white edge, and the name in pen. */
function Snap({ thing, seed }: Drawing) {
  const name = wrapToFit(thing.ref.title, face.hand, { width: 92, size: 17, least: 10, lines: 2, single: 12.500 });
  const two = name.lines.length > 1;
  return (
    <>
      <Art>
        <Rect x={4} y={7} width={104} height={122} rx={2} fill={DUST} opacity={0.13} />
        <Rect x={2} y={4} width={104} height={122} rx={2} fill={DUST} opacity={0.2} />
        <Rect width={104} height={122} rx={2} fill="#FDFCF6" />
      </Art>
      <Scene topic={thing.topic} printing={seed} box={[7, 7, 90, 84]} />
      <Art>
        <Rect x={7} y={7} width={90} height={84} fill="none" stroke="#2A2118" strokeOpacity={0.28} strokeWidth={0.600} />
        <Path d="M7 7h46L30 91H7z" fill="#fff" opacity={0.12} />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={52} y={(two ? 103 : 110) + at * name.size * 0.92} align="centre" w={104} face={face.hand} size={name.size} color="#24211A">{text}</Words>
      ))}
    </>
  );
}

/** A recipe card, splashed. */
function RecipeCard({ thing }: Drawing) {
  const name = wrapToFit(thing.ref.title, face.hand, { width: 112, size: 21, least: 13, lines: 2, single: 16 });
  const two = name.lines.length > 1;
  return (
    <>
      <Art>
        <Rect x={4} y={7} width={132} height={96} rx={3} fill={DUST} opacity={0.13} />
        <Rect x={2} y={4} width={132} height={96} rx={3} fill={DUST} opacity={0.2} />
        <Rect width={132} height={96} rx={3} fill="#FDFAEE" />
        <Path d="M0 24h132" stroke="#D4432F" strokeWidth={1.300} />
        <Path d="M0 40h132M0 52h132M0 64h132M0 76h132M0 88h132" stroke="#9DB4C0" strokeWidth={0.600} />
        <Path d="M12 73h42M12 85h58M80 73h38M80 85h26" stroke={PEN} strokeWidth={1.300} strokeLinecap="round" strokeDasharray="9 3 14 3 6 3" opacity={0.55} />
        <Circle cx={112} cy={62} r={9} fill="#C4561D" opacity={0.22} />
        <Circle cx={112} cy={62} r={8} fill="none" stroke="#C4561D" strokeOpacity={0.4} strokeWidth={1.200} />
        <Circle cx={123} cy={71} r={2.400} fill="#C4561D" opacity={0.3} />
        <Path d="M10 16q-3-6 3-7 5-4 9 0 6 1 3 7v4H10z" fill="none" stroke="#D4432F" strokeWidth={1.200} />
      </Art>
      <Words x={124} y={20.500} align="right" w={100} face={face.over} size={8} spacing={1.900} color="#D4432F">FROM THE KITCHEN</Words>
      {name.lines.map((text, at) => (
        <Words key={at} x={11} y={(two ? 41 : 51) + at * name.size * 0.950} w={122} face={face.hand} size={name.size} color={PEN}>{text}</Words>
      ))}
    </>
  );
}

/** The bill from a restaurant, off the till roll. */
function Bill({ thing, day }: Drawing) {
  const name = wrapToFit(thing.ref.title.toUpperCase(), face.display, { width: 74, size: 14, least: 8.500, lines: 3, single: 11 });
  const n = name.lines.length;
  const teeth = (y: number) => `V${y}${Array.from({ length: 11 }, () => 'l-4 4-4-4').join('')}V0z`;
  const under = 24 + n * name.size * 1.1;
  return (
    <>
      <Art>
        <Path d={`M4 7h88${teeth(127)}`} fill={DUST} opacity={0.13} transform="translate(0 2)" />
        <Path d={`M0 0h88${teeth(122)}`} fill={DUST} opacity={0.2} transform="translate(2 4)" />
        <Path d={`M0 0h88${teeth(122)}`} fill="#FCFAF2" />
        <Path d={`M8 ${under}h72M8 ${under + 40}h72`} stroke="#4A4636" strokeWidth={0.800} strokeDasharray="2 2" />
        <Path d={`M10 ${under + 10}h30M10 ${under + 19}h38M10 ${under + 28}h24M66 ${under + 10}h12M66 ${under + 19}h12M66 ${under + 28}h12`} stroke="#6B6654" strokeWidth={2.400} opacity={0.5} />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={44} y={28 + at * name.size * 1.1} align="centre" w={88} face={face.display} size={name.size} color="#24211A">{text}</Words>
      ))}
      <Words x={44} y={Math.min(118, under + 51)} align="centre" w={88} face={face.mono} size={6.800} spacing={0.600} color="#4A4636">{day.printed}</Words>
      <Words x={44} y={under + 31} align="centre" w={88} face={face.poster} size={19} spacing={2.500} turn={-13} color={RED} opacity={0.62}>PAID</Words>
    </>
  );
}

/** A paperback in miniature: a magnet the shape of the book. */
function Paperback({ thing, seed }: Drawing) {
  const [cloth, band] = [['#2F5D50', '#F1E3BE'], ['#C4561D', '#FBF3DF'], ['#2E4A7A', '#F6E6B8'], ['#7A1F2B', '#F1E3BE'], ['#1D6F78', '#FBF3DF']][seed];
  const name = wrapToFit(thing.ref.title, face.book, { width: 62, size: 15, least: 7.500, lines: 4, single: 13 });
  const n = name.lines.length;
  const lead = name.size * 1.08;
  return (
    <>
      <Art>
        <Rect x={5} y={7} width={84} height={118} rx={2} fill={DUST} opacity={0.13} />
        <Rect x={3} y={4} width={84} height={118} rx={2} fill={DUST} opacity={0.22} />
        <Path d="M82 2l4 2v112l-4 2z" fill="#EFE7D0" />
        <Path d="M83.500 4v113" stroke="#B9AD8C" strokeWidth={0.600} />
        <Rect width={82} height={118} rx={1.500} fill={cloth} />
        <Rect x={9} y={30} width={66} height={52} fill={band} />
        <Rect x={11} y={32} width={62} height={48} fill="none" stroke={cloth} strokeWidth={0.800} />
        <Path d="M42 91q-9-5-16-3v15q8-2 16 3 8-5 16-3V88q-7-2-16 3zM42 91v15" fill="none" stroke={band} strokeWidth={1.300} strokeLinejoin="round" />
        <Rect width={6} height={118} fill="#000" opacity={0.2} />
        <Path d="M7.500 0v118" stroke="#fff" strokeOpacity={0.25} strokeWidth={0.800} />
        <Path d="M14 17h54M14 20h54" stroke={band} strokeWidth={0.900} />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={42} y={56 - ((n - 1) * lead) / 2 + name.size * 0.34 + at * lead} align="centre" w={74} face={face.book} size={name.size} color={cloth}>{text}</Words>
      ))}
    </>
  );
}

/** A record in its sleeve, half slid out. */
function Sleeve({ thing, seed }: Drawing) {
  const name = wrapToFit(thing.ref.title.toUpperCase(), face.poster, { width: 82, size: 19, least: 9, lines: 3, spacing: 0.05 });
  const [ground, ring, words] = [['#E27A2B', '#F6D58A', '#3A1710'], ['#2A6F82', '#F2D7A0', '#FFF5DC'], ['#B4435E', '#F6C9B0', '#FFF5DC'], ['#E9B429', '#D4432F', '#2B2010'], ['#3C6B50', '#E6D9A8', '#FFF5DC']][seed];
  return (
    <>
      <Art>
        <Circle cx={70} cy={56} r={48} fill={DUST} opacity={0.2} />
        <Circle cx={67} cy={54} r={48} fill="#17171A" />
        <Circle cx={67} cy={54} r={42} fill="none" stroke="#3C3C41" strokeWidth={0.800} />
        <Circle cx={67} cy={54} r={36} fill="none" stroke="#3C3C41" strokeWidth={0.800} />
        <Rect x={3} y={4} width={98} height={108} rx={1.500} fill={DUST} opacity={0.2} />
        <Rect width={98} height={108} rx={1.500} fill={ground} />
        <Circle cx={49} cy={82} r={44} fill={ring} opacity={0.9} />
        <Circle cx={49} cy={82} r={33} fill={ground} />
        <Circle cx={49} cy={82} r={23} fill={ring} opacity={0.9} />
        <Circle cx={49} cy={82} r={12} fill={ground} />
        <Rect width={98} height={52} fill={ground} opacity={0.88} />
        <Rect x={0.500} y={0.500} width={97} height={107} rx={1.500} fill="none" stroke="#fff" strokeOpacity={0.35} />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={8} y={18 + name.size * 0.500 + at * name.size} w={96} face={face.poster} size={name.size} spacing={name.size * 0.05} color={words}>{text}</Words>
      ))}
    </>
  );
}

/** A paint card with a chip torn off, for something mended or made. */
function Swatch({ thing, seed }: Drawing) {
  const name = wrapToFit(thing.ref.title, face.hand, { width: 68, size: 16, least: 10, lines: 3 });
  const paint = [['#2E78B7', '#5C9BCD', '#97C1E0'], ['#3C7F6B', '#6BA592', '#A7CDBF'], ['#D07A2B', '#E3A05E', '#F2C99B'], ['#A33B52', '#C56E80', '#E3AAB4'], ['#C99A1E', '#DFBB58', '#F1DA9C']][seed];
  return (
    <>
      <Art>
        <Rect x={4} y={7} width={80} height={122} rx={2} fill={DUST} opacity={0.13} />
        <Rect x={2} y={4} width={80} height={122} rx={2} fill={DUST} opacity={0.2} />
        <Rect width={80} height={122} rx={2} fill="#FDFCF7" />
        {paint.map((colour, at) => (
          <Rect key={at} x={5} y={5 + at * 22} width={70} height={21} fill={colour} />
        ))}
        <Path d="M5 26h70M5 48h70" stroke="#FDFCF7" strokeWidth={1.600} strokeDasharray="3 2.4" />
        <Path d="M46 70h29v-8q-5 3-8 0t-8 1-7-1-6 2z" fill="#FDFCF7" />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={40} y={84 + (3 - name.lines.length) * name.size * 0.45 + at * name.size * 0.950} align="centre" w={80} face={face.hand} size={name.size} color="#24211A">{text}</Words>
      ))}
    </>
  );
}

/** The tag off a present. */
function GiftTag({ thing }: Drawing) {
  const name = wrapToFit(thing.ref.title, face.hand, { width: 88, size: 20, least: 11, lines: 2, single: 15 });
  const two = name.lines.length > 1;
  const shape = (dx: number, dy: number) => `M${dx} ${dy + 17}l17-17h117v70H${dx + 17}l-17-17z`;
  return (
    <>
      <Art>
        <Path d={shape(4, 7)} fill={DUST} opacity={0.13} />
        <Path d={shape(2, 4)} fill={DUST} opacity={0.2} />
        <Path d={shape(0, 0)} fill={stuff.manila} />
        <Path d="M17 0h117v1.600H17z" fill="#fff" opacity={0.45} />
        <Path d="M22 6h106v58H22l-13-13V19z" fill="none" stroke="#B4433A" strokeWidth={0.900} />
        <Circle cx={15} cy={35} r={6} fill="#B4433A" />
        <Circle cx={15} cy={35} r={2.600} fill={DOOR} />
        <Path d="M15 35q-14-2-20 8" stroke="#D4432F" strokeWidth={2} fill="none" />
        <Path d="M32 48h88" stroke="#7A5A2A" strokeWidth={0.700} strokeDasharray="1.600 2" />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={77} y={(two ? 29 : 42) + at * name.size * 0.900} align="centre" w={110} face={face.hand} size={name.size} color={stuff.manilaInk}>{text}</Words>
      ))}
    </>
  );
}

/** A plain yellow note, for a list that could be of anything. */
function Sticky({ thing }: Drawing) {
  const name = wrapToFit(thing.ref.title, face.hand, { width: 84, size: 22, least: 12, lines: 3 });
  const n = name.lines.length;
  const list = small(thing.ref.listTitle, 84, 7.500, 0.14);
  return (
    <>
      <Art>
        <Path d="M4 8h104v96q-12 12-30 8H8z" fill={DUST} opacity={0.13} />
        <Path d="M2 4h104v98q-14 12-32 8H4z" fill={DUST} opacity={0.18} />
        <Path d="M0 0h104v92L90 106H0z" fill="#F8E27A" />
        <Path d="M0 0h104v20H0z" fill="#EFD560" opacity={0.7} />
        <Path d="M104 92L90 106q3-9 1-13 6 2 13-1z" fill="#D9BE48" />
      </Art>
      {name.lines.map((text, at) => (
        <Words key={at} x={52} y={55 - ((n - 1) * name.size) / 2 + name.size * 0.34 + at * name.size} align="centre" w={104} face={face.hand} size={name.size} color="#33300F">{text}</Words>
      ))}
      <Words x={48} y={98} align="centre" w={92} face={face.over} size={list.size} spacing={list.size * 0.14} color="#7A6A1E">{list.lines[0]}</Words>
    </>
  );
}
