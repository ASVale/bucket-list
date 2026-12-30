/**
 * The tools, as data. Each is a stack of parts on a 120 × 144 drawing, painted
 * from the back forwards. The same parts, filled with one colour, are the
 * outline on the board, so a tool always fits its own shadow.
 */
export const TOOL_W = 120;
export const TOOL_H = 144;

export type ToolId =
  | 'hammer' | 'brush' | 'roller' | 'drill' | 'level' | 'wrench' | 'spanner' | 'saw' | 'shears'
  | 'screwdriver' | 'tape' | 'tester' | 'gun' | 'trowel' | 'lance' | 'torch' | 'knife' | 'pliers'
  | 'allen' | 'scraper';

export type Material =
  | 'steel' | 'dark' | 'wood' | 'accent' | 'rubber' | 'brass' | 'bristle' | 'fleece' | 'yellow'
  | 'amber' | 'blue' | 'glass' | 'neon' | 'paper' | 'green';

export interface Part {
  d: string;
  m: Material;
  /** A line this wide, rather than a filled shape. */
  stroke?: number;
  /** Which way the light runs across it. Round things: across their width. */
  dir?: 'x' | 'y';
  /** Goes right through: the board shows. */
  cut?: boolean;
  /** Ink on the surface (ridges, lettering): no bevel, not in the outline. */
  mark?: 'dark' | 'light';
}

export interface Tool {
  /** For saying aloud. */
  name: string;
  parts: Part[];
  /** Where the hooks in the board are. It swings about their middle. */
  pegs: readonly (readonly [x: number, y: number])[];
}

/** A rounded rectangle. */
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
const disc = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** Evenly spaced short lines across something: grips, fins, gauge marks. */
const lines = (x: number, y: number, dx: number, dy: number, stepX: number, stepY: number, count: number) =>
  Array.from({ length: count }, (_, i) => `M${x + stepX * i} ${y + stepY * i}l${dx} ${dy}`).join('');
/** The mirror image of a path about x = 60, for paths of M L C Q Z only. */
const mirror = (d: string) =>
  d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${120 - Number(x)} ${y}`);

const SAW_TEETH = Array.from({ length: 14 }, (_, i) => {
  const y = 54 + i * 5.7;
  return `L${(31 + i * 1.05).toFixed(1)} ${(y + 2.4).toFixed(1)}L${(36 + i * 1.05).toFixed(1)} ${(y + 5.7).toFixed(1)}`;
}).join('');

const SHEAR_BLADE = 'M55 78L36 10Q34 3 40 6Q56 26 60 50L68 72Q66 82 60 82Z';
const PLIER_JAW = 'M59 5Q46 7 43 30Q42 44 52 54L64 66L68 54L59 40Z';
const PLIER_ARM = 'M66 56Q46 74 42 100Q40 120 43 137';

export const TOOLS: Record<ToolId, Tool> = {
  hammer: {
    name: 'hammer',
    pegs: [[48, 43], [75, 43]],
    parts: [
      { d: 'M55 30h12l1 62h-14z', m: 'wood' },
      { d: 'M53 86q8-4 16 0l2 14l-1 34q-1 7-9 7t-9-7l-1-34z', m: 'accent' },
      { d: lines(54, 100, 14, 0, 0, 6, 6), m: 'dark', stroke: 1.6, mark: 'dark' },
      { d: 'M24 54Q19 26 40 15Q46 12 54 12H80V36H70L68 40H53L51 36Q36 37 24 54Z', m: 'steel', dir: 'y' },
      { d: 'M80 15h6v18h-6z', m: 'steel', dir: 'y' },
      { d: 'M86 9h13q3 0 3 3v24q0 3-3 3H86z', m: 'steel', dir: 'y' },
      { d: 'M28 45Q32 30 44 25', m: 'dark', stroke: 1.6, mark: 'dark' },
    ],
  },
  brush: {
    name: 'paint brush',
    pegs: [[60, 18]],
    parts: [
      { d: 'M52 11q8-9 16 0q3 12 2 24q0 16 9 26q3 4 3 9H38q0-5 3-9q9-10 9-26q-1-12 2-24z', m: 'accent' },
      { d: disc(60, 18, 4.4), m: 'dark', cut: true },
      { d: 'M37 93h46l5 38q-3 7-9 3q-4 7-10 2q-4 6-10 1q-5 5-10-1q-5 5-10-1q-5 3-7-4z', m: 'bristle' },
      { d: lines(44, 96, -2, 32, 5.4, 0, 7), m: 'dark', stroke: 1.1, mark: 'light' },
      { d: 'M33 122l-1 9q2 7 7 4q5 6 10 1q5 6 10 1q6 5 10-1q6 5 10-2q6 4 9-3l-1-9q-6 5-11 0q-6 6-11 1q-6 5-11-1q-6 5-11 0q-5 4-10 0z', m: 'paper' },
      { d: rr(35, 68, 50, 27, 2), m: 'steel' },
      { d: 'M36 74h48M36 89h48', m: 'dark', stroke: 1.5, mark: 'dark' },
      { d: disc(42, 81.500, 1.5) + disc(78, 81.500, 1.5), m: 'dark', mark: 'dark' },
    ],
  },
  roller: {
    name: 'paint roller',
    pegs: [[30, 45], [80, 45]],
    parts: [
      { d: 'M100 26h13v32H60v24', m: 'steel', stroke: 5.5 },
      { d: rr(8, 9, 90, 34, 9), m: 'fleece', dir: 'y' },
      { d: lines(18, 13, -3, 26, 9, 0, 9), m: 'dark', stroke: 1, mark: 'dark' },
      { d: rr(95, 14, 7, 24, 3), m: 'dark', dir: 'y' },
      { d: rr(55, 76, 10, 10, 2), m: 'steel' },
      { d: 'M53 86h14q4 10 2 22l1 24q-1 8-10 8t-10-8l1-24q-2-12 2-22z', m: 'accent' },
      { d: lines(53, 104, 14, 0, 0, 6, 5), m: 'dark', stroke: 1.5, mark: 'dark' },
    ],
  },
  drill: {
    name: 'drill',
    pegs: [[34, 69], [91, 65]],
    parts: [
      { d: rr(-2, 40, 18, 4.500, 1), m: 'steel', dir: 'y' },
      { d: 'M54 60h28l9 46H47z', m: 'dark' },
      { d: 'M28 20h56q18 0 18 18v12q0 14-14 14H28z', m: 'accent', dir: 'y' },
      { d: 'M28 24H17l-6 7v22l6 7h11z', m: 'dark', dir: 'y' },
      { d: lines(17, 31, 9, 0, 0, 5.500, 5), m: 'dark', stroke: 1.2, mark: 'light' },
      { d: rr(38, 103, 58, 32, 5), m: 'dark', dir: 'y' },
      { d: rr(44, 116, 46, 10, 2), m: 'accent', dir: 'y' },
      { d: 'M50 66h9l-2 16q-1 3-5 2z', m: 'steel' },
      { d: lines(76, 30, 0, 16, 5, 0, 4), m: 'dark', stroke: 2, mark: 'dark' },
      { d: lines(66, 76, 14, 0, 1.4, 6, 4), m: 'dark', stroke: 1.4, mark: 'light' },
      { d: 'M36 27h34', m: 'dark', stroke: 3, mark: 'light' },
    ],
  },
  level: {
    name: 'spirit level',
    pegs: [[60, 18]],
    parts: [
      { d: rr(43, 6, 34, 134, 3), m: 'yellow' },
      { d: rr(42, 3, 36, 9, 2.500), m: 'dark' },
      { d: rr(42, 133, 36, 9, 2.500), m: 'dark' },
      { d: rr(53, 15, 14, 8, 4), m: 'dark', cut: true },
      { d: disc(60, 42, 11), m: 'dark' },
      { d: rr(56, 33, 8, 18, 4), m: 'glass' },
      { d: rr(49, 64, 22, 34, 4), m: 'dark' },
      { d: rr(53.500, 67, 13, 28, 6), m: 'glass' },
      { d: rr(56, 76, 8, 10, 4), m: 'paper' },
      { d: 'M53 75h14M53 87h14M56 38h8M56 46h8', m: 'dark', stroke: 1.4, mark: 'dark' },
      { d: disc(60, 117, 8), m: 'dark' },
      { d: rr(53, 114, 14, 6, 3), m: 'glass', dir: 'y' },
    ],
  },
  wrench: {
    name: 'adjustable wrench',
    pegs: [[42, 63], [80, 62]],
    parts: [
      { d: 'M51 54h18l2 40H49z', m: 'steel' },
      { d: 'M49 84h22q3 24 1 44q-2 12-12 12t-12-12q-2-20 1-44z', m: 'accent' },
      { d: 'M55 94h10l1 32q-6 5-12 0z', m: 'dark', stroke: 1.4, mark: 'light' },
      { d: 'M46 5Q24 14 26 38Q28 56 48 60H72Q90 56 92 42L70 37H56Q46 34 48 22Z', m: 'steel' },
      { d: 'M75 7Q94 16 93 41L74 45Q68 42 68 36V24Q70 12 75 7Z', m: 'steel', dir: 'y' },
      { d: rr(59, 45, 20, 10, 2), m: 'dark' },
      { d: lines(62, 46, 2, 8, 3.600, 0, 5), m: 'dark', stroke: 1.2, mark: 'light' },
      { d: 'M33 32Q34 46 46 52', m: 'dark', stroke: 1.5, mark: 'light' },
    ],
  },
  spanner: {
    name: 'spanner',
    pegs: [[60, 18]],
    parts: [
      { d: 'M52 38h16l2 60H50z', m: 'steel' },
      { d: disc(60, 25, 21), m: 'steel' },
      { d: 'M60 13l10.400 6v12L60 37l-10.400-6V19z', m: 'dark', cut: true },
      { d: 'M46 140Q28 130 32 108Q38 92 52 92H68Q82 92 88 108Q92 130 74 140L72 118L66 111H54L48 118Z', m: 'steel' },
      { d: 'M57 50h6l1 38h-8z', m: 'dark', stroke: 1.4, mark: 'dark' },
    ],
  },
  saw: {
    name: 'saw',
    pegs: [[60, 22]],
    parts: [
      { d: `M36 54${SAW_TEETH}L50 141H60L89 54Z`, m: 'steel' },
      { d: 'M80 62L60 128', m: 'dark', stroke: 1.4, mark: 'light' },
      { d: 'M32 62Q26 60 28 52L32 18Q32 5 46 5H78Q94 5 92 22L89 52Q88 62 78 62Z', m: 'wood', dir: 'y' },
      { d: 'M50 16H74Q80 16 79 23L77 38Q76 44 69 44H52Q45 44 45 37L44 23Q44 16 50 16Z', m: 'dark', cut: true },
      { d: disc(38, 53, 2.600) + disc(81, 53, 2.600) + disc(60, 53, 2.600), m: 'brass' },
    ],
  },
  shears: {
    name: 'garden shears',
    pegs: [[60, 92]],
    parts: [
      { d: 'M54 78L38 104', m: 'steel', stroke: 7 },
      { d: 'M66 78L82 104', m: 'steel', stroke: 7 },
      { d: 'M41 96L49 101L33 137Q29 143 23 139Q19 135 22 129Z', m: 'accent' },
      { d: mirror('M41 96L49 101L33 137Q29 143 23 139Q19 135 22 129Z'), m: 'accent' },
      { d: mirror(SHEAR_BLADE), m: 'steel' },
      { d: SHEAR_BLADE, m: 'steel' },
      { d: 'M41 14L56 68', m: 'dark', stroke: 1.4, mark: 'light' },
      { d: disc(60, 74, 6.500), m: 'dark' },
      { d: 'M57 71l6 6', m: 'dark', stroke: 1.5, mark: 'light' },
    ],
  },
  screwdriver: {
    name: 'screwdriver',
    pegs: [[47, 78], [73, 78]],
    parts: [
      { d: rr(56, 68, 8, 60, 1), m: 'steel' },
      { d: 'M55 122h10l3 15l-2 4H54l-2-4z', m: 'steel' },
      { d: 'M46 14q0-10 14-10t14 10l2 38q-1 8-8 14v7H52v-7q-7-6-8-14z', m: 'accent' },
      { d: lines(53, 13, -1, 38, 7, 0, 3), m: 'dark', stroke: 2, mark: 'dark' },
      { d: 'M50 14l-1 34', m: 'dark', stroke: 2.500, mark: 'light' },
      { d: rr(51, 66, 18, 7, 2), m: 'dark' },
    ],
  },
  tape: {
    name: 'tape measure',
    pegs: [[60, 14]],
    parts: [
      { d: 'M46 32V20Q46 6 60 6T74 20V32', m: 'steel', stroke: 5 },
      { d: rr(80, 84, 15, 48, 1), m: 'yellow' },
      { d: lines(80, 96, 7, 0, 0, 5, 7), m: 'dark', stroke: 1.4, mark: 'dark' },
      { d: 'M77 130h21v4l-3 6h-5v-5H77z', m: 'steel', dir: 'y' },
      { d: 'M36 26h42q20 0 20 20v46q0 6-6 6H34q-12 0-12-12V42q0-16 14-16z', m: 'yellow', dir: 'y' },
      { d: 'M22 80h76v12q0 6-6 6H34q-12 0-12-12z', m: 'dark', dir: 'y' },
      { d: disc(56, 56, 21), m: 'dark' },
      { d: disc(56, 56, 15), m: 'accent' },
      { d: 'M47 56h18M56 47v18', m: 'dark', stroke: 2.400, mark: 'light' },
    ],
  },
  tester: {
    name: 'tester screwdriver',
    pegs: [[49, 74], [71, 74]],
    parts: [
      { d: 'M56 60h8v66l-1 14h-6l-1-14z', m: 'steel' },
      { d: rr(54, 66, 12, 50, 3), m: 'blue' },
      { d: rr(54, 3, 12, 9, 2.500), m: 'steel' },
      { d: 'M51 10h18l3 6v42l-5 10H53l-5-10V16z', m: 'amber' },
      { d: rr(55.500, 18, 9, 30, 4), m: 'neon' },
      { d: 'M57 53l6 3l-6 3l6 3', m: 'steel', stroke: 1.6, mark: 'dark' },
      { d: 'M70 14h6v30l-3 4l-3-4z', m: 'steel' },
    ],
  },
  gun: {
    name: 'sealant gun',
    pegs: [[28, 64], [60, 64]],
    parts: [
      { d: 'M82 32h30v15', m: 'steel', stroke: 4.500 },
      { d: 'M10 57h84', m: 'steel', stroke: 5 },
      { d: 'M80 14h18q4 0 4 5v38l8 62q0 14-13 14q-11 0-12-9l2-46l-7-20z', m: 'accent' },
      { d: 'M68 60h13l-6 42q-2 7-9 4z', m: 'steel' },
      { d: 'M20 25L-1 36v5l21 8z', m: 'accent', dir: 'y' },
      { d: rr(17, 20, 66, 33, 3), m: 'paper', dir: 'y' },
      { d: 'M40 21h28v31H40z', m: 'accent', dir: 'y' },
      { d: 'M45 32h18M45 39h12', m: 'dark', stroke: 2.400, mark: 'light' },
      { d: rr(8, 18, 6, 41, 2), m: 'steel' },
    ],
  },
  trowel: {
    name: 'trowel',
    pegs: [[60, 14]],
    parts: [
      { d: 'M60 52v22', m: 'steel', stroke: 7 },
      { d: 'M40 74Q60 64 80 74Q86 112 60 142Q34 112 40 74Z', m: 'steel' },
      { d: 'M60 76V132', m: 'dark', stroke: 1.8, mark: 'light' },
      { d: 'M46 80Q42 104 56 128', m: 'dark', stroke: 1.4, mark: 'dark' },
      { d: 'M50 12q10-12 20 0q3 10 0 22l-3 19q-7 4-14 0l-3-19q-3-12 0-22z', m: 'wood' },
      { d: disc(60, 14, 4), m: 'dark', cut: true },
      { d: 'M53 48h14v7H53z', m: 'brass' },
    ],
  },
  lance: {
    name: 'jet-wash gun',
    pegs: [[30, 44], [52, 44]],
    parts: [
      { d: 'M92 112Q96 138 70 138T34 128Q18 118 10 128', m: 'green', stroke: 9 },
      { d: rr(20, 20, 50, 19, 4), m: 'dark', dir: 'y' },
      { d: lines(32, 23, 0, 13, 6, 0, 5), m: 'dark', stroke: 1.4, mark: 'light' },
      { d: 'M60 14h26q14 0 16 14l6 66q1 10-9 10H86q-8 0-9-8l-7-46H60z', m: 'accent' },
      { d: 'M58 48h11l6 34q-9 5-13-5z', m: 'dark' },
      { d: rr(4, 16, 18, 27, 4), m: 'brass', dir: 'y' },
      { d: rr(82, 102, 22, 13, 3), m: 'brass' },
      { d: lines(82, 60, 17, -1, 1, 7, 5), m: 'dark', stroke: 1.6, mark: 'dark' },
    ],
  },
  torch: {
    name: 'torch',
    pegs: [[43, 46], [77, 46]],
    parts: [
      { d: 'M52 136q8 12 16 0', m: 'accent', stroke: 3 },
      { d: rr(48, 36, 24, 88, 3), m: 'dark' },
      { d: 'M36 12h48l-2 10q-1 12-12 20H50Q39 34 38 22z', m: 'accent' },
      { d: rr(34, 5, 52, 11, 4), m: 'dark' },
      { d: rr(39, 3, 42, 5, 2.500), m: 'amber' },
      { d: rr(46, 120, 28, 16, 4), m: 'accent' },
      { d: rr(55, 54, 10, 18, 5), m: 'accent' },
      { d: lines(50, 82, 20, 0, 0, 5, 7), m: 'dark', stroke: 1.4, mark: 'light' },
    ],
  },
  knife: {
    name: 'utility knife',
    pegs: [[60, 16]],
    parts: [
      { d: 'M52 100h16v18L54 141h-2z', m: 'steel' },
      { d: 'M54 118l12-8', m: 'dark', stroke: 1.2, mark: 'dark' },
      { d: 'M47 16Q47 4 60 4T74 17L75 70Q75 92 70 110H51Q49 92 45 74Q43 44 47 16Z', m: 'accent' },
      { d: disc(60, 16, 4.200), m: 'dark', cut: true },
      { d: 'M53 30h13l1 66H54z', m: 'steel' },
      { d: rr(55, 56, 10, 20, 3), m: 'dark' },
      { d: lines(57, 61, 6, 0, 0, 5, 3), m: 'dark', stroke: 1.4, mark: 'light' },
      { d: disc(60, 88, 3), m: 'dark' },
    ],
  },
  pliers: {
    name: 'pliers',
    pegs: [[60, 82]],
    parts: [
      { d: PLIER_ARM, m: 'accent', stroke: 13 },
      { d: mirror(PLIER_ARM), m: 'accent', stroke: 13 },
      { d: mirror(PLIER_JAW), m: 'steel' },
      { d: PLIER_JAW, m: 'steel' },
      { d: lines(55, 14, 4, 0, -0.6, 4, 6), m: 'dark', stroke: 1.3, mark: 'dark' },
      { d: lines(61, 14, 4, 0, 0.6, 4, 6), m: 'dark', stroke: 1.3, mark: 'dark' },
      { d: disc(60, 54, 7.500), m: 'steel' },
      { d: disc(60, 54, 2.500), m: 'dark', mark: 'dark' },
    ],
  },
  allen: {
    name: 'allen key',
    pegs: [[42, 33], [62, 33]],
    parts: [
      { d: 'M30 20H72Q84 20 84 32V138', m: 'steel', stroke: 12 },
      { d: 'M34 18H72Q86 18 86 32V134', m: 'dark', stroke: 2, mark: 'light' },
      { d: 'M80 78V118', m: 'accent', stroke: 13 },
    ],
  },
  scraper: {
    name: 'filling knife',
    pegs: [[60, 18]],
    parts: [
      { d: 'M50 74h20l30 60q1 5-4 5H24q-5 0-4-5z', m: 'steel' },
      { d: 'M56 84L36 132', m: 'dark', stroke: 1.800, mark: 'light' },
      { d: 'M49 14q11-15 22 0q3 26-1 52H50q-4-26-1-52z', m: 'wood' },
      { d: disc(60, 18, 4.400), m: 'dark', cut: true },
      { d: rr(48, 63, 24, 15, 2), m: 'brass' },
      { d: disc(55, 40, 2) + disc(65, 40, 2), m: 'brass' },
    ],
  },
};

export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];

/** The middle of a tool's hooks: what it swings about. */
export function pivotOf(tool: ToolId): { x: number; y: number } {
  const { pegs } = TOOLS[tool];
  return {
    x: pegs.reduce((sum, [x]) => sum + x, 0) / pegs.length,
    y: pegs.reduce((sum, [, y]) => sum + y, 0) / pegs.length,
  };
}
