import { Canvas, Fill, Group, ImageShader, Skia, type SkFont, type SkTypeface } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import type { Camera } from '@/maps/canvas/useCamera';
import { clusterLevel, scaleOfLevel } from '@/maps/geo/cluster';
import { fontAssets } from '@/theme/fonts';

import { useSharedTypeface } from '../shared/typeface';
import { whenStill } from '../shared/turns';
import { furnish } from './furniture';
import { Glass, GLASS } from './Glass';
import { blotTile, paperTile } from './grain';
import { Hills } from './Hills';
import type { Layout } from './layout';
import { Name, written } from './Names';
import { colour } from './palette';
import { HILL, type Site } from './parks';
import { PencilRing } from './Pencil';
import { Cartouche, Folds, ScaleBars, type Faces } from './Printed';
import { Outline, Printing } from './Printing';
import { ground, nestPaths } from './sheet';
import type { Colouring } from './useColouring';
import { useSheetTouch } from './useSheetTouch';

/** Least a park is drawn on the whole sheet, in points: a finger has to find the New Forest. */
const LEAST = 21;
/** From this far across, in points, a park has room for every one of its contours; smaller, they would run together. */
const ROOMY = 185;
/** Half the size of a hill of no particular place, in points. */
const PIN = 12;

const PATIENCE_MS = 2500;

/** Fonts by face and size, each cut once. */
function typecase(faces: Record<keyof Faces, SkTypeface | null>) {
  const cut = new Map<string, SkFont>();
  const cutTo = (name: keyof Faces, size: number): SkFont | null => {
    const face = faces[name];
    if (!face) return null;
    const key = `${name}${size.toFixed(2)}`;
    let font = cut.get(key);
    if (!font) {
      font = Skia.Font(face, size);
      font.setSubpixel(true);
      cut.set(key, font);
    }
    return font;
  };
  return Object.assign(cutTo, { ready: Object.values(faces).every(Boolean) });
}

/** The hands and type the sheet is lettered in, all at once: nothing is drawn till they are there, or it would be drawn again for each. */
function useFace() {
  const roman = useSharedTypeface(fontAssets.IMFellEnglish_400Regular);
  const italic = useSharedTypeface(fontAssets.IMFellEnglish_400Regular_Italic);
  const caps = useSharedTypeface(fontAssets.IMFellEnglishSC_400Regular);
  const pen = useSharedTypeface(fontAssets.Caveat_600SemiBold);
  const pencil = useSharedTypeface(fontAssets.ReenieBeanie_400Regular);
  const all = !!(roman && italic && caps && pen && pencil);
  // One that cannot be read must not keep the hills off the map.
  const [tired, setTired] = useState(false);
  useEffect(() => {
    if (all) return;
    const timer = setTimeout(() => setTired(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [all]);
  return useMemo(() => (all || tired ? typecase({ roman, italic, caps, pen, pencil }) : null), [all, tired, roman, italic, caps, pen, pencil]);
}

export interface SurveySheetProps {
  layout: Layout;
  camera: Camera;
  sites: readonly Site[];
  /** Ids coloured in, counting one whose paint has only just dried. */
  painted: ReadonlySet<string>;
  colouring: Colouring;
  title: readonly [string, string];
  tally: string;
  label: string;
  /** Ringed in red, and how much of the ring is drawn. */
  ringed: string | null;
  word: string;
  ring: SharedValue<number>;
  onTap(id: string | null): void;
  reduced: boolean;
}

/** The sheet, once there is type to letter it with. Till then, the shape of the land. */
export const SurveySheet = memo(function SurveySheet(props: SurveySheetProps) {
  const face = useFace();
  const { map } = props.layout;
  if (!face) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={props.label} style={{ width: map.w, height: map.h, backgroundColor: colour.paper }}>
        <Outline layout={props.layout} />
      </View>
    );
  }
  return <Drawn {...props} face={face} />;
});

const Drawn = memo(function Drawn(props: SurveySheetProps & { face: ReturnType<typeof typecase> }) {
  const { layout, camera, sites, painted, colouring, title, tally, label, ringed, ring, onTap, reduced, face } = props;
  const { map, s, origin } = layout;
  const { k, tx, ty, settled } = camera;
  const furniture = useMemo(() => furnish(layout), [layout]);
  // Worked out where the map comes to rest, not on the way: nothing is laid out again while it moves.
  const zoom = scaleOfLevel(clusterLevel(settled.k));
  const closer = zoom >= 1.9;

  const view = useDerivedValue(() => [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: k.get() }]);
  const slide = useDerivedValue(() => [{ translateX: tx.get() }, { translateY: ty.get() }]);
  const px = useDerivedValue(() => 1 / (k.get() * s));
  const grown = useDerivedValue(() => Math.min(1.9, k.get() ** 0.22));
  const pinScale = useDerivedValue(() => ((PIN / HILL) * grown.get()) / (k.get() * s));
  const pinPx = useDerivedValue(() => HILL / (PIN * grown.get()));
  const one = useDerivedValue(() => 1 / k.get());
  const pinned = useDerivedValue(() => grown.get() * one.get());

  // The paper keeps its grain however close you come: it doubles and starts again.
  const tile = paperTile();
  const weave = useDerivedValue(() => {
    const octave = Math.log2(k.get());
    const scale = (2 ** (octave - Math.floor(octave))) * 0.72;
    return [{ translateX: tx.get() }, { translateY: ty.get() }, { scale }];
  });
  const water = furniture.water;

  const drawn = useMemo(() => sites.map((site) => {
    const half = site.plain ? { x: PIN, y: PIN } : { x: site.nest.size[0] * s, y: site.nest.size[1] * s };
    return { site, half, more: site.plain ? 1 : Math.min(1.7, Math.max(1, LEAST / (2 * Math.max(half.x, half.y)))) };
  }), [sites, s]);

  const nameSize = Math.max(10.6, Math.min(13.5, s * 50 * 21)) * layout.fontScale * (closer ? 1.32 : 1);
  /** Where names would run into each other, or into the title, the less important wait until you come closer. */
  const named = useMemo(() => {
    const { cartouche, compass } = layout;
    const taken = zoom < 1.3 ? [
      { x: cartouche.x + cartouche.w / 2, y: cartouche.y + cartouche.h / 2, w: cartouche.w / 2, h: cartouche.h / 2 },
      { x: compass.x + compass.size / 2, y: compass.y + compass.size / 2, w: compass.size / 2, h: compass.size / 2 },
    ] : [];
    const marked = drawn.find(({ site }) => site.item.id === ringed);
    if (marked && zoom < 2.4) {
      const grow = marked.site.plain ? 1 : zoom;
      taken.push({ x: (origin.x + marked.site.spot.x * s) * zoom, y: (origin.y + marked.site.spot.y * s) * zoom, w: Math.max(13, marked.half.x * grow) + 5, h: Math.max(12, marked.half.y * grow) + 5 });
    }
    // Pins are small and many: a name is not written over somebody else's.
    const pins = drawn.flatMap(({ site }) => (site.plain ? [{ id: site.item.id, x: (origin.x + site.spot.x * s) * zoom, y: (origin.y + site.spot.y * s) * zoom }] : []));
    const out = new Set<string>();
    const rank = ({ item }: Site) => (item.id === ringed ? 0 : painted.has(item.id) ? 1 : item.shortlisted ? 2 : 3);
    for (const { site, half, more } of [...drawn].sort((a, b) => rank(a.site) - rank(b.site))) {
      const { label } = site;
      const dated = painted.has(site.item.id);
      const w = site.name.length * nameSize * 0.215;
      const h = nameSize * (dated ? 1.05 : 0.5);
      const under = !label || zoom > 1.7;
      const lean = under || label.from === 'c' ? 0 : label.from === 'l' ? w : -w;
      const box = {
        x: (origin.x + site.spot.x * s) * zoom + (under ? 0 : label.x * s * Math.min(zoom, 1.5)) + lean,
        y: (origin.y + site.spot.y * s) * zoom + (under ? half.y * (site.plain ? 1 : zoom * Math.max(1, more / zoom ** 0.8)) + nameSize : label.y * s * Math.min(zoom, 1.5)) + (dated ? nameSize * 0.5 : 0),
        w, h,
      };
      if (site.plain && zoom < 1.3 && (box.x - w < layout.frame.x0 + 7 || box.x + w > layout.frame.x1 - 7 || box.y + h > layout.frame.y1 - 7)) continue;
      if (site.item.id !== ringed && taken.some((other) => Math.abs(other.x - box.x) < other.w + box.w - 2 && Math.abs(other.y - box.y) < other.h + box.h - 2)) continue;
      if (site.plain && site.item.id !== ringed && pins.some((pin) => pin.id !== site.item.id && Math.abs(pin.x - box.x) < box.w + 5 && Math.abs(pin.y - box.y) < box.h + 5)) continue;
      taken.push(box);
      out.add(site.item.id);
    }
    return out;
  }, [drawn, layout, nameSize, origin, painted, ringed, s, zoom]);

  // What is only seen close in is laid out once everything is quiet, a little at a time, so that nobody waits for it when they get there.
  const nests = useMemo(() => [...new Set(sites.map(({ nest }) => nest))], [sites]);
  useEffect(() => {
    const jobs = [
      ...Object.values(ground),
      ...nests.flatMap((nest) => {
        const { bands, fine, bold, numbers } = nestPaths(nest);
        return [bands, fine, bold, numbers];
      }),
      blotTile,
    ];
    let stop = whenStill(function next() {
      jobs.shift()?.();
      if (jobs.length > 0) stop = whenStill(next, 24);
    });
    return () => stop();
  }, [nests]);

  const { active } = colouring;
  /** Only what is in the room, or a step outside it, and large enough is drawn in full. */
  const near = useMemo(() => new Set(closer ? drawn.flatMap(({ site, half, more }) => {
    if (2 * Math.max(half.x, half.y) * settled.k * Math.max(1, more / settled.k ** 0.8) < ROOMY) return [];
    const [x, y] = [(origin.x + site.spot.x * s) * settled.k + settled.tx, (origin.y + site.spot.y * s) * settled.k + settled.ty];
    const [w, h] = [half.x * settled.k + map.w * 0.25, half.y * settled.k + map.h * 0.25];
    return !site.plain && x + w > 0 && x - w < map.w && y + h > 0 && y - h < map.h ? [site.item.id] : [];
  }) : []), [closer, drawn, map, origin, s, settled]);
  const { gesture, holder } = useSheetTouch({ layout, camera, drawn, onTap, colouring, painted, reduced });
  const wet = active ? drawn.find(({ site }) => site.item.id === active.id) : undefined;
  const lens = active?.glass
    ? { x: Math.min(map.w - GLASS - 14, Math.max(GLASS + 14, active.glass.x)), y: Math.max(GLASS + 12, active.glass.y - GLASS - 62) }
    : null;
  const ringSite = ringed ? drawn.find(({ site }) => site.item.id === ringed) : undefined;
  /** The clear corner by the ring: the word must not be written over a name or another park. */
  const clear = useMemo(() => {
    if (!ringSite) return { side: 1, rise: -1 } as const;
    const { site, half } = ringSite;
    const corners = [{ side: 1, rise: -1 }, { side: -1, rise: -1 }, { side: 1, rise: 1 }, { side: -1, rise: 1 }] as const;
    // Closer in, the names are under their hills, and there is no edge of the sheet to run into.
    const under = zoom > 1.7;
    const by = under ? zoom : 1;
    const at = (of: Site) => ({ x: (origin.x + of.spot.x * s) * by, y: (origin.y + of.spot.y * s) * by });
    const me = at(site);
    const taken = drawn.flatMap(({ site: other, half: size }) => {
      const { x, y } = at(other);
      const boxes = other === site ? [] : [{ x, y, w: size.x * by + 3, h: size.y * by + 3 }];
      if (under && !other.plain) {
        boxes.push({ x, y: y + size.y * by + nameSize, w: other.name.length * nameSize * 0.215, h: nameSize });
      } else if (other.label) {
        const w = other.name.length * 2.9;
        const lean = other.label.from === 'l' ? w : other.label.from === 'r' ? -w : 0;
        boxes.push({ x: x + other.label.x * s + lean, y: y + other.label.y * s, w, h: 10 });
      }
      return boxes;
    });
    const cost = ({ side, rise }: (typeof corners)[number]) => {
      const [x, y] = [me.x + side * (Math.max(13, half.x * by) * 0.76 + 48), me.y + rise * (Math.max(12, half.y * by) + 16)];
      const out = !under && (x < layout.frame.x0 + 34 || x > layout.frame.x1 - 34) ? 2000 : 0;
      return out + taken.reduce((sum, box) => sum + Math.max(0, box.w + 24 - Math.abs(box.x - x)) * Math.max(0, box.h + 9 - Math.abs(box.y - y)), 0);
    };
    return corners.reduce((best, corner) => (cost(corner) < cost(best) ? corner : best));
  }, [drawn, layout.frame, nameSize, origin, ringSite, s, zoom]);
  const text = useCallback((site: Site) => (painted.has(site.item.id) ? written(site.item.doneAt ?? colouring.today) : ''), [painted, colouring.today]);

  return (
    <GestureDetector gesture={gesture}>
      <View ref={holder} accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: map.w, height: map.h, overflow: 'hidden', backgroundColor: colour.paper }}>
        <Printing layout={layout} of={furniture} face={face} camera={camera} />
        <Canvas style={{ width: map.w, height: map.h }}>
          <Group transform={view}>
            <Group clip={water}>
              <Group transform={[{ translateX: origin.x }, { translateY: origin.y }, { scale: s }]}>
                {drawn.map(({ site, more }) => (
                  <Standing key={site.item.id} site={site} more={more} k={k} px={px} pinScale={pinScale} pinPx={pinPx}>
                    {(own) => (
                      <Hills nest={site.nest} painted={painted.has(site.item.id)} px={own} close={near.has(site.item.id)} seed={site.seed} numbers={zoom >= 3.4 ? face('italic', 8.8) : null} />
                    )}
                  </Standing>
                ))}
              </Group>
              <Folds of={furniture.folds} one={one} />
            </Group>
            <Cartouche layout={layout} title={title} tally={tally} face={face} />
            {layout.scaleBar ? <ScaleBars layout={layout} at={layout.scaleBar} face={face} /> : null}
          </Group>
          <Group transform={slide}>
            {drawn.map(({ site, half, more }) => named.has(site.item.id) || site.item.id === ringed ? (
              <Named key={site.item.id} site={site} half={half} more={more} k={k} pinned={pinned}>
                {(swell) => (
                  <Name
                    site={site} half={half} swell={swell} k={k} s={s} origin={origin} face={face} size={nameSize}
                    painted={painted.has(site.item.id)} date={text(site)}
                    writing={colouring.fresh === site.item.id ? colouring.writing : undefined}
                    shortlisted={!!site.item.shortlisted && !painted.has(site.item.id) && site.item.id !== ringed}
                    under={zoom > 1.7}
                    aside={near.has(site.item.id) || (site.plain && zoom >= 3.4)}
                  />
                )}
              </Named>
            ) : null)}
            {ringSite ? (
              <Named site={ringSite.site} half={ringSite.half} more={ringSite.more} k={k} pinned={pinned}>
                {(swell) => <PencilRing site={ringSite.site} word={props.word} draw={ring} k={k} zoom={zoom} half={ringSite.half} more={ringSite.more} corner={clear} swell={swell} s={s} origin={origin} face={face} />}
              </Named>
            ) : null}
          </Group>
          {tile ? <Fill><ImageShader image={tile} tx="repeat" ty="repeat" fit="none" transform={weave} /></Fill> : null}
        </Canvas>
        {wet && active ? (
          // On a canvas of its own, so that nothing else is drawn again while the paint runs.
          <View pointerEvents="none" style={styles.wet}>
            <Canvas style={{ width: map.w, height: map.h }}>
              <Group transform={view}>
                <Group transform={[{ translateX: origin.x }, { translateY: origin.y }, { scale: s }]}>
                  <Standing site={wet.site} more={wet.more} k={k} px={px} pinScale={pinScale} pinPx={pinPx}>
                    {(own) => (
                      <Hills nest={wet.site.nest} painted={painted.has(active.id)} over run={colouring.run} brush={active.brush} px={own} close={near.has(active.id)} seed={wet.site.seed} numbers={zoom >= 3.4 ? face('italic', 8.8) : null} />
                    )}
                  </Standing>
                </Group>
              </Group>
              {lens && active.glass ? (
                <Glass site={wet.site} x={lens.x} y={lens.y} finger={active.glass} run={colouring.run} up={colouring.lift} brush={active.brush} w={map.w} />
              ) : null}
            </Canvas>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
});

/** Puts a nest where it stands, a little larger than life while the whole sheet shows. */
function Standing({ site, more, k, px, pinScale, pinPx, children }: {
  site: Site;
  more: number;
  k: SharedValue<number>;
  px: SharedValue<number>;
  pinScale: SharedValue<number>;
  pinPx: SharedValue<number>;
  children: (px: SharedValue<number>) => React.ReactNode;
}) {
  const { plain, spot } = site;
  const scale = useDerivedValue(() => [{ scale: plain ? pinScale.get() : Math.max(1, more / k.get() ** 0.8) }]);
  const own = useDerivedValue(() => (plain ? pinPx.get() : px.get() / Math.max(1, more / k.get() ** 0.8)));
  return (
    <Group transform={[{ translateX: spot.x }, { translateY: spot.y }]}>
      <Group transform={scale}>{children(own)}</Group>
    </Group>
  );
}

function Named({ site, more, k, pinned, children }: {
  site: Site;
  half: { x: number; y: number };
  more: number;
  k: SharedValue<number>;
  pinned: SharedValue<number>;
  children: (swell: SharedValue<number>) => React.ReactNode;
}) {
  const { plain } = site;
  const swell = useDerivedValue(() => (plain ? pinned.get() : Math.max(1, more / k.get() ** 0.8)));
  return children(swell);
}

const styles = StyleSheet.create({
  wet: { position: 'absolute', left: 0, top: 0 },
});
