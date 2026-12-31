/**
 * The records of the year: an oak honours board in a clubhouse, under its own
 * brass picture light. A line for each record, lettered in gold leaf: what it
 * was for, what holds it, and the figure.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two or three records: tall lines, larger lettering and a deeper carved
 *    head, on a shorter board;
 *  - up to ten: the lines close up and the carving gives up its room;
 *  - a long name: a second line where the lines are tall enough for one,
 *    otherwise smaller, then cut.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Gold, Shade, Tube } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../tokens';

export const RECORDS_INK = ink.onDark;
const WALL = '#1D2C49';
const LEAF = '#F2CF77';
const LEAF_SOFT = '#EACB86';
const CUT = '#241204';

export function Records({ stat, place, wrapped }: CardProps<'records'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3300);
  return <Board stage={stage} clock={clock} stat={stat} label={wrapped.period.label} />;
}

/** The board, frame and all, and the face of it inside the frame. */
const X = 24;
const W = 345;
const FRAME = 17;
const INNER = X + FRAME + 13;
const INNER_W = W - (FRAME + 13) * 2;

const Board = memo(function Board({ stage, clock, stat, label }: { stage: Stage; clock: Clock; stat: StatOf<'records'>; label: string }) {
  const { records } = stat.data;
  const n = records.length;
  const over = stage.top + OVER;
  const caption = { lead: stat.line };
  const captionBottom = stage.bottom - 24;
  const captionTop = captionBottom - captionOf(caption).height;

  const plan = useMemo(() => {
    const lamp = over + 18;
    const start = lamp + 34;
    const room = captionTop - 40 - start;
    // The lines come first; the carving takes what they can spare.
    const bare = FRAME * 2 + 66 + 12;
    const carving = Math.max(0, Math.min(74, room - bare - n * 50));
    const carved = carving >= 40 ? carving : 0;
    const row = Math.min(92, (room - bare - carved) / n);
    const height = bare + carved + row * n;
    const top = start + Math.max(0, (room - height) * 0.36);
    return { lamp: top - 34, top, height, carved, row, head: top + FRAME + carved + (carved ? 0 : 5), first: top + FRAME + carved + 66 };
  }, [over, captionTop, n]);
  const { lamp, top, height, carved, row, head, first } = plan;
  const face_: Box = [X + FRAME, top + FRAME, W - FRAME * 2, height - FRAME * 2];
  const title = sizeToFit(stat.headline.toUpperCase(), face.engravedBold, INNER_W - 6, 27, 16, 0.05);
  const wob = usePoke('wob');
  const lampBox: Box = [126, lamp - 8, 141, 50];
  const dado = captionTop - 14;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.34}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="recGlow" cx={196.500} cy={top + 30} r={330} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFE2A0" stopOpacity={0.5} />
              <Stop offset="0.42" stopColor="#8E9BC0" stopOpacity={0.2} />
              <Stop offset="1" stopColor="#060B17" stopOpacity={0.5} />
            </RadialGradient>
            <Pattern id="recPaper" width={46} height={64} patternUnits="userSpaceOnUse">
              <G fill="none" stroke="#5B74A8" strokeOpacity={0.34} strokeWidth={1.100} strokeLinecap="round">
                <Path d="M23 6q-9 7-9 15 0 7 9 11 9-4 9-11 0-8-9-15zM23 12v18M18 20l5 4 5-4M0 38q-9 7-9 15 0 7 9 11M46 38q-9 7-9 15 0 7 9 11M0 38q9 7 9 15 0 7-9 11M46 38q9 7 9 15" />
                <Path d="M23 34v5M0 2v4M46 2v4" />
              </G>
            </Pattern>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#recPaper)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#recGlow)" />
          {/* The dado: a rail with dark panelling under it, where the words go. */}
          <Rect x={-stage.left} y={dado} width={stage.span} height={stage.h - dado} fill="#142039" />
          <Rect x={-stage.left} y={dado - 9} width={stage.span} height={9} fill="#2C4068" />
          <Rect x={-stage.left} y={dado - 9} width={stage.span} height={1.800} fill="#7F94C2" opacity={0.8} />
          <Rect x={-stage.left} y={dado - 2} width={stage.span} height={5} fill="#070D1A" opacity={0.55} />
        </Room>
      }>
      <Over y={over} color="#D5DEF2">The honours board</Over>

      <Part box={[X - 8, top - 10, W + 30, height + 34]}>
        <Oak top={top} height={height} head={head} carved={carved} rules={records.slice(0, -1).map((_, at) => first + row * (at + 1))} />
      </Part>

      <Gilt x={196.5} y={head + 31} size={title} w={INNER_W + 20} spacing={title * 0.05}>{stat.headline.toUpperCase()}</Gilt>
      <Words x={196.5} y={head + 51.500} align="centre" w={150} face={face.engravedBold} size={12.500} spacing={2.4} color={LEAF_SOFT}>{label.toUpperCase()}</Words>

      {records.map((record, at) => (
        <Arrive key={`${record.id}${at}`} clock={clock} kind="fade" at={650 + at * Math.min(230, 1500 / n)} box={[INNER, first + row * at, INNER_W, row]}>
          <Row record={record} y={first + row * at} h={row} />
        </Arrive>
      ))}

      <Part box={face_} clip>
        <Sheen clock={clock} box={face_} />
      </Part>

      <Part box={lampBox} pivot="top" style={wob.style}>
        <Lamp y={lamp} />
      </Part>

      <Arrive clock={clock} kind="rise" at={2200} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F3EBD6" soft="#C9D2E8" />
      </Arrive>
      <Poke box={lampBox} onPoke={wob.poke} />
    </Card>
  );
});

/** A line in gold leaf: the cut edge in shadow, the leaf, and the light along its top. */
function Gilt({ x, y, size, w, spacing, align = 'centre', children }: { x: number; y: number; size: number; w: number; spacing?: number; align?: 'left' | 'centre' | 'right'; children: string }) {
  const same = { align, w, face: face.engravedBold, size, spacing };
  return (
    <>
      <Words {...same} x={x + 0.9} y={y + 1.5} color={CUT}>{children}</Words>
      <Words {...same} x={x - 0.3} y={y - 0.6} color="#FFF3C8">{children}</Words>
      <Words {...same} x={x} y={y} color={LEAF}>{children}</Words>
    </>
  );
}

type Held = StatOf<'records'>['data']['records'][number];

/** One record: what it is for, what holds it, and by how much. */
const Row = memo(function Row({ record, y, h }: { record: Held; y: number; h: number }) {
  const k = Math.max(0, Math.min(1, (h - 32) / 46));
  const tight = h < 32;
  const figure = sizeToFit(record.display, face.engravedBold, 104, tight ? 16 : 19 + 9 * k, 12);
  const wide = INNER_W - 112;
  const small = sizeToFit(record.label.toUpperCase(), face.engravedBold, wide, tight ? 7.8 : 8.5 + 2.5 * k, 7, 0.13);
  const name = wrapToFit(record.thing.title, face.book, { width: wide, size: tight ? 12.5 : 15 + 7 * k, least: 11, lines: h >= 47 ? 2 : 1, single: 13.5 });
  const lead = name.size * 1.1;
  const gap = tight ? 1.2 : 2 + 4 * k;
  const block = small * 0.74 + gap + name.lines.length * lead;
  const top = y + (h - block) / 2;
  const base = top + small * 0.74 + gap + lead * 0.82;
  return (
    <>
      <Words x={INNER} y={top + small * 0.74} w={wide + 10} face={face.engravedBold} size={small} spacing={small * 0.13} color={LEAF_SOFT}>{record.label.toUpperCase()}</Words>
      {[true, false].map((under) =>
        name.lines.map((line, at) => (
          <Words key={`${under}${at}`} x={INNER + (under ? 0.7 : 0)} y={base + at * lead + (under ? 1.2 : 0)} w={wide + 6} face={face.book} size={name.size} color={under ? CUT : '#FBE7B0'}>{line}</Words>
        )),
      )}
      <Gilt x={INNER + INNER_W} y={y + h / 2 + figure * 0.35} align="right" w={120} size={figure}>{record.display}</Gilt>
    </>
  );
});

/** Light going once across the gold, after the last line is on. */
function Sheen({ clock, box }: { clock: Clock; box: Box }) {
  const { u } = useOrigin();
  const [x, y, w, h] = box;
  const style = useAnimatedStyle(() => {
    const k = span(clock.value, 2250, 950);
    return { opacity: k > 0 && k < 1 ? 1 : 0, transform: [{ translateX: (-130 + k * (w + 150)) * u }] };
  });
  return (
    <Part box={[x, y, 130, h]} style={style}>
      <Art>
        <Defs>
          <LinearGradient id="recSheen" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFF3C8" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FFF3C8" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#FFF3C8" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={`M${x + 60} ${y}h70L${x + 70} ${y + h}H${x}z`} fill="url(#recSheen)" />
      </Art>
    </Part>
  );
}

/** The board: an oak frame with mitred corners round three planks, a carved head, and a gilt rule under each line. */
const Oak = memo(function Oak({ top, height, head, carved, rules }: { top: number; height: number; head: number; carved: number; rules: number[] }) {
  const [x0, y0, x1, y1] = [X, top, X + W, top + height];
  const [a0, b0, a1, b1] = [x0 + FRAME, y0 + FRAME, x1 - FRAME, y1 - FRAME];
  const grain = useMemo(() => figure(a0, b0, a1, b1), [a0, b0, a1, b1]);
  const plank = (a1 - a0) / 3;
  return (
    <Art>
      <Defs>
        <LinearGradient id="recOak" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#8A5528" />
          <Stop offset="0.4" stopColor="#6F401B" />
          <Stop offset="1" stopColor="#4B280E" />
        </LinearGradient>
        <LinearGradient id="recRail" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C98C50" />
          <Stop offset="0.5" stopColor="#8C5526" />
          <Stop offset="1" stopColor="#5A3011" />
        </LinearGradient>
        <LinearGradient id="recStile" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#B87B42" />
          <Stop offset="0.5" stopColor="#84501F" />
          <Stop offset="1" stopColor="#532C0F" />
        </LinearGradient>
        <RadialGradient id="recLit" cx={196.500} cy={top - 10} r={Math.max(230, height * 0.86)} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFE3A0" stopOpacity={0.36} />
          <Stop offset="0.45" stopColor="#FFC870" stopOpacity={0.09} />
          <Stop offset="1" stopColor="#1A0A02" stopOpacity={0.4} />
        </RadialGradient>
        <Gold />
      </Defs>
      <Shade x={x0} y={y0} w={W} h={height} rx={2} far={12} color="#04070F" strength={0.6} />
      {/* The planks. */}
      <Rect x={a0} y={b0} width={a1 - a0} height={b1 - b0} fill="url(#recOak)" />
      <Path d={grain.lines} stroke="#331905" strokeOpacity={0.34} strokeWidth={0.900} fill="none" />
      <Path d={grain.pale} stroke="#D79A5C" strokeOpacity={0.2} strokeWidth={0.900} fill="none" />
      <Path d={grain.flecks} stroke="#E2AC70" strokeOpacity={0.13} strokeWidth={1.300} strokeLinecap="round" fill="none" />
      <Path d={`M${a0 + plank} ${b0}V${b1}M${a0 + plank * 2} ${b0}V${b1}`} stroke="#241003" strokeOpacity={0.55} strokeWidth={1.300} />
      <Path d={`M${a0 + plank + 1.3} ${b0}V${b1}M${a0 + plank * 2 + 1.3} ${b0}V${b1}`} stroke="#D79A5C" strokeOpacity={0.25} strokeWidth={0.800} />
      <Rect x={a0} y={b0} width={a1 - a0} height={b1 - b0} fill="url(#recLit)" />
      {/* The frame, with its shadow falling inside it. */}
      <Path d={`M${a0} ${b0}H${a1}v7H${a0 + 6}V${b1}h-6z`} fill="#1A0A02" opacity={0.42} />
      <Path d={`M${x0} ${y0}H${x1}L${a1} ${b0}H${a0}z`} fill="url(#recRail)" />
      <Path d={`M${x0} ${y0}L${a0} ${b0}V${b1}L${x0} ${y1}z`} fill="url(#recStile)" />
      <Path d={`M${x1} ${y0}L${a1} ${b0}V${b1}L${x1} ${y1}z`} fill="#653713" />
      <Path d={`M${x0} ${y1}H${x1}L${a1} ${b1}H${a0}z`} fill="#7A471C" />
      <Path d={`M${x0} ${y0 + 0.8}H${x1}M${a0} ${b1 + 0.8}H${a1}`} stroke="#F0BE82" strokeOpacity={0.8} strokeWidth={1.500} />
      <Path d={`M${x0 + 0.8} ${y0}V${y1}M${a1 + 0.8} ${b0}V${b1}`} stroke="#E3AC6C" strokeOpacity={0.55} strokeWidth={1.300} />
      <Rect x={x0 + 6} y={y0 + 6} width={W - 12} height={height - 12} fill="none" stroke="#3A1C07" strokeOpacity={0.65} strokeWidth={1.500} />
      <Rect x={x0 + 7.400} y={y0 + 7.400} width={W - 14.800} height={height - 14.800} fill="none" stroke="#E3AC6C" strokeOpacity={0.35} strokeWidth={0.800} />
      <Path d={`M${x0} ${y0}L${a0} ${b0}M${x1} ${y0}L${a1} ${b0}M${x0} ${y1}L${a0} ${b1}M${x1} ${y1}L${a1} ${b1}`} stroke="#241003" strokeOpacity={0.6} strokeWidth={1} />
      <Rect x={a0 + 5} y={b0 + 5} width={a1 - a0 - 10} height={b1 - b0 - 10} fill="none" stroke="url(#lapGold)" strokeWidth={1.300} />
      {/* The heading's rules, and one between lines. */}
      <Path d={`M${INNER + 4} ${head + 47.500}h88M${INNER + INNER_W - 92} ${head + 47.500}h88`} stroke={LEAF_SOFT} strokeOpacity={0.8} strokeWidth={1.100} />
      <Path d={`M${INNER + 92} ${head + 47.500}l4-3.500 4 3.500-4 3.500zM${INNER + INNER_W - 92} ${head + 47.500}l-4-3.500-4 3.500 4 3.500z`} fill={LEAF_SOFT} />
      {rules.map((y) => (
        <G key={y}>
          <Path d={`M${INNER} ${y + 1.2}h${INNER_W}`} stroke={CUT} strokeOpacity={0.6} strokeWidth={0.900} />
          <Path d={`M${INNER} ${y}h${INNER_W}`} stroke={LEAF_SOFT} strokeOpacity={0.55} strokeWidth={0.800} />
        </G>
      ))}
      {carved ? <Laurel cy={top + FRAME + 8 + carved / 2} k={carved / 74} /> : null}
    </Art>
  );
});

const LEAVES = [0, 1, 2, 3, 4, 5, 6].flatMap((at) =>
  [1, -1].map((side) => {
    // Up the arm of a wreath, from the knot at the bottom.
    const a = (90 - side * (16 + at * 21)) * (Math.PI / 180);
    const [x, y] = [Math.cos(a) * 25, Math.sin(a) * 25];
    return { x, y, turn: (a * 180) / Math.PI - side * 90, side, size: 1 - at * 0.05 };
  }),
);

/** A carved laurel wreath with a star in it, picked out in gold, and a scroll either side. */
function Laurel({ cy, k }: { cy: number; k: number }) {
  const leaf = 'M0 0q5-8 15-6-3 8-15 6z';
  const leafIn = 'M0 0q5 8 15 6-3-8-15-6z';
  return (
    <G transform={`translate(196.5 ${cy}) scale(${k})`}>
      {[true, false].map((under) => (
        <G key={String(under)} transform={under ? 'translate(1.4 2.2)' : undefined}>
          {LEAVES.map(({ x, y, turn, size }, at) => (
            <G key={at} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(2)})`}>
              <Path d={leaf} fill={under ? '#1E0D02' : LEAF} />
              <Path d={leafIn} fill={under ? '#1E0D02' : '#B98A33'} />
              {under ? null : <Path d="M1 0l9-3.500M1 0l9 3.500" stroke="#7E5A14" strokeWidth={0.700} />}
            </G>
          ))}
          <Path d="M0-13l3.800 8.300 9 1-6.700 6.100 1.800 8.900L0 6.900l-7.900 4.400 1.800-8.900-6.700-6.100 9-1z" fill={under ? '#1E0D02' : LEAF} />
          {under ? null : <Path d="M0-13V-1l-12.800-2.700 6.700 6.100M0-1l12.800-2.700M0-1l7.900 12.300M0-1l-7.900 12.300" stroke="#9A6F1E" strokeWidth={0.800} fill="none" />}
          <Path d="M-52 4q14-14 28-3-9-3-12 3-1 6 5 5M-52 4q-12 9-26 3-14-7-34 1M52 4Q38-10 24 1q9-3 12 3 1 6-5 5M52 4q12 9 26 3 14-7 34 1M-70 6q4-10 13-8M70 6q-4-10-13-8" stroke={under ? '#1E0D02' : LEAF_SOFT} strokeWidth={2.300} strokeLinecap="round" fill="none" />
          <Path d="M-5 27q5-5 10 0-5 4-10 0zM-3 28l-7 7M3 28l7 7" stroke={under ? '#1E0D02' : LEAF} strokeWidth={2} fill={under ? '#1E0D02' : LEAF} strokeLinecap="round" />
        </G>
      ))}
    </G>
  );
}

/** Long lines of growth that part round a knot, and the pale flecks quartered oak has. */
function figure(x0: number, y0: number, x1: number, y1: number) {
  let [lines, pale, flecks] = ['', '', ''];
  const h = y1 - y0;
  for (let at = 0; at < 34; at++) {
    const x = x0 + ((at + 0.5) / 34) * (x1 - x0);
    const sway = (seed: number) => (wobble(at, seed) * 5).toFixed(1);
    const d = `M${x.toFixed(1)} ${y0}c${sway(3)} ${(h * 0.3).toFixed(1)} ${sway(5)} ${(h * 0.6).toFixed(1)} ${sway(7)} ${h.toFixed(1)}`;
    if (at % 3 === 1) pale += d;
    else lines += d;
  }
  for (let at = 0; at < 90; at++) {
    const x = x0 + 6 + ((at * 0.7549) % 1) * (x1 - x0 - 16);
    const y = y0 + 6 + ((at * 0.5698) % 1) * (h - 14);
    flecks += `M${x.toFixed(1)} ${y.toFixed(1)}q3 ${(wobble(at, 2) * 1.5).toFixed(1)} ${(5 + ((at * 0.31) % 1) * 5).toFixed(1)}-1.500`;
  }
  return { lines, pale, flecks };
}

/** The brass picture light over the board. */
const Lamp = memo(function Lamp({ y }: { y: number }) {
  return (
    <Art>
      <Defs>
        <Tube />
      </Defs>
      <Path d={`M136 ${y + 25}h121l8 16H128z`} fill="#FFE9B0" opacity={0.28} />
      <Path d={`M196.500 ${y + 36}v-26`} stroke="#6E4D10" strokeWidth={6} strokeLinecap="round" />
      <Path d={`M195.500 ${y + 36}v-26`} stroke="#F3D88C" strokeWidth={2.200} strokeLinecap="round" />
      <Rect x={134} y={y + 6} width={125} height={18} rx={9} fill="url(#lapTube)" />
      <Path d={`M140 ${y + 23.5}h113`} stroke="#FFF6D6" strokeWidth={2.600} strokeLinecap="round" />
      <Ellipse cx={136.500} cy={y + 15} rx={3.500} ry={8} fill="#8A6418" />
      <Ellipse cx={256.500} cy={y + 15} rx={3.500} ry={8} fill="#6E4D10" />
      <Circle cx={196.500} cy={y + 12} r={5.500} fill="#8A6418" />
      <Circle cx={195.500} cy={y + 11} r={3.600} fill="#FFF1BC" />
    </Art>
  );
});
