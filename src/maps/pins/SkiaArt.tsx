import { DashPathEffect, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { Fragment, memo } from 'react';

import type { ArtLayer } from './art';

// Pins share a handful of outlines (every shield is the same shield), so each
// is parsed once and kept. The flat map's coasts come through here as well, and
// a new outline of everywhere visited after every tick, so the longest unused
// go. They are dropped and not disposed of: a map may still be drawing one.
const KEEP = 120;
const parsed = new Map<string, SkPath | null>();

export function skPath(d: string): SkPath | null {
  let path = parsed.get(d);
  if (path === undefined) {
    path = Skia.Path.MakeFromSVGString(d);
    if (parsed.size >= KEEP) parsed.delete(parsed.keys().next().value as string);
  } else {
    parsed.delete(d);
  }
  parsed.set(d, path);
  return path;
}

/** Artwork layers drawn by Skia, centred on the current origin. */
export const SkiaArt = memo(function SkiaArt({ layers }: { layers: readonly ArtLayer[] }) {
  return (
    <>
      {layers.map((layer, index) => {
        const path = skPath(layer.d);
        if (!path) return null;
        return (
          <Fragment key={index}>
            {layer.fill ? <Path path={path} color={layer.fill} opacity={layer.opacity ?? 1} /> : null}
            {layer.stroke ? (
              <Path
                path={path}
                color={layer.stroke}
                style="stroke"
                strokeWidth={layer.strokeWidth ?? 1}
                strokeJoin="round"
                strokeCap="round"
                opacity={layer.opacity ?? 1}>
                {layer.dash ? <DashPathEffect intervals={layer.dash} /> : null}
              </Path>
            ) : null}
          </Fragment>
        );
      })}
    </>
  );
});
