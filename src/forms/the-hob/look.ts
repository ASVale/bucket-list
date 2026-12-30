import { choose, seededFrom } from './seed';

/** What each dish is cooked in and what it looks like, worked out from its name. */

export type Vessel =
  | 'steel' | 'volcano' | 'teal' | 'copper' | 'skillet' | 'enamel' | 'dish' | 'tagine' | 'wok' | 'bowl' | 'tin';

export type BitKind =
  | 'egg' | 'leaf' | 'fleck' | 'chunk' | 'ring' | 'mushroom' | 'slice' | 'toast' | 'half' | 'pea' | 'swirl' | 'crumb'
  | 'ridge' | 'shell' | 'fillet' | 'bird' | 'wedge' | 'pool' | 'drizzle' | 'stick';

export interface Bit {
  k: BitKind;
  c: string;
  n: number;
  /** Of the pan's radius. */
  s: number;
}

export interface Food {
  /** Lit, itself, in shade. */
  base: [string, string, string];
  /** Shines: a sauce or a soup. */
  wet?: true;
  bits: Bit[];
}

const LEAF = '#4C8436';
const bit = (k: BitKind, c: string, n: number, s: number): Bit => ({ k, c, n, s });

const FOODS: [RegExp, Food][] = [
  [/onion soup/, { base: ['#A5642A', '#7C431A', '#4E260D'], wet: true, bits: [bit('swirl', '#D39A4E', 6, 0.5), bit('toast', '#D9A85A', 3, 0.42), bit('leaf', LEAF, 5, 0.07)] }],
  [/shakshuka|huevos|baked eggs/, { base: ['#D9482C', '#B42D1B', '#7E190F'], wet: true, bits: [bit('chunk', '#E07A35', 9, 0.13), bit('egg', '#FDFBF2', 4, 0.31), bit('crumb', '#F8F2E2', 10, 0.05), bit('leaf', LEAF, 12, 0.09)] }],
  [/squid|calamari|scampi|onion rings/, { base: ['#F2E4C4', '#E0C896', '#B58F54'], bits: [bit('ring', '#E8B765', 15, 0.2), bit('ring', '#F0CC86', 7, 0.17), bit('fleck', '#C2311F', 12, 0.05), bit('leaf', '#6D9A3E', 9, 0.07), bit('wedge', '#A9C94B', 2, 0.2)] }],
  [/feta|hummus|labneh|dip\b/, { base: ['#FFFCF2', '#F2EAD5', '#CFC2A2'], bits: [bit('drizzle', '#D98A1E', 1, 0.8), bit('chunk', '#93A94A', 13, 0.06), bit('fleck', '#B5311C', 14, 0.04)] }],
  [/green curry|pesto|green sauce/, { base: ['#B9C878', '#93A653', '#5F7431'], wet: true, bits: [bit('swirl', '#E3E8BE', 4, 0.42), bit('chunk', '#EFE2C4', 8, 0.17), bit('half', '#7C4A78', 4, 0.17), bit('stick', '#5B8F36', 7, 0.2), bit('fleck', '#C8341F', 6, 0.07), bit('leaf', '#2F6B2E', 8, 0.13)] }],
  [/soup|broth|chowder|bisque/, { base: ['#E6E2B2', '#CDCB8B', '#9A9A58'], wet: true, bits: [bit('swirl', '#FBF8E6', 2, 0.56), bit('leaf', '#5F8F3A', 16, 0.06), bit('fleck', '#3B3425', 14, 0.025)] }],
  [/dal|dhal|daal|lentil|beans?\b(?!.*taco)|chilli/, { base: ['#8A4A2A', '#633019', '#3B1A0C'], wet: true, bits: [bit('pea', '#4A2415', 30, 0.055), bit('swirl', '#F7E7CB', 2, 0.6), bit('leaf', LEAF, 9, 0.09)] }],
  [/ragu|bolognese|lasagn|pasta|spaghetti|tagliatelle|carbonara|noodle|ramen/, { base: ['#E7C784', '#CFA456', '#8E6428'], bits: [bit('ridge', '#EBCB83', 11, 0.7), bit('chunk', '#8E3A1D', 16, 0.13), bit('crumb', '#FBF3D8', 18, 0.04), bit('leaf', '#3F6E36', 5, 0.09)] }],
  [/risotto|paella|pilaf|rice|congee/, { base: ['#F1E2BC', '#DCC68F', '#A98C52'], wet: true, bits: [bit('crumb', '#FFF7DF', 46, 0.045), bit('mushroom', '#A87A50', 9, 0.18), bit('crumb', '#FFFFFF', 8, 0.05), bit('leaf', '#4F7F38', 11, 0.07)] }],
  [/fish pie|shepherd|cottage pie|mash/, { base: ['#F0D28A', '#D9A94E', '#96682A'], bits: [bit('pool', '#F4DFA0', 9, 0.27), bit('crumb', '#C98A3A', 22, 0.05), bit('fleck', '#9A5A1E', 26, 0.05), bit('leaf', LEAF, 6, 0.06)] }],
  [/chicken|turkey|duck|roast/, { base: ['#8A5A2C', '#6A3F1B', '#3E220D'], bits: [bit('slice', '#F0CF45', 5, 0.18), bit('chunk', '#E0B55E', 8, 0.16), bit('bird', '#C98A3C', 1, 0.62), bit('stick', '#4E7A3B', 5, 0.24)] }],
  [/salmon|cod\b|haddock|tuna|trout|mackerel|fish/, { base: ['#4A2A16', '#321A0C', '#1D0E06'], wet: true, bits: [bit('fillet', '#E9805A', 2, 0.52), bit('stick', '#5D9440', 5, 0.3), bit('crumb', '#F6EBCB', 22, 0.03), bit('ring', '#7DB04E', 8, 0.07)] }],
  [/tagine|stew|casserole|hotpot|goulash/, { base: ['#D98635', '#B8611E', '#75380E'], wet: true, bits: [bit('chunk', '#E9A13F', 8, 0.19), bit('pea', '#E8C98A', 17, 0.085), bit('half', '#C4642A', 5, 0.13), bit('crumb', '#F3E0BA', 9, 0.05), bit('leaf', LEAF, 11, 0.09)] }],
  [/taco|burrito|fajita|enchilada|quesadilla/, { base: ['#E9CF98', '#D3B06C', '#97733A'], bits: [bit('pea', '#2A1B22', 24, 0.085), bit('pea', '#F2C83B', 15, 0.06), bit('stick', '#8A3B6E', 9, 0.18), bit('chunk', '#9FBF55', 6, 0.13), bit('leaf', LEAF, 9, 0.08), bit('wedge', '#A9C94B', 2, 0.2)] }],
  [/tatin|apple|pear|plum|tart(?!are)/, { base: ['#D98F35', '#AF5F18', '#6C330A'], wet: true, bits: [bit('half', '#E2A046', 8, 0.29), bit('half', '#EBB35A', 1, 0.27), bit('drizzle', '#7E3B0E', 1, 0.7)] }],
  [/sticky|toffee|sponge|cake|pudding|gingerbread/, { base: ['#8A4F24', '#633312', '#3A1B08'], wet: true, bits: [bit('crumb', '#A3632F', 24, 0.05), bit('pool', '#C97B24', 5, 0.24), bit('swirl', '#F3D9A4', 1, 0.5)] }],
  [/posset|panna|custard|br[uû]l[eé]e|cream|mousse|yog/, { base: ['#FFF6CE', '#F6E393', '#CDB45C'], bits: [bit('pea', '#C8274B', 9, 0.1), bit('drizzle', '#F4CF45', 1, 0.6), bit('leaf', '#5E9A46', 3, 0.1)] }],
  [/chocolate|brownie|fondant|ganache/, { base: ['#5A3220', '#3E2013', '#1F0E07'], bits: [bit('pool', '#2B130A', 3, 0.27), bit('crumb', '#744530', 20, 0.05), bit('crumb', '#F6EFE6', 26, 0.022)] }],
  [/crumble|cobbler|granola/, { base: ['#E2B56B', '#C08D3F', '#7E5520'], bits: [bit('crumb', '#EDC882', 60, 0.085), bit('pool', '#C93F55', 5, 0.15), bit('crumb', '#A8712F', 22, 0.06)] }],
  [/aubergine|courgette|squash|pepper/, { base: ['#4F3A2A', '#37261A', '#1F140C'], bits: [bit('shell', '#55264E', 3, 0.56), bit('crumb', '#F6EBCB', 24, 0.026), bit('ring', '#7DB04E', 8, 0.07)] }],
  [/mushroom/, { base: ['#7A5A3C', '#5B3F27', '#352312'], wet: true, bits: [bit('mushroom', '#B78C60', 14, 0.21), bit('leaf', LEAF, 11, 0.08)] }],
  [/curry|korma|masala|jalfrezi|bhuna|butter chicken/, { base: ['#E09A3A', '#BE6E1C', '#7B400C'], wet: true, bits: [bit('chunk', '#EBC07A', 9, 0.19), bit('swirl', '#F9E7C4', 2, 0.5), bit('leaf', LEAF, 11, 0.1)] }],
  [/salad|slaw|greens/, { base: ['#A9C267', '#7FA043', '#4C6A22'], bits: [bit('leaf', '#6E9A3A', 22, 0.24), bit('half', '#D8402E', 6, 0.14), bit('ring', '#A9629A', 5, 0.15)] }],
  [/bread|focaccia|pizza|loaf|bun|scone/, { base: ['#EBC583', '#CF9845', '#8D5D1F'], bits: [bit('half', '#C8402B', 7, 0.13), bit('pool', '#F1D9A6', 6, 0.14), bit('stick', '#4E7A3B', 8, 0.13)] }],
];

/** For a dish whose name says nothing: a good honest stew, in one of five colours. */
const STEWS: Food[] = [
  ['#D9482C', '#B42D1B', '#7E190F'], ['#D98635', '#B8611E', '#75380E'], ['#8A5A34', '#66401F', '#3C220D'], ['#C9B45A', '#A48E36', '#66561A'], ['#A2AE62', '#7C8A3F', '#4B5720'],
].map((base) => ({
  base: base as Food['base'], wet: true as const,
  bits: [bit('chunk', '#E9A13F', 6, 0.17), bit('chunk', '#F0E0B8', 6, 0.15), bit('pea', '#77A344', 12, 0.07), bit('leaf', LEAF, 9, 0.09)],
}));

const fold = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function foodOf(title: string): Food {
  const name = fold(title);
  return FOODS.find(([about]) => about.test(name))?.[1] ?? STEWS[choose(name, STEWS.length)];
}

const VESSELS: [RegExp, Vessel][] = [
  [/tagine/, 'tagine'],
  [/posset|feta|hummus|salad|slaw|dip\b|mousse|ceviche|trifle/, 'bowl'],
  [/roast|traybake|potatoes/, 'tin'],
  [/tatin|taco|shakshuka|pancake|steak|omelette|salmon|frittata/, 'skillet'],
  [/pie\b|crumble|lasagn|gratin|bake\b|pudding|fondant|cobbler|aubergine|cake|bread|brownie/, 'dish'],
  [/squid|stir|thai|noodle|tempura|fried/, 'wok'],
  [/ragu|bourguignon|casserole/, 'volcano'],
  [/dal\b|curry/, 'copper'],
  [/risotto|paella/, 'teal'],
];
const ANY: Vessel[] = ['steel', 'enamel', 'volcano', 'teal', 'copper', 'steel'];

export function vesselOf(title: string): Vessel {
  const name = fold(title);
  return VESSELS.find(([about]) => about.test(name))?.[1] ?? ANY[choose(name, ANY.length)];
}

/** Which way the handle was left pointing. Never at the words beside it, nor down under the next line. */
const TURNS = [142, 212, 226, 240, 252];
export const turnOf = (id: string): number => TURNS[choose(`turn ${id}`, TURNS.length)];

export type RimStyle = 'feather' | 'line' | 'dots' | 'leaves' | 'dashes' | 'checks';
const RIMS: RimStyle[] = ['feather', 'line', 'dots', 'leaves', 'dashes', 'checks'];
const GLAZES = ['#234A8C', '#B5452F', '#2C6B52', '#7A3B5E', '#2E6F86', '#A6701B'];

export interface Glaze {
  rim: RimStyle;
  colour: string;
}

/** Nobody's plates all match. */
export function glazeOf(id: string): Glaze {
  const random = seededFrom(`plate ${id}`);
  return { rim: RIMS[Math.floor(random() * RIMS.length)], colour: GLAZES[Math.floor(random() * GLAZES.length)] };
}
