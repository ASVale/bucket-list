/**
 * Where the light rests at each step of the draw, by index: `steps` places, a
 * different one each time, ending on the winner. The winner is drawn before
 * this (`pick`); this only decides how it is arrived at.
 *
 * Worked out backwards from the winner, choosing among the others at each step,
 * so every step is one choice that cannot fail. Going forwards and rolling again
 * until the place would do never ended when, of two, both were ruled out.
 */
export function pathToWinner(count: number, winner: number, steps: number, rng: () => number = Math.random): number[] {
  // Nowhere else to go.
  if (count <= 1) return Array<number>(steps).fill(winner);
  // Of two there is no choice to make: to and fro.
  if (count === 2) return Array.from({ length: steps }, (_, step) => ((steps - 1 - step) % 2 === 0 ? winner : 1 - winner));
  const path = Array<number>(steps).fill(winner);
  for (let step = steps - 2; step >= 0; step--) {
    const other = Math.min(count - 2, Math.floor(rng() * (count - 1)));
    // Numbered without the place it goes on to.
    path[step] = other < path[step + 1] ? other : other + 1;
  }
  return path;
}
