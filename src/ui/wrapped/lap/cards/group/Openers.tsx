/**
 * Who opened the year and who ticked the latest: the key cabinet by the door.
 * First in hangs a key on the left hook; whoever was last through hangs theirs
 * on the right. Each has a name on its enamel fob, and the two are the same
 * size on the same height of hook: one is not worth more than the other. Poke
 * a key and it swings.
 *
 * Who is named is read off the engine's headline (see `saying.tsx`). Where it
 * names nobody (one member's year, or a tick by somebody who has left), the
 * fobs have the thing that was ticked on them instead.
 *
 * How it copes with what a group can hold (see also the README):
 *  - one person at both ends: their name on both fobs;
 *  - a year that is over: the second hook says LAST OUT; one still running
 *    says LATEST IN;
 *  - a long name takes two lines on its fob, shrinks, then is cut. The
 *    headline takes three lines on the wall before it shrinks;
 *  - a short phone: the whole cabinet a little smaller.
 */
import { memo, useMemo } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';

import { Gold, Shade, Stud, Weave } from '../../bits';
import { Art, Card, OVER, Over, Part, Room, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../../tokens';
import { Foot, footOf, lettered, wrapName } from './saying';

export const OPENERS_INK = ink.onLight;
const WALL = '#F1ECE0';
const ARRIVAL = 3000;

/** The cabinet, in its own points: how wide and how tall it is drawn, and where its two hooks are. */
const CASE = { w: 340, h: 404 };
const HOOKS = [96, 244] as const;
const HOOK_Y = 104;

interface Hung {
  /** On the brass plate over the hook. */
  plate: string;
  /** On the fob: a name, or the thing itself where nobody is named. */
  text: string;
  named: boolean;
  day: string;
}

/** What goes on each hook, read off the engine's words. */
export function hungOf({ headline, line, data }: Pick<GroupStatOf<'openers'>, 'headline' | 'line' | 'data'>): readonly [Hung, Hung] {
  const { first, last, open } = data;
  const said = /^(.+?) opened the (?:year|twelve months)(?:, (.+)| and) (?:ticked the latest|closed it)$/.exec(headline);
  const dayAfter = (title: string, from: string) => {
    const at = line.indexOf(`${from}, ${title} on `);
    return at < 0 ? '' : line.slice(at + from.length + title.length + 6).split('. ')[0].replace(/\.$/, '');
  };
  const hung = (plate: string, name: string | undefined, title: string, from: string): Hung => ({ plate, text: name ? lettered(name) : title, named: !!name, day: dayAfter(title, from) });
  return [
    hung('First in', said?.[1], first.thing.title, 'First'),
    hung(open ? 'Latest in' : 'Last out', said ? (said[2] ?? said[1]) : undefined, last.thing.title, open ? 'Latest' : 'Last'),
  ];
}

export function Openers({ stat, place }: GroupCardProps<'openers'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Cabinet stage={stage} clock={clock} stat={stat} />;
}

const Cabinet = memo(function Cabinet({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'openers'> }) {
  const caption = { lead: stat.line, lines: 3, size: 16.5 };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const tight = stage.clear < 690;
  const title = useMemo(() => wrapToFit(stat.headline, face.book, { width: 336, size: tight ? 29 : 35, least: 21, lines: 3 }), [stat.headline, tight]);
  const leading = title.size * 1.08;
  const titleFoot = over + 14 + title.lines.length * leading;
  const room = captionTop - 24 - titleFoot - 14;
  const k = Math.min(1.06, room / CASE.h);
  const [w, h] = [CASE.w * k, CASE.h * k];
  const top = titleFoot + 14 + (room - h) * 0.42;
  /** Where the blue boarding starts: behind the foot of the cabinet. */
  const dado = top + h - 64 * k;
  const box: Box = [196.5 - w / 2, top, w, h];
  const hung = useMemo(() => hungOf(stat), [stat]);
  const left = -stage.left;
  const right = left + stage.span;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.24} wall={<Hall stage={stage} dado={dado} left={left} right={right} />}>
      <Over y={over} color="#3A64A0">On the hooks by the door</Over>
      {title.lines.map((line, n) => (
        <Words key={n} x={29} y={over + 10 + (n + 0.86) * leading} face={face.book} size={title.size} spacing={-0.4} color="#1D2E4A">
          {line}
        </Words>
      ))}
      <Part box={box} view={[0, 0, CASE.w, CASE.h]}>
        <Case />
        {hung.map((one, at) => (
          <Bunch key={at} one={one} at={at} clock={clock} />
        ))}
      </Part>
      <Arrive clock={clock} kind="rise" at={2200} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#F6F1E2" soft="#C3D3EA" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** A limewashed wall in the morning, painted boarding under it, and the light from the glass in the front door. */
const Hall = memo(function Hall({ stage, dado, left, right }: { stage: Stage; dado: number; left: number; right: number }) {
  const { brush, boards } = useMemo(() => {
    let [brushed, boarded] = ['', ''];
    for (let n = 0; n < Math.round(stage.span / 7); n++) {
      const [x, y] = [left + wobble(n, 3) * stage.span, wobble(n, 4) * dado];
      const long = 40 + wobble(n, 5) * 90;
      brushed += `M${f(x)} ${f(y)}q${f(long * 0.5)} ${f((wobble(n, 6) - 0.5) * 9)} ${f(long)} ${f((wobble(n, 7) - 0.5) * 8)}`;
    }
    for (let x = left - ((left % 39) + 39) % 39; x < right; x += 39) boarded += `M${f(x)} ${dado + 16}V${stage.h}`;
    return { brush: brushed, boards: boarded };
  }, [stage.span, stage.h, dado, left, right]);
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="openWall" x1="0" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor="#FBF7EC" />
          <Stop offset="0.6" stopColor="#EFE9DB" />
          <Stop offset="1" stopColor="#D8D2C6" />
        </LinearGradient>
        <LinearGradient id="openDado" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2F5C9C" />
          <Stop offset="1" stopColor="#1C3E72" />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#openWall)" />
      <Path d={brush} stroke="#fff" strokeOpacity={0.3} strokeWidth={9} strokeLinecap="round" fill="none" />
      <Path d={brush} stroke="#BDB4A0" strokeOpacity={0.13} strokeWidth={1.2} strokeLinecap="round" fill="none" transform="translate(3 5)" />
      {/* The morning, thrown slantwise from the glass in the door. */}
      <Path d={`M262 0h58l-150 ${dado}h-58zM338 0h58l-150 ${dado}h-58z`} fill="#FFE7A0" opacity={0.3} />
      <Rect x={left} y={dado} width={stage.span} height={stage.h - dado} fill="url(#openDado)" />
      <Path d={boards} stroke="#122C55" strokeOpacity={0.75} strokeWidth={1.8} />
      <Path d={boards} stroke="#7FA6DC" strokeOpacity={0.4} strokeWidth={1.1} transform="translate(1.7 0)" />
      <Rect x={left} y={dado + 12} width={stage.span} height={7} fill="#0F2446" opacity={0.4} />
      <Rect x={left} y={dado} width={stage.span} height={13} fill="#3C6CB0" />
      <Rect x={left} y={dado} width={stage.span} height={2.2} fill="#A9C6EC" />
      <Rect x={left} y={dado + 8} width={stage.span} height={1.4} fill="#1C3E72" />
    </Room>
  );
});

/** The cabinet: a moulded mahogany case with a shaped top, lined with green baize. */
const Case = memo(function Case() {
  const { w, h } = CASE;
  const outline = `M8 ${h}V54Q8 44 18 43C70 40 96 34 116 17Q170 -13 224 17C244 34 270 40 322 43Q332 44 332 54V${h}z`;
  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="openWood" x1="0" y1="0" x2="1" y2="0.25">
            <Stop offset="0" stopColor="#A6532F" />
            <Stop offset="0.35" stopColor="#8A3F22" />
            <Stop offset="0.7" stopColor="#9C4B2A" />
            <Stop offset="1" stopColor="#6B2D17" />
          </LinearGradient>
          <LinearGradient id="openBaize" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#1E5440" />
            <Stop offset="0.5" stopColor="#2A6B50" />
            <Stop offset="1" stopColor="#1C4F3C" />
          </LinearGradient>
          <Pattern id="openGrain" width={170} height={30} patternUnits="userSpaceOnUse">
            <Path d="M0 6q40 -5 84 0t86 -1M0 13q30 5 74 1t96 1M0 21q50 -4 90 1t80 -2M0 27q36 3 80 0t90 1" stroke="#3E160A" strokeOpacity={0.35} strokeWidth={0.9} fill="none" />
            <Path d="M20 9.5q30 -3 60 0M96 17.5q30 3 60 0" stroke="#E39A6A" strokeOpacity={0.4} strokeWidth={0.9} fill="none" />
          </Pattern>
          <Weave />
          <Gold />
          <Stud />
        </Defs>
        <Path d={outline} fill="#4A3F33" opacity={0.16} transform="translate(13 16)" />
        <Path d={outline} fill="#4A3F33" opacity={0.2} transform="translate(8 10)" />
        <Path d={outline} fill="#4A3F33" opacity={0.2} transform="translate(4 5)" />
        <Path d={outline} fill="url(#openWood)" />
        <Path d={outline} fill="url(#openGrain)" />
        <Path d={`M9.5 ${h - 2}V54Q9.5 45.5 18 44.5C70 41.5 97 35.5 117 18.5Q170 -11 223 18.5C243 35.5 270 41.5 322 44.5`} stroke="#F2B98C" strokeOpacity={0.75} strokeWidth={1.5} fill="none" />
        <Path d={`M331 54V${h - 1}H9`} stroke="#2E0F06" strokeOpacity={0.6} strokeWidth={2} fill="none" />
        {/* The lining, sunk in the case. */}
        <Rect x={26} y={62} width={w - 52} height={h - 84} rx={3} fill="#2E0F06" />
        <Rect x={29} y={65} width={w - 58} height={h - 90} rx={2} fill="url(#openBaize)" />
        <Rect x={29} y={65} width={w - 58} height={h - 90} rx={2} fill="url(#lapWeave)" opacity={0.8} />
        <Path d={`M29 ${h - 25}V65H${w - 29}V73H37V${h - 25}z`} fill="#06170F" opacity={0.42} />
        <Path d={`M26 ${h - 22}H${w - 26}V62`} stroke="#F2B98C" strokeOpacity={0.55} strokeWidth={1.5} fill="none" />
        <Path d={`M20 ${h - 16}V56H${w - 20}V${h - 16}z`} stroke="#4E1D0E" strokeWidth={1.3} fill="none" />
        <Path d={`M21.2 ${h - 16}V57.2H${w - 20}`} stroke="#E39A6A" strokeOpacity={0.6} strokeWidth={1} fill="none" />
        {/* A carved fan on the head of it. */}
        <Path d="M170 46c-7 -12 -7 -22 0 -31c7 9 7 19 0 31zM170 46c-14 -5 -21 -13 -21 -24c11 2 19 10 21 24zM170 46c14 -5 21 -13 21 -24c-11 2 -19 10 -21 24zM170 46c-17 2 -28 -2 -34 -12c12 -4 25 0 34 12zM170 46c17 2 28 -2 34 -12c-12 -4 -25 0 -34 12z" fill="#7A351B" stroke="#3E160A" strokeWidth={0.9} />
        <Path d="M168 42c-4 -9 -4 -17 1 -24M163 41c-8 -4 -12 -10 -13 -17M177 41c7 -4 11 -9 12 -16M155 43c-7 -1 -13 -4 -17 -8M185 43c6 -1 12 -4 16 -8" stroke="#EDAE80" strokeOpacity={0.7} strokeWidth={1.1} strokeLinecap="round" fill="none" />
        <Circle cx={170} cy={47} r={3.4} fill="url(#lapStud)" />
        {/* Between the two, a row of studs. */}
        <Path d={`M170 84V${h - 44}`} stroke="#0C2A1E" strokeOpacity={0.5} strokeWidth={1.2} strokeDasharray="1.5 6" strokeLinecap="round" />
        <Shade x={9} y={h - 2} w={w - 18} h={4} far={5} strength={0.3} />
      </Art>
    </>
  );
});

/** What is on one hook: its plate, the hook, and the ring with a key and a fob on it. */
const Bunch = memo(function Bunch({ one, at, clock }: { one: Hung; at: number; clock: Clock }) {
  const x = HOOKS[at];
  const swing = usePoke('swing');
  const start = 350 + at * 850;
  const box: Box = [x - 74, HOOK_Y - 12, 148, 292];
  const plate = one.plate.toUpperCase();
  const enamel = at === 0 ? { body: '#9C2430', lit: '#C94A50', dark: '#5E0F1A' } : { body: '#1F4C8C', lit: '#4A7FC4', dark: '#0E2850' };
  return (
    <>
      <Art box={[x - 60, 70, 120, 60]}>
        <Defs>
          <Gold />
          <Stud />
        </Defs>
        <Rect x={x - 43} y={76.5} width={88} height={19} rx={2} fill="#06170F" opacity={0.45} />
        <Rect x={x - 45} y={74} width={90} height={19} rx={2} fill="url(#lapGold)" />
        <Rect x={x - 42.5} y={76.2} width={85} height={14.6} rx={1} fill="none" stroke="#7A5312" strokeOpacity={0.7} strokeWidth={0.7} />
      </Art>
      <Words x={x} y={87.8} align="centre" w={90} face={face.poster} size={11.5} spacing={1.6} color="#4E330A">{plate}</Words>
      <Arrive clock={clock} kind="drop" at={start} box={box}>
        <Arrive clock={clock} kind="sway" at={start + 160} box={box} pivot={[x, HOOK_Y + 8]}>
          <Part box={box} pivot={[x, HOOK_Y + 8]} style={swing.style}>
            <Art>
              <Defs>
                <LinearGradient id="openIron" x1="0" y1="0" x2="1" y2="0.3">
                  <Stop offset="0" stopColor="#8E99A6" />
                  <Stop offset="0.45" stopColor="#4B5664" />
                  <Stop offset="1" stopColor="#262E39" />
                </LinearGradient>
                <LinearGradient id="openBrass" x1="0" y1="0" x2="1" y2="0.3">
                  <Stop offset="0" stopColor="#FFF0BC" />
                  <Stop offset="0.4" stopColor="#D9AE4E" />
                  <Stop offset="1" stopColor="#7E5A14" />
                </LinearGradient>
                <RadialGradient id="openGloss" cx="30%" cy="12%" r="90%">
                  <Stop offset="0" stopColor="#fff" stopOpacity={0.4} />
                  <Stop offset="0.4" stopColor="#fff" stopOpacity={0.05} />
                  <Stop offset="1" stopColor="#000" stopOpacity={0.25} />
                </RadialGradient>
                <Gold />
              </Defs>
              {/* The key hangs behind, a little askew, and the fob in front of it. */}
              <G transform={`translate(${x} ${HOOK_Y + 22}) rotate(${at ? -14 : 14}) scale(${at ? 0.9 : -0.9} .9)`}>
                <G transform="translate(5 6)" opacity={0.36}>
                  <Key kind={at} flat="#06170F" />
                </G>
                <Key kind={at} />
              </G>
              <Path d={`M${x} ${HOOK_Y + 26}l${at ? 8 : -8} 118`} stroke="#06170F" strokeOpacity={0.35} strokeWidth={4} transform="translate(4 5)" />
              <Path d={`M${x} ${HOOK_Y + 26}l${at ? 8 : -8} 118`} stroke="#6E4D10" strokeWidth={4.6} strokeDasharray="6 3.5" strokeLinecap="round" />
              <Path d={`M${x} ${HOOK_Y + 26}l${at ? 8 : -8} 118`} stroke="#F2D68A" strokeWidth={2.2} strokeDasharray="5 4.5" strokeLinecap="round" />
              <Path d={FOB} transform={`translate(${x + 5} ${HOOK_Y + 149})`} fill="#06170F" opacity={0.4} />
              <G transform={`translate(${x} ${HOOK_Y + 142})`}>
                <Path d={FOB} fill="url(#lapGold)" />
                <Path d={FOB} fill="none" stroke="#5E400C" strokeWidth={0.9} />
                <G transform="translate(0 7) scale(.93 .925)">
                  <Path d={FOB} fill={enamel.body} />
                  <Path d={FOB} fill="url(#openGloss)" />
                </G>
                <Path d="M-46 38q0 -8 7 -11l22 -9" stroke={enamel.lit} strokeWidth={2.6} strokeLinecap="round" fill="none" />
                <G transform="translate(0 16.5) scale(.79 .8)">
                  <Path d={FOB} fill="none" stroke="#F2D68A" strokeWidth={1.3} />
                </G>
                <Circle cy={12} r={6.5} fill="#F2D68A" />
                <Circle cy={12} r={6.5} fill="none" stroke="#6E4D10" strokeWidth={0.9} />
                <Circle cy={12} r={3.4} fill="#1C4F3C" />
                <Path d="M-13 27h26M0 24.5l2.6 2.5l-2.6 2.5l-2.6 -2.5z" stroke="#F2D68A" strokeWidth={0.9} fill="#F2D68A" />
              </G>
              {/* The ring that holds them both. */}
              <Circle cx={x} cy={HOOK_Y + 21} r={15} stroke="#4A3208" strokeWidth={4.2} fill="none" />
              <Circle cx={x} cy={HOOK_Y + 21} r={15} stroke="#E3BF62" strokeWidth={2.7} fill="none" />
              <Path d={`M${x - 12} ${HOOK_Y + 13}a15 15 0 0 1 14 -7`} stroke="#FFF6D0" strokeWidth={1.5} strokeLinecap="round" fill="none" />
            </Art>
            <Lettering one={one} x={x} y={HOOK_Y + 142} />
          </Part>
        </Arrive>
      </Arrive>
      {/* The hook's lip is in front of the ring. */}
      <Art box={[x - 14, HOOK_Y - 12, 28, 34]}>
        <Defs>
          <Stud />
        </Defs>
        <Circle cx={x + 1.5} cy={HOOK_Y + 0.5} r={6.5} fill="#06170F" opacity={0.4} />
        <Circle cx={x} cy={HOOK_Y - 1} r={6.5} fill="url(#lapStud)" />
        <Path d={`M${x} ${HOOK_Y - 1}v9q0 5.5 5 5.5q4.5 0 4.5 -5.5`} stroke="#6E4D10" strokeWidth={4.6} strokeLinecap="round" fill="none" />
        <Path d={`M${x} ${HOOK_Y - 1}v9q0 5.5 5 5.5q4.5 0 4.5 -5.5`} stroke="#F0CF7C" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      </Art>
      <Poke box={[x - 62, HOOK_Y + 90, 124, 200]} onPoke={swing.poke} />
    </>
  );
});

/** The fob: a hotel key's, broad in the shoulder. 128 wide and 124 deep, hung from its top. */
const FOB = 'M0 0C12 0 18 6 24 11L52 26Q64 33 64 48V88Q64 98 56 104L14 122Q0 128 -14 122L-56 104Q-64 98 -64 88V48Q-64 33 -52 26L-24 11C-18 6 -12 0 0 0z';

/** A key hung by its bow, its bit downwards. The first is an old iron one; the second is brass. `flat` draws only its outline, for its shadow. */
function Key({ kind, flat }: { kind: number; flat?: string }) {
  const metal = flat ?? (kind === 0 ? 'url(#openIron)' : 'url(#openBrass)');
  const [glint, dark] = kind === 0 ? ['#DCE6F0', '#151B23'] : ['#FFFBE2', '#5E400C'];
  return (
    <>
      {kind === 0 ? (
        <>
          {[[0, 13], [-15, 33], [15, 33]].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={11} stroke={metal} strokeWidth={6.5} fill="none" />
          ))}
          <Circle cy={27} r={5} fill={metal} />
        </>
      ) : (
        <Path d="M0 50C-20 40 -30 28 -26 14C-22 2 -6 0 0 12C6 0 22 2 26 14C30 28 20 40 0 50z" stroke={metal} strokeWidth={7.5} strokeLinejoin="round" fill="none" />
      )}
      <Path d="M-9 47h18v5h-18zM-6.5 54h13v3.5h-13z" fill={metal} />
      <Path d="M-4.5 50h9v92q-4.5 4 -9 0z" fill={metal} />
      <Path d={kind === 0 ? 'M4 104h20v9h-6v6h6v18h-9v-7h-5v7h-6z' : 'M4 100h22v10h-9v4h9v8h-9v4h9v11h-22z'} fill={metal} />
      {flat ? null : (
        <>
          <Path d="M-2.7 58v82" stroke={glint} strokeOpacity={0.8} strokeWidth={1.5} strokeLinecap="round" />
          <Path d="M4.2 58v45" stroke={dark} strokeOpacity={0.55} strokeWidth={1.2} />
          <Path d={kind === 0 ? 'M-8 6a11 11 0 0 1 9 -4M-24 27a11 11 0 0 1 7 -5M7 27a11 11 0 0 1 7 -5' : 'M-25 17C-22 6 -10 3 -4 10M6 7C12 2 20 4 23 11'} stroke={glint} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </>
      )}
      {flat ? null : <Ellipse cx={0} cy={49} rx={8} ry={1.2} fill={glint} opacity={0.6} />}
    </>
  );
}

/** A name in gilt on the enamel, and the day under it. */
function Lettering({ one, x, y }: { one: Hung; x: number; y: number }) {
  const set = useMemo(() => {
    const type = one.named ? face.display : face.book;
    const set_ = one.named ? wrapName(one.text, type, { width: 92, size: 27, least: 11, lines: 2, single: 17 }) : wrapToFit(one.text, type, { width: 96, size: 19, least: 11, lines: 3, single: 15 });
    return { type, ...set_ };
  }, [one]);
  const leading = set.size * 1.06;
  const day = one.day.toUpperCase();
  const middle = y + 60;
  return (
    <>
      {set.lines.map((line, n) => (
        <Words key={n} x={x} y={middle + (n - (set.lines.length - 1) / 2) * leading + set.size * 0.34} align="centre" w={120} face={set.type} size={set.size} color="#FFF0C4">
          {line}
        </Words>
      ))}
      {day ? (
        <Words x={x} y={y + 97} align="centre" w={120} face={face.over} size={sizeToFit(day, face.over, 78, 11.5, 8, 0.1)} spacing={1.1} color="#F2D68A">
          {day}
        </Words>
      ) : null}
    </>
  );
}
