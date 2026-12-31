import IconDice5 from '@tabler/icons-react-native/IconDice5';
import { use, useCallback, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';
import { opens } from '@/ui/a11y/useModal';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { Drawn, Words } from './Drawn';
import { benchSheet, boxInsideSheet, cardHolderSheet, catchSheet, tapeSheet, toolboxSheet } from './draw/board';
import { castSheet, toolSheet } from './draw/tools';
import { evenWidth, fitLines, LABEL_LEADING, LABEL_TAIL } from './lettering';
import { accentOf } from './HungTool';
import type { Metrics } from './metrics';
import { C } from './palette';
import { toolHeight } from './size';
import { Stencil } from './Stencil';
import { toolFor } from './tools/match';
import { TOOLS } from './tools/shapes';
import type { Hanging } from './useHanging';
import { BoardWordsContext } from './wording';

const MARGIN = 9;
const LEAN = -23;

function places(m: Metrics) {
  const w = m.width - MARGIN * 2;
  const bay = Math.min(150, w * 0.375);
  const tool = m.compact ? 58 : 68;
  return { w, bay, tool, top: m.height - m.bench.bottom - m.bench.box };
}

/** Where the next tool stands in the box, for whatever takes it out. */
export function boxSpot(m: Metrics) {
  const { bay, tool, top } = places(m);
  return { x: MARGIN + bay / 2 + 2, y: top - toolHeight(tool) * 0.27, lean: LEAN, scale: tool / m.tool.w };
}

export interface BenchProps {
  metrics: Metrics;
  /** The jobs already done are the ones on show, so it swings over those. */
  overDone: boolean;
  next: BoardSlot | null;
  /** The next tool is out of the box. */
  out: boolean;
  hanging: Hanging;
  hint: boolean;
  onFind(id: string): void;
  onSwing(): void;
}

/**
 * The toolbox on the bench. The next job's tool stands in it, ready to be
 * dragged up to its outline; the rest of the front works the lamp.
 */
export function Bench({ metrics: m, overDone, next, out, hanging, hint, onFind, onSwing }: BenchProps) {
  const copy = use(BoardWordsContext);
  const { w, bay, tool: toolW, top } = places(m);
  const { box } = m.bench;
  const spot = boxSpot(m);
  const { finger, held, takeFromBox } = hanging;
  const areaTop = spot.y - toolHeight(toolW) / 2 - 4;
  const areaH = top + box - areaTop;

  const dragged = useRef(false);
  const take = useCallback(() => {
    dragged.current = true;
    if (next) takeFromBox(next);
  }, [next, takeFromBox]);
  const pan = usePanGesture({
    enabled: next !== null,
    minDistance: 7,
    onActivate: (event) => {
      'worklet';
      finger.set({ x: MARGIN + event.x, y: areaTop + event.y, board: false });
      held.set(true);
      scheduleOnRN(take);
    },
    onUpdate: (event) => {
      'worklet';
      finger.set({ x: MARGIN + event.x, y: areaTop + event.y, board: false });
    },
    onFinalize: () => {
      'worklet';
      held.set(false);
    },
  });

  const id = next?.id ?? '';
  const tool = next ? toolFor(next.item.title, next.item.tags) : null;
  const left = next ? bay : 0;
  const button = w - left;
  // Set larger, the line under it takes two, and the lettering all the room there is.
  const large = m.text > 1;
  const beside = button - (large || button < 210 ? 58 : 74);
  const under = overDone ? copy.landsDone : copy.lands;
  // A tenth over, for the space between its letters.
  const underW = large ? evenWidth(under.toUpperCase(), 13 * m.text * 1.1, beside, 2) : beside;
  const holder = { w: bay - 13, h: box - (m.compact ? 14 : 20) };
  const words = next ? fitLines(next.item.title, { width: holder.w - 12, size: 16 * m.text, height: holder.h - 7 - 13 * m.text, least: 0.72 }) : null;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: m.bench.bottom + 9 }}>
        <Drawn sheet={benchSheet(m.width, m.bench.bottom + 9)} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: MARGIN + 4, top: top - 9, width: w - 8, height: 30 }}>
        <Drawn sheet={boxInsideSheet(w - 8, 30)} />
      </View>
      {tool && !out ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: spot.x - toolW / 2, top: spot.y - toolHeight(toolW) / 2, width: toolW, height: toolHeight(toolW), transform: [{ rotate: `${LEAN}deg` }] }}>
          <Drawn sheet={castSheet(tool, toolW, 2)} x={4} y={5} opacity={0.5} />
          <Drawn sheet={toolSheet(tool, accentOf(id), toolW)} />
        </View>
      ) : null}
      {hint && next ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: MARGIN + bay + 2, top: top - 42 * m.text, width: 196 * m.text, height: 30 * m.text, transform: [{ rotate: '-1.6deg' }] }}>
          <Drawn sheet={tapeSheet(196 * m.text, 30 * m.text, 2)} />
          <Words style={[styles.hint, { fontSize: 16.5 * m.text, lineHeight: 29 * m.text }]}>{copy.hint}</Words>
        </View>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: MARGIN, top, width: w, height: box }}>
        <Drawn sheet={toolboxSheet(w, box)} />
        {(next ? [left + button * 0.16, left + button * 0.84] : [button * 0.09, button * 0.91]).map((x) => (
          <Drawn key={x} sheet={catchSheet(20)} x={x - 10} y={-5} />
        ))}
      </View>

      {next && tool && words ? (
        <GestureDetector gesture={pan} touchAction="none">
          <View style={{ position: 'absolute', left: MARGIN, top: areaTop, width: bay, height: areaH }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Next out of the box: ${next.item.title}${copy.home ? `, ${TOOLS[tool].name}` : ''}`}
              accessibilityHint={`Finds its outline on the board. Drag it there when it is ${copy.done}.`}
              onPressIn={() => {
                dragged.current = false;
              }}
              onPress={() => {
                if (dragged.current) return;
                haptic.tap();
                onFind(next.id);
              }}
              style={StyleSheet.absoluteFill}>
              <View style={{ position: 'absolute', left: 9, bottom: m.compact ? 7 : 10, width: holder.w, height: holder.h }}>
                <Drawn sheet={cardHolderSheet(holder.w, holder.h)} />
                <View style={styles.card}>
                  <Words style={[styles.eyebrow, { fontSize: 12 * m.text, lineHeight: 13 * m.text }]}>Next up</Words>
                  <Words numberOfLines={words.lines} style={[styles.job, { maxWidth: evenWidth(next.item.title, words.size, holder.w - 12, words.lines) + 8, fontSize: words.size, lineHeight: words.size * LABEL_LEADING }]}>
                    {next.item.title}
                  </Words>
                </View>
              </View>
            </Pressable>
          </View>
        </GestureDetector>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={overDone ? copy.swingDone : copy.swing}
        onPress={(event) => {
          opens(event);
          haptic.tap();
          onSwing();
        }}
        style={({ pressed }) => [
          styles.swing,
          { left: MARGIN + left, top, width: button, height: box, transform: [{ translateY: pressed ? 1.5 : 0 }] },
        ]}>
        <IconDice5 size={Math.min(27, button * 0.12)} color={C.cream} strokeWidth={1.9} />
        <View style={{ gap: 5 }}>
          <Stencil text="Swing the lamp" color="#FBEFD2" width={beside} size={(m.compact ? 13 : 15) * m.text} minSize={8} />
          <Words numberOfLines={large ? 2 : 1} style={[styles.sub, large ? { width: underW, fontSize: 13 * m.text, lineHeight: 14.5 * m.text } : { fontSize: Math.min(13, (button - 56) / 11.2) }]}>
            {under}
          </Words>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: { paddingHorizontal: 4, fontFamily: font.barlow.semibold, color: C.ink, textAlign: 'center' },
  card: { flex: 1, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontFamily: font.barlow.bold, letterSpacing: 1.2, textTransform: 'uppercase', color: '#8A1A12' },
  job: { ...LABEL_TAIL, paddingHorizontal: 4, fontFamily: font.barlow.semibold, color: C.ink, textAlign: 'center' },
  swing: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  sub: { fontFamily: font.barlow.semibold, letterSpacing: 0.7, textTransform: 'uppercase', color: '#FFDDBE' },
});
