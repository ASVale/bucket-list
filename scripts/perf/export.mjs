#!/usr/bin/env node
// Makes the production web build that measure.mjs measures, in dist/perf/<label>
// (git-ignored). The same command a release would use (`npx expo export
// --platform web`), with one switch on: EXPO_PUBLIC_PERF_PAGES=1 leaves the
// /dev/<formId> fixture pages in, so that 200-item lists can be scrolled.
//
//   node scripts/perf/export.mjs <label> [--source-maps] [--baseline] [--without img,warm]
//
// With --baseline the speed-ups of 30 December 2026 are left out
// (src/forms/shared/baseline.ts): the "before" to measure an "after" against,
// from the same code.
//
// With --without, the later speed-ups named are left out one by one (the names
// are in the code beside what they guard: `without('img')`).
//
// With --source-maps, profile.mjs can name the file and function time went to.
//
// It does not touch the dev server on port 8081. About a minute.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';

const label = process.argv[2];
if (!label || !/^[a-z0-9][a-z0-9-]*$/i.test(label)) {
  console.error('usage: node scripts/perf/export.mjs <label>   (letters, digits and dashes)');
  process.exit(2);
}
const out = path.join('dist', 'perf', label);
rmSync(out, { recursive: true, force: true });
// One string for the shell (the label has been checked above): `npx` is a script on Windows.
const more = process.argv.includes('--source-maps') ? ' --source-maps' : '';
const leftOut = process.argv.includes('--without') ? (process.argv[process.argv.indexOf('--without') + 1] ?? '') : '';
const done = spawnSync(`npx expo export --platform web --output-dir "${out}"${more}`, {
  stdio: ['ignore', 'ignore', 'inherit'],
  shell: true,
  env: { ...process.env, EXPO_PUBLIC_PERF_PAGES: '1', EXPO_PUBLIC_PERF_BASELINE: process.argv.includes('--baseline') ? '1' : '', EXPO_PUBLIC_PERF_WITHOUT: leftOut, CI: '1' },
});
if (done.status !== 0) {
  console.error(`the export failed (${done.status})`);
  process.exit(done.status ?? 1);
}
console.log(`exported to ${out}`);
