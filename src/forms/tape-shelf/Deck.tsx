import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import type { ListViewLink } from '../contract';
import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { useCabinet } from './cabinet';
import { deckSheet, doorSheet, KEY_DEEP, keySheet, noteSheet } from './draw/furniture';
import { spineParts } from './draw/tape';
import { Dymo, dymoSize } from './Dymo';
import type { Metrics } from './metrics';
import { Moving, type Move } from './Moving';
import { C } from './palette';
import { TapeSpine } from './Spine';
import { said } from './wording';

/** The recorder, with whatever is next in its mouth. */
export function Deck({ m, next, move, out, views, onPull, onSnap, onGone, held }: {
  m: Metrics;
  next: ItemView | null;
  /** Set while the tape in the machine is being put in its sleeve. */
  move: Move | null;
  out: boolean;
  views: ListViewLink[];
  onPull(item: ItemView, from: unknown): void;
  onSnap(item: ItemView): void;
  onGone(): void;
  held(node: ViewInstance | null): void;
}) {
  const { faces, words, reduced, row } = useCabinet();
  const grown = useGrown();
  const { deck, slot, readout, note } = m;
  const [bent, setBent] = useState(false);
  const [initial] = useState(next?.id);
  const tapeX = slot.x + (slot.w - m.tape) / 2;
  const tapeY = slot.y + (slot.h - row) / 2 + 1.5;
  const { tab } = spineParts(m.tape, row);
  const machine = dymoSize(words.machine, 9.5 * grown, 200 * grown);
  return (
    <View style={{ position: 'absolute', left: deck.x, top: deck.y, width: deck.w, height: deck.h }}>
      <SheetImage sheet={deckSheet({ w: deck.w, h: deck.h, slot, readout: readout ?? { x: -200, y: 0, w: 10, h: 10 } }, faces)} />
      <Lamp x={Math.max((slot.x + slot.w + deck.w) / 2, deck.w - 32)} y={slot.y + slot.h / 2} on={Boolean(next)} />
      {readout ? <Readout box={readout} loaded={Boolean(next)} /> : null}

      {next ? (
        <Loaded key={next.id} still={next.id === initial} x={tapeX} y={tapeY} width={m.tape}>
          {move ? (
            <Moving item={next} width={m.tape} way="sleeve" snapped={move.snapped} closeUp={false} onGone={onGone} />
          ) : (
            <Pressable
              ref={held}
              accessibilityRole="button"
              accessibilityLabel={`In the machine: ${said(next, words)}. Pull it out`}
              onPress={(event) => onPull(next, event)}
              style={{ width: m.tape, height: row, opacity: out ? 0 : 1 }}>
              <TapeSpine item={next} width={m.tape} first />
              {bent ? <View style={[styles.bent, { left: tab.x - 1, top: tab.y - 1, width: tab.w + 2, height: tab.h + 2 }]} /> : null}
            </Pressable>
          )}
        </Loaded>
      ) : (
        <View style={{ position: 'absolute', left: slot.x, top: slot.y }}><SheetImage sheet={doorSheet(slot.w, slot.h)} /></View>
      )}

      {next ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Snap the tab: ${next.title} ${words.done}`}
          disabled={Boolean(move) || out}
          onPressIn={() => {
            setBent(true);
            haptic.step();
          }}
          onPressOut={() => setBent(false)}
          onPress={() => onSnap(next)}
          style={{ position: 'absolute', left: note.x, top: note.y - 5, width: note.w, height: Math.max(48, note.h + 12) }}>
          <View style={{ top: 5, width: note.w, height: note.h, transformOrigin: '20% 0%', transform: [{ rotate: bent && !reduced ? '-3.4deg' : '-1.6deg' }] }}>
            <SheetImage sheet={noteSheet(note.w, note.h, Math.max(12, tapeX + tab.x + tab.w / 2 - note.x))} />
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} adjustsFontSizeToFit style={[styles.note, { height: note.h }]}>{words.snap}</Text>
          </View>
        </Pressable>
      ) : null}

      {m.views.many > 0 ? (
        <View style={[styles.views, { left: m.views.x, top: m.views.y }]}>
          {views.map((view) => <ViewKey key={view.id} view={view} each={m.views.each} />)}
        </View>
      ) : null}

      <View pointerEvents="none" style={{ position: 'absolute', left: 7, top: -machine.h * 0.62 }}>
        <Dymo text={next ? words.machine : 'NOTHING IN'} colour={C.dymoBlue} size={9.5 * grown} room={200 * grown} tilt={-0.8} />
      </View>
    </View>
  );
}

/** The next tape is pushed home; not the first time, when it was there already. */
function Loaded({ still, x, y, width, children }: { still: boolean; x: number; y: number; width: number; children: ReactNode }) {
  const { reduced, row } = useCabinet();
  const home = useSharedValue(still || reduced ? 1 : 0);
  useEffect(() => {
    if (still || reduced) return;
    home.set(withSpring(1, { damping: 17, stiffness: 170 }));
    const timer = setTimeout(haptic.thud, 260);
    return () => clearTimeout(timer);
  }, [still, home, reduced]);
  const style = useAnimatedStyle(() => {
    const t = home.value;
    return { opacity: Math.min(1, t * 4), transform: [{ translateY: (1 - t) * 40 }, { scale: 1.09 - 0.09 * t }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width, height: row }, style]}>{children}</Animated.View>;
}

/** Nobody has ever set the clock. */
function Readout({ box, loaded }: { box: { x: number; y: number; w: number; h: number }; loaded: boolean }) {
  const { reduced } = useCabinet();
  const blink = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    blink.set(withRepeat(withSequence(withTiming(1, { duration: 620 }), withTiming(0.1, { duration: 40 }), withTiming(0.1, { duration: 480 }), withTiming(1, { duration: 40 })), -1));
    return () => blink.set(1);
  }, [blink, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: blink.value }));
  return (
    <View pointerEvents="none" aria-hidden style={[styles.readout, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
      <Svg width={9} height={11}><Path d={loaded ? 'M1 1l7 4.5L1 10Z' : 'M1 2h7v7H1Z'} fill={C.readout} opacity={loaded ? 0.95 : 0.4} /></Svg>
      <Animated.View style={style}><Text allowFontScaling={false} style={styles.digits}>12:00</Text></Animated.View>
    </View>
  );
}

function Lamp({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 12, top: y - 12 }}>
      <Svg width={24} height={24}>
        {on ? <Path d="M12 3a9 9 0 1 0 .01 0Z" fill="#FF3B22" opacity={0.22} /> : null}
        <Path d="M12 7.6a4.4 4.4 0 1 0 .01 0Z" fill="#050505" />
        <Path d="M12 9a3 3 0 1 0 .01 0Z" fill={on ? '#FF4A32' : '#4A1710'} />
        <Path d="M10.6 11a1.6 1.6 0 0 1 1.4-1.3" stroke="#FFD9CF" strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={on ? 0.95 : 0.4} />
      </Svg>
    </View>
  );
}

/** The other views of the list, on the keys of the machine. */
function ViewKey({ view, each }: { view: ListViewLink; each: number }) {
  const [down, setDown] = useState(false);
  const { icon: Icon } = view;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={view.label}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        haptic.tap();
        view.onPress();
      }}
      style={[styles.viewKey, { width: each, height: each }]}>
      <View style={{ width: each - 5, height: each - 8 + KEY_DEEP }}>
        <SheetImage sheet={keySheet(each - 5, each - 8, 'black', down)} />
        <View pointerEvents="none" style={[styles.viewFace, { height: each - 8, transform: [{ translateY: down ? KEY_DEEP - 1 : 0 }] }]}>
          <Icon size={17} color="#ECEBE5" strokeWidth={2} />
          <Text maxFontSizeMultiplier={each / 44} numberOfLines={1} style={styles.viewName}>{view.label}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bent: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  note: { fontFamily: font.caveat.bold, fontSize: 15.5, lineHeight: 15.5, color: C.noteInk, textAlign: 'center', paddingHorizontal: 7, paddingTop: 3 },
  views: { position: 'absolute', flexDirection: 'row' },
  viewKey: { alignItems: 'center', justifyContent: 'center' },
  viewFace: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  viewName: { fontFamily: font.archivo.bold, fontSize: 8, lineHeight: 10, letterSpacing: 0.1, color: '#D6D5CE' },
  readout: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  digits: { fontFamily: font.shareTech.regular, fontSize: 18, lineHeight: 22, color: C.readout, textShadowColor: 'rgba(80,240,220,0.8)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } },
});
