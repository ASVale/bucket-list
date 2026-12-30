import { memo } from 'react';
import { Image, View } from 'react-native';

import { useSheet, type Sheet } from '../shared/sheets';
import { LATER, NOW } from '../shared/turns';

/** How badly a line of the page wants painting: at once, whenever there is nothing better to do, or not yet. */
export type Wait = false | 'idle' | 'yet';

export interface LaidProps {
  sheet: Sheet;
  x?: number;
  y?: number;
  /** How large the thing in it is to be, if not as it was drawn: wood and staves are painted short and drawn out. */
  w?: number;
  h?: number;
  /** What stands in for it, if that is not a box of its own size. */
  stand?: Stand;
  /** Paint it before everything else that is waiting. */
  first?: boolean;
  /** If it is not wanted `yet`, there is only what stands in for it, and nothing is painted. */
  wait?: Wait;
}

export interface Stand {
  x: number;
  y: number;
  w: number;
  h: number;
  colour: string;
  radius?: number;
}

/** A painted sheet, laid at x, y. As the shared `SheetImage`, for one that is drawn out, cropped close, or not wanted yet. */
export const Laid = memo(function Laid(props: LaidProps) {
  return props.wait === 'yet' ? <Standing {...props} /> : <Painted {...props} />;
});

function Painted(props: LaidProps) {
  const { sheet, x = 0, y = 0, w = sheet.w, h = sheet.h, first, wait } = props;
  const uri = useSheet(sheet, first ? NOW : wait === 'idle' ? LATER : undefined);
  if (!uri) return <Standing {...props} />;
  const [across, down] = [w / sheet.w, h / sheet.h];
  return (
    <Image
      accessible={false}
      fadeDuration={0}
      source={{ uri }}
      resizeMode="stretch"
      style={{
        position: 'absolute', left: x - sheet.pad * across, top: y - sheet.pad * down,
        width: (sheet.w + sheet.pad * 2) * across, height: (sheet.h + sheet.pad * 2) * down,
      }}
    />
  );
}

function Standing({ sheet, x = 0, y = 0, w = sheet.w, h = sheet.h, stand }: LaidProps) {
  const own = sheet.stand && { x: 0, y: 0, w, h, colour: sheet.stand.colour, radius: sheet.stand.radius };
  const at = stand ?? own;
  if (!at) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: x + at.x, top: y + at.y, width: at.w, height: at.h, borderRadius: at.radius, backgroundColor: at.colour }} />;
}
