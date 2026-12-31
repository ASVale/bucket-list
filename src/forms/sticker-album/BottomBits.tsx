import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import type { Collection } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import type { BoardPage, BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { HoloFoil } from './HoloFoil';
import type { Metrics } from './metrics';
import { PacketArt } from './PacketArt';
import { C, numberOf } from './palette';
import { Slant } from './Slant';

/** One tiny sticker per page: solid once the page is full, tall when open. */
export const PageMarks = memo(function PageMarks({
  pages,
  current,
  metrics: m,
  onTurn,
}: {
  pages: BoardPage[];
  current: number;
  metrics: Metrics;
  onTurn(index: number): void;
}) {
  const page = pages[current];
  const step = (by: number) => onTurn(Math.max(0, Math.min(pages.length - 1, current + by)));
  return (
    <View
      style={[styles.marks, { left: m.dots.x, top: m.dots.y, width: m.dots.w, height: m.dots.h }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Album pages"
      accessibilityValue={{ text: `Page ${current + 1} of ${pages.length}, ${page?.section.title ?? 'no section'}` }}
      accessibilityActions={[
        { name: 'increment', label: 'Next page' },
        { name: 'decrement', label: 'Previous page' },
      ]}
      onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <TurnButton direction={-1} disabled={current === 0} onPress={() => step(-1)} />
      <View style={styles.markRow}>
        {pages.map((entry) => {
          const here = entry.index === current;
          const full = entry.got === entry.slots.length;
          return (
            <View
              key={entry.index}
              style={[
                styles.mark,
                full && styles.markFull,
                here && styles.markHere,
                here && full && styles.markFull,
              ]}
            />
          );
        })}
      </View>
      <TurnButton direction={1} disabled={current >= pages.length - 1} onPress={() => step(1)} />
    </View>
  );
});

function TurnButton({ direction, disabled, onPress }: { direction: 1 | -1; disabled: boolean; onPress(): void }) {
  const Icon = direction === 1 ? IconChevronRight : IconChevronLeft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction === 1 ? 'Next page' : 'Previous page'}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ ...styles.turn, opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}>
      <Icon size={20} color={C.grey} strokeWidth={2.4} />
    </Pressable>
  );
}

/** The next one you are after, with a way to stick it in without holding. */
export const WantedStrip = memo(function WantedStrip({
  slot,
  metrics: m,
  wording,
  onShow,
  onStick,
}: {
  slot: BoardSlot;
  metrics: Metrics;
  wording: Collection['wording'];
  onShow(slot: BoardSlot): void;
  onStick(slot: BoardSlot): void;
}) {
  const { item } = slot;
  return (
    <View style={[styles.strip, { left: m.strip.x, top: m.strip.y, width: m.strip.w, height: m.strip.h }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Wanted: number ${numberOf(item, slot.position)}, ${item.title}. Turn to its page.`}
        onPress={() => {
          haptic.tap();
          onShow(slot);
        }}
        style={({ pressed }) => [styles.stripText, pressed && { opacity: 0.7 }]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={m.grown > 1} style={styles.wanted}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.wantedLabel}>Wanted: </Text>
          {`no. ${numberOf(item, slot.position)} ${item.title}`}
        </Text>
        {item.subtitle ? (
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={m.grown > 1} style={styles.wantedGround}>
            {item.subtitle}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Stick in ${item.title}: ${wording.done}`}
        onPress={() => onStick(slot)}
        style={({ pressed }) => [styles.stickTarget, pressed && { transform: [{ scale: 0.95 }] }]}>
        <View style={[styles.stickButton, { height: 32 * m.grown }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.stickText}>Stick it in</Text>
        </View>
      </Pressable>
    </View>
  );
});

/** What takes the strip's place when nothing is wanted any more. */
export function CompleteStrip({ metrics: m, total }: { metrics: Metrics; total: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`Album complete. All ${total} stuck in.`}
      style={[styles.complete, { left: m.strip.x, top: m.strip.y, width: m.strip.w, height: m.strip.h }]}>
      <HoloFoil width={m.strip.w} height={m.strip.h} live />
      <Slant size={18} color={C.ink}>
        Album complete
      </Slant>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.completeCount}>{`${total}/${total}`}</Text>
    </View>
  );
}

/** The sealed packet at the foot of the page. */
export const ClosedPacket = memo(function ClosedPacket({
  metrics: m,
  nothingLeft,
  next,
  onOpen,
}: {
  metrics: Metrics;
  nothingLeft: boolean;
  next: string;
  onOpen(event: GestureResponderEvent): void;
}) {
  const { x, y, w, h } = m.packet;
  const small = nothingLeft ? 'Nothing left to find, only doubles' : `Picks your next ${next}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open a packet. ${small}.`}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.packet,
        { left: x, top: y, width: w, height: h },
        { transform: [{ rotate: '-1.4deg' }, { scale: pressed ? 0.975 : 1 }] },
      ]}>
      <View style={[StyleSheet.absoluteFill, styles.packetShadow]} />
      <View style={StyleSheet.absoluteFill}>
        <PacketArt width={w} height={h} ends="sides" />
      </View>
      <Slant size={h < 56 * m.grown ? 18 : 20} color={C.white} style={styles.packetTitle}>
        Open a packet
      </Slant>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.packetSmall}>{small}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  marks: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  // 44 across and down, taking up no more of the row than the arrow does.
  turn: { width: 44, height: 44, marginVertical: -11, marginHorizontal: -2, alignItems: 'center', justifyContent: 'center' },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mark: {
    width: 7,
    height: 9,
    borderRadius: 1.5,
    borderWidth: 1.2,
    borderColor: '#A8A08A',
  },
  markFull: { backgroundColor: C.blue, borderColor: C.blue },
  markHere: {
    width: 11,
    height: 14,
    backgroundColor: C.ink,
    borderColor: C.ink,
    transform: [{ rotate: '6deg' }],
  },
  strip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 13,
    paddingRight: 7,
    borderRadius: 10,
    backgroundColor: C.navy,
    boxShadow: '0px 2px 5px rgba(40,30,10,0.28)',
  },
  stripText: { flex: 1, height: '100%', justifyContent: 'center' },
  wanted: { fontFamily: font.outfit.semibold, fontSize: 14, lineHeight: 18, color: C.cream },
  wantedLabel: { color: C.yellow },
  wantedGround: { fontFamily: font.outfit.medium, fontSize: 11.5, lineHeight: 15, color: '#B8C0DA' },
  stickTarget: { height: 44, marginVertical: -2, justifyContent: 'center' },
  stickButton: {
    paddingHorizontal: 11,
    borderRadius: 4,
    justifyContent: 'center',
    backgroundColor: C.white,
    transform: [{ rotate: '1.5deg' }],
    boxShadow: '0px 2px 4px rgba(0,0,0,0.35)',
  },
  stickText: {
    fontFamily: font.barlow.bold,
    fontSize: 14.5,
    letterSpacing: 0.3,
    color: C.ink,
    textTransform: 'uppercase',
  },
  complete: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: C.white,
    boxShadow: '0px 2px 6px rgba(40,30,10,0.35)',
  },
  completeCount: { fontFamily: font.mono.bold, fontSize: 15, color: C.ink },
  packet: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  packetShadow: { margin: 4, borderRadius: 4, boxShadow: '0px 7px 10px rgba(30,20,0,0.42)' },
  packetTitle: { textShadowColor: 'rgba(8,24,80,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  packetSmall: { fontFamily: font.outfit.semibold, fontSize: 12, lineHeight: 15, color: '#F2FAFF' },
});
