import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { pluralOf, type Collection, type Stats } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { setName } from '@/ui/launcher/format';

import type { BoardPage, BoardSlot } from '../engines/board';
import { dayMonth } from '../shared/dates';
import { EmptySlot } from './EmptySlot';
import { slotRect, type Metrics, type Rect } from './metrics';
import { numberOf, tiltOf, C } from './palette';
import { Paper } from './Paper';
import { Slant } from './Slant';
import { Sticker } from './Sticker';

/** What a finger did to a slot. The screen decides what it means. */
export interface SlotHandlers {
  onPressIn(slot: BoardSlot, rect: Rect): void;
  onPressOut(slot: BoardSlot): void;
  onPress(slot: BoardSlot): void;
  /** Stick without holding: the accessibility action. */
  onStick(slot: BoardSlot, rect: Rect): void;
}

export interface AlbumPageProps extends SlotHandlers {
  page: BoardPage;
  title: string;
  wording: Collection['wording'];
  stats: Stats;
  metrics: Metrics;
  /** This is the page being looked at: its foil may shimmer. */
  live: boolean;
  /** A slot whose sticker is being pressed in: its outline is covered. */
  coveredId: string | null;
  spotlight: { id: string; beat: number } | null;
}

/** One page of the album, edge to edge, heading included, so it all turns. */
export const AlbumPage = memo(function AlbumPage({
  page,
  title,
  wording,
  stats,
  metrics: m,
  live,
  coveredId,
  spotlight,
  ...handlers
}: AlbumPageProps) {
  const { section } = page;
  const allDone = stats.total > 0 && stats.todo === 0;
  const count = section.complete ? `all ${section.total} ${wording.done}` : `${section.got} of ${section.total} ${wording.done}`;
  const line = [
    section.title ?? (section.total === stats.total ? null : `Other ${pluralOf(wording.noun)}`),
    // With a single section its count and the overall count are the same thing.
    section.total === stats.total ? null : count,
    allDone ? `Album complete, ${stats.total} of ${stats.total}` : `${stats.done} of ${stats.total} overall`,
  ]
    .filter(Boolean)
    .join(' · ');

  const folio = m.width < 350 ? `${page.number} of ${page.of}` : `Page ${page.number} of ${page.of}`;
  const name = setName(title, {
    width: (m.width - 154) / m.grown - folio.length * 7, height: 42, ratio: 0.53, leading: 1.1, min: 13 / m.grown, max: 31, lines: 2,
  });

  return (
    <View style={{ width: m.width, height: m.height }} pointerEvents="box-none">
      <Paper width={m.width} height={m.height} number={page.number} />
      <View style={[styles.heading, { top: m.top, height: 44 * m.grown }]} pointerEvents="none">
        <Slant size={name.size} numberOfLines={2} color={C.ink} accessibilityRole="header" style={{ lineHeight: name.size * (name.lines > 1 ? 1.1 : 1.2) }} containerStyle={styles.title}>
          {name.text}
        </Slant>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} accessibilityLabel={`Page ${page.number} of ${page.of}`} style={styles.folio}>{folio}</Text>
      </View>
      <Text maxFontSizeMultiplier={PAINTED}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.line, { top: m.top + 44 * m.grown, left: m.margin + 2, right: m.margin, fontSize: m.width < 350 ? 11.5 : m.width >= 600 ? 14.5 : 13 }]}>
        {line}
      </Text>
      {page.slots.map((slot, index) => (
        <SlotView
          key={slot.id}
          slot={slot}
          rect={slotRect(m, index, page.slots.length)}
          live={live}
          covered={slot.id === coveredId}
          spotlight={spotlight?.id === slot.id ? spotlight.beat : 0}
          wording={wording}
          {...handlers}
        />
      ))}
    </View>
  );
});

interface SlotViewProps extends SlotHandlers {
  slot: BoardSlot;
  rect: Rect;
  live: boolean;
  covered: boolean;
  spotlight: number;
  wording: Collection['wording'];
}

const STICK_ACTIONS = [
  { name: 'activate', label: 'Open' },
  { name: 'stick', label: 'Stick it in' },
];

function SlotView({
  slot,
  rect,
  live,
  covered,
  spotlight,
  wording,
  onPressIn,
  onPressOut,
  onPress,
  onStick,
}: SlotViewProps) {
  const { item, got } = slot;
  const label = [
    `Number ${numberOf(item, slot.position)}`,
    item.title,
    item.subtitle,
    got ? [wording.done, dayMonth(item.doneAt)].filter(Boolean).join(' ') : wording.todo,
    slot.isNext ? 'wanted next' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={got ? 'Opens it' : 'Opens it. Press and hold to stick it in.'}
      accessibilityActions={got ? undefined : STICK_ACTIONS}
      onAccessibilityAction={
        got
          ? undefined
          : ({ nativeEvent }) => {
              if (nativeEvent.actionName === 'stick') onStick(slot, rect);
              if (nativeEvent.actionName === 'activate') onPress(slot);
            }
      }
      onPressIn={() => onPressIn(slot, rect)}
      onPressOut={() => onPressOut(slot)}
      onPress={() => onPress(slot)}
      style={({ pressed }) => [
        styles.slot,
        { left: rect.x, top: rect.y, width: rect.w, height: rect.h },
        // Stickers and the wanted tab overlap their neighbours' space a little.
        (got || slot.isNext) && styles.above,
        got && pressed && styles.pressed,
      ]}>
      {got ? (
        <View style={[styles.stuck, { transform: [{ rotate: `${tiltOf(item.id)}deg` }] }]}>
          <Sticker item={item} position={slot.position} width={rect.w} height={rect.h} live={live} />
        </View>
      ) : covered ? null : (
        <EmptySlot
          item={item}
          position={slot.position}
          width={rect.w}
          height={rect.h}
          wanted={slot.isNext}
          spotlight={spotlight}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: {
    position: 'absolute',
    left: 50,
    right: 94,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: { flexShrink: 1 },
  folio: { flexShrink: 0, fontFamily: font.mono.medium, fontSize: 11.5, color: C.grey },
  line: {
    position: 'absolute',
    lineHeight: 18,
    fontFamily: font.outfit.semibold,
    color: C.grey,
  },
  slot: { position: 'absolute' },
  above: { zIndex: 1 },
  pressed: { opacity: 0.85 },
  stuck: { borderRadius: 4, boxShadow: '0px 2px 5px rgba(40,30,10,0.32)' },
});
