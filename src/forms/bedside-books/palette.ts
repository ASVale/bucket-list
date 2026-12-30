/** The room at night, and the sums done on colours. */
export const C = {
  wallTop: '#22363F',
  wall: '#1B2C34',
  wallLow: '#121E24',
  stripe: '#FFFFFF',
  cream: '#F6EAD0',
  dusk: '#C7BB9C',
  lamp: '#FFD98C',
  pen: '#FFE7AE',
  brass: '#C99F47',
  brassLight: '#F0D690',
  brassDark: '#7D5B1C',
  ribbon: '#B3261E',
  ribbonDark: '#7C1712',
  ribbonOff: '#4B5F62',
  ribbonOffDark: '#33464A',
  oak: '#9A6A3C',
  oakLight: '#C8945A',
  oakDark: '#5F3D20',
  oakDeep: '#331F0F',
  paper: '#F3E9D2',
  paperEdge: '#D8C8A2',
  print: '#2A2017',
  soft: '#6A5A43',
} as const;

type RGB = [number, number, number];

const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const hexOr = (value: unknown, fallback: string): string => (isHex(value) ? value : fallback);

const parts = (hex: string): RGB => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as RGB;

/** `share` of the way from one colour to another. */
export function mix(from: string, to: string, share: number): string {
  const [a, b] = [parts(from), parts(to)];
  return `#${a.map((one, at) => Math.round(one + (b[at] - one) * share).toString(16).padStart(2, '0')).join('')}`;
}

export function light(hex: string): number {
  const [r, g, b] = parts(hex).map((one) => {
    const c = one / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `ink`, moved towards black or white only as far as it takes to be read on `ground`. */
export function readable(ink: string, ground: string, least = 4.6): string {
  if (contrast(ink, ground) >= least) return ink;
  const to = contrast('#FFFFFF', ground) >= contrast('#120D08', ground) ? '#FFFFFF' : '#120D08';
  for (let share = 0.1; share < 1; share += 0.1) {
    const moved = mix(ink, to, share);
    if (contrast(moved, ground) >= least) return moved;
  }
  return to;
}

/** Cloths for a book whose list gives it no colour of its own. */
export const CLOTHS = [
  '#2F4A3A', '#6B1E2A', '#1F4E79', '#B5652B', '#3B3F5C', '#7A8F6A', '#8C5A6B', '#C98B2E', '#24443F', '#A23E48', '#52616B', '#5B2333',
] as const;

/** What a second ink may be, before it is checked against its cloth. */
export const INKS = ['#E9B44C', '#D9532F', '#F2E4C4', '#7FB5A6', '#E79A86', '#C9D3B0', '#2C6E8A', '#1E2A38', '#B8324A', '#93B7D1'] as const;
