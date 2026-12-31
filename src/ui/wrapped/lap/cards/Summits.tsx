/**
 * Summits: the year's fells stood one on top of another, against a surveyor's
 * staff, with whatever the engine measured them by sketched in behind.
 *
 * They drop into place from the bottom up, the highest first, and a flag goes
 * in the top one. Poked, the pile sways.
 *
 * The pile, the staff and the sketch are to one scale. The engine gives the
 * height of them all and of the highest, which is the one with its name on;
 * the others share the rest between them, near enough evenly, unnamed.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two tops or two hundred: the fells get flatter, and past two dozen one is
 *    drawn for several and a pencilled note says so;
 *  - nothing to measure against (a low pair of tops): no sketch and no note,
 *    the staff alone;
 *  - many times over: a line for each while there is room, else the last;
 *  - a short phone: a shorter pile, all to its own scale.
 */
import { Fragment, memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { inWords, num } from '@/core/wrapped/words';

import { Art, Caption, captionOf, Card, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const SUMMITS_INK = ink.onLight;
const SKY = '#EADFC2';
const DARK = '#1D373D';
/** The most fells drawn one for one. */
const MOST = 24;
const PILE = 232;

export function Summits({ stat, place }: CardProps<'summits'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3200);
  return <Fells stage={stage} clock={clock} stat={stat} />;
}

interface Fell {
  /** Its foot and its height, in stage points. */
  y: number;
  h: number;
  w: number;
  x: number;
  shape: number;
  name?: string;
  metres?: number;
}

/** The fells of the pile from the bottom up, highest first, to the scale of the staff. */
function piled(data: StatOf<'summits'>['data'], ground: number, scale: number): { fells: Fell[]; each: number } {
  const { count, metres, highest } = data;
  const each = Math.ceil(count / MOST);
  const drawn = Math.ceil(count / each);
  // What the named one leaves, shared out: a little more to those lower in the pile, none above the highest.
  const rest = drawn > 1 ? (metres - highest.metres) / (drawn - 1) : 0;
  const lean = drawn > 1 ? Math.min(0.24, Math.max(0, highest.metres / Math.max(rest, 1) - 1)) : 0;
  const fells: Fell[] = [];
  let y = ground;
  for (let at = 0; at < drawn; at++) {
    const share = drawn > 2 ? 1 - (2 * (at - 1)) / (drawn - 2) : 0;
    const high = at === 0 ? highest.metres : rest * (1 + lean * share);
    const h = high * scale;
    const w = Math.max(74, Math.min(248, 64 + h * 0.92));
    fells.push({ y, h, w, x: PILE + (wobble(at, 3) - 0.5) * Math.min(14, 60 / drawn + 4), shape: at % SHAPES.length, ...(at === 0 ? { name: highest.title, metres: highest.metres } : null) });
    y -= h;
  }
  return { fells, each };
}

const Fells = memo(function Fells({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'summits'> }) {
  const { metres, compare, highest } = stat.data;
  // "Four tops stood one on another. Ben Nevis, 2.1 times over. The heights of the summits, ..."
  const said = stat.line.split(/(?<=\.)\s+(?=[A-Z])/);
  const against = compare ? said.find((sentence) => sentence.startsWith(compare.name)) : undefined;
  const caption = { lead: said[0], rest: said.slice(1).filter((sentence) => sentence !== against).join(' '), size: 17, softSize: 15 };
  const captionBottom = stage.bottom - 14;
  const ground = captionBottom - captionOf(caption).height - 34;
  const title = stage.top + 60;
  const summit = title + (against ? 78 : 50);
  const scale = (ground - summit) / metres;
  const { fells, each } = useMemo(() => piled(stat.data, ground, scale), [stat.data, ground, scale]);
  const top = fells[fells.length - 1];
  const sway = usePoke('wob');
  // The pile is soft on its feet: less of a swing than a small thing gets.
  const soft = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(sway.poked.value * Math.PI * 5) * (1 - sway.poked.value) * 1.5}deg` }] }));
  const pile: Box = [PILE - 134, summit - 40, 268, ground - summit + 46];
  // A dozen things may move by themselves; more than that go up a few at a time.
  const lot = Math.ceil(fells.length / 9);
  const lots = useMemo(() => Array.from({ length: Math.ceil(fells.length / lot) }, (_, at) => fells.slice(at * lot, at * lot + lot)), [fells, lot]);
  const pace = Math.min(260, 1500 / lots.length);
  const last = 250 + lots.length * pace;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={SKY} grain={0.24} wall={<Valley stage={stage} ground={ground} />}>
      <Title y={title} headline={stat.headline} against={against} clock={clock} />
      <Sketch clock={clock} compare={compare} metres={metres} ground={ground} scale={scale} />
      <Staff clock={clock} metres={metres} ground={ground} scale={scale} />

      <Part box={pile} pivot="bottom" style={soft}>
        {lots.map((some, at) => {
          const [low, high] = [some[0], some[some.length - 1]];
          return (
            <Arrive key={at} clock={clock} kind="drop" at={250 + at * pace} box={[PILE - 134, high.y - high.h - 4, 268, low.y - high.y + high.h + 10]}>
              <Art>
                {some.map((fell) => (
                  <Hill key={fell.y} fell={fell} at={fells.indexOf(fell)} of={fells.length} />
                ))}
              </Art>
              {at === 0 && some[0].h > 17 ? <Label fell={some[0]} title={highest.title} /> : null}
            </Arrive>
          );
        })}
        <Arrive clock={clock} kind="drop" at={last + 100} box={[top.x - 24, top.y - top.h - 34, 56, 40]}>
          <Flag x={top.x + SHAPES[top.shape].peak * top.w - top.w / 2} y={top.y - top.h} />
        </Arrive>
      </Part>
      {fells[0].h <= 17 ? <Aside clock={clock} at={last} y={ground - 8} text={`highest: ${highest.title}`} /> : null}
      <Poke box={[PILE - 70, summit - 10, 140, Math.min(260, ground - summit - 30)]} onPoke={sway.poke} />

      <Arrive clock={clock} kind="rise" at={last + 200} box={[0, ground + 6, 393, stage.h - ground]}>
        <Caption bottom={captionBottom} {...caption} color="#F6EFDC" soft="#C9D6C4" />
        {each > 1 ? <Words x={366} y={ground + 34} align="right" face={face.hand} size={15} color="#E3CF9C">{`one drawn for every ${inWords(each)}\u00A0`}</Words> : null}
      </Arrive>
    </Card>
  );
});

/** The headline: the height in figures, "m" smaller, the rest in italic; and in pencil, what it comes to. */
function Title({ y, headline, against, clock }: { y: number; headline: string; against?: string; clock: Clock }) {
  const [, value = headline, unit = '', rest = ''] = /^([\d,.]+)\s+(m)\s+(.*)$/.exec(headline) ?? [];
  const size = sizeToFit(value, face.book, 178, 60, 40, -0.03);
  const w = widthOf(value, face.book, size, -1.7);
  const after = 32 + w + 3;
  const note = against ? wrapToFit(against, face.hand, { width: 300, size: 25, least: 18, lines: 1 }) : null;
  const under = note ? widthOf(note.lines[0], face.hand, note.size) : 0;
  return (
    <>
      <Arrive clock={clock} kind="rise" at={0} box={[24, y - 56, 350, 72]}>
        <Words x={30} y={y} face={face.book} size={size} spacing={-1.7} color={DARK}>{value}</Words>
        <Words x={after} y={y} face={face.book} size={size * 0.62} color={DARK}>{unit}</Words>
        <Words x={after + size * 0.62 + 6} y={y} w={180} face={face.bookItalic} size={sizeToFit(rest, face.bookItalic, 361 - after - size * 0.62 - 6, 27, 18)} color={DARK}>{rest}</Words>
      </Arrive>
      {note ? (
        <Arrive clock={clock} kind="rise" at={2100} box={[24, y + 8, 340, 40]}>
          <Words x={33} y={y + 30} face={face.hand} size={note.size} color="#8A4F0C">{note.lines[0]}</Words>
          <Art>
            <Path d={`M34 ${y + 38}q${under * 0.4} 5 ${under * 0.62} 0t${under * 0.42} 1`} stroke="#B9801F" strokeWidth={1.7} strokeLinecap="round" fill="none" />
          </Art>
        </Arrive>
      ) : null}
    </>
  );
}

/** Rolling ground across the whole wall: a smooth line through hills of its own, always the same. */
function ridge(stage: Stage, y: number, high: number, wave: number, seed: number): string {
  const [from, to] = [-stage.left - 10, stage.span - stage.left + 10];
  const at = (x: number) => y - (0.5 + 0.5 * Math.sin(x / wave + seed)) * high - (0.5 + 0.5 * Math.sin(x / (wave * 0.37) + seed * 2.3)) * high * 0.42;
  let d = `M${from} ${stage.h}V${at(from).toFixed(1)}`;
  for (let x = from; x <= to; x += 9) d += `L${x.toFixed(1)} ${at(x).toFixed(1)}`;
  return `${d}V${stage.h}z`;
}

const Valley = memo(function Valley({ stage, ground }: { stage: Stage; ground: number }) {
  const x = -stage.left;
  const w = stage.span;
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="summitsSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F5EFDC" />
          <Stop offset="0.6" stopColor="#EEE1C0" />
          <Stop offset="1" stopColor="#E6CFA0" />
        </LinearGradient>
        <RadialGradient id="summitsSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#F8D98E" stopOpacity={0.95} />
          <Stop offset="0.42" stopColor="#F6D084" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#F3C870" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="summitsNear" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3F6650" />
          <Stop offset="0.25" stopColor="#2C4C3D" />
          <Stop offset="1" stopColor="#1E392E" />
        </LinearGradient>
      </Defs>
      <Rect x={x} width={w} height={stage.h} fill="url(#summitsSky)" />
      <Circle cx={338} cy={stage.top + 236} r={92} fill="url(#summitsSun)" />
      <Circle cx={338} cy={stage.top + 236} r={25} fill="#F1BB55" opacity={0.75} />
      {/* The valley's own hills, a long way off. */}
      <Path d={ridge(stage, ground - 58, 62, 74, 1.1)} fill="#D9C79C" opacity={0.6} />
      <Path d={ridge(stage, ground - 34, 44, 52, 3.4)} fill="#BFB88F" opacity={0.6} />
      <Path d={ridge(stage, ground - 12, 26, 61, 5.2)} fill="#8FA083" opacity={0.75} />
      <Path d={ridge(stage, ground + 1, 6, 96, 2.2)} fill="url(#summitsNear)" />
      <Rect x={PILE - 124} y={ground - 1} width={254} height={6} rx={3} fill="#10211A" opacity={0.45} />
      {/* Drystone walls, and a field or two between them. */}
      <Path d={`M${x} ${ground + 15}q${w * 0.25} 7 ${w * 0.5} 1t${w * 0.5} 3`} stroke="#B9AD86" strokeOpacity={0.75} strokeWidth={2.4} strokeDasharray="4.500 1.200 3 1.200 5.500 1.300" fill="none" />
      <Path d={`M${x} ${ground + 16.600}q${w * 0.25} 7 ${w * 0.5} 1t${w * 0.5} 3`} stroke="#14261D" strokeOpacity={0.5} strokeWidth={1.2} fill="none" />
    </Room>
  );
});

/** The staff: red and white lengths, a hundred metres each while there is room. */
function Staff({ clock, metres, ground, scale }: { clock: Clock; metres: number; ground: number; scale: number }) {
  const each = [100, 200, 500, 1000, 2000, 5000, 10000].find((length) => length * scale >= 9) ?? 20000;
  const [x, w] = [30, 11];
  const top = ground - metres * scale;
  const bands = Array.from({ length: Math.ceil(metres / each) }, (_, at) => {
    const foot = ground - at * each * scale;
    return { y: Math.max(top, foot - each * scale), h: Math.min(each * scale, foot - top), red: at % 2 === 0 };
  });
  const text = `${num(metres)} m`;
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.02 + 0.98 * easeOut(span(clock.value, 150, 1500)) }] }));
  return (
    <>
      <Part box={[x - 4, top, w + 14, ground - top + 4]} pivot="bottom" style={grow}>
        <Art>
          <Rect x={x + 3.5} y={top + 4} width={w} height={ground - top - 2} fill="#5B3F14" opacity={0.2} />
          <Rect x={x} y={top} width={w} height={ground - top + 4} fill="#FBF5E6" />
          {bands.map(({ y, h, red }, at) => (red ? <Rect key={at} x={x} y={y} width={w} height={h} fill="#BE3B34" /> : null))}
          <Rect x={x + 1.4} y={top} width={2.2} height={ground - top + 4} fill="#fff" opacity={0.4} />
          <Rect x={x + w - 3} y={top} width={3} height={ground - top + 4} fill="#3A1410" opacity={0.2} />
          <Rect x={x} y={top} width={w} height={ground - top + 4} fill="none" stroke="#4A2A18" strokeWidth={0.9} />
        </Art>
      </Part>
      <Arrive clock={clock} kind="fade" at={1700} box={[x, top - 16, 330, 20]}>
        <Art>
          <Path d={`M${x} ${top}H362`} stroke={DARK} strokeWidth={1.1} />
        </Art>
        <Words x={x + 17} y={top - 5} face={face.mono} size={11} color={DARK}>{text}</Words>
      </Arrive>
    </>
  );
}

/** The thing the pile is measured by, sketched behind it once for every time it goes in. */
function Sketch({ clock, compare, metres, ground, scale }: { clock: Clock; compare: StatOf<'summits'>['data']['compare']; metres: number; ground: number; scale: number }) {
  if (!compare) return null;
  const each = compare.metres * scale;
  const whole = Math.max(1, Math.floor(metres / compare.metres));
  const all = each >= 46;
  const box: Box = [40, ground - metres * scale - 4, 340, metres * scale + 8];
  const times = (n: number) => (n === 1 ? compare.name : n === 2 ? 'twice over' : `${inWords(n)} times over`);
  return (
    <Arrive clock={clock} kind="fade" at={1750} box={box}>
      <Art>
        <Defs>
          <ClipPath id="summitsUnder">
            <Rect x={40} y={ground - metres * scale} width={340} height={metres * scale} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#summitsUnder)">
          {(all ? Array.from({ length: whole + 1 }, (_, at) => at) : []).map((at) => {
            const foot = ground - at * each;
            const [l, w] = [68, 312];
            // One big hill in a surveyor's dashes: a long shoulder on the left, a steep face on the right.
            const d = `M${l} ${foot}q${w * 0.1} ${-each * 0.34} ${w * 0.2} ${-each * 0.52}t${w * 0.17} ${-each * 0.36}q${w * 0.06} ${-each * 0.12} ${w * 0.14} ${-each * 0.12}t${w * 0.11} ${each * 0.13}q${w * 0.05} ${each * 0.14} ${w * 0.12} ${each * 0.36}t${w * 0.26} ${each * 0.51}z`;
            return <Path key={at} d={d} fill="#B08A3E" fillOpacity={0.1} stroke="#8A6420" strokeOpacity={0.75} strokeWidth={1.2} strokeDasharray="5 4" />;
          })}
        </G>
        {Array.from({ length: whole }, (_, at) => at + 1).map((n) =>
          all || n === whole ? <Path key={n} d={`M46 ${ground - n * each}H374`} stroke="#8A6420" strokeOpacity={0.8} strokeWidth={1} strokeDasharray="1.300 3.400" /> : null,
        )}
      </Art>
      {Array.from({ length: whole }, (_, at) => at + 1).map((n) => {
        if (!all && n !== whole) return null;
        const y = ground - n * each;
        return (
          <Fragment key={n}>
            <Words x={47} y={y + 15} w={120} face={face.hand} size={16.5} color="#7A4E10">{times(n)}</Words>
            <Words x={47} y={y + 27} w={120} face={face.monoLight} size={9.5} color="#7A5A2A">{`${num(n * compare.metres)} m`}</Words>
          </Fragment>
        );
      })}
    </Arrive>
  );
}

/** Outlines of fells, foot to foot in a unit square: where the summit is, the line of the ground, and the crag that is in shadow. */
const SHAPES: { peak: number; line: [number, number][]; shade: [number, number][] }[] = [
  // A saddle: two tops, the right one the higher.
  { peak: 0.6, line: [[0, 0], [0.09, 0.2], [0.19, 0.5], [0.3, 0.8], [0.36, 0.87], [0.44, 0.8], [0.52, 0.92], [0.6, 1], [0.68, 0.86], [0.8, 0.5], [0.91, 0.19], [1, 0]], shade: [[0.6, 1], [0.57, 0.78], [0.62, 0.6], [0.53, 0.4], [0.58, 0.2], [0.5, 0]] },
  // A long whaleback.
  { peak: 0.48, line: [[0, 0], [0.07, 0.25], [0.17, 0.6], [0.29, 0.88], [0.4, 0.98], [0.48, 1], [0.6, 0.97], [0.74, 0.83], [0.86, 0.5], [0.95, 0.18], [1, 0]], shade: [[0.48, 1], [0.52, 0.76], [0.45, 0.56], [0.52, 0.34], [0.42, 0.16], [0.46, 0]] },
  // A sharp one with a shoulder.
  { peak: 0.46, line: [[0, 0], [0.1, 0.22], [0.2, 0.46], [0.3, 0.66], [0.38, 0.86], [0.46, 1], [0.53, 0.88], [0.62, 0.72], [0.72, 0.62], [0.82, 0.38], [0.92, 0.15], [1, 0]], shade: [[0.46, 1], [0.44, 0.8], [0.5, 0.62], [0.43, 0.44], [0.49, 0.22], [0.41, 0]] },
  // Crags on the left, a slope on the right.
  { peak: 0.36, line: [[0, 0], [0.06, 0.24], [0.13, 0.42], [0.17, 0.66], [0.25, 0.8], [0.29, 0.95], [0.36, 1], [0.48, 0.9], [0.62, 0.7], [0.78, 0.42], [0.91, 0.16], [1, 0]], shade: [[0.36, 1], [0.41, 0.8], [0.37, 0.6], [0.47, 0.42], [0.42, 0.2], [0.52, 0]] },
  // A round-shouldered pike.
  { peak: 0.54, line: [[0, 0], [0.11, 0.17], [0.23, 0.4], [0.33, 0.68], [0.43, 0.9], [0.54, 1], [0.63, 0.93], [0.71, 0.72], [0.81, 0.44], [0.9, 0.2], [1, 0]], shade: [[0.54, 1], [0.5, 0.82], [0.57, 0.64], [0.49, 0.42], [0.55, 0.22], [0.47, 0]] },
];

/** A smooth line through points. */
function smooth(points: readonly (readonly [number, number])[]): string {
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const k = 0.16;
    d += `C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) * k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) * k).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const mix = (from: readonly number[], to: readonly number[], k: number) => `rgb(${from.map((one, at) => Math.round(one + (to[at] - one) * k)).join(',')})`;

/** One fell, as if cut from board and painted: a lit face, a face in shadow, crags, contour lines and a foot. */
function Hill({ fell: { x, y, h, w, shape }, at, of }: { fell: Fell; at: number; of: number }) {
  const { line, shade, peak } = SHAPES[shape];
  const [l, foot] = [x - w / 2, y - 3];
  const tall = h - 3;
  const put = ([px, py]: readonly [number, number]): [number, number] => [l + px * w, foot - py * tall];
  const outline = `${smooth(line.map(put))}z`;
  // Farther up, more air between: the fells pale towards the top of the pile.
  const k = of > 1 ? at / (of - 1) : 0;
  const lit = mix([92, 124, 118], [142, 168, 158], k);
  const dim = mix([24, 48, 56], [62, 98, 102], k);
  const right = line.filter(([px]) => px > peak);
  const shadow = `${shade.map((point, n) => `${n ? 'L' : 'M'}${put(point).map((v) => v.toFixed(1)).join(' ')}`).join('')}L${(l + w).toFixed(1)} ${foot}${[...right].reverse().map((point) => `L${put(point).map((v) => v.toFixed(1)).join(' ')}`).join('')}z`;
  const id = `summitsHill${at}`;
  const fine = h > 34;
  const contour = (part: number) => smooth(line.filter(([px]) => px > 0.02 && px < 0.98).map(([px, py]) => put([peak + (px - peak) * (0.99 - part * 0.12), py * part])));
  return (
    <G>
      <Defs>
        <ClipPath id={id}>
          <Path d={outline} />
        </ClipPath>
      </Defs>
      <Path d={outline} fill="#3A2A10" opacity={0.16} transform="translate(4 3)" />
      <Path d={outline} fill={lit} />
      <G clipPath={`url(#${id})`}>
        <Path d={shadow} fill={dim} />
        {fine ? (
          <>
            {/* Gullies and crags running down from the ridge. */}
            {shade.slice(0, 5).map((point, n) => {
              const [gx, gy] = put(point);
              const run = tall * (0.16 + wobble(at * 9 + n, 4) * 0.14);
              return (
                <Fragment key={n}>
                  <Path d={`M${gx} ${gy}l${(-w * 0.07 - wobble(at + n, 5) * w * 0.06).toFixed(1)} ${run.toFixed(1)}l${(w * 0.035).toFixed(1)} ${(-run * 0.2).toFixed(1)}l${(w * 0.02).toFixed(1)} ${(run * 0.32).toFixed(1)}z`} fill={dim} opacity={0.55} />
                  <Path d={`M${gx} ${gy}l${(w * 0.08 + wobble(at + n, 6) * w * 0.05).toFixed(1)} ${(run * 1.05).toFixed(1)}l${(-w * 0.045).toFixed(1)} ${(-run * 0.3).toFixed(1)}z`} fill={lit} opacity={0.3} />
                </Fragment>
              );
            })}
            {[0.84, 0.66, 0.48, 0.3].map((part) => (
              <Path key={part} d={contour(part)} stroke="#F1E8CF" strokeOpacity={0.2} strokeWidth={0.8} fill="none" />
            ))}
          </>
        ) : null}
      </G>
      <Path d={smooth(line.filter(([px]) => px <= peak).map(put))} stroke="#F4ECD6" strokeOpacity={0.55} strokeWidth={1.1} fill="none" />
      {/* The board it stands on. */}
      <Rect x={l - 4} y={y - 4} width={w + 8} height={4} rx={0.8} fill={mix([20, 38, 44], [48, 80, 84], k)} />
      <Rect x={l - 4} y={y - 4} width={w + 8} height={1.1} fill="#F4ECD6" opacity={0.35} />
    </G>
  );
}

/** The highest fell's name and height, painted on it. */
function Label({ fell, title }: { fell: Fell; title: string }) {
  const { x, y, h, w, metres = 0 } = fell;
  const small = h < 58;
  const text = wrapToFit(title, face.bookItalic, { width: w * (small ? 0.62 : 0.74), size: small ? Math.max(9.5, h * 0.3) : 20, least: 9, lines: h > 96 ? 2 : 1, single: 14 });
  const height = `${num(metres)} m`;
  if (small) return <Words x={x} y={y - h * 0.2 - 3} align="centre" w={w} face={face.bookItalic} size={text.size} color="#F6EFDC">{text.lines[0]}</Words>;
  const base = y - Math.max(22, h * 0.2);
  return (
    <>
      {text.lines.map((line, at) => (
        <Fragment key={at}>
          <Words x={x + 0.8} y={base - 15 - (text.lines.length - 1 - at) * text.size * 1.06 + 1} align="centre" w={w + 20} face={face.bookItalic} size={text.size} color="#122529" opacity={0.7}>{line}</Words>
          <Words x={x} y={base - 15 - (text.lines.length - 1 - at) * text.size * 1.06} align="centre" w={w + 20} face={face.bookItalic} size={text.size} color="#F8F1DE">{line}</Words>
        </Fragment>
      ))}
      <Words x={x + 0.7} y={base + 0.9} align="centre" face={face.mono} size={12} color="#122529" opacity={0.8}>{height}</Words>
      <Words x={x} y={base} align="centre" face={face.mono} size={12} color="#F8F1DE">{height}</Words>
    </>
  );
}

/** The highest one's name, beside it, when it is drawn too thin to carry one. */
function Aside({ clock, at, y, text }: { clock: Clock; at: number; y: number; text: string }) {
  const { lines, size } = wrapToFit(text, face.hand, { width: 92, size: 14.5, least: 11, lines: 2 });
  return (
    <Arrive clock={clock} kind="fade" at={at} box={[270, y - 34, 106, 42]}>
      {lines.map((line, n) => (
        <Words key={n} x={374} y={y - (lines.length - 1 - n) * size} align="right" w={106} face={face.hand} size={size} color={DARK}>{`${line}\u00A0`}</Words>
      ))}
    </Arrive>
  );
}

/** A cairn with a red flag in it. */
function Flag({ x, y }: { x: number; y: number }) {
  return (
    <Art>
      <Path d={`M${x} ${y - 2}v-26`} stroke="#4A2A18" strokeWidth={1.7} strokeLinecap="round" />
      <Path d={`M${x + 0.8} ${y - 28}q6-2.500 11 0.500t11 0q-3.500 4.200-2 8.800-6 1.500-10-.5t-10-.3z`} fill="#C5332D" />
      <Path d={`M${x + 0.8} ${y - 21}q6-2 10-.4t10 .4l.4 1.600q-6 1.500-10-.5t-10-.3z`} fill="#8E1C1A" opacity={0.6} />
      <Path d={`M${x - 8} ${y + 3}l1.500-3.600 5-.8 1.500-2.600 4 .4 1.200 2.600 3 1 .8 3z`} fill="#7D8A84" stroke="#33474A" strokeWidth={0.7} strokeLinejoin="round" />
      <Path d={`M${x - 5.5} ${y - 0.4}h9.500M${x - 1} ${y - 3}l.8 2.600`} stroke="#33474A" strokeWidth={0.6} />
    </Art>
  );
}
