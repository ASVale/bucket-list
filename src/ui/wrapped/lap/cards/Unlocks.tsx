/**
 * The badges and awards won: a biscuit tin with them set out in it, each in a
 * paper case. They are the app's own, drawn by the same code as the cabinet
 * they will go in. The headline is printed on the lid, which has just come off.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one sits alone in the middle. More are laid out in whichever rows make
 *    them largest, with the last row in the middle of the tin;
 *  - each is named underneath, unless that would leave them too small to see:
 *    then the line below names the first few;
 *  - as many as sixteen are shown (twelve where the Back and Next buttons take room); past that, the
 *    last case says how many more there are.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped';
import { Award, Badge } from '@/ui/rewards/art';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wrapToFit } from '../tokens';

export const UNLOCKS_INK = ink.onDark;
const CLOTH = '#F0C3BC';
const TIN: readonly [x: number, w: number] = [18, 357];
const WALLS = 15;

type Won = StatOf<'unlocks'>['data']['unlocks'][number];

export function Unlocks({ stat, place }: CardProps<'unlocks'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2500);
  return <Tin stage={stage} clock={clock} stat={stat} />;
}

const Tin = memo(function Tin({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'unlocks'> }) {
  const { unlocks } = stat.data;
  const { u } = useOrigin();
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;

  const plan = useMemo(() => {
    const alone = unlocks.length === 1;
    // One on its own leaves room for the lid's lettering to be larger.
    const title = wrapToFit(stat.headline, face.display, { width: 300, size: alone ? 54 : 40, least: 22, lines: 2, single: alone ? 54 : 28 });
    const under = over + 16 + title.lines.length * title.size * 1.08;
    const [ix, iw] = [TIN[0] + WALLS + 5, TIN[1] - (WALLS + 5) * 2];
    const end = captionTop - 24;
    const least = under + 52;
    const all = end - least - 13 - (WALLS + 5) * 2;
    const most = stage.clear > 620 ? 16 : 12;
    const places = Math.min(most, unlocks.length);
    const shown = unlocks.length > most ? most - 1 : places;
    // Whichever rows make the cases largest, with a little against a last row that is short.
    const laid = (label: number) => {
      let best = { size: 0, across: 1, down: 1, worth: 0 };
      for (let across = 1; across <= 4; across++) {
        const down = Math.ceil(places / across);
        const size = Math.min(iw / across - 6, all / down - label - 5, 280);
        const worth = size * (1 - (0.16 * (down * across - places)) / across);
        if (worth > best.worth + 0.5) best = { size, across, down, worth };
      }
      return best;
    };
    // With their names, unless that would make them too small to see.
    const withNames = laid(38);
    const named = withNames.size >= 66;
    const label = named ? 38 : 0;
    const { size, across, down } = named ? withNames : laid(0);
    // The tin is no taller than what is in it needs; the lid comes down to meet it.
    const ih = Math.min(all, down * (size + label + 44));
    const spare = all - ih;
    const lid = least + spare * 0.45;
    const top = lid + 13;
    const bottom = top + ih + (WALLS + 5) * 2;
    const iy = top + WALLS + 5;
    const [cw, ch] = [iw / across, ih / down];
    const cells = Array.from({ length: places }, (_, at) => {
      const row = Math.floor(at / across);
      const inRow = Math.min(across, places - row * across);
      return { cx: ix + iw / 2 + ((at % across) - (inRow - 1) / 2) * cw, cy: iy + row * ch + (ch - label) / 2 };
    });
    // All the names in one size: the size the longest needs.
    const fitName = (name: string, size: number) => wrapToFit(name, face.bookItalic, { width: cw - 6, size, least: Math.min(size, 11), lines: 2, single: Math.min(size, 12.5) });
    const nameSize = Math.min(...unlocks.slice(0, shown).map(({ name }) => fitName(name, 15.5).size));
    const names = named ? unlocks.slice(0, shown).map(({ name }) => fitName(name, nameSize).lines) : [];
    return { names, nameSize, title, drop: spare * 0.2, lid, top, bottom, shown, size, cw, cells };
  }, [stat.headline, over, captionTop, unlocks, stage]);
  const { names, nameSize, title, drop, lid, top, bottom, shown, size, cw, cells } = plan;

  // The lid starts on the tin and is drawn off it, up and away.
  const off = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, 450, 900));
    return { transform: [{ translateY: (1 - k) * (bottom - lid + 4) * u }] };
  });

  return (
    <Card stage={stage} spoken={stat.spoken} ground={CLOTH} grain={0.2} wall={<Cloth stage={stage} />}>
      <Inside top={top} bottom={bottom} />
      {unlocks.slice(0, shown).map((won, at) => (
        <Case key={won.id} clock={clock} at={at} won={won} {...cells[at]} size={size} wide={cw} name={names[at]} nameSize={nameSize} />
      ))}
      {shown < unlocks.length ? <More {...cells[shown]} size={size} more={unlocks.length - shown} /> : null}

      <Part box={[TIN[0] - 10, lid - (bottom - top) - 20, TIN[1] + 30, bottom - top + 40]} style={off}>
        <Lid bottom={lid} h={bottom - top + 10} over={over} />
        <Over x={196.5} y={over + drop} align="centre" w={300} color="#F0CC7E">The lid comes off</Over>
        {title.lines.map((line, at) => (
          <Words key={at} x={196.5} y={over + drop + 16 + title.size * (0.84 + at * 1.08)} align="centre" w={340} face={face.display} size={title.size} color="#FFF3D6">{line}</Words>
        ))}
      </Part>

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#4A1B2A" soft="#7C4453" />
      </Arrive>
    </Card>
  );
});

/** The outline of a fluted paper case, `n` pleats round, between two radii. */
function pleats(n: number, r: number, out: number): string {
  const at = (turn: number, radius: number) => `${(50 + Math.sin(turn) * radius).toFixed(1)} ${(50 - Math.cos(turn) * radius).toFixed(1)}`;
  const step = (Math.PI * 2) / n;
  return `M${at(0, r)}${Array.from({ length: n }, (_, k) => `Q${at((k + 0.5) * step, out)} ${at((k + 1) * step, r)}`).join('')}Z`;
}
const RIM = pleats(30, 46.5, 52);
const FLUTES = Array.from({ length: 60 }, (_, k) => {
  const a = (k * Math.PI) / 30;
  return `M${(50 + Math.sin(a) * 37).toFixed(1)} ${(50 - Math.cos(a) * 37).toFixed(1)}L${(50 + Math.sin(a) * 47).toFixed(1)} ${(50 - Math.cos(a) * 47).toFixed(1)}`;
}).join('');
const PAPER = [
  ['#A9C1DC', '#5F81AA'],
  ['#E9A9A0', '#B4645E'],
  ['#BBD6CC', '#6E9C8E'],
  ['#F3D48C', '#BC8E34'],
] as const;

/** A paper case. */
const Paper = memo(function Paper({ cx, cy, size, tone }: { cx: number; cy: number; size: number; tone: number }) {
  const [paper, crease] = PAPER[tone % PAPER.length];
  return (
    <Art box={[cx - size / 2 - 4, cy - size / 2 - 4, size + 12, size + 14]}>
      <G transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 100})`}>
        <Path d={RIM} fill="#2A1408" opacity={0.3} transform="translate(2.5 4.5)" />
        <Path d={RIM} fill={paper} />
        <Path d={FLUTES} stroke={crease} strokeOpacity={0.6} strokeWidth={0.9} />
        <Circle cx={50} cy={50} r={37} fill={crease} opacity={0.55} />
        <Circle cx={50.8} cy={51.4} r={35.4} fill={paper} />
      </G>
    </Art>
  );
});

/** One of them: its case, the thing itself, and its name if there is room. */
const Case = memo(function Case({ clock, at, won, cx, cy, size, wide, name, nameSize }: { clock: Clock; at: number; won: Won; cx: number; cy: number; size: number; wide: number; name?: string[]; nameSize: number }) {
  const { u } = useOrigin();
  const hop = usePoke('hop');
  const across = size * 0.76;
  const box: Box = [cx - across / 2, cy - across / 2, across, across];
  const px = Math.round(across * u);
  return (
    <>
      <Paper cx={cx} cy={cy} size={size} tone={at + Math.floor(at / 4)} />
      <Arrive clock={clock} kind="land" at={1000 + Math.min(at * 70, 850)} box={box}>
        <Part box={box} pivot="bottom" style={hop.style}>
          {won.kind === 'badge' ? <Badge id={won.refId} tier={won.tier ?? 1} size={px} state="earned" /> : <Award id={won.refId} size={px} state="earned" />}
        </Part>
      </Arrive>
      {name?.map((line, row) => (
        <Words key={row} x={cx} y={cy + size / 2 + 8 + nameSize * (0.82 + row * 1.05)} align="centre" w={wide} face={face.bookItalic} size={nameSize} color="#5A2436">{line}</Words>
      ))}
      <Poke box={box} onPoke={hop.poke} />
    </>
  );
});

function More({ cx, cy, size, more }: { cx: number; cy: number; size: number; more: number }) {
  return (
    <>
      <Paper cx={cx} cy={cy} size={size} tone={0} />
      <Words x={cx} y={cy + size * 0.06} align="centre" w={size} face={face.display} size={size * 0.27} color="#8C2F3B">{`+${num(more)}`}</Words>
      <Words x={cx} y={cy + size * 0.23} align="centre" w={size} face={face.bookItalic} size={size * 0.15} color="#8C2F3B">more</Words>
    </>
  );
}

/** The tin from above: its rolled rim, its bright walls, and a sheet of printed paper in the bottom. */
const Inside = memo(function Inside({ top, bottom }: { top: number; bottom: number }) {
  const [x, w] = TIN;
  const h = bottom - top;
  return (
    <Art box={[x - 10, top - 8, w + 32, h + 34]}>
      <Defs>
        <LinearGradient id="unlTin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFF6DC" />
          <Stop offset="0.2" stopColor="#D9C189" />
          <Stop offset="0.45" stopColor="#F6E7BC" />
          <Stop offset="0.72" stopColor="#B08F4C" />
          <Stop offset="1" stopColor="#EBD7A2" />
        </LinearGradient>
        <LinearGradient id="unlWall" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#6E5626" />
          <Stop offset="0.5" stopColor="#C2A766" />
          <Stop offset="1" stopColor="#FBEFCB" />
        </LinearGradient>
        <Pattern id="unlDoily" width={18} height={18} patternUnits="userSpaceOnUse">
          <Rect width={18} height={18} fill="#FBF3E2" />
          <Circle cx={9} cy={9} r={1.1} fill="#E3B9AE" />
          <Circle r={1.1} fill="#E3B9AE" />
          <Circle cx={18} r={1.1} fill="#E3B9AE" />
          <Circle cy={18} r={1.1} fill="#E3B9AE" />
          <Circle cx={18} cy={18} r={1.1} fill="#E3B9AE" />
        </Pattern>
      </Defs>
      <Rect x={x + 9} y={top + 13} width={w} height={h} rx={27} fill="#6A2030" opacity={0.18} />
      <Rect x={x + 4} y={top + 7} width={w} height={h} rx={27} fill="#4A1220" opacity={0.36} />
      <Rect x={x} y={top + 3} width={w} height={h} rx={27} fill="#17304F" />
      <Rect x={x} y={top} width={w} height={h} rx={27} fill="url(#unlTin)" />
      <Rect x={x + 5} y={top + 5} width={w - 10} height={h - 10} rx={23} fill="url(#unlWall)" stroke="#6E5626" strokeWidth={0.8} />
      <Rect x={x + WALLS} y={top + WALLS} width={w - WALLS * 2} height={h - WALLS * 2} rx={14} fill="url(#unlDoily)" />
      <Path d={`M${x + WALLS} ${bottom - WALLS - 14}V${top + WALLS + 14}q0 -14 14 -14H${x + w - WALLS - 14}`} stroke="#3A2408" strokeOpacity={0.3} strokeWidth={5} fill="none" />
      <Rect x={x + WALLS + 5} y={top + WALLS + 5} width={w - WALLS * 2 - 10} height={h - WALLS * 2 - 10} rx={10} fill="none" stroke="#D08C80" strokeWidth={1} strokeDasharray="1 4" strokeLinecap="round" />
    </Art>
  );
});

/** The lid, printed. Most of it is off the top of the card. */
const Lid = memo(function Lid({ bottom, h, over }: { bottom: number; h: number; over: number }) {
  const [x, w] = TIN;
  const top = bottom - h;
  const [l, r] = [x - 3, x + w + 3];
  const middle = (over + bottom) / 2 + 8;
  const rays = Array.from({ length: 36 }, (_, k) => {
    const [a, b] = [(k * Math.PI) / 18, (k * Math.PI) / 18 + Math.PI / 36];
    return `M196.5 ${middle}L${(196.5 + Math.cos(a) * 900).toFixed(0)} ${(middle + Math.sin(a) * 900).toFixed(0)}L${(196.5 + Math.cos(b) * 900).toFixed(0)} ${(middle + Math.sin(b) * 900).toFixed(0)}Z`;
  }).join('');
  return (
    <Art box={[l - 6, top - 4, w + 32, h + 22]}>
      <Defs>
        <LinearGradient id="unlLid" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2F5C84" />
          <Stop offset="1" stopColor="#1B3B5E" />
        </LinearGradient>
        <LinearGradient id="unlGilt" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#B98A34" />
          <Stop offset="0.25" stopColor="#FFE9AE" />
          <Stop offset="0.5" stopColor="#D2A24A" />
          <Stop offset="0.75" stopColor="#FFE9AE" />
          <Stop offset="1" stopColor="#B98A34" />
        </LinearGradient>
        <Pattern id="unlRays" width={2400} height={2400} x={-1000} y={-1200} patternUnits="userSpaceOnUse">
          <Path d={rays} fill="#fff" opacity={0.05} transform="translate(1000 1200)" />
        </Pattern>
      </Defs>
      <Rect x={l + 9} y={top + 13} width={r - l} height={h} rx={29} fill="#4A1220" opacity={0.2} />
      <Rect x={l + 4} y={top + 8} width={r - l} height={h} rx={29} fill="#4A1220" opacity={0.34} />
      <Rect x={l} y={top + 4} width={r - l} height={h} rx={29} fill="#0F2540" />
      <Rect x={l} y={top} width={r - l} height={h} rx={29} fill="url(#unlLid)" />
      <Rect x={l} y={top} width={r - l} height={h} rx={29} fill="url(#unlRays)" />
      <Rect x={l + 1.2} y={top + 1.2} width={r - l - 2.4} height={h - 2.4} rx={28} fill="none" stroke="#7FA7C6" strokeOpacity={0.8} strokeWidth={1.4} />
      <Rect x={l + 8} y={top + 8} width={r - l - 16} height={h - 16} rx={22} fill="none" stroke="url(#unlGilt)" strokeWidth={2.4} />
      <Rect x={l + 13} y={top + 13} width={r - l - 26} height={h - 26} rx={18} fill="none" stroke="url(#unlGilt)" strokeWidth={0.8} />
      {/* A spray of flowers in each lower corner. */}
      {[1, -1].map((way) => (
        <G key={way} transform={`translate(${way > 0 ? l + 26 : r - 26} ${bottom - 27}) scale(${way} 1)`}>
          <Path d="M0 0Q22 4 46 2M0 0Q-2 -13 0 -24" stroke="#E6BE68" strokeWidth={1.5} fill="none" />
          <Path d="M20 2Q26 -7 35 -5Q30 4 20 2ZM32 3Q38 11 47 8Q41 0 32 3ZM-1 -11Q7 -14 8 -22Q-1 -20 -1 -11ZM-1 -17Q-8 -19 -9 -27Q-1 -26 -1 -17Z" fill="#8DB59C" />
          {[0, 60, 120, 180, 240, 300].map((turn) => (
            <Ellipse key={turn} cx={0} cy={-5.4} rx={3.7} ry={4.8} fill="#E98A7E" transform={`rotate(${turn})`} />
          ))}
          <Circle r={3} fill="#FFE9AE" />
        </G>
      ))}
      <Path d={`M196.5 ${bottom - 31}l5 5 -5 5 -5 -5zM${196.5 - 46} ${bottom - 26}h36M${196.5 + 10} ${bottom - 26}h36`} stroke="#E6BE68" strokeWidth={1.2} fill="#E6BE68" />
      <Path d={`M${l + 5} ${bottom - 40}V${top + 40}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={2.4} strokeLinecap="round" />
    </Art>
  );
});

/** A spotted oilcloth, with the light coming from the left. */
const Cloth = memo(function Cloth({ stage }: { stage: Stage }) {
  const [left, wide] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <Pattern id="unlSpots" width={34} height={34} patternUnits="userSpaceOnUse">
          <Circle cx={8.5} cy={8.5} r={3.3} fill="#FFF3EA" />
          <Circle cx={25.5} cy={25.5} r={3.3} fill="#FFF3EA" />
        </Pattern>
        <RadialGradient id="unlLit" cx="20%" cy="30%" r="110%">
          <Stop offset="0" stopColor="#FFF0E2" stopOpacity={0.6} />
          <Stop offset="0.6" stopColor="#D88E8C" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#A24F5C" stopOpacity={0.5} />
        </RadialGradient>
      </Defs>
      <Rect x={left} width={wide} height={stage.h} fill={CLOTH} />
      <Rect x={left} width={wide} height={stage.h} fill="url(#unlSpots)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#unlLit)" />
    </Room>
  );
});
