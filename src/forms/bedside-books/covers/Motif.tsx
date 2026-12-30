import { Fragment, type ReactNode } from 'react';
import { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

import type { MotifId } from '../binding';
import { runOf } from '../seed';
import { BIRD, CROWN, cutDisc, cutHalf, disc, FLAME, FLUKE, HAND, HEART, leaf, place, poly, ridge, scallops, snips, star } from './shapes';

export interface MotifColours {
  ground: string;
  /** The thing itself. */
  a: string;
  b: string;
  c: string;
  deep: string;
}

export interface MotifProps {
  id: MotifId;
  title: string;
  /** The middle of it, and how far it reaches. */
  x: number;
  y: number;
  r: number;
  /** The sheet it is on: land, sea and sky go to its edges. */
  width: number;
  bottom: number;
  colours: MotifColours;
  seed: number;
}

/** Shapes cut out of coloured paper and laid on the cover. Each knows only what the title says. */
export function Motif(props: MotifProps): ReactNode {
  return DRAWN[props.id](props, runOf(props.seed ^ 0x5bd1));
}

type Drawn = (props: MotifProps, run: () => number) => ReactNode;

const land = (width: number, y: number, bottom: number, tall: number, run: () => number, colour: string) => (
  <Path d={ridge(width, y, bottom, tall, run)} fill={colour} />
);

const DRAWN: Record<MotifId, Drawn> = {
  halfsun: ({ x, y, r, width, bottom, colours: k }, run) => {
    const level = y + r * 0.55;
    return (
      <>
        {Array.from({ length: 11 }, (_, at) => {
          const angle = Math.PI + (Math.PI * (at + 0.5)) / 11 + (run() - 0.5) * 0.05;
          const [near, far, half] = [r * 0.92, r * (1.28 + (at % 2) * 0.22 + run() * 0.06), 0.075];
          return (
            <Path
              key={at}
              fill={at % 2 ? k.b : k.a}
              d={poly([
                [x + Math.cos(angle - half) * near, level + Math.sin(angle - half) * near],
                [x + Math.cos(angle) * far, level + Math.sin(angle) * far],
                [x + Math.cos(angle + half) * near, level + Math.sin(angle + half) * near],
              ])}
            />
          );
        })}
        <Path d={cutHalf(x, level, r * 0.8, run)} fill={k.a} />
        <Path d={`M-2 ${level}L${width + 2} ${level + r * 0.03}L${width + 2} ${bottom}L-2 ${bottom}Z`} fill={k.deep} />
        {[0.16, 0.34, 0.56].map((down, at) => (
          <Path key={down} fill={k.a} opacity={0.85 - at * 0.2} d={poly([
            [x - r * (0.7 - at * 0.17), level + r * down], [x + r * (0.66 - at * 0.13), level + r * (down + 0.015)],
            [x + r * (0.6 - at * 0.13), level + r * (down + 0.07)], [x - r * (0.62 - at * 0.17), level + r * (down + 0.06)],
          ])} />
        ))}
      </>
    );
  },
  sun: ({ x, y, r, width, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x, y, r * 0.98, run)} fill={k.b} opacity={0.55} />
      <Path d={cutDisc(x, y, r * 0.7, run)} fill={k.a} />
      {land(width, y + r * 0.62, bottom, r * 0.3, run, k.c)}
      {land(width, y + r * 0.95, bottom, r * 0.22, run, k.deep)}
      {/* Somebody on the way home. */}
      <Path d={`M${x + r * 0.95} ${y + r * 0.79}l${r * 0.045} 0l${r * 0.02} ${r * 0.22}l${-r * 0.085} 0Z`} fill={k.ground} />
      <Circle cx={x + r * 0.973} cy={y + r * 0.755} r={r * 0.035} fill={k.ground} />
    </>
  ),
  night: ({ x, y, r, width, bottom, colours: k }, run) => {
    const outer = snips(x + r * 0.1, y - r * 0.1, r * 0.72, 40, 285, run);
    const inner = snips(x + r * 0.42, y - r * 0.26, r * 0.62, 268, 62, run);
    return (
      <>
        <Path d={poly([...outer, ...inner])} fill={k.a} />
        {Array.from({ length: 9 }, (_, at) => (
          <Path key={at} fill={at % 3 ? k.c : k.b} d={star(width * (0.09 + ((at * 0.37 + run() * 0.1) % 0.86)), y - r * (0.95 - ((at * 0.53 + run() * 0.12) % 1.45)), r * (0.05 + run() * 0.06))} />
        ))}
        {land(width, y + r * 0.86, bottom, r * 0.42, run, k.b)}
        {land(width, y + r * 1.08, bottom, r * 0.3, run, k.deep)}
      </>
    );
  },
  stars: ({ x, y, r, width, colours: k }, run) => (
    <>
      {[1.62, 1.28].map((far, at) => (
        <Ellipse key={far} cx={x} cy={y} rx={r * far} ry={r * far * 0.4} fill="none" stroke={k.c} strokeWidth={r * 0.012} strokeDasharray={at ? undefined : `${r * 0.05} ${r * 0.05}`} transform={`rotate(-24 ${x} ${y})`} />
      ))}
      <Path d={cutDisc(x, y, r * 0.62, run)} fill={k.a} />
      <Path d={poly(snips(x, y, r * 0.62, 20, 200, run))} fill={k.b} />
      <G transform={`rotate(-24 ${x} ${y})`}>
        <Path fill={k.c} d={`M${x - r * 1.02} ${y}A${r * 1.02} ${r * 0.24} 0 0 0 ${x + r * 1.02} ${y}A${r * 0.84} ${r * 0.13} 0 0 1 ${x - r * 1.02} ${y}Z`} />
        <Circle cx={x + r * 1.28} cy={y} r={r * 0.085} fill={k.b} />
        <Circle cx={x - r * 1.5} cy={y - r * 0.24} r={r * 0.05} fill={k.a} />
      </G>
      {Array.from({ length: 12 }, (_, at) => {
        const angle = at * 2.399 + run();
        const far = r * (0.95 + run() * 0.75);
        return <Path key={at} fill={at % 4 ? k.c : k.a} d={star(Math.min(width * 0.96, Math.max(width * 0.05, x + Math.cos(angle) * far)), y + Math.sin(angle) * far * 0.95, r * (0.03 + run() * 0.055))} />;
      })}
    </>
  ),
  waves: ({ title, x, y, r, width, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x + r * 0.62, y - r * 0.62, r * 0.27, run)} fill={k.c} />
      {/whale|moby/i.test(title) ? (
        <Path d={place(FLUKE, x - r * 0.12, y + r * 0.06, r * 0.72)} fill={k.deep} />
      ) : (
        <>
          <Path d={poly([[x - r * 0.15, y - r * 0.8], [x - r * 0.12, y + r * 0.1], [x - r * 0.7, y + r * 0.12]])} fill={k.a} />
          <Path d={poly([[x - r * 0.08, y - r * 0.62], [x + r * 0.34, y + r * 0.08], [x - r * 0.06, y + r * 0.1]])} fill={k.c} />
          <Path d={poly([[x - r * 0.72, y + r * 0.18], [x + r * 0.44, y + r * 0.15], [x + r * 0.24, y + r * 0.5], [x - r * 0.52, y + r * 0.5]])} fill={k.deep} />
        </>
      )}
      {[k.b, k.a, k.deep, k.b, k.a, k.deep].map((colour, at) => (
        <Path key={at} d={scallops(width, y + r * (0.4 + at * 0.26), bottom, 6 + (at % 2), -r * 0.17 * at)} fill={colour} />
      ))}
    </>
  ),
  birds: ({ title, x, y, r, width, colours: k }, run) => {
    const many = /s\b/i.test(title.match(/\b(birds|hawks|swans|mockingbirds|crows|ravens|eagles|doves|larks|geese|owls|herons|wings)\b/i)?.[0] ?? '');
    const flock: [number, number, number, boolean][] = many
      ? [[x - r * 0.18, y + r * 0.42, 0.72, false], [x + r * 0.5, y - r * 0.28, 0.46, false], [x - r * 0.62, y - r * 0.5, 0.33, false]]
      : [[x - r * 0.02, y + r * 0.12, 0.96, false]];
    return (
      <>
        <Path d={cutDisc(x + r * 0.22, y - r * 0.08, r * 0.74, run)} fill={k.a} />
        {flock.map(([px, py, size, flip], at) => (
          <Fragment key={at}>
            <Path d={place(BIRD.wing, px, py, r * size, flip)} fill={k.b} />
            <Path d={place(BIRD.body, px, py, r * size, flip)} fill={at === 1 ? k.b : k.deep} />
            <Path d={disc(px + r * size * 0.69, py - r * size * 0.12, r * size * 0.028)} fill={k.ground} />
          </Fragment>
        ))}
        {[0, 1, 2].map((at) => (
          <Line key={at} x1={width * 0.06} x2={width * (0.22 + run() * 0.12)} y1={y + r * (0.92 + at * 0.09)} y2={y + r * (0.92 + at * 0.09)} stroke={k.c} strokeWidth={r * 0.016} />
        ))}
      </>
    );
  },
  hills: ({ x, y, r, width, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x + r * (run() - 0.5), y - r * 0.42, r * 0.34, run)} fill={k.a} />
      {land(width, y + r * 0.24, bottom, r * 0.62, run, k.c)}
      {land(width, y + r * 0.56, bottom, r * 0.4, run, k.b)}
      {Array.from({ length: 9 }, (_, at) => (
        <Path key={at} d={`M${width * (0.5 + at * 0.055)} ${y + r * 0.62}Q${width * (0.44 + at * 0.09)} ${y + r * 1.1} ${width * (0.2 + at * 0.16)} ${bottom}`} fill="none" stroke={k.a} strokeWidth={r * 0.014} opacity={0.75} />
      ))}
      {land(width, y + r * 1.02, bottom, r * 0.34, run, k.deep)}
      {/* One thorn tree, leaning away from the weather. */}
      <Path d={`M${width * 0.2} ${y + r * 1.0}q${r * 0.02} ${-r * 0.2} ${r * 0.09} ${-r * 0.3}`} stroke={k.deep} strokeWidth={r * 0.035} fill="none" />
      <Path d={cutHalf(width * 0.2 + r * 0.16, y + r * 0.74, r * 0.17, run)} fill={k.deep} />
    </>
  ),
  arches: ({ x, y, r, width, bottom, colours: k }) => {
    const floor = y + r * 0.92;
    const arch = (half: number, top: number, foot: number) =>
      `M${x - half} ${foot}L${x - half} ${top + half}A${half} ${half} 0 0 1 ${x + half} ${top + half}L${x + half} ${foot}Z`;
    return (
      <>
        <Path d={`M-2 ${floor}L${width + 2} ${floor}L${width + 2} ${bottom}L-2 ${bottom}Z`} fill={k.deep} />
        {[k.a, k.deep, k.b, k.deep, k.a].map((colour, at) => {
          const share = 1 - at * 0.2;
          return <Path key={at} d={arch(r * 0.8 * share, y - r * 1.02 + r * at * 0.27, floor - r * at * 0.03)} fill={colour} />;
        })}
        {/* The light goes on past whoever is standing in it. */}
        <Path d={poly([[x - r * 0.16, floor - r * 0.12], [x + r * 0.16, floor - r * 0.12], [x + r * 0.62, bottom], [x - r * 0.62, bottom]])} fill={k.a} opacity={0.85} />
        <Path d={`M${x - r * 0.035} ${floor - r * 0.3}l${r * 0.07} 0l${r * 0.035} ${r * 0.22}l${-r * 0.14} 0Z`} fill={k.deep} />
        <Circle cx={x} cy={floor - r * 0.345} r={r * 0.04} fill={k.deep} />
      </>
    );
  },
  sprig: ({ x, y, r, colours: k }, run) => (
    <>
      <Path d={cutDisc(x - r * 0.1, y - r * 0.12, r * 0.86, run)} fill={k.b} />
      <Path d={`M${x + r * 0.06} ${y + r * 1.5}C${x - r * 0.1} ${y + r * 0.6} ${x + r * 0.16} ${y - r * 0.2} ${x - r * 0.04} ${y - r * 0.96}`} fill="none" stroke={k.deep} strokeWidth={r * 0.032} />
      {Array.from({ length: 11 }, (_, at) => {
        const left = at % 2 === 0;
        const up = at / 11;
        return (
          <Path
            key={at}
            d={leaf(x + r * (0.03 - up * 0.04), y + r * (0.98 - up * 1.8), r * (0.66 - up * 0.36), (left ? 206 : -26) + (left ? 1 : -1) * up * 34 + run() * 8)}
            fill={at % 3 === 1 ? k.a : k.deep}
          />
        );
      })}
      {[0.2, -0.34].map((down) => <Path key={down} d={cutDisc(x + r * 0.36, y + r * down, r * 0.07, run)} fill={k.a} />)}
    </>
  ),
  clock: ({ x, y, r: reach, colours: k }, run) => {
    const r = reach * 0.84;
    const hand = (angle: number, long: number, fat: number) => (
      <Path d={poly([[x - fat, y + r * 0.14], [x + fat, y + r * 0.14], [x + fat * 0.4, y - long], [x - fat * 0.4, y - long]])} transform={`rotate(${angle} ${x} ${y})`} />
    );
    return (
      <>
        {[1.24, 1.08].map((far, at) => <Path key={far} d={poly(snips(x, y, r * far, 118 + at * 34, 334 + at * 20, run))} fill={at ? k.b : k.deep} opacity={at ? 1 : 0.6} />)}
        <Path d={cutDisc(x, y, r * 0.86, run)} fill={k.a} />
        {Array.from({ length: 12 }, (_, at) => (
          <Path key={at} d={`M${x - r * 0.018} ${y - r * 0.77}h${r * 0.036}v${r * (at % 3 ? 0.08 : 0.17)}h${-r * 0.036}Z`} fill={k.deep} transform={`rotate(${at * 30} ${x} ${y})`} />
        ))}
        <G fill={k.deep}>{hand(-52, r * 0.42, r * 0.045)}{hand(-12, r * 0.64, r * 0.03)}</G>
        <Circle cx={x} cy={y} r={r * 0.06} fill={k.b} />
      </>
    );
  },
  pair: ({ x, y, r, colours: k }, run) => {
    const [far, own] = [r * 0.36, r * 0.74];
    const tall = Math.sqrt(own * own - far * far);
    return (
      <>
        <Path d={cutDisc(x - far, y, own, run)} fill={k.a} />
        <Path d={cutDisc(x + far, y, own, run)} fill={k.b} />
        <Path d={`M${x} ${y - tall}A${own} ${own} 0 0 1 ${x} ${y + tall}A${own} ${own} 0 0 1 ${x} ${y - tall}Z`} fill={k.deep} />
      </>
    );
  },
  count: ({ title, x, y, r, colours: k }, run) => {
    if (!/none|nothing/i.test(title)) {
      // Kept on a wall, in fives.
      return Array.from({ length: 6 }, (_, gate) => {
        const [gx, gy] = [x - r * 0.98 + (gate % 2) * r * 1.06, y - r * 0.92 + Math.floor(gate / 2) * r * 0.7];
        const tall = r * 0.52;
        const stroke = (at: number) => {
          const [px, lean] = [gx + at * r * 0.2 + r * 0.08, (run() - 0.5) * r * 0.07];
          return poly([[px, gy + run() * r * 0.04], [px + r * 0.075, gy + run() * r * 0.04], [px + r * 0.07 + lean, gy + tall], [px + lean, gy + tall - run() * r * 0.03]]);
        };
        return (
          <G key={gate}>
            {[0, 1, 2, 3].map((at) => <Path key={at} d={stroke(at)} fill={gate % 3 === 1 ? k.b : k.a} />)}
            {gate < 5 ? <Path d={poly([[gx - r * 0.02, gy + tall * 0.78], [gx + r * 0.84, gy + tall * 0.12], [gx + r * 0.86, gy + tall * 0.27], [gx, gy + tall * 0.94]])} fill={k.deep} /> : null}
          </G>
        );
      });
    }
    // Ten, and then there were not.
    const step = r * 0.54;
    return Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: 4 - row }, (_, at) => {
        const [px, py] = [x + (at - (3 - row) / 2) * step, y - r * 0.72 + row * step * 0.92];
        return row === 3 ? (
          <Path key={`${row}${at}`} d={disc(px, py, r * 0.2)} fill="none" stroke={k.a} strokeWidth={r * 0.028} strokeDasharray={`${r * 0.07} ${r * 0.05}`} />
        ) : (
          <Path key={`${row}${at}`} d={cutDisc(px, py, r * 0.225, run)} fill={[k.a, k.b, k.c][row]} />
        );
      }),
    );
  },
  heart: ({ x, y, r, colours: k }) => (
    <>
      <Path d={place(HEART.left, x - r * 0.03, y - r * 0.02, r * 0.86)} fill={k.a} />
      <Path d={place(HEART.right, x + r * 0.05, y + r * 0.05, r * 0.86)} fill={k.b} />
    </>
  ),
  flame: ({ x, y, r, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x, y - r * 0.2, r * 1.02, run)} fill={k.c} opacity={0.35} />
      <Path d={poly([[x - r * 0.24, y + r * 0.66], [x + r * 0.25, y + r * 0.64], [x + r * 0.27, bottom], [x - r * 0.26, bottom]])} fill={k.c} />
      <Path d={place(FLAME, x, y - r * 0.24, r * 0.86)} fill={k.a} />
      <Path d={place(FLAME, x + r * 0.02, y + r * 0.02, r * 0.54, true)} fill={k.b} />
      <Path d={`M${x} ${y + r * 0.68}q${r * 0.03} ${-r * 0.16} ${-r * 0.01} ${-r * 0.3}`} stroke={k.deep} strokeWidth={r * 0.035} fill="none" />
    </>
  ),
  road: ({ x, y, r, width, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x + r * 0.42, y - r * 0.4, r * 0.36, run)} fill={k.a} />
      {land(width, y + r * 0.16, bottom, r * 0.34, run, k.b)}
      <Path d={`M-2 ${y + r * 0.2}L${width + 2} ${y + r * 0.18}L${width + 2} ${bottom}L-2 ${bottom}Z`} fill={k.deep} />
      <Path d={`M${x + r * 0.02} ${y + r * 0.19}C${x + r * 0.5} ${y + r * 0.42} ${x - r * 0.7} ${y + r * 0.6} ${x - r * 0.62} ${bottom}L${x + r * 0.62} ${bottom}C${x + r * 0.1} ${y + r * 0.72} ${x + r * 0.72} ${y + r * 0.4} ${x + r * 0.08} ${y + r * 0.19}Z`} fill={k.c} />
      {[0.12, 0.42].map((over, at) => (
        <Path key={over} d={`M${x - r * (0.5 + over)} ${y + r * (0.34 + at * 0.3)}l${r * 0.09} ${-r * (0.36 + at * 0.12)}l${r * 0.09} ${r * (0.36 + at * 0.12)}Z`} fill={k.b} />
      ))}
    </>
  ),
  crown: ({ x, y, r, colours: k }, run) => (
    <>
      <Path d={place(CROWN, x, y, r * 0.86)} fill={k.a} />
      <Path d={poly([[x - r * 0.78, y + r * 0.62], [x + r * 0.76, y + r * 0.6], [x + r * 0.75, y + r * 0.8], [x - r * 0.77, y + r * 0.82]])} fill={k.b} />
      {[[-0.86, -0.4], [-0.31, -0.62], [0.33, -0.65], [0.86, -0.38]].map(([dx, dy]) => <Path key={dx} d={cutDisc(x + r * dx, y + r * dy, r * 0.1, run)} fill={k.b} />)}
      {[-0.42, 0, 0.42].map((dx) => <Path key={dx} d={star(x + r * dx, y + r * 0.34, r * 0.12)} fill={k.deep} />)}
    </>
  ),
  hand: ({ x, y, r, bottom, colours: k }, run) => (
    <>
      <Path d={cutDisc(x + r * 0.12, y - r * 0.1, r * 0.92, run)} fill={k.b} />
      <Path d={place(HAND, x, y, r * 0.98)} fill={k.a} />
      <Path d={poly([[x - r * 0.42, y + r * 0.95], [x + r * 0.44, y + r * 0.92], [x + r * 0.52, bottom], [x - r * 0.5, bottom]])} fill={k.deep} />
      <Path d={cutDisc(x + r * 0.06, y + r * 0.34, r * 0.12, run)} fill={k.deep} />
    </>
  ),
};
