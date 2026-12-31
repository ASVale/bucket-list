import { memo, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';

import { useGrown } from '../engines/useGrown';
import { flower } from './covers/ornament';
import { Lettering } from './covers/Lettering';
import { BIRD, CROWN, cutDisc, cutHalf, disc, FLAME, FLUKE, HAND, HEART, leaf, place, star } from './covers/shapes';
import type { MotifId } from './binding';
import { contrast, mix, readable } from './palette';
import { runOf } from './seed';
import { layoutSpine } from './spineLayout';

/**
 * A book from its back edge, lying down. Stood on a shelf it is this same
 * drawing turned a quarter (`Upright`), so what is on the shelf is what was in
 * the pile, and what is pulled out is that too.
 */
export const Spine = memo(function Spine({ item, length, thick, lit = 'top', worn = false }: {
  item: ItemView;
  length: number;
  thick: number;
  /** Which long side the lamp is on. */
  lit?: 'top' | 'foot';
  /** It has been read: a paperback's back is creased for good. */
  worn?: boolean;
}) {
  const { title, subtitle, group, facts } = item;
  // Only what is printed on it: a new date or score is no reason to draw it again.
   
  const grown = useGrown();
  const at = useMemo(() => layoutSpine({ title, subtitle, group, facts }, length, thick, grown), [title, subtitle, group, facts, length, thick, grown]);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { b, box } = at;
  const [l, t] = [length, thick];
  const run = runOf(b.seed);
  const second = contrast(b.accent, b.cloth) > 1.9 ? b.accent : b.second;
  const gold = b.hard ? (contrast(b.ink, b.cloth) > 3 ? b.ink : second) : second;
  const boxInk = b.design === 'boards' ? readable(mix(b.cloth, '#1A120B', 0.35), '#F1E6CC') : readable(contrast(b.pale, second) > contrast(b.deep, second) ? b.pale : b.deep, second);
  // The boards of a hardback stand proud of its back, at the sides and at the ends.
  const [side, end] = b.hard ? [2.4, 2] : [0, 0];
  const n = (value: number) => value.toFixed(1);
  const body = b.hard
    ? `M${end} ${side}Q${end + 1.6} ${n(t / 2)} ${end} ${n(t - side)}H${n(l - end)}Q${n(l - end - 1.6)} ${n(t / 2)} ${n(l - end)} ${side}Z`
    : `M0.9 0H${n(l * 0.4)}L${n(l * 0.41)} 0.35L${n(l * 0.44)} 0H${n(l - 0.7)}L${n(l)} 1V${n(t - 0.6)}L${n(l - 1.1)} ${n(t)}H0.6L0 ${n(t - 1.2)}V0.7Z`;
  const nick = (x: number, y: number, dx: number, dy: number) => `M${n(x)} ${n(y)}l${n(dx * (1.5 + run() * 4))} 0L${n(x + dx)} ${n(y + dy * 1.2)}L${n(x)} ${n(y + dy * (1.2 + run() * 3))}Z`;
  const crease = (y: number) => `M0 ${n(y)}C${n(l * 0.3)} ${n(y + 1.4 * (run() - 0.5))} ${n(l * 0.6)} ${n(y + 2 * (run() - 0.5))} ${n(l)} ${n(y + run() - 0.5)}`;

  return (
    <View style={{ width: l, height: t }}>
      <Svg width={l} height={t} style={styles.all}>
        <Defs>
          <LinearGradient id={id} x1="0" y1={lit === 'top' ? '0' : '1'} x2="0" y2={lit === 'top' ? '1' : '0'}>
            <Stop offset="0" stopColor="#FFF0CC" stopOpacity={0.34} />
            <Stop offset={b.hard ? 0.24 : 0.08} stopColor="#FFF0CC" stopOpacity={0.12} />
            <Stop offset="0.55" stopColor="#0A0604" stopOpacity={0.02} />
            <Stop offset={b.hard ? 0.84 : 0.93} stopColor="#0A0604" stopOpacity={0.26} />
            <Stop offset="1" stopColor="#0A0604" stopOpacity={0.5} />
          </LinearGradient>
        </Defs>
        {b.hard ? (
          <>
            <Rect width={l} height={3.4} rx={0.8} fill={mix(b.cloth, '#FFF0CC', 0.12)} />
            <Rect y={t - 3.4} width={l} height={3.4} rx={0.8} fill={mix(b.cloth, '#0A0604', 0.35)} />
            {/* The sewn band at each end, in two silks. */}
            {[0.6, l - 2.6].map((x) => (
              <Path key={x} d={`M${n(x + 1)} 4.4V${n(t - 4.4)}`} stroke={b.pale} strokeWidth={2} />
            ))}
            {[0.6, l - 2.6].map((x) => (
              <Path key={x} d={`M${n(x + 1)} 4.4V${n(t - 4.4)}`} stroke={second} strokeWidth={2} strokeDasharray="1.6 1.6" />
            ))}
          </>
        ) : null}
        <Path d={body} fill={b.cloth} />
        <Decoration at={at} length={l} thick={t} second={second} gold={gold} run={run} />
        {box && b.design === 'boards' ? (
          <>
            <Rect x={box.x + 0.6} y={6.4} width={box.width} height={t - 11.6} fill="#0A0604" opacity={0.3} />
            <Rect x={box.x} y={5.8} width={box.width} height={t - 11.6} fill="#F1E6CC" />
            <Rect x={box.x + 2.2} y={8} width={box.width - 4.4} height={t - 16} fill="none" stroke={boxInk} strokeWidth={0.6} />
          </>
        ) : null}
        {box && b.design === 'poster' ? <Rect x={box.x} y={0} width={box.width} height={t} fill={second} /> : null}
        {worn && !b.hard ? (
          <>
            <Path d={crease(t * 0.33)} stroke="#FFF6E0" strokeOpacity={0.34} strokeWidth={0.9} fill="none" />
            <Path d={crease(t * 0.35)} stroke="#0A0604" strokeOpacity={0.22} strokeWidth={0.7} fill="none" />
            <Path d={crease(t * 0.66)} stroke="#FFF6E0" strokeOpacity={0.26} strokeWidth={0.8} fill="none" />
          </>
        ) : null}
        <Rect width={l} height={t} fill={`url(#${id})`} />
        {b.hard ? <Path d={`M${end} 4.1H${n(l - end)}M${end} ${n(t - 4.1)}H${n(l - end)}`} stroke="#0A0604" strokeOpacity={0.4} strokeWidth={1.1} /> : null}
        {b.hard ? null : (
          <Path d={nick(0, 0, 1, 1) + nick(l, 0, -1, 1) + nick(l, t, -1, -1) + (worn ? nick(0, t, 1, -1) : '')} fill={mix(b.pale, '#FFFFFF', 0.2)} opacity={0.8} />
        )}
      </Svg>
      <Lettering set={at.title.set} face={b.face} colour={box && b.design === 'boards' ? boxInk : b.ink} x={at.title.x} y={at.title.y} width={at.title.width} />
      {at.author ? (
        <Lettering set={at.author.set} face={at.author.face} colour={box ? boxInk : b.ink} x={at.author.x} y={at.author.y} width={at.author.width} />
      ) : null}
    </View>
  );
});

/** One thing from the cover, small enough for the foot of the spine. */
const DEVICES: Partial<Record<MotifId, (x: number, y: number, r: number) => string>> = {
  birds: (x, y, r) => place(BIRD.body, x, y + r * 0.2, r * 0.95) + place(BIRD.wing, x, y + r * 0.2, r * 0.95),
  waves: (x, y, r) => place(FLUKE, x, y - r * 0.05, r * 0.85),
  heart: (x, y, r) => place(HEART.left, x, y, r * 0.72) + place(HEART.right, x, y, r * 0.72),
  flame: (x, y, r) => place(FLAME, x, y, r * 0.95),
  crown: (x, y, r) => place(CROWN, x, y, r * 0.75),
  hand: (x, y, r) => place(HAND, x, y, r * 0.8),
  stars: (x, y, r) => star(x, y, r * 0.95),
  night: (x, y, r) => star(x + r * 0.2, y - r * 0.2, r * 0.6) + star(x - r * 0.45, y + r * 0.4, r * 0.32),
  sprig: (x, y, r) => [-90, -140, -40, -170, -10].map((angle) => leaf(x, y + r * 0.75, r * (angle === -90 ? 1.6 : 1.1), angle, 0.3)).join(''),
  arches: (x, y, r) => `M${x - r * 0.5} ${y + r * 0.8}V${y}A${r * 0.5} ${r * 0.5} 0 0 1 ${x + r * 0.5} ${y}V${y + r * 0.8}Z`,
  clock: (x, y, r) => `M${x - r * 0.07} ${y - r * 0.8}h${r * 0.14}v${r * 0.9}h${-r * 0.14}ZM${x} ${y - r * 0.07}l${r * 0.6} ${r * 0.34}l${-r * 0.1} ${r * 0.14}l${-r * 0.6} ${-r * 0.36}Z`,
  halfsun: (x, y, r) => `M${x - r * 0.99} ${y + r * 0.12}H${x + r * 0.99}A${r} ${r} 0 0 1 ${x - r * 0.99} ${y + r * 0.12}Z`,
  road: (x, y, r) => `M${x} ${y - r * 0.5}C${x + r * 0.7} ${y} ${x - r * 0.8} ${y + r * 0.2} ${x - r * 0.5} ${y + r * 0.86}H${x + r * 0.5}C${x} ${y + r * 0.4} ${x + r} ${y} ${x + r * 0.1} ${y - r * 0.5}Z`,
  count: (x, y, r) => [-0.5, -0.17, 0.16, 0.49].map((at) => `M${x + r * at} ${y - r * 0.5}h${r * 0.12}v${r}h${-r * 0.12}Z`).join(''),
};

/** What is stamped at the head and the foot: a small part of the same book's cover. */
function Decoration({ at: { b, head, tail }, length: l, thick: t, second, gold, run }: {
  at: ReturnType<typeof layoutSpine>;
  length: number;
  thick: number;
  second: string;
  gold: string;
  run: () => number;
}) {
  const rules = (xs: number[], width: number) => (
    <Path d={xs.map((x) => `M${x.toFixed(1)} ${b.hard ? 4.6 : 0}V${(t - (b.hard ? 4.6 : 0)).toFixed(1)}`).join('')} stroke={gold} strokeWidth={width} />
  );
  switch (b.design) {
    case 'cutout': {
      const [x, y, r] = [l - tail / 2 - 1, t / 2, t * 0.22];
      return (
        <>
          <Path d={cutDisc(x, y, r, run)} fill={second} />
          <Path d={DEVICES[b.motif ?? 'sun']?.(x, y, r) ?? cutHalf(x + r * 0.2, y + r * 0.95, r * 0.8, run)} fill={contrast(b.deep, second) > 2 ? b.deep : b.pale} />
        </>
      );
    }
    case 'field': {
      const step = t / 6;
      let d = '';
      for (let col = 0; col < 3; col++) for (let row = 0; row < 6; row++) d += disc(7 + col * step, step * (row + 0.5), step * (0.4 - col * 0.09 - Math.abs(row - 2.5) * 0.05));
      return <Path d={d} fill={second} />;
    }
    case 'blocks': {
      const s = t / 2;
      const other = contrast(b.second, second) > 1.3 ? b.second : b.pale;
      return (
        <>
          <Path d={`M0 0H${s}V${s}H0Z`} fill={other} />
          <Path d={`M0 ${s}H${s}V${t}H0Z`} fill={second} />
          <Path d={`M0 0H${s}A${s} ${s} 0 0 1 0 ${s}Z`} fill={second} />
          <Path d={`M${s} ${s}V${t}A${s} ${s} 0 0 1 0 ${s}Z`} fill={b.deep} />
        </>
      );
    }
    case 'boards':
      return <>{rules([head - 9, l - tail + 9], 2)}{rules([head - 5.6, l - tail + 5.6], 0.7)}</>;
    case 'press':
      return (
        <>
          {rules([7, l - 7], 1.6)}
          {rules([9.4, l - 9.4], 0.6)}
          <Path d={flower(16.4, t / 2, 6, b.seed) + flower(l - 16.4, t / 2, 6, b.seed)} fill={gold} />
        </>
      );
    case 'initial':
      return <>{rules([7, 9.6, 12.2, l - 7, l - 9.6, l - 12.2], 0.9)}</>;
    case 'poster':
      return null;
  }
}

/** The same book on its feet: `width` is how thick it is. */
export const Upright = memo(function Upright({ item, width, height, worn }: { item: ItemView; width: number; height: number; worn?: boolean }) {
  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute', left: (width - height) / 2, top: (height - width) / 2, width: height, height: width, transform: [{ rotate: '90deg' }] }}>
        <Spine item={item} length={height} thick={width} lit="foot" worn={worn} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({ all: { position: 'absolute', left: 0, top: 0 } });
