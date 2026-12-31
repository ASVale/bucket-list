/**
 * The made-up type: a weather house on a papered wall. Its two doors are the
 * two biggest parts of the year's mix; the figure for the bigger part comes
 * out first, the other takes a turn, and the first comes back. A poke at the
 * house makes them change places, and from then on they wait to be poked.
 *
 * What each of the two who live in it carries is the
 * part of the mix they stand for: a rucksack and a pole for out of doors,
 * popcorn for the sofa, a pie for the table, a ticked list for the rest.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a name of any length: one or two lines of the italic, smaller if two
 *    lines at full size will not hold it;
 *  - any two of the four parts, in either order: both figures can carry any
 *    of the four things, and the plaque under each door says which and how
 *    much;
 *  - only one part to the mix: the second door is shut, and a poke only sets
 *    the house swinging;
 *  - the thermometer between the doors is the bigger part's share;
 *  - a short phone: the house shrinks, hung from the same nail.
 */
import { memo, useCallback } from 'react';
import { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Family, StatOf } from '@/core/wrapped';

import { Shade, Stud } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wrapToFit } from '../tokens';

export const TYPE_INK = ink.onDark;
const WALL = '#213A43';
const ARRIVAL = 7400;
const TURN = 1150;
const PLAQUE: Record<Family, string> = { outdoors: 'OUTDOORS', sofa: 'SOFA', table: 'TABLE', other: 'THE REST' };

export function Type({ stat, place, wrapped }: CardProps<'type'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <House stage={stage} clock={clock} stat={stat} label={wrapped.period.label} />;
}

/** Out a little too far, then back: the prototype's spring. */
function settle(k: number): number {
  'worklet';
  const back = 1.9;
  const t = k - 1;
  return 1 + (back + 1) * t * t * t + back * t * t;
}

const House = memo(function House({ stage, clock, stat, label }: { stage: Stage; clock: Clock; stat: StatOf<'type'>; label: string }) {
  const { name, families } = stat.data;
  const [first, second] = families;
  const reduced = useReducedMotion();
  const tall = Math.max(0, Math.min(1, (stage.clear - 620) / 170));
  // Two lines while they can be read from across a room; a name longer than the engine writes today takes a third.
  const two = wrapToFit(name, face.italic, { width: 345, size: 29, least: 22, lines: 2 });
  const title = two.lines[two.lines.length - 1].endsWith('…') ? wrapToFit(name, face.italic, { width: 345, size: 23, least: 17, lines: 3 }) : two;
  const leading = title.size * 1.24;
  const overline = `If ${label} were a person`.toUpperCase();
  const over = stage.top + OVER;
  const hung = over + 12 + title.lines.length * leading + 20;
  const caption = { lead: 'Going by the mix of your lists:', rest: stat.line };
  const captionH = captionOf(caption).height;
  const dado = stage.bottom - (44 + 46 * tall);
  const captionBottom = dado - 20;
  const hint = second ? 34 : 8;
  const room = captionBottom - captionH - hint - 18 - hung;
  const k = Math.max(0.6, Math.min(1, room / 372));
  // What is spare on a tall phone goes above and below the house, not into it.
  const nail = hung + Math.max(0, room - 372 * k) * 0.4;
  const house: { box: Box; view: Box } = { box: [196.5 - 176.5 * k, nail - 4 * k, 353 * k, 380 * k], view: [20, 222, 353, 380] };
  const foot = nail + 372 * k;

  // Left alone the clock moves them; once poked they are the person's to move.
  const mine = useSharedValue(0);
  const poked = useSharedValue(1);
  const firstOut = useDerivedValue(() => {
    if (mine.value) return poked.value;
    const t = clock.value;
    return second ? settle(span(t, 800, TURN)) - settle(span(t, 4300, TURN)) + settle(span(t, 6200, TURN)) : settle(span(t, 800, TURN));
  });
  const secondOut = useDerivedValue(() => {
    if (mine.value) return 1 - poked.value;
    const t = clock.value;
    return settle(span(t, 4300, TURN)) - settle(span(t, 6200, TURN));
  });
  const swing = usePoke('swing');
  const { poke } = swing;
  const onPoke = useCallback(() => {
    poke();
    if (!second) return;
    const now = mine.get() ? poked.get() : firstOut.get();
    const to = now > 0.5 ? 0 : 1;
    poked.set(now);
    mine.set(1);
    poked.set(reduced ? to : withTiming(to, { duration: TURN, easing: Easing.bezier(0.4, 1.5, 0.5, 1) }));
  }, [firstOut, mine, poke, poked, reduced, second]);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.16}
      wall={
        <Room stage={stage}>
          <Defs>
            <Pattern id="typePaper" width={44} height={52} patternUnits="userSpaceOnUse">
              <Rect width={44} height={52} fill="#3B5C68" />
              <Path d="M22 6v18M22 12q-7-2-8-8M22 12q7-2 8-8M22 19q-6 0-8-5M22 19q6 0 8-5" fill="none" stroke="#4C7180" strokeWidth={1.2} strokeLinecap="round" />
              <Path d="M0 32v18M0 38q-7-2-8-8M0 38q7-2 8-8M44 32v18M44 38q-7-2-8-8M44 38q7-2 8-8M0 45q6 0 8-5M44 45q-6 0-8-5" fill="none" stroke="#4C7180" strokeWidth={1.2} strokeLinecap="round" />
              <Circle cx={22} cy={4} r={1.8} fill="#C9B37A" />
              <Circle cx={0} cy={30} r={1.8} fill="#C9B37A" />
              <Circle cx={44} cy={30} r={1.8} fill="#C9B37A" />
            </Pattern>
            <RadialGradient id="typeLit" cx="16%" cy="4%" r="110%">
              <Stop offset="0" stopColor="#FFF7DA" stopOpacity={0.34} />
              <Stop offset="0.55" stopColor="#fff" stopOpacity={0} />
              <Stop offset="1" stopColor="#0C1A20" stopOpacity={0.5} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#typePaper)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#typeLit)" />
          {/* The dado rail, and the panelling under it. */}
          <Rect x={-stage.left} y={dado + 8} width={stage.span} height={stage.h} fill="#1F3A44" />
          <Rect x={-stage.left} y={dado} width={stage.span} height={10} fill="#E9E3D2" />
          <Rect x={-stage.left} y={dado} width={stage.span} height={2} fill="#fff" opacity={0.8} />
          <Rect x={-stage.left} y={dado + 9} width={stage.span} height={2} fill="#0C1A20" opacity={0.5} />
          {[18, 205].map((x) => (
            <G key={x}>
              <Rect x={x} y={dado + 26} width={170} height={140} rx={2} fill="none" stroke="#14272E" strokeWidth={1.6} />
              <Rect x={x + 2} y={dado + 28} width={170} height={140} rx={2} fill="none" stroke="#3F6470" strokeWidth={1} opacity={0.7} />
            </G>
          ))}
        </Room>
      }>
      <Arrive clock={clock} kind="rise" at={100} box={[10, over - 16, 373, 24]}>
        <Words x={198.2} y={over} align="centre" face={face.engraved} size={sizeToFit(overline, face.engraved, 300, 10.5, 7.5, 0.33)} spacing={3.4} color="#D9C98F">{overline}</Words>
      </Arrive>
      {title.lines.map((line, at) => (
        <Arrive key={at} clock={clock} kind="rise" at={250 + at * 150} box={[10, over + 14 + at * leading, 373, leading + 6]}>
          <Words x={196.5} y={over + 12 + (at + 1) * leading - title.size * 0.28} align="centre" face={face.italic} size={title.size} color={at === title.lines.length - 1 ? '#E9CB7C' : '#F6EFDC'}>{line}</Words>
        </Arrive>
      ))}

      <Arrive clock={clock} kind="sway" at={300} pivot={[196.5, 226]} {...house}>
        <Part box={house.view} pivot={[196.5, 226]} style={swing.style}>
          <Art>
            <Defs>
              <Stud />
              <LinearGradient id="typeDoor" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#140B07" />
                <Stop offset="1" stopColor="#3A2418" />
              </LinearGradient>
              <LinearGradient id="typeFront" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#F3E8CE" />
                <Stop offset="1" stopColor="#DCCBA4" />
              </LinearGradient>
            </Defs>
            {/* Hung on a nail. */}
            <Circle cx={196.5} cy={226} r={3.4} fill="url(#lapStud)" />
            <Path d="M196.500 227v14" stroke="#D8C89B" strokeWidth={1.4} />
            <Shade x={42} y={374} w={313} h={226} far={9} color="#0C1A20" strength={0.5} />
            {/* The front. */}
            <Path d="M60 566V364L196.500 270 333 364V566Z" fill="url(#typeFront)" />
            <Path d="M60 404h273M60 444h24M172 444h49M309 444h24M60 484h24M172 484h49M309 484h24M60 524h24M172 524h49M309 524h24M96 372h201M132 348h129M160 328h73" stroke="#B9A677" strokeWidth={0.7} opacity={0.7} />
            <Path d="M68 566V376L196.500 290 325 376V566" fill="none" stroke="#B3202F" strokeWidth={1.6} />
            {/* A heart cut in the gable. */}
            <Path d="M196.500 342q-17-12-17-23a8.500 8.500 0 0 1 17-3a8.500 8.500 0 0 1 17 3q0 11-17 23z" fill="#22130C" stroke="#B3202F" strokeWidth={1.4} />
            {/* The two doorways. */}
            <Path d="M84 560V432a44 44 0 0 1 88 0V560ZM221 560V432a44 44 0 0 1 88 0V560Z" fill="url(#typeDoor)" />
            <Path d="M81 560V432a47 47 0 0 1 94 0V560M218 560V432a47 47 0 0 1 94 0V560" fill="none" stroke="#B3202F" strokeWidth={3} />
            <Path d="M76 560V432a52 52 0 0 1 104 0V560M213 560V432a52 52 0 0 1 104 0V560" fill="none" stroke="#2F6E55" strokeWidth={1.2} />
            {second ? null : (
              <>
                {/* Nobody lives behind the second door: it is shut. */}
                <Path d="M221 560V432a44 44 0 0 1 88 0V560Z" fill="#2F6E55" />
                <Path d="M243 560V394M265 560V388M287 560V394" stroke="#1E4A39" strokeWidth={1.4} />
                <Path d="M221 470h88M221 530h88" stroke="#1E4A39" strokeWidth={5} />
                <Circle cx={297} cy={500} r={3.2} fill="url(#lapStud)" />
              </>
            )}
            {/* The thermometer between: the bigger part's share. */}
            <Rect x={186} y={408} width={21} height={134} rx={10.5} fill="#FBF6E6" stroke="#7A5A2A" strokeWidth={0.9} />
            <Path d="M189 430h5M189 444h3M189 458h5M189 472h3M189 486h5M189 500h3M189 514h5" stroke="#7A5A2A" strokeWidth={0.8} />
            <Path d="M198.500 420V524" stroke="#DDD5BE" strokeWidth={5} strokeLinecap="round" />
            <Path d={`M198.500 ${(524 - Math.max(0.06, Math.min(1, first.share)) * 104).toFixed(1)}V524`} stroke="#C8312F" strokeWidth={2.8} strokeLinecap="round" />
            <Circle cx={198.5} cy={527} r={6} fill="#C8312F" />
            <Circle cx={196.8} cy={525} r={1.6} fill="#fff" opacity={0.6} />
          </Art>

          <Sign out={firstOut} cx={128} family={first.family} />
          {second ? <Sign out={secondOut} cx={265} family={second.family} /> : null}
          <Dweller out={firstOut} cx={128} who="her" family={first.family} />
          {second ? <Dweller out={secondOut} cx={265} who="him" family={second.family} /> : null}

          <Art>
            {/* The roof, with its barge boards. */}
            <Path d="M196.500 262L352 366L344 378L196.500 280L49 378L41 366Z" fill="#EFE3C6" />
            {SCALLOPS.map(([cx, cy], at) => (
              <Circle key={at} cx={cx} cy={cy} r={5.2} fill="#EFE3C6" />
            ))}
            <Defs>
              <LinearGradient id="typeRoof" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#7A4E2C" />
                <Stop offset="1" stopColor="#4E2F18" />
              </LinearGradient>
            </Defs>
            <Path d="M196.500 236L370 352L353 370L196.500 264L40 370L23 352Z" fill="url(#typeRoof)" />
            <Path d="M196.500 236L370 352L367 355L196.500 241L26 355L23 352Z" fill="#B98B58" opacity={0.7} />
            <Path d="M196.500 246L361 356M196.500 255L356 362M196.500 246L32 356M196.500 255L37 362" stroke="#3A2110" strokeWidth={1} opacity={0.6} />
            <Rect x={192.5} y={230} width={8} height={14} rx={2} fill="#4E2F18" />
            <Circle cx={196.5} cy={246} r={5} fill="#B3202F" />
            {/* The step they stand on, and the plaques. */}
            <Rect x={40} y={566} width={313} height={30} rx={2} fill="#6B4427" />
            <Rect x={40} y={566} width={313} height={2} fill="#C99A66" />
            <Rect x={40} y={592} width={313} height={4} fill="#3E2412" />
            <Rect x={78} y={573} width={100} height={17} rx={8.5} fill="#FBF6E6" />
            {second ? <Rect x={215} y={573} width={100} height={17} rx={8.5} fill="#FBF6E6" /> : null}
          </Art>
          <Plaque cx={128} family={first.family} share={first.share} />
          {second ? <Plaque cx={265} family={second.family} share={second.share} /> : null}
        </Part>
      </Arrive>

      {second ? (
        <Arrive clock={clock} kind="fade" at={2200} box={[20, foot + 6, 353, 30]}>
          <Words x={196.5} y={foot + 27} align="centre" face={face.hand} size={20} color="#E7C873">tap the house and they change places</Words>
        </Arrive>
      ) : null}
      <Arrive clock={clock} kind="rise" at={1800} box={[0, captionBottom - captionH - 6, 393, captionH + 12]}>
        <Caption x={196.5} bottom={captionBottom} align="centre" w={340} {...caption} color="#F6EFDC" soft="#C4D3D0" />
      </Arrive>
      <Poke box={[196.5 - 144 * k, nail + 62 * k, 288 * k, 310 * k]} onPoke={onPoke} />
    </Card>
  );
});

const SCALLOPS = Array.from({ length: 10 }, (_, at) => (at + 1) / 11).flatMap((k) => [
  [+(196.5 + 151.5 * k).toFixed(1), +(283 + 98 * k).toFixed(1)],
  [+(196.5 - 151.5 * k).toFixed(1), +(283 + 98 * k).toFixed(1)],
]);

function Plaque({ cx, family, share }: { cx: number; family: Family; share: number }) {
  const text = `${PLAQUE[family]} ${Math.round(share * 100)}%`;
  return (
    <Words x={cx + 1.2} y={585.6} align="centre" w={100} face={face.poster} size={sizeToFit(text, face.poster, 84, 11, 8, 0.22)} spacing={2.4} color="#5B1F24">{text}</Words>
  );
}

/** What hangs over a door, lit while its figure is out. */
const Sign = memo(function Sign({ out, cx, family }: { out: SharedValue<number>; cx: number; family: Family }) {
  const style = useAnimatedStyle(() => ({ opacity: 0.28 + 0.72 * Math.max(0, Math.min(1, out.value)) }));
  return (
    <Part box={[cx - 22, 344, 44, 44]} style={style}>
      <Art>
        <G transform={`translate(${cx - 128} 0)`}>
          {family === 'outdoors' ? (
            <>
              <Circle cx={128} cy={366} r={8} fill="#F2B84B" />
              <Path d="M128 352v-5M128 380v5M114 366h-5M142 366h5M118 356l-3.500-3.500M138 356l3.500-3.500M118 376l-3.500 3.500M138 376l3.500 3.500" stroke="#F2B84B" strokeWidth={2} strokeLinecap="round" />
            </>
          ) : family === 'sofa' ? (
            <>
              <Path d="M115 372a8 8 0 0 1 2-15.500a11 11 0 0 1 21-1.500a8.500 8.500 0 0 1 4 17z" fill="#8FA6B4" />
              <Path d="M120 378l-2.500 6M130 378l-2.500 6M140 378l-2.500 6" stroke="#3F8FD0" strokeWidth={2} strokeLinecap="round" />
            </>
          ) : family === 'table' ? (
            <>
              <Circle cx={128} cy={366} r={9.5} fill="#FBF6E6" stroke="#B3202F" strokeWidth={1.4} />
              <Circle cx={128} cy={366} r={5.4} fill="none" stroke="#B9A677" strokeWidth={0.9} />
              <Path d="M112.500 355v22M110 355v6q0 3 2.500 3t2.500-3v-6" stroke="#8A6A3A" strokeWidth={1.5} strokeLinecap="round" fill="none" />
              <Path d="M144 377V355q4 3 4 9t-4 4" stroke="#8A6A3A" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </>
          ) : (
            <>
              <Path d="M128 352l3.600 9.400 10 .600-7.800 6.300 2.600 9.700-8.400-5.500-8.400 5.500 2.600-9.700-7.800-6.300 10-.600z" fill="#F2B84B" />
            </>
          )}
        </G>
      </Art>
    </Part>
  );
});

/**
 * One of the two who live in the house. Inside, they are small and in the
 * dark of the doorway; out, they come forward on to the step.
 */
const Dweller = memo(function Dweller({ out, cx, who, family }: { out: SharedValue<number>; cx: number; who: 'her' | 'him'; family: Family }) {
  const { u } = useOrigin();
  const figure = useAnimatedStyle(() => ({ transform: [{ translateY: (-4 + 19 * out.value) * u }, { scale: 0.86 + 0.21 * out.value }] }));
  const dark = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - Math.max(0, Math.min(1, out.value))) }));
  const box: Box = [cx - 44, 388, 88, 176];
  const sleeve = who === 'her' ? '#2F6347' : '#1E3550';
  const skin = who === 'her' ? '#F1CBA6' : '#EFC7A0';
  return (
    <>
      <Part box={box} pivot={[cx, 552]} style={figure}>
        <Art>
          <G transform={`translate(${cx - 128} 0)`}>
            {family === 'outdoors' ? (
              <>
                <Rect x={106} y={494} width={11} height={26} rx={4.5} fill="#C8312F" />
                <Rect x={106} y={494} width={11} height={5} rx={2.5} fill="#8E1826" />
              </>
            ) : null}
            {who === 'her' ? (
              <>
                <Path d="M115.500 478Q114 461.500 128 461Q142 461.500 140.500 478L143.500 507Q139 511 135.500 502L135 488H121L120.500 502Q117 511 112.500 507Z" fill="#E3BC52" />
                <Path d="M118.500 524h7.500v21h-7.500zM130 524h7.500v21h-7.500z" fill="#3B4A5A" />
                <Rect x={116.5} y={542} width={10.5} height={10} rx={3.5} fill="#4A2D18" />
                <Rect x={129} y={542} width={10.5} height={10} rx={3.5} fill="#4A2D18" />
                <Path d="M117 549h10M129.500 549h10" stroke="#C99A66" strokeWidth={1.2} />
                <Path d="M112.500 529Q110 501 118.500 492H137.500Q146 501 143.500 529Z" fill="#3E7B5A" />
                <Path d="M112.500 529Q110 501 118.500 492H124Q117 503 118.500 529Z" fill="#fff" opacity={0.14} />
                <Path d="M128 493V529" stroke="#24523A" strokeWidth={1.2} />
                <Path d="M112.700 524h30.600" stroke="#24523A" strokeWidth={2.4} />
              </>
            ) : (
              <>
                <Path d="M118.500 524h7.500v21h-7.500zM130 524h7.500v21h-7.500z" fill="#2A2A33" />
                <Rect x={116.5} y={542} width={10.5} height={10} rx={3.5} fill="#3A2418" />
                <Rect x={129} y={542} width={10.5} height={10} rx={3.5} fill="#3A2418" />
                <Path d="M112.500 529Q110 501 118.500 492H137.500Q146 501 143.500 529Z" fill="#27425E" />
                <Path d="M112.500 529Q110 501 118.500 492H124Q117 503 118.500 529Z" fill="#fff" opacity={0.12} />
                <Path d="M112.700 525h30.600" stroke="#1A2E44" strokeWidth={3} />
              </>
            )}
            <Carried family={family} sleeve={sleeve} skin={skin} />
            {who === 'her' ? (
              <>
                <Rect x={124.5} y={486} width={7} height={8} fill="#E9BF98" />
                <Circle cx={128} cy={478} r={11.5} fill="#F1CBA6" />
                <Path d="M116.300 476Q118.500 464.500 128 464.300Q138 464.500 139.700 476Q135.500 468.500 128.500 470.500Q124 466.500 116.300 476Z" fill="#EBC860" />
                <Path d="M119 470Q123 465.500 128 465.300" stroke="#F8E5A0" strokeWidth={1} fill="none" strokeLinecap="round" />
                <Path d="M116.300 475Q114.500 487 116 500M139.700 475Q141.500 487 140 500" stroke="#E3BC52" strokeWidth={3.4} strokeLinecap="round" fill="none" />
                <Circle cx={124} cy={478.5} r={1.15} fill="#2A2118" />
                <Circle cx={132} cy={478.5} r={1.15} fill="#2A2118" />
                <Path d="M124.500 483Q128 485.800 131.500 483" stroke="#9A4A36" strokeWidth={0.95} fill="none" strokeLinecap="round" />
                <Circle cx={121.5} cy={481.5} r={1.9} fill="#E58E7C" opacity={0.5} />
                <Circle cx={134.5} cy={481.5} r={1.9} fill="#E58E7C" opacity={0.5} />
              </>
            ) : (
              <>
                <Rect x={124.5} y={486} width={7} height={8} fill="#E2B58E" />
                <Rect x={118} y={489} width={20} height={6} rx={3} fill="#D9A93B" />
                <Path d="M121 494v11" stroke="#D9A93B" strokeWidth={5} strokeLinecap="round" />
                <Path d="M119.300 505h3.400" stroke="#A77A0C" strokeWidth={1} />
                <Circle cx={128} cy={478} r={11.5} fill="#EFC7A0" />
                <Path d="M117 480Q117.500 491 128 491.700Q138.500 491 139 480Q136.500 485 132.500 484.200Q128 482.600 123.500 484.200Q119.500 485 117 480Z" fill="#3B2A1E" />
                <Path d="M123.800 484.300Q128 481.800 132.200 484.300Q128 486 123.800 484.300Z" fill="#2A1C13" />
                <Path d="M116.300 477Q115.500 464 128 463.300Q140.500 464 139.700 477Q136 469.500 128 469.800Q120 469.500 116.300 477Z" fill="#3B2A1E" />
                <Path d="M120 468Q124 464.800 128.500 464.600" stroke="#6B4E3A" strokeWidth={1} fill="none" strokeLinecap="round" />
                <Circle cx={124} cy={477.5} r={1.15} fill="#2A2118" />
                <Circle cx={132} cy={477.5} r={1.15} fill="#2A2118" />
              </>
            )}
          </G>
        </Art>
      </Part>
      <Part box={box} style={dark}>
        <Art>
          <Path d={`M${cx - 44} 560V432a44 44 0 0 1 88 0V560Z`} fill="#150B07" />
        </Art>
      </Part>
    </>
  );
});

/** Arms, and what is in them. Drawn for a figure standing at x 128. */
function Carried({ family, sleeve, skin }: { family: Family; sleeve: string; skin: string }) {
  if (family === 'outdoors') {
    return (
      <>
        <Path d="M120.500 492.500L118 522M135.500 492.500L138 522" stroke="#8E1826" strokeWidth={2.2} />
        <Path d="M115.500 498Q110.500 508 112 520M140.500 498Q146.500 503 149.500 511" stroke={sleeve} strokeWidth={6} strokeLinecap="round" fill="none" />
        <Circle cx={112} cy={522} r={3.3} fill={skin} />
        <Circle cx={150} cy={512} r={3.3} fill={skin} />
        <Path d="M150.500 505L154 552" stroke="#5B6166" strokeWidth={1.7} strokeLinecap="round" />
        <Rect x={148.2} y={500} width={4.4} height={7} rx={2} fill="#22130C" />
        <Path d="M151 546h6" stroke="#5B6166" strokeWidth={1.4} />
      </>
    );
  }
  return (
    <>
      <Path d="M115.500 498Q112.500 506 119 514M140.500 498Q143.500 506 137 514" stroke={sleeve} strokeWidth={6} strokeLinecap="round" fill="none" />
      {family === 'sofa' ? (
        <>
          <Circle cx={123} cy={503.5} r={3} fill="#F6E3A0" />
          <Circle cx={128} cy={502} r={3.3} fill="#F6E3A0" />
          <Circle cx={133} cy={503.5} r={3} fill="#F6E3A0" />
          <Circle cx={125.5} cy={500.5} r={2.4} fill="#F6E3A0" />
          <Circle cx={130.8} cy={500.3} r={2.4} fill="#F6E3A0" />
          <Path d="M119.500 505H136.500L134.500 523H121.500Z" fill="#FBF8EE" />
          <Path d="M122.300 505h3l.7 18h-2.600zM127 505h2.800v18h-2.800zM131.600 505h3l-1 18h-2.600z" fill="#C8312F" />
        </>
      ) : family === 'table' ? (
        <>
          <Path d="M124 499q1.500-3 0-6M128 498q1.500-3 0-6M132 499q1.500-3 0-6" stroke="#F6EFDC" strokeOpacity={0.6} strokeWidth={1} fill="none" strokeLinecap="round" />
          <Path d="M118.500 512q9.500-15 19 0z" fill="#C98B4B" />
          <Path d="M121 509q7-8 14 0" stroke="#8A5A26" strokeWidth={0.9} fill="none" />
          <Path d="M128 503v6M124.500 505l1.500 4.500M131.500 505l-1.500 4.500" stroke="#8A5A26" strokeWidth={0.9} strokeLinecap="round" />
          <Path d="M116 512h24l-2.500 5h-19z" fill="#FBF8EE" />
          <Path d="M116 512h24" stroke="#B3202F" strokeWidth={1.2} />
        </>
      ) : (
        <>
          <Rect x={119.5} y={499} width={17} height={23} rx={1.5} fill="#FBF8EE" />
          <Rect x={124.5} y={497} width={7} height={4} rx={1} fill="#8E8E9A" />
          <Path d="M122 507l1.300 1.400 2.200-2.800M122 512.500l1.300 1.400 2.200-2.800M122 518l1.300 1.400 2.200-2.800" stroke="#2F6E55" strokeWidth={1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M128 507.500h6M128 513h6M128 518.500h4.500" stroke="#8A7A52" strokeWidth={1} strokeLinecap="round" />
        </>
      )}
      <Circle cx={119.3} cy={514.5} r={3.3} fill={skin} />
      <Circle cx={136.7} cy={514.5} r={3.3} fill={skin} />
    </>
  );
}
