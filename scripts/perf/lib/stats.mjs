// Small sums. Everything in a results file is made with these.
export const round = (value, places = 1) => {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const by = 10 ** places;
  return Math.round(value * by) / by;
};

export function quantile(values, q) {
  const sorted = values.filter((value) => typeof value === 'number' && !Number.isNaN(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

export const median = (values) => quantile(values, 0.5);

/** One measure over several runs: the median is the figure, the rest says how far to trust it. */
export function summarise(values, places = 1) {
  const real = values.filter((value) => typeof value === 'number' && !Number.isNaN(value));
  if (real.length === 0) return { median: null, min: null, max: null, runs: values };
  return {
    median: round(median(real), places),
    min: round(Math.min(...real), places),
    max: round(Math.max(...real), places),
    runs: values.map((value) => (typeof value === 'number' ? round(value, places) : null)),
  };
}

/** Runs are objects with the same keys: summarise each key. */
export function summariseAll(runs, places = 1) {
  const keys = [...new Set(runs.flatMap((run) => Object.keys(run)))];
  return Object.fromEntries(
    keys
      .filter((key) => runs.some((run) => typeof run[key] === 'number'))
      .map((key) => [key, summarise(runs.map((run) => run[key]), places)]),
  );
}

/** Frame times in milliseconds → what the scrolling felt like. */
export function frameStats(deltas) {
  if (deltas.length === 0) return null;
  return {
    frames: deltas.length,
    median: round(quantile(deltas, 0.5)),
    p95: round(quantile(deltas, 0.95)),
    worst: round(Math.max(...deltas)),
    // A steady 60 Hz frame reads 16.6 to 16.8, so "over 16.7" is counted from 18.
    over16: deltas.filter((delta) => delta > 18).length,
    over33: deltas.filter((delta) => delta > 34).length,
  };
}

/** Long tasks → the longest, and the time over 50 ms in each added up ("total blocking time"). */
export function blocking(tasks) {
  return {
    longest: round(tasks.reduce((most, [, duration]) => Math.max(most, duration), 0)),
    blocked: round(tasks.reduce((sum, [, duration]) => sum + Math.max(0, duration - 50), 0)),
    tasks: tasks.length,
  };
}
