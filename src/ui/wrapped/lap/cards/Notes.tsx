/**
 * The words written in notes: an exercise book, and the pencil that did it.
 * The headline is written across the ruled page by the pencil itself, which
 * then lies down to rest, shorter than it was: a line traced round it shows
 * how long it began. Down the margin there is one scribble for every note.
 *
 * How it copes with what a year can hold (see also the README):
 *  - the pencil's wear is a picture, not a measure: a few words blunt it, some
 *    hundreds halve it, and thousands leave a stub that can still be held;
 *  - more notes than the margin has lines fill the margin and stop there;
 *  - a big number breaks the headline over two or three ruled lines.
 */
import { memo, useMemo } from 'react';
import { interpolate, useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, widthOf, wobble, wrapToFit } from '../tokens';

export const NOTES_INK = ink.onLight;
const PAGE = '#F4EDD8';
const LEAD = '#3E4148';
/** How far apart the ruled lines are: wider on a tall phone, where there is page to fill. The margin is this wide. */
const ruleOf = (stage: Stage) => (stage.clear > 700 ? 31 : 27);
const MARGIN = 66;
const LEFT = MARGIN + 12;

/** The pencil's own drawing: its tip at 0, 0, its length along x, 36 thick. */
const CONE = 52;
const FERrule = 54;
const NEW = 236;
const TURN = -21;

/** How much of a new pencil's painted length is left after so many words. */
const leftOf = (words: number) => Math.max(0.12, 1 / (1 + (words / 190) ** 0.72));

export function Notes({ stat, place, wrapped }: CardProps<'notes'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  return <Page stage={stage} clock={clock} stat={stat} label={wrapped.period.label} />;
}

const Page = memo(function Page({ stage, clock, stat, label }: { stage: Stage; clock: Clock; stat: StatOf<'notes'>; label: string }) {
  const { notes, words } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const foot = captionTop - 20;
  const first = stage.top + OVER + 15;
  const rule = ruleOf(stage);
  // Two lines a little smaller sooner than three.
  const headline = useMemo(() => {
    const at = (lines: number, least: number) => wrapToFit(stat.headline, face.hand, { width: 392 - LEFT - 14, size: rule * 2.2, least, lines });
    const two = at(2, 56);
    return two.lines.join(' ').endsWith('…') ? at(3, 36) : two;
  }, [stat.headline, rule]);
  const written = first + headline.lines.length * rule * 2;

  const body = NEW * leftOf(words);
  // It lies in the middle of what is left of the page: tip low on the left, end high on the right.
  const rise = Math.sin((-TURN * Math.PI) / 180) * (CONE + NEW + FERrule);
  const room = foot - written;
  const k = Math.min(1, (room - 44) / (rise + 34));
  const tip = [52 + (1 - k) * 60, written + 22 + (room - 44 - (rise + 34) * k) * 0.55 + (rise + 10) * k] as const;
  const scribbles = Math.min(notes, Math.floor((foot - 14 - first) / rule));
  const nudge = usePoke('wob');
  const below = foot - tip[1];

  return (
    <Card stage={stage} spoken={stat.spoken} ground={PAGE} grain={0.24} wall={<Paper stage={stage} rule={rule} first={first} foot={foot} />}>
      <Over x={LEFT} y={stage.top + OVER} w={300} color="#8C3B32">{`Notes, ${label}`}</Over>

      <Margin clock={clock} rows={scribbles} rule={rule} first={first} foot={foot} />
      {headline.lines.map((line, at) => (
        <Written key={at} clock={clock} at={at} of={headline.lines.length} line={line} y={first + (at + 1) * rule * 2 - 3} size={headline.size} />
      ))}

      <Traced tip={tip} k={k} />
      {below > 90 ? <Sharpener x={180} y={tip[1] + Math.min(74, below * 0.46)} /> : null}
      <Shavings clock={clock} tip={tip} k={k} many={3 + Math.round((1 - leftOf(words)) * 9)} floor={foot} />
      <Pencil clock={clock} tip={tip} k={k} body={body} lines={headline.lines} size={headline.size} rule={rule} first={first} poke={nudge.style} />

      <Arrive clock={clock} kind="rise" at={2350} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F6EEDA" soft="#B9C6D8" />
      </Arrive>
      <Poke box={[tip[0] + 10, tip[1] - (rise + 40) * k, 300 * k, (rise + 44) * k]} onPoke={nudge.poke} />
    </Card>
  );
});

/** Writing starts here on the clock, and each line takes this long. */
const BEGIN = 250;
const WRITING = 1450;

/** One line of the headline, uncovered as the pencil crosses it. */
function Written({ clock, at, of, line, y, size }: { clock: Clock; at: number; of: number; line: string; y: number; size: number }) {
  const each = WRITING / of;
  const open = useDerivedValue(() => span(clock.value, BEGIN + at * each, each * 0.86));
  const wide = widthOf(line, face.hand, size) + 16;
  return (
    <Unroll box={[LEFT - 6, y - size, wide, size * 1.42]} open={open} grow="right">
      <Words x={LEFT} y={y} face={face.hand} size={size} color={LEAD}>{line}</Words>
    </Unroll>
  );
}

/** The pencil: writes the headline, then lies down where it is drawn. */
const Pencil = memo(function Pencil({ clock, tip, k, body, lines, size, rule, first, poke }: { clock: Clock; tip: readonly [number, number]; k: number; body: number; lines: readonly string[]; size: number; rule: number; first: number; poke: ReturnType<typeof usePoke>['style'] }) {
  const { u } = useOrigin();
  // Where the point is at each moment, from where it will rest: along each line, and back for the next.
  const path = useMemo(() => {
    const each = WRITING / lines.length;
    const [t, x, y]: [number[], number[], number[]] = [[], [], []];
    lines.forEach((line, at) => {
      const base = first + (at + 1) * rule * 2 - 6 - tip[1];
      t.push(BEGIN + at * each, BEGIN + at * each + each * 0.86);
      x.push(LEFT - tip[0], LEFT + widthOf(line, face.hand, size) - tip[0]);
      y.push(base, base);
    });
    t.push(BEGIN + WRITING + 420);
    x.push(0);
    y.push(0);
    return { t, x, y };
  }, [lines, size, rule, first, tip]);
  const from = BEGIN + WRITING;
  const style = useAnimatedStyle(() => {
    const now = clock.value;
    const jitter = now > BEGIN && now < from ? Math.sin(now / 26) * 3.4 : 0;
    return {
      transform: [
        { translateX: interpolate(now, path.t, path.x, 'clamp') * u },
        { translateY: (interpolate(now, path.t, path.y, 'clamp') + jitter) * u },
        // Held upright to write with, and laid flat.
        { rotate: `${interpolate(now, [from, from + 420], [TURN - 24, TURN], 'clamp')}deg` },
      ],
    };
  });
  const lying = useAnimatedStyle(() => ({ opacity: easeOut(span(clock.value, from + 160, 300)) }));
  const long = CONE + body + FERrule;
  const box: Box = [tip[0] - 4 * k, tip[1] - 24 * k, (long + 12) * k, 54 * k];
  const view: Box = [-4, -24, long + 12, 54];
  return (
    <Part box={box} view={view} pivot={[0, 0]} style={style}>
      <Part box={view} pivot={[long / 2, 18]} style={poke}>
        <Part box={view} style={lying}>
          <Art box={[-4, -24, long + 24, 64]}>
            <Path d={`M8 7L${CONE} 25H${long}q12 0 12 -12v-14L${CONE} 8Z`} fill="#4A3B22" opacity={0.17} />
            <Path d={`M6 5L${CONE} 21H${long}q8 0 8 -9v-14L${CONE} 8Z`} fill="#4A3B22" opacity={0.2} />
          </Art>
        </Part>
        <PencilArt body={body} />
      </Part>
    </Part>
  );
});

const PencilArt = memo(function PencilArt({ body }: { body: number }) {
  const end = CONE + body;
  const stamp = 'MADE TO BE USED';
  // The stamp starts from the far end, so it is the last thing sharpened away.
  const stamped = widthOf(stamp, face.engravedBold, 10.5, 1.6);
  return (
    <>
      <Art box={[-4, -24, end + FERrule + 12, 54]}>
        <Defs>
          <LinearGradient id="notesWood" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F4D9AE" />
            <Stop offset="0.5" stopColor="#E2B981" />
            <Stop offset="1" stopColor="#B98A54" />
          </LinearGradient>
          <LinearGradient id="notesTin" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#8A6418" />
            <Stop offset="0.26" stopColor="#FFF1BC" />
            <Stop offset="0.55" stopColor="#D9AE4E" />
            <Stop offset="1" stopColor="#6E4D10" />
          </LinearGradient>
          <LinearGradient id="notesRubber" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F2B3A6" />
            <Stop offset="0.5" stopColor="#DE8E80" />
            <Stop offset="1" stopColor="#A95B52" />
          </LinearGradient>
        </Defs>
        {/* The painted barrel: three faces of a hexagon. */}
        <Rect x={CONE - 2} y={-18} width={body + 6} height={10} fill="#F3C24A" />
        <Rect x={CONE - 2} y={-8} width={body + 6} height={16} fill="#E3A22B" />
        <Rect x={CONE - 2} y={8} width={body + 6} height={10} fill="#B4761A" />
        <Path d={`M${CONE - 2} -16.5h${body + 6}`} stroke="#FFF0BC" strokeWidth={1.6} strokeOpacity={0.9} />
        <Path d={`M${CONE - 2} -8h${body + 6}M${CONE - 2} 8h${body + 6}`} stroke="#8A5512" strokeOpacity={0.35} strokeWidth={0.8} />
        {/* A little bitten, as it would be. */}
        {body > 60 ? <Path d={`M${end - 16} -14l5 1.4M${end - 26} -13l4 1M${end - 20} 11l5 -1M${end - 32} 12l4 -.8`} stroke="#8A5512" strokeWidth={1.8} strokeOpacity={0.55} strokeLinecap="round" /> : null}
        {/* Sharpened: bare wood with its scalloped edge, and the lead. */}
        <Path d={`M10 -3.5L${CONE + 2} -18Q${CONE + 9} -13 ${CONE + 2} -8Q${CONE + 13} 0 ${CONE + 2} 8Q${CONE + 9} 13 ${CONE + 2} 18L10 3.5Z`} fill="url(#notesWood)" />
        <Path d={`M20 -5L${CONE - 2} -13M18 -1L${CONE + 4} -3M20 4L${CONE} 11`} stroke="#A9773F" strokeOpacity={0.45} strokeWidth={0.8} />
        <Path d="M0 .6Q0 -1 2 -1.4L15 -5.2Q18 0 15 5.2L2 1.7Q0 1.6 0 .6Z" fill="#3A3C42" />
        <Path d="M2 -.9L15 -4.4" stroke="#9EA3AD" strokeWidth={1} strokeLinecap="round" />
        {/* The band and the rubber, worn to a slope. */}
        <Rect x={end} y={-19} width={30} height={38} rx={1.5} fill="url(#notesTin)" />
        <Path d={`M${end + 4} -19v38M${end + 8} -19v38M${end + 22} -19v38M${end + 26} -19v38`} stroke="#5E430F" strokeOpacity={0.6} strokeWidth={1.3} />
        <Path d={`M${end + 5.4} -19v38M${end + 9.4} -19v38M${end + 23.4} -19v38`} stroke="#FFF6CF" strokeOpacity={0.6} strokeWidth={0.9} />
        <Path d={`M${end + 30} -16.5H${end + 46}Q${end + 54} -14 ${end + 53} -4L${end + 49} 12Q${end + 47} 16.5 ${end + 41} 16.5H${end + 30}Z`} fill="url(#notesRubber)" />
        <Path d={`M${end + 48} -14Q${end + 53} -12 ${end + 52} -4L${end + 48.5} 10`} stroke="#5B4A48" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" fill="none" />
      </Art>
      {body > stamped + 34 ? (
        <Words x={end - 36 - stamped} y={3.8} face={face.engravedBold} size={10.5} spacing={1.6} color="#7A4A10">{stamp}</Words>
      ) : body > 44 ? (
        <Words x={end - 40} y={4.2} face={face.engravedBold} size={12} spacing={1} color="#7A4A10">HB</Words>
      ) : null}
    </>
  );
});

/** Round the pencil when it was new: a faint line somebody drew, and what it is. */
const Traced = memo(function Traced({ tip, k }: { tip: readonly [number, number]; k: number }) {
  const long = CONE + NEW + FERrule;
  const box: Box = [tip[0] - 8 * k, tip[1] - 40 * k, (long + 20) * k, 80 * k];
  const view: Box = [-8, -40, long + 20, 80];
  return (
    <Part box={box} view={view} pivot={[0, 0]} style={{ transform: [{ rotate: `${TURN}deg` }] }}>
      <Art>
        <Path d={`M-3 1Q-3 -3 2 -4L${CONE} -23H${long - 8}q11 2 10 14l-5 20q-2 11 -11 11H${CONE}L2 5Q-3 5 -3 1Z`} fill="none" stroke={LEAD} strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="7 4.5" strokeLinecap="round" />
      </Art>
      <Words x={long - 6} y={-29} align="right" w={200} face={face.handLight} size={18} color="#6A6C72">when it was new</Words>
    </Part>
  );
});

/** A brass wedge of a sharpener, seen from above. */
const Sharpener = memo(function Sharpener({ x, y }: { x: number; y: number }) {
  return (
    <Art box={[x - 40, y - 30, 84, 64]}>
      <Defs>
        <LinearGradient id="notesBrass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FBE9A9" />
          <Stop offset="0.45" stopColor="#D8AE52" />
          <Stop offset="1" stopColor="#92691E" />
        </LinearGradient>
        <LinearGradient id="notesSteel" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F5F8FA" />
          <Stop offset="0.5" stopColor="#AEB8C0" />
          <Stop offset="1" stopColor="#74808A" />
        </LinearGradient>
      </Defs>
      <G transform={`translate(${x} ${y}) rotate(14)`}>
        <Path d="M-25 -11L25 -17V21L-25 15Z" fill="#4A3B22" opacity={0.2} transform="translate(3 6)" />
        <Path d="M-25 -12L25 -18V18L-25 12Z" fill="#4A3B22" opacity={0.3} transform="translate(2 3)" />
        <Path d="M-25 -12L25 -18V18L-25 12Z" fill="url(#notesBrass)" />
        <Path d="M-25 -12L25 -18" stroke="#FFF8D8" strokeWidth={1.3} />
        <Path d="M-21 -11.5V11.5M-18.5 -12V12M21 -17V17M18.5 -16.5V16.5" stroke="#7A5716" strokeOpacity={0.5} strokeWidth={0.8} />
        <Path d="M25 -9Q17 0 25 9Z" fill="#4E380E" />
        <Path d="M-16 1L18 -7L20 9L-14 10Z" fill="#5B4313" opacity={0.6} />
        <Path d="M-15 -8L16 -14L18 2L-13 5Z" fill="url(#notesSteel)" />
        <Path d="M-13 5L18 2" stroke="#fff" strokeWidth={1.1} />
        <Circle cx={2} cy={-4.5} r={4.6} fill="#C7CFD5" stroke="#69747D" strokeWidth={0.8} />
        <Path d="M-1 -7L5 -2" stroke="#4F5961" strokeWidth={1.5} strokeLinecap="round" />
      </G>
    </Art>
  );
});

/** Curls from the sharpener, and the dust. */
const Shavings = memo(function Shavings({ clock, tip, k, many, floor }: { clock: Clock; tip: readonly [number, number]; k: number; many: number; floor: number }) {
  // Under the pencil on the right, where there is page to spare; never below its foot.
  const [cx, cy] = [270, Math.min(floor - 36, tip[1] - 10 * k)];
  const box: Box = [cx - 124, cy - 60, 248, 116];
  return (
    <>
      <Art box={box}>
        {Array.from({ length: 46 }, (_, at) => (
          <Circle key={at} cx={cx + (wobble(at, 1) - 0.5) * 190} cy={cy + (wobble(at, 2) - 0.45) * 58} r={0.5 + wobble(at, 3) * 1} fill="#4A4C52" opacity={0.2 + wobble(at, 4) * 0.45} />
        ))}
        <Ellipse cx={cx - 20} cy={cy + 8} rx={52} ry={11} fill="#5A5C62" opacity={0.06} />
        <Ellipse cx={cx - 34} cy={cy + 6} rx={26} ry={7} fill="#5A5C62" opacity={0.07} />
      </Art>
      {[0, 1, 2].map((lot) => (
        <Arrive key={lot} clock={clock} kind="land" at={2050 + lot * 130} box={box}>
          <Art>
            <Defs>
              <LinearGradient id="notesCurl" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#F6DFB8" />
                <Stop offset="0.6" stopColor="#E3BD87" />
                <Stop offset="1" stopColor="#BE9159" />
              </LinearGradient>
            </Defs>
            {Array.from({ length: many }, (_, at) => at).filter((at) => at % 3 === lot).map((at) => {
              const x = cx + SPOTS[at % SPOTS.length][0];
              const y = cy + SPOTS[at % SPOTS.length][1];
              return (
                <G key={at} transform={`translate(${x} ${y}) rotate(${Math.round(wobble(at, 7) * 360)}) scale(${(0.8 + wobble(at, 8) * 0.45).toFixed(2)})`}>
                  <Curl fan={at % 3} />
                </G>
              );
            })}
          </Art>
        </Arrive>
      ))}
    </>
  );
});

const SPOTS = [[-22, 2], [30, -14], [66, 8], [4, 18], [-62, 14], [90, -20], [44, 20], [-40, -10], [-88, 4], [100, 14], [12, -26], [70, -34]] as const;

/** One shaving: a frilled fan of wood with a painted edge. */
function Curl({ fan }: { fan: number }) {
  const sweep = [190, 250, 140][fan];
  const steps = Math.round(sweep / 18);
  const at = (deg: number, r: number) => `${(Math.cos((deg * Math.PI) / 180) * r).toFixed(1)} ${(Math.sin((deg * Math.PI) / 180) * r).toFixed(1)}`;
  const edge = (r: number, out: number) => Array.from({ length: steps }, (_, n) => `Q${at((n + 0.5) * 18, r + out)} ${at((n + 1) * 18, r)}`).join('');
  const back = `L${at(steps * 18, 4)}A4 4 0 ${sweep > 180 ? 1 : 0} 0 ${at(0, 4)}Z`;
  return (
    <>
      <Path d={`M${at(0, 16)}${edge(16, 4)}${back}`} fill="#4A3B22" opacity={0.22} transform="translate(2 3)" />
      <Path d={`M${at(0, 16)}${edge(16, 4)}${back}`} fill="url(#notesCurl)" />
      <Path d={`M${at(0, 16)}${edge(16, 4)}`} stroke="#E3A22B" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d={Array.from({ length: steps - 1 }, (_, n) => `M${at((n + 1) * 18, 5)}L${at((n + 1) * 18, 15)}`).join('')} stroke="#A9773F" strokeOpacity={0.5} strokeWidth={0.7} />
      <Path d={`M${at(0, 4)}A4 4 0 ${sweep > 180 ? 1 : 0} 1 ${at(steps * 18, 4)}`} stroke="#6A5238" strokeWidth={1.2} fill="none" />
    </>
  );
}

/** A line of joined-up writing too small to read: humps, loops, tall letters and tails. */
function scribble(seed: number, y: number): string {
  let x = 8 + wobble(seed, 1) * 5;
  const end = 40 + wobble(seed, 2) * 15;
  let d = `M${x.toFixed(1)} ${(y - 3).toFixed(1)}`;
  for (let n = 0; x < end; n++) {
    const pick = wobble(seed * 13 + n, 3);
    if (n > 2 && pick > 0.86) {
      x += 4.4;
      d += `m4.4 0`;
    } else if (pick > 0.68) {
      // A tall loop.
      d += 'c2.2 -2 3 -8 1.5 -8.2c-1.5 0 -1.6 7 -.3 8.4q.9 .8 2 -.2';
      x += 3.2;
    } else if (pick > 0.56) {
      // A tail.
      d += 'c-1.6 -.6 -2 2.4 -.4 2.5q1.6 0 2 -2.5q.2 6 -1.4 7.2q-1.8 .3 -.4 -2.4q1.2 -2.6 3.4 -4.8';
      x += 3.2;
    } else if (pick > 0.3) {
      d += 'c1.6 -.4 2.3 -2.6 1 -2.7c-1.7 0 -1.7 3.6 0 3.6q1 0 1.8 -.9';
      x += 2.8;
    } else {
      d += 'q.5 -2.3 1.3 -2.2t.4 2.7q.5 -2.8 1.5 -2.7t.8 2.2';
      x += 4;
    }
  }
  return d;
}

/** Down the margin: a scribble for every note, coming from the top. */
const Margin = memo(function Margin({ clock, rows, rule, first, foot }: { clock: Clock; rows: number; rule: number; first: number; foot: number }) {
  const d = useMemo(() => Array.from({ length: rows }, (_, at) => scribble(at + 3, first + (at + 1) * rule - 2)).join(''), [rows, rule, first]);
  const open: SharedValue<number> = useDerivedValue(() => span(clock.value, 500, 1700));
  const box: Box = [0, first, MARGIN - 4, foot - first];
  return (
    <Unroll box={box} open={open}>
      <Art>
        <Path d={d} stroke="#4C5058" strokeOpacity={0.82} strokeWidth={0.95} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Art>
    </Unroll>
  );
});

/** The ruled page, and the desk it runs off. */
const Paper = memo(function Paper({ stage, rule, first, foot }: { stage: Stage; rule: number; first: number; foot: number }) {
  const [left, wide] = [-stage.left, stage.span];
  const lines = Math.floor((foot - 8 - first) / rule) + 1;
  return (
    <Room stage={stage}>
      <Defs>
        <RadialGradient id="notesLit" cx="22%" cy="8%" r="105%">
          <Stop offset="0" stopColor="#FFFDF2" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#E0CD9E" stopOpacity={0.3} />
        </RadialGradient>
        <LinearGradient id="notesFold" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#5E4C2A" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#5E4C2A" stopOpacity={0} />
        </LinearGradient>
        <Pattern id="notesDesk" width={64} height={64} patternUnits="userSpaceOnUse">
          <Rect width={64} height={64} fill="#2A3B54" />
          {Array.from({ length: 26 }, (_, at) => (
            <Circle key={at} cx={wobble(at, 31) * 64} cy={wobble(at, 32) * 64} r={0.5 + wobble(at, 33) * 0.9} fill={at % 3 ? '#1B293D' : '#5B718F'} opacity={0.6} />
          ))}
        </Pattern>
      </Defs>
      <Rect x={left} width={wide} height={foot} fill={PAGE} />
      <Rect x={left} width={wide} height={foot} fill="url(#notesLit)" />
      <Path d={Array.from({ length: lines }, (_, at) => `M${left} ${first + at * rule}h${wide}`).join('')} stroke="#86A9BE" strokeOpacity={0.62} strokeWidth={0.9} />
      <Path d={`M${MARGIN} 0V${foot}M${MARGIN + 2.6} 0V${foot}`} stroke="#D0665A" strokeOpacity={0.75} strokeWidth={0.9} />
      {stage.wide ? (
        <>
          <Rect x={-26} width={70} height={foot} fill="url(#notesFold)" />
          <Rect x={-96} width={70} height={foot} fill="url(#notesFold)" transform={`rotate(180 -61 ${foot / 2})`} />
        </>
      ) : null}
      {/* The pages under it, the cover, and the desk. */}
      <Rect x={left} y={foot} width={wide} height={stage.h - foot} fill="url(#notesDesk)" />
      <Rect x={left} y={foot} width={wide} height={16} fill="#0B1422" opacity={0.3} />
      <Rect x={left} y={foot} width={wide} height={10} fill="#0B1422" opacity={0.34} />
      <Path d={`M${left} ${foot}h${wide}v5.5h-${wide}z`} fill="#8C3B32" />
      <Path d={`M${left} ${foot}h${wide}v3.2h-${wide}z`} fill="#E3D8BA" />
      <Path d={`M${left} ${foot + 1.1}h${wide}M${left} ${foot + 2.2}h${wide}`} stroke="#A8996F" strokeWidth={0.5} />
    </Room>
  );
});
