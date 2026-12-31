/**
 * Everything in a short year, one thing at a time: a room in a gallery, with
 * a picture hung for each, in the order they were done. The room is dim, and
 * then the lamp over each picture comes on in its turn, and its label with
 * it. One thing gets the whole wall to itself, and the rope.
 *
 * This is the main card of a year with one to five things in it. It never
 * says how few: a wall is as full as it is hung.
 *
 * What is painted goes by the kind of list a thing is on (a fell, a lake, a
 * floodlit ground, a table laid, a lamp and an armchair, a jug of flowers),
 * never by the thing itself: only its label says what it is. Labels carry
 * what the engine said and nothing else, so its line is not printed twice.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one: a great frame in the middle of the wall. Two: one over the other,
 *    labels at their sides. Three: one over two. Four: two and two. Five: two,
 *    one and two where there is height for it, two over three where not;
 *  - a long title: up to three lines on its label, smaller, then an ellipsis;
 *  - more than five (the engine never sends them here): the first five.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { ItemRef } from '@/core/wrapped';

import { Gold, Pool, Tube } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wobble, wrapToFit } from '../tokens';

export const ROLL_CALL_INK = ink.onDark;
const WALL = '#8E3428';
const MOST = 5;
/** The first lamp, and how long each has before the next. */
const FIRST = 650;
const beatOf = (count: number) => Math.min(850, 2900 / count);
const arrivalOf = (count: number) => Math.round(FIRST + beatOf(count) * (count - 1) + 1700);

type Subject = 'fell' | 'water' | 'coast' | 'ground' | 'table' | 'lamp' | 'flowers';
const SUBJECT: Partial<Record<ItemRef['formId'], Subject>> = {
  'contour-map': 'fell',
  'fell-skyline': 'fell',
  'water-map': 'water',
  'world-map': 'coast',
  'scarf-rail': 'ground',
  'table-map': 'table',
  'the-hob': 'table',
  'beer-mats': 'table',
  'bedside-books': 'lamp',
  'end-credits': 'lamp',
  'tape-shelf': 'lamp',
};

interface Hanging {
  /** The frame, outside edge. */
  frame: Box;
  /** The label, and whether it is at the side (so it is read from its middle). */
  label: Box;
}

/** Where everything hangs, in a space `top` to `foot`. */
function hung(count: number, top: number, foot: number): Hanging[] {
  const [left, right] = [26, 367];
  const wide = right - left;
  const high = foot - top;
  const LAMP = 20;
  /** A row of pictures with their labels under them. */
  const under = (n: number, y: number, h: number, label: number): Hanging[] => {
    const gap = n === 3 ? 13 : 22;
    const w = (wide - gap * (n - 1)) / n;
    const fh = Math.min(w * (n === 3 ? 1.25 : 0.94), h - LAMP - label - 10);
    const y0 = y + LAMP + (h - LAMP - label - 10 - fh) / 2;
    return Array.from({ length: n }, (_, at) => ({ frame: [left + at * (w + gap), y0, w, fh], label: [left + at * (w + gap) + (n === 3 ? 0 : 8), y0 + fh + 10, w - (n === 3 ? 0 : 16), label] }));
  };
  /** One picture with its label beside it, on the right or on the left. */
  const beside = (y: number, h: number, flip: boolean): Hanging => {
    const fh = Math.min(196, h - LAMP - 12);
    const fw = Math.min(212, Math.max(fh * 1.24, 176));
    const y0 = y + LAMP + (h - LAMP - 12 - fh) / 2;
    const lw = wide - fw - 16;
    const lh = Math.min(fh, 82);
    return { frame: [flip ? right - fw : left, y0, fw, fh], label: [flip ? left : right - lw, y0 + (fh - lh) / 2 + 4, lw, lh] };
  };
  if (count === 1) {
    const label = 78;
    const fh = Math.min(312, high - LAMP - label - 16);
    const fw = Math.min(318, Math.max(fh * 1.1, 236));
    const y0 = top + LAMP + (high - LAMP - label - 16 - fh) / 2;
    return [{ frame: [196.5 - fw / 2, y0, fw, fh], label: [196.5 - 100, y0 + fh + 16, 200, label] }];
  }
  if (count === 2) return [beside(top, high / 2, false), beside(top + high / 2, high / 2, true)];
  if (count === 3) return [beside(top, high * 0.47, false), ...under(2, top + high * 0.47, high * 0.53, 60)];
  if (count === 4) return [...under(2, top, high / 2, 58), ...under(2, top + high / 2, high / 2, 58)];
  if (high < 450) return [...under(2, top, high * 0.5, 54), ...under(3, top + high * 0.5, high * 0.5, 62)];
  const row = high * 0.355;
  return [...under(2, top, row, 56), beside(top + row, high - 2 * row, false), ...under(2, top + high - row, row, 56)];
}

/**
 * What the engine said of each thing after its title, out of its own line:
 * the day, from "Catbells, 16 May. Latrigg, 4 July."; and in a group's story
 * who ticked it too, from "Catbells, 16 May, Priya."
 */
export function daysOf(line: string, things: readonly ItemRef[]): string[] {
  let from = 0;
  return things.map(({ title }, at) => {
    const start = line.indexOf(`${title}, `, from);
    if (start < 0) return '';
    const next = things[at + 1];
    const day = start + title.length + 2;
    const end = next ? line.indexOf(`. ${next.title}, `, day) : line.length - (line.endsWith('.') ? 1 : 0);
    from = end < 0 ? day : end;
    return line.slice(day, end < 0 ? undefined : end);
  });
}

export function RollCall({ stat, place }: CardProps<'roll-call'>) {
  const stage = useStage(place);
  const clock = useArrive(place, galleryArrival(stat.data.things.length));
  const hung = useMemo((): Hung[] => {
    const days = daysOf(stat.line, stat.data.things);
    return stat.data.things.slice(0, MOST).map((thing, at) => ({ thing, day: days[at] }));
  }, [stat]);
  return <Gallery stage={stage} clock={clock} hung={hung} headline={stat.headline} spoken={stat.spoken} />;
}

/** One picture's worth: the thing, the day, and in a group's story whoever ticked it. */
export interface Hung {
  thing: ItemRef;
  day: string;
  by?: string;
}

/** How long the room takes to light, for as many things as it has. */
export const galleryArrival = (things: number) => arrivalOf(Math.min(MOST, things));

/** The room itself, for one person's things or a group's (`group/GroupRollCall.tsx`). It hangs five at most. */
export const Gallery = memo(function Gallery({ stage, clock, hung: things, headline, spoken }: { stage: Stage; clock: Clock; hung: readonly Hung[]; headline: string; spoken: string }) {
  const one = things.length === 1;
  const caption = { lead: one ? 'The whole room, for the one thing.' : 'Each with its own light.', rest: 'On permanent display.' };
  const captionBottom = stage.bottom - 16;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const head = over + 44;
  /** Where the wall meets the floor, and the top of the skirting. */
  const floor = captionTop - 24;
  const skirting = floor - 20;
  // The rope stands on the floor in front of the wall, wherever there is height for it.
  const roped = one ? stage.clear > 540 : stage.clear > 690;
  const places = useMemo(() => hung(things.length, head + 12, skirting - (roped ? (one ? 66 : 58) : 8)), [things.length, head, skirting, roped, one]);
  const beat = beatOf(things.length);
  // A name on one label and a number on the next would point at the one with no name.
  const numbered = things.every(({ by }) => !by);
  const right = stage.span - stage.left;

  return (
    <Card
      stage={stage}
      spoken={spoken}
      ground={WALL}
      grain={0.2}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="rollWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A8432F" />
              <Stop offset="0.6" stopColor="#8E3428" />
              <Stop offset="1" stopColor="#6B241E" />
            </LinearGradient>
            <Pattern id="rollSilk" width={52} height={76} patternUnits="userSpaceOnUse">
              <Path d={`${DAMASK(26, 38)}${DAMASK(0, 0)}${DAMASK(52, 0)}${DAMASK(0, 76)}${DAMASK(52, 76)}`} fill="#FFB38F" fillOpacity={0.085} />
            </Pattern>
            <Pattern id="rollParquet" width={64} height={32} patternUnits="userSpaceOnUse" y={floor}>
              <Rect width={64} height={32} fill="#5E3318" />
              <Path d="M0 32L32 0H48L16 32zM48 32L64 16V32z" fill="#6E3E1F" />
              <Path d="M0 0H0L32 32M32 0L64 32M0 32L32 0M32 32L64 0M16 32L48 0M16 0L48 32" stroke="#2E1508" strokeOpacity={0.6} strokeWidth={1} />
            </Pattern>
            <LinearGradient id="rollFloor" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#1D0C05" stopOpacity={0.25} />
              <Stop offset="1" stopColor="#1D0C05" stopOpacity={0.72} />
            </LinearGradient>
            <LinearGradient id="rollSkirting" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#4E1D18" />
              <Stop offset="1" stopColor="#33110E" />
            </LinearGradient>
            <RadialGradient id="rollDim" cx="50%" cy="42%" r="78%">
              <Stop offset="0.35" stopColor="#240A08" stopOpacity={0} />
              <Stop offset="1" stopColor="#240A08" stopOpacity={0.5} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#rollWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#rollSilk)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#rollDim)" />
          <Rect x={-stage.left} y={skirting} width={stage.span} height={floor - skirting} fill="url(#rollSkirting)" />
          <Rect x={-stage.left} y={skirting} width={stage.span} height={1.6} fill="#E2A07E" opacity={0.6} />
          <Rect x={-stage.left} y={skirting + 5} width={stage.span} height={1.2} fill="#000" opacity={0.4} />
          <Rect x={-stage.left} y={floor} width={stage.span} height={stage.h - floor} fill="url(#rollParquet)" />
          <Rect x={-stage.left} y={floor} width={stage.span} height={stage.h - floor} fill="url(#rollFloor)" />
          <Rect x={-stage.left} y={floor} width={stage.span} height={5} fill="#000" opacity={0.3} />
        </Room>
      }>
      <Over y={over} color="#F2C08E">{one ? 'The collection' : 'The collection, complete'}</Over>
      <Words x={29} y={head} face={face.formItalic} size={32} spacing={-0.6} color="#FFF1DA">{headline}</Words>

      {things.map(({ thing, day, by }, n) => (
        <Picture key={`${thing.collectionId}${thing.itemId}${n}`} clock={clock} at={FIRST + n * beat} n={n} thing={thing} day={day} by={by} numbered={numbered} hanging={places[n]} grand={one} />
      ))}

      {roped ? (
        <Art box={[-stage.left, floor - 86, stage.span, 110]}>
          <Rope from={-stage.left} to={right} floor={floor + 12} />
        </Art>
      ) : null}

      <Arrive clock={clock} kind="rise" at={FIRST + (things.length - 1) * beat + 900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FFF1DA" soft="#E5B596" />
      </Arrive>
    </Card>
  );
});

/** One figure of the silk: a pomegranate between two leaves. */
function DAMASK(x: number, y: number) {
  return `M${x} ${y - 26}q9 9 8 17q-1 7 -8 11q-7 -4 -8 -11q-1 -8 8 -17zM${x} ${y + 4}q3 6 1 18h-2q-2 -12 1 -18zM${x + 2} ${y + 12}q4 -10 15 -11q-1 11 -15 11zM${x - 2} ${y + 12}q-4 -10 -15 -11q1 11 15 11z`;
}

/** Brass posts with a rope slung between them. */
function Rope({ from, to, floor }: { from: number; to: number; floor: number }) {
  const posts: number[] = [];
  for (let x = 40; x > from - 160; x -= 156.500) posts.unshift(x);
  for (let x = 196.500; x < to + 160; x += 156.500) posts.push(x);
  const top = floor - 74;
  const swag = posts.slice(1).map((x, n) => `M${posts[n] + 5} ${top + 13}Q${(x + posts[n]) / 2} ${top + 56} ${x - 5} ${top + 13}`).join('');
  return (
    <>
      <Defs>
        <LinearGradient id="rollPost" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#7A5614" />
          <Stop offset="0.3" stopColor="#FFF1BC" />
          <Stop offset="0.6" stopColor="#D9AE4E" />
          <Stop offset="1" stopColor="#6E4D10" />
        </LinearGradient>
      </Defs>
      <Path d={swag} stroke="#1D0805" strokeOpacity={0.35} strokeWidth={8} fill="none" transform="translate(3 6)" />
      <Path d={swag} stroke="#12283F" strokeWidth={8.5} strokeLinecap="round" fill="none" />
      <Path d={swag} stroke="#2A4E74" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={swag} stroke="#7FA3C4" strokeOpacity={0.7} strokeWidth={1.6} strokeDasharray="4 5" fill="none" transform="translate(0 -1.4)" />
      {posts.map((x) => (
        <G key={x}>
          <Pool cx={x + 4} cy={floor + 1} rx={17} ry={4} strength={0.7} />
          <Ellipse cx={x} cy={floor - 1} rx={14} ry={4.4} fill="#7A5614" />
          <Ellipse cx={x} cy={floor - 3} rx={14} ry={4.2} fill="url(#rollPost)" />
          <Rect x={x - 2.6} y={top + 8} width={5.2} height={62} fill="url(#rollPost)" />
          <Rect x={x - 5} y={top + 9} width={10} height={7} rx={2} fill="url(#rollPost)" />
          <Circle cx={x} cy={top + 4} r={6} fill="url(#rollPost)" />
          <Circle cx={x - 2} cy={top + 2} r={1.7} fill="#fff" opacity={0.85} />
        </G>
      ))}
    </>
  );
}

const Picture = memo(function Picture({ clock, at, n, thing, day, by, numbered, hanging, grand }: { clock: Clock; at: number; n: number; thing: ItemRef; day: string; by?: string; numbered: boolean; hanging: Hanging; grand: boolean }) {
  const swing = usePoke('swing');
  const [x, y, w, h] = hanging.frame;
  const thick = Math.max(8, Math.min(20, w * 0.075));
  const canvas: Box = [x + thick, y + thick, w - 2 * thick, h - 2 * thick];
  const lamp = Math.min(76, w * 0.4);
  const mid = x + w / 2;
  // The lamp: a flicker, then steady. Everything about the picture hangs on it.
  const lit = useAnimatedStyle(() => {
    const k = span(clock.value, at, 520);
    return { opacity: k === 0 ? 0 : k < 0.12 ? 0.75 : k < 0.24 ? 0.2 : 0.35 + 0.65 * span(k, 0.24, 0.76) };
  });
  const dim = useAnimatedStyle(() => {
    const k = span(clock.value, at, 520);
    return { opacity: k === 0 ? 1 : k < 0.12 ? 0.4 : k < 0.24 ? 0.85 : 0.75 * (1 - span(k, 0.24, 0.76)) };
  });
  const whole: Box = [x - 16, y - 22, w + 32, h + 40];
  return (
    <>
      <Part box={whole} style={lit}>
        <Art box={[x - 60, y - 60, w + 120, h + 130]}>
          <Defs>
            <RadialGradient id="rollPoolOfLight" cx="50%" cy="50%" r="50%">
              <Stop offset="0.35" stopColor="#FFD9A0" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#FFD9A0" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={mid} cy={y + h * 0.5} rx={w * 0.5 + 58} ry={h * 0.5 + 58} fill="url(#rollPoolOfLight)" />
        </Art>
      </Part>
      <Part box={whole} pivot={[mid, y - 14]} style={swing.style}>
        <Art box={canvas}>
          <Painting subject={SUBJECT[thing.formId] ?? 'flowers'} n={n} box={canvas} />
        </Art>
        <Art>
          <Frame box={hanging.frame} thick={thick} dark={!grand && n % 3 === 1} />
          {/* The frame's own shadow on the canvas, and the varnish. */}
          <Path d={`M${canvas[0]} ${canvas[1] + canvas[3]}V${canvas[1]}H${canvas[0] + canvas[2]}`} stroke="#000" strokeOpacity={0.4} strokeWidth={thick * 0.32} fill="none" />
          <Path d={`M${canvas[0] + canvas[2] * 0.58} ${canvas[1]}h${canvas[2] * 0.16}l-${canvas[2] * 0.4} ${canvas[3]}h-${canvas[2] * 0.16}z`} fill="#fff" opacity={0.055} />
          <Defs>
            <Tube />
          </Defs>
          {/* The lamp on its arm. */}
          <Path d={`M${mid} ${y + 4}v-13`} stroke="#6E4D10" strokeWidth={3.6} />
          <Path d={`M${mid - 0.6} ${y + 4}v-13`} stroke="#F6E6A8" strokeWidth={1.1} />
          <Rect x={mid - lamp / 2} y={y - 15} width={lamp} height={8} rx={4} fill="url(#lapTube)" />
        </Art>
        <Part box={whole} style={dim}>
          <Art>
            <Rect x={x} y={y} width={w} height={h} fill="#1A0706" opacity={0.62} />
          </Art>
        </Part>
        <Part box={whole} style={lit}>
          <Art>
            <Defs>
              <LinearGradient id="rollBeam" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFF0C4" stopOpacity={0.38} />
                <Stop offset="0.7" stopColor="#FFF0C4" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={`M${mid - lamp * 0.46} ${y - 7}h${lamp * 0.92}L${x + w - thick} ${y + h * 0.8}H${x + thick}z`} fill="url(#rollBeam)" />
            <Rect x={mid - lamp * 0.44} y={y - 8.500} width={lamp * 0.88} height={2.6} rx={1.3} fill="#FFF8DE" />
          </Art>
        </Part>
      </Part>
      <Arrive clock={clock} kind="fade" at={at + 300} box={hanging.label}>
        <Label box={hanging.label} n={n} thing={thing} day={day} by={by} numbered={numbered} grand={grand} />
      </Arrive>
      <Poke box={hanging.frame} onPoke={swing.poke} />
    </>
  );
});

/** A gilt frame, or a black one with a gilt slip: four mitred lengths of moulding, lit from above. */
function Frame({ box: [x, y, w, h], thick: t, dark }: { box: Box; thick: number; dark: boolean }) {
  const tone = dark ? ['#4A3A30', '#33261E', '#1F1611', '#120C09'] : ['#FBE7A6', '#E2B95A', '#B07F27', '#8A5F16'];
  const side = (inset: number, d: number, colours: readonly string[]) => {
    const [l, u, r, b] = [x + inset, y + inset, x + w - inset, y + h - inset];
    return [
      <Path key="t" d={`M${l} ${u}H${r}l-${d} ${d}H${l + d}z`} fill={colours[0]} />,
      <Path key="l" d={`M${l} ${u}V${b}l${d} -${d}V${u + d}z`} fill={colours[1]} />,
      <Path key="r" d={`M${r} ${u}V${b}l-${d} -${d}V${u + d}z`} fill={colours[2]} />,
      <Path key="b" d={`M${l} ${b}H${r}l-${d} -${d}H${l + d}z`} fill={colours[3]} />,
    ];
  };
  const flip = [tone[3], tone[2], tone[1], tone[0]];
  const beads = (inset: number) => {
    const [l, u, r, b] = [x + inset, y + inset, x + w - inset, y + h - inset];
    return `M${l} ${u}H${r}V${b}H${l}z`;
  };
  return (
    <>
      <Defs>
        <Gold />
      </Defs>
      {/* Its shadow on the wall, with a hole in it for the picture, which is already there. */}
      {[0, 1, 2].map((n) => (
        <Path key={n} d={`M${x + 4 + n * 2} ${y + 7 + n * 3}h${w + n}v${h + n}h${-w - n}zM${x + t} ${y + t}h${w - 2 * t}v${h - 2 * t}h${2 * t - w}z`} fillRule="evenodd" fill="#1D0605" opacity={0.19} />
      ))}
      {side(0, t * 0.42, tone)}
      {side(t * 0.42, t * 0.34, flip)}
      {side(t * 0.76, t * 0.24, dark ? ['#FBE7A6', '#E2B95A', '#B07F27', '#8A5F16'] : tone)}
      <Path d={beads(t * 0.42)} fill="none" stroke={dark ? '#C39536' : '#FFF3C4'} strokeWidth={dark ? 0.9 : t * 0.14} strokeDasharray={dark ? undefined : `${t * 0.02} ${t * 0.3}`} strokeLinecap="round" opacity={0.9} />
      <Rect x={x + 0.4} y={y + 0.4} width={w - 0.8} height={h - 0.8} fill="none" stroke="#2A1005" strokeOpacity={0.5} strokeWidth={0.8} />
      {/* Carved corners. */}
      {dark
        ? null
        : [
            [x, y, 0],
            [x + w, y, 90],
            [x + w, y + h, 180],
            [x, y + h, 270],
          ].map(([cx, cy, turn]) => (
            <G key={turn} transform={`translate(${cx} ${cy}) rotate(${turn}) scale(${t / 18})`}>
              <Path d="M-1 -1H34Q24 4 23 11Q17 10 14 14Q10 17 11 23Q4 24 -1 34z" fill="url(#lapGold)" stroke="#7A5210" strokeWidth={0.9} />
              <Path d="M4 4Q13 5 14 14M4 4Q5 13 14 14M4 4L17 17M20 5q-4 1 -5 5M5 20q1 -4 5 -5" stroke="#7A5210" strokeWidth={1.1} fill="none" strokeLinecap="round" />
              <Circle cx={6} cy={6} r={2.2} fill="#FFF3C4" />
            </G>
          ))}
    </>
  );
}

/** The day, and who ticked it: in full where it fits, then without the "ticked by", then cut short. */
function dayAndMaker(day: string, by: string | undefined, width: number, size: number): { text: string; size: number } {
  if (!by) return { text: day, size };
  const least = size * 0.86;
  const full = wrapToFit(`${day}, ticked by ${by}`, face.formItalic, { width, size, least, lines: 1 });
  const said = full.lines[0].endsWith('…') ? wrapToFit(`${day}, ${by}`, face.formItalic, { width, size, least, lines: 1 }) : full;
  return { text: said.lines[0], size: said.size };
}

/** The card on the wall beside a picture: its number, what it is, the list it is from, and the day; or, for a group, who ticked it in place of the number. */
function Label({ box: [x, y, w, h], n, thing, day, by, numbered, grand }: { box: Box; n: number; thing: ItemRef; day: string; by?: string; numbered: boolean; grand: boolean }) {
  const pad = w < 112 ? 7 : grand ? 14 : 9;
  const room = w - 2 * pad;
  const small = grand ? 11.5 : 9.2;
  const dated = day ? small * 1.35 : 0;
  const size = grand ? 23 : h > 80 ? 16 : 14;
  /** The title, in what is left when the lines under it are `under` high. */
  const fitted = (under: number) => {
    const left = h - pad * 1.4 - under - 3;
    const lines = Math.max(1, Math.min(3, Math.floor(left / (9.5 * 1.1))));
    let made = wrapToFit(thing.title, face.form, { width: room, size, least: 9.5, lines, single: size * 0.8 });
    // Smaller until the lines it needs are no taller than the room for them.
    for (let at = made.size; made.lines.length * made.size * 1.1 > left && at > 9.5; at -= 0.5) made = wrapToFit(thing.title, face.form, { width: room, size: at, least: 9.5, lines });
    return made;
  };
  // On a small label the list gives way before the title is cut short.
  const first = fitted(small * 1.35 + dated);
  const listed = !first.lines[first.lines.length - 1].endsWith('…');
  const title = listed ? first : fitted(dated);
  const list = wrapToFit(thing.listTitle, face.captionSoft, { width: room, size: small, least: small - 1.4, lines: 1 });
  const dayLine = dayAndMaker(day, by, room, small * 0.94);
  const lined = listed ? small * 1.35 : 0;
  const leading = title.size * 1.1;
  const block = title.lines.length * leading + 3 + lined + dated;
  const top = y + (h - block) / 2;
  const base = top + title.lines.length * leading;
  return (
    <>
      <Art box={[x - 3, y - 3, w + 10, h + 12]}>
        <Rect x={x + 2.500} y={y + 4} width={w} height={h} fill="#1D0605" opacity={0.3} />
        <Rect x={x + 1} y={y + 2} width={w} height={h} fill="#1D0605" opacity={0.25} />
        <Rect x={x} y={y} width={w} height={h} fill="#FBF4E4" />
        <Rect x={x} y={y} width={w} height={1.1} fill="#fff" />
        <Rect x={x + w - 0.8} y={y} width={0.8} height={h} fill="#BBA98A" />
        <Rect x={x} y={y + h - 1} width={w} height={1} fill="#BBA98A" />
      </Art>
      {title.lines.map((line, at) => (
        <Words key={at} x={x + pad} y={top + at * leading + title.size * 0.84} w={w} face={face.form} size={title.size} color="#2A1B14">{line}</Words>
      ))}
      {listed ? <Words x={x + pad} y={base + 3 + small * 0.95} w={w} face={face.captionSoft} size={list.size} color="#7A5E4C">{list.lines[0]}</Words> : null}
      {day ? <Words x={x + pad} y={base + 3 + lined + small * 0.95} w={w} face={face.formItalic} size={dayLine.size} color="#8E3428">{dayLine.text}</Words> : null}
      {!numbered ? null : <Words x={x + w - pad} y={base + 3 + (day ? lined : 0) + small * 0.95} align="right" w={40} face={face.caption} size={small * 0.92} color="#A58D72">{`No. ${n + 1}`}</Words>}
    </>
  );
}

/** Three lights to paint by: morning, noon and evening. */
const LIGHT = [
  { sky: ['#F7C98B', '#F9E9C6'], sun: '#FFF6D6', far: '#B79AA8', mid: '#7D8A9C', near: '#5C7A5A', lit: '#C9B26A', water: '#E8C9A0', dark: '#3B4A45' },
  { sky: ['#6FAED0', '#DCEBE4'], sun: '#FFFBE8', far: '#93B0BC', mid: '#5F8A86', near: '#54803F', lit: '#B9C25A', water: '#9CC8D6', dark: '#2F4A33' },
  { sky: ['#4B4A7C', '#EE9A6B'], sun: '#FFD79A', far: '#7A5F88', mid: '#514A74', near: '#3C4A4E', lit: '#B9785A', water: '#C98A7C', dark: '#25283E' },
] as const;

/** Dabs of paint: short strokes in one colour, so that a flat field looks brushed. */
const dabs = (n: number, count: number, [x, y, w, h]: Box, long: number, slope = 0) =>
  Array.from({ length: count }, (_, i) => `M${(x + wobble(i + n * 31, 3) * w).toFixed(1)} ${(y + wobble(i + n * 31, 5) * h).toFixed(1)}l${(long * (0.5 + wobble(i, 7))).toFixed(1)} ${(slope * long * (0.4 + wobble(i, 9))).toFixed(1)}`).join('');

/** A picture, painted 120 by 90 and made to cover its canvas. */
function Painting({ subject, n, box: [x, y, w, h] }: { subject: Subject; n: number; box: Box }) {
  const s = Math.max(w / 120, h / 90);
  const light = LIGHT[n % 3];
  const id = `rollPaint${subject}${n}`;
  const move = `translate(${x + (w - 120 * s) / 2} ${y + (h - 90 * s) * (subject === 'table' || subject === 'flowers' ? 0.8 : 0.6)}) scale(${s})`;
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light.sky[0]} />
          <Stop offset="0.7" stopColor={light.sky[1]} />
        </LinearGradient>
      </Defs>
      <G transform={move}>
        <Scene subject={subject} n={n} light={light} sky={`url(#${id})`} />
      </G>
    </>
  );
}

function Scene({ subject, n, light, sky }: { subject: Subject; n: number; light: (typeof LIGHT)[number]; sky: string }) {
  switch (subject) {
    case 'fell':
      return <Fell n={n} light={light} sky={sky} />;
    case 'water':
    case 'coast':
      return (
        <>
          <Rect x={-10} y={-20} width={140} height={90} fill={sky} />
          <Circle cx={86} cy={30} r={9} fill={light.sun} />
          <Path d={dabs(n, 26, [0, 2, 118, 34], 13)} stroke="#fff" strokeOpacity={0.3} strokeWidth={2.4} strokeLinecap="round" />
          <Path d={subject === 'water' ? 'M-10 50L8 36L22 42L40 28L58 44L76 38L96 46L130 40V60H-10z' : 'M-10 52L4 40Q18 32 34 42L52 50L60 52V60H-10z'} fill={light.mid} />
          <Path d={subject === 'water' ? 'M22 42L40 28L46 36L36 50z' : 'M4 40Q18 32 34 42L26 52z'} fill={light.lit} opacity={0.55} />
          <Rect x={-10} y={52} width={140} height={60} fill={light.water} />
          <Path d={dabs(n + 3, 60, [-6, 54, 126, 40], 12)} stroke="#fff" strokeOpacity={0.4} strokeWidth={1.300} strokeLinecap="round" />
          <Path d={dabs(n + 5, 44, [-6, 56, 126, 40], 12)} stroke={light.mid} strokeOpacity={0.45} strokeWidth={1.600} strokeLinecap="round" />
          <Path d={dabs(n + 6, 16, [78, 54, 10, 34], 10)} stroke={light.sun} strokeOpacity={0.9} strokeWidth={1.800} strokeLinecap="round" />
          {/* A little boat. */}
          <Path d="M42 66h26l-5 7h-16z" fill="#7A2F22" />
          <Path d="M54 65V38Q68 50 67 63z" fill="#FFF6E2" />
          <Path d="M52 65V42Q43 54 43 63z" fill="#F0DDBB" />
          <Path d="M53 66V36" stroke="#4A2A16" strokeWidth={1.1} />
          <Path d="M46 75q8 3 16 0M49 79q6 2 11 0" stroke="#7A2F22" strokeOpacity={0.5} strokeWidth={1.600} strokeLinecap="round" fill="none" />
        </>
      );
    case 'ground':
      return (
        <>
          <Rect x={-10} y={-20} width={140} height={90} fill="#27335E" />
          <Path d={dabs(n, 40, [-6, -4, 126, 40], 14)} stroke="#4A5A93" strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
          <Path d="M-10 54V44L4 38L14 44V38L26 32L38 38V44L50 38L62 44V54z" fill="#3A2A3E" />
          <Path d="M7 50h3v-4h-3zM20 48h3v-5h-3zM29 49h3v-4h-3zM52 49h3v-4h-3z" fill="#FFCF7A" />
          <Path d="M30 54L42 38H122V54z" fill="#7C2A2E" />
          <Path d="M42 38H122V35H40z" fill="#E6E0D2" />
          <Path d={dabs(n + 2, 70, [40, 42, 78, 11], 2)} stroke="#F2D9B8" strokeOpacity={0.8} strokeWidth={1.800} strokeLinecap="round" />
          {[22, 98].map((px) => (
            <G key={px}>
              <Path d={`M${px} 54V8`} stroke="#8C93A8" strokeWidth={1.600} />
              <Rect x={px - 8} y={3} width={16} height={8} rx={1} fill="#FFF8DC" />
              <Path d={`M${px - 8} 11L${px - 34} 62H${px + 34}L${px + 8} 11z`} fill="#FFF3C4" opacity={0.13} />
            </G>
          ))}
          <Path d="M-10 54H130V100H-10z" fill="#4E8A3C" />
          <Path d="M-10 60H130V67H-10zM-10 75H130V85H-10z" fill="#5D9C46" />
          <Path d={dabs(n + 4, 60, [-6, 56, 126, 34], 7)} stroke="#93C05E" strokeOpacity={0.5} strokeWidth={1.300} strokeLinecap="round" />
          <Path d="M-10 62H130M58 62L44 92" stroke="#F4F1E2" strokeWidth={1.300} fill="none" />
          <Ellipse cx={52} cy={75} rx={18} ry={6} stroke="#F4F1E2" strokeWidth={1.300} fill="none" />
        </>
      );
    case 'table':
      return (
        <>
          <Rect x={-10} y={-20} width={140} height={90} fill={['#4A5A4E', '#6B4A3A', '#3E4A62'][n % 3]} />
          <Path d={dabs(n, 60, [-6, -10, 126, 66], 11, 0.4)} stroke="#fff" strokeOpacity={0.08} strokeWidth={4} strokeLinecap="round" />
          <Path d="M-10 58H130V110H-10z" fill="#EADFC8" />
          <Path d="M-10 58Q20 62 40 58T90 59T130 57V64Q96 70 60 64T-10 66z" fill="#fff" opacity={0.5} />
          <Path d={dabs(n + 2, 34, [-6, 64, 126, 30], 14, 0.1)} stroke="#B9A98A" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />
          {/* A blue jug, a bowl of lemons, half a loaf. */}
          <Ellipse cx={35} cy={73} rx={20} ry={4} fill="#5A4630" opacity={0.35} />
          <Path d="M22 34Q24 30 34 30T46 34Q44 42 49 52Q52 70 40 73H28Q16 70 19 52Q24 42 22 34z" fill="#35618E" />
          <Path d="M46 36Q60 36 58 50Q56 60 48 60" stroke="#35618E" strokeWidth={3.600} fill="none" />
          <Path d="M22 34L16 31Q22 29 26 31z" fill="#35618E" />
          <Path d="M25 42Q21 52 24 64" stroke="#A9CBE6" strokeWidth={3.400} strokeLinecap="round" fill="none" />
          <Path d="M20 53Q34 58 49 53M20.500 57Q34 62 49.500 57" stroke="#F2EBD8" strokeWidth={1.500} fill="none" />
          <Ellipse cx={84} cy={78} rx={27} ry={4.500} fill="#5A4630" opacity={0.35} />
          {[[70, 57, 7.500], [82, 53, 8], [95, 57, 7.500], [87, 60, 7]].map(([cx, cy, r]) => (
            <G key={cx}>
              <Ellipse cx={cx} cy={cy} rx={r * 1.150} ry={r * 0.9} fill="#E9B320" />
              <Ellipse cx={cx - 2} cy={cy - 2} rx={r * 0.6} ry={r * 0.4} fill="#FBE27A" />
            </G>
          ))}
          <Path d="M58 60H109Q107 78 90 79H77Q60 78 58 60z" fill="#B4513A" />
          <Path d="M62 63Q63 73 74 76" stroke="#F0A88A" strokeWidth={2.600} strokeLinecap="round" fill="none" />
          <Path d="M58 60H109" stroke="#8A3424" strokeWidth={1.800} />
        </>
      );
    case 'lamp':
      return (
        <>
          <Rect x={-10} y={-20} width={140} height={110} fill={['#33505A', '#5A3A4A', '#3A4A38'][n % 3]} />
          <Path d={dabs(n, 60, [-6, -10, 126, 76], 10, 0.6)} stroke="#fff" strokeOpacity={0.07} strokeWidth={4} strokeLinecap="round" />
          {/* A window with the night in it. */}
          <Rect x={8} y={8} width={34} height={42} fill="#18224A" />
          <Circle cx={32} cy={18} r={4.600} fill="#F6EFD2" />
          <Path d="M25 8V50M8 29H42" stroke="#E9DDC4" strokeWidth={1.800} />
          <Rect x={8} y={8} width={34} height={42} fill="none" stroke="#E9DDC4" strokeWidth={2.600} />
          <Rect x={-10} y={72} width={140} height={40} fill="#6B4327" />
          <Path d={dabs(n + 1, 30, [-6, 74, 126, 20], 16)} stroke="#A9744A" strokeOpacity={0.6} strokeWidth={1.600} strokeLinecap="round" />
          <Circle cx={96} cy={30} r={36} fill="#FFD98A" opacity={0.16} />
          <Circle cx={96} cy={30} r={24} fill="#FFD98A" opacity={0.22} />
          <Path d="M96 34V74M88 75H104" stroke="#C39536" strokeWidth={2.200} strokeLinecap="round" />
          <Path d="M88 18H104L111 36H81z" fill="#FFE3A2" />
          <Path d="M81 36H111" stroke="#E0A84A" strokeWidth={1.800} />
          {/* The armchair, with a book left open on its arm. */}
          <Path d="M44 44Q44 34 56 34H70Q82 34 82 44V62H44z" fill="#B4513A" />
          <Path d="M38 56Q38 50 44 50T50 56V64H76V56Q76 50 82 50T88 56V76H38z" fill="#C9634A" />
          <Path d="M50 62H76V69H50z" fill="#D97A5E" />
          <Path d="M50 40Q56 37 64 38M41 54Q43 52 46 53" stroke="#F0A88A" strokeWidth={2} strokeLinecap="round" fill="none" />
          <Path d="M42 76v5M84 76v5" stroke="#3A2010" strokeWidth={2.600} />
          <Path d="M76 49l7 -3l7 3l-1 1.500l-6 -2l-6 2z" fill="#FFF6E2" stroke="#6B4327" strokeWidth={0.6} />
        </>
      );
    default:
      return (
        <>
          <Rect x={-10} y={-20} width={140} height={100} fill={['#8FA7A0', '#C9A46A', '#7A7FA0'][n % 3]} />
          <Path d={dabs(n, 70, [-6, -10, 126, 72], 10, -0.5)} stroke="#fff" strokeOpacity={0.14} strokeWidth={4.500} strokeLinecap="round" />
          <Rect x={-10} y={70} width={140} height={40} fill="#7E5230" />
          <Path d={dabs(n + 1, 30, [-6, 72, 126, 22], 16)} stroke="#C08A56" strokeOpacity={0.6} strokeWidth={1.600} strokeLinecap="round" />
          <Path d="M60 50Q48 34 40 20M60 50Q58 30 60 10M60 50Q72 36 80 18M60 50Q44 42 30 36M60 50Q76 44 90 34" stroke="#4A6B3A" strokeWidth={1.800} fill="none" />
          <Path d={dabs(n + 2, 26, [34, 24, 50, 24], 7, 0.8)} stroke="#5E8A45" strokeWidth={3.400} strokeLinecap="round" />
          {[[40, 19, 9, '#E9B320'], [60, 9, 9.500, '#D9573E'], [81, 17, 8.500, '#F4E3C2'], [29, 35, 7.500, '#C96AA4'], [91, 33, 8, '#E9B320'], [52, 28, 7, '#F4E3C2'], [70, 29, 7.500, '#C96AA4']].map(([cx, cy, r, colour]) => (
            <G key={`${cx}`}>
              {[0, 72, 144, 216, 288].map((turn) => (
                <Ellipse key={turn} cx={cx} cy={Number(cy) - Number(r) * 0.5} rx={Number(r) * 0.36} ry={Number(r) * 0.52} fill={String(colour)} transform={`rotate(${turn} ${cx} ${cy})`} />
              ))}
              <Circle cx={cx} cy={cy} r={Number(r) * 0.26} fill="#5A3A14" />
            </G>
          ))}
          <Ellipse cx={62} cy={81} rx={20} ry={3.600} fill="#2E1808" opacity={0.4} />
          <Path d="M47 46H73Q71 54 76 62Q78 78 68 81H52Q42 78 44 62Q49 54 47 46z" fill="#F2EBD8" />
          <Path d="M74 50Q87 50 85 62Q83 70 76 70" stroke="#F2EBD8" strokeWidth={3.400} fill="none" />
          <Path d="M68 48Q70 58 72 66Q72 76 64 80" stroke="#B9AE92" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} />
          <Path d="M45 62Q60 67 76 62M45 66Q60 71 76 66" stroke="#35618E" strokeWidth={1.600} fill="none" />
        </>
      );
  }
}

/** A fell over a lake, a different one each time: its own ridge, its own light, every other one facing the other way. */
function Fell({ n, light, sky }: { n: number; light: (typeof LIGHT)[number]; sky: string }) {
  const peak = [46, 40, 58, 36, 50][n % 5];
  const top = [16, 21, 12, 24, 18][n % 5];
  const flank: Box = [peak - 34, top + 20, 30, 34];
  const face: Box = [peak + 4, top + 14, 26, 36];
  return (
    <G transform={n % 2 ? 'translate(120 0) scale(-1 1)' : undefined}>
      <Rect x={-10} y={-20} width={140} height={100} fill={sky} />
      <Circle cx={98} cy={20} r={8} fill={light.sun} />
      <Circle cx={98} cy={20} r={14} fill={light.sun} opacity={0.25} />
      <Path d={dabs(n, 60, [-10, -6, 126, 42], 17, -0.05)} stroke="#fff" strokeOpacity={0.24} strokeWidth={1.5} strokeLinecap="round" />
      <Path d={dabs(n + 9, 34, [-10, 18, 126, 26], 14, -0.04)} stroke={light.sun} strokeOpacity={0.35} strokeWidth={1.2} strokeLinecap="round" />
      <Path d={`M-10 52L10 38L24 44L${40 + n * 3} 30L62 42L84 32L104 42L130 34V66H-10z`} fill={light.far} />
      <Path d={dabs(n + 11, 30, [66, 36, 52, 18], 7, 0.5)} stroke="#fff" strokeOpacity={0.16} strokeWidth={1.1} strokeLinecap="round" />
      <Path d={`M-10 62L${peak - 38} 46L${peak - 14} ${top + 12}L${peak - 5} ${top + 3}L${peak} ${top}L${peak + 7} ${top + 5}L${peak + 26} ${top + 16}L${peak + 40} 48L130 58V70H-10z`} fill={light.mid} />
      <Path d={`M${peak} ${top}L${peak + 7} ${top + 5}L${peak + 26} ${top + 16}L${peak + 40} 48L${peak + 24} 62H${peak - 2}L${peak + 5} 42L${peak - 2} 26z`} fill={light.lit} opacity={0.62} />
      <Path d={dabs(n + 2, 46, face, 5, 1.1)} stroke={light.sky[1]} strokeOpacity={0.3} strokeWidth={0.9} strokeLinecap="round" />
      <Path d={dabs(n + 12, 30, face, 5, 1.1)} stroke={light.dark} strokeOpacity={0.2} strokeWidth={0.9} strokeLinecap="round" />
      <Path d={dabs(n + 7, 54, flank, 5, -0.9)} stroke={light.dark} strokeOpacity={0.24} strokeWidth={1} strokeLinecap="round" />
      <Path d={dabs(n + 13, 26, flank, 5, -0.9)} stroke={light.sky[1]} strokeOpacity={0.18} strokeWidth={0.9} strokeLinecap="round" />
      <Path d="M-10 64Q20 56 50 61T130 58V72H-10z" fill={light.near} />
      <Path d={dabs(n + 14, 40, [-8, 61, 128, 5], 5, 0.1)} stroke={light.lit} strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" />
      <Rect x={-10} y={66} width={140} height={14} fill={light.water} />
      <Path d={dabs(n + 4, 50, [-6, 67, 126, 11], 11)} stroke="#fff" strokeOpacity={0.45} strokeWidth={0.8} strokeLinecap="round" />
      <Path d={dabs(n + 5, 30, [peak - 18, 67, 30, 10], 9)} stroke={light.mid} strokeOpacity={0.45} strokeWidth={1.1} strokeLinecap="round" />
      <Path d={dabs(n + 15, 12, [90, 67, 10, 10], 8)} stroke={light.sun} strokeOpacity={0.9} strokeWidth={1} strokeLinecap="round" />
      <Path d="M-10 78Q24 71 58 78T130 76V110H-10z" fill={light.near} />
      <Path d={dabs(n + 6, 130, [-6, 79, 126, 18], 2.4, -1.6)} stroke={light.lit} strokeOpacity={0.55} strokeWidth={0.8} strokeLinecap="round" />
      <Path d={dabs(n + 16, 90, [-6, 79, 126, 18], 2.4, -1.6)} stroke={light.dark} strokeOpacity={0.3} strokeWidth={0.8} strokeLinecap="round" />
      {/* Pines at the water's edge. */}
      {[[16, 88, 1], [30, 89, 0.72], [7, 91, 0.6]].slice(0, 3 - (n % 2)).map(([x, y, k]) => (
        <G key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <Path d="M-1 2V-6H1V2zM0 -34L5 -24H3L8 -15H5L10 -5H-10L-5 -15H-8L-3 -24H-5z" fill={light.dark} />
          <Path d="M-1 -30L-4 -24M-2 -22L-6 -15M-2 -13L-8 -5.500" stroke={light.lit} strokeOpacity={0.5} strokeWidth={0.9} strokeLinecap="round" />
        </G>
      ))}
    </G>
  );
}
