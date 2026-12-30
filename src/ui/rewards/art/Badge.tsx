import { memo, useId, type ReactNode } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { badgeById } from '@/core/rewards/catalogue';
import type { Badge as BadgeInfo } from '@/core/rewards/types';
import { font } from '@/theme/fonts';

import { E, INKS, L, mix, petals, R, S, type Ink, type Layer } from './draw';
import { BLIND, materialOf, METALS, type Material } from './material';
import { MOTIFS, type Die, type Motif } from './motifs';
import { SUBJECT_MOTIFS } from './subjects';

export type AwardState =
  /** Printed, in its own inks. */
  | 'earned'
  /** Pressed into plain board without ink: known, not earned yet. */
  | 'blind'
  /** An envelope: a surprise, and not even its name is given away. */
  | 'sealed';

export const motifOf = (id: string): Motif => MOTIFS[id] ?? SUBJECT_MOTIFS[id] ?? { ground: 's', art: [[E(24, 24, 14), 'w']] };

/** Below this, texture and small print are left out. */
const FINE = 60;

/** Turns the metal's colours into a url for `fill`. Ids are per drawing: on the web they share one page. */
export function useMetal(material: Material) {
  const id = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { light, mid, dark } = METALS[material];
  const defs = (
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={mid} />
        <Stop offset="0.22" stopColor={light} />
        <Stop offset="0.5" stopColor={mid} />
        <Stop offset="0.78" stopColor={dark} />
        <Stop offset="1" stopColor={light} />
      </LinearGradient>
    </Defs>
  );
  return { fill: `url(#${id})`, defs };
}

/** Without ink, dark colours come out as deeper cuts and pale ones as higher ground. */
const RELIEF = 'relief';
const DEEP = new Set<Ink>(['k', 'n', 'd', 'u', 'z', 'g', 'b', 'r']);
const RELIEF_TONE = Object.fromEntries(
  (Object.keys(INKS) as Ink[]).map((ink) => [
    ink,
    ink === 'w' ? '#EAE5D8' : DEEP.has(ink) ? '#BDB49E' : ink === 'e' ? '#C6BEAA' : BLIND.raised,
  ]),
) as Record<Ink, string>;

export function Layers({ art, tone, x = 0, y = 0 }: { art: readonly Layer[]; tone?: string; x?: number; y?: number }) {
  const marks = art.map(([d, ink, width], i) => {
    const colour = tone === RELIEF ? RELIEF_TONE[ink] : (tone ?? INKS[ink]);
    return width ? (
      <Path key={i} d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <Path key={i} d={d} fill={colour} />
    );
  });
  return x || y ? <G transform={`translate(${x} ${y})`}>{marks}</G> : <>{marks}</>;
}

/** The picture pressed into board: lit from the top left, like everything here. */
export function Pressed({ art, fine }: { art: readonly Layer[]; fine: boolean }) {
  return (
    <>
      {fine ? <Layers art={art} tone={BLIND.light} x={-0.9} y={-0.9} /> : null}
      <Layers art={art} tone={BLIND.shade} x={0.8} y={0.8} />
      <Layers art={art} tone={RELIEF} />
    </>
  );
}

const DIES: Record<Die, string> = {
  round: E(50, 50, 44),
  oval: E(50, 50, 47, 40),
  shield: 'M50 4Q68 10 88 9Q92 50 80 70Q70 86 50 97Q30 86 20 70Q8 50 12 9Q32 10 50 4Z',
  hex: 'M31 6H69Q73 6 75 9L95 46Q97 50 95 54L75 91Q73 94 69 94H31Q27 94 25 91L5 54Q3 50 5 46L25 9Q27 6 31 6Z',
  square: R(8, 8, 84, 84, 15),
  arch: 'M10 92V46Q10 6 50 6Q90 6 90 46V92Q90 94 88 94H12Q10 94 10 92Z',
  scallop: petals(50, 50, 41, 14, 12),
  drop: 'M50 3Q88 44 86 62Q82 96 50 96Q18 96 14 62Q12 44 50 3Z',
  ticket: 'M8 14H92Q95 14 95 17V40Q87 42 87 50Q87 58 95 60V83Q95 86 92 86H8Q5 86 5 83V60Q13 58 13 50Q13 42 5 40V17Q5 14 8 14Z',
  diamond: 'M45 5Q50 0 55 5L95 45Q100 50 95 55L55 95Q50 100 45 95L5 55Q0 50 5 45Z',
};

const inCentre = (scale: number, cx = 50, cy = 50) =>
  `translate(${cx - 24 * scale} ${cy - 24 * scale}) scale(${scale})`;
const shrunk = (scale: number, cx = 50, cy = 50) => `translate(${cx * (1 - scale)} ${cy * (1 - scale)}) scale(${scale})`;

const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12;
  const b = a + Math.PI / 24;
  return `M50 50L${50 + 60 * Math.cos(a)} ${50 + 60 * Math.sin(a)}L${50 + 60 * Math.cos(b)} ${50 + 60 * Math.sin(b)}Z`;
}).join('');

interface ShapeProps {
  motif: Motif;
  art: readonly Layer[];
  material: Material;
  goal: number;
  blind: boolean;
  fine: boolean;
}

function Pin({ motif, art, material, blind, fine }: ShapeProps) {
  const metal = useMetal(material);
  const die = DIES[motif.die ?? 'round'];
  const ground = INKS[motif.ground];
  const { edge, dark, light } = METALS[material];
  const inner = material === 'card' ? 0.9 : material === 'bronze' ? 0.88 : 0.84;
  if (blind) {
    return (
      <>
        <Path d={die} fill={BLIND.shade} transform="translate(1.4 2)" opacity={0.6} />
        <Path d={die} fill={BLIND.ground} />
        <G transform={shrunk(0.88)}>
          <Path d={die} fill="none" stroke={BLIND.shade} strokeWidth={1.6} transform="translate(-0.8 -0.8)" />
          <Path d={die} fill="none" stroke={BLIND.light} strokeWidth={1.6} transform="translate(0.8 0.8)" />
        </G>
        <G transform={inCentre(1.12)}><Pressed art={art} fine={fine} /></G>
      </>
    );
  }
  return (
    <>
      {metal.defs}
      <Path d={die} fill="#3A2A14" opacity={0.26} transform="translate(1.6 3)" />
      <Path d={die} fill={material === 'card' ? light : metal.fill} stroke={edge} strokeWidth={0.8} />
      {fine && material === 'silver' ? (
        <G transform={shrunk(0.92)}>
          <Path d={die} fill="none" stroke={light} strokeWidth={3.4} strokeLinecap="round" strokeDasharray="0.1 5.2" />
          <Path d={die} fill="none" stroke={dark} strokeWidth={0.7} transform={shrunk(0.955)} />
        </G>
      ) : null}
      {fine && material === 'gold' ? (
        <G transform={shrunk(0.92)}>
          <Path d={die} fill="none" stroke={dark} strokeWidth={5} strokeDasharray="1.1 3" />
          <Path d={die} fill="none" stroke={light} strokeWidth={5} strokeDasharray="0.8 3.3" strokeDashoffset={1.2} opacity={0.8} />
        </G>
      ) : null}
      <G transform={shrunk(inner)}>
        <Path d={die} fill={ground} stroke={material === 'card' ? mix(ground, '#000000', 0.12) : dark} strokeWidth={material === 'card' ? 0 : 1.4} />
      </G>
      {material === 'gold' ? <G transform={shrunk(0.62)}><Path d={RAYS} fill={light} opacity={0.22} /></G> : null}
      {material === 'card' && fine ? (
        <G transform={shrunk(0.82)}>
          <Path d={die} fill="none" stroke={INKS.w} strokeWidth={1.2} strokeDasharray="3 2.4" opacity={0.75} />
        </G>
      ) : null}
      <G transform={inCentre(1.12)}><Layers art={art} /></G>
      {material !== 'card' ? (
        // Vitreous enamel is glossy; printed card is not.
        <Path d="M19 40Q22 20 45 15Q30 24 25 42Q21 46 19 40Z" fill="#FFFFFF" opacity={0.4} />
      ) : null}
      {material === 'gold' ? <Glint x={78} y={20} /> : null}
    </>
  );
}

function Glint({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return <Path d={S(x, y, r, r * 0.16, 4)} fill="#FFFFFF" />;
}

/** A sheet with perforated edges. */
function perforated(x: number, y: number, w: number, h: number): string {
  const nx = Math.round(w / 7.6);
  const ny = Math.round(h / 7.6);
  const [sx, sy] = [w / nx, h / ny];
  const bite = (dx: number, dy: number) => {
    const [ux, uy] = [Math.sign(dx), Math.sign(dy)];
    const step = Math.abs(dx + dy);
    const flat = (step - 4) / 2;
    return `l${ux * flat} ${uy * flat}a2 2 0 0 0 ${ux * 4} ${uy * 4}l${ux * flat} ${uy * flat}`;
  };
  return `M${x} ${y}${bite(sx, 0).repeat(nx)}${bite(0, sy).repeat(ny)}${bite(-sx, 0).repeat(nx)}${bite(0, -sy).repeat(ny)}Z`;
}
const SHEET = perforated(11, 4, 78, 92);

function Stamp({ motif, art, material, goal, blind, fine }: ShapeProps) {
  const metal = useMetal(material);
  if (blind) {
    return (
      <>
        <Path d={SHEET} fill={BLIND.shade} transform="translate(1.2 2)" opacity={0.6} />
        <Path d={SHEET} fill={BLIND.ground} />
        <Path d={R(19, 12, 62, 62)} fill="none" stroke={BLIND.shade} strokeWidth={1.2} transform="translate(-0.7 -0.7)" />
        <Path d={R(19, 12, 62, 62)} fill="none" stroke={BLIND.light} strokeWidth={1.2} transform="translate(0.7 0.7)" />
        <G transform={inCentre(1.2, 50, 43)}><Pressed art={art} fine={fine} /></G>
        {fine ? <Path d={L(20, 84, 50, 84)} stroke={BLIND.raised} strokeWidth={4} /> : null}
      </>
    );
  }
  const frame = INKS[motif.trim ?? 'n'];
  const foil = material !== 'card';
  const print = material === 'gold' ? METALS.gold.edge : frame;
  return (
    <>
      {metal.defs}
      <Path d={SHEET} fill="#3A2A14" opacity={0.24} transform="translate(1.6 2.8)" />
      <Path d={SHEET} fill={material === 'gold' ? metal.fill : material === 'silver' ? '#EEF1F2' : INKS.w} />
      <Path d={R(17.5, 10.5, 65, 65)} fill={foil ? metal.fill : frame} />
      <Path d={R(20, 13, 60, 60)} fill={motif.ground === 'w' ? '#F3E8CC' : INKS[motif.ground]} />
      {material === 'silver' || material === 'gold' ? (
        <Path d={R(22, 15, 56, 56)} fill="none" stroke={METALS[material].light} strokeWidth={0.9} />
      ) : null}
      <G transform={motif.upsideDown ? `rotate(180 50 43) ${inCentre(1.12, 50, 43)}` : inCentre(1.12, 50, 43)}><Layers art={art} /></G>
      {fine ? (
        <>
          <SvgText x={19} y={89} fontFamily={font.mono.bold} fontSize={12.5} fill={print}>{String(goal)}</SvgText>
          <Path d={`${L(54, 81.5, 81, 81.5)}${L(54, 85.5, 81, 85.5)}${L(62, 89.4, 81, 89.4)}`} stroke={print} strokeWidth={1.3} opacity={0.75} />
        </>
      ) : (
        <Path d={L(20, 84, 80, 84)} stroke={print} strokeWidth={3} opacity={0.7} />
      )}
      {/* Cancelled: this one has been through the post. */}
      <G opacity={0.62}>
        <Path d={E(82, 17, 13)} fill="none" stroke={INKS.k} strokeWidth={1.5} />
        <Path d={E(82, 17, 8)} fill="none" stroke={INKS.k} strokeWidth={1} />
        {fine ? <Path d="M67 12q-5 -3 -10 0t-10 0M67.6 17q-5 -3 -10 0t-10 0M67 22q-5 -3 -10 0t-10 0" fill="none" stroke={INKS.k} strokeWidth={1.3} /> : null}
        <Path d={L(77, 17, 87, 17)} stroke={INKS.k} strokeWidth={2} />
      </G>
      {material === 'gold' ? <Glint x={20} y={12} r={8} /> : null}
    </>
  );
}

const PLEATS = 22;
const pleatLines = (r1: number, r2: number) =>
  Array.from({ length: PLEATS }, (_, i) => {
    const a = (i * 2 * Math.PI) / PLEATS - Math.PI / 2;
    return L(50 + r1 * Math.cos(a), 40 + r1 * Math.sin(a), 50 + r2 * Math.cos(a), 40 + r2 * Math.sin(a));
  }).join('');
const FOLDS = pleatLines(26, 38);

function Rosette({ motif, art, material, blind, fine }: ShapeProps) {
  const metal = useMetal(material);
  const inset = material === 'silver' || material === 'gold' ? shrunk(0.93, 50, 40) : undefined;
  const cloth = INKS[motif.ground];
  const deep = mix(cloth, '#1B1410', 0.3);
  const pale = mix(cloth, '#FFFFFF', 0.28);
  const tails = 'M34 62L22 96L33 91L41 99L50 66ZM66 62L78 96L67 91L59 99L50 66Z';
  const ring = petals(50, 40, 36, PLEATS, 5);
  if (blind) {
    return (
      <>
        <Path d={tails} fill={BLIND.raised} />
        <Path d={ring} fill={BLIND.shade} transform="translate(1.2 1.8)" opacity={0.6} />
        <Path d={ring} fill={BLIND.ground} />
        <Path d={FOLDS} stroke={BLIND.shade} strokeWidth={1} opacity={0.7} />
        <Path d={E(50, 40, 25.6)} fill={BLIND.ground} stroke={BLIND.light} strokeWidth={1.4} />
        <G transform={inCentre(0.84, 50, 40)}><Pressed art={art} fine={fine} /></G>
      </>
    );
  }
  const trim = INKS[motif.trim ?? 'w'];
  return (
    <>
      {metal.defs}
      <Path d={tails} fill="#3A2A14" opacity={0.2} transform="translate(1.6 2.4)" />
      {material === 'gold' ? <Path d="M44 62L42 98L50 93L58 98L56 62Z" fill={metal.fill} /> : null}
      <Path d={tails} fill={cloth} />
      <Path d="M34 62L22 96L27 93.6L40 63ZM66 62L78 96L73 93.6L60 63Z" fill={deep} />
      <Path d={ring} fill="#3A2A14" opacity={0.24} transform="translate(1.4 2.8)" />
      {inset ? <Path d={petals(50, 40, 37.6, PLEATS, 6)} fill={metal.fill} /> : null}
      <Path d={ring} fill={cloth} transform={inset} />
      {fine ? (
        <G transform={inset}>
          <Path d={FOLDS} stroke={deep} strokeWidth={2.2} />
          <Path d={FOLDS} stroke={pale} strokeWidth={1} transform="rotate(5 50 40)" />
        </G>
      ) : null}
      <Path d={E(50, 40, 28)} fill={material === 'card' ? METALS.card.light : metal.fill} stroke={METALS[material].edge} strokeWidth={0.7} />
      <Path d={E(50, 40, 25)} fill={trim === INKS.w ? '#F3E8CC' : trim} />
      <G transform={inCentre(0.84, 50, 40)}><Layers art={art} /></G>
      {material !== 'card' ? <Path d="M29 34Q33 20 47 17Q37 23 33 36Q30 38 29 34Z" fill="#FFFFFF" opacity={0.35} /> : null}
      {material === 'gold' ? <Glint x={72} y={16} /> : null}
    </>
  );
}

function Ribbon({ motif, art, material, blind, fine }: ShapeProps) {
  const metal = useMetal(material);
  const cloth = 'M20 10H80V97L50 86L20 97Z';
  if (blind) {
    return (
      <>
        <Path d={cloth} fill={BLIND.shade} transform="translate(1.4 2)" opacity={0.6} />
        <Path d={cloth} fill={BLIND.ground} />
        <Path d="M27 14V92M73 14V92" stroke={BLIND.raised} strokeWidth={2.4} />
        <Path d={R(15, 4, 70, 9, 3)} fill={BLIND.raised} />
        <G transform={inCentre(0.98, 50, 48)}><Pressed art={art} fine={fine} /></G>
      </>
    );
  }
  const ground = INKS[motif.ground];
  const trim = INKS[motif.trim ?? 'w'];
  return (
    <>
      {metal.defs}
      <Path d={cloth} fill="#3A2A14" opacity={0.24} transform="translate(1.6 2.6)" />
      <Path d={cloth} fill={trim} />
      <Path d="M26 10H74V94.8L50 86L26 94.8Z" fill={ground} />
      {fine ? (
        // The weave.
        <Path d={Array.from({ length: 26 }, (_, i) => `M20 ${15 + i * 3}H80`).join('')} stroke="#1B1410" strokeWidth={0.5} opacity={0.13} />
      ) : null}
      {material === 'silver' || material === 'gold' ? (
        <Path d="M23 12V95.9M77 12V95.9" stroke={METALS[material].mid} strokeWidth={1.8} />
      ) : null}
      <Path d="M20 13H80V18H20Z" fill="#1B1410" opacity={0.18} />
      <G transform={inCentre(0.98, 50, 49)}><Layers art={art} /></G>
      {material === 'gold' ? <Path d="M20 97L50 86L80 97" fill="none" stroke={METALS.gold.mid} strokeWidth={5} strokeDasharray="1.6 1.1" /> : null}
      <Path d={R(14, 3, 72, 11, 3)} fill={material === 'card' ? INKS.s : metal.fill} stroke={METALS[material].edge} strokeWidth={0.8} />
      <Path d={L(18, 6, 82, 6)} stroke="#FFFFFF" strokeWidth={1} opacity={0.6} />
      <Path d={E(20, 8.6, 1.5) + E(80, 8.6, 1.5)} fill={METALS[material].edge} />
      {material === 'gold' ? <Glint x={79} y={5} r={7} /> : null}
    </>
  );
}

/** Not a word about what is inside. */
function Sealed({ fine }: { fine: boolean }) {
  return (
    <>
      <Path d={R(7, 20, 86, 60, 2)} fill="#3A2A14" opacity={0.22} transform="translate(1.6 3)" />
      <Path d={R(7, 20, 86, 60, 2)} fill="#D9C39A" />
      <Path d="M7 79L42 48H58L93 79Z" fill="#E3D0AC" />
      <Path d="M7 21Q7 20 8 20H92Q93 20 93 21L53 55Q50 57 47 55Z" fill="#EBDCBC" stroke="#B99F6E" strokeWidth={1} />
      {fine ? <Path d="M12 74L38 52M88 74L62 52" stroke="#C4AC7D" strokeWidth={0.9} /> : null}
      <Path d={petals(50, 54, 11.6, 9, 3.4)} fill="#8E2A26" />
      <Path d={petals(49.4, 53.2, 10.6, 9, 3)} fill="#B93A33" />
      <Circle cx={49.4} cy={53.2} r={7.4} fill="#A8322C" />
      <Path d="M46.4 51Q46.8 48.4 49.6 48.4Q52.6 48.6 52.4 51Q52 53 49.6 53.8V55.4M49.6 58V58.4" fill="none" stroke="#E98A7C" strokeWidth={1.7} strokeLinecap="round" />
    </>
  );
}

const SHAPES: Record<BadgeInfo['shape'], (props: ShapeProps) => ReactNode> = {
  stamp: Stamp,
  rosette: Rosette,
  ribbon: Ribbon,
  'enamel-pin': Pin,
};

export interface BadgeProps {
  id: string;
  /** Which tier to draw it at, from 1. */
  tier: number;
  size: number;
  state?: AwardState;
}

/** One badge, as the object it is. Decoration to a screen reader: label what holds it. */
export const Badge = memo(function Badge({ id, tier, size, state = 'earned' }: BadgeProps) {
  const badge = badgeById(id);
  const fine = size >= FINE;
  if (!badge || state === 'sealed') {
    return <Svg width={size} height={size} viewBox="0 0 100 100"><Sealed fine={fine} /></Svg>;
  }
  const at = Math.min(Math.max(tier, 1), badge.tiers.length);
  const { rarity, goal } = badge.tiers[at - 1];
  const motif = motifOf(id);
  const art = [...motif.art, ...(motif.more ?? []).slice(0, at - 1).flat()];
  const Shape = SHAPES[badge.shape];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Shape motif={motif} art={art} material={materialOf(rarity)} goal={goal} blind={state === 'blind'} fine={fine} />
    </Svg>
  );
});

