/**
 * A round number of things ticked by the group, ever: a cake for it. It is
 * white icing on a gold stand, with the headline piped on its side in pink,
 * the way a baker would: the number large, the rest in script over and under.
 * The bag goes across and the number comes out behind it; then a cherry lands
 * on the top. What the thing was is on a paper flag stuck in the icing. Poke
 * the cherry and it hops.
 *
 * How it copes with what a group can hold (see also the README):
 *  - 10 or 10,000: the number is piped as large as the cake is wide;
 *  - a headline that is not a count is piped as words, in up to three lines;
 *  - a long title takes three lines on its flag, shrinks, then is cut;
 *  - a short phone: a lower cake on a shorter stand.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';

import { Pool } from '../../bits';
import { Art, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, widthOf, wrapToFit } from '../../tokens';
import { Foot, footOf } from './saying';

export const GROUP_MILESTONE_INK = ink.onDark;
const WALL = '#C23B6B';
const ARRIVAL = 3900;
const CX = 196.5;
/** Half the cake across, and how far its top is tipped towards you. */
const RX = 156;
const RY = 30;

/** "The group’s 25th thing": the words before the number, the number, its ending, and the words after. */
function piping(headline: string) {
  const found = /^(\D*?)\s*(\d[\d,]*)(st|nd|rd|th)?\s+(.+)$/i.exec(headline);
  return found ? { before: found[1], figure: found[2], small: found[3] ?? '', after: found[4] } : null;
}

export function GroupMilestone({ stat, place }: GroupCardProps<'group-milestone'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Tea stage={stage} clock={clock} stat={stat} />;
}

const Tea = memo(function Tea({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'group-milestone'> }) {
  const caption = { lead: stat.line, size: 17.5, lines: 3 };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const cloth = captionTop - 34;
  const tight = stage.clear < 690;
  /** The stand's plate, the cake on it, and the cake's top. */
  const plate = cloth - (tight ? 62 : 104);
  const room = plate - over;
  const high = Math.min(274, room * 0.6);
  const top = plate - high;
  const left = -stage.left;
  const right = left + stage.span;
  const flag = useMemo(() => wrapToFit(stat.data.thing.title, face.bookItalic, { width: 128, size: 22, least: 12, lines: 3, single: 17 }), [stat.data.thing.title]);

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.18} wall={<Parlour stage={stage} cloth={cloth} top={top} over={over} left={left} right={right} />}>
      <Over x={CX} y={over} color="#FFD3DE" align="centre">Baked for the occasion</Over>
      <Art box={[0, top - 60, 393, cloth - top + 90]}>
        <Stand plate={plate} foot={cloth + 10} />
        <Cake top={top} plate={plate} />
      </Art>
      <Flag clock={clock} lines={flag.lines} size={flag.size} x={290} y={top + 1} tall={Math.min(128, top - over - 26)} />
      <Piped headline={stat.headline} top={top + RY} foot={plate - 26} clock={clock} />
      <Cherry clock={clock} x={100} y={top - 8} />
      <Arrive clock={clock} kind="rise" at={2700} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot x={CX} align="centre" bottom={captionBottom} {...caption} color="#5E1636" soft="#8A3A5C" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** A raspberry wall with a painted sprig, and a table laid with a scalloped cloth. */
const Parlour = memo(function Parlour({ stage, cloth, top, over, left, right }: { stage: Stage; cloth: number; top: number; over: number; left: number; right: number }) {
  const edge = useMemo(() => {
    const made = { hem: `M${left} ${cloth + 12}`, dots: '' };
    for (let x = CX - Math.ceil((CX - left) / 28) * 28; x < right; x += 28) {
      made.hem += `Q${f(x + 14)} ${cloth + 38} ${x + 28} ${cloth + 12}`;
      made.dots += `M${x + 14} ${cloth + 17}h.01`;
    }
    return made;
  }, [cloth, left, right]);
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="cakeWall" x1="0" y1="0" x2="0.3" y2="1">
          <Stop offset="0" stopColor="#D65A85" />
          <Stop offset="0.55" stopColor="#BF3868" />
          <Stop offset="1" stopColor="#8E2350" />
        </LinearGradient>
        <RadialGradient id="cakeLight" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFC4D2" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#FFC4D2" stopOpacity={0} />
        </RadialGradient>
        <Pattern id="cakeSprig" width={52} height={52} patternUnits="userSpaceOnUse">
          <Path d="M13 26q0 -10 0 -16M13 18q-7 0 -8 -7q8 0 8 7zM13 18q7 0 8 -7q-8 0 -8 7zM13 25q-6 1 -8 -4q7 -2 8 4zM13 25q6 1 8 -4q-7 -2 -8 4zM39 52q0 -10 0 -16M39 44q-7 0 -8 -7q8 0 8 7zM39 44q7 0 8 -7q-8 0 -8 7zM39 51q-6 1 -8 -4q7 -2 8 4zM39 51q6 1 8 -4q-7 -2 -8 4z" stroke="#6E1540" strokeOpacity={0.24} strokeWidth={0.9} fill="#6E1540" fillOpacity={0.14} />
          <Path d="M13 8h.01M39 34h.01" stroke="#FFD9E2" strokeOpacity={0.28} strokeWidth={3.6} strokeLinecap="round" />
        </Pattern>
        <LinearGradient id="cakeCloth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF7EE" />
          <Stop offset="1" stopColor="#F0DCD6" />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#cakeWall)" />
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#cakeSprig)" />
      <Ellipse cx={CX} cy={top + 60} rx={300} ry={320} fill="url(#cakeLight)" />
      {/* Paper fans, pinned up for the day, where there is wall enough over the cake. */}
      {top - over > 150 ? [[70, 0.52, 56, 0], [186, 0.27, 42, 2], [318, 0.4, 66, 1]].map(([x, down, r, paint]) => <Fan key={x} x={x} y={over + (top - over) * down} r={r} paint={paint} />) : null}
      <Path d={`M${left} ${cloth - 8}H${right}V${stage.h}H${left}z`} fill="#6E1540" opacity={0.28} />
      <Rect x={left} y={cloth - 4} width={stage.span} height={stage.h - cloth + 4} fill="url(#cakeCloth)" />
      <Rect x={left} y={cloth - 4} width={stage.span} height={2} fill="#fff" />
      <Path d={edge.hem} stroke="#D65A85" strokeWidth={1.6} fill="none" />
      <Path d={edge.hem} stroke="#D65A85" strokeOpacity={0.35} strokeWidth={1.1} fill="none" transform="translate(0 6)" />
      <Path d={edge.dots} stroke="#D65A85" strokeWidth={4.6} strokeLinecap="round" />
    </Room>
  );
});

const FANS = [
  { lit: '#FBE3C4', dark: '#E3B98C', rim: '#D65A85' },
  { lit: '#F28FAC', dark: '#CF5C82', rim: '#FFE9C9' },
  { lit: '#F0C766', dark: '#C9963A', rim: '#FFF6E2' },
] as const;

/** A round of pleated paper with a scalloped edge. */
function Fan({ x, y, r, paint }: { x: number; y: number; r: number; paint: number }) {
  const { lit, dark, rim } = FANS[paint];
  const folds = 44;
  const at = (n: number, q: number) => `${f(x + Math.cos((n / folds) * Math.PI * 2) * q)} ${f(y + Math.sin((n / folds) * Math.PI * 2) * q)}`;
  const wedges = (odd: number) => Array.from({ length: folds / 2 }, (_, n) => `M${f(x)} ${f(y)}L${at(n * 2 + odd, r * (odd ? 0.96 : 1))}L${at(n * 2 + odd + 1, r * (odd ? 1 : 0.96))}z`).join('');
  return (
    <>
      <Circle cx={x + 5} cy={y + 8} r={r + 1} fill="#5E0F34" opacity={0.2} />
      <Circle cx={x + 3} cy={y + 5} r={r} fill="#5E0F34" opacity={0.22} />
      <Path d={wedges(0)} fill={lit} />
      <Path d={wedges(1)} fill={dark} />
      <Circle cx={x} cy={y} r={r * 0.8} stroke={rim} strokeOpacity={0.75} strokeWidth={r * 0.05} fill="none" />
      <Circle cx={x} cy={y} r={r * 0.72} stroke={rim} strokeOpacity={0.5} strokeWidth={r * 0.02} fill="none" />
      <Circle cx={x + 1} cy={y + 2} r={r * 0.24} fill="#5E0F34" opacity={0.3} />
      <Circle cx={x} cy={y} r={r * 0.23} fill={rim} />
      <Circle cx={x} cy={y} r={r * 0.15} fill="none" stroke={dark} strokeWidth={1} />
    </>
  );
}

/** A gilt cake stand: the plate seen a little from above, a turned stem and a foot. */
function Stand({ plate, foot }: { plate: number; foot: number }) {
  const tall = foot - plate;
  return (
    <>
      <Defs>
        <LinearGradient id="cakeGold" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8A6418" />
          <Stop offset="0.2" stopColor="#FFF1BC" />
          <Stop offset="0.45" stopColor="#D9AE4E" />
          <Stop offset="0.75" stopColor="#F4DC92" />
          <Stop offset="1" stopColor="#7A5312" />
        </LinearGradient>
      </Defs>
      <Pool cx={CX + 6} cy={foot - 2} rx={96} ry={10} color="#6E1540" strength={0.42} />
      <Path d={`M${CX - 72} ${foot - 4}q8 -14 48 -18q8 -4 10 -${f(tall * 0.3)}q-12 -6 0 -14q4 -${f(tall * 0.2)} -14 -${f(tall * 0.32)}h56q-18 ${f(tall * 0.12)} -14 ${f(tall * 0.32)}q12 8 0 14q2 ${f(tall * 0.3 - 4)} 10 ${f(tall * 0.3)}q40 4 48 18z`} fill="url(#cakeGold)" />
      <Ellipse cx={CX} cy={foot - 4} rx={72} ry={8} fill="#B98A32" />
      <Ellipse cx={CX} cy={foot - 5.5} rx={70} ry={7} fill="url(#cakeGold)" />
      <Ellipse cx={CX} cy={plate + 8} rx={182} ry={34} fill="#5E3E0C" />
      <Ellipse cx={CX} cy={plate + 2} rx={184} ry={34} fill="url(#cakeGold)" />
      <Path d={Array.from({ length: 31 }, (_, n) => { const a = Math.PI * (0.02 + (n / 30) * 0.96); return `M${f(CX + Math.cos(a) * 182)} ${f(plate + 5 + Math.sin(a) * 33)}h.01`; }).join('')} stroke="#FFF1BC" strokeWidth={5} strokeLinecap="round" />
      <Ellipse cx={CX} cy={plate - 1} rx={174} ry={30} fill="#FFF3DC" />
      <Ellipse cx={CX} cy={plate - 1} rx={166} ry={28} fill="#7E1D49" opacity={0.3} />
    </>
  );
}

/** A point on the front edge of a circle of the cake, `t` from -1 (left) to 1 (right). */
const round = (t: number, y: number, rx = RX) => {
  const a = Math.PI / 2 - (t * Math.PI) / 2;
  return [CX + Math.cos(a) * rx, y + Math.sin(a) * RY * (rx / RX)] as const;
};

/** Shells piped along an edge: a body for each, a dark hollow between, and a light on its shoulder. */
function shells(y: number, many: number, size: number, rx = RX) {
  const made = { body: '', hollow: '', light: '' };
  for (let n = 0; n <= many; n++) {
    const t = -1 + (n / many) * 2;
    const [x, at] = round(t, y, rx);
    // They crowd together where the cake turns away.
    const w = size * (0.45 + 0.62 * Math.cos((t * Math.PI) / 2));
    made.body += `M${f(x - w)} ${f(at)}q0 ${f(-size * 0.95)} ${f(w)} ${f(-size * 0.95)}t${f(w)} ${f(size * 0.95)}q${f(-w * 0.3)} ${f(size * 0.7)} ${f(-w)} ${f(size * 0.7)}t${f(-w)} ${f(-size * 0.7)}z`;
    made.hollow += `M${f(x - w * 0.5)} ${f(at + size * 0.35)}q${f(w * 0.1)} ${f(-size * 0.7)} ${f(w * 0.36)} ${f(-size * 1.05)}M${f(x + w * 0.1)} ${f(at + size * 0.5)}q0 ${f(-size * 0.8)} ${f(-w * 0.02)} ${f(-size * 1.2)}M${f(x + w * 0.62)} ${f(at + size * 0.3)}q${f(-w * 0.14)} ${f(-size * 0.7)} ${f(-w * 0.42)} ${f(-size * 0.98)}`;
    made.light += `M${f(x - w * 0.62)} ${f(at - size * 0.12)}q${f(w * 0.12)} ${f(-size * 0.5)} ${f(w * 0.46)} ${f(-size * 0.62)}`;
  }
  return made;
}

/** The cake: smooth royal icing, a swag of pink round the shoulder, and shells along both edges. */
const Cake = memo(function Cake({ top, plate }: { top: number; plate: number }) {
  const { upper, lower, swags, bows, rosettes } = useMemo(() => {
    const drapes: string[] = [];
    let knots = '';
    const many = 7;
    for (let n = 0; n < many; n++) {
      const [a, b] = [round(-1 + (n / many) * 2, top + 13), round(-1 + ((n + 1) / many) * 2, top + 13)];
      const deep = 15 + 7 * Math.cos(((-1 + ((n + 0.5) / many) * 2) * Math.PI) / 2);
      drapes.push(`M${f(a[0])} ${f(a[1])}Q${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2 + deep * 2)} ${f(b[0])} ${f(b[1])}`);
      if (n) knots += `M${f(a[0])} ${f(a[1])}h.01`;
    }
    const tops = Array.from({ length: 8 }, (_, n) => { const a = (n / 8) * Math.PI * 2 + 0.36; return [CX + Math.cos(a) * 122, top + Math.sin(a) * 21] as const; }).sort((a, b) => a[1] - b[1]);
    return { upper: shells(top + 2, 26, 9.5), lower: shells(plate - 5, 19, 14, RX + 3), swags: drapes.join(''), bows: knots, rosettes: tops };
  }, [top, plate]);
  return (
    <>
      <Defs>
        <LinearGradient id="cakeSide" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#E3C6C4" />
          <Stop offset="0.16" stopColor="#FBF0E8" />
          <Stop offset="0.42" stopColor="#FFFDF8" />
          <Stop offset="0.75" stopColor="#F5E4DE" />
          <Stop offset="1" stopColor="#CFA3AC" />
        </LinearGradient>
        <LinearGradient id="cakeTop" x1="0" y1="0" x2="0.5" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#F8E9E2" />
        </LinearGradient>
      </Defs>
      <Path d={`M${CX - RX} ${top}V${plate - 4}A${RX} ${RY} 0 0 0 ${CX + RX} ${plate - 4}V${top}z`} fill="url(#cakeSide)" />
      <Ellipse cx={CX} cy={top} rx={RX} ry={RY} fill="url(#cakeTop)" />
      <Ellipse cx={CX} cy={top} rx={RX - 34} ry={RY - 8} fill="none" stroke="#EFC9CF" strokeWidth={1.2} strokeDasharray="1 6" strokeLinecap="round" />
      {/* Swags, piped twice over. */}
      <Path d={swags} stroke="#B9788A" strokeOpacity={0.35} strokeWidth={7} strokeLinecap="round" fill="none" transform="translate(1.5 3)" />
      <Path d={swags} stroke="#E57A9C" strokeWidth={6.5} strokeLinecap="round" fill="none" />
      <Path d={swags} stroke="#F9B4C6" strokeWidth={3} strokeDasharray="4 3.5" strokeLinecap="round" fill="none" transform="translate(0 -1)" />
      <Path d={swags} stroke="#E57A9C" strokeWidth={2} strokeLinecap="round" fill="none" transform="translate(0 7.5)" />
      <Path d={bows} stroke="#B9788A" strokeOpacity={0.4} strokeWidth={13} strokeLinecap="round" transform="translate(1.5 2.5)" />
      <Path d={bows} stroke="#C8446E" strokeWidth={12} strokeLinecap="round" />
      <Path d={bows} stroke="#F08AA8" strokeWidth={6} strokeLinecap="round" transform="translate(-1.2 -1.5)" />
      {[upper, lower].map(({ body, hollow, light }, n) => (
        <G key={n}>
          <Path d={body} fill="#B9788A" opacity={0.32} transform="translate(1.5 3)" />
          <Path d={body} fill="#FFFAF3" />
          <Path d={body} stroke="#DDB4B6" strokeWidth={0.8} fill="none" />
          <Path d={hollow} stroke="#DDB4B6" strokeWidth={1.2} strokeLinecap="round" fill="none" />
          <Path d={light} stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" />
        </G>
      ))}
      {/* Rosettes in a ring on the top. */}
      {rosettes.map(([x, y], n) => (
        <G key={n} transform={`translate(${f(x)} ${f(y)})`}>
          <Ellipse cx={2} cy={3} rx={15} ry={7} fill="#B9788A" opacity={0.3} />
          <Path d="M-15 1q-1 -8 7 -9q3 -8 9 -8t9 8q7 2 5 9q-6 7 -15 7t-15 -7z" fill="#F7A9BE" />
          <Path d="M-11 0q8 6 22 0M-8 -6q8 5 16 0M-4 -11q4 3 8 0" stroke="#D65A85" strokeWidth={1.3} strokeLinecap="round" fill="none" />
          <Path d="M-11 -3q2 -4 5 -4M-5 -9q2 -4 5 -4" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </G>
      ))}
    </>
  );
});

/** One piece of piped lettering: the shade under it, the body of the icing, and the light along the top of it. */
function Icing({ x, y, size, type, children, thick }: { x: number; y: number; size: number; type: typeof face.italic | typeof face.display | typeof face.hand; children: string; thick: number }) {
  const common = { x, face: type, size, align: 'centre', w: 330 } as const;
  return (
    <>
      <Words {...common} x={x + thick * 1.1} y={y + thick * 1.7} color="#A8627A" opacity={0.42}>{children}</Words>
      <Words {...common} x={x + thick * 0.45} y={y + thick * 0.75} color="#8E1F4C">{children}</Words>
      <Words {...common} y={y} color="#D43A70">{children}</Words>
      <Words {...common} x={x - thick * 0.32} y={y - thick * 0.42} color="#F27BA0" opacity={0.75}>{children}</Words>
      <Words {...common} x={x + thick * 0.1} y={y + thick * 0.12} color="#D43A70">{children}</Words>
    </>
  );
}

/** The headline on the side of the cake, and the bag that pipes it. */
const Piped = memo(function Piped({ headline, top, foot, clock }: { headline: string; top: number; foot: number; clock: Clock }) {
  const { u } = useOrigin();
  const cut = useMemo(() => piping(headline), [headline]);
  const [from, to] = [top + 39, foot + 12];
  const room = to - from;
  const script = Math.min(27, room * 0.17);
  const across = 236;
  const ending = 0.36;
  let figure = 0;
  let wide = 0;
  if (cut) {
    const ems = widthOf(cut.figure, face.display, 1) + (cut.small ? widthOf(cut.small, face.italic, ending) + 0.04 : 0);
    figure = Math.min(138, (room - script * 2.3) * 0.98, across / ems);
    wide = widthOf(cut.figure, face.display, figure);
  }
  const all = cut ? wide + (cut.small ? widthOf(cut.small, face.italic, figure * ending) + figure * 0.04 : 0) : across;
  const left = CX - all / 2;
  const cap = figure * 0.7;
  const spare = room - cap - script * 1.7;
  const y1 = from + spare * 0.12 + script * 0.75;
  const y2 = y1 + spare * 0.42 + script * 0.2 + cap;
  const y3 = y2 + spare * 0.26 + script * 0.85;
  const thick = Math.max(1.6, figure * 0.028);
  const mid = cut ? y2 - cap * 0.5 : (from + to) / 2;
  const box: Box = [CX - 146, from - 10, 292, room + 26];
  const open = useDerivedValue(() => span(clock.value, 550, 1700));
  const bag = useAnimatedStyle(() => {
    const k = span(clock.value, 550, 1700);
    // Up and down as it goes, then away over the edge of the card.
    const gone = easeOut(span(clock.value, 2250, 700));
    return {
      opacity: span(clock.value, 250, 200) * (1 - span(clock.value, 2650, 300)),
      transform: [{ translateX: (k * 292 + gone * 190) * u }, { translateY: (Math.sin(k * 30) * cap * 0.36 * (1 - gone) - gone * 150) * u }],
    };
  });
  const words = useMemo(() => (cut ? null : wrapToFit(headline, face.italic, { width: across, size: 38, least: 18, lines: 3 })), [cut, headline]);
  return (
    <>
      <Unroll box={box} open={open} grow="right">
        {cut ? (
          <>
            <Icing x={CX} y={y1} size={sizeToFit(cut.before, face.italic, 210, script, 14)} type={face.italic} thick={1.2}>{cut.before}</Icing>
            <Icing x={left + wide / 2} y={y2} size={figure} type={face.display} thick={thick}>{cut.figure}</Icing>
            {cut.small ? (
              <Icing x={left + wide + figure * 0.04 + widthOf(cut.small, face.italic, figure * ending) / 2} y={y2 - cap * 0.62} size={figure * ending} type={face.italic} thick={Math.max(1.1, thick * 0.5)}>
                {cut.small}
              </Icing>
            ) : null}
            <Icing x={CX} y={y3} size={sizeToFit(cut.after, face.italic, 210, script, 14)} type={face.italic} thick={1.2}>{cut.after}</Icing>
          </>
        ) : (
          words?.lines.map((line, n) => (
            <Icing key={n} x={CX} y={(from + to) / 2 + (n - (words.lines.length - 1) / 2) * words.size * 1.1 + words.size * 0.3} size={words.size} type={face.italic} thick={1.5}>{line}</Icing>
          ))
        )}
      </Unroll>
      <Part box={[box[0] - 6, mid - 96, 90, 104]} style={bag}>
        <Art>
          <Defs>
            <LinearGradient id="cakeBag" x1="0" y1="0" x2="1" y2="0.6">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.6" stopColor="#E9DDE6" />
              <Stop offset="1" stopColor="#B79BB0" />
            </LinearGradient>
          </Defs>
          <G transform={`translate(${box[0]} ${mid})`}>
            <Path d="M0 0l13 -21l10 8z" fill="#9AA3B0" />
            <Path d="M0 0l13 -21l4 3z" fill="#E6EBF2" />
            <Path d="M12 -22Q22 -62 52 -80Q70 -84 72 -66Q68 -36 24 -12z" fill="url(#cakeBag)" />
            <Path d="M18 -30q18 -14 40 -44M22 -20q22 -14 44 -40" stroke="#B79BB0" strokeWidth={1.2} fill="none" />
            <Path d="M52 -80q-4 -10 6 -12q4 8 8 0q10 4 8 14q-2 10 -8 6t-14 -8z" fill="#E9DDE6" stroke="#B79BB0" strokeWidth={1} />
          </G>
        </Art>
      </Part>
    </>
  );
});

/** A paper flag on a stick, stood in the icing, with the thing on it. */
const Flag = memo(function Flag({ clock, lines, size, x, y, tall }: { clock: Clock; lines: string[]; size: number; x: number; y: number; tall: number }) {
  const leading = size * 1.14;
  const h = lines.length * leading + 22;
  const w = Math.min(160, Math.max(86, ...lines.map((line) => widthOf(line, face.bookItalic, size) + 34)));
  const head = y - Math.max(tall, h + 26);
  // It flies away from the edge of the card, towards the middle.
  const box: Box = [x - w - 8, head - 8, w + 20, y - head + 14];
  const [l, t] = [x - w, head + 4];
  const cloth = `M${x} ${f(t)}Q${f(x - w * 0.3)} ${f(t - 7)} ${f(x - w * 0.55)} ${f(t + 1)}T${f(l)} ${f(t)}l10 ${f(h / 2)}l-10 ${f(h / 2)}Q${f(x - w * 0.78)} ${f(t + h + 7)} ${f(x - w * 0.5)} ${f(t + h)}T${x} ${f(t + h)}z`;
  return (
    <Arrive clock={clock} kind="drop" at={2350} box={box} pivot="bottom">
      <Art>
        <Defs>
          <LinearGradient id="cakeFlag" x1="1" y1="0" x2="0" y2="0">
            <Stop offset="0" stopColor="#8A6A3A" stopOpacity={0.24} />
            <Stop offset="0.3" stopColor="#fff" stopOpacity={0.3} />
            <Stop offset="0.62" stopColor="#8A6A3A" stopOpacity={0.14} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0.1} />
          </LinearGradient>
        </Defs>
        <Path d={`M${x + 1} ${head - 2}V${y + 3}`} stroke="#6E1540" strokeOpacity={0.3} strokeWidth={4} transform="translate(3 2)" />
        <Path d={cloth} fill="#6E1540" opacity={0.26} transform="translate(4 6)" />
        <Path d={`M${x + 1} ${head - 2}V${y + 3}`} stroke="#A8743F" strokeWidth={4} strokeLinecap="round" />
        <Path d={`M${x} ${head - 1}V${y + 2}`} stroke="#F0CF9A" strokeWidth={1.5} strokeLinecap="round" />
        <Path d={cloth} fill="#FFF9E6" />
        <Path d={cloth} fill="url(#cakeFlag)" />
        <Path d={cloth} fill="none" stroke="#D9AE4E" strokeWidth={1.3} />
        <Circle cx={x + 1} cy={head - 3} r={4.5} fill="#E3BF62" />
        <Circle cx={x - 0.5} cy={head - 4.5} r={1.5} fill="#FFF6D0" />
      </Art>
      {lines.map((line, n) => (
        <Words key={n} x={x - w / 2 + 3} y={t + h / 2 + (n - (lines.length - 1) / 2) * leading + size * 0.32} align="centre" w={w + 20} face={face.bookItalic} size={size} color="#7E1D49">
          {line}
        </Words>
      ))}
    </Arrive>
  );
});

/** The cherry on the top. */
const Cherry = memo(function Cherry({ clock, x, y }: { clock: Clock; x: number; y: number }) {
  const hop = usePoke('hop');
  const box: Box = [x - 34, y - 62, 72, 70];
  return (
    <>
      <Art box={[x - 34, y - 14, 72, 30]}>
        <Ellipse cx={x + 3} cy={y + 5} rx={27} ry={8} fill="#B9788A" opacity={0.34} />
        <Path d={`M${x - 27} ${y + 3}q-3 -12 10 -13q17 -8 34 0q13 1 10 13q-10 10 -27 10t-27 -10z`} fill="#FFFAF3" stroke="#DDB4B6" strokeWidth={0.9} />
        <Path d={`M${x - 20} ${y + 4}q20 10 40 0M${x - 18} ${y - 4}q18 8 36 0`} stroke="#DDB4B6" strokeWidth={1.3} strokeLinecap="round" fill="none" />
      </Art>
      <Arrive clock={clock} kind="drop" at={2500} box={box} pivot="bottom">
        <Part box={box} pivot="bottom" style={hop.style}>
          <Art>
            <Defs>
              <RadialGradient id="cakeCherry" cx="34%" cy="28%" r="78%">
                <Stop offset="0" stopColor="#FF7A70" />
                <Stop offset="0.35" stopColor="#D8203A" />
                <Stop offset="1" stopColor="#6E0A22" />
              </RadialGradient>
            </Defs>
            <Path d={`M${x} ${y - 32}q2 -18 18 -26`} stroke="#4E6A28" strokeWidth={2.8} strokeLinecap="round" fill="none" />
            <Path d={`M${x + 17} ${y - 58}q4 -2 5 1`} stroke="#6B4322" strokeWidth={3.4} strokeLinecap="round" fill="none" />
            <Path d={`M${x} ${y - 33}c-8 -4 -21 1 -21 15c0 14 10 21 21 21s21 -7 21 -21c0 -14 -13 -19 -21 -15z`} fill="url(#cakeCherry)" />
            <Path d={`M${x - 13} ${y - 22}q2 -6 7 -7`} stroke="#fff" strokeOpacity={0.9} strokeWidth={3.6} strokeLinecap="round" fill="none" />
            <Path d={`M${x + 13} ${y - 6}q-5 5 -11 5`} stroke="#FF9A90" strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" fill="none" />
          </Art>
        </Part>
      </Arrive>
      <Poke box={[x - 30, y - 60, 62, 72]} onPoke={hop.poke} />
    </>
  );
});
