/**
 * The best of the year: first prize in the produce tent at a village show.
 * What won stands on a china plate on the white cloth, its card is propped
 * behind it, filled in by hand, and the red rosette is pinned to the corner.
 *
 * What stands on the plate follows the list the thing is on (a pie for a
 * recipe, a globe for a country, a slice of hill for a fell); the card says
 * only its title, its list and the score it was given.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a long title: up to three lines in pen on the card, smaller, then cut;
 *  - a list with no topic: a Victoria sponge, which can win anything;
 *  - a short phone: the plate, the card and the rosette shrink together, and
 *    the bunting closes up to the heading.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { scoreText } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Pool } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wrapToFit } from '../tokens';
import { topicsOf, type SceneTopic } from './scenes';

export const BEST_INK = ink.onLight;
const CANVAS = '#DDE4CC';
const RED = '#B3202F';
const PEN = '#24346B';
const GREEN = '#2E4A35';

export function Best({ stat, place, wrapped }: CardProps<'best'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2900);
  const topic = useMemo(() => topicsOf(wrapped)(stat.data.best), [wrapped, stat]);
  return <Tent stage={stage} clock={clock} stat={stat} topic={topic} label={wrapped.period.label} />;
}

const STRIPE = 62;
/** The table's own drawing: everything on it is placed in these points and shrunk as one. */
const GROUP = 520;
const EDGE = 492;

const Tent = memo(function Tent({ stage, clock, stat, topic, label }: { stage: Stage; clock: Clock; stat: StatOf<'best'>; topic: SceneTopic; label: string }) {
  const { best, level } = stat.data;
  const over = stage.top + OVER;
  const caption = { lead: stat.line };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const tall = Math.max(0, Math.min(1, (stage.clear - 590) / 190));
  const front = captionTop - 26 - 26 * tall;
  const buntingRoom = 46 + 34 * tall;
  const k = Math.max(0.56, Math.min(1.04, (front - over - buntingRoom) / EDGE));
  const box: Box = [196.5 - 196.5 * k, front - EDGE * k, 393 * k, GROUP * k];
  const view: Box = [0, 0, 393, GROUP];
  const table = front - 122 * k;

  const wob = usePoke('wob');
  const swing = usePoke('swing');
  // Where a point of the table's drawing is on the stage, for the places that can be poked.
  const on = ([x, y, w, h]: Box): Box => [196.5 + (x - 196.5) * k, box[1] + y * k, w * k, h * k];

  const large = wrapToFit(best.title, face.hand, { width: 192, size: 33, least: 17, lines: 2, single: 25 });
  // Three lines only when two would have to be small or cut.
  const title = large.size > 22 ? large : wrapToFit(best.title, face.hand, { width: 196, size: 23.500, least: 15, lines: 3 });
  const lead = title.size * 0.92;
  const titleTop = 150 + (71 - title.lines.length * lead) / 2;
  const list = wrapToFit(best.listTitle, face.hand, { width: 150, size: 20, least: 13, lines: 1 });
  const stripes = Math.ceil(stage.left / STRIPE / 2) + 4;
  const { Drawn, wide } = EXHIBITS[topic];

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={CANVAS}
      grain={0.24}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="bestSun" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFDEB" stopOpacity={0.75} />
              <Stop offset="0.45" stopColor="#FFFDEB" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#3A4A2C" stopOpacity={0.26} />
            </LinearGradient>
            <RadialGradient id="bestGlow" cx="28%" cy="12%" r="60%">
              <Stop offset="0" stopColor="#FFF7CC" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#FFF7CC" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id="bestCloth" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#E6E7E3" />
              <Stop offset="0.5" stopColor="#FBFAF5" />
              <Stop offset="1" stopColor="#FFFEFA" />
            </LinearGradient>
            <LinearGradient id="bestDrop" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FDFCF7" />
              <Stop offset="0.12" stopColor="#ECEBE6" />
              <Stop offset="1" stopColor="#DEDFDC" />
            </LinearGradient>
            <LinearGradient id="bestFold" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#6B7680" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#6B7680" stopOpacity={0.17} />
              <Stop offset="0.62" stopColor="#fff" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#fff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {/* The side of the tent, in broad stripes with the light coming through it. */}
          <Rect x={-stage.left} width={stage.span} height={table + 10} fill="#F7F2DE" />
          {Array.from({ length: stripes * 2 + 1 }, (_, at) => {
            const x = 196.5 + (at - stripes) * STRIPE * 2 - STRIPE / 2;
            return <Path key={at} d={`M${x} 0q5 ${table / 2} 0 ${table + 10}h${STRIPE}q5 -${table / 2} 0-${table + 10}z`} fill="#A9C39A" />;
          })}
          {Array.from({ length: stripes * 4 + 2 }, (_, at) => {
            const x = 196.5 + (at - stripes * 2) * STRIPE - STRIPE / 2;
            return (
              <G key={at}>
                <Path d={`M${x} 0q5 ${table / 2} 0 ${table + 10}`} stroke="#4C6242" strokeOpacity={0.22} strokeWidth={1} fill="none" />
                <Path d={`M${x + 2.500} 0q5 ${table / 2} 0 ${table + 10}`} stroke="#fff" strokeOpacity={0.4} strokeWidth={1.200} fill="none" />
              </G>
            );
          })}
          <Rect x={-stage.left} width={stage.span} height={table + 10} fill="url(#bestSun)" />
          <Rect x={-stage.left} width={stage.span} height={table + 10} fill="url(#bestGlow)" />
          {/* The table: its top going back, and the cloth hanging down in front. */}
          <Rect x={-stage.left} y={table - 5} width={stage.span} height={5} fill="#2B3A22" opacity={0.12} />
          <Rect x={-stage.left} y={table} width={stage.span} height={front - table} fill="url(#bestCloth)" />
          <Path d={`M${-stage.left} ${table + 0.700}h${stage.span}`} stroke="#B9BDB8" strokeWidth={1.400} />
          <Path d={`M${-stage.left} ${table + (front - table) * 0.42}h${stage.span}`} stroke="#A9AEB0" strokeOpacity={0.35} strokeWidth={0.900} />
          <Rect x={-stage.left} y={front} width={stage.span} height={stage.h - front} fill="url(#bestDrop)" />
          <Path d={`M${-stage.left} ${front}h${stage.span}`} stroke="#fff" strokeWidth={2} />
          {Array.from({ length: Math.ceil(stage.span / 71) + 1 }, (_, at) => (
            <Rect key={at} x={at * 71 - stage.left - 30} y={front + 2} width={44} height={stage.h - front} fill="url(#bestFold)" />
          ))}
        </Room>
      }>
      <Over x={196.500} y={over} align="centre" color={GREEN}>{level > 1 ? `Among the best, ${label}` : `The best of it, ${label}`}</Over>
      <Bunting stage={stage} clock={clock} y={over + 10} sag={13 + 9 * tall} size={0.72 + 0.34 * tall} />

      {/* The prize card, propped against nothing much. */}
      <Arrive clock={clock} kind="drop" at={650} turn={-1.6} pivot={[190, 420]} box={box} >
        <Part box={box} view={view}>
          <Art>
            <Defs>
              <LinearGradient id="bestCard" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFFDF4" />
                <Stop offset="1" stopColor="#F1E8D0" />
              </LinearGradient>
            </Defs>
            <Path d="M74 420l270-6 26 14-262 12z" fill="#3A4A44" opacity={0.13} />
            <Path d="M80 418l262-3 12 9-250 8z" fill="#3A4A44" opacity={0.15} />
            <Rect x={76} y={34} width={254} height={386} rx={2} fill="#2B3A22" opacity={0.15} />
            <Rect x={73} y={30} width={254} height={389} rx={2} fill="#C9BE9F" />
            <Rect x={70} y={28} width={254} height={390} rx={2} fill="url(#bestCard)" />
            <Rect x={78} y={36} width={238} height={374} fill="none" stroke={RED} strokeWidth={5} />
            <Rect x={84.500} y={42.500} width={225} height={361} fill="none" stroke={RED} strokeWidth={0.900} />
            {/* Corners, and a flourish either side of the prize. */}
            <Path d="M85 57q14 0 14-14M309 57q-14 0-14-14" stroke={RED} strokeWidth={0.900} fill="none" />
            <Path d="M112 128h58M224 128h58" stroke={RED} strokeWidth={0.900} />
            <Path d="M197 122l6 6-6 6-6-6zM182 128l3.500-3 3.500 3-3.500 3zM205 128l3.500-3 3.500 3-3.500 3z" fill={RED} />
            {/* The dotted lines it is filled in on. */}
            <Path d="M96 226h202M136 254h162M136 281h162" stroke="#8B8064" strokeWidth={1} strokeDasharray="1.400 2.600" />
          </Art>
          <Words x={186} y={64} align="centre" w={240} face={face.form} size={11} spacing={2.2} color="#3A3324">THE ANNUAL SHOW</Words>
          <Words x={186} y={107} align="centre" w={250} face={face.display} size={35} spacing={0.3} color={RED}>{level > 1 ? 'Joint first' : 'First prize'}</Words>
          <Words x={96} y={145} face={face.over} size={8.500} spacing={2} color="#7A6E50">EXHIBIT</Words>
          <Words x={96} y={253} face={face.over} size={8.500} spacing={2} color="#7A6E50">CLASS</Words>
          <Words x={96} y={280} face={face.over} size={8.500} spacing={2} color="#7A6E50">POINTS</Words>
          {title.lines.map((line, at) => (
            <Words key={at} x={197} y={titleTop + (at + 0.78) * lead} align="centre" w={230} face={face.hand} size={title.size} color={PEN}>{line}</Words>
          ))}
          <Words x={217} y={250} align="centre" w={170} face={face.hand} size={list.size} color={PEN}>{list.lines[0]}</Words>
          <Arrive clock={clock} kind="fade" at={1750} box={[130, 255, 174, 28]}>
            <Words x={217} y={277} align="centre" w={170} face={face.hand} size={22} color={RED}>{`${scoreText(best.score ?? 0)} out of 10`}</Words>
          </Arrive>
        </Part>
      </Arrive>

      {/* What won, on its plate. */}
      <Arrive clock={clock} kind="drop" at={250} pivot="bottom" box={box}>
        <Part box={box} view={view}>
          <Art>
            <Defs>
              <LinearGradient id="bestPlate" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor="#D3DBE0" />
              </LinearGradient>
            </Defs>
            <Pool cx={200} cy={466} rx={118} ry={23} color="#3A4A55" strength={0.15} />
            <Path d="M82 450q4 24 60 28h108q56-4 60-28z" fill="#B9C5CC" />
            <Ellipse cx={196} cy={448} rx={116} ry={25} fill="url(#bestPlate)" />
            <Ellipse cx={196} cy={448} rx={110} ry={22.500} fill="none" stroke="#2F5E9A" strokeWidth={2.600} />
            <Ellipse cx={196} cy={448} rx={104} ry={20.500} fill="none" stroke="#2F5E9A" strokeWidth={0.800} />
            <Ellipse cx={196} cy={449} rx={78} ry={14.500} fill="#DDE4E8" />
            <Ellipse cx={196} cy={450.500} rx={76} ry={13} fill="#F6F8F9" />
            <Path d="M92 441q30-14 74-16" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
          </Art>
          <Part box={[196 - wide / 2, 290, wide, 164]} view={[80 - wide / 2, 4, wide, 164]} pivot="bottom" style={wob.style}>
            <Drawn title={best.title} />
          </Part>
        </Part>
      </Arrive>

      {/* The rosette, pinned on last. */}
      <Arrive clock={clock} kind="slap" at={1250} turn={7} box={on([275, -20, 110, 150])}>
        <Part box={on([275, -20, 110, 150])} view={[0, 0, 110, 150]} pivot={[55, 46]} style={swing.style}>
          <Rosette />
        </Part>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={2000} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption x={196.500} bottom={captionBottom} {...caption} align="centre" color="#26302C" soft="#48524E" />
      </Arrive>
      <Poke box={on([116, 296, 160, 176])} onPoke={wob.poke} />
      <Poke box={on([282, -12, 96, 130])} onPoke={swing.poke} />
    </Card>
  );
});

const FLAGS = ['#B3202F', '#F3E7C6', '#2F5E9A', '#E2A72E', '#3C7F5B', '#F3E7C6', '#C8587A'];

/** Bunting from one side of the tent to the other: two swags that sway in as one. */
function Bunting({ stage, clock, y, sag, size }: { stage: Stage; clock: Clock; y: number; sag: number; size: number }) {
  const from = -stage.left - 6;
  const flags = useMemo(() => {
    const swag = 206;
    const list: { d: string; colour: string }[] = [];
    let string = '';
    const first = Math.floor((from - 196.5) / swag);
    const last = Math.ceil((stage.span - stage.left - 196.5) / swag);
    for (let n = first; n < last; n++) {
      const start = 196.5 + n * swag;
      const dip = (x: number) => y + 6 + sag * 4 * (x / swag) * (1 - x / swag);
      string += `M${start} ${y + 6}Q${start + swag / 2} ${y + 6 + sag * 2} ${start + swag} ${y + 6}`;
      for (let at = 0; at < 7; at++) {
        const [a, b] = [start + 4.5 + at * 28.5, start + 4.5 + at * 28.5 + 26];
        const [ya, yb] = [dip(a - start), dip(b - start)];
        list.push({
          d: `M${a.toFixed(1)} ${ya.toFixed(1)}L${b.toFixed(1)} ${yb.toFixed(1)}L${((a + b) / 2 - (yb - ya) * 0.8).toFixed(1)} ${((ya + yb) / 2 + 31 * size).toFixed(1)}z`,
          colour: FLAGS[(at + (n - first) * 3) % FLAGS.length],
        });
      }
    }
    return { list, string };
  }, [stage, y, sag, size, from]);
  return (
    <Arrive clock={clock} kind="rise" at={60} pivot="top" box={[from, y, stage.span + 12, sag + 60]}>
      <Art>
        <Path d={flags.list.map(({ d }) => d).join('')} fill="#2B3A22" opacity={0.13} transform="translate(3 5)" />
        {flags.list.map(({ d, colour }, at) => (
          <Path key={at} d={d} fill={colour} />
        ))}
        <Path d={flags.string} stroke="#000" strokeOpacity={0.16} strokeWidth={5} fill="none" />
        <Path d={flags.string} stroke="#FBF7E8" strokeWidth={3} strokeLinecap="round" fill="none" />
      </Art>
    </Arrive>
  );
}

const pleats = (n: number, inner: number, outer: number, turn: number) =>
  Array.from({ length: n }, (_, at) => {
    const a = (at / n) * Math.PI * 2 + turn;
    const b = ((at + 1) / n) * Math.PI * 2 + turn;
    const m = (a + b) / 2;
    const p = (angle: number, r: number) => `${(55 + Math.cos(angle) * r).toFixed(1)} ${(48 + Math.sin(angle) * r).toFixed(1)}`;
    return { petal: `M${p(a, inner)}L${p(a, outer)}Q${p(m, outer * 1.09)} ${p(b, outer)}L${p(b, inner)}z`, shade: `M${p(a, inner)}L${p(a, outer)}L${p(m, outer * 1.02)}z` };
  });
const OUTER = pleats(22, 20, 42, 0);
const INNER = pleats(18, 14, 31, 0.1);

const Rosette = memo(function Rosette() {
  return (
    <>
      <Art>
        <Path d="M40 62l-15 76 14-7 9 13 13-74zM70 62l15 76-14-7-9 13-13-74z" fill="#2B3A22" opacity={0.2} transform="translate(4 6)" />
        <Path d="M42 60l-15 76 13-7 9 12 13-72z" fill="#A81B2A" />
        <Path d="M68 60l15 76-13-7-9 12-13-72z" fill="#C2293A" />
        <Path d="M47 70l-13 61M63 70l13 61" stroke="#F3D9A0" strokeWidth={1.300} opacity={0.8} />
        <Circle cx={59} cy={54} r={43} fill="#2B3A22" opacity={0.16} />
        <Path d={OUTER.map(({ petal }) => petal).join('')} fill="#C2293A" />
        <Path d={OUTER.map(({ shade }) => shade).join('')} fill="#7A0F1C" opacity={0.5} />
        <Path d={OUTER.map(({ petal }) => petal).join('')} fill="none" stroke="#8E1522" strokeWidth={0.500} />
        <Circle cx={56.500} cy={50} r={32} fill="#3A0710" opacity={0.3} />
        <Path d={INNER.map(({ petal }) => petal).join('')} fill="#F7F0DC" />
        <Path d={INNER.map(({ shade }) => shade).join('')} fill="#B9A97E" opacity={0.42} />
        <Circle cx={56} cy={49.500} r={21.500} fill="#3A0710" opacity={0.28} />
        <Circle cx={55} cy={48} r={21} fill="#C2293A" />
        <Circle cx={55} cy={48} r={18.500} fill="none" stroke="#F3D9A0" strokeWidth={1} />
        <Path d="M41 38q6-8 15-8" stroke="#fff" strokeOpacity={0.45} strokeWidth={2.400} strokeLinecap="round" fill="none" />
      </Art>
      <Words x={55} y={56} align="centre" w={60} face={face.display} size={21} color="#FBEFC9">1st</Words>
    </>
  );
});

/**
 * What stands on the plate, for each sort of list: drawn in a box 160 wide
 * whose foot is at 164. `wide` is how much of the plate it takes.
 */
const EXHIBITS: Record<SceneTopic, { wide: number; Drawn: (props: { title: string }) => ReactNode }> = {
  book: { wide: 160, Drawn: Volume },
  film: { wide: 160, Drawn: Reel },
  series: { wide: 160, Drawn: Telly },
  album: { wide: 160, Drawn: Disc },
  recipe: { wide: 180, Drawn: Pie },
  restaurant: { wide: 180, Drawn: Cloche },
  country: { wide: 160, Drawn: Globe },
  ground: { wide: 160, Drawn: Football },
  pub: { wide: 160, Drawn: Pint },
  swim: { wide: 160, Drawn: LakeWater },
  walk: { wide: 180, Drawn: SliceOfHill },
  diy: { wide: 160, Drawn: BirdBox },
  gift: { wide: 160, Drawn: Parcel },
  other: { wide: 180, Drawn: Sponge },
};

/** Its cover carries its own title, in gilt. */
function Volume({ title }: { title: string }) {
  const name = wrapToFit(title.toUpperCase(), face.engravedBold, { width: 72, size: 14, least: 6.500, lines: 5, spacing: 0.06, single: 12 });
  const lead = name.size * 1.3;
  const first = 76 - ((name.lines.length - 1) * lead) / 2 + name.size * 0.35;
  return (
    <>
      <Art>
        <Path d="M40 162h92l8-4H46z" fill="#3A4A55" opacity={0.3} />
        <Path d="M128 14l9 4v142l-9 4z" fill="#F1E8CF" />
        <Path d="M130.500 16v146M133 17v144M135 18v142" stroke="#B9AD8C" strokeWidth={0.700} />
        <Path d="M126 10l12 5v2l-12-4z" fill="#1C4037" />
        <Rect x={32} y={10} width={97} height={154} rx={2} fill="#24564A" />
        <Rect x={32} y={10} width={13} height={154} rx={2} fill="#163B32" />
        <Path d="M46.500 10v154" stroke="#fff" strokeOpacity={0.22} strokeWidth={1.200} />
        <Path d="M32 11h97" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.200} />
        <Rect x={51} y={18} width={72} height={138} rx={1} fill="none" stroke="#E0BE6A" strokeWidth={1.500} />
        <Rect x={54} y={21} width={66} height={132} rx={1} fill="none" stroke="#E0BE6A" strokeWidth={0.600} />
        <Path d="M87 116q-10-6-18-3v17q9-2 18 3 9-5 18-3v-17q-8-3-18 3zM87 116v17" fill="none" stroke="#E0BE6A" strokeWidth={1.300} strokeLinejoin="round" />
        <Path d="M75 34h24M81 38h12" stroke="#E0BE6A" strokeWidth={1} />
        <Path d="M54 21l10 0-10 10zM120 21l-10 0 10 10zM54 153l10 0-10-10zM120 153l-10 0 10-10z" fill="#E0BE6A" opacity={0.75} />
        <Path d="M112 162v8l3.500-3 3.500 3v-8z" fill="#B3202F" />
      </Art>
      {name.lines.map((line, at) => (
        <Words key={at} x={87} y={first + at * lead} align="centre" w={90} face={face.engravedBold} size={name.size} spacing={name.size * 0.06} color="#F0D58C">{line}</Words>
      ))}
    </>
  );
}

function Reel() {
  const holes = [0, 1, 2, 3, 4].map((at) => [80 + Math.cos(at * 1.2566 - 1.5708) * 36, 88 + Math.sin(at * 1.2566 - 1.5708) * 36] as const);
  return (
    <Art>
      <Defs>
        <LinearGradient id="bestTin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F2F5F6" />
          <Stop offset="0.5" stopColor="#B7C0C5" />
          <Stop offset="1" stopColor="#7C878E" />
        </LinearGradient>
      </Defs>
      <Path d="M122 142q30-6 32 10 0 12-24 11H70" stroke="#2A2422" strokeWidth={11} fill="none" />
      <Path d="M122 142q30-6 32 10 0 12-24 11H70" stroke="#F3E7C6" strokeWidth={8.500} fill="none" strokeDasharray="1.500 3.500" opacity={0.5} />
      <Path d="M122 142q30-6 32 10 0 12-24 11H70" stroke="#3B332F" strokeWidth={5.500} fill="none" />
      <Circle cx={84} cy={91} r={73} fill="#4E575C" />
      <Circle cx={80} cy={88} r={73} fill="#1D1A1A" />
      <Circle cx={80} cy={88} r={73} fill="url(#bestTin)" />
      <Circle cx={80} cy={88} r={70} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.500} />
      <Circle cx={80} cy={88} r={64} fill="none" stroke="#6E797F" strokeWidth={1} />
      {holes.map(([cx, cy], at) => (
        <G key={at}>
          <Circle cx={cx} cy={cy} r={17.500} fill="#5B666C" />
          <Circle cx={cx + 0.800} cy={cy + 1} r={16} fill="#241E1D" />
          <Path d={`M${cx - 13} ${cy + 4}q13 8 27-1M${cx - 14} ${cy - 2}q14 8 28-1`} stroke="#4B403C" strokeWidth={1.200} fill="none" />
        </G>
      ))}
      <Circle cx={80} cy={88} r={11} fill="#6E797F" />
      <Circle cx={80} cy={88} r={8.500} fill="#E9EDEE" />
      <Path d="M76.500 84.500h7v7h-7z" fill="#241E1D" />
      <Path d="M24 62q14-34 46-40" stroke="#fff" strokeOpacity={0.8} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Art>
  );
}

function Telly() {
  return (
    <Art>
      <Path d="M80 40L54 8M80 40l24-30" stroke="#4A4F53" strokeWidth={2.400} strokeLinecap="round" />
      <Circle cx={54} cy={8} r={3.400} fill="#8F969B" />
      <Circle cx={104} cy={10} r={3.400} fill="#8F969B" />
      <Path d="M34 148l-6 16h7l9-16zM126 148l6 16h-7l-9-16z" fill="#3E2412" />
      <Rect x={12} y={38} width={136} height={112} rx={13} fill="#4E2C14" />
      <Rect x={10} y={36} width={136} height={110} rx={13} fill="#8A5530" />
      <Path d="M16 60q60-8 126 0M14 100q60 10 128 0M18 134q60-6 120 2" stroke="#4E2C14" strokeOpacity={0.35} strokeWidth={1.200} fill="none" />
      <Path d="M20 38h116" stroke="#E2B27C" strokeWidth={1.600} />
      <Path d="M24 54q42-7 82 0 5 36 0 76-40 6-82 0-5-38 0-76z" fill="#1A2226" />
      <Path d="M29 59q36-5 72 0 4 32 0 66-36 5-72 0-4-32 0-66z" fill="#A9D5DD" />
      <Path d="M29 59q36-5 72 0 1 8 1.300 16-38 14-74.600 6.500Q28 70 29 59z" fill="#fff" opacity={0.35} />
      <Path d="M56 78l24 14-24 14z" fill="#1A2226" />
      <Circle cx={126} cy={66} r={8} fill="#C39536" />
      <Circle cx={125} cy={65} r={6} fill="#F6E6A8" />
      <Circle cx={126} cy={88} r={8} fill="#C39536" />
      <Circle cx={125} cy={87} r={6} fill="#F6E6A8" />
      <Path d="M125 60v5M125 87l4-3" stroke="#4A2D13" strokeWidth={1.800} strokeLinecap="round" />
      <Path d="M117 106h18M117 111h18M117 116h18M117 121h18M117 126h18" stroke="#4E2C14" strokeWidth={1.800} />
    </Art>
  );
}

function Disc() {
  return (
    <Art>
      <Path d="M34 156h92l6 8H28z" fill="#6B4427" />
      <Path d="M34 156h92l1 2H33z" fill="#D9A873" />
      <Circle cx={83} cy={86} r={74} fill="#000" opacity={0.25} />
      <Circle cx={80} cy={84} r={74} fill="#141416" />
      {[69, 64, 59, 54, 49, 44, 39, 34].map((r) => (
        <Circle key={r} cx={80} cy={84} r={r} fill="none" stroke="#3E3E44" strokeWidth={0.900} />
      ))}
      <Path d="M80 84L34 27a74 74 0 0 1 30-15zM80 84l46 57a74 74 0 0 1-30 15z" fill="#fff" opacity={0.13} />
      <Path d="M80 84L20 50a74 74 0 0 1 8-15zM80 84l60 34a74 74 0 0 1-8 15z" fill="#fff" opacity={0.07} />
      <Circle cx={80} cy={84} r={26} fill="#C2293A" />
      <Circle cx={80} cy={84} r={23} fill="none" stroke="#F3D9A0" strokeWidth={0.900} />
      <Path d="M66 74h28M70 79h20M68 95h24M73 100h14" stroke="#F6EBCB" strokeWidth={1.700} strokeLinecap="round" />
      <Circle cx={80} cy={84} r={3.200} fill="#F1ECDD" />
      <Path d="M44 162v-16q0-5 5-5M116 162v-16q0-5-5-5" stroke="#C9A04A" strokeWidth={4} fill="none" strokeLinecap="round" />
    </Art>
  );
}

function Pie() {
  return (
    <Art>
      <Defs>
        <RadialGradient id="bestCrust" cx="40%" cy="20%" r="90%">
          <Stop offset="0" stopColor="#F6CF83" />
          <Stop offset="0.6" stopColor="#D9933F" />
          <Stop offset="1" stopColor="#A35E1C" />
        </RadialGradient>
      </Defs>
      <Path d="M62 58q-9-10 0-19t0-19M82 54q-9-10 0-19t0-19M102 58q-9-10 0-19t0-19" stroke="#fff" strokeOpacity={0.85} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M8 112h144l-15 44q-3 8-14 8H37q-11 0-14-8z" fill="#3E6E8E" />
      <Path d="M8 112h144l-3 9H11z" fill="#000" opacity={0.18} />
      <Path d="M22 126q6 26 11 32" stroke="#fff" strokeOpacity={0.5} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M56 128v34M80 128v35M104 128v34M128 128l-4 32" stroke="#2A4E68" strokeWidth={1.400} opacity={0.6} />
      <Path d="M12 108Q22 66 80 64t68 44z" fill="url(#bestCrust)" />
      <Path d="M64 84q8-10 15 0-7 8-15 0zM81 84q8-10 15 0-7 8-15 0zM73 76q7-9 14 0-7 7-14 0z" fill="#B66E25" />
      <Path d="M65 84h13M82 84h13M74 76h12" stroke="#F8DCA0" strokeWidth={1} />
      <Path d="M40 92l10-8M112 84l10 8M52 100l5-7M104 93l5 7" stroke="#7A3F0C" strokeWidth={2.600} strokeLinecap="round" />
      <Path d="M30 86q16-14 36-17" stroke="#FDEBC0" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
      <Path d="M4 110q4-8 11-4 6-8 12-1 6-7 13-1 6-7 13 0 6-7 13 0 7-7 14 0 7-7 14 0 7-7 13 0 7-7 13 0 6-6 12 1 7-6 12 1 7-4 11 4-3 9-11 6H15q-8 3-11-6z" fill="#E0A04C" />
      <Path d="M8 112q74 7 144 0" stroke="#8E4F16" strokeWidth={1.600} fill="none" opacity={0.6} />
      <Path d="M9 106q3-3 6-1M22 105q3-4 6-1M35 104q3-4 6-1M48 104q3-4 6-1M62 104q3-4 6-1M76 104q3-4 6-1M90 104q3-4 6-1M103 104q3-4 6-1M116 105q3-4 6-1M129 105q3-4 6-1" stroke="#FBE3AE" strokeWidth={1.700} fill="none" strokeLinecap="round" />
    </Art>
  );
}

function Cloche() {
  return (
    <Art>
      <Defs>
        <LinearGradient id="bestSilver" x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor="#8D989E" />
          <Stop offset="0.24" stopColor="#FFFFFF" />
          <Stop offset="0.5" stopColor="#C3CCD1" />
          <Stop offset="0.78" stopColor="#7E8A91" />
          <Stop offset="1" stopColor="#D5DCDF" />
        </LinearGradient>
      </Defs>
      <Path d="M80 40q-9 0-9 9h18q0-9-9-9z" fill="#7E8A91" />
      <Circle cx={80} cy={32} r={10} fill="url(#bestSilver)" />
      <Circle cx={77} cy={29} r={3} fill="#fff" />
      <Path d="M8 148Q10 50 80 48t72 100z" fill="url(#bestSilver)" />
      <Path d="M22 140q2-68 44-82" stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.75} />
      <Path d="M126 140q-2-48-22-68" stroke="#fff" strokeWidth={2.400} strokeLinecap="round" fill="none" opacity={0.6} />
      <Path d="M108 146q14-30 6-58-14-24-36-32" stroke="#59656C" strokeWidth={1.200} fill="none" opacity={0.3} />
      <Rect x={2} y={146} width={156} height={9} rx={4.500} fill="url(#bestSilver)" />
      <Rect x={2} y={152} width={156} height={3} rx={1.500} fill="#59656C" opacity={0.5} />
      <Path d="M10 155h140q-6 9-26 9H36q-20 0-26-9z" fill="#AAB5BB" />
    </Art>
  );
}

function Globe() {
  return (
    <Art>
      <Defs>
        <RadialGradient id="bestSea" cx="34%" cy="28%" r="85%">
          <Stop offset="0" stopColor="#B9E0E6" />
          <Stop offset="0.5" stopColor="#4E9DB5" />
          <Stop offset="1" stopColor="#1F5570" />
        </RadialGradient>
        <LinearGradient id="bestBrass" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8C661C" />
          <Stop offset="0.35" stopColor="#FFF1BC" />
          <Stop offset="1" stopColor="#A87A24" />
        </LinearGradient>
      </Defs>
      <Path d="M42 164q0-9 38-11 38 2 38 11z" fill="#6B4427" />
      <Path d="M46 159q10-4 34-5" stroke="#D9A873" strokeWidth={1.600} fill="none" />
      <Rect x={76} y={136} width={8} height={19} fill="url(#bestBrass)" />
      <Path d="M112 14a68 68 0 0 1-22 124 68 68 0 0 1-46-8" stroke="#8C661C" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d="M112 14a68 68 0 0 1-22 124 68 68 0 0 1-46-8" stroke="#F0D58C" strokeWidth={2.600} fill="none" strokeLinecap="round" />
      <Circle cx={76} cy={74} r={56} fill="url(#bestSea)" />
      {/* Land that is nowhere in particular. */}
      <Path d="M40 38q14-14 30-13 6 5-2 9 8 6 1 13-9 2-11 10-8 4-12-3-12-1-6-16zM84 24q18-2 30 14 5 10-2 12-6-4-10 2 4 10-6 12-6-6-3-14-9-3-11-10-6-8 2-16zM52 78q12-6 20 3 8 1 6 11-6 7-8 18-6 6-9-3-2-10-9-15-6-8 0-14zM98 82q12-7 24 0 6 8-2 20-10 10-18 2-10-12-4-22zM84 116q8-3 12 3-7 6-14 5z" fill="#8FB06B" />
      <Path d="M40 38q14-14 30-13 6 5-2 9M84 24q18-2 30 14M52 78q12-6 20 3M98 82q12-7 24 0" stroke="#E6EBC0" strokeWidth={1.600} fill="none" strokeLinecap="round" />
      <Path d="M22 60q54 18 108-2M20 82q56 18 112-2M76 18q-26 54 0 112M76 18q30 54 0 112" stroke="#fff" strokeOpacity={0.24} strokeWidth={0.900} fill="none" />
      <Path d="M34 50q8-18 24-25" stroke="#fff" strokeOpacity={0.8} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Circle cx={112} cy={14} r={4.500} fill="url(#bestBrass)" />
      <Circle cx={43} cy={130} r={4.500} fill="url(#bestBrass)" />
    </Art>
  );
}

function Football() {
  return (
    <Art>
      <Defs>
        <RadialGradient id="bestLeather" cx="34%" cy="26%" r="85%">
          <Stop offset="0" stopColor="#E9B376" />
          <Stop offset="0.5" stopColor="#B5713A" />
          <Stop offset="1" stopColor="#66371A" />
        </RadialGradient>
      </Defs>
      {/* An old laced ball, on a ring to stop it rolling. */}
      <Ellipse cx={80} cy={159} rx={36} ry={6} fill="#8C661C" />
      <Ellipse cx={80} cy={157} rx={36} ry={6} fill="#E3BF62" />
      <Circle cx={80} cy={86} r={70} fill="url(#bestLeather)" />
      {/* Eighteen panels, in threes, the threes turned a quarter from their neighbours. */}
      <G fill="none" stroke="#4E2A12" strokeWidth={2.400} strokeLinejoin="round">
        <Path d="M46 52q34-9 68 0 9 34 0 68-34 9-68 0-9-34 0-68z" />
        <Path d="M46 52Q36 44 31 36M114 52q10-8 15-16M46 120q-10 8-15 16M114 120q10 8 15 16" />
        <Path d="M42.500 74q37.500-3 75 0M42.500 98q37.500 3 75 0" />
        <Path d="M29 44q-11 42 0 84M17 58q-6 28 0 56M131 44q11 42 0 84M143 58q6 28 0 56" />
        <Path d="M67 47q-2-14-8-26M93 47q2-14 8-26M67 125q-2 14-8 26M93 125q2 14 8 26" />
      </G>
      <G fill="none" stroke="#F0CC98" strokeOpacity={0.6} strokeWidth={0.900} strokeDasharray="2.400 2.400">
        <Path d="M49 55.500q31-8 62 0M49 116.500q31 8 62 0M46 77q34-2.600 68 0M46 95q34 2.600 68 0" />
      </G>
      <Path d="M62 86h36" stroke="#3A1E0C" strokeWidth={3} strokeLinecap="round" />
      <Path d="M66 79v14M74 79v14M82 79v14M90 79v14" stroke="#F6EBCB" strokeWidth={3.400} strokeLinecap="round" />
      <Path d="M94 80q12-8 16 2" stroke="#F6EBCB" strokeWidth={2.400} fill="none" strokeLinecap="round" />
      <Path d="M28 58q10-24 34-32" stroke="#fff" strokeOpacity={0.5} strokeWidth={5} fill="none" strokeLinecap="round" />
    </Art>
  );
}

function Pint() {
  return (
    <Art>
      <Defs>
        <LinearGradient id="bestAle" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8E4A0E" />
          <Stop offset="0.3" stopColor="#E09A34" />
          <Stop offset="0.75" stopColor="#B8691A" />
          <Stop offset="1" stopColor="#7A3C0A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={80} cy={161} rx={32} ry={5} fill="#3A4A55" opacity={0.3} />
      <Path d="M40 18h80l-13 143q-27 5-54 0z" fill="#fff" opacity={0.5} />
      <Path d="M43 40h74l-10.500 114q-26 5-53 0z" fill="url(#bestAle)" />
      <Path d="M54 156q26 5 52 0l-.5 5q-26 5-51 0z" fill="#fff" opacity={0.75} />
      <Path d="M38 34q0-13 13-13 3-11 16-9 7-9 18-3 11-5 17 4 13-2 14 10 8 3 6 13l-2 10q-8 6-14 0-9 8-18 0-10 8-19 0-9 7-17-1-7 4-13-2z" fill="#FFF8E6" />
      <Path d="M41 42q8 6 13 1 8 8 17 1 10 8 19 0 9 8 18 0 6 5 12 1" stroke="#E6D3A6" strokeWidth={2} fill="none" />
      <Path d="M52 24q3-6 9-5M80 14q5-3 9 0" stroke="#fff" strokeWidth={2.400} strokeLinecap="round" fill="none" />
      <Path d="M53 56l7 88" stroke="#fff" strokeOpacity={0.7} strokeWidth={5} strokeLinecap="round" />
      <Path d="M107 58l-6 72" stroke="#fff" strokeOpacity={0.35} strokeWidth={2.400} strokeLinecap="round" />
      <Path d="M74 74h.01M88 90h.01M78 106h.01M92 118h.01M72 126h.01M84 138h.01M96 72h.01M82 60h.01" stroke="#FFE7A8" strokeWidth={3} strokeLinecap="round" />
    </Art>
  );
}

function LakeWater() {
  return (
    <Art>
      <Defs>
        <LinearGradient id="bestWater" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8CCBD0" />
          <Stop offset="1" stopColor="#1F6478" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={80} cy={161} rx={50} ry={5} fill="#3A4A55" opacity={0.3} />
      <Path d="M44 34h72q14 8 14 24v92q0 13-13 13H43q-13 0-13-13V58q0-16 14-24z" fill="#EAF6F6" opacity={0.75} />
      <Path d="M33 74h94v75q0 11-11 11H44q-11 0-11-11z" fill="url(#bestWater)" />
      <Ellipse cx={80} cy={74} rx={47} ry={6.500} fill="#BFE6E6" />
      <Ellipse cx={72} cy={74} rx={20} ry={2.600} fill="none" stroke="#fff" strokeWidth={1.200} />
      <Ellipse cx={72} cy={74} rx={10} ry={1.300} fill="none" stroke="#fff" strokeWidth={1.200} />
      <Path d="M100 154q-6-26 2-44t-3-30M108 154q4-18 0-32t6-26M92 154q2-12-3-22" stroke="#2F6B4A" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M36 156q4-13 14-11 5-8 14-3 8-5 13 4 9-6 15 2 10-5 14 3 11-3 16 5-4 4-10 4H46q-7 0-10-4z" fill="#5E574B" />
      <Path d="M42 152q3-5 8-4M58 146q4-2 7 1M86 150q4-3 7 0M106 154q4-2 7 0" stroke="#A79D89" strokeWidth={1.600} fill="none" strokeLinecap="round" />
      {/* A minnow. */}
      <Path d="M52 108q11-8 21 0l7-5v10l-7-5q-10 8-21 0z" fill="#F2C45A" />
      <Circle cx={57} cy={107.500} r={1.300} fill="#1D2C33" />
      <Rect x={40} y={14} width={80} height={21} rx={4} fill="#C9A04A" />
      <Rect x={40} y={14} width={80} height={4} rx={2} fill="#FFF1BC" />
      <Path d="M42 24h76M42 29h76" stroke="#7E5A14" strokeWidth={1.200} opacity={0.6} />
      <Path d="M40 56q3-12 12-15" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M39 84v52" stroke="#fff" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" />
    </Art>
  );
}

function SliceOfHill() {
  return (
    <Art>
      {/* A hill cut like a cake: turf on top, then earth, then rock. */}
      <Ellipse cx={80} cy={160} rx={78} ry={6} fill="#3A4A55" opacity={0.28} />
      <Path d="M-2 126q14-14 25-30 11-22 25-34 9-17 20-28l8-7 9 9q10 20 20 26 17 24 27 32 14 14 30 30v36q-80 12-164 0z" fill="#8C8A84" />
      <Path d="M-2 126q14-14 25-30 11-22 25-34 9-17 20-28l8-7 9 9q10 20 20 26 17 24 27 32 14 14 30 30v13q-40-22-82-10T-2 142z" fill="#8A5A32" />
      <Path d="M-2 126q14-14 25-30 11-22 25-34 9-17 20-28l8-7 9 9q10 20 20 26 17 24 27 32 14 14 30 30-34-18-58-10t-46 4-60 8z" fill="#6F9A4E" />
      <Path d="M76 27l9 9q10 20 20 26 17 24 27 32 14 14 30 30-26-14-46-13-24-32-40-84z" fill="#4C7440" />
      <Path d="M76 27q-9 22-24 40T22 112q24-24 38-34T76 27z" fill="#A9C27A" opacity={0.75} />
      <Path d="M70 34l6-7 9 9 5 11-9-4-6 7-5-6-7 4z" fill="#EDEFEA" />
      {/* The path up, and a flag for having got there. */}
      <Path d="M28 122q24-3 34-14t2-20 12-18-2-18" stroke="#F3E7C6" strokeWidth={3} fill="none" strokeLinecap="round" strokeDasharray="5 4" />
      <Path d="M76 28V4" stroke="#5B371B" strokeWidth={2.400} strokeLinecap="round" />
      <Path d="M77 5q9-4 14 0t13 0v13q-8 4-13 0t-14 0z" fill="#C2293A" />
      <Path d="M8 148h22l6 9M40 146l16 3 4 10M70 144h20l5 14M104 146l18-1 5 12M136 146h18" stroke="#6A6862" strokeWidth={1.500} fill="none" />
      <Path d="M14 137h.01M34 134h.01M58 133h.01M88 131h.01M112 131h.01M140 136h.01" stroke="#5E3A1C" strokeWidth={3.400} strokeLinecap="round" />
      <Path d="M120 104l4-10 4 10zM128 110l4-11 4 11zM112 98l3.500-9 3.500 9z" fill="#2F5A3C" />
      {/* Three sheep. */}
      <Path d="M42 104h6M98 90h5M54 92h5" stroke="#FFFDF6" strokeWidth={4.600} strokeLinecap="round" />
      <Path d="M40 104h.01M96 90h.01M52 92h.01" stroke="#2A2A28" strokeWidth={2.800} strokeLinecap="round" />
    </Art>
  );
}

function BirdBox() {
  return (
    <Art>
      <Ellipse cx={80} cy={161} rx={48} ry={5} fill="#3A4A55" opacity={0.3} />
      <Path d="M118 62l12 6v90l-12 6z" fill="#7A4E2C" />
      <Path d="M36 62h84v101H36z" fill="#D9A56B" />
      <Path d="M57 62v101M78 62v101M99 62v101" stroke="#8A5C33" strokeWidth={1.400} opacity={0.6} />
      <Path d="M42 80q2 30 0 60M66 70q-2 40 1 84M108 76q2 40-1 80" stroke="#A8743E" strokeWidth={1.200} fill="none" opacity={0.7} />
      <Path d="M36 64L78 22l42 42z" fill="#E6B77F" />
      <Path d="M78 8L18 66l10 6 50-48 52 48 11-6z" fill="#3E7F72" />
      <Path d="M78 8L18 66l3 2 57-54 58 54 5-2z" fill="#8CC1B2" />
      <Path d="M130 72l11-6v7l-10 6z" fill="#275A50" />
      <Circle cx={79.500} cy={91} r={16.500} fill="#8A5C33" />
      <Circle cx={78} cy={89.500} r={15.500} fill="#2A1A0E" />
      <Path d="M64 95a15.500 15.500 0 0 0 28 0" stroke="#F6D3A0" strokeWidth={1.500} fill="none" opacity={0.7} />
      <Path d="M78 114v10" stroke="#5B371B" strokeWidth={7} strokeLinecap="round" />
      <Path d="M78 114v8" stroke="#E6B77F" strokeWidth={3} strokeLinecap="round" />
      {/* Somebody has moved in. */}
      <Path d="M69 95q-2-11 9-12 10 1 9 11-3 7-9 8-7-1-9-7z" fill="#C8662E" />
      <Path d="M71 87q6-7 14 0-7 2-14 0z" fill="#5E4A36" />
      <Circle cx={75} cy={89} r={1.500} fill="#17120E" />
      <Circle cx={82.500} cy={89} r={1.500} fill="#17120E" />
      <Path d="M77 91.500h4l-2 4z" fill="#F2C45A" />
      <Path d="M42 156h.01M114 156h.01M42 72h.01M114 72h.01" stroke="#59606A" strokeWidth={3.600} strokeLinecap="round" />
    </Art>
  );
}

function Parcel() {
  return (
    <Art>
      <Ellipse cx={80} cy={161} rx={66} ry={5} fill="#3A4A55" opacity={0.3} />
      <Path d="M20 74h120v88H20z" fill="#2F7D74" />
      <Path d="M34 90h.01M50 104h.01M34 120h.01M50 136h.01M34 150h.01M110 90h.01M126 104h.01M110 120h.01M126 136h.01M110 150h.01" stroke="#BFE3D6" strokeOpacity={0.7} strokeWidth={6} strokeLinecap="round" />
      <Path d="M12 58h136v22H12z" fill="#378F85" />
      <Path d="M12 58h136v4H12z" fill="#fff" opacity={0.35} />
      <Path d="M12 80h136v5H12z" fill="#000" opacity={0.2} />
      <Path d="M69 58h22v104H69z" fill="#D4432F" />
      <Path d="M69 58h5v104h-5z" fill="#fff" opacity={0.3} />
      <Path d="M80 56Q40 60 36 38q3-22 24-13 14 8 20 31zM80 56q40 4 44-18-3-22-24-13-14 8-20 31z" fill="#D4432F" />
      <Path d="M75 51q-24-1-27-14 5-12 15-1 9 6 12 15zM85 51q24-1 27-14-5-12-15-1-9 6-12 15z" fill="#8E1F1A" opacity={0.6} />
      <Path d="M42 32q4-9 14-6M118 32q-4-9-14-6" stroke="#fff" strokeOpacity={0.5} strokeWidth={2.400} fill="none" strokeLinecap="round" />
      <Path d="M74 56q-14 14-26 15M86 56q14 14 26 15" stroke="#D4432F" strokeWidth={8} fill="none" />
      <Circle cx={80} cy={54} r={9.500} fill="#E2563F" />
      <Path d="M75 50q5-4 10 0" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.800} fill="none" strokeLinecap="round" />
    </Art>
  );
}

function Sponge() {
  return (
    <Art>
      <Defs>
        <LinearGradient id="bestSponge" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#C98B3E" />
          <Stop offset="0.3" stopColor="#F0C474" />
          <Stop offset="1" stopColor="#B87630" />
        </LinearGradient>
        <Pattern id="bestCrumb" width={11} height={9} patternUnits="userSpaceOnUse">
          <Path d="M2 2h.01M7 5h.01M4 7.500h.01M9.500 1.500h.01" stroke="#8E5A1C" strokeOpacity={0.4} strokeWidth={1.500} strokeLinecap="round" />
        </Pattern>
      </Defs>
      <Ellipse cx={80} cy={160} rx={76} ry={6} fill="#3A4A55" opacity={0.28} />
      <Path d="M8 126h144v24q0 13-72 13T8 150z" fill="url(#bestSponge)" />
      <Path d="M8 126h144v24q0 13-72 13T8 150z" fill="url(#bestCrumb)" />
      <Path d="M6 112q74 14 148 0v14q-6 9-13 3-7 9-15 3-9 9-18 2-10 9-20 1-10 9-20 0-9 8-18-1-9 7-17-2-8 6-14-2-8 4-13-4z" fill="#FFF8E8" />
      <Path d="M8 109q72 15 144 0v7q-9 9-17 3-9 8-18 2-10 9-20 1-10 8-20 0-11 8-20-1-9 7-18-2-8 6-15-2-10 4-16-3z" fill="#B3202F" />
      <Path d="M20 117q3 3 7 1M60 121q4 3 8 1M104 121q4 2 8 0" stroke="#F08A8A" strokeWidth={1.700} fill="none" strokeLinecap="round" />
      <Path d="M8 84v26q0 13 72 13t72-13V84z" fill="url(#bestSponge)" />
      <Path d="M8 84v26q0 13 72 13t72-13V84z" fill="url(#bestCrumb)" />
      <Ellipse cx={80} cy={84} rx={72} ry={15} fill="#E9B764" />
      <Ellipse cx={80} cy={83} rx={68} ry={13} fill="#FFFDF6" opacity={0.85} />
      <Path d="M20 86h.01M34 91h.01M52 95h.01M108 95h.01M126 91h.01M140 86h.01M24 79h.01M136 79h.01M44 74h.01M116 74h.01" stroke="#E9B764" strokeWidth={2.400} strokeLinecap="round" />
      {/* Strawberries. */}
      <Path d="M62 80q-9-10 0-17 10-4 14 6-2 12-14 11zM92 80q-11 0-12-10 3-11 13-7 9 7-1 17z" fill="#D4303A" />
      <Path d="M78 74q-11-6-6-17 8-9 16 0 4 12-10 17z" fill="#E2434A" />
      <Path d="M71 56q7-8 17 0-4 3-8 1-5 3-9-1z" fill="#4B8A3B" />
      <Path d="M76 64h.01M83 63h.01M80 69h.01M64 71h.01M69 75h.01M90 70h.01M87 75h.01" stroke="#FFE7A8" strokeWidth={1.700} strokeLinecap="round" />
    </Art>
  );
}
