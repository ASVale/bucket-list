import { LinearGradient } from 'expo-linear-gradient';
import { memo, useId, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import type { ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { Grain } from '../../shared/Grain';
import { bindingOf, type Binding } from '../binding';
import { contrast, mix, readable } from '../palette';
import { runOf } from '../seed';
import { setType, widthOf, type Face, type SetType } from '../typeset';
import { Lettering } from './Lettering';
import { Motif, type MotifColours } from './Motif';
import { flower } from './ornament';
import { paperFor } from './patterns';
import { disc, leaf } from './shapes';

/** What a cover is set in: its size, and how much of its foot is behind something (the paper band). */
interface Sheet {
  w: number;
  h: number;
  /** The lowest that anything to be read may go. */
  safe: number;
  title: string;
  author: string;
  b: Binding;
}

/**
 * The front of a book, designed from its title and its author. Everything is
 * measured in hundredths of its width, so that it is the same cover in the hand
 * and on the ledge.
 */
export const Cover = memo(function Cover({ item, width, height, foot = 0 }: {
  item: ItemView;
  width: number;
  height: number;
  foot?: number;
}) {
  const b = bindingOf(item);
  const art = useArtwork(item);
  const sheet: Sheet = { w: width, h: height, safe: height - foot, title: item.title, author: item.subtitle ?? '', b };
  const u = width / 100;
  return (
    <View style={[styles.cover, { width, height, borderTopRightRadius: u * (b.hard ? 0.8 : 1.8), borderBottomRightRadius: u * (b.hard ? 0.8 : 1.2), backgroundColor: b.cloth }]}>
      {art ? (
        <Plate {...sheet}>{(side) => (art === 'waiting' ? null : <Art art={art} width={side} height={side} />)}</Plate>
      ) : (
        <Drawn {...sheet} />
      )}
      <Grain opacity={0.17} frequency={0.85} />
      <Wear w={width} h={height} b={b} />
    </View>
  );
});

function Drawn(sheet: Sheet) {
  switch (sheet.b.design) {
    case 'cutout': return <Cutout {...sheet} />;
    case 'poster': return <Poster {...sheet} />;
    case 'boards': return <Boards {...sheet} />;
    case 'press': return <Press {...sheet} />;
    case 'initial': return <Initial {...sheet} />;
    case 'field': return <Field {...sheet} />;
    case 'blocks': return <Blocks {...sheet} />;
  }
}

const cased = (text: string, caps: boolean) => (caps ? text.toUpperCase() : text);

/** The author, small and well spaced. */
function byline(author: string, width: number, size: number, face: Face = 'jostSemi', caps = true): SetType {
  return setType(cased(author, caps), face, { width, height: size * 2.6, lines: 2, max: size, min: size * 0.72, track: caps ? 0.12 : 0.01, lead: 1.25 });
}

/** Two flat colours that can be told apart on this ground. */
function tones(b: Binding, ground: string): MotifColours {
  const able = [b.accent, b.second, b.cloth, b.pale].filter((one) => contrast(one, ground) > 1.45);
  const [a = b.ink, second = b.pale, third = mix(a, ground, 0.45)] = able;
  const deep = contrast(b.deep, ground) > 1.5 ? b.deep : mix(b.pale, ground, 0.12);
  return { ground, a, b: second, c: third, deep };
}

function Cutout({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.deep, ground) : b.ink;
  const wide = w - u * 20;
  const set = setType(cased(title, b.caps), b.face, { width: wide, height: safe * 0.36, lines: 4, max: u * 17, min: u * 6.4, lead: 1.02, track: b.track });
  const by = byline(author, wide, u * 4.1);
  const top = u * 10;
  const under = top + set.height + u * 3.4;
  const from = under + by.height;
  const room = safe - from;
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        <Motif
          id={b.motif ?? 'sun'} title={title} x={w * 0.53} y={from + room * 0.53} r={Math.min(w * 0.36, room * 0.46)}
          width={w} bottom={h + 2} colours={tones(b, ground)} seed={b.seed}
        />
      </Svg>
      <Lettering set={set} face={b.face} colour={ink} x={u * 11} y={top} width={wide} />
      <Lettering set={by} face="jostSemi" colour={ink} x={u * 11.4} y={under} width={wide} />
    </>
  );
}

/** Little words go on a line of their own between rules, as on a playbill. */
const LITTLE = new Set(['the', 'a', 'an', 'of', 'and', 'to', 'in', 'on', 'is', 'for', 'at', 'by', 'or', 'from', 'with', 'my', '&']);

interface BillRow { text: string; little: boolean; size: number; gap: number }

function playbill(title: string, face: Face, u: number, wide: number, tall: number): BillRow[] {
  const gap = u * 2.6;
  const out: BillRow[] = [];
  for (const word of title.trim().split(/\s+/)) {
    const little = LITTLE.has(word.toLowerCase());
    const last = out[out.length - 1];
    const text = word.toUpperCase();
    // Short words share a line, or a book of six words would be six lines high.
    if (last && (last.little ? little : !little && last.text.length + text.length < 8)) last.text += ` ${text}`;
    else out.push({ text, little, size: 0, gap });
  }
  for (const row of out) row.size = row.little ? u * 6.6 : Math.min(u * 46, wide / Math.max(0.01, widthOf(row.text, face, 1, 0.005)));
  // One long word alone is printed again and again down the sheet.
  if (out.length === 1 && out[0].size < u * 34) {
    const again = Math.max(2, Math.min(6, Math.floor(tall / (out[0].size * 0.9 + gap))));
    while (out.length < again) out.push({ ...out[0] });
  }
  const used = out.reduce((sum, row) => sum + row.size * (row.little ? 1.05 : 0.9) + gap, 0);
  const share = Math.min(1, tall / used);
  return out.map((row) => ({ ...row, size: row.size * share, gap: gap * share }));
}

function Poster({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.cloth, ground, 3.2) : b.ink;
  const second = contrast(b.accent, ground) > 2.2 ? b.accent : readable(b.second, ground, 2.4);
  const [left, wide] = [u * 10, w - u * 18];
  const by = byline(author, wide, u * 4.6);
  const tall = safe - u * 24 - by.height;
  const rows = useMemo(() => playbill(title, b.face, u, wide, tall), [title, b.face, u, wide, tall]);
  const repeated = rows.length > 1 && rows.every((row) => row.text === rows[0].text && !row.little);
  const chosen = b.seed % rows.length;
  // A short title leaves room for one thing to look at.
  const used = rows.reduce((sum, row) => sum + row.size * (row.little ? 1.05 : 0.9) + row.gap, 0);
  const spare = tall - used;
  let y = u * 10;
  const lines: ReactNode[] = [];
  const rules: ReactNode[] = [];
  rows.forEach((row, at) => {
    const across = widthOf(row.text, b.face, row.size, 0.005);
    const own = row.size * (row.little ? 1.05 : 0.9);
    const set: SetType = { lines: [row.text], size: row.size, lead: own / row.size, track: 0.005, width: across, height: own, cut: false };
    const colour = at === chosen || row.little ? second : repeated ? mix(ink, ground, at * (0.62 / rows.length)) : ink;
    lines.push(<Lettering key={at} set={set} face={b.face} colour={colour} x={left} y={y} width={wide} />);
    if (row.little && across < wide * 0.8) {
      const [from, mid] = [left + across + u * 3, y + own / 2];
      rules.push(<Path key={at} d={`M${from} ${mid - u * 0.9}H${left + wide}M${from} ${mid + u * 0.9}H${left + wide}`} stroke={second} strokeWidth={u * 0.7} />);
    }
    y += own + row.gap;
  });
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        {rules}
        {spare > u * 34 ? (
          <Motif
            id={b.motif ?? 'pair'} title={title} x={w * 0.53} y={u * 11 + used + spare / 2} r={Math.min(w * 0.38, spare * 0.44)}
            width={0} bottom={u * 10 + used + spare} colours={tones(b, ground)} seed={b.seed}
          />
        ) : null}
        <Rect x={left} y={safe - u * 9 - by.height} width={u * 14} height={u * 2} fill={second} />
      </Svg>
      {/* Said once, however often it is printed. */}
      <View aria-hidden={repeated} importantForAccessibility={repeated ? 'no-hide-descendants' : 'auto'} pointerEvents="none" style={StyleSheet.absoluteFill}>{lines}</View>
      <Lettering set={by} face="jostSemi" colour={ink} x={left} y={safe - u * 4.6 - by.height} width={wide} />
    </>
  );
}

function Boards({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const one = b.onPaper ? b.cloth : mix(b.accent, b.cloth, 0.2);
  const two = b.onPaper ? (contrast(b.accent, ground) > 1.6 ? b.accent : b.deep) : b.second;
  const paper = useMemo(() => paperFor(b.seed >>> 5, w, h, u * (12 + (b.seed % 5)), runOf(b.seed)), [b.seed, w, h, u]);
  const label = { w: w * 0.66, x: w * 0.19 };
  const inner = label.w - u * 13;
  const set = setType(cased(title, b.caps), b.face, { width: inner, height: safe * 0.4, lines: 5, max: u * (b.caps ? 9 : 11.4), min: u * 5, lead: 1.14, track: b.track });
  const by = setType(author, 'baskerville', { width: inner, height: u * 14, lines: 2, max: u * 4.8, min: u * 3.6, lead: 1.25 });
  const tall = Math.min(safe * 0.8, set.height + by.height + u * 27);
  const y = Math.max(u * 8, safe * 0.46 - tall / 2);
  const start = y + (tall - set.height - by.height - u * 9) / 2;
  // A label with bites taken out of its corners.
  const cornered = (inset: number, c: number) => {
    const [l, t, r, m] = [label.x + inset, y + inset, label.x + label.w - inset, y + tall - inset];
    return `M${l + c} ${t}H${r - c}Q${r - c} ${t + c} ${r} ${t + c}V${m - c}Q${r - c} ${m - c} ${r - c} ${m}H${l + c}Q${l + c} ${m - c} ${l} ${m - c}V${t + c}Q${l + c} ${t + c} ${l + c} ${t}Z`;
  };
  const print = readable(mix(b.cloth, '#1A120B', 0.35), '#F4EBD5');
  const mid = label.x + label.w / 2;
  const rule = start + set.height + u * 4.6;
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        <Path d={paper.line[0]} stroke={one} strokeWidth={u * 0.75} fill="none" />
        <Path d={paper.line[1]} stroke={two} strokeWidth={u * 0.75} fill="none" />
        <Path d={paper.fill[0]} fill={one} />
        <Path d={paper.fill[1]} fill={two} />
        <Path d={cornered(-u * 0.5, u * 3)} fill="#120C06" opacity={0.28} transform={`translate(${u * 0.5} ${u * 0.9})`} />
        <Path d={cornered(0, u * 3)} fill="#F4EBD5" />
        <Path d={cornered(u * 2, u * 2.6)} fill="none" stroke={print} strokeWidth={u * 0.75} />
        <Path d={cornered(u * 3.6, u * 2.2)} fill="none" stroke={print} strokeWidth={u * 0.28} />
        <Path d={`M${mid - u * 9} ${rule}H${mid - u * 2.4}M${mid + u * 2.4} ${rule}H${mid + u * 9}`} stroke={print} strokeWidth={u * 0.35} />
        <Path d={`M${mid} ${rule - u * 1.3}l${u * 1.3} ${u * 1.3}l${-u * 1.3} ${u * 1.3}l${-u * 1.3} ${-u * 1.3}Z`} fill={print} />
      </Svg>
      <Lettering set={set} face={b.face} colour={print} x={label.x + u * 6.5} y={start} width={inner} align="center" />
      <Lettering set={by} face="baskerville" colour={print} x={label.x + u * 6.5} y={start + set.height + u * 9} width={inner} align="center" />
    </>
  );
}

function Press({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.cloth, ground) : b.ink;
  const second = contrast(b.accent, ground) > 2.4 ? b.accent : ink;
  const [l, t, r, m] = [u * 9, u * 6, w - u * 6, safe - u * 5];
  const wide = r - l - u * 16;
  const mid = (l + r) / 2;
  const set = setType(cased(title, b.caps), b.face, { width: wide, height: (m - t) * 0.42, lines: 5, max: u * (b.caps ? 11 : 13), min: u * 5.4, lead: b.caps ? 1.16 : 1.12, track: b.track });
  const by = byline(author, wide, u * 4.1, 'jostMedium');
  const top = t + u * 11;
  const [from, to] = [top + set.height + u * 3, m - by.height - u * 9];
  const size = Math.min(u * 21, (to - from) * 0.42);
  const y = (from + to) / 2;
  const corner = (x: number, cy: number, sx: number, sy: number) => leaf(x, cy, u * 7, (Math.atan2(sy, sx) * 180) / Math.PI, 0.3)
    + leaf(x, cy, u * 5, sx > 0 ? 8 * sy : 180 - 8 * sy, 0.22) + leaf(x, cy, u * 5, sy * 90 - 8 * sx * sy, 0.22);
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        <Path d={`M${l} ${t}H${r}V${m}H${l}Z`} fill="none" stroke={ink} strokeWidth={u * 1.1} />
        <Path d={`M${l + u * 2.4} ${t + u * 2.4}H${r - u * 2.4}V${m - u * 2.4}H${l + u * 2.4}Z`} fill="none" stroke={ink} strokeWidth={u * 0.35} />
        {[[l, t, 1, 1], [r, t, -1, 1], [l, m, 1, -1], [r, m, -1, -1]].map(([x, cy, sx, sy], at) => (
          <Path key={at} d={corner(x + sx * u * 3.8, cy + sy * u * 3.8, sx, sy)} fill={second} />
        ))}
        {size > u * 6 ? (
          <G>
            <Path d={flower(mid, y, size, b.seed)} fill={second} />
            <Path d={`M${l + u * 9} ${y}H${mid - size * 1.25}M${mid + size * 1.25} ${y}H${r - u * 9}`} stroke={ink} strokeWidth={u * 0.35} />
            <Path d={disc(mid - size * 1.25, y, u * 0.8) + disc(mid + size * 1.25, y, u * 0.8)} fill={ink} />
          </G>
        ) : null}
      </Svg>
      <Lettering set={set} face={b.face} colour={ink} x={l + u * 8} y={top} width={wide} align="center" />
      <Lettering set={by} face="jostMedium" colour={ink} x={l + u * 8} y={m - by.height - u * 6} width={wide} align="center" />
    </>
  );
}

function Initial({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.cloth, ground) : b.ink;
  const word = title.split(/\s+/).find((one) => !LITTLE.has(one.toLowerCase())) ?? title;
  const letter = word.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?';
  const wide = w - u * 20;
  const set = setType(title, b.face, { width: wide, height: safe * 0.26, lines: 3, max: u * 11, min: u * 5.6, lead: 1.08 });
  const by = byline(author, wide, u * 4.2);
  const top = u * 9;
  const from = top + set.height + by.height + u * 6;
  const size = Math.min((safe - from) / 0.78, (w * 0.8) / Math.max(0.3, widthOf(letter, b.face, 1)));
  const second = contrast(b.accent, ground) > 1.8 ? b.accent : b.second;
  const big: SetType = { lines: [letter], size, lead: 1.4, track: 0, width: 0, height: size * 1.4, cut: false };
  const y = from + (safe - from) / 2 - size * 0.7;
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        <Path d={`M${u * 10} ${from - u * 1.6}H${w - u * 8}`} stroke={ink} strokeWidth={u * 0.4} />
      </Svg>
      <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={StyleSheet.absoluteFill}>
        {/* Printed twice, the second time not quite in register. */}
        <Lettering set={big} face={b.face} colour={mix(second, ground, 0.62)} x={u * 11.4} y={y + u * 2.4} width={w} />
        <Lettering set={big} face={b.face} colour={second} x={u * 8.5} y={y} width={w} />
      </View>
      <Lettering set={set} face={b.face} colour={ink} x={u * 10} y={top} width={wide} />
      <Lettering set={by} face="jostSemi" colour={ink} x={u * 10.4} y={top + set.height + u * 1.6} width={wide} />
    </>
  );
}

function Field({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.deep, ground) : b.ink;
  const wide = w - u * 20;
  const set = setType(title, b.face, { width: wide, height: safe * 0.34, lines: 4, max: u * 13, min: u * 6, lead: 1.04, track: b.track });
  const by = byline(author, wide, u * 5, 'jostMedium', false);
  const top = u * 9;
  const from = top + set.height + by.height + u * 9;
  const { a, b: other } = tones(b, ground);
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [dots, few] = useMemo(() => {
    const run = runOf(b.seed);
    const kind = b.seed % 3;
    if (kind === 1) {
      // Rings let go from one point, thick and thin, off the edge of the sheet.
      const [cx, cy] = [w * (0.3 + run() * 0.5), from + (safe - from) * (0.35 + run() * 0.4)];
      let d = '';
      for (let r = u * 6, at = 0; r < w * 1.5; at++) {
        const fat = u * (1.2 + 3.4 * (0.5 + 0.5 * Math.cos(at * 0.7)));
        d += `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0ZM${cx - r + fat} ${cy}a${r - fat} ${r - fat} 0 1 1 ${(r - fat) * 2} 0a${r - fat} ${r - fat} 0 1 1 ${-(r - fat) * 2} 0Z`;
        r += u * 7.2;
      }
      return [d, disc(cx, cy, u * 4)];
    }
    if (kind === 2) {
      // Strips of paper, each cut where the last one left off.
      const [low, long, shift] = [u * 13.6, w - u * 24, run() * 6];
      let [d, one] = ['', ''];
      const pick = 3 + Math.floor(run() * 5);
      for (let y = from, at = 0; y < h; y += u * 6.4, at++) {
        const middle = low + long * (0.5 + 0.34 * Math.sin(at * 0.55 + shift));
        const strip = (x0: number, x1: number) => `M${x0} ${y}L${x1} ${y + (run() - 0.5) * u * 0.6}V${y + u * 4.2}L${x0} ${y + u * 4.2}Z`;
        if (at === pick) one += strip(low, middle - u * 1.4) + strip(middle + u * 1.4, low + long);
        else d += strip(low, middle - u * 1.4) + strip(middle + u * 1.4, low + long);
      }
      return [d, one];
    }
    const step = u * 7.6;
    const [cx, cy, wave, ring] = [w * (0.2 + run() * 0.6), from + (safe - from) * (0.25 + run() * 0.5), u * (15 + run() * 15), run() < 0.5];
    let [plain, marked, count] = ['', '', 0];
    const chosen = Math.floor(run() * 40) + 12;
    for (let y = from + step / 2; y < h + step; y += step) {
      for (let x = u * 13.6; x < w - u * 5; x += step) {
        const far = ring ? Math.hypot(x - cx, y - cy) : Math.abs((x - cx) * 0.6 + (y - cy) * 0.8);
        if (++count === chosen) marked += disc(x, y, step * 0.46);
        else plain += disc(x, y, step * (0.09 + 0.37 * (0.5 + 0.5 * Math.cos((far / wave) * Math.PI))));
      }
    }
    return [plain, marked];
  }, [b.seed, u, w, h, from, safe]);
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        <G clipPath={`url(#${clip})`}><Path d={dots} fill={a} /></G>
        <Path d={few} fill={contrast(other, a) > 1.3 ? other : ink} />
        <Defs><ClipPath id={clip}><Rect x={u * 6} y={from - u * 1} width={w} height={h} /></ClipPath></Defs>
      </Svg>
      <Lettering set={set} face={b.face} colour={ink} x={u * 10} y={top} width={wide} />
      <Lettering set={by} face="jostMedium" colour={ink} x={u * 10.4} y={top + set.height + u * 2.4} width={wide} />
    </>
  );
}

/** A quarter of a circle in a square tile, about its corner `q` (clockwise from the top left). */
function quarter(x: number, y: number, s: number, q: number): string {
  const corners = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const [at, from, to] = [corners[q], corners[(q + 1) % 4], corners[(q + 3) % 4]];
  return `M${at[0]} ${at[1]}L${from[0]} ${from[1]}A${s} ${s} 0 0 1 ${to[0]} ${to[1]}Z`;
}

function tilesOf(b: Binding, w: number, h: number, safe: number, panel: number): { d: string; fill: string }[] {
  const run = runOf(b.seed ^ 77);
  const s = w / 4;
  const colours = [b.accent, b.second, b.pale, b.deep, b.cloth];
  const out: { d: string; fill: string }[] = [];
  // From the foot of what can be seen, so that no row is cut across by the band.
  const rows = Math.max(1, Math.floor((safe - panel) / s + 0.25));
  let last = -1;
  for (let y = Math.max(panel, safe - rows * s); y < h; y += s) {
    for (let col = 0; col < 4; col++) {
      const x = col * s;
      let under = Math.floor(run() * colours.length);
      if (under === last) under = (under + 1) % colours.length;
      last = under;
      const apart = colours.filter((one) => contrast(one, colours[under]) > 1.5);
      const over = apart[Math.floor(run() * apart.length)] ?? b.pale;
      out.push({ d: `M${x} ${y}h${s + 0.5}v${s + 0.5}h${-s - 0.5}Z`, fill: colours[under] });
      const [kind, turn] = [Math.floor(run() * 6), Math.floor(run() * 4)];
      if (kind === 0) out.push({ d: disc(x + s / 2, y + s / 2, s * 0.34), fill: over });
      else if (kind === 1) {
        // A leaf: where two quarter circles cross.
        const [p, q] = turn % 2 ? [[x, y], [x + s, y + s]] : [[x + s, y], [x, y + s]];
        out.push({ d: `M${p[0]} ${p[1]}A${s} ${s} 0 0 1 ${q[0]} ${q[1]}A${s} ${s} 0 0 1 ${p[0]} ${p[1]}Z`, fill: over });
      } else out.push({ d: quarter(x, y, s, turn), fill: over });
    }
  }
  return out;
}

function Blocks({ w, h, safe, title, author, b }: Sheet) {
  const u = w / 100;
  const wide = w - u * 20;
  const set = setType(cased(title, b.caps), b.face, { width: wide, height: safe * 0.34, lines: 4, max: u * (b.caps ? 9 : 14), min: u * 6, lead: b.caps ? 1.14 : 1.02, track: b.track });
  const by = byline(author, wide, u * 4.2);
  const panel = u * 15 + set.height + by.height;
  const ground = b.onPaper ? b.pale : b.cloth;
  const ink = b.onPaper ? readable(b.deep, ground) : b.ink;
  const tiles = useMemo(() => tilesOf(b, w, h, safe, panel), [b, w, h, safe, panel]);
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={ground} />
        {tiles.map(({ d, fill }, at) => <Path key={at} d={d} fill={fill} />)}
      </Svg>
      <Lettering set={set} face={b.face} colour={ink} x={u * 10} y={u * 9} width={wide} />
      <Lettering set={by} face="jostSemi" colour={ink} x={u * 10.4} y={u * 9 + set.height + u * 2} width={wide} />
    </>
  );
}

/** With the person's own picture: a plate tipped on to plain cloth, the title under it. */
function Plate({ w, h, safe, title, author, b, children }: Sheet & { children(side: number): ReactNode }) {
  const u = w / 100;
  const wide = w - u * 20;
  const set = setType(title, 'playfair', { width: wide, height: safe * 0.24, lines: 3, max: u * 10, min: u * 5.6, lead: 1.08 });
  const by = byline(author, wide, u * 4.2);
  const side = Math.max(u * 30, Math.min(w - u * 22, safe - set.height - by.height - u * 21));
  const [x, y] = [(w + u * 3 - side) / 2, u * 9];
  return (
    <>
      <Svg width={w} height={h} style={styles.all}>
        <Rect width={w} height={h} fill={b.cloth} />
        <Path d={`M${x - u * 2.4} ${y - u * 2.4}H${x + side + u * 2.4}V${y + side + u * 2.4}H${x - u * 2.4}Z`} fill="none" stroke={b.ink} strokeWidth={u * 0.5} />
        <Rect x={x} y={y} width={side} height={side} fill={mix(b.pale, b.cloth, 0.3)} />
      </Svg>
      <View style={{ position: 'absolute', left: x, top: y, width: side, height: side, overflow: 'hidden' }}>{children(side)}</View>
      <Lettering set={set} face="playfair" colour={b.ink} x={u * 11.5} y={y + side + u * 5} width={wide} align="center" />
      <Lettering set={by} face="jostSemi" colour={b.ink} x={u * 11.5} y={y + side + u * 7.5 + set.height} width={wide} align="center" />
    </>
  );
}

/** The hinge, the light across it, and the corners that have been in a bag. */
function Wear({ w, h, b }: { w: number; h: number; b: Binding }) {
  const u = w / 100;
  const run = runOf(b.seed ^ 0x99);
  const nick = (x: number, y: number, dx: number, dy: number) => {
    const [a, c] = [u * (1.2 + run() * 2.4), u * (1.2 + run() * 2.4)];
    return `M${x} ${y}l${dx * a} 0L${x + dx * a * 0.4} ${y + dy * c * 0.5}L${x} ${y + dy * c}Z`;
  };
  const crease = `M${w - u * (12 + run() * 8)} 0q${u * 3} ${u * (6 + run() * 6)} ${u * 22} ${u * (10 + run() * 8)}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['rgba(0,0,0,0.30)', 'rgba(255,255,255,0.20)', 'rgba(0,0,0,0.26)', 'rgba(0,0,0,0.02)', 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0)']}
        locations={[0, 0.25, 0.62, 0.74, 0.86, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: u * 7 }}
      />
      <LinearGradient colors={['rgba(255,236,196,0.16)', 'rgba(255,236,196,0)', 'rgba(0,0,0,0.14)']} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg width={w} height={h} style={styles.all}>
        <Path d={nick(w, 0, -1, 1) + nick(w, h, -1, -1) + nick(0, 0, 1, 1)} fill={mix(b.pale, '#FFFFFF', 0.25)} opacity={0.75} />
        {b.hard ? null : <Path d={crease} stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={u * 0.5} fill="none" />}
        <Path d={`M0 0.4H${w}`} stroke="#FFF6E0" strokeOpacity={0.4} strokeWidth={0.8} />
        <Path d={`M${w - 0.4} 0V${h}`} stroke="#000" strokeOpacity={0.25} strokeWidth={0.8} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { overflow: 'hidden' },
  all: { position: 'absolute', left: 0, top: 0 },
});
