/**
 * Long work done a little at a time, so that the page can answer a tap and draw
 * its animations in between. One queue for the whole app: two forms (one opening
 * over another) share the time instead of each taking it.
 */
import { moment } from './moments';

export interface Job {
  /** Lower goes first; within a rank, whoever asked first. */
  readonly rank: number;
  /** Do a little (aim for `STEP_MS`). True once there is nothing left to do. */
  step(): boolean;
}

/** Ahead of everything: something that has just been picked up, and is about to move. */
export const NOW = -1;
/** From this rank up a job is for later: it leaves gaps, so that nothing on show is held up by it. */
export const LATER = 9;
/** What one step should take. */
export const STEP_MS = 10;
/** How long to work before giving the page a turn. */
const SLICE_MS = 14;
const GAP_MS = 30;

const waiting: Job[] = [];
let booked = false;
/** Something that is on show is waiting. */
let showing = false;
let fetching = 0;

export const now = (): number => performance.now();

/** As soon as the page has had its turn. A timer would add 4 ms to each on the web. */
const channel = typeof document === 'undefined' || typeof MessageChannel === 'undefined' ? null : new MessageChannel();
if (channel) channel.port1.onmessage = () => work();

function book() {
  if (booked || waiting.length === 0) return;
  booked = true;
  const later = waiting.every(({ rank }) => rank >= LATER);
  if (channel && !later) channel.port2.postMessage(null);
  else setTimeout(work, later ? GAP_MS : 0);
}

const first = () => waiting.reduce((best, job) => (job.rank < best.rank ? job : best));

function work() {
  booked = false;
  const began = now();
  while (waiting.length > 0) {
    const job = first();
    let over = true;
    try {
      over = job.step();
    } catch (error) {
      // One that cannot be done must not stop the rest.
      if (__DEV__) console.warn(error);
    }
    if (over) drop(job);
    if (job.rank >= LATER || now() - began >= SLICE_MS) break;
  }
  rest();
  book();
}

/** Whether anything on show is still being painted, or fetched. */
export const painting = (): boolean => showing;

/**
 * Do `work` once what is on show has come to rest: some time after now, and not
 * while anything is still being painted. For work nobody is waiting for, which
 * would otherwise be done in the middle of something they are. Returns the way
 * to call it off.
 */
export function whenStill(work: () => void, wait = 1200): () => void {
  let timer = setTimeout(function look() {
    if (!showing) return work();
    timer = setTimeout(look, wait / 2);
  }, wait);
  return () => clearTimeout(timer);
}

/** Nothing on show is waiting any more: say so. */
function rest() {
  if (!showing || fetching > 0 || waiting.some(({ rank }) => rank < LATER)) return;
  showing = false;
  moment('paint-idle');
}

/**
 * Something on show is on its way by another road than this queue (a picture
 * kept from last time being read, one just painted being unpacked): until it is
 * in, the painting is not finished.
 */
export function alongside<T>(work: Promise<T>): Promise<T> {
  fetching++;
  if (!showing) {
    showing = true;
    moment('paint-busy');
  }
  const over = () => {
    fetching--;
    rest();
  };
  work.then(over, over);
  return work;
}

export function enqueue(job: Job): void {
  if (!waiting.includes(job)) waiting.push(job);
  if (!showing && job.rank < LATER) {
    showing = true;
    moment('paint-busy');
  }
  book();
}

export function drop(job: Job): void {
  const at = waiting.indexOf(job);
  if (at >= 0) waiting.splice(at, 1);
}
