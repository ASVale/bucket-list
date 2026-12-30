import { Group, Line, Path, Skia, Text as Letters } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { stamp } from '../shared/dates';
import { colour } from './palette';
import type { Site } from './parks';
import type { FaceOf } from './Printed';

/** "27 May 24", as you would write it on a map. */
export const written = (iso: string | undefined) => {
  const [day, month, year] = stamp(iso).split(' ');
  return year ? `${Number(day)} ${month.charAt(0)}${month.slice(1).toLowerCase()} ’${year}` : '';
};

export interface NameProps {
  site: Site;
  painted: boolean;
  date: string;
  /** 0 to 1 as the date is written; leave out when it was written long ago. */
  writing?: SharedValue<number>;
  shortlisted: boolean;
  k: SharedValue<number>;
  /** Half its size on the whole sheet, in points. */
  half: { x: number; y: number };
  /** How much larger than true it is drawn, which goes as you come closer. */
  swell: SharedValue<number>;
  /** Points to a unit on the whole sheet. */
  s: number;
  origin: { x: number; y: number };
  face: FaceOf;
  size: number;
  aside: boolean;
  /** Close enough for the name to be under its hills, and the date under the middle of the name. */
  under: boolean;
}

/**
 * A name on the sheet. With the whole of it showing the name stands clear, out
 * at sea if there is room there, with a line to what it names; closer in it
 * comes and sits underneath.
 */
export const Name = memo(function Name(props: NameProps) {
  const { site, painted, date, writing, shortlisted, k, half, swell, s, origin, face, size, aside, under: below } = props;
  const font = face(painted ? 'roman' : 'italic', size);
  const pen = face('pen', size * 1.22);
  const pencil = face('pencil', size * 1.45);
  const from = site.label?.from ?? 'c';
  const text = site.name;
  const wide = font?.measureText(text).width ?? 0;
  const dateWide = pen?.measureText(date).width ?? 0;
  const [cx, cy] = [origin.x + site.spot.x * s, origin.y + site.spot.y * s];
  const [lx, ly] = [(site.label?.x ?? 0) * s, (site.label?.y ?? 0) * s];
  const lead = !!site.label;
  const lean = from === 'l' ? 0 : from === 'r' ? -1 : -0.5;

  const place = useDerivedValue(() => {
    const zoom = k.get();
    const close = lead ? Math.min(1, Math.max(0, (zoom - 1.25) / 0.9)) : 1;
    const t = close * close * (3 - 2 * close);
    const under = half.y * swell.get() * zoom + size * 1.05 + 4;
    const out = Math.min(zoom, 1.5);
    return [
      { translateX: (cx * zoom + lx * out + lean * wide) * (1 - t) + (cx * zoom - wide / 2) * t },
      { translateY: (cy * zoom + ly * out) * (1 - t) + (cy * zoom + under) * t },
    ];
  });
  const line = useDerivedValue(() => {
    const zoom = k.get();
    const out = Math.min(zoom, 1.5);
    const [x, y] = [cx * zoom, cy * zoom];
    // To the near end of the name, and not into it.
    const ex = x + lx * out + (from === 'l' ? -3 : from === 'r' ? 3 : 0);
    const ey = y + ly * out + (from === 'c' ? (ly > 0 ? -size : painted ? size * 1.5 : 4) : -size * 0.3);
    const long = Math.hypot(ex - x, ey - y) || 1;
    const [ux, uy] = [(ex - x) / long, (ey - y) / long];
    const [rx, ry] = [half.x * swell.get() * zoom + 2, half.y * swell.get() * zoom + 2];
    const start = 1 / Math.hypot(ux / rx, uy / ry);
    // Too short to be worth ruling: nothing.
    const worth = long - start > 7;
    return { a: worth ? { x: x + ux * start, y: y + uy * start } : { x: ex, y: ey }, b: { x: ex, y: ey } };
  });
  const near = useDerivedValue(() => line.get().a);
  const far = useDerivedValue(() => line.get().b);
  const leading = useDerivedValue(() => (lead ? Math.max(0, 1 - Math.max(0, k.get() - 1.1) / 0.5) * 0.75 : 0));
  const inked = useDerivedValue(() => ({ x: -4, y: -size * 1.6, width: writing ? (dateWide + 10) * writing.get() : dateWide + 10, height: size * 2.6 }));
  const underline = useMemo(() => Skia.Path.MakeFromSVGString(`M-2 ${size * 0.34}Q${wide * 0.3} ${size * 0.2} ${wide * 0.62} ${size * 0.38}T${wide + 3} ${size * 0.22}`), [wide, size]);
  if (!font) return null;
  const dateX = below ? (wide - dateWide) / 2 : from === 'l' || from === 'c' ? (from === 'c' ? (wide - dateWide) / 2 : 1) : wide - dateWide;
  return (
    <>
      <Line p1={near} p2={far} style="stroke" strokeWidth={0.7} color={colour.ink} opacity={leading} />
      <Group transform={place}>
        <Letters font={font} text={text} x={0} y={0} color="#F4EFE0" style="stroke" strokeWidth={2.6} strokeJoin="round" opacity={0.8} />
        <Letters font={font} text={text} x={0} y={0} color={painted ? colour.ink : colour.inkSoft} />
        {shortlisted && underline ? <Path path={underline} style="stroke" strokeWidth={1.25} strokeCap="round" color={colour.pencil} opacity={0.75} /> : null}
        {painted && pen && date ? (
          <Group transform={[{ translateX: dateX }, { translateY: size * 1.12 }, { rotate: -0.035 }]} clip={inked}>
            <Letters font={pen} text={date} x={0} y={0} color={colour.biro} />
          </Group>
        ) : null}
        {aside && pencil && site.lore ? (
          <Letters font={pencil} text={site.lore.aside} x={(wide - pencil.measureText(site.lore.aside).width) / 2} y={size * (painted ? 2.5 : 1.4)} color="#5F5B55" opacity={0.85} />
        ) : null}
      </Group>
    </>
  );
});
