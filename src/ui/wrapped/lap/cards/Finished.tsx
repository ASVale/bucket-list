/**
 * A list finished: a jigsaw on a table under a lamp, whole but for one piece,
 * and that piece going in. The picture on it goes with the sort of list it
 * was; the last piece is the last thing done, and a strip of paper says so.
 *
 * The piece lies loose on the table, is picked up, turned the right way round
 * and pressed home. A poke lifts it out and puts it back.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one list: one large jigsaw, as many pieces as the room allows;
 *  - two: one above the other. Three to six: in pairs, a single one last in
 *    the middle. More than six: the sixth place says "and 3 more";
 *  - the number of pieces is only a jigsaw's: nothing says it is the list's;
 *  - long names: two lines for the last thing, one under a small jigsaw.
 */
import { memo, useCallback, useMemo, type ReactNode } from 'react';
import { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped';
import { haptic } from '@/forms/shared/haptics';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, type Clock } from '../motion';
import { face, ink, widthOf, wobble, wrapToFit } from '../tokens';

export const FINISHED_INK = ink.onDark;
const TABLE = '#4A2C1B';
const MOST = 6;

type Done = StatOf<'finished'>['data']['lists'][number];
type SceneKind = 'fells' | 'sea' | 'table' | 'evening' | 'balloons';

const SCENES: Partial<Record<NonNullable<Done['cast']['topic']>, SceneKind>> = {
  walk: 'fells', ground: 'balloons', swim: 'sea', country: 'sea',
  recipe: 'table', restaurant: 'table', pub: 'table',
  film: 'evening', series: 'evening', book: 'evening', album: 'evening',
};

const EVERY: readonly SceneKind[] = ['fells', 'sea', 'table', 'evening', 'balloons'];

/** A picture for each: the sort of thing the list is about, or, when that one is on the table already, one that is not. */
function picturesFor(lists: readonly Done[]): SceneKind[] {
  const used: SceneKind[] = [];
  for (const { cast } of lists) {
    const own = (cast.topic && SCENES[cast.topic]) || 'balloons';
    used.push(used.includes(own) ? (EVERY.find((kind) => !used.includes(kind)) ?? own) : own);
  }
  return used;
}

export function Finished({ stat, place }: CardProps<'finished'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2600);
  return <Table stage={stage} clock={clock} stat={stat} />;
}

const Table = memo(function Table({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'finished'> }) {
  const { lists } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const one = lists.length === 1;

  const plan = useMemo(() => {
    const over = stage.top + OVER;
    const title = wrapToFit(stat.headline, face.book, { width: 338, size: 34, least: 20, lines: 2, single: 28 });
    const from = over + 14 + title.lines.length * title.size * 1.08 + 16;
    const to = captionTop - 24;
    const shown = lists.length > MOST ? lists.slice(0, MOST - 1) : lists;
    const places = lists.length > MOST ? MOST : lists.length;
    const across = places < 3 ? 1 : 2;
    const down = Math.ceil(places / across);
    const under = one ? 34 : 27;
    const gap = 12;
    const w = across === 1 ? 337 : 162;
    const h = Math.min(w * (one ? 1.3 : across === 1 ? 0.72 : 1.3), (to - from - (down - 1) * gap) / down - under);
    // Smaller than square, it keeps a jigsaw's shape by giving up width instead.
    const wide = Math.min(w, h * 1.75);
    const top = from + Math.max(0, (to - from - down * (h + under) - (down - 1) * gap) / 2);
    const spots = Array.from({ length: places }, (_, at): Box => {
      const row = Math.floor(at / across);
      const inRow = Math.min(across, places - row * across);
      const x = 196.5 - (inRow * w + (inRow - 1) * 13) / 2 + (at % across) * (w + 13) + (w - wide) / 2;
      return [x, top + row * (h + under + gap), wide, h];
    });
    return { over, title, shown, spots, scenes: picturesFor(shown) };
  }, [stage, stat.headline, captionTop, lists, one]);
  const { over, title, shown, spots, scenes } = plan;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={TABLE} grain={0.2} wall={<Wood stage={stage} />}>
      <Over y={over} color="#E9BF7C">{one ? 'The last piece' : 'The last pieces'}</Over>
      {title.lines.map((line, at) => (
        <Words key={at} x={29} y={over + 14 + title.size * (0.82 + at * 1.08)} face={face.book} size={title.size} spacing={-0.5} color="#FBEFD6">{line}</Words>
      ))}

      {shown.map((done, at) => (
        <Jigsaw key={done.cast.collectionId + at} clock={clock} at={at} done={done} scene={scenes[at]} box={spots[at]} large={one} />
      ))}
      {shown.length < lists.length ? <Boxed spot={spots[MOST - 1]} more={lists.length - shown.length} /> : null}

      <Arrive clock={clock} kind="rise" at={1950} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FBEFD6" soft="#D9BB93" />
      </Arrive>
    </Card>
  );
});

// ---------------------------------------------------------------------------
// The cut
// ---------------------------------------------------------------------------

/** One side of a piece, from a to b, with its knob to the left (1) or the right (-1) of the way it is going. */
function side(ax: number, ay: number, bx: number, by: number, knob: number): string {
  const [dx, dy] = [bx - ax, by - ay];
  if (knob === 0) return `L${bx.toFixed(1)} ${by.toFixed(1)}`;
  const at = (t: number, n: number) => `${(ax + dx * t + dy * n * knob).toFixed(1)} ${(ay + dy * t - dx * n * knob).toFixed(1)}`;
  return `C${at(0.2, 0.03)} ${at(0.36, 0.05)} ${at(0.41, 0.01)}C${at(0.46, -0.03)} ${at(0.34, 0.06)} ${at(0.35, 0.14)}C${at(0.36, 0.26)} ${at(0.64, 0.26)} ${at(0.65, 0.14)}C${at(0.66, 0.06)} ${at(0.54, -0.03)} ${at(0.59, 0.01)}C${at(0.64, 0.05)} ${at(0.8, 0.03)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

interface Cut {
  cols: number;
  rows: number;
  /** Every line between two pieces. */
  lines: string;
  /** The outlines of the pieces that are a shade lighter, and a shade darker, than the rest. */
  light: string;
  dark: string;
  /** The last piece: its outline and its middle. */
  last: string;
  cx: number;
  cy: number;
  size: number;
}

/** A jigsaw `w` by `h`, cut into pieces about `size` across. */
function cutUp(w: number, h: number, size: number, seed: number, low: boolean): Cut {
  const cols = Math.max(3, Math.round(w / size));
  const rows = Math.max(3, Math.round(h / size));
  const [sx, sy] = [w / cols, h / rows];
  const across = (c: number, r: number) => (r === 0 || r === rows ? 0 : wobble(c * 7 + r * 13 + seed, 3) > 0.5 ? 1 : -1);
  const downward = (c: number, r: number) => (c === 0 || c === cols ? 0 : wobble(c * 11 + r * 5 + seed, 4) > 0.5 ? 1 : -1);
  const piece = (c: number, r: number) =>
    `M${(c * sx).toFixed(1)} ${(r * sy).toFixed(1)}` +
    side(c * sx, r * sy, (c + 1) * sx, r * sy, across(c, r)) +
    side((c + 1) * sx, r * sy, (c + 1) * sx, (r + 1) * sy, downward(c + 1, r)) +
    side((c + 1) * sx, (r + 1) * sy, c * sx, (r + 1) * sy, -across(c, r + 1)) +
    side(c * sx, (r + 1) * sy, c * sx, r * sy, -downward(c, r)) +
    'Z';
  let lines = '';
  let light = '';
  let dark = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r > 0) lines += `M${(c * sx).toFixed(1)} ${(r * sy).toFixed(1)}${side(c * sx, r * sy, (c + 1) * sx, r * sy, across(c, r))}`;
      if (c > 0) lines += `M${(c * sx).toFixed(1)} ${(r * sy).toFixed(1)}${side(c * sx, r * sy, c * sx, (r + 1) * sy, downward(c, r))}`;
      const tone = wobble(c * 3 + r * 17 + seed, 9);
      if (tone > 0.76) light += piece(c, r);
      else if (tone < 0.24) dark += piece(c, r);
    }
  }
  const c = Math.min(cols - 2, Math.round(cols * 0.62));
  const r = low ? rows - 2 : Math.floor(rows / 2);
  return { cols, rows, lines, light, dark, last: piece(c, r), cx: (c + 0.5) * sx, cy: (r + 0.5) * sy, size: Math.max(sx, sy) };
}

const PLAY = 1150;

/** A jigsaw with its last piece going in, its name underneath, and (large) a strip saying what the last piece was. */
const Jigsaw = memo(function Jigsaw({ clock, at, done, scene, box, large }: { clock: Clock; at: number; done: Done; scene: SceneKind; box: Box; large: boolean }) {
  const [x, y, w, h] = box;
  const { u } = useOrigin();
  const cut = useMemo(() => cutUp(w, h, large ? 56 : w > 200 ? 48 : 40, at * 31 + 5, true), [w, h, large, at]);
  const start = 550 + at * 170;

  const reduced = useReducedMotion();
  const again = useSharedValue(1);
  const poke = useCallback(() => {
    haptic.tap();
    if (reduced) return;
    again.set(0);
    again.set(withTiming(1, { duration: PLAY, easing: Easing.linear }));
  }, [again, reduced]);
  // Where it lies before it is picked up: off to the lower left, the wrong way round.
  const [fx, fy] = [large ? 62 : 34, large ? 96 : 46];
  const style = useAnimatedStyle(() => {
    const poked = again.value;
    const k = poked < 1 ? 0.24 + 0.76 * poked : span(clock.value, start, PLAY);
    const lying = poked < 1 ? 0 : 1;
    return {
      transform: [
        { translateX: interpolate(k, [0, 0.24, 0.62, 1], [fx, fx * 0.7 * lying, 0, 0]) * u },
        { translateY: interpolate(k, [0, 0.24, 0.62, 0.78, 0.9, 1], [fy, (fy - 22) * lying, -13, -13, 1, 0]) * u },
        { rotate: `${interpolate(k, [0, 0.24, 0.62, 1], [64, 40 * lying, -5, 0], 'clamp')}deg` },
        { scale: interpolate(k, [0, 0.24, 0.62, 0.78, 0.9, 1], [1, poked < 1 ? 1 : 1.14, 1.16, 1.16, 0.99, 1]) },
      ],
    };
  });
  const lift = useAnimatedStyle(() => {
    const k = again.value < 1 ? 0.24 + 0.76 * again.value : span(clock.value, start, PLAY);
    return { opacity: interpolate(k, [0, 0.7, 0.92, 1], [0.8, 0.8, 0.12, 0]) };
  });

  const pad = 24;
  const around: Box = [x + cut.cx - cut.size - pad, y + cut.cy - cut.size - pad, (cut.size + pad) * 2, (cut.size + pad) * 2];
  const place = (children: ReactNode) => <G transform={`translate(${x} ${y})`}>{children}</G>;
  const clip = `finPiece${at}`;

  return (
    <>
      <Art box={[x - 8, y - 8, w + 28, h + 30]}>
        <Defs>
          <SceneInks />
          <LinearGradient id="finSheen" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFF3CF" stopOpacity={0.34} />
            <Stop offset="0.45" stopColor="#FFF3CF" stopOpacity={0.02} />
            <Stop offset="1" stopColor="#1C0D05" stopOpacity={0.24} />
          </LinearGradient>
          <ClipPath id={`finAll${at}`}>
            <Rect width={w} height={h} rx={2} />
          </ClipPath>
        </Defs>
        <Shade x={x} y={y} w={w} h={h} rx={2} far={large ? 7 : 5} color="#160903" strength={0.6} />
        <Rect x={x} y={y + 2} width={w} height={h} rx={2} fill="#A98E62" />
        {place(
          <>
            <G clipPath={`url(#finAll${at})`}>
              <Scene kind={scene} w={w} h={h} />
              <Path d={cut.light} fill="#fff" opacity={0.07} />
              <Path d={cut.dark} fill="#1C0D05" opacity={0.07} />
              <Path d={cut.lines} stroke="#fff" strokeOpacity={0.42} strokeWidth={0.9} fill="none" transform="translate(0.9 0.9)" />
              <Path d={cut.lines} stroke="#1C0D05" strokeOpacity={0.6} strokeWidth={0.9} fill="none" />
              <Rect width={w} height={h} fill="url(#finSheen)" />
            </G>
            {/* The gap: the table seen through it, and the shadow of its near edge. */}
            <Path d={cut.last} fill="#2C170B" />
            <Path d={cut.last} fill="#5A3721" transform="translate(2.2 2.6)" clipPath={`url(#${clip}hole)`} />
            <Defs>
              <ClipPath id={`${clip}hole`}>
                <Path d={cut.last} />
              </ClipPath>
            </Defs>
          </>,
        )}
      </Art>

      <Part box={around} style={style}>
        <Part box={around} style={lift}>
          <Art>{place(<Path d={cut.last} fill="#120602" opacity={0.55} transform="translate(5 8)" />)}</Art>
        </Part>
        <Art>
          <Defs>
            <SceneInks />
            <ClipPath id={clip}>
              <Path d={cut.last} />
            </ClipPath>
          </Defs>
          {place(
            <>
              <G clipPath={`url(#${clip})`}>
                <Scene kind={scene} w={w} h={h} />
                <Rect width={w} height={h} fill="#FFF6DC" opacity={0.13} />
              </G>
              <Path d={cut.last} stroke="#1C0D05" strokeOpacity={0.7} strokeWidth={1.1} fill="none" />
              <Path d={cut.last} stroke="#FFF6DC" strokeOpacity={0.95} strokeWidth={large ? 1.7 : 1.3} fill="none" transform={`translate(${cut.cx * 0.03} ${cut.cy * 0.03}) scale(0.97)`} />
            </>,
          )}
        </Art>
      </Part>

      {large ? <Strip clock={clock} done={done} box={box} to={[x + cut.cx, y + cut.cy]} reach={cut.size / 2} /> : <Tape done={done} x={x + w / 2} y={y + h} w={w} />}
      <Poke box={[x + cut.cx - cut.size * 0.9, y + cut.cy - cut.size * 0.9, cut.size * 1.8, cut.size * 1.8]} onPoke={poke} />
    </>
  );
});

/** A torn strip of paper across the jigsaw's lower edge, with an arrow to the piece. */
function Strip({ clock, done, box, to, reach }: { clock: Clock; done: Done; box: Box; to: readonly [number, number]; reach: number }) {
  const [x, y, , h] = box;
  const title = useMemo(() => wrapToFit(done.last.title, face.hand, { width: 156, size: 25, least: 14, lines: 2, single: 19 }), [done.last.title]);
  const wide = Math.max(112, ...title.lines.map((line) => widthOf(line, face.hand, title.size))) + 28;
  const high = 28 + title.lines.length * title.size * 0.9 + 6;
  const [left, top] = [x + 6, y + h - high + 22];
  const right = left + wide;
  const teeth = Array.from({ length: Math.floor(high / 5) }, (_, at) => `l${at % 2 ? -2.4 : 2.4} ${(high / Math.floor(high / 5)).toFixed(2)}`);
  // The arrow leaves the strip and comes up under the piece.
  const tip = [to[0] - 3, to[1] + reach + 5] as const;
  const from = [right + 5, top + high * 0.55] as const;
  return (
    <Arrive clock={clock} kind="slap" at={1650} turn={-2.2} box={[left - 4, Math.min(top, tip[1]) - 8, 360 - left, high + Math.max(0, top - tip[1]) + 22]}>
      <Art>
        <Path d={`M${left + 3} ${top + 4}h${wide}${teeth.join('')}h-${wide}z`} fill="#140702" opacity={0.4} />
        <Path d={`M${left} ${top}h${wide}${teeth.join('')}h-${wide}z`} fill="#F8EFD8" />
        <Path d={`M${left + 9} ${top + 23}h${wide - 20}`} stroke="#B9462F" strokeWidth={0.9} strokeOpacity={0.6} />
        <Path d={`M${from[0]} ${from[1]}Q${(tip[0] + 4).toFixed(1)} ${from[1] + 2} ${tip[0]} ${tip[1]}`} stroke="#2B1509" strokeOpacity={0.5} strokeWidth={4.6} strokeLinecap="round" fill="none" />
        <Path d={`M${from[0]} ${from[1]}Q${(tip[0] + 4).toFixed(1)} ${from[1] + 2} ${tip[0]} ${tip[1]}M${tip[0] - 6} ${tip[1] + 8.5}L${tip[0]} ${tip[1]}L${tip[0] + 7.5} ${tip[1] + 7}`} stroke="#FFF6DC" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Art>
      <Words x={left + 11} y={top + 17} face={face.over} size={11} spacing={2} color="#9C3A26">THE LAST ONE IN</Words>
      {title.lines.map((line, at) => (
        <Words key={at} x={left + 11} y={top + 24 + title.size * (0.78 + at * 0.9)} face={face.hand} size={title.size} color="#2D2116">{line}</Words>
      ))}
    </Arrive>
  );
}

/** A smaller jigsaw's name, on a bit of paper tape along its foot. */
function Tape({ done, x, y, w }: { done: Done; x: number; y: number; w: number }) {
  const count = `all ${num(done.total)}`;
  const counted = widthOf(count, face.hand, 14.5);
  const name = useMemo(() => wrapToFit(done.cast.listTitle, face.hand, { width: w - counted - 36, size: 17.5, least: 11.5, lines: 1 }), [done.cast.listTitle, w, counted]);
  const wide = widthOf(name.lines[0], face.hand, name.size) + counted + 36;
  const left = x - wide / 2;
  return (
    <>
      <Art box={[left - 4, y + 2, wide + 10, 28]}>
        <Path d={`M${left + 1.5} ${y + 7.5}h${wide}v19h-${wide}z`} fill="#140702" opacity={0.35} />
        <Path d={`M${left} ${y + 5}h${wide}l-1.5 4 1.5 4-1.5 4 1.5 3.5-1.5 3.5h-${wide - 1.5}l1.5 -4-1.5 -4 1.5 -4-1.5 -3.5z`} fill="#F1E3BE" />
      </Art>
      <Words x={left + 9} y={y + 19.5} face={face.hand} size={name.size} color="#2D2116">{name.lines[0]}</Words>
      <Words x={left + wide - 15} y={y + 19.5} align="right" w={90} face={face.hand} size={14.5} color="#9C3A26">{count}</Words>
    </>
  );
}

/** For more lists than there is table: a lidded box, with how many more. */
function Boxed({ spot, more }: { spot: Box; more: number }) {
  const [x, y, w, h] = spot;
  return (
    <>
      <Art box={[x - 8, y - 8, w + 28, h + 30]}>
        <Shade x={x + 8} y={y + 6} w={w - 16} h={h - 12} rx={3} far={7} color="#160903" strength={0.6} />
        <Rect x={x + 8} y={y + 6} width={w - 16} height={h - 12} rx={3} fill="#7C2B22" />
        <Rect x={x + 8} y={y + 6} width={w - 16} height={3} rx={1.5} fill="#C5685A" opacity={0.7} />
        <Rect x={x + 16} y={y + 14} width={w - 32} height={h - 28} rx={1.5} fill="none" stroke="#E9BF7C" strokeWidth={1.2} />
      </Art>
      <Words x={x + w / 2} y={y + h / 2 + 8} align="centre" w={w} face={face.bookItalic} size={Math.min(24, w * 0.15)} color="#FBEFD6">{`and ${num(more)} more`}</Words>
    </>
  );
}

// ---------------------------------------------------------------------------
// The pictures on them. Each fills any shape: across in w, down in h.
// ---------------------------------------------------------------------------

function SceneInks() {
  return (
    <>
      <LinearGradient id="finDawn" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#5D93AE" />
        <Stop offset="0.5" stopColor="#F0CFA0" />
        <Stop offset="0.72" stopColor="#F3A877" />
      </LinearGradient>
      <LinearGradient id="finDay" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#4E9CC0" />
        <Stop offset="0.6" stopColor="#CFE5E0" />
      </LinearGradient>
      <LinearGradient id="finSea" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#3C8C9C" />
        <Stop offset="1" stopColor="#164C66" />
      </LinearGradient>
      <LinearGradient id="finRoom" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#365B63" />
        <Stop offset="1" stopColor="#1E3440" />
      </LinearGradient>
      <RadialGradient id="finLamp" cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor="#FFDf90" stopOpacity={0.85} />
        <Stop offset="1" stopColor="#FFDf90" stopOpacity={0} />
      </RadialGradient>
    </>
  );
}

const Scene = memo(function Scene({ kind, w, h }: { kind: SceneKind; w: number; h: number }) {
  // Everything is drawn 100 across and as tall as it needs to be, so a circle stays round.
  const k = w / 100;
  const t = h / k;
  const line = (points: readonly (readonly [number, number])[], base = t) => `M0 ${base}${points.map(([px, py]) => `L${px} ${(py * t).toFixed(1)}`).join('')}L100 ${base}Z`;
  return (
    <G scale={k}>
      {kind === 'fells' ? (
        <>
          <Rect width={100} height={t} fill="url(#finDawn)" />
          <Circle cx={67} cy={t * 0.27} r={7} fill="#FFF0C2" />
          <Path d={`M8 ${t * 0.13}q9 -4 17 -1t15 -1q-6 5 -16 4t-16 -2zM60 ${t * 0.1}q10 -3 18 0t14 0q-9 4 -17 3t-15 -3z`} fill="#fff" opacity={0.6} />
          <Path d={line([[0, 0.42], [12, 0.34], [22, 0.39], [36, 0.25], [48, 0.37], [58, 0.33], [74, 0.42], [88, 0.36], [100, 0.41]])} fill="#8E8FA6" />
          <Path d={line([[0, 0.5], [14, 0.4], [24, 0.36], [33, 0.44], [46, 0.52], [60, 0.46], [76, 0.34], [84, 0.38], [100, 0.52]])} fill="#5D6F86" />
          <Path d={`M76 ${t * 0.34}L84 ${t * 0.38}L100 ${t * 0.52}V${t * 0.6}L86 ${t * 0.5}L80 ${t * 0.46}Z`} fill="#46576E" />
          <Path d={`M24 ${t * 0.36}L33 ${t * 0.44}L46 ${t * 0.52}L38 ${t * 0.55}L30 ${t * 0.48}Z`} fill="#46576E" />
          <Path d={line([[0, 0.58], [18, 0.54], [40, 0.6], [62, 0.57], [82, 0.52], [100, 0.56]])} fill="#4E7560" />
          {/* The tarn, with the light in it. */}
          <Path d={`M14 ${t * 0.7}Q30 ${t * 0.63} 58 ${t * 0.65}T92 ${t * 0.69}Q80 ${t * 0.77} 50 ${t * 0.765}T14 ${t * 0.7}Z`} fill="#8FC0C4" />
          <Path d={`M56 ${t * 0.67}h22M60 ${t * 0.69}h18M54 ${t * 0.715}h20M62 ${t * 0.74}h10`} stroke="#FFF0C2" strokeWidth={0.9} strokeLinecap="round" />
          <Path d={`M0 ${t}V${t * 0.72}Q16 ${t * 0.7} 26 ${t * 0.79}T60 ${t * 0.8}T100 ${t * 0.74}V${t}Z`} fill="#37593B" />
          <Path d={`M0 ${t}V${t * 0.86}Q30 ${t * 0.8} 52 ${t * 0.9}T100 ${t * 0.87}V${t}Z`} fill="#A5683A" />
          <Path d={`M0 ${t}V${t * 0.93}Q30 ${t * 0.88} 60 ${t * 0.95}T100 ${t * 0.93}V${t}Z`} fill="#7E4A2B" />
          {/* A wall going up, a cairn, three sheep. */}
          <Path d={`M100 ${t * 0.79}Q84 ${t * 0.75} 78 ${t * 0.66}T70 ${t * 0.56}`} stroke="#C9C3AE" strokeWidth={1.1} strokeDasharray="1.6 0.5" fill="none" />
          <Path d={`M14 ${t * 0.79}l2 -5 2.5 -3 2.5 2.6 2 5.4z`} fill="#B8B3A2" />
          <Path d={`M16.5 ${t * 0.79 - 5}h5.5M15.4 ${t * 0.79 - 2.5}h7.4`} stroke="#6C685C" strokeWidth={0.6} />
          {[[40, 0.815], [48, 0.835], [33, 0.845]].map(([sx, sy]) => (
            <G key={sx} transform={`translate(${sx} ${sy * t})`}>
              <Path d="M-2 1v2M1.6 1v2" stroke="#2A2320" strokeWidth={0.6} />
              <Ellipse rx={3} ry={2} fill="#F4EEDD" />
              <Circle cx={3} cy={-0.8} r={1.1} fill="#2A2320" />
            </G>
          ))}
        </>
      ) : kind === 'sea' ? (
        <>
          <Rect width={100} height={t} fill="url(#finDay)" />
          <Path d={`M46 ${t * 0.16}q4 -6 11 -4 5 -6 12 -1 8 -2 9 5zM8 ${t * 0.27}q4 -4 9 -2 4 -4 9 0 5 -1 6 2z`} fill="#fff" opacity={0.92} />
          <Rect y={t * 0.44} width={100} height={t} fill="url(#finSea)" />
          <Path d={`M0 ${t * 0.45}q20 -3 34 0z`} fill="#6F9C8F" />
          <Path d={`M6 ${t * 0.5}h14M34 ${t * 0.53}h20M12 ${t * 0.6}h24M56 ${t * 0.5}h9M44 ${t * 0.66}h16M8 ${t * 0.72}h18M30 ${t * 0.79}h22`} stroke="#BFE3E0" strokeOpacity={0.7} strokeWidth={0.8} strokeLinecap="round" />
          {/* A boat with a red sail. */}
          <Path d={`M22 ${t * 0.56}h17l-3 5h-11z`} fill="#2B3A4A" />
          <Path d={`M30.5 ${t * 0.56 - 1}v-21l-9 18z`} fill="#F7EFD9" />
          <Path d={`M31.5 ${t * 0.56 - 1}v-18q8 9 6.5 15z`} fill="#D2503A" />
          {/* The headland and its light. */}
          <Path d={`M100 ${t}V${t * 0.38}Q84 ${t * 0.36} 74 ${t * 0.42}Q62 ${t * 0.5} 68 ${t * 0.64}T54 ${t * 0.86}Q52 ${t * 0.94} 42 ${t}Z`} fill="#5F8A4E" />
          <Path d={`M74 ${t * 0.42}Q62 ${t * 0.5} 68 ${t * 0.64}T54 ${t * 0.86}Q52 ${t * 0.94} 42 ${t}H60Q66 ${t * 0.86} 74 ${t * 0.7}T80 ${t * 0.44}Z`} fill="#D9C08C" />
          <Path d={`M80 ${t * 0.44}Q80 ${t * 0.6} 74 ${t * 0.7}T60 ${t}H66Q74 ${t * 0.84} 82 ${t * 0.68}T84 ${t * 0.44}Z`} fill="#B0935F" />
          <G transform={`translate(88 ${t * 0.38})`}>
            <Path d="M-4 1L-2.8 -24H2.8L4 1Z" fill="#FBF6E8" />
            <Path d="M-3.7 -5h7.4l-.3 -5h-6.8zM-3.2 -15h6.4l-.3 -5h-5.8z" fill="#C8402F" />
            <Rect x={-3.6} y={-26} width={7.2} height={2} fill="#2B3A4A" />
            <Rect x={-2.2} y={-31} width={4.4} height={5} fill="#FFE48C" />
            <Path d="M-3 -31L0 -35L3 -31Z" fill="#C8402F" />
            <Path d="M1 1L2.8 -24L4 1Z" fill="#2B3A4A" opacity={0.18} />
            <Rect x={5} y={-6} width={8} height={7} fill="#FBF6E8" />
            <Path d="M4.4 -6l4.6 -4 4.6 4z" fill="#6A5A54" />
          </G>
          <Path d={`M54 ${t * 0.31}q2.5 -3 4 0 1.5 -3 4 0M38 ${t * 0.24}q2 -2.5 3.3 0 1.3 -2.5 3.3 0M66 ${t * 0.24}q1.6 -2 2.6 0 1 -2 2.6 0`} stroke="#2B3A4A" strokeWidth={0.7} fill="none" />
          <Path d={`M46 ${t}q3 -4 7 -3t8 -3v6zM70 ${t}q4 -5 9 -4t12 -3 9 1v6z`} fill="#3F6B3C" />
        </>
      ) : kind === 'table' ? (
        <>
          <Rect width={100} height={t} fill="#E8B75C" />
          <Path d={Array.from({ length: 9 }, (_, n) => `M${n * 12 + 2} 0v${t * 0.62}`).join('')} stroke="#D9A244" strokeWidth={3} />
          {/* A window on the garden. */}
          <Rect x={10} y={t * 0.07} width={38} height={t * 0.42} fill="#F9F4E4" />
          <Rect x={13} y={t * 0.07 + 3} width={32} height={t * 0.42 - 6} fill="#A9D3DB" />
          <Path d={`M13 ${t * 0.4}q8 -9 16 -2t16 -4v${t * 0.09 - 3 + 4}H13z`} fill="#6FA05A" />
          <Path d={`M29 ${t * 0.07 + 3}v${t * 0.42 - 6}M13 ${t * 0.27}h32`} stroke="#F9F4E4" strokeWidth={2} />
          <Rect y={t * 0.62} width={100} height={t} fill="#F6EFE0" />
          <Path d={Array.from({ length: 12 }, (_, n) => `M${n * 10 - 4} ${t * 0.62}h5v${t}h-5z`).join('')} fill="#C8402F" opacity={0.5} />
          <Path d={Array.from({ length: Math.ceil((t * 0.4) / 10) }, (_, n) => `M0 ${t * 0.62 + n * 10 + 2}h100v5h-100z`).join('')} fill="#C8402F" opacity={0.5} />
          {/* A jug of flowers, a loaf, a bottle and lemons. */}
          <Path d={`M64 ${t * 0.46}q-4 -16 -10 -20M68 ${t * 0.46}q0 -18 2 -26M71 ${t * 0.46}q6 -12 13 -17`} stroke="#4C7A44" strokeWidth={1.4} fill="none" />
          {[[54, -21, '#D2503A'], [70, -27, '#F7EFD9'], [84, -18, '#7E3557'], [62, -31, '#EDB533'], [78, -30, '#D2503A']].map(([fx, fy, fill]) => (
            <G key={fx} transform={`translate(${fx} ${t * 0.46 + Number(fy)})`}>
              {[0, 72, 144, 216, 288].map((turn) => (
                <Ellipse key={turn} cx={0} cy={-3.2} rx={2.2} ry={3} fill={String(fill)} transform={`rotate(${turn})`} />
              ))}
              <Circle r={1.6} fill="#5C3A1E" />
            </G>
          ))}
          <Path d={`M59 ${t * 0.46}h17l3 14q1 14 -11 14t-11 -14z`} fill="#3F6E94" />
          <Path d={`M59 ${t * 0.46}h17l.8 4h-18.6z`} fill="#F7EFD9" />
          <Path d={`M78 ${t * 0.46 + 6}q10 0 7 9t-8 7`} stroke="#3F6E94" strokeWidth={2.4} fill="none" />
          <Path d={`M62 ${t * 0.46 + 8}q-3 8 1 14`} stroke="#fff" strokeOpacity={0.45} strokeWidth={1.4} strokeLinecap="round" fill="none" />
          <Path d={`M36 ${t * 0.46 + 29}v-20q0 -5 3 -8v-12h5v12q3 3 3 8v20z`} fill="#2E5A3E" />
          <Rect x={36} y={t * 0.46 + 13} width={11} height={9} fill="#F7EFD9" />
          <Path d={`M8 ${t * 0.7}q-2 -11 10 -12t15 4 -1 9z`} fill="#C98A48" />
          <Path d={`M13 ${t * 0.7 - 10}l4 5M19 ${t * 0.7 - 11}l4 5M25 ${t * 0.7 - 9}l3 4`} stroke="#F2CF93" strokeWidth={1.4} strokeLinecap="round" />
          <Ellipse cx={52} cy={t * 0.78} rx={6} ry={4.4} fill="#F3CB3F" />
          <Ellipse cx={61} cy={t * 0.81} rx={6} ry={4.4} fill="#E9B92B" />
          <Path d={`M46 ${t * 0.78}l-2 -.5M67 ${t * 0.81}l2 .5`} stroke="#C99418" strokeWidth={1.8} strokeLinecap="round" />
        </>
      ) : kind === 'evening' ? (
        <>
          <Rect width={100} height={t} fill="url(#finRoom)" />
          <Path d={Array.from({ length: 11 }, (_, n) => `M${n * 10} 0v${t * 0.8}`).join('')} stroke="#fff" strokeOpacity={0.045} strokeWidth={4} />
          {/* The moon in the window. */}
          <Rect x={57} y={t * 0.09} width={32} height={t * 0.38} fill="#EADFC4" />
          <Rect x={59.5} y={t * 0.09 + 2.5} width={27} height={t * 0.38 - 5} fill="#16243F" />
          <Circle cx={77} cy={t * 0.2} r={5} fill="#FFF3CF" />
          <Circle cx={65} cy={t * 0.17} r={0.7} fill="#fff" />
          <Circle cx={69} cy={t * 0.3} r={0.6} fill="#fff" />
          <Path d={`M59.5 ${t * 0.47 - 2.5}v-5l4 -3 4 3v-6h6v4l5 -4 5 4v3h3v4z`} fill="#0D1729" />
          <Path d={`M73 ${t * 0.09 + 2.5}v${t * 0.38 - 5}M59.5 ${t * 0.27}h27`} stroke="#EADFC4" strokeWidth={1.4} />
          <Path d={`M52 ${t * 0.06}h10q-1 ${t * 0.24} -7 ${t * 0.46}h-3zM94 ${t * 0.06}h-10q1 ${t * 0.24} 7 ${t * 0.46}h3z`} fill="#A63B34" />
          {/* Shelves of books. */}
          <Path d={`M6 ${t * 0.29}h40M6 ${t * 0.45}h40`} stroke="#9A6B3E" strokeWidth={2} />
          {[0.29, 0.45].map((sy, row) =>
            Array.from({ length: 9 }, (_, n) => (
              <Rect key={`${row}${n}`} x={7.5 + n * 4.1} y={t * sy - 1 - 10 - wobble(n + row * 9, 6) * 4} width={3.6} height={10 + wobble(n + row * 9, 6) * 4} fill={['#C8402F', '#E0A93F', '#3F7F78', '#F0E4C6', '#7E3557', '#5D8CA8'][(n * 5 + row * 2) % 6]} />
            )),
          )}
          <Rect y={t * 0.8} width={100} height={t} fill="#6B3F28" />
          <Ellipse cx={50} cy={t * 0.9} rx={44} ry={t * 0.075} fill="#B5503C" />
          <Ellipse cx={50} cy={t * 0.9} rx={37} ry={t * 0.055} fill="none" stroke="#EBCB8E" strokeWidth={1.2} />
          {/* The lamp, and the chair it is for. */}
          <Circle cx={24} cy={t * 0.55} r={27} fill="url(#finLamp)" />
          <Path d={`M24 ${t * 0.55}V${t * 0.85}M18 ${t * 0.855}h12`} stroke="#D9B566" strokeWidth={1.8} strokeLinecap="round" />
          <Path d={`M17 ${t * 0.55 + 4}l3.5 -11h7l3.5 11z`} fill="#FFE7A8" />
          <Path d={`M44 ${t * 0.86}V${t * 0.6}q0 -11 13 -11h12q13 0 13 11V${t * 0.86}z`} fill="#C98638" />
          <Path d={`M50 ${t * 0.75}V${t * 0.62}q0 -7 8 -7h10q8 0 8 7V${t * 0.75}z`} fill="#DFA050" />
          <Path d={`M40 ${t * 0.87}V${t * 0.7}q0 -5 5 -5t5 5v${t * 0.06}h26v-${t * 0.06}q0 -5 5 -5t5 5V${t * 0.87}z`} fill="#B5742A" />
          <Path d={`M44 ${t * 0.87}v3M82 ${t * 0.87}v3`} stroke="#3B2216" strokeWidth={2} />
          {/* A cat has it. */}
          <Path d={`M54 ${t * 0.76}q-1 -9 9 -9t11 9z`} fill="#33292A" />
          <Path d={`M55.5 ${t * 0.76 - 4}l-1.5 -6 3.5 2.5 3 -.2 3 -2.5 0 6q-1 4 -4 4t-4 -3.8z`} fill="#33292A" />
          <Path d={`M74 ${t * 0.76 - 1}q5 -1 4 -6`} stroke="#33292A" strokeWidth={2} strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <Rect width={100} height={t} fill="url(#finDay)" />
          <Path d={`M4 ${t * 0.3}q5 -5 11 -2 5 -6 12 0 6 -1 7 3zM66 ${t * 0.12}q4 -4 9 -2 5 -4 10 1 5 -1 6 2z`} fill="#fff" opacity={0.9} />
          <Path d={line([[0, 0.66], [20, 0.62], [44, 0.67], [70, 0.61], [100, 0.65]])} fill="#8DB08C" />
          <Path d={`M0 ${t * 0.7}L30 ${t * 0.66}L22 ${t * 0.8}L0 ${t * 0.84}Z`} fill="#E3C55E" />
          <Path d={`M30 ${t * 0.66}L64 ${t * 0.69}L62 ${t * 0.82}L22 ${t * 0.8}Z`} fill="#7FA84E" />
          <Path d={`M64 ${t * 0.69}L100 ${t * 0.66}V${t * 0.8}L62 ${t * 0.82}Z`} fill="#C99B52" />
          <Path d={`M0 ${t * 0.84}L22 ${t * 0.8}L36 ${t}H0Z`} fill="#5F8F45" />
          <Path d={`M22 ${t * 0.8}L62 ${t * 0.82}L72 ${t}H36Z`} fill="#EAD27A" />
          <Path d={`M62 ${t * 0.82}L100 ${t * 0.8}V${t}H72Z`} fill="#6C9A4B" />
          <Path d={`M0 ${t * 0.84}L22 ${t * 0.8}L62 ${t * 0.82}L100 ${t * 0.8}M30 ${t * 0.66}L22 ${t * 0.8}L36 ${t}M64 ${t * 0.69}L62 ${t * 0.82}L72 ${t}`} stroke="#3F6B3C" strokeWidth={1.6} strokeDasharray="1.8 0.6" fill="none" />
          <Path d={Array.from({ length: 6 }, (_, n) => `M${30 + n * 6} ${t * 0.83}l${6 + n * 0.8} ${t * 0.17}`).join('')} stroke="#C9A848" strokeWidth={0.8} />
          <Balloon x={36} y={Math.max(t * 0.3, 24)} k={Math.min(1, t / 78)} inks={['#C8402F', '#F7EFD9', '#E0A93F']} />
          <Balloon x={74} y={t * 0.43} k={0.66} inks={['#2F6F78', '#F0D488', '#2F6F78']} />
          <Balloon x={14} y={t * 0.53} k={0.36} inks={['#7E3557', '#E8A79F', '#7E3557']} />
        </>
      )}
    </G>
  );
});

function Balloon({ x, y, k, inks }: { x: number; y: number; k: number; inks: readonly [string, string, string] }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${k})`}>
      <Path d="M-6 19L-3.5 28M6 19L3.5 28" stroke="#5C3A1E" strokeWidth={0.7} />
      <Rect x={-4} y={28} width={8} height={5.5} rx={1} fill="#8A5832" />
      <Path d="M-4 30h8" stroke="#D9B07A" strokeWidth={0.7} />
      <Path d="M0 -21Q21 -21 21 -1Q20 9 6 20H-6Q-20 9 -21 -1Q-21 -21 0 -21Z" fill={inks[0]} />
      <Path d="M0 -21Q12 -20 12 -1Q12 10 3.5 20H-3.5Q-12 10 -12 -1Q-12 -20 0 -21Z" fill={inks[1]} />
      <Path d="M0 -21Q4 -20 4 -1Q4 10 1.2 20H-1.2Q-4 10 -4 -1Q-4 -20 0 -21Z" fill={inks[2]} />
      <Path d="M8 -19Q21 -16 21 -1Q20 9 6 20H3Q16 8 16 -2Q16 -14 8 -19Z" fill="#1C0D05" opacity={0.16} />
      <Path d="M-15 -9q3 -6 8 -8" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </G>
  );
}

/** The table: walnut boards seen from above, warm in the lamp's light and dark at its edges. */
const Wood = memo(function Wood({ stage }: { stage: Stage }) {
  const [left, wide] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <Pattern id="finBoards" width={760} height={336} patternUnits="userSpaceOnUse">
          <Rect width={760} height={336} fill="#6B4229" />
          <Rect y={84} width={760} height={84} fill="#633B24" />
          <Rect y={252} width={760} height={84} fill="#67402A" />
          {Array.from({ length: 44 }, (_, at) => {
            const y = 5 + at * 7.6;
            const bend = (n: number) => ((wobble(at, n) - 0.5) * 7).toFixed(1);
            return <Path key={at} d={`M0 ${y}q95 ${bend(1)} 190 0t190 0 190 0 190 0`} stroke={at % 3 ? '#4A2A18' : '#8F603C'} strokeOpacity={0.25 + wobble(at, 4) * 0.3} strokeWidth={0.7 + wobble(at, 5) * 1.1} fill="none" />;
          })}
          <Path d="M0 .8h760M0 84.8h760M0 168.8h760M0 252.8h760" stroke="#2B150A" strokeWidth={1.7} />
          <Path d="M0 2.3h760M0 86.3h760M0 170.3h760M0 254.3h760" stroke="#A87750" strokeOpacity={0.5} strokeWidth={0.9} />
          {[[402, 42, 1], [655, 214, 0.7]].map(([kx, ky, size]) => (
            <G key={kx}>
              <Ellipse cx={kx} cy={ky} rx={13 * size} ry={4.6 * size} fill="#4A2A18" opacity={0.6} />
              <Ellipse cx={kx} cy={ky} rx={6 * size} ry={2 * size} fill="#2B150A" opacity={0.6} />
            </G>
          ))}
        </Pattern>
        <RadialGradient id="finLight" cx="42%" cy="40%" r="75%">
          <Stop offset="0" stopColor="#FFD690" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD690" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="finDark" cx="42%" cy="40%" r="90%">
          <Stop offset="0.3" stopColor="#120602" stopOpacity={0} />
          <Stop offset="1" stopColor="#120602" stopOpacity={0.8} />
        </RadialGradient>
      </Defs>
      <Rect x={left} width={wide} height={stage.h} fill="url(#finBoards)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#finLight)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#finDark)" />
    </Room>
  );
});
