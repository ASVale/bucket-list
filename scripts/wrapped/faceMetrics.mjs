#!/usr/bin/env node
// Reads the font files the lap of honour is set in and writes how wide each
// character is, and where the baseline sits, to src/ui/wrapped/lap/metrics.ts;
// and the same for the things on the calendar, to src/ui/calendar/art/metrics.ts.
// Cards use it to fit words of any length without measuring anything on the
// device. Run it again after adding a face to FACES or CALENDAR:
//
//   node scripts/wrapped/faceMetrics.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The key in `font` (src/theme/fonts.ts), then the package and file under @expo-google-fonts. */
const FACES = {
  BarlowCondensed_600SemiBold: 'barlow-condensed/600SemiBold',
  BarlowCondensed_700Bold: 'barlow-condensed/700Bold',
  ArchivoNarrow_500Medium: 'archivo-narrow/500Medium',
  ArchivoNarrow_700Bold: 'archivo-narrow/700Bold',
  YesevaOne_400Regular: 'yeseva-one/400Regular',
  PlayfairDisplay_700Bold_Italic: 'playfair-display/700Bold_Italic',
  Caveat_600SemiBold: 'caveat/600SemiBold',
  Caveat_700Bold: 'caveat/700Bold',
  JetBrainsMono_400Regular: 'jetbrains-mono/400Regular',
  JetBrainsMono_500Medium: 'jetbrains-mono/500Medium',
  Cinzel_500Medium: 'cinzel/500Medium',
  Cinzel_700Bold: 'cinzel/700Bold',
  Fraunces_700Bold: 'fraunces/700Bold',
  Fraunces_600SemiBold_Italic: 'fraunces/600SemiBold_Italic',
  OldStandardTT_700Bold: 'old-standard-tt/700Bold',
  LibreBaskerville_400Regular_Italic: 'libre-baskerville/400Regular_Italic',
  Inter_600SemiBold: 'inter/600SemiBold',
  IMFellEnglish_400Regular_Italic: 'im-fell-english/400Regular_Italic',
  IMFellEnglishSC_400Regular: 'im-fell-english-sc/400Regular',
  Anton_400Regular: 'anton/400Regular',
};

/** On the calendar's own things. A file of their own, so that neither screen brings the other's. */
const CALENDAR = {
  BarlowCondensed_700Bold: 'barlow-condensed/700Bold',
  Jost_700Bold: 'jost/700Bold',
  Caveat_700Bold: 'caveat/700Bold',
  Fraunces_600SemiBold_Italic: 'fraunces/600SemiBold_Italic',
  DMSerifDisplay_400Regular: 'dm-serif-display/400Regular',
  PermanentMarker_400Regular: 'permanent-marker/400Regular',
  IMFellEnglishSC_400Regular: 'im-fell-english-sc/400Regular',
  Anton_400Regular: 'anton/400Regular',
  YesevaOne_400Regular: 'yeseva-one/400Regular',
};

/** Printable ASCII, then the few marks the app's own words use. */
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '’‘“”–—·…éèüöñç£°';

function read(file) {
  const b = readFileSync(file);
  const tables = {};
  for (let i = 0, n = b.readUInt16BE(4); i < n; i++) {
    const at = 12 + i * 16;
    tables[b.toString('latin1', at, at + 4)] = b.readUInt32BE(at + 8);
  }
  const unitsPerEm = b.readUInt16BE(tables.head + 18);
  const ascent = b.readInt16BE(tables.hhea + 4);
  const descent = -b.readInt16BE(tables.hhea + 6);
  const metrics = b.readUInt16BE(tables.hhea + 34);
  const advance = (glyph) => b.readUInt16BE(tables.hmtx + Math.min(glyph, metrics - 1) * 4);

  // The Unicode cmap: format 12 if there is one, else format 4.
  const cmap = tables.cmap;
  let sub4 = 0;
  let sub12 = 0;
  for (let i = 0, n = b.readUInt16BE(cmap + 2); i < n; i++) {
    const at = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = b.readUInt16BE(at);
    if (format === 4) sub4 = at;
    if (format === 12) sub12 = at;
  }
  const glyphOf = (code) => {
    if (sub12) {
      for (let i = 0, n = b.readUInt32BE(sub12 + 12); i < n; i++) {
        const at = sub12 + 16 + i * 12;
        const [start, end, first] = [b.readUInt32BE(at), b.readUInt32BE(at + 4), b.readUInt32BE(at + 8)];
        if (code >= start && code <= end) return first + code - start;
      }
      return 0;
    }
    const segs = b.readUInt16BE(sub4 + 6) / 2;
    const [ends, starts, deltas, offsets] = [sub4 + 14, sub4 + 16 + segs * 2, sub4 + 16 + segs * 4, sub4 + 16 + segs * 6];
    for (let i = 0; i < segs; i++) {
      const [end, start] = [b.readUInt16BE(ends + i * 2), b.readUInt16BE(starts + i * 2)];
      if (code > end) continue;
      if (code < start) return 0;
      const offset = b.readUInt16BE(offsets + i * 2);
      if (offset === 0) return (code + b.readInt16BE(deltas + i * 2)) & 0xffff;
      const glyph = b.readUInt16BE(offsets + i * 2 + offset + (code - start) * 2);
      return glyph === 0 ? 0 : (glyph + b.readInt16BE(deltas + i * 2)) & 0xffff;
    }
    return 0;
  };
  const widths = [...CHARS].map((ch) => Math.round((advance(glyphOf(ch.codePointAt(0))) / unitsPerEm) * 1000));
  return { ascent: +(ascent / unitsPerEm).toFixed(3), descent: +(descent / unitsPerEm).toFixed(3), widths };
}

for (const [faces, to] of [[FACES, 'src/ui/wrapped/lap/metrics.ts'], [CALENDAR, 'src/ui/calendar/art/metrics.ts']]) {
  const lines = Object.entries(faces).map(([name, where]) => {
    const { ascent, descent, widths } = read(path.join(root, 'node_modules/@expo-google-fonts', where, `${name}.ttf`));
    return `  ${name}: { ascent: ${ascent}, descent: ${descent}, widths: [${widths.join(',')}] },`;
  });
  writeFileSync(
    path.join(root, to),
    `// Written by scripts/wrapped/faceMetrics.mjs from the font files. Do not edit by hand.
// For each face: how far the top and bottom of a line are from the baseline (in
// ems), and the width of each character of CHARS (in thousandths of an em).
export const CHARS = ${JSON.stringify(CHARS)};

export const FACE_METRICS: Record<string, { ascent: number; descent: number; widths: readonly number[] }> = {
${lines.join('\n')}
};
`,
  );
  console.log(`wrote metrics for ${lines.length} faces to ${to}`);
}
