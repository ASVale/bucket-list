/**
 * Divisions: a clubhouse wall, with a felt banner and a string of pennants
 * for every division on the list, a pennant for every ground.
 *
 * Grounds been to in other years have their pennants up already, a little
 * faded. This year's are let go one division at a time, longer and brighter.
 * Grounds still to come are plain calico. Poked, the strings stir.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one division or five: the strings share the wall; past what fits, those
 *    with something new come first and a note says how many are left off;
 *  - a big division: narrower pennants, down to nine points each; past that
 *    one pennant stands for several grounds and a note says so;
 *  - a long name: smaller, then cut;
 *  - a short phone: a shallower banner and closer strings.
 */
import { memo, useMemo } from 'react';
import { Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { inWords, num } from '@/core/wrapped/words';

import { Nail, Shade, Stud, Tube, Weave } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const DIVISIONS_INK = ink.onLight;
const WALL = '#D9A65F';
const [LEFT, RIGHT] = [26, 367];
/** The most pennants to a string. */
const MOST = 38;

type Data = StatOf<'divisions'>['data'];

interface Row {
  name: string;
  now: number;
  ever: number;
  of: number;
}

export function Divisions({ stat, place }: CardProps<'divisions'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  return <Clubhouse stage={stage} clock={clock} stat={stat} />;
}

function rowsOf({ ever, period }: Data, most: number): { rows: Row[]; left: number } {
  const all: Row[] = ever.map(({ name, count, of }) => ({ name, ever: count, of: Math.max(of, count), now: period.find((one) => one.name === name)?.count ?? 0 }));
  if (all.length <= most) return { rows: all, left: 0 };
  // Those with something new, in the list's own order, then the rest while there is room.
  const kept = new Set([...all.filter(({ now }) => now > 0).sort((a, b) => b.now - a.now), ...all.filter(({ now }) => now === 0)].slice(0, most));
  return { rows: all.filter((row) => kept.has(row)), left: all.length - kept.size };
}

const Clubhouse = memo(function Clubhouse({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'divisions'> }) {
  const caption = { ...sentences(stat.line), size: 17, softSize: 15.5 };
  const captionBottom = stage.bottom - 16;
  const rail = captionBottom - captionOf(caption).height - 30;
  const top = stage.top + 12;
  const banner = stage.clear > 680 ? 116 : 98;
  const from = top + banner + 30;
  const { rows, left } = useMemo(() => rowsOf(stat.data, Math.max(1, Math.floor((rail - from) / 76))), [stat.data, rail, from]);
  const pitch = Math.min(130, (rail - from - (left > 0 ? 26 : 0)) / rows.length);
  // A short list hangs in the middle of the wall it has.
  const start = from + (rail - from - pitch * rows.length) / 2;
  const each = Math.max(1, ...rows.map(({ of }) => Math.ceil(of / MOST)));
  const stir = usePoke('swing');

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.14} wall={<Boards stage={stage} rail={rail} />}>
      <Banner clock={clock} y={top} h={banner} headline={stat.headline} />
      {/* The headings come up together: one thing moving, not one to a string. */}
      <Arrive clock={clock} kind="fade" at={250} box={[LEFT, start, RIGHT - LEFT + 6, pitch * rows.length]}>
        {rows.map((row, at) => (
          <Heading key={row.name} row={row} y={start + at * pitch} />
        ))}
      </Arrive>
      {rows.map((row, at) => (
        <Division key={row.name} clock={clock} row={row} at={at} y={start + at * pitch} high={pitch} each={each} stir={stir.style} />
      ))}
      <Poke box={[90, start + 26, 213, pitch * rows.length - 40]} onPoke={stir.poke} />
      {left > 0 || each > 1 ? (
        <Words x={370} y={rail - 8} align="right" face={face.hand} size={16} color="#4A2408">
          {[each > 1 ? `a pennant for every ${inWords(each)}` : '', left > 0 ? `and ${inWords(left)} more ${left === 1 ? 'division' : 'divisions'}` : ''].filter(Boolean).join(', ') + '\u00A0'}
        </Words>
      ) : null}
      <Arrive clock={clock} kind="rise" at={2200} box={[0, rail + 10, 393, stage.h - rail - 10]}>
        <Caption bottom={captionBottom} {...caption} color="#FBEED2" soft="#DDBE93" />
      </Arrive>
    </Card>
  );
});

/** Varnished boards above, dark panelling below, and the rail between. */
const Boards = memo(function Boards({ stage, rail }: { stage: Stage; rail: number }) {
  const [x, w] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="divPine" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E9BE7A" />
          <Stop offset="0.6" stopColor="#D49C52" />
          <Stop offset="1" stopColor="#B87C38" />
        </LinearGradient>
        <RadialGradient id="divLamp" gradientUnits="userSpaceOnUse" cx={150} cy={-20} r={620}>
          <Stop offset="0" stopColor="#FFF3CF" stopOpacity={0.6} />
          <Stop offset="0.5" stopColor="#FFE9B8" stopOpacity={0.1} />
          <Stop offset="1" stopColor="#4A2408" stopOpacity={0.3} />
        </RadialGradient>
        <Pattern id="divBoards" width={196.500} height={420} patternUnits="userSpaceOnUse">
          {[0, 1, 2, 3].map((n) => {
            const bx = n * 49.125;
            return (
              <G key={n}>
                <Rect x={bx} width={49.125} height={420} fill={['#7A430F', '#fff', '#7A430F', '#fff'][n]} opacity={[0.07, 0.05, 0.02, 0][n]} />
                {[9, 17, 26, 34, 42].map((gx, k) => (
                  <Path key={gx} d={`M${bx + gx} 0q${(wobble(n * 5 + k, 2) - 0.5) * 9} 105 0 210t0 210`} stroke="#7A430F" strokeOpacity={0.1 + wobble(n * 5 + k, 3) * 0.1} strokeWidth={0.6 + wobble(n + k, 4) * 1.2} fill="none" />
                ))}
                <Path d={`M${bx + 0.6} 0v420`} stroke="#5B2F0A" strokeOpacity={0.6} strokeWidth={1.3} />
                <Path d={`M${bx + 2.200} 0v420`} stroke="#FFF0C9" strokeOpacity={0.5} strokeWidth={1} />
              </G>
            );
          })}
          {/* Two small knots, no more: this is good pine. */}
          {[
            [73.500, 118],
            [171.500, 331],
          ].map(([kx, ky]) => (
            <G key={kx} opacity={0.55}>
              <Path d={`M${kx - 5} ${ky - 9}q5-7 10 0 3 9 0 18-5 7-10 0-3-9 0-18z`} fill="none" stroke="#7A430F" strokeOpacity={0.28} strokeWidth={0.9} />
              <Path d={`M${kx - 2.500} ${ky}q0-4 2.500-4t2.500 4-2.500 4-2.500-4z`} fill="#8A4F1C" opacity={0.5} />
            </G>
          ))}
        </Pattern>
        <LinearGradient id="divPanel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4E2A14" />
          <Stop offset="1" stopColor="#33190B" />
        </LinearGradient>
      </Defs>
      <Rect x={x} width={w} height={rail} fill="url(#divPine)" />
      <Rect x={x} width={w} height={rail} fill="url(#divBoards)" />
      <Rect x={x} width={w} height={rail} fill="url(#divLamp)" />
      <Rect x={x} y={rail} width={w} height={stage.h - rail} fill="url(#divPanel)" />
      <Rect x={x} y={rail - 4} width={w} height={4} fill="#4A2408" opacity={0.22} />
      <Rect x={x} y={rail} width={w} height={11} fill="#7A4622" />
      <Rect x={x} y={rail} width={w} height={2} fill="#D99F66" />
      <Rect x={x} y={rail + 9} width={w} height={2.4} fill="#1C0C04" opacity={0.7} />
    </Room>
  );
});

/** The headline sewn on a felt banner, hung by a cord from a brass rod. */
function Banner({ clock, y, h, headline }: { clock: Clock; y: number; h: number; headline: string }) {
  const [x, w] = [46, 301];
  const swing = usePoke('swing');
  const inner = h - 34;
  const text = wrapToFit(headline.toUpperCase(), face.tall, { width: 262, size: inner > 70 ? 29.5 : 21.5, least: 17, lines: 2, spacing: 0.03 });
  const leading = text.size * 1.22;
  const first = y + 16.5 + inner / 2 - ((text.lines.length - 1) * leading) / 2 + text.size * 0.42;
  const box: Box = [x - 14, y - 6, w + 28, h + 22];
  const points = 7;
  const step = w / points;
  const hem = y + 16 + inner;
  const cloth = `M${x} ${y + 11}H${x + w}V${hem}${Array.from({ length: points }, (_, at) => `L${(x + w - step * (at + 0.5)).toFixed(1)} ${hem + 13}L${(x + w - step * (at + 1)).toFixed(1)} ${hem}`).join('')}z`;
  return (
    <>
      <Arrive clock={clock} kind="sway" at={50} box={box} pivot={[196.5, y - 2]}>
        <Part box={box} pivot={[196.5, y - 2]} style={swing.style}>
          <Art box={[x - 24, y - 12, w + 60, h + 40]}>
            <Defs>
              <Stud />
              <Tube />
              <Weave />
              <LinearGradient id="divFelt" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#1F4C86" />
                <Stop offset="0.55" stopColor="#163A6B" />
                <Stop offset="1" stopColor="#0D2748" />
              </LinearGradient>
            </Defs>
            <Path d={cloth} fill="#3A1C06" opacity={0.2} transform="translate(5 7)" />
            <Path d={cloth} fill="#3A1C06" opacity={0.2} transform="translate(3 4)" />
            <Path d={`M${x + 6} ${y + 10}L196.500 ${y - 6}L${x + w - 6} ${y + 10}`} stroke="#F3E3B6" strokeWidth={1.8} fill="none" />
            <Path d={cloth} fill="url(#divFelt)" />
            <Path d={cloth} fill="url(#lapWeave)" opacity={0.6} />
            {/* The folds of cloth that hangs. */}
            {[0.14, 0.36, 0.63, 0.86].map((k) => (
              <Rect key={k} x={x + w * k} y={y + 14} width={9} height={inner + 2} fill="#fff" opacity={0.045} />
            ))}
            {[0.21, 0.45, 0.72, 0.95].map((k) => (
              <Rect key={k} x={x + w * k} y={y + 14} width={8} height={inner + 2} fill="#000" opacity={0.1} />
            ))}
            <Path d={cloth} fill="none" stroke="#F1C65C" strokeWidth={2.6} strokeLinejoin="round" />
            <Path d={`M${x + 7} ${y + 21}h${w - 14}v${inner - 11}h${-(w - 14)}z`} fill="none" stroke="#F1C65C" strokeOpacity={0.8} strokeWidth={1} strokeDasharray="4 2.400" />
            {Array.from({ length: points }, (_, at) => (
              <G key={at}>
                <Path d={`M${x + step * (at + 0.5)} ${hem + 13}v7`} stroke="#F1C65C" strokeWidth={3} strokeDasharray="1 .7" />
              </G>
            ))}
            <Rect x={x - 11} y={y + 7} width={w + 22} height={7.5} rx={3.700} fill="url(#lapTube)" />
            <Path d={`M${x - 14} ${y + 10.800}a5.500 5.500 0 1 0 0-.1zM${x + w + 3} ${y + 10.800}a5.500 5.500 0 1 0 0-.1z`} fill="url(#lapStud)" />
            <Nail cx={196.5} cy={y - 6} r={4.4} />
          </Art>
          {text.lines.map((line, at) => (
            <Part key={at} box={[x, first + at * leading - text.size, w, text.size * 1.3]}>
              <Words x={197.6} y={first + at * leading + 1.8} align="centre" face={face.tall} size={text.size} spacing={text.size * 0.03} color="#081A33">{line}</Words>
              <Words x={196.5} y={first + at * leading} align="centre" face={face.tall} size={text.size} spacing={text.size * 0.03} color="#FBEFD0">{line}</Words>
            </Part>
          ))}
        </Part>
      </Arrive>
      <Poke box={[80, y + 8, 233, h - 8]} onPoke={swing.poke} />
    </>
  );
}

/** The two colours of each string, bright and as they fade. */
const CLOTHS = [
  ['#B3202F', '#FBEFD0'],
  ['#0F6B4F', '#F3C04B'],
  ['#1F4C86', '#F1F0E2'],
  ['#E07B26', '#3A2413'],
  ['#5C2E63', '#F3C04B'],
  ['#0E7C8C', '#FBEFD0'],
];

const lettered = (name: string) => wrapToFit(name.toUpperCase(), face.poster, { width: 190, size: 16, least: 11, lines: 1, spacing: 0.07 });

/** What is written over a string: the division, and how it stands. */
function Heading({ row: { name, ever, of }, y }: { row: Row; y: number }) {
  const title = lettered(name);
  return (
    <>
      <Words x={LEFT + 1} y={y + 16} w={210} face={face.poster} size={title.size} spacing={title.size * 0.07} color="#4A2408">{title.lines[0]}</Words>
      <Words x={RIGHT + 3} y={y + 16} w={150} align="right" face={face.hand} size={19} color="#5E2E0C">{`${num(ever)} of ${num(of)}\u00A0`}</Words>
    </>
  );
}

/** One division's string of pennants, and how many of them are new. */
function Division({ clock, row, at, y, high, each, stir }: { clock: Clock; row: Row; at: number; y: number; high: number; each: number; stir: ReturnType<typeof usePoke>['style'] }) {
  const { name, now, ever, of } = row;
  const slots = Math.ceil(of / each);
  // What is new is never rounded away.
  const bright = now > 0 ? Math.max(1, Math.round(now / each)) : 0;
  const faded = Math.max(0, Math.round(ever / each) - bright);
  const [a, b] = CLOTHS[at % CLOTHS.length];
  const title = lettered(name);
  const string = y + 28;
  const sag = Math.min(13, high * 0.13);
  const drop = Math.min(1, (high - 34 - sag) / 54);
  const step = (RIGHT - LEFT - 12) / slots;
  const lineAt = (x: number) => {
    const k = (x - LEFT) / (RIGHT - LEFT);
    return string + 4 * sag * k * (1 - k);
  };
  const long = Math.min(35, Math.max(18, step * 2.3)) * drop;
  const cloth = (i: number, kind: 'new' | 'old' | 'none') => {
    const x0 = LEFT + 6 + i * step;
    const wide = Math.min(step - Math.min(1.6, step * 0.1), 30);
    const x = x0 + (step - wide) / 2;
    const [y0, y1] = [lineAt(x), lineAt(x + wide)];
    const tall = kind === 'new' ? Math.max(long * 1.55, 34 * drop) : long;
    const tip = `${(x + wide / 2 + (wobble(i + at * 40, 6) - 0.5) * 2).toFixed(1)} ${((y0 + y1) / 2 + tall).toFixed(1)}`;
    return { d: `M${x.toFixed(1)} ${y0.toFixed(1)}L${(x + wide).toFixed(1)} ${y1.toFixed(1)}L${tip}z`, half: `M${x.toFixed(1)} ${y0.toFixed(1)}L${(x + wide / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}L${tip}z`, x, wide, y0, y1, tall };
  };
  const box: Box = [LEFT - 8, string - 8, RIGHT - LEFT + 16, high - 24];
  const cord = `M${LEFT} ${string}Q${(LEFT + RIGHT) / 2} ${string + sag * 2} ${RIGHT} ${string}`;
  const shown = Array.from({ length: slots }, (_, i) => i);
  const old = shown.slice(0, faded).map((i) => cloth(i, 'old'));
  const bare = shown.slice(faded + bright).map((i) => cloth(i, 'none'));
  return (
    <>
      <Part box={box} pivot="top" style={stir}>
        <Art box={[LEFT - 12, string - 10, RIGHT - LEFT + 24, high]}>
          <Defs>
            <Stud />
          </Defs>
          <Path d={cord} stroke="#3A1C06" strokeOpacity={0.3} strokeWidth={2} fill="none" transform="translate(2 4)" />
          {/* Each kind of cloth is one path: a wall of these is a hundred pennants. */}
          <Path d={bare.map((one) => one.d).join('')} fill="#3A1C06" opacity={0.12} transform="translate(1.500 3)" />
          <Path d={bare.map((one) => one.d).join('')} fill="#F7E7C4" fillOpacity={0.62} stroke="#9C6B2E" strokeOpacity={0.5} strokeWidth={0.7} />
          <Path d={old.map((one) => one.d).join('')} fill="#3A1C06" opacity={0.2} transform="translate(1.500 3)" />
          <Path d={old.filter((_, i) => i % 2 === 0).map((one) => one.d).join('')} fill={a} />
          <Path d={old.filter((_, i) => i % 2 === 1).map((one) => one.d).join('')} fill={b} />
          {/* Sun-faded, and the light on one side of the fold down the middle. */}
          <Path d={old.map((one) => one.d).join('')} fill="#E2BE86" opacity={0.42} />
          <Path d={old.map((one) => one.half).join('')} fill="#fff" opacity={0.08} />
          <Path d={cord} stroke="#F6E9C9" strokeWidth={2} fill="none" />
          <Path d={cord} stroke="#A5834A" strokeWidth={0.7} strokeDasharray="1.600 2" fill="none" />
          <Nail cx={LEFT} cy={string} r={3.8} />
          <Nail cx={RIGHT} cy={string} r={3.8} />
        </Art>
        {bright > 0 ? (
          <Arrive clock={clock} kind="drop" at={800 + at * 260} box={box}>
            <Art box={[LEFT - 12, string - 10, RIGHT - LEFT + 24, high]}>
              {shown.slice(faded, faded + bright).map((i) => {
                const { d, half, x, wide, y0, y1, tall } = cloth(i, 'new');
                const [main, other] = i % 2 ? [b, a] : [a, b];
                const band = (k: number) => `M${(x + (wide / 2) * k).toFixed(1)} ${(y0 + tall * k).toFixed(1)}L${(x + wide - (wide / 2) * k).toFixed(1)} ${(y1 + tall * k).toFixed(1)}`;
                return (
                  <G key={i}>
                    <Path d={d} fill="#3A1C06" opacity={0.3} transform="translate(2 4)" />
                    <Path d={d} fill={main} />
                    <Path d={band(0.24)} stroke={other} strokeWidth={Math.max(2.4, tall * 0.13)} />
                    <Path d={half} fill="#fff" opacity={0.14} />
                    <Path d={`M${(x - 0.4).toFixed(1)} ${y0.toFixed(1)}L${(x + wide + 0.4).toFixed(1)} ${y1.toFixed(1)}`} stroke="#FFFDF0" strokeWidth={3} />
                  </G>
                );
              })}
            </Art>
          </Arrive>
        ) : null}
      </Part>
      {now > 0 ? <NewOnes clock={clock} at={1100 + at * 260} count={now} name={title.lines[0]} size={title.size} y={y} /> : null}
    </>
  );
}

/** How many are this year's, on a small brass-edged ticket after the name. */
function NewOnes({ clock, at, count, name, size, y }: { clock: Clock; at: number; count: number; name: string; size: number; y: number }) {
  const text = `${num(count)} NEW`;
  const x = LEFT + 12 + widthOf(name, face.poster, size, size * 0.07);
  const w = 14 + text.length * 6.4;
  const s = sizeToFit(text, face.poster, w - 10, 12, 8, 0.06);
  return (
    <Arrive clock={clock} kind="slap" at={at} turn={-2} box={[x, y + 2, w, 18]}>
      <Art box={[x - 3, y - 2, w + 10, 28]}>
        <Shade x={x} y={y + 2} w={w} h={18} rx={2} far={2.500} color="#3A1C06" strength={0.4} />
        <Rect x={x} y={y + 2} width={w} height={18} rx={2} fill="#B3202F" />
        <Rect x={x + 1.600} y={y + 3.600} width={w - 3.200} height={14.800} rx={1.200} fill="none" stroke="#FBEFD0" strokeOpacity={0.7} strokeWidth={0.7} />
      </Art>
      <Words x={x + w / 2} y={y + 15.400} align="centre" w={w + 8} face={face.poster} size={s} spacing={s * 0.06} color="#FBEFD0">{text}</Words>
    </Arrive>
  );
}
