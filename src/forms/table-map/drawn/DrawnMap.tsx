import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { gather, inseparable, pileLevel, plateSize, reachAt, type Pile } from '../cluster';
import { markOf, marksFor, type Mark } from '../cuisine';
import { centredOn, clamp, fit, inBox } from '../geo';
import { ink } from '../palette';
import { PIN_BOX, pileSvg, pinLabel, pinSvg } from '../pinArt';
import type { Camera, MapPin, MapSurfaceProps } from '../provider/types';
import { MAT } from './london';
import { Placemat, ROSE_BOX, titleBox, type Window } from './Placemat';
import { fromSheet, SHEET, toSheet, Z0 } from './sheet';

/**
 * Our own map: the placemat, to drag, pinch and zoom, with a place setting for
 * every place. No key, no connection, nothing sent to anyone.
 *
 * How it stays sharp and quick. Three numbers on the UI thread say where the
 * map is looking (the middle, in sheet units, and the zoom), and one transform
 * moves the whole sheet by them. The printed paper is an SVG of only the part
 * in view, drawn for the zoom it was last at rest in; it is drawn again when the
 * map comes to rest or strays far from what was drawn, and because its place and
 * size are set in the same render as its contents, there is never a frame where
 * the old picture sits under the new position. Pins are placed on the sheet once
 * and shrunk by the opposite of the zoom, so they stay the size of a fingertip.
 */
const PIN = 52;
const CLOSEST = 15.5;
/** Less clear map than this, top to bottom, and the zoom keys would stand on everything else. */
const SHORT = 300;
/**
 * A finger on the map is read by the map itself, which works out which plate is
 * under it: that way a drag that starts on a plate still moves the map. In a
 * browser the plates take the pointer as well, so that they are real buttons to
 * a mouse, a keyboard and a screen reader; a press made with a pointer is still
 * left to the map, and only a key or a reader's press is acted on by the plate.
 */
const WEB = Platform.OS === 'web';
const byPointer = (event: GestureResponderEvent) => ((event?.nativeEvent as { detail?: number } | undefined)?.detail ?? 0) > 0;
/** How far past the window's edge the paper is drawn, as a share of the window. */
const SPARE = 0.6;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Drawn {
  window: Window;
  zoom: number;
  level: number;
  /** The middle of the map, in sheet units, when this was drawn. */
  x: number;
  y: number;
}

function windowFor(cx: number, cy: number, zoom: number, width: number, height: number): Window {
  const scale = 2 ** (zoom - Z0);
  const [w, h] = [(width / scale) * (1 + SPARE * 2), (height / scale) * (1 + SPARE * 2)];
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h };
}

function DrawnMapView(props: MapSurfaceProps) {
  const { width, height, pins, selectedId, flight, home, covered, onPressPin, onPressPile, onPressMap, onRest, title, front, keepClear, children } = props;
  const reduced = useReducedMotion();

  /**
   * The widest view: the whole mat on the table, with a little wood round it, in
   * the part of the room that is not under something. (Measured against the whole
   * room, a wide iPad with the menu along the bottom could not get all of London
   * into the strip of map above it.)
   */
  const widest = useMemo(
    () =>
      Z0 +
      Math.log2(
        Math.max(
          0.05,
          Math.min((width - covered.left - covered.right - 20) / SHEET.width, (height - covered.top - covered.bottom - 20) / SHEET.height),
        ),
      ),
    [width, height, covered],
  );
  /**
   * Where it opens. On the way in the mat fills what can be seen of the map,
   * edge to edge: the table only comes into sight when the map is drawn back.
   */
  const start = useMemo(() => {
    const seenW = Math.max(40, width - covered.left - covered.right);
    const seenH = Math.max(40, height - covered.top - covered.bottom);
    const cover = Z0 + Math.log2(Math.max(seenW / SHEET.width, seenH / SHEET.height)) + 0.03;
    const zoom = clamp(Math.max(home.zoom, cover), widest, CLOSEST);
    const scale = 2 ** (zoom - Z0);
    const at = toSheet(home);
    // The middle of what can be seen is off the map's own middle by half of what lies over it.
    const [ox, oy] = [(covered.left - covered.right) / 2 / scale, (covered.top - covered.bottom) / 2 / scale];
    const [hw, hh] = [Math.min(SHEET.width / 2, seenW / 2 / scale), Math.min(SHEET.height / 2, seenH / 2 / scale)];
    return {
      x: clamp(clamp(at.x + ox, hw, SHEET.width - hw) - ox, 0, SHEET.width),
      y: clamp(clamp(at.y + oy, hh, SHEET.height - hh) - oy, 0, SHEET.height),
      zoom,
    };
    // Only where it opens: a card coming out later does not move it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, widest]);

  const cx = useSharedValue(start.x);
  const cy = useSharedValue(start.y);
  const z = useSharedValue(start.zoom);

  const [drawn, setDrawn] = useState<Drawn>(() => ({
    window: windowFor(start.x, start.y, start.zoom, width, height),
    zoom: start.zoom,
    level: pileLevel(start.zoom),
    x: start.x,
    y: start.y,
  }));

  const size = useRef({ width, height });
  useEffect(() => {
    size.current = { width, height };
  }, [width, height]);
  const resting = useRef(onRest);
  useEffect(() => {
    resting.current = onRest;
  }, [onRest]);

  /** Whether the map has been anywhere yet: moved by a finger, a key, the wheel, or flown. */
  const beenMoved = useRef(false);

  /** Draw the paper again for where the map is now. */
  const redraw = useCallback((x: number, y: number, zoom: number, atRest: boolean) => {
    const { width: w, height: h } = size.current;
    setDrawn({ window: windowFor(x, y, zoom, w, h), zoom, level: pileLevel(zoom), x, y });
    if (atRest) {
      beenMoved.current = true;
      resting.current({ ...fromSheet(x, y), zoom });
    }
  }, []);

  const rest = useCallback(() => {
    'worklet';
    scheduleOnRN(redraw, cx.get(), cy.get(), z.get(), true);
  }, [cx, cy, redraw, z]);

  const hold = useCallback(() => {
    'worklet';
    cancelAnimation(cx);
    cancelAnimation(cy);
    cancelAnimation(z);
  }, [cx, cy, z]);

  // A new room (the window was turned, the drawer moved): draw for it, keeping the view.
  const roomDrawn = useRef({ width, height });
  useEffect(() => {
    // Not on the way in: the first drawing was made for this room.
    if (roomDrawn.current.width === width && roomDrawn.current.height === height) return;
    roomDrawn.current = { width, height };
    const zoom = clamp(z.get(), widest, CLOSEST);
    z.set(zoom);
    redraw(cx.get(), cy.get(), zoom, false);
  }, [width, height, widest, cx, cy, z, redraw]);

  // The host may only learn the size of the room a moment after the map is up.
  // Until the map has been moved, it opens afresh on wherever "home" now is.
  const openedAt = useRef(home);
  useEffect(() => {
    if (openedAt.current === home) return;
    openedAt.current = home;
    if (beenMoved.current) return;
    cx.set(start.x);
    cy.set(start.y);
    z.set(start.zoom);
    redraw(start.x, start.y, start.zoom, false);
    // Whoever keeps note of where the map is hears of it, though it does not count as a move.
    resting.current({ ...fromSheet(start.x, start.y), zoom: start.zoom });
  }, [home, start, cx, cy, z, redraw]);

  // While it moves: draw again when it has gone half-way to the edge of what was drawn, or zoomed a good way.
  const drawnFor = useSharedValue({ x: start.x, y: start.y, zoom: start.zoom });
  useEffect(() => {
    drawnFor.set({ x: drawn.window.x + drawn.window.width / 2, y: drawn.window.y + drawn.window.height / 2, zoom: drawn.zoom });
  }, [drawn, drawnFor]);
  useAnimatedReaction(
    () => {
      const was = drawnFor.get();
      const scale = 2 ** (z.get() - Z0);
      const far = Math.abs(cx.get() - was.x) * scale > width * SPARE * 0.55 || Math.abs(cy.get() - was.y) * scale > height * SPARE * 0.55;
      return far || Math.abs(z.get() - was.zoom) > 0.55;
    },
    (stale, before) => {
      if (stale && !before) scheduleOnRN(redraw, cx.get(), cy.get(), z.get(), false);
    },
    [width, height],
  );

  const sheetStyle = useAnimatedStyle(() => {
    const scale = 2 ** (z.value - Z0);
    return {
      transform: [
        { translateX: width / 2 - SHEET.width / 2 + (SHEET.width / 2 - cx.value) * scale },
        { translateY: height / 2 - SHEET.height / 2 + (SHEET.height / 2 - cy.value) * scale },
        { scale },
      ],
    };
  });
  /** Every pin is shrunk by as much as the sheet is enlarged, and from across town it is a side plate. */
  // (The opacity is said here too: a plate that has stepped back and comes forward again takes this style over the other's.)
  const pinStyle = useAnimatedStyle(() => ({ opacity: 1, transform: [{ scale: plateSize(z.value) / 2 ** (z.value - Z0) }] }));
  /** A plate of the state the list is not turned to steps back: smaller and fainter, and still there to press. */
  const backStyle = useAnimatedStyle(() => ({ opacity: 0.62, transform: [{ scale: (plateSize(z.value) * 0.8) / 2 ** (z.value - Z0) }] }));

  // ── Going somewhere ────────────────────────────────────────────────────────
  const flyTo = useCallback(
    (camera: Camera, ms = 720) => {
      const at = toSheet(camera);
      const to = { x: clamp(at.x, 0, SHEET.width), y: clamp(at.y, 0, SHEET.height), zoom: clamp(camera.zoom, widest, CLOSEST) };
      if (reduced || ms <= 0) {
        cx.set(to.x);
        cy.set(to.y);
        z.set(to.zoom);
        redraw(to.x, to.y, to.zoom, true);
        return;
      }
      const easing = Easing.inOut(Easing.cubic);
      cx.set(withTiming(to.x, { duration: ms, easing }));
      cy.set(withTiming(to.y, { duration: ms, easing }));
      z.set(
        withTiming(to.zoom, { duration: ms, easing }, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(redraw, to.x, to.y, to.zoom, true);
        }),
      );
    },
    [cx, cy, z, widest, reduced, redraw],
  );

  const flown = useRef(flight?.n);
  useEffect(() => {
    if (!flight || flight.n === flown.current) return;
    flown.current = flight.n;
    const seen = flight.to.filter((place) => inBox(MAT, place));
    if (seen.length === 0) return;
    const camera =
      seen.length === 1
        ? centredOn(seen[0], flight.zoom ?? Math.max(z.get(), 13.4), { width, height }, covered)
        : // Several at once: clear of the keys down the right-hand side as well.
          fit(seen, { width, height }, { covered: { ...covered, right: covered.right + 50 }, closest: 14.6, widest, margin: 40 });
    if (camera) flyTo(camera);
  }, [flight, covered, width, height, widest, z, flyTo]);

  const zoomBy = useCallback(
    (steps: number) => {
      haptic.tap();
      flyTo({ ...fromSheet(cx.get(), cy.get()), zoom: z.get() + steps }, 260);
    },
    [cx, cy, z, flyTo],
  );

  // ── Pins ───────────────────────────────────────────────────────────────────
  const marks = useMemo(() => props.marks ?? marksFor(pins.flatMap((pin) => (pin.cuisine ? [pin.cuisine] : []))), [props.marks, pins]);
  const onMat = useMemo(() => pins.filter((pin) => inBox(MAT, pin)), [pins]);
  const byId = useMemo(() => new Map(onMat.map((pin) => [pin.id, pin])), [onMat]);
  const piles = useMemo(() => gather(onMat, drawn.level, reachAt(drawn.level)), [onMat, drawn.level]);
  const plates = useMemo(() => piles.map((pile) => toSheet(pile)), [piles]);
  /**
   * Plates whose middle is under the header, the menu or a card, as the map last
   * came to rest. They cannot be seen, so a keyboard and a screen reader are not
   * sent to them either.
   */
  const outOfSight = useMemo(() => {
    const scale = 2 ** (drawn.zoom - Z0);
    const hidden = new Set<string>();
    piles.forEach((pile, at) => {
      const x = (plates[at].x - drawn.x) * scale + width / 2;
      const y = (plates[at].y - drawn.y) * scale + height / 2;
      if (x < covered.left || x > width - covered.right || y < covered.top || y > height - covered.bottom) hidden.add(pile.key);
    });
    return hidden;
  }, [piles, plates, drawn.x, drawn.y, drawn.zoom, width, height, covered]);

  const pressPile = useCallback(
    (pile: Pile) => {
      haptic.tap();
      if (pile.ids.length === 1) return onPressPin(pile.ids[0]);
      const members = pile.ids.flatMap((id) => byId.get(id) ?? []);
      if (inseparable(members) || z.get() >= CLOSEST - 0.3) return onPressPile(pile.ids);
      const camera = fit(members, size.current, { covered, closest: CLOSEST, widest, margin: 70 });
      if (camera) flyTo({ ...camera, zoom: Math.max(camera.zoom, z.get() + 1) }, 520);
    },
    [byId, covered, flyTo, onPressPile, onPressPin, widest, z],
  );

  const tapped = useCallback(
    (x: number, y: number) => {
      const scale = 2 ** (z.get() - Z0);
      const at = { x: cx.get() + (x - width / 2) / scale, y: cy.get() + (y - height / 2) / scale };
      let nearest: Pile | null = null;
      let least = 26;
      for (const pile of piles) {
        const spot = toSheet(pile);
        const away = Math.hypot(spot.x - at.x, spot.y - at.y) * scale;
        if (away < least) [nearest, least] = [pile, away];
      }
      if (nearest) pressPile(nearest);
      else onPressMap(fromSheet(clamp(at.x, 0, SHEET.width), clamp(at.y, 0, SHEET.height)));
    },
    [cx, cy, z, width, height, piles, pressPile, onPressMap],
  );

  // ── Touch ──────────────────────────────────────────────────────────────────
  const pan = usePanGesture({
    // Said here as well as on the detector: on the web the detector's own is lost when the gesture is set again.
    // @ts-expect-error -- taken, but not in the published type
    touchAction: 'none',
    maxPointers: 2,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      hold();
    },
    onUpdate: (event) => {
      'worklet';
      const scale = 2 ** (z.get() - Z0);
      cx.set(Math.min(SHEET.width, Math.max(0, cx.get() - event.changeX / scale)));
      cy.set(Math.min(SHEET.height, Math.max(0, cy.get() - event.changeY / scale)));
    },
    onDeactivate: (event) => {
      'worklet';
      const scale = 2 ** (z.get() - Z0);
      if (reduced || Math.hypot(event.velocityX, event.velocityY) < 140) {
        rest();
        return;
      }
      cx.set(withDecay({ velocity: -event.velocityX / scale, deceleration: 0.994, clamp: [0, SHEET.width] }));
      cy.set(
        withDecay({ velocity: -event.velocityY / scale, deceleration: 0.994, clamp: [0, SHEET.height] }, () => {
          'worklet';
          rest();
        }),
      );
    },
  });

  const zoomAbout = useCallback(
    (factor: number, x: number, y: number) => {
      'worklet';
      const before = 2 ** (z.get() - Z0);
      const zoom = Math.min(CLOSEST, Math.max(widest, z.get() + Math.log2(factor)));
      const after = 2 ** (zoom - Z0);
      // What is under the fingers stays under them.
      const [fx, fy] = [cx.get() + (x - width / 2) / before, cy.get() + (y - height / 2) / before];
      z.set(zoom);
      cx.set(Math.min(SHEET.width, Math.max(0, fx - (x - width / 2) / after)));
      cy.set(Math.min(SHEET.height, Math.max(0, fy - (y - height / 2) / after)));
    },
    [cx, cy, z, widest, width, height],
  );

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      hold();
    },
    onUpdate: (event) => {
      'worklet';
      zoomAbout(event.scaleChange, event.focalX, event.focalY);
    },
    onDeactivate: () => {
      'worklet';
      rest();
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    runOnJS: true,
    onActivate: (event) => {
      const scale = 2 ** (z.get() - Z0);
      const at = fromSheet(cx.get() + ((event.x - width / 2) / scale) * 0.5, cy.get() + ((event.y - height / 2) / scale) * 0.5);
      flyTo({ ...at, zoom: z.get() + 1 }, 320);
    },
  });
  const singleTap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (event) => tapped(event.x, event.y),
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pan, pinch, taps);

  // A mouse wheel or a trackpad pinch, in a browser.
  const holder = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      hold();
      zoomAbout(Math.exp(-step * (event.ctrlKey ? 0.012 : 0.0022)), event.clientX - bounds.left, event.clientY - bounds.top);
      clearTimeout(timer);
      timer = setTimeout(() => redraw(cx.get(), cy.get(), z.get(), true), 150);
    };
    // Gesture Handler reads Enter and Space anywhere inside the map as a tap in the
    // middle of it, which would put away the card a plate's own key press had just
    // brought out. The key stops here; the browser still presses the plate.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('keydown', onKey, true);
    };
  }, [cx, cy, z, hold, redraw, zoomAbout]);

  // The paper, placed and sized in the same render as it is drawn.
  const r = 2 ** (drawn.zoom - Z0);
  const paper = useMemo(() => {
    const [w, h] = [drawn.window.width * r, drawn.window.height * r];
    return {
      position: 'absolute' as const,
      left: drawn.window.x,
      top: drawn.window.y,
      width: w,
      height: h,
      // Shrunk about its top-left corner back into sheet units.
      transform: [{ translateX: -w / 2 }, { translateY: -h / 2 }, { scale: 1 / r }, { translateX: w / 2 }, { translateY: h / 2 }],
    };
  }, [drawn.window, r]);

  const named = drawn.zoom >= 13.2;

  // What stands over the paper and does not move with it: the form's keys and the map's own.
  const showKeys = height - covered.top - covered.bottom >= SHORT;
  const fixed = useMemo(
    () => [...(keepClear ?? []), ...(showKeys ? [{ left: width - covered.right - 58, top: covered.top + 6, width: 58, height: 100 }] : [])],
    [keepClear, showKeys, width, covered.right, covered.top],
  );
  /** The same, in the paper's own points as it was last drawn, for the lettering to keep clear of. */
  const clear = useMemo(
    () =>
      fixed.map((one) => ({
        x: drawn.x * r + one.left + one.width / 2 - width / 2,
        y: drawn.y * r + one.top + one.height / 2 - height / 2,
        half: one.width / 2,
        height: one.height,
      })),
    [fixed, drawn.x, drawn.y, r, width, height],
  );
  /** The title and the compass are printed whole or not at all: never cut by an edge, never half under a key. */
  const [titleWhole, roseWhole] = useMemo(() => {
    const whole = (box: { left: number; top: number; right: number; bottom: number }) => {
      const [left, right] = [(box.left - drawn.x) * r + width / 2, (box.right - drawn.x) * r + width / 2];
      const [top, bottom] = [(box.top - drawn.y) * r + height / 2, (box.bottom - drawn.y) * r + height / 2];
      if (left < covered.left + 6 || right > width - covered.right - 6 || top < covered.top + 6 || bottom > height - covered.bottom - 6) return false;
      return !fixed.some((one) => left < one.left + one.width && right > one.left && top < one.top + one.height && bottom > one.top);
    };
    return [whole(titleBox(title ?? '')), whole(ROSE_BOX)];
  }, [title, drawn.x, drawn.y, r, width, height, covered, fixed]);
  const words = props.words ?? { done: 'done', todo: 'to do' };

  return (
    <View style={[styles.room, { width, height }]}>
      <GestureDetector gesture={gesture} touchAction="none">
        <View ref={holder} style={styles.fill} collapsable={false}>
          <Animated.View pointerEvents={WEB ? 'box-none' : 'none'} style={[styles.sheet, sheetStyle]}>
            <View pointerEvents="none" style={paper}>
              <Placemat window={drawn.window} zoom={drawn.zoom} title={title ?? ''} avoid={plates} clear={clear} showTitle={titleWhole} showRose={roseWhole} />
            </View>
            {piles.map((pile) => (
              <PinView
                key={pile.key}
                pile={pile}
                pins={byId}
                marks={marks}
                selectedId={selectedId}
                named={named}
                words={words}
                style={pinStyle}
                backStyle={backStyle}
                front={front}
                hidden={outOfSight.has(pile.key)}
                onPress={pressPile}
              />
            ))}
          </Animated.View>
        </View>
      </GestureDetector>
      {children}
      {/* On a strip too short to hold them (a card open on a small phone) the keys step aside; a pinch still works. */}
      {showKeys ? (
        <View style={[styles.zoom, { top: covered.top + 10, right: covered.right + 10 }]} pointerEvents="box-none">
          <ZoomKey sign="+" label="Closer" onPress={() => zoomBy(1)} />
          <View style={styles.zoomRule} />
          <ZoomKey sign="−" label="Further away" onPress={() => zoomBy(-1)} />
        </View>
      ) : null}
    </View>
  );
}

function ZoomKey({ sign, label, onPress }: { sign: string; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={{ left: 1, right: 1 }} onPress={onPress} style={({ pressed }) => [styles.zoomKey, pressed && styles.pressed]}>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.zoomSign}>{sign}</Text>
    </Pressable>
  );
}

interface PinViewProps {
  pile: Pile;
  pins: ReadonlyMap<string, MapPin>;
  marks: ReadonlyMap<string, Mark>;
  selectedId: string | null;
  named: boolean;
  words: { done: string; todo: string };
  style: ReturnType<typeof useAnimatedStyle>;
  backStyle: ReturnType<typeof useAnimatedStyle>;
  /** The state the list is turned to: a plate of the other state steps back. */
  front?: 'todo' | 'done';
  /** Under something else on the screen: still drawn, but not offered to a keyboard or a reader. */
  hidden: boolean;
  onPress(pile: Pile): void;
}

const PinView = memo(function PinView({ pile, pins, marks, selectedId, named, words, style, backStyle, front, hidden, onPress }: PinViewProps) {
  const at = toSheet(pile);
  const members = pile.ids.flatMap((id) => pins.get(id) ?? []);
  const first = members[0];
  const selected = selectedId !== null && pile.ids.includes(selectedId);
  const xml = useMemo(() => {
    if (!first) return '';
    if (members.length === 1) return pinSvg({ mark: markOf(marks, first.cuisine), done: first.done, next: first.next, selected });
    const sameFood = members.every((one) => one.cuisine === first.cuisine);
    return pileSvg(members.length, { mark: sameFood ? markOf(marks, first.cuisine) : undefined, selected });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the members are the pile's, and a pile with other members has another key
  }, [pile.key, marks, selected, first?.done, first?.next, first?.cuisine]);
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  if (!first) return null;
  const label =
    members.length === 1
      ? pinLabel(first.title, { cuisine: first.cuisine, done: first.done, doneWord: words.done, todoWord: words.todo, next: first.next })
      : `${members.length} close together: ${members.slice(0, 3).map((one) => one.title).join(', ')}${members.length > 3 ? ' and more' : ''}`;
  // A stack with even one plate of the state in front stays forward; so does whatever is chosen.
  const back = !!front && !selected && members.every((one) => one.done !== (front === 'done'));
  const showName = members.length === 1 && (selected || (named && !back));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={selected}
      aria-hidden={hidden}
      focusable={!hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      onPress={(event) => {
        if (WEB && byPointer(event)) return;
        onPress(pile);
      }}
      style={[styles.pin, { left: at.x - PIN / 2, top: at.y - PIN / 2, zIndex: selected ? 4 : back ? 1 : first.next ? 3 : 2 }, back ? backStyle : style]}>
      <SvgXml xml={xml} width={PIN * (selected ? 1.16 : 1)} height={PIN * (selected ? 1.16 : 1)} viewBox={`0 0 ${PIN_BOX} ${PIN_BOX}`} />
      {showName ? (
        <View style={[styles.nameTag, { maxWidth: 150 * text }]}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.name}>
            {first.title}
          </Text>
        </View>
      ) : null}
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  room: { overflow: 'hidden', backgroundColor: ink.table },
  fill: { ...StyleSheet.absoluteFill },
  sheet: { position: 'absolute', left: 0, top: 0, width: SHEET.width, height: SHEET.height },
  pin: { position: 'absolute', width: PIN, height: PIN, alignItems: 'center', justifyContent: 'center' },
  nameTag: {
    position: 'absolute',
    top: PIN - 7,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ink.sepia,
    borderRadius: 2,
  },
  name: { fontFamily: font.sofia.bold, fontSize: 12.5, lineHeight: 15, letterSpacing: 0.4, color: ink.sepia },
  zoom: {
    position: 'absolute',
    right: 10,
    width: 44,
    backgroundColor: ink.card,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: ink.sepia,
    boxShadow: '1px 2px 0 rgba(46,34,27,0.35)',
  },
  zoomKey: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomRule: { height: 1, marginHorizontal: 7, backgroundColor: ink.tomato },
  zoomSign: { fontFamily: font.dmSerif.regular, fontSize: 26, lineHeight: 30, color: ink.sepia },
  pressed: { opacity: 0.55 },
});

export default memo(DrawnMapView);
