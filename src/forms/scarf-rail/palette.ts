/** The clubhouse: claret panelling, cream gloss on brick, enamel signs, brass. */
export const C = {
  claret: '#6F1425',
  claretDeep: '#430A15',
  claretInk: '#74172A',
  gold: '#C9A441',
  goldPale: '#F0D58A',
  cream: '#F4ECD6',
  brick: '#DDD3BB',
  oak: '#7B5230',
  oakDeep: '#4A2E18',
  green: '#164A34',
  greenDeep: '#0A2A1C',
  manila: '#DDC491',
  manilaInk: '#3F3018',
  manilaSoft: '#6B5630',
  shortlist: '#F1D96E',
  shortlistInk: '#3A2B06',
  paper: '#F3EDDC',
  ink: '#211C17',
  inkSoft: '#5F564A',
  biro: '#1F3C78',
  pinDark: '#1C2433',
} as const;

type RGB = [number, number, number];

function rgb(hex: string): RGB | null {
  const found = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!found) return null;
  const full = found[1].length === 3 ? [...found[1]].map((one) => one + one).join('') : found[1];
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)) as RGB;
}
const hex = (parts: number[]) => `#${parts.map((one) => Math.round(Math.min(255, Math.max(0, one))).toString(16).padStart(2, '0')).join('')}`;

export function mix(from: string, to: string, share: number): string {
  const [a, b] = [rgb(from) ?? [0, 0, 0], rgb(to) ?? [0, 0, 0]];
  return hex(a.map((one, at) => one + (b[at] - one) * share));
}

/** WCAG lightness, 0 to 1. */
export function lightness(colour: string): number {
  const [r, g, b] = (rgb(colour) ?? [0, 0, 0]).map((one) => {
    const part = one / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [lightness(a), lightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/**
 * A screen colour as dyed wool: never quite pure, never as black as ink or as
 * white as paper. Anything that is not a colour comes back as `fallback`.
 */
export function woolOf(colour: unknown, fallback: string): string {
  const parts = rgb(typeof colour === 'string' ? colour : '') ?? rgb(fallback)!;
  const grey = parts[0] * 0.3 + parts[1] * 0.59 + parts[2] * 0.11;
  const muted = parts.map((one) => one + (grey - one) * 0.13);
  // Between the darkest yarn and the palest.
  const [dark, pale] = [[27, 24, 28], [240, 232, 214]];
  return hex(muted.map((one, at) => dark[at] + ((pale[at] - dark[at]) * one) / 255));
}

/** For things that say nothing of their colours: whatever wool was in the shop. */
export const WOOLS: readonly (readonly [string, string])[] = [
  ['#7A1B2C', '#E3B23C'], ['#17523A', '#F2EAD3'], ['#22315F', '#A9CBE2'], ['#C4551F', '#262226'],
  ['#4A2C66', '#E9DDBE'], ['#1F6F78', '#F0C24B'], ['#8B2E2E', '#F2EAD3'], ['#2E2A2B', '#D98324'],
];
