/** Every colour in the cabinet. */
export const C = {
  wood: '#3A2313',
  woodDeep: '#1D1009',
  plank: '#8F5E33',
  plankLight: '#B98350',
  plankDark: '#5B381C',
  shell: '#17181A',
  shellLight: '#46484D',
  label: '#F3EDDB',
  /** One that is not on the pile yet. */
  labelQuiet: '#D3CCBB',
  printed: '#4B463B',
  marker: '#1C1E2A',
  biro: '#1B3F8F',
  pencil: '#6B675E',
  deck: '#232428',
  readout: '#7DF7E4',
  readoutGlass: '#04100F',
  note: '#F5EE4A',
  noteInk: '#23221A',
  sticker: '#FF7F1F',
  dymoRed: '#B3202A',
  dymoBlue: '#1E56B0',
  dymoGreen: '#1F6A45',
  dymoBlack: '#17181A',
  dymoBrown: '#4A3324',
  card: '#F1E8D0',
  cardInk: '#2B251C',
  cardFaint: '#7B6F58',
  key: '#D3D3CC',
  keyInk: '#1B1B1B',
  osd: '#2036B8',
} as const;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const toHex = (parts: number[]) => `#${parts.map((one) => Math.round(Math.min(255, Math.max(0, one))).toString(16).padStart(2, '0')).join('')}`;

/** Between two colours: 0 is all of the first. */
export function mix(from: string, to: string, share: number): string {
  const other = channels(to);
  return toHex(channels(from).map((one, at) => one + (other[at] - one) * share));
}

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);

/** How light a colour looks, 0 to 1. */
export function lightness(hex: string): number {
  const [r, g, b] = channels(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
}
