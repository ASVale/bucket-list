import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { SheetImage } from '../shared/SheetImage';
import { useCabinet } from './cabinet';
import { dymoSheet } from './draw/furniture';
import { canWrite } from './draw/writing';

/** Longest line that is punched before it is cut off with dots. */
function punched(text: string, most: number, lines: number): string[] {
  const words = text.toUpperCase().trim().split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const word of words) {
    const longer = line ? `${line} ${word}` : word;
    if (line && longer.length > most) {
      out.push(line);
      line = word;
    } else line = longer;
  }
  out.push(line);
  const cut = (one: string) => (one.length > most ? `${one.slice(0, Math.max(1, most - 1)).trimEnd()}…` : one);
  if (out.length <= lines) return out.map(cut);
  return [...out.slice(0, lines - 1), `${out.slice(lines - 1).join(' ')}…`].map(cut);
}

/** The size a label comes out: every letter takes the same room, as on the real thing. */
export function dymoSize(text: string, size: number, room: number, lines = 1) {
  const pitch = size * 0.86;
  const rows = punched(text, Math.max(3, Math.floor(room / pitch) - 1), lines).map((one) => ({ text: one, pitch, size, w: Math.round((one.length + 1) * pitch) }));
  const h = Math.round(size * 1.78);
  return { rows, h, w: Math.max(...rows.map((row) => row.w)), tall: h * rows.length };
}

/** As big as was wanted times `grown`, or as near to it as says as much as the usual size does. */
export function dymoGrown(text: string, usual: number, room: number, lines: number, grown: number): number {
  const says = (size: number) => dymoSize(text, size, room, lines).rows.map((row) => row.text).join(' ');
  for (let size = usual * grown; size > usual; size -= 0.5) if (!says(size).includes('…')) return size;
  return usual;
}

/** A strip of embossed label tape. What it says is read out by whatever it is stuck on. */
export const Dymo = memo(function Dymo({ text, colour, size, room, lines, tilt = 0 }: {
  text: string;
  colour: string;
  size: number;
  /** The most it may take across. */
  room: number;
  lines?: number;
  tilt?: number;
}) {
  const { faces } = useCabinet();
  const { rows, h, w, tall } = dymoSize(text, size, room, lines);
  const known = faces !== null && canWrite(faces.print, rows.map((row) => row.text).join(''));
  return (
    <View aria-hidden pointerEvents="none" style={{ width: w, height: tall, transform: [{ rotate: `${tilt}deg` }] }}>
      {known ? (
        <SheetImage sheet={dymoSheet(rows, h, colour, faces, text)} />
      ) : (
        rows.map((row, at) => (
          // Letters the label maker has no wheel for are written on the strip.
          <View key={at} style={[styles.strip, { height: h, width: row.w, backgroundColor: colour }]}>
            {faces ? <Text allowFontScaling={false} numberOfLines={1} style={[styles.word, { fontSize: size, lineHeight: h }]}>{row.text}</Text> : null}
          </View>
        ))
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { paddingHorizontal: 6 },
  word: { fontFamily: font.archivo.bold, color: '#F6F4EE', letterSpacing: 1.2 },
});
