/**
 * Long jobs done a little at a time. The readers are generators that stop for
 * breath; whoever runs one decides what to do between breaths, so nothing in
 * here needs to know about clocks or timers.
 */
export type Job<T> = Generator<void, T, void>;

/** Start to finish in one go. For tests and small things. */
export function runNow<T>(job: Job<T>): T {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}

export interface Pace {
  /** Milliseconds, from anywhere. */
  now(): number;
  /** Let the screen catch up. */
  rest(): Promise<void>;
  /** How long to work between rests, in milliseconds. */
  budget?: number;
  /** Asked at each rest; true gives the job up. */
  stopped?(): boolean;
}

/** The same with rests in between. Null if it was given up. */
export async function runInSlices<T>(job: Job<T>, { now, rest, budget = 10, stopped }: Pace): Promise<T | null> {
  let since = now();
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
    if (now() - since < budget) continue;
    await rest();
    if (stopped?.()) return null;
    since = now();
  }
}
