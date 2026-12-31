/**
 * The lists begun this year: paper boats, launched one after another from a
 * jetty on to a pond. Each has its list's name on its sail, cut from whatever
 * paper was to hand, and on its hull the name of whoever ticked the first
 * thing on it. Poke a boat and it rocks.
 *
 * Whether a starter is named, and as what, is read off the engine's words
 * (see `saying.tsx`). A boat whose starter is not named has a plain hull:
 * nothing marks it out as missing anything.
 *
 * How it copes with what a group can hold (see also the README):
 *  - one list: one great boat;
 *  - two or three sail one behind another, four to six in pairs; past six the
 *    last boat says how many more;
 *  - a long list name takes three lines on its sail, shrinks, then is cut; a
 *    long person's name shrinks to the hull;
 *  - a short phone: smaller boats, closer together.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped/words';

import { Art, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../../tokens';
import { Foot, footOf, lettered } from './saying';

export const BEGUN_INK = ink.onDark;
const WATER = '#23858C';
const ARRIVAL = 3400;
/** The most boats on the pond. */
const FLEET = 6;

/** A boat in its own points: its box, and where its hull meets the water. */
const BOAT = { w: 200, h: 196, line: 172 };

interface Launched {
  sail: string;
  hull: string;
}

/** The name on each sail, and on each hull whoever the engine says began it. */
export function launchedOf({ headline, spoken, data }: Pick<GroupStatOf<'begun'>, 'headline' | 'spoken' | 'data'>): Launched[] {
  const { lists } = data;
  if (lists.length === 1) {
    const [{ cast }] = lists;
    const tail = ` got ${cast.listTitle} going`;
    return [{ sail: cast.listTitle, hull: headline.endsWith(tail) ? lettered(headline.slice(0, -tail.length)) : '' }];
  }
  return lists.map(({ cast, first }) => {
    const said = `${cast.listTitle}, begun by `;
    const name = first.by && spoken.includes(`${said}${first.by.name}`) ? first.by.name : spoken.includes(`${said}you.`) ? 'You' : '';
    return { sail: cast.listTitle, hull: name };
  });
}

export function Begun({ stat, place }: GroupCardProps<'begun'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Pond stage={stage} clock={clock} stat={stat} />;
}

/** Where each boat lies: the middle of its waterline, and its size, for a stretch of water from `top` to `foot`. */
function moorings(n: number, top: number, foot: number): { x: number; y: number; k: number }[] {
  const high = foot - top;
  const rows = n <= 3 ? n : Math.ceil(n / 2);
  const each = high / rows;
  const wide = n === 1 ? 1.62 : n === 2 ? 1.14 : n === 3 ? 0.98 : 0.86;
  // A sail may stand a little way up the water of the row behind it.
  const k = Math.min(wide, (each * (rows > 1 ? 1.1 : 1)) / BOAT.h);
  return Array.from({ length: n }, (_, at) => {
    const row = n <= 3 ? at : Math.floor(at / 2);
    const y = top + (row + 1) * each - (BOAT.h - BOAT.line) * k - Math.max(0, each - BOAT.h * k) * 0.42;
    if (n === 1) return { x: 196, y, k };
    if (n <= 3) return { x: at % 2 ? 252 : 138, y, k };
    const alone = n % 2 === 1 && at === n - 1;
    return { x: alone ? 200 : at % 2 ? 292 : 104, y: y + (at % 2 ? 10 : -8), k };
  });
}

const Pond = memo(function Pond({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'begun'> }) {
  const caption = { ...sentences(stat.line), size: 17 };
  const captionBottom = stage.bottom - 16;
  const captionTop = captionBottom - footOf(caption).height;
  const jetty = captionTop - 24;
  const over = stage.top + OVER;
  const tight = stage.clear < 690;
  const title = useMemo(() => wrapToFit(stat.headline, face.italic, { width: 336, size: tight ? 34 : 42, least: 22, lines: 3 }), [stat.headline, tight]);
  const leading = title.size * 1.06;
  const titleFoot = over + 14 + title.lines.length * leading;
  const boats = useMemo(() => {
    const all = launchedOf(stat);
    const shown = all.length > FLEET ? [...all.slice(0, FLEET - 1), { sail: `and ${num(all.length - FLEET + 1)} more`, hull: '' }] : all;
    const at = moorings(shown.length, titleFoot + 18, jetty - 12);
    return shown.map((one, n) => ({ ...one, ...at[n] }));
  }, [stat, titleFoot, jetty]);
  const left = -stage.left;
  const right = left + stage.span;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WATER} grain={0.12} wall={<Water stage={stage} jetty={jetty} words={titleFoot} left={left} right={right} />}>
      <Over y={over} color="#BDEBE0">Launched this year</Over>
      {title.lines.map((line, n) => (
        <Words key={n} x={29} y={over + 10 + (n + 0.88) * leading} face={face.italic} size={title.size} spacing={-0.4} color="#FFFBEA">
          {line}
        </Words>
      ))}
      {boats.map((boat, at) => (
        <Boat key={at} boat={boat} at={at} clock={clock} from={jetty} start={250 + at * Math.min(420, 1500 / boats.length)} />
      ))}
      <Art box={[left, jetty - 120, stage.span, stage.h - jetty + 120]}>
        <Jetty y={jetty} bottom={stage.h} left={left} right={right} />
      </Art>
      <Arrive clock={clock} kind="rise" at={2300} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#33261A" soft="#5E4E3C" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** A lily pad: a round leaf with a slot cut in it, seen at a slant. */
const pad = (x: number, y: number, r: number, turn: number) => {
  const at = (a: number, q = r) => `${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q * 0.42)}`;
  return `M${at(turn, r * 0.12)}L${at(turn + 0.22)}A${f(r)} ${f(r * 0.42)} 0 1 1 ${at(turn - 0.22)}z`;
};

/** The pond on a bright afternoon: the light on it, the ripples, and the lilies along its edges. */
const Water = memo(function Water({ stage, jetty, words, left, right }: { stage: Stage; jetty: number; words: number; left: number; right: number }) {
  const { ripples, glints, pads, veins, shades } = useMemo(() => {
    const made = { ripples: '', glints: '', pads: '', veins: '', shades: '' };
    for (let n = 0; n < Math.round(stage.span / 4.6); n++) {
      const y = 10 + wobble(n, 11) * (jetty - 10);
      const deep = y / jetty;
      const x = left + wobble(n, 12) * stage.span;
      const long = (10 + wobble(n, 13) * 30) * (0.5 + deep * 0.8);
      // None through the lettering.
      if (y > 60 && y < words + 14 && x + long > 16 && x < 356) continue;
      const wave = `M${f(x)} ${f(y)}q${f(long / 4)} ${f(-2 - deep * 1.5)} ${f(long / 2)} 0t${f(long / 2)} 0`;
      if (n % 3) made.ripples += wave;
      else made.glints += wave;
    }
    const beds: [number, number, number, number][] = [];
    const clump = (cx: number, cy: number, many: number, seed: number) => {
      for (let n = 0; n < many; n++) beds.push([cx + (wobble(n, seed) - 0.5) * 84, cy + (wobble(n, seed + 1) - 0.5) * 52, 11 + wobble(n, seed + 2) * 13, wobble(n, seed + 3) * 6.28]);
    };
    clump(398, words + 22, 5, 21);
    clump(8, words + (jetty - words) * 0.42, 6, 25);
    clump(388, words + (jetty - words) * 0.6, 7, 29);
    clump(20, jetty - 30, 5, 33);
    for (let x = left; stage.wide && x < right; x += 74) if (x < -50 || x > 440) clump(x, 90 + wobble(x, 41) * (jetty - 170), 5, Math.round(x) + 400);
    beds.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r, turn] of beds) {
      made.shades += pad(x + 3, y + 5, r, turn);
      made.pads += pad(x, y, r, turn);
      for (const spoke of [0.8, 1.9, 3.1, 4.3, 5.4]) made.veins += `M${f(x)} ${f(y)}L${f(x + Math.cos(turn + spoke) * r * 0.8)} ${f(y + Math.sin(turn + spoke) * r * 0.34)}`;
    }
    return made;
  }, [stage.span, stage.wide, jetty, words, left, right]);
  const lilies: [number, number, number][] = [
    [380, words + 14, 0.9],
    [18, words + (jetty - words) * 0.42 - 6, 1.05],
    [374, words + (jetty - words) * 0.6 - 4, 1.15],
    ...(stage.wide ? ([[-120, jetty * 0.4, 1.2], [530, jetty * 0.66, 1.2]] as [number, number, number][]) : []),
  ];
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="begunWater" x1="0" y1="0" x2="0.25" y2="1">
          <Stop offset="0" stopColor="#17616F" />
          <Stop offset="0.35" stopColor="#23858C" />
          <Stop offset="0.75" stopColor="#3FA79F" />
          <Stop offset="1" stopColor="#2B8A8B" />
        </LinearGradient>
        <RadialGradient id="begunSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#CFF6DF" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#CFF6DF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#begunWater)" />
      <Ellipse cx={250} cy={words + (jetty - words) * 0.5} rx={270} ry={(jetty - words) * 0.52} fill="url(#begunSun)" />
      {/* A willow somewhere behind you, upside down in the water. */}
      <Path d={Array.from({ length: Math.ceil(stage.span / 21) }, (_, n) => { const x = left + n * 21 + wobble(n, 51) * 12; const long = 60 + wobble(n, 52) * 110; return `M${f(x)} 0q${f(6 + wobble(n, 53) * 9)} ${f(long * 0.5)} ${f(wobble(n, 54) * 8)} ${f(long)}`; }).join('')} stroke="#0E4653" strokeOpacity={0.34} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d={ripples} stroke="#0F5663" strokeOpacity={0.42} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <Path d={glints} stroke="#E4FFF0" strokeOpacity={0.62} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <Path d={shades} fill="#0B3F4C" opacity={0.4} />
      <Path d={pads} fill="#5E9A4A" />
      <Path d={pads} fill="none" stroke="#A9CF72" strokeWidth={0.9} />
      <Path d={veins} stroke="#A9CF72" strokeOpacity={0.55} strokeWidth={0.7} />
      {lilies.map(([x, y, k]) => (
        <G key={`${x}`} transform={`translate(${x} ${y}) scale(${k})`}>
          <Path d="M0 2q-19 0 -21 -9q12 -2 21 9zM0 2q19 0 21 -9q-12 -2 -21 9zM0 2q-14 -7 -12 -17q11 3 12 17zM0 2q14 -7 12 -17q-11 3 -12 17z" fill="#E98FB0" />
          <Path d="M0 3q-12 -1 -15 -11q12 1 15 11zM0 3q12 -1 15 -11q-12 1 -15 11zM0 3q-7 -10 0 -20q7 10 0 20z" fill="#FBD3DF" />
          <Path d="M-3 -3h.01M3 -3h.01M0 -1h.01" stroke="#F4C63D" strokeWidth={3.6} strokeLinecap="round" />
        </G>
      ))}
    </Room>
  );
});

/** The end of the jetty, silvered boards with moss between, and reeds beside it. */
const Jetty = memo(function Jetty({ y, bottom, left, right }: { y: number; bottom: number; left: number; right: number }) {
  const { grain, seams, reeds, heads } = useMemo(() => {
    const made = { grain: '', seams: '', reeds: '', heads: '' };
    const board = 57;
    for (let x = left - ((((left - 14) % board) + board) % board), n = 0; x < right; x += board, n++) {
      made.seams += `M${f(x)} ${f(y + 11)}V${bottom}`;
      for (let line = 0; line < 5; line++) {
        const at = x + 6 + wobble(n, line + 61) * (board - 12);
        const from = y + 14 + wobble(n, line + 67) * (bottom - y) * 0.6;
        made.grain += `M${f(at)} ${f(from)}q${f((wobble(n, line) - 0.5) * 4)} ${f(16)} 0 ${f(24 + wobble(n, line + 72) * 46)}`;
      }
    }
    for (let n = 0; n < 13; n++) {
      const x = 352 + wobble(n, 71) * 52;
      const tall = 34 + wobble(n, 72) * 52;
      const lean = (wobble(n, 73) - 0.4) * 26;
      made.reeds += `M${f(x)} ${f(y + 4)}Q${f(x + lean * 0.2)} ${f(y - tall * 0.6)} ${f(x + lean)} ${f(y - tall)}Q${f(x + lean * 0.3 + 4)} ${f(y - tall * 0.5)} ${f(x + 5)} ${f(y + 4)}z`;
      if (n % 4 === 1) made.heads += `M${f(x + 3)} ${f(y - tall * 0.72)}l${f(lean * 0.16)} -20`;
    }
    return made;
  }, [y, bottom, left, right]);
  return (
    <>
      <Defs>
        <LinearGradient id="begunBoard" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D9CDB6" />
          <Stop offset="1" stopColor="#B7A78C" />
        </LinearGradient>
      </Defs>
      <Path d={reeds} fill="#3E7A48" />
      <Path d={reeds} fill="none" stroke="#93C06A" strokeOpacity={0.7} strokeWidth={0.8} />
      <Path d={heads} stroke="#6B4322" strokeWidth={6.5} strokeLinecap="round" />
      <Rect x={left} y={y - 9} width={right - left} height={12} fill="#0B3F4C" opacity={0.4} />
      <Rect x={left} y={y} width={right - left} height={bottom - y} fill="url(#begunBoard)" />
      <Rect x={left} y={y} width={right - left} height={2} fill="#F6EFDD" />
      <Rect x={left} y={y + 8} width={right - left} height={3.4} fill="#6E5E47" />
      <Path d={grain} stroke="#8C7B60" strokeOpacity={0.3} strokeWidth={0.9} strokeLinecap="round" fill="none" />
      <Path d={seams} stroke="#6E5E47" strokeOpacity={0.6} strokeWidth={1.6} />
      <Path d={seams} stroke="#F6EFDD" strokeOpacity={0.5} strokeWidth={0.9} transform="translate(1.7 0)" />
      <Path d={seams} stroke="#5E4E3C" strokeWidth={3.4} strokeDasharray="0.01 200" strokeDashoffset={-5.5} strokeLinecap="round" transform="translate(9 0)" />
    </>
  );
});

/** Hull papers: the lit side, the fold in shade, and the ink on it. */
const HULLS = [
  { lit: '#D8483A', dark: '#A52C28', ink: '#FFF3D8' },
  { lit: '#F3E7C8', dark: '#D3C29A', ink: '#2A3F66' },
  { lit: '#F0B93A', dark: '#C98E1E', ink: '#4A2E08' },
  { lit: '#3E5F9E', dark: '#2A437A', ink: '#FFF3D8' },
  { lit: '#F4A9A0', dark: '#D27F78', ink: '#5E1F24' },
  { lit: '#EAF0E6', dark: '#C2CFC4', ink: '#1F4B4E' },
] as const;

const Boat = memo(function Boat({ boat, at, clock, from, start }: { boat: Launched & { x: number; y: number; k: number }; at: number; clock: Clock; from: number; start: number }) {
  const { u } = useOrigin();
  const rock = usePoke('wob');
  const { x, y, k, sail, hull } = boat;
  const box: Box = [x - (BOAT.w / 2) * k, y - BOAT.line * k, BOAT.w * k, BOAT.h * k];
  const view: Box = [0, 0, BOAT.w, BOAT.h];
  const far = from - box[1] + 24;
  const drift = (at % 2 ? 1 : -1) * 34;
  // From under the boards of the jetty, out to where it lies, slowing as a boat does.
  const sailing = useAnimatedStyle(() => {
    const e = easeOut(span(clock.value, start, 1500));
    const left = 1 - e;
    return { transform: [{ translateY: left * far * u }, { translateX: Math.sin(left * 3.4) * drift * u }, { rotate: `${Math.sin(left * 7) * 5 * left}deg` }] };
  });
  const wake = useAnimatedStyle(() => ({ opacity: span(clock.value, start + 900, 600) }));
  const words = useMemo(() => {
    // Two large lines, or three that still clear the foot of the sail.
    const two = wrapToFit(sail, face.hand, { width: 108, size: 31, least: 22, lines: 2, single: 25 });
    return two.lines.some((line) => line.endsWith('…')) ? wrapToFit(sail, face.hand, { width: 108, size: 23, least: 13.5, lines: 3 }) : two;
  }, [sail]);
  const leading = words.size * 0.92;
  const paint = HULLS[at % HULLS.length];
  const named = hull ? sizeToFit(hull, face.hand, 100, 21, 11) : 0;
  return (
    <>
      <Part box={box} view={view} style={wake}>
        <Art box={[-20, 150, 240, 46]}>
          <Path d="M-6 172q30 -9 50 -7M206 172q-30 -9 -50 -7M4 184q96 16 192 0M26 192q74 9 148 0" stroke="#E4FFF0" strokeOpacity={0.7} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </Art>
      </Part>
      <Part box={box} view={view} style={sailing}>
        <Part box={view} pivot={[100, BOAT.line]} style={rock.style}>
          <Art>
            <Defs>
              <LinearGradient id="begunSail" x1="0" y1="0" x2="1" y2="0.2">
                <Stop offset="0" stopColor="#6B5230" stopOpacity={0.3} />
                <Stop offset="0.22" stopColor="#fff" stopOpacity={0.35} />
                <Stop offset="0.52" stopColor="#fff" stopOpacity={0} />
                <Stop offset="1" stopColor="#6B5230" stopOpacity={0.32} />
              </LinearGradient>
              <Papers />
            </Defs>
            {/* Its likeness in the water. */}
            <Path d="M14 176L50 194H150L186 176z" fill={paint.dark} opacity={0.3} />
            <Ellipse cx={100} cy={174} rx={88} ry={8} fill="#0B3F4C" opacity={0.42} />
            {/* The far side of the hull and the peak in the middle of it, as a sheet folds. */}
            <Path d="M4 122L54 134L100 96L146 134L196 122L152 150H48z" fill={paint.dark} />
            <Path d="M100 96L146 134L100 140z" fill="#000" opacity={0.14} />
            <Path d="M100 96L54 134L100 140z" fill={paint.lit} opacity={0.75} />
            {/* A twig for a mast, with a scrap of ribbon at the top. */}
            <Path d="M100.5 4L99 130" stroke="#4E3018" strokeWidth={5} strokeLinecap="round" />
            <Path d="M99.5 5L98 130" stroke="#A8743F" strokeWidth={2} strokeLinecap="round" />
            <Path d="M101 3q12 -5 20 0t18 -1l-6 6l6 6q-10 4 -18 1t-20 1z" fill={paint.lit} stroke={paint.dark} strokeWidth={0.9} />
            <Path d={SAIL} fill="#3A2C18" opacity={0.2} transform="translate(3 5)" />
            <Path d={SAIL} fill="#FBF6E6" />
            <Sheet kind={at} />
            <Path d={SAIL} fill="url(#begunSail)" />
            <Path d={SAIL} fill="none" stroke="#B9A67E" strokeOpacity={0.8} strokeWidth={0.9} />
            {/* The mast comes through the sail at its head and its foot. */}
            <Path d="M94 26.5q6 -3 12 0M93 110q6 -3 12 0" stroke="#6B5230" strokeWidth={1.5} strokeLinecap="round" fill="none" />
            <Path d="M100 18v7M99.5 111v12" stroke="#A8743F" strokeWidth={4.2} />
            {/* The near side. */}
            <Path d="M4 122L46 178Q100 184 154 178L196 122L146 140Q100 148 54 140z" fill={paint.lit} />
            <Path d="M4 122L46 178Q58 179.5 70 180L54 140z" fill="#fff" opacity={0.2} />
            <Path d="M196 122L154 178Q142 179.5 130 180L146 140z" fill="#000" opacity={0.16} />
            <Path d="M4 122L54 140Q100 148 146 140L196 122" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.5} strokeLinejoin="round" fill="none" />
            <Path d="M54 140L70 180M146 140L130 180" stroke={paint.dark} strokeWidth={1} />
            <Path d="M44 175q56 8 112 0" stroke="#E4FFF0" strokeOpacity={0.85} strokeWidth={2} strokeLinecap="round" fill="none" />
          </Art>
          {words.lines.map((line, n) => (
            <Words key={n} x={101} y={69 + (n - (words.lines.length - 1) / 2) * leading + words.size * 0.3} align="centre" w={150} face={face.hand} size={words.size} turn={-1.5} color="#22335C">
              {line}
            </Words>
          ))}
          {hull ? (
            <Words x={100} y={165 + named * 0.2} align="centre" w={150} face={face.hand} size={named} color={paint.ink}>
              {hull}
            </Words>
          ) : null}
        </Part>
      </Part>
      <Poke box={[box[0] + 20 * k, box[1] + 8 * k, box[2] - 40 * k, 170 * k]} onPoke={rock.poke} />
    </>
  );
});

/** A sail with a little wind in it. */
const SAIL = 'M37 24Q100 11 166 25Q157 66 169 112Q101 99 33 113Q45 66 37 24z';

/** The papers the sails are cut from. */
function Papers() {
  return (
    <>
      <Pattern id="begunRuled" width={40} height={12} patternUnits="userSpaceOnUse">
        <Path d="M0 6h40" stroke="#6E9AC8" strokeOpacity={0.6} strokeWidth={0.9} />
      </Pattern>
      <Pattern id="begunSquared" width={9} height={9} patternUnits="userSpaceOnUse">
        <Path d="M0 .5h9M.5 0v9" stroke="#5E9A8A" strokeOpacity={0.45} strokeWidth={0.7} />
      </Pattern>
      <Pattern id="begunGingham" width={14} height={14} patternUnits="userSpaceOnUse">
        <Path d="M0 0h7v14h-7zM0 0h14v7h-14z" fill="#E59A8E" fillOpacity={0.3} />
      </Pattern>
    </>
  );
}

function Sheet({ kind }: { kind: number }): ReactNode {
  switch (kind % 6) {
    case 0:
      return (
        <>
          <Path d={SAIL} fill="url(#begunRuled)" />
          <Path d="M52 21.5q6 44 -1 88" stroke="#D8483A" strokeOpacity={0.5} strokeWidth={0.9} fill="none" />
        </>
      );
    case 1:
      return <Path d={SAIL} fill="url(#begunSquared)" />;
    case 2:
      // A corner of an old map.
      return (
        <>
          <Path d="M38 30Q70 20 92 34T128 62T168 70L168 105Q130 101 120 88T84 78T42 66z" fill="#D8E2B4" />
          <Path d="M39 40q30 -10 48 3t36 27t43 11M41 52q26 -9 42 3t36 24t44 13" stroke="#B58A52" strokeOpacity={0.6} strokeWidth={0.8} fill="none" />
          <Path d="M36 90q24 -8 42 2t44 6" stroke="#5E9AC0" strokeOpacity={0.75} strokeWidth={2.2} fill="none" />
          <Path d="M150 24q-14 40 -4 80" stroke="#C8553D" strokeOpacity={0.6} strokeWidth={1.3} strokeDasharray="4 3" fill="none" />
        </>
      );
    case 3:
      // Music.
      return (
        <Path
          d={[34, 82].map((y) => [0, 5, 10, 15, 20].map((n) => `M42 ${y + n - 1}q58 -7 121 0`).join('')).join('')}
          stroke="#5A5247"
          strokeOpacity={0.36}
          strokeWidth={0.7}
          fill="none"
        />
      );
    case 4:
      return <Path d={SAIL} fill="url(#begunGingham)" />;
    default:
      // The back of an envelope: airmail.
      return <Path d="M37 24Q100 11 166 25l-1 6Q100 17 38.5 30zM34 106Q101 92 168.5 105.5l.5 6.5Q101 99 33 113z" fill="#C8443C" opacity={0.75} />;
  }
}
