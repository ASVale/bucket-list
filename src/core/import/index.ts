/**
 * Spreadsheets in and out. Reading is in steps that can each be shown:
 * bytes → `readFile` → workbook → `planFor` → what each column is →
 * `buildRows` → what will come in and what will not → `admit` → the list.
 * Everything happens on the device; README.md has the guards.
 */
export * from './admit';
export * from './build';
export * from './limits';
export * from './plan';
export * from './problem';
export * from './read';
export * from './sheet';
export * from './slices';
export * from './suggest';
export { IGNORE, OFFERED, targetById, TARGETS, type RowDraft, type Target } from './targets';
export { bandOf, readDate, readDone, readRating, type Scale } from './values';
export * from './write';
