import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Markup } from './art/Markup';
import type { Box } from './layout';
import { PAGE, WALL } from './look';

const BOARDS = 46;

/** The painted boards, and the shade of everything hung on them. */
export const Wall = memo(function Wall({ width, height, page }: { width: number; height: number; page: Box }) {
  const inside = useMemo(() => {
    let grooves = '';
    let ridges = '';
    for (let x = 0; x < width + BOARDS; x += BOARDS) {
      grooves += `M${x} 0V${height}`;
      ridges += `M${x + 2} 0V${height}`;
    }
    const shade = (dx: number, dy: number, opacity: number) =>
      `<path d="M${page.x + dx} ${page.y + dy}h${page.w}v${page.h}h${-page.w}z" fill="#0C1A15" opacity="${opacity}"/>`;
    return `<defs><radialGradient id="~l" cx="22%" cy="0%" r="110%"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>
      <rect width="${width}" height="${height}" fill="${WALL.paint}"/><path d="${grooves}" stroke="${WALL.groove}" stroke-width="2.4"/><path d="${ridges}" stroke="${WALL.ridge}"/>
      <rect width="${width}" height="${height}" fill="url(#~l)"/>${shade(10, 14, 0.22)}${shade(5, 8, 0.3)}`;
  }, [width, height, page]);
  return <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}><Markup inside={inside} width={width} height={height} box={[width, height]} /></View>;
});

/** Rings of the binding, 13 apart, with room left in the middle for the hanger. */
export function ringsAcross(width: number, hanger: boolean): string {
  const n = Math.floor((width - 30) / 13);
  const start = (width - (n - 1) * 13) / 2;
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = start + i * 13;
    if (hanger && Math.abs(x - width / 2) < 24) continue;
    out += `<path d="M${x} 19V8Q${x + 0.4} 2.4 ${x + 2.6} 2.4T${x + 5} 8V12" fill="none" stroke="#5E6468" stroke-width="2.2"/><path d="M${x - 0.5} 17V8" stroke="#D5DADC" stroke-width=".9"/><circle cx="${x}" cy="19.4" r="2" fill="#8D7F60"/>`;
  }
  return out;
}

/** The binding along the top of the page, and the nail it all hangs from. */
export const Wire = memo(function Wire({ page }: { page: Box }) {
  const { w } = page;
  const inside = useMemo(() => {
    const m = w / 2;
    const hanger = `M${m - 26} 31L${m - 5} 12Q${m} 6 ${m + 5} 12L${m + 26} 31`;
    return `<path d="${hanger}" fill="none" stroke="#0D1D18" stroke-opacity=".5" stroke-width="2.6" transform="translate(2 4)"/><path d="${hanger}" fill="none" stroke="#B9BFC2" stroke-width="2.4"/>
      <circle cx="${m}" cy="9" r="5" fill="#D2A445"/><circle cx="${m - 1.4}" cy="7.4" r="1.8" fill="#FFF3C4"/><g transform="translate(0 25)">${ringsAcross(w, true)}</g>`;
  }, [w]);
  return <View aria-hidden pointerEvents="none" style={[styles.at, { left: page.x, top: page.y - 38 }]}><Markup inside={inside} width={w} height={60} box={[w, 60]} /></View>;
});

/** The sheets under the ones that are turned, showing at the foot. */
export function Under({ page }: { page: Box }) {
  return (
    <View aria-hidden pointerEvents="none">
      <View style={[styles.at, styles.last, { left: page.x + 2, top: page.y + 5, width: page.w, height: page.h }]} />
      <View style={[styles.at, styles.next, { left: page.x + 1, top: page.y + 3, width: page.w, height: page.h }]} />
    </View>
  );
}

/** A bulldog clip, black, with its wire up. */
export function Clip() {
  return (
    <Markup
      inside={'<path d="M4 17H30L33 30H1Z" fill="#23262A"/><path d="M4 17H30L30.6 20H3.4Z" fill="#5B6167"/><path d="M9 17V8Q9 3 14 3H20Q25 3 25 8V17" fill="none" stroke="#A9B0B5" stroke-width="2.4"/>'}
      width={34}
      height={34}
      box={[34, 34]}
    />
  );
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  last: { backgroundColor: '#EDE3CB', borderBottomWidth: 1, borderBottomColor: '#BBAA80' },
  next: { backgroundColor: '#F5ECD6', borderBottomWidth: 1, borderBottomColor: PAGE.edge },
});
