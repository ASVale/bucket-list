/**
 * The season most of it happened in: one sash window, four panes, and the
 * same tree in each of them, in blossom, in leaf, turning and bare. The light
 * goes round the year and stays in the pane that had the most; the other
 * three are left in the dusk. Each pane's count is painted on the rail under
 * it, and something from the season's own walk home is on the sill.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a season with nothing: its pane is drawn like the others, with a 0;
 *  - hundreds in a season: the count is lettering on a rail, with room for four
 *    figures;
 *  - a short phone: the panes get shorter and the tree is smaller in them. The
 *    rails, the curtains and the words keep their size.
 */
import { memo, useCallback } from 'react';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num, type Season, type StatOf } from '@/core/wrapped';
import { haptic } from '@/forms/shared/haptics';

import { Pool, Stud } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, type Clock } from '../motion';
import { face, ink, widthOf, wobble } from '../tokens';

export const SEASONS_INK = ink.onLight;
const WALL = '#D9A441';
const ARRIVAL = 3600;

const YEAR: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
const NAME: Record<Season, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };

/** What is outside in each: the sky from the top down, the far hill and the near one, the tree. */
const VIEW: Record<Season, { sky: [string, string]; far: string; near: string; nearShade: string; bark: string; barkLit: string; leaf: string[]; size: number; bare: number }> = {
  spring: { sky: ['#8EC4E6', '#E4F1EE'], far: '#A9C79A', near: '#7FB455', nearShade: '#5F9740', bark: '#5B4335', barkLit: '#8A6A54', leaf: ['#D98BA6', '#F2B8C9', '#FFE6EA'], size: 4.6, bare: 0.08 },
  summer: { sky: ['#3F97D6', '#BFE3EE'], far: '#7FAE6A', near: '#D8BE55', nearShade: '#B8973A', bark: '#4E3A2C', barkLit: '#7A5D45', leaf: ['#235C2F', '#3C8440', '#76B54E'], size: 6.4, bare: 0 },
  autumn: { sky: ['#E9A96A', '#FBE6BE'], far: '#A98A5E', near: '#A87E3A', nearShade: '#85602A', bark: '#4A3328', barkLit: '#7C5843', leaf: ['#9E2F1C', '#D8621F', '#F3A72F'], size: 5.6, bare: 0.22 },
  winter: { sky: ['#8E9CB8', '#DDE2EA'], far: '#C3CCDA', near: '#F1F4F8', nearShade: '#CBD4E2', bark: '#3B3438', barkLit: '#FFFFFF', leaf: [], size: 0, bare: 1 },
};

/** The pane, in its own points: the ground at the foot, the tree stood on it. */
const PANE = 138;
const GROUND = 34;

/** One tree, grown once: its limbs by thickness, and where its twigs end. */
const TREE = (() => {
  const limbs: Record<number, string> = {};
  const lit: string[] = [];
  const tips: [number, number][] = [];
  let seed = 0;
  const grow = (x: number, y: number, angle: number, length: number, depth: number) => {
    seed += 1;
    const bend = (wobble(seed, 4) - 0.5) * 0.3;
    const [mx, my] = [x + Math.cos(angle + bend) * length * 0.55, y + Math.sin(angle + bend) * length * 0.55];
    const [ex, ey] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    limbs[depth] = `${limbs[depth] ?? ''}M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    if (depth > 0 && depth < 5) lit.push(`M${(x - 0.5).toFixed(1)} ${(y - 1).toFixed(1)}Q${(mx - 0.5).toFixed(1)} ${(my - 1).toFixed(1)} ${(ex - 0.3).toFixed(1)} ${(ey - 0.8).toFixed(1)}`);
    if (depth >= 4 || (depth === 3 && wobble(seed, 17) > 0.4)) tips.push([ex, ey]);
    if (depth === 6) return;
    const ways = depth === 0 ? [-0.62, -0.06, 0.55] : depth < 3 && wobble(seed, 9) > 0.55 ? [-0.55, 0.02, 0.5] : [-0.42, 0.4];
    ways.forEach((way, n) => {
      const spread = way + (wobble(seed * 3 + n, 5) - 0.5) * 0.3;
      // Limbs reach up again as they go out, as a tree's do.
      const next = angle + spread;
      const lift = Math.cos(next) * -0.1 * Math.sign(Math.cos(next)) * (Math.cos(next) > 0 ? 1 : -1);
      grow(ex, ey, next + lift, length * (0.7 + wobble(seed * 5 + n, 6) * 0.16), depth + 1);
    });
  };
  grow(0, 0, -Math.PI / 2 - 0.05, 31, 0);
  return { limbs: Object.entries(limbs).map(([depth, d]) => ({ d, w: [8.5, 5, 3.3, 2.1, 1.4, 0.9, 0.6][Number(depth)] })), lit: lit.join(''), tips };
})();

const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;

/** The leaves of a season, dark to light, each tone a little further up and to the left where the sun is. */
const LEAVES = Object.fromEntries(
  YEAR.map((season) => {
    const { leaf, size, bare } = VIEW[season];
    const kept = TREE.tips.filter((_, n) => wobble(n, 21) >= bare);
    return [
      season,
      leaf.map((_, tone) =>
        kept
          .filter((_tip, n) => tone < 2 || n % 2 === 0)
          .map(([x, y], n) => dot(x + (wobble(n, tone + 1) - 0.5) * size * 1.5 - tone * size * 0.28, y + (wobble(n, tone + 7) - 0.5) * size * 1.3 - tone * size * 0.36, size * ([1, 0.78, 0.4][tone] + wobble(n, tone + 13) * 0.24)))
          .join(''),
      ),
    ];
  }),
) as Record<Season, string[]>;

export function Seasons({ stat, place }: CardProps<'seasons'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Window stage={stage} clock={clock} stat={stat} />;
}

const FRAME = { left: 42, right: 351 };
const RAIL = 27;
const BAR = 9;
const STILE = 12;

const Window = memo(function Window({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'seasons'> }) {
  const { counts, top } = stat.data;
  const tall = Math.max(0, Math.min(1, (stage.clear - 620) / 170));
  const caption = { lead: stat.line };
  const captionBottom = stage.bottom - 18 - 6 * tall;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const head = over + 42;
  const rod = head + 24 + 10 * tall;
  const frameTop = rod + 20;
  /** The top of the sill, where things are stood. */
  const sill = captionTop - 46 - 8 * tall;
  const paneHigh = (sill - frameTop - STILE - RAIL * 2) / 2;
  const paneTop = (row: number) => frameTop + STILE + row * (paneHigh + RAIL);
  const paneLeft = (col: number) => FRAME.left + STILE + col * (PANE + BAR);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.2}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="seasonsWall" x1="0" y1="0" x2="0.3" y2="1">
              <Stop offset="0" stopColor="#E9BC5C" />
              <Stop offset="0.6" stopColor="#D6A03F" />
              <Stop offset="1" stopColor="#B98330" />
            </LinearGradient>
            <Pattern id="seasonsPaper" width={38} height={54} patternUnits="userSpaceOnUse">
              <Path d="M19 10v14M19 14q-6 -1 -7 -7q6 0 7 7M19 14q6 -1 7 -7q-6 0 -7 7M19 20q-5 0 -7 -5M19 20q5 0 7 -5M0 37v14M38 37v14M0 41q6 -1 7 -7q-6 0 -7 7M38 41q-6 -1 -7 -7q6 0 7 7M0 47q5 0 7 -5M38 47q-5 0 -7 -5" stroke="#8C5A12" strokeOpacity={0.17} strokeWidth={1.3} strokeLinecap="round" fill="none" />
            </Pattern>
            <LinearGradient id="seasonsDado" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F3EBD8" />
              <Stop offset="1" stopColor="#DCCFB2" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#seasonsWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#seasonsPaper)" />
          {/* Panelling under the window, with the words on it. */}
          <Rect x={-stage.left} y={sill + 14} width={stage.span} height={stage.h - sill} fill="url(#seasonsDado)" />
          <Rect x={-stage.left} y={sill + 14} width={stage.span} height={4} fill="#fff" opacity={0.8} />
          <Rect x={-stage.left} y={sill + 21} width={stage.span} height={1.4} fill="#A3916A" opacity={0.6} />
          <Rect x={-stage.left} y={sill + 14} width={stage.span} height={1} fill="#8E7B52" opacity={0.5} />
          {Array.from({ length: Math.ceil(stage.left / 393) * 2 + 1 }, (_, n) => (n - Math.ceil(stage.left / 393)) * 393).map((x) => (
            <G key={x}>
              <Rect x={x + 13} y={sill + 33} width={367} height={stage.h - sill} rx={1} fill="#EFE6D0" />
              <Path d={`M${x + 13} ${stage.h}V${sill + 33}H${x + 380}`} stroke="#A3916A" strokeOpacity={0.75} strokeWidth={1.3} fill="none" />
              <Path d={`M${x + 380} ${sill + 33}V${stage.h}`} stroke="#fff" strokeWidth={1.6} fill="none" />
              <Path d={`M${x + 18} ${stage.h}V${sill + 38}H${x + 375}V${stage.h}`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1.2} fill="none" />
            </G>
          ))}
        </Room>
      }>
      <Over y={over} color="#6B3F0C">The view from the window</Over>
      <Words x={29} y={head} face={face.bookItalic} size={37} spacing={-0.7} color="#3A2208">{stat.headline}</Words>

      <Art box={[0, rod - 14, 393, sill - rod + 50]}>
        <Defs>
          <LinearGradient id="seasonsWood" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFDF6" />
            <Stop offset="1" stopColor="#E6DDC8" />
          </LinearGradient>
        </Defs>
        {/* The case: a shadow on the wall, the architrave, the sashes. */}
        <Rect x={FRAME.left - 8} y={frameTop - 4} width={FRAME.right - FRAME.left + 26} height={sill - frameTop + 14} fill="#5B3A08" opacity={0.2} />
        <Rect x={FRAME.left - 12} y={frameTop - 12} width={FRAME.right - FRAME.left + 24} height={sill - frameTop + 12} fill="#EFE7D4" />
        <Path d={`M${FRAME.left - 12} ${sill}V${frameTop - 12}H${FRAME.right + 12}`} stroke="#fff" strokeWidth={2} fill="none" />
        <Path d={`M${FRAME.left - 5} ${sill}V${frameTop - 5}H${FRAME.right + 5}V${sill}`} stroke="#B7A988" strokeWidth={1.2} fill="none" />
        <Path d={`M${FRAME.right + 11.4} ${frameTop - 12}V${sill}`} stroke="#A3916A" strokeWidth={1.2} fill="none" />
        <Rect x={FRAME.left} y={frameTop} width={FRAME.right - FRAME.left} height={sill - frameTop} fill="url(#seasonsWood)" />
      </Art>

      {YEAR.map((season, n) => {
        const [col, row] = [n % 2, Math.floor(n / 2)];
        const box: Box = [paneLeft(col), paneTop(row), PANE, paneHigh];
        return <Pane key={season} season={season} box={box} at={n} top={top} count={counts[season]} clock={clock} />;
      })}

      <Art box={[0, rod - 14, 393, sill - rod + 50]}>
        <Defs>
          <Stud />
          <LinearGradient id="seasonsCloth" x1="0" y1="0" x2="1" y2="0">
            {[0, 0.14, 0.3, 0.42, 0.58, 0.7, 0.86, 1].map((offset, n) => (
              <Stop key={offset} offset={offset} stopColor={['#143C46', '#2F7480', '#174650', '#38828E', '#1A4C57', '#2F7480', '#123841', '#2A6873'][n]} />
            ))}
          </LinearGradient>
          <Pattern id="seasonsSprig" width={15} height={18} patternUnits="userSpaceOnUse">
            <Circle cx={4} cy={5} r={1.5} fill="#F4D48A" fillOpacity={0.75} />
            <Circle cx={11.5} cy={14} r={1.5} fill="#F4D48A" fillOpacity={0.75} />
            <Path d="M4 7.500v3M11.500 16.500v1.500M11.500 0v1.500" stroke="#F4D48A" strokeOpacity={0.4} strokeWidth={0.8} />
          </Pattern>
          <LinearGradient id="seasonsRod" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#6A3E1C" />
            <Stop offset="0.35" stopColor="#C68B52" />
            <Stop offset="1" stopColor="#4A2810" />
          </LinearGradient>
        </Defs>
        {/* The catch on the meeting rail, where the two sashes join. */}
        <G>
          <Rect x={187} y={paneTop(1) - 11.5} width={21} height={4} rx={1.5} fill="#5B3A08" opacity={0.25} />
          <Rect x={185.5} y={paneTop(1) - 14} width={22} height={4.6} rx={1.5} fill="#8C661C" />
          <Path d={`M189 ${paneTop(1) - 12.500}q6 -10 16 -5.500q2.500 1.500 0.500 4z`} fill="#E3BF62" />
          <Path d={`M192 ${paneTop(1) - 16}q5 -4 11 -1.500`} stroke="#FFF3C4" strokeWidth={1} strokeLinecap="round" fill="none" />
          <Circle cx={190} cy={paneTop(1) - 13.2} r={3.4} fill="url(#lapStud)" />
        </G>
        {/* The sill. */}
        <Rect x={FRAME.left - 24} y={sill + 14} width={FRAME.right - FRAME.left + 50} height={9} fill="#6B4C16" opacity={0.22} />
        <Path d={`M${FRAME.left - 12} ${sill}h${FRAME.right - FRAME.left + 24}l9 7h-${FRAME.right - FRAME.left + 42}z`} fill="#FBF6E9" />
        <Rect x={FRAME.left - 21} y={sill + 7} width={FRAME.right - FRAME.left + 42} height={10} rx={1.5} fill="#E9E0CB" />
        <Rect x={FRAME.left - 21} y={sill + 7} width={FRAME.right - FRAME.left + 42} height={1.6} fill="#fff" />
        <Rect x={FRAME.left - 21} y={sill + 15.400} width={FRAME.right - FRAME.left + 42} height={1.6} fill="#A3916A" />
        {/* Curtains, drawn back, and the pole they hang on. */}
        {[1, -1].map((side) => (
          <G key={side} transform={side === 1 ? undefined : 'translate(393 0) scale(-1 1)'}>
            <Path d={curtain(rod, sill + 26, 6)} fill="#3A2408" opacity={0.2} />
            <Path d={curtain(rod, sill + 26, 0)} fill="url(#seasonsCloth)" />
            <Path d={curtain(rod, sill + 26, 0)} fill="url(#seasonsSprig)" />
            <Path d={`M10 ${sill + 21}q10 4 20 0t14 1`} stroke="#F4D48A" strokeOpacity={0.55} strokeWidth={1.4} fill="none" />
          </G>
        ))}
        <Rect x={6} y={rod + 4} width={381} height={5} fill="#3A2408" opacity={0.2} />
        <Rect x={4} y={rod - 4} width={385} height={8} rx={4} fill="url(#seasonsRod)" />
        {[5, 388].map((cx) => (
          <Circle key={cx} cx={cx} cy={rod} r={7.5} fill="#8A552B" stroke="#4A2810" strokeWidth={0.8} />
        ))}
        {[14, 24, 34, 44, 349, 359, 369, 379].map((cx) => (
          <Ellipse key={cx} cx={cx} cy={rod + 1} rx={2.4} ry={7} fill="none" stroke="#E3BF62" strokeWidth={1.8} />
        ))}
      </Art>
      <Arrive clock={clock} kind="drop" at={2300} pivot="bottom" box={[176, sill - 26, 42, 34]}>
        <Art>
          <Found season={top} y={sill + 5} />
        </Art>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#3A2208" soft="#6B4A20" />
      </Arrive>
    </Card>
  );
});

/** A curtain drawn back to the left of the window, falling from the pole to below the sill. */
const curtain = (top: number, foot: number, by: number) => {
  const high = foot - top;
  return `M${6 + by} ${top + 5 + by}H${50 + by}C${54 + by} ${top + high * 0.3} ${49 + by} ${top + high * 0.55} ${44 + by} ${top + high * 0.72}S${47 + by} ${foot - 20} ${46 + by} ${foot + by}q-9 3 -18 0t-20 0C${11 + by} ${top + high * 0.7} ${2 + by} ${top + high * 0.4} ${6 + by} ${top + 5 + by}z`;
};

const Pane = memo(function Pane({ season, box, at, top, count, clock }: { season: Season; box: Box; at: number; top: Season; count: number; clock: Clock }) {
  const lit = season === top;
  const [x, y, w, h] = box;
  const dusk = useAnimatedStyle(() => {
    // The light goes once round the year, and then comes back to stay.
    const from = 300 + at * 420;
    const now = clock.value;
    const passing = Math.min(span(now, from, 200), 1 - span(now, from + 420, 260));
    const staying = lit ? span(now, 2000, 420) : 0;
    return { opacity: 1 - Math.max(passing, staying) };
  });
  const again = useSharedValue(ARRIVAL);
  const reduced = useReducedMotion();
  const onPoke = useCallback(() => {
    haptic.tap();
    if (reduced) return;
    again.set(1700);
    again.set(withTiming(ARRIVAL, { duration: ARRIVAL - 1700, easing: Easing.linear }));
  }, [again, reduced]);
  const colour = lit ? '#8E1F2B' : '#6A5B40';
  // The name and its count, together in the middle of the rail.
  const figure = lit ? 19 : 15.5;
  const wide = widthOf(NAME[season], face.bookItalic, 15);
  const from = x + (w - wide - 7 - widthOf(num(count), face.book, figure)) / 2;
  return (
    <>
      <Part box={box} clip>
        <Art>
          <Outside season={season} box={box} />
        </Art>
        {lit ? <Falling season={season} box={box} clock={clock} again={again} /> : null}
        <Part box={box} style={dusk}>
          <Art>
            <Rect x={x} y={y} width={w} height={h} fill="#1D2448" opacity={0.5} />
          </Art>
        </Part>
        {/* The glass: two long glints, and the shade the bars throw on it. */}
        <Art>
          <Path d={`M${x + w * 0.62} ${y}h16l-${h * 0.5} ${h}h-16zM${x + w * 0.62 + 22} ${y}h5l-${h * 0.5} ${h}h-5z`} fill="#fff" opacity={lit ? 0.14 : 0.06} />
          <Path d={`M${x} ${y + h}V${y}H${x + w}`} stroke="#3A2F1C" strokeOpacity={0.5} strokeWidth={3} fill="none" />
          <Path d={`M${x + w} ${y}V${y + h}H${x}`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1.6} fill="none" />
        </Art>
      </Part>
      <Words x={from} y={y + h + 18.5} face={face.bookItalic} size={15} color={colour}>{NAME[season]}</Words>
      <Words x={from + wide + 7} y={y + h + 19} w={80} face={face.book} size={figure} color={colour}>{num(count)}</Words>
      {lit ? <Poke box={box} onPoke={onPoke} /> : null}
    </>
  );
});

/** The same field and the same tree, whatever the time of year. */
function Outside({ season, box: [x, y, w, h] }: { season: Season; box: Box }) {
  const look = VIEW[season];
  const k = Math.min(1.04, (h - 14) / 152);
  const ground = y + h - GROUND * Math.min(1, k + 0.1);
  const mid = x + w * 0.48;
  const id = `seasonsSky-${season}`;
  const foot = ground + 9;
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={look.sky[0]} />
          <Stop offset="0.85" stopColor={look.sky[1]} />
        </LinearGradient>
        <RadialGradient id="seasonsSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFF6C9" />
          <Stop offset="0.3" stopColor="#FFE58A" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#FFE58A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
      {season === 'summer' ? <Circle cx={x + 112} cy={y + 26} r={30} fill="url(#seasonsSun)" /> : null}
      {season === 'autumn' ? <Circle cx={x + 114} cy={ground - 14} r={26} fill="url(#seasonsSun)" opacity={0.9} /> : null}
      {season === 'spring' ? <Path d={`M${x + 84} ${y + 30}q2 -9 12 -8q6 -9 15 -2q11 -1 11 9zM${x + 4} ${y + 50}q3 -6 9 -5q6 -6 11 0q7 0 7 5z`} fill="#fff" opacity={0.85} /> : null}
      {season === 'winter' ? <Path d={`M${x} ${y + 18}q30 -9 62 0t76 -2v16q-40 8 -70 0t-68 2z`} fill="#fff" opacity={0.18} /> : null}
      <Path d={`M${x} ${ground - 5}q30 -17 62 -7t76 -9v40H${x}z`} fill={look.far} />
      <Path d={`M${x + 96} ${ground - 14}v-7l5 -4.500l5 4.500v7z`} fill={season === 'winter' ? '#8892A8' : '#E9DFC8'} />
      <Path d={`M${x + 95} ${ground - 20.500}l6 -5.500l6 5.500z`} fill={season === 'winter' ? '#fff' : '#8A4B3A'} />
      <Path d={`M${x} ${ground + 4}q44 -10 90 -2t${w - 90} 3V${y + h}H${x}z`} fill={look.near} />
      <Path d={`M${x} ${ground + 20}q50 -9 ${w} 2V${y + h}H${x}z`} fill={look.nearShade} opacity={0.55} />
      {/* A post-and-rail fence along the bottom of the field. */}
      <Path d={[0, 1, 2, 3, 4].map((n) => `M${x + 8 + n * 31} ${y + h}v-15`).join('') + `M${x} ${y + h - 11}h${w}M${x} ${y + h - 5}h${w}`} stroke={season === 'winter' ? '#6A6470' : '#6B4C30'} strokeWidth={2.2} opacity={0.85} />
      {season === 'winter' ? <Path d={`M${x} ${y + h - 12.500}h${w}`} stroke="#fff" strokeWidth={1.4} /> : null}
      <Ellipse cx={mid + 8} cy={foot + 1} rx={34 * k} ry={4.5} fill="#1E2A1A" opacity={season === 'winter' ? 0.12 : 0.22} />
      {season === 'autumn'
        ? Array.from({ length: 26 }, (_, n) => <Circle key={n} cx={mid - 44 + wobble(n, 3) * 96} cy={foot + 1 + wobble(n, 5) * 10} r={1 + wobble(n, 8)} fill={look.leaf[n % 3]} />)
        : null}
      {season === 'spring'
        ? Array.from({ length: 13 }, (_, n) => <Circle key={n} cx={x + 6 + wobble(n, 3) * 126} cy={foot + 2 + wobble(n, 5) * 11} r={1.5} fill={n % 4 ? '#FFE15A' : '#fff'} />)
        : null}
      <G transform={`translate(${mid} ${foot}) scale(${k})`}>
        <Path d="M-4.200 -8Q-5 -1 -10 1.500H10Q4.500 -1 3.600 -8z" fill={look.bark} />
        {TREE.limbs.map(({ d, w: wide }, n) => (
          <Path key={n} d={d} stroke={look.bark} strokeWidth={wide} strokeLinecap="round" fill="none" />
        ))}
        <Path d={TREE.lit} stroke={look.barkLit} strokeWidth={season === 'winter' ? 1.1 : 0.7} strokeLinecap="round" fill="none" opacity={season === 'winter' ? 0.95 : 0.6} />
        {LEAVES[season].map((d, tone) => (
          <Path key={tone} d={d} fill={look.leaf[tone]} opacity={tone === 0 ? 1 : 0.94} />
        ))}
      </G>
    </>
  );
}

/** What comes down past the glass in the pane that is lit: petals, seeds, leaves or snow. */
function Falling({ season, box, clock, again }: { season: Season; box: Box; clock: Clock; again: SharedValue<number> }) {
  const [x, y, w, h] = box;
  const u = w / PANE;
  const style = useAnimatedStyle(() => {
    const k = easeOut(span(Math.min(clock.value, again.value), 1700, 1900));
    return { transform: [{ translateY: `${(k - 1) * 100}%` }, { translateX: `${Math.sin(k * 7) * (1 - k) * 6}%` }] };
  });
  const bits = Array.from({ length: season === 'winter' ? 34 : 13 }, (_, n) => ({ cx: x + wobble(n, 31) * w, cy: y + 6 + wobble(n, 37) * (h - 30), turn: wobble(n, 41) * 360, s: (0.75 + wobble(n, 43) * 0.6) * u }));
  const tone = VIEW[season].leaf;
  return (
    <Part box={box} style={style}>
      <Art>
        {bits.map(({ cx, cy, turn, s }, n) =>
          season === 'winter' ? (
            <Circle key={n} cx={cx} cy={cy} r={s * 1.6} fill="#fff" opacity={0.95} />
          ) : season === 'summer' ? (
            <G key={n} transform={`translate(${cx} ${cy}) rotate(${(turn % 60) - 30}) scale(${s})`}>
              <Path d="M0 0v5M0 0l-3 -3.500M0 0l3 -3.500M0 0v-4.500M0 0l-1.700 -4.200M0 0l1.700 -4.200" stroke="#fff" strokeWidth={0.6} opacity={0.9} />
            </G>
          ) : (
            <Path key={n} d="M0 -3.600Q3 -1.500 0 3.600Q-3 -1.500 0 -3.600z" fill={season === 'spring' ? '#FFE1E8' : tone[n % 3]} transform={`translate(${cx} ${cy}) rotate(${turn}) scale(${s * (season === 'spring' ? 0.9 : 1.25)})`} />
          ),
        )}
      </Art>
    </Part>
  );
}

/** Picked up on the way home, and left on the sill: a feather and an eggshell, shells, conkers, a fir cone. */
function Found({ season, y }: { season: Season; y: number }) {
  const cx = 197;
  switch (season) {
    case 'spring':
      return (
        <>
          <Pool cx={cx} cy={y} rx={15} ry={2.4} color="#6B4C16" strength={0.5} />
          <Path d={`M${cx - 12} ${y - 9}q0 9 9 9.500q9 -0.500 9 -9.500l-3.500 2.500l-2.500 -3.500l-3 3.500l-3 -3.500l-2.500 3z`} fill="#9AD0CF" />
          <Path d={`M${cx - 10} ${y - 6}q1 5 5 5.500`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Path d={`M${cx + 5} ${y}q-1 -8 5 -9.500q6 1.500 5.500 6q-0.500 3.500 -4.500 3.500z`} fill="#B5DEDC" />
          <Path d={`M${cx - 6} ${y - 4}h1M${cx - 1} ${y - 3}h1.200M${cx + 10} ${y - 5}h1`} stroke="#5A7F7E" strokeWidth={1} strokeLinecap="round" />
        </>
      );
    case 'summer':
      return (
        <>
          <Pool cx={cx} cy={y} rx={17} ry={2.4} color="#6B4C16" strength={0.5} />
          <Path d={`M${cx - 6} ${y}Q${cx - 19} ${y - 8} ${cx - 12} ${y - 17}Q${cx - 4} ${y - 23} ${cx + 4} ${y - 17}Q${cx + 11} ${y - 8} ${cx - 2} ${y}z`} fill="#F1B79B" />
          <Path d={`M${cx - 4} ${y - 1}L${cx - 13} ${y - 13}M${cx - 4} ${y - 1}L${cx - 9} ${y - 18}M${cx - 4} ${y - 1}V${y - 20}M${cx - 4} ${y - 1}L${cx + 1} ${y - 18}M${cx - 4} ${y - 1}L${cx + 5} ${y - 13}`} stroke="#C9785A" strokeWidth={1.1} fill="none" />
          <Path d={`M${cx - 12} ${y - 15}q7 -6 14 -1.500`} stroke="#FFE9DC" strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Ellipse cx={cx + 13} cy={y - 3.6} rx={6} ry={4} fill="#8A97A0" />
          <Path d={`M${cx + 8} ${y - 4.500}q5 -2 10 0.500`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1} fill="none" />
        </>
      );
    case 'autumn':
      return (
        <>
          <Pool cx={cx} cy={y} rx={18} ry={2.4} color="#6B4C16" strength={0.5} />
          <Path d={`M${cx + 1} ${y}q-2 -11 8 -13q10 1 9 9q-1 4 -6 4z`} fill="#8FA548" />
          <Path d={`M${cx + 3} ${y - 9}l-3 -2.500M${cx + 7} ${y - 13}l-1.500 -3.500M${cx + 13} ${y - 12.500}l2 -3M${cx + 17} ${y - 8}l3.500 -1.500M${cx + 18} ${y - 3}l3 1`} stroke="#6E8232" strokeWidth={1.3} strokeLinecap="round" />
          <Path d={`M${cx + 4} ${y - 1}q-0.500 -7 5 -8.500q5.500 1 5 6q-1 2.500 -4 2.500z`} fill="#F4EBCB" />
          <Circle cx={cx - 9} cy={y - 7} r={7.2} fill="#6B2A12" />
          <Ellipse cx={cx - 6.5} cy={y - 3.8} rx={4} ry={2.6} fill="#D9B48A" />
          <Ellipse cx={cx - 11.5} cy={y - 10} rx={2.4} ry={1.5} fill="#fff" opacity={0.75} />
          <Circle cx={cx + 9.4} cy={y - 4.4} r={3.4} fill="#7A3316" />
        </>
      );
    default:
      return (
        <>
          <Pool cx={cx} cy={y} rx={15} ry={2.4} color="#6B4C16" strength={0.5} />
          <Path d={`M${cx - 10} ${y - 3}Q${cx - 12} ${y - 14} ${cx} ${y - 27}Q${cx + 12} ${y - 14} ${cx + 10} ${y - 3}Q${cx} ${y + 3} ${cx - 10} ${y - 3}z`} fill="#5E3B22" />
          {[0, 1, 2, 3, 4].map((n) => (
            <Path key={n} d={`M${cx - 9.500 + n * 1.700} ${y - 3 - n * 4.700}q${(9.500 - n * 1.700) / 2} 5 ${9.500 - n * 1.700} 0q${(9.500 - n * 1.700) / 2} 5 ${9.500 - n * 1.700} 0`} stroke="#A9784A" strokeWidth={2} strokeLinecap="round" fill="none" />
          ))}
        </>
      );
  }
}
