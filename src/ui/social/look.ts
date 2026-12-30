/**
 * The friends pages are leaves of rose sugar paper (the colour of the friends
 * divider card), with everything on them cut out, stuck in or clipped on.
 */
export const page = {
  paper: '#EDDFD5',
  /** Pencil on sugar paper: darker than on white, so that it still reads. */
  pencil: '#5E544C',
  rule: '#D3C0B3',
  shadow: 'rgba(70,44,28,0.22)',
  tape: 'rgba(255,246,214,0.72)',
  manila: '#E6CFA0',
  manilaDark: '#D8BD88',
  manilaInk: '#6A5227',
} as const;

/** A small, steady number from an id, so nothing shifts when a screen redraws. */
export function steady(text: string): number {
  let value = 7;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
  return value;
}

/** A slight angle that always belongs to the same thing. */
export function tiltOf(id: string, most = 3): number {
  return ((steady(id) >>> 4) % 100) / 100 * most * 2 - most;
}
