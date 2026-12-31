import { Circle, Group, Path, Skia, Text as Letters, type SkFont } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import type { Furniture } from './furniture';
import type { Layout } from './layout';
import { colour } from './palette';
import { UNITS_KM } from './place';

export interface Faces {
  roman: SkFont | null;
  italic: SkFont | null;
  caps: SkFont | null;
  pen: SkFont | null;
  pencil: SkFont | null;
}
export type FaceOf = (face: keyof Faces, size: number) => SkFont | null;

const path = (d: string) => Skia.Path.MakeFromSVGString(d)!;

function Centred({ font, text, x, y, color }: { font: SkFont | null; text: string; x: number; y: number; color: string }) {
  if (!font) return null;
  return <Letters font={font} text={text} x={x - font.measureText(text).width / 2} y={y} color={color} />;
}

/** Creases, and the bare specks where two of them cross. */
export const Folds = memo(function Folds({ of, one }: { of: Furniture['folds']; one: SharedValue<number> }) {
  // A crease is as wide as it is, however close you hold the sheet.
  const wide = useDerivedValue(() => 7 * one.get());
  const soft = useDerivedValue(() => 3.6 * one.get());
  const dark = useDerivedValue(() => 0.7 * one.get());
  const light = useDerivedValue(() => 0.9 * one.get());
  return (
    <Group>
      <Path path={of.dark} style="stroke" strokeWidth={wide} color="#6B5531" opacity={0.035} />
      <Path path={of.dark} style="stroke" strokeWidth={soft} color="#6B5531" opacity={0.05} />
      <Path path={of.dark} style="stroke" strokeWidth={dark} color="#5E4A2A" opacity={0.2} />
      <Path path={of.light} style="stroke" strokeWidth={light} color="#FFFDF4" opacity={0.6} />
      {of.worn.map(({ x, y }) => (
        <Group key={y}>
          <Circle cx={x} cy={y} r={3} color="#FFFDF4" opacity={0.3} />
          <Circle cx={x} cy={y} r={1.8} color="#FFFDF4" opacity={0.5} />
          <Circle cx={x + 0.4} cy={y - 0.3} r={0.8} color="#B9A57C" opacity={0.7} />
        </Group>
      ))}
    </Group>
  );
});

/** The title in its frame: notched corners, two rules, a lozenge, and the tally in red. */
export const Cartouche = memo(function Cartouche({ layout, title, tally, face }: { layout: Layout; title: readonly [string, string]; tally: string; face: FaceOf }) {
  const { x, y, w, h, big } = layout.cartouche;
  const unit = h / 62;
  const plate = useMemo(() => {
    const notched = (inset: number, bite: number) => {
      const [l, t, r, b] = [inset, inset, w - inset, h - inset];
      return `M${l + bite} ${t}H${r - bite}A${bite} ${bite} 0 0 0 ${r} ${t + bite}V${b - bite}A${bite} ${bite} 0 0 0 ${r - bite} ${b}H${l + bite}A${bite} ${bite} 0 0 0 ${l} ${b - bite}V${t + bite}A${bite} ${bite} 0 0 0 ${l + bite} ${t}Z`;
    };
    const cx = w / 2;
    const at = h * 0.665;
    const wing = w * 0.3;
    return {
      outer: path(notched(0, 6 * unit)),
      inner: path(notched(3 * unit, 5.4 * unit)),
      // A long lozenge with a hair either side, swelling to the middle as a graver does.
      rule: path(`M${cx - wing} ${at}Q${cx - wing * 0.4} ${at - 0.9 * unit} ${cx - 5 * unit} ${at}Q${cx - wing * 0.4} ${at + 0.9 * unit} ${cx - wing} ${at}ZM${cx + wing} ${at}Q${cx + wing * 0.4} ${at - 0.9 * unit} ${cx + 5 * unit} ${at}Q${cx + wing * 0.4} ${at + 0.9 * unit} ${cx + wing} ${at}ZM${cx - 3.4 * unit} ${at}L${cx} ${at - 2 * unit}L${cx + 3.4 * unit} ${at}L${cx} ${at + 2 * unit}Z`),
      shade: path(`M${w - 0.4} ${8 * unit}V${h - 6 * unit}A${6 * unit} ${6 * unit} 0 0 0 ${w - 6 * unit} ${h - 0.4}H${8 * unit}`),
    };
  }, [w, h, unit]);
  const fit = (which: keyof Faces, text: string, size: number) => {
    const font = face(which, size);
    if (!font) return null;
    const wide = font.measureText(text).width;
    const room = w - 14 * unit;
    return wide > room ? face(which, Math.max(5, (size * room) / wide)) : font;
  };
  const [first, second] = title;
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      <Path path={plate.outer} color={colour.paper} />
      <Path path={plate.outer} style="stroke" strokeWidth={0.95} color={colour.ink} />
      <Path path={plate.shade} style="stroke" strokeWidth={1.5} color={colour.ink} />
      <Path path={plate.inner} style="stroke" strokeWidth={0.45} color={colour.ink} />
      <Centred font={fit('caps', first, big ? 21 : 14.6 * unit)} text={first} x={w / 2} y={h * 0.36} color={colour.ink} />
      <Centred font={fit('italic', second, big ? 17 : 12 * unit)} text={second} x={w / 2} y={h * 0.57} color={colour.ink} />
      <Path path={plate.rule} color={colour.ink} />
      <Centred font={fit('caps', tally, big ? 14 : 9.8 * unit)} text={tally} x={w / 2} y={h * 0.845} color="#A32D21" />
    </Group>
  );
});

/** Two bars, one in each measure, because it is that sort of country. */
export const ScaleBars = memo(function ScaleBars({ layout, at: { x, y }, face }: { layout: Layout; at: { x: number; y: number }; face: FaceOf }) {
  const km = layout.s * UNITS_KM;
  const font = face('roman', 7.8);
  const parts = useMemo(() => {
    const miles = km * 1.609344;
    const cells = (unit: number, each: number, top: number) => {
      let [solid, open] = ['', ''];
      for (let i = 0; i < 4; i++) {
        const d = `M${i * each * unit} ${top}H${(i + 1) * each * unit}V${top + 2.6}H${i * each * unit}Z`;
        if (i % 2) open += d;
        else solid += d;
      }
      return { solid: path(solid), open: path(open) };
    };
    return { metric: cells(km, 25, 0), old: cells(miles, 15, 2.6), end: { km: 100 * km, miles: 60 * miles } };
  }, [km]);
  if (!font) return null;
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {[parts.metric, parts.old].map(({ solid, open }, i) => (
        <Group key={i}>
          <Path path={open} color={colour.paper} />
          <Path path={solid} color={colour.ink} />
          <Path path={solid} style="stroke" strokeWidth={0.5} color={colour.ink} />
          <Path path={open} style="stroke" strokeWidth={0.5} color={colour.ink} />
        </Group>
      ))}
      <Letters font={font} text="100 km" x={parts.end.km + 3} y={0.6} color={colour.ink} />
      <Letters font={font} text="60 miles" x={parts.end.miles + 3} y={9.8} color={colour.ink} />
    </Group>
  );
});
