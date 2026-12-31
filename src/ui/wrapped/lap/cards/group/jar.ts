/** The sums behind the jar of marbles (`Tally.tsx`), and one size of lettering for everybody's name. No drawing here. */
import { face, sizeToFit, wobble } from '../../tokens';

/** The most marbles drawn. Past it each stands for several. */
export const MOST_MARBLES = 260;

/** How many things one marble stands for: one, as long as there is room for them all. */
export const eachStandsFor = (total: number): number => {
  if (total <= MOST_MARBLES) return 1;
  const least = total / MOST_MARBLES;
  const tens = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 5, 10].map((step) => step * tens).find((step) => step >= least) ?? tens * 10;
};

/**
 * Whose marble is whose, in the order they went into the jar: spread through
 * one another so that nobody's lie in a heap. -1 is a clear one.
 */
export function mixed(counts: readonly number[], unnamed: number, each: number): number[] {
  const share = (n: number) => (n > 0 ? Math.max(1, Math.round(n / each)) : 0);
  const all = [...counts.map((n, who) => ({ who, n: share(n) })), { who: -1, n: share(unnamed) }];
  return all
    .flatMap(({ who, n }) => Array.from({ length: n }, (_, at) => ({ who, at: (at + 0.15 + wobble(at, who + 7) * 0.7) / n })))
    .sort((a, b) => a.at - b.at || a.who - b.who)
    .map(({ who }) => who);
}

/** One size for every name, so that nobody's is written larger than the next: a very long one is fitted by itself. */
export function evenSize(names: readonly string[], width: number, size: number, least: number): number {
  const fits = names.map((name) => sizeToFit(name, face.hand, width, size, 0));
  return Math.max(least, Math.min(...fits));
}

/** Where the marbles lie: rows from the floor up, each in the dips of the one under it. */
export function heap(n: number, width: number, height: number, most = 17): { r: number; at: { x: number; y: number }[] } {
  for (let r = most; ; r -= 0.4) {
    const at: { x: number; y: number }[] = [];
    const rise = r * 1.74;
    for (let row = 0; at.length < n && r * 2 + row * rise <= height; row++) {
      // The floor of a jar is rounded at the corners, so its first row stops short of them.
      const inset = row === 0 ? r * 0.7 : row % 2 ? r : 0;
      const across = Math.max(1, Math.floor((width - inset * 2) / (r * 2)));
      const here = Math.min(across, n - at.length);
      const gap = (width - inset * 2) / across;
      // A row that is not full has settled towards one side and then the other.
      const start = here < across && row > 0 ? Math.floor((across - here) * (row % 2 ? 0.7 : 0.3)) : (across - here) / 2;
      for (let i = 0; i < here; i++) {
        at.push({ x: -width / 2 + inset + gap * (start + i + 0.5) + (wobble(at.length, 3) - 0.5) * r * 0.1, y: -(r + row * rise) + (wobble(at.length, 5) - 0.5) * r * 0.12 });
      }
    }
    if (at.length === n || r < 2.4) return { r, at };
  }
}
