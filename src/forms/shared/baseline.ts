/**
 * For measuring only. `node scripts/perf/export.mjs <label> --baseline` builds
 * the app with the speed-ups of 30 December 2026 left out (sheets painted by
 * the graphics card, artwork kept between visits, the back of a list built
 * ahead, the sheets and typefaces fetched early), so that "before" and "after"
 * can be exported from the same code at the same moment and measured side by
 * side. Never set in anything shipped; when it is not set this is `false` at
 * build time and what it guards is simply there.
 */
export const BASELINE = process.env.EXPO_PUBLIC_PERF_BASELINE === '1';

/**
 * One later speed-up left out by name, to measure it on its own:
 * `node scripts/perf/export.mjs <label> --without img,warm`. The names are
 * beside what they guard. Empty, and so always `false`, in anything shipped.
 */
const LEFT_OUT = (process.env.EXPO_PUBLIC_PERF_WITHOUT ?? '').split(',');
export const without = (name: string): boolean => BASELINE || LEFT_OUT.includes(name);
