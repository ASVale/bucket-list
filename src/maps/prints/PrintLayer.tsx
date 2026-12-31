import { memo, useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import type { Camera } from '../canvas/useCamera';
import { scaleOfLevel } from '../geo/cluster';
import { frameBox } from '../geo/view';
import { hashOf } from '../pins/art';
import { gatherPrints, printSize, type PrintPile, type PrintPlace } from './gather';

export interface PrintLook {
  /** The head of the pin a print hangs from. */
  pin(id: string): string;
  /** The number on a pile that holds more than it shows. */
  badge: { fill: string; ink: string; font: string };
}

interface Options {
  camera: Camera;
  places: readonly PrintPlace[];
  look: PrintLook;
  selectedId: string | null;
  /** What the chrome covers, so that a pile opened up is framed clear of it. */
  margin: { top: number; right: number; bottom: number; left: number };
  onSelect(id: string): void;
}

/**
 * A person's own photographs, pinned to the map where they were taken. Give
 * `layer` to the map as its children and `intercept` as its `intercept`: the
 * prints take no touches themselves, so dragging the map by one works, and a
 * tap on one is handed back here.
 */
export function usePrints({ camera, places, look, selectedId, margin, onSelect }: Options) {
  const zoom = scaleOfLevel(camera.level);
  const size = printSize(camera.level);
  const piles = useMemo(() => gatherPrints(places, zoom, size * 0.92, selectedId), [places, zoom, size, selectedId]);
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const { current, flyTo, limits } = camera;

  const intercept = useCallback(
    (x: number, y: number): boolean => {
      const view = current();
      // The last drawn is on top.
      for (let i = piles.length - 1; i >= 0; i--) {
        const pile = piles[i];
        const left = pile.x * view.k + view.tx - size / 2 - 6;
        const top = pile.y * view.k + view.ty - 4;
        if (x < left || x > left + size + 12 || y < top || y > top + size + 16) continue;
        if (pile.ids.length === 1) {
          onSelect(pile.ids[0]);
          return true;
        }
        const members = pile.ids.map((id) => byId.get(id)).filter((place): place is PrintPlace => !!place);
        const box = {
          x0: Math.min(...members.map((place) => place.x)),
          y0: Math.min(...members.map((place) => place.y)),
          x1: Math.max(...members.map((place) => place.x)),
          y1: Math.max(...members.map((place) => place.y)),
        };
        const pad = size + 20;
        const open = frameBox(
          box,
          limits,
          { top: margin.top + 16, right: margin.right + pad, bottom: margin.bottom + pad + 20, left: margin.left + pad },
          Math.min(limits.maxK, view.k * 6),
        );
        if (open.k < view.k * 1.25) {
          // As close as the map goes, and still one on another: take them in turn.
          const turn = pile.ids.indexOf(selectedId ?? '');
          onSelect(pile.ids[(turn + 1) % pile.ids.length]);
        } else {
          flyTo(open, 520);
        }
        return true;
      }
      return false;
    },
    [byId, current, flyTo, limits, margin, onSelect, piles, selectedId, size],
  );

  const layer = useMemo(
    () => (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {piles.map((pile) => (
          <Pinned key={pile.key} pile={pile} size={size} camera={camera} look={look} lifted={selectedId !== null && pile.ids[0] === selectedId} />
        ))}
      </View>
    ),
    [piles, size, camera, look, selectedId],
  );
  return { layer, intercept, piles };
}

const tiltOf = (id: string, salt: number) => ((hashOf(id, salt) % 140) / 10 - 7) * 0.9;

/** A pile of prints hanging from one pin. */
const Pinned = memo(function Pinned(props: { pile: PrintPile; size: number; camera: Camera; look: PrintLook; lifted: boolean }) {
  const { pile, size, camera, look, lifted } = props;
  const { k, tx, ty } = camera;
  const { x, y } = pile;
  // Read here and not in a helper: on the web only values read in this body are followed.
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x * k.get() + tx.get() }, { translateY: y * k.get() + ty.get() }],
  }));
  const top = pile.shown[0];
  if (!top) return null;
  const under = pile.shown.slice(1).reverse();
  const more = pile.count - pile.shown.length;
  const border = Math.max(2, Math.round(size * 0.06));
  const whole = size + border * 2;
  return (
    <Animated.View pointerEvents="none" style={[styles.at, style]}>
      <View style={{ width: whole, marginLeft: -whole / 2, marginTop: 3, transform: [{ scale: lifted ? 1.08 : 1 }] }}>
        {under.map((picture, index) => (
          <View key={picture.id} style={[styles.under, { transform: [{ rotate: `${tiltOf(picture.id, 3) + (index % 2 ? 9 : -8)}deg` }] }]}>
            <Print picture={picture} size={size} />
          </View>
        ))}
        <View style={{ transformOrigin: 'top center', transform: [{ rotate: `${tiltOf(top.id, 1) * 0.6}deg` }] }}>
          <Print picture={top} size={size} />
        </View>
        {more > 0 || pile.ids.length > 1 ? (
          <View style={[styles.badge, { backgroundColor: look.badge.fill, borderColor: look.badge.ink }]}>
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.count, { fontFamily: look.badge.font, color: look.badge.ink }]}>
              {pile.count}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.pin, { backgroundColor: look.pin(pile.ids[0]) }]}>
        <View style={styles.shine} />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  under: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top center' },
  // A round-headed pin, lit from the top left like everything else in the app.
  pin: {
    position: 'absolute',
    left: -5.5,
    top: -5.5,
    width: 11,
    height: 11,
    borderRadius: 5.5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.45)',
    boxShadow: '1.5px 2.5px 2px rgba(0,0,0,0.45), inset -1.5px -2px 2px rgba(0,0,0,0.3)',
  },
  shine: { position: 'absolute', left: 2.2, top: 1.8, width: 3.2, height: 3.2, borderRadius: 1.6, backgroundColor: 'rgba(255,255,255,0.8)' },
  badge: {
    position: 'absolute',
    right: -7,
    bottom: -7,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 1px 2px rgba(0,0,0,0.5)',
  },
  count: { fontSize: 11, lineHeight: 14 },
});
