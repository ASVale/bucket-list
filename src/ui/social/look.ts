/** The friends pages are the app's plain paper: the colour on them is the lists' own. */
export const page = {
  paper: '#F5F3EE',
  pencil: '#635E55',
  rule: '#E2DED4',
  shadow: 'rgba(60,45,15,0.18)',
  tape: 'rgba(255,246,214,0.72)',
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
