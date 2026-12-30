import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Keyframe, useReducedMotion } from 'react-native-reanimated';

import { dateIn, type CalendarDate, type ItemId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { LATE } from '../../sheets/CalendarStub';
import { CalendarPage } from '../../sheets/CalendarPage';
import { Chip } from '../../sheets/Chip';
import { dayOf, longDay, monthOf, quickDays, spokenDay } from '../../sheets/futureDates';
import { MONTHS } from '../../sheets/dateMaths';
import { useReminderOffer } from '../../sheets/reminderOffer';
import { Sketch } from '../../sketch/Sketch';
import { colors, space } from '../../tokens';
import { Panel } from '../Panel';

/** Down fast from above, a squash on the paper, and still. */
const landing = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 2.1 }] },
  55: { opacity: 1, transform: [{ scale: 0.93 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(210);

const ROW = 62;

/**
 * A date stamp: set it once, then stamp one line after another. The quick way
 * to put dates on a list that has none.
 */
export function StampPanel({ list, onClose }: { list: ListState; onClose: () => void }) {
  const { collection, todo } = list;
  const [today] = useState(() => dateIn(new Date()));
  const [quick] = useState(() => quickDays(today));
  // Everything undated when the panel opened: a line stays once stamped.
  const [ids] = useState(() => new Set(todo.filter((item) => !item.dueOn).map((item) => item.id)));
  const rows = useMemo(() => todo.filter((item) => ids.has(item.id)), [todo, ids]);
  const [on, setOn] = useState<CalendarDate>(quick[2]?.on ?? quick[0].on);
  const [choosing, setChoosing] = useState(false);
  const stamped = useRef(false);

  const press = (itemId: ItemId, has: boolean) => {
    const store = useStore.getState();
    if (has) {
      store.clearDue(collection.id, itemId);
      haptic.warned();
      return;
    }
    store.setDue(collection.id, itemId, on);
    stamped.current = true;
    haptic.slam();
  };
  const close = () => {
    onClose();
    // Asked here, once the panel is out of the way, not over the stamping.
    if (stamped.current) void useReminderOffer.getState().dateSet('timeline');
  };
  const unusual = !quick.some((day) => day.on === on);

  return (
    <Panel title="Stamp some dates" onClose={close}>
      <View style={styles.setting}>
        <View style={styles.stampRow}>
          <Stamp on={on} />
          <Text style={styles.set}>
            Set to <Text style={styles.strong}>{longDay(on, today)}</Text>. Tap a line to stamp it.
          </Text>
        </View>
        <View style={styles.chips}>
          {quick.map(({ label, on: day }) => (
            <Chip
              key={label}
              label={label}
              on={on === day}
              onPress={() => {
                setOn(day);
                setChoosing(false);
              }}
            />
          ))}
          <Chip label="Another day" on={unusual} onPress={() => setChoosing((open) => !open)} />
        </View>
        {choosing ? (
          <CalendarPage
            value={on}
            onChange={(day) => {
              setOn(day);
              setChoosing(false);
            }}
          />
        ) : null}
      </View>
      <FlatList
        data={rows}
        style={styles.list}
        keyExtractor={(item) => item.id}
        getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
        initialNumToRender={12}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="checkbox"
            aria-checked={Boolean(item.dueOn)}
            accessibilityLabel={
              item.dueOn ? `${item.title}, due ${spokenDay(item.dueOn, today)}. Take it off` : `Stamp ${item.title}`
            }
            onPress={() => press(item.id, Boolean(item.dueOn))}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.paper }]}>
            <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={styles.title}>
              {item.title}
            </Text>
            {item.dueOn ? <Stamp key={item.dueOn} on={item.dueOn} lands /> : <View style={styles.place} />}
          </Pressable>
        )}
      />
    </Panel>
  );
}

/** "14 FEB 27" in red ink, a little crooked. */
function Stamp({ on, lands = false }: { on: CalendarDate; lands?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={lands && !reduced ? landing : undefined}
      aria-hidden>
      {/* Tilted in here: the landing has the outer view's transform to itself. */}
      <View style={styles.stamp}>
        <Sketch mark="box" color={LATE} strokeWidth={2} seed={dayOf(on)} />
        <Text allowFontScaling={false} style={styles.ink}>
          {String(dayOf(on)).padStart(2, '0')} {MONTHS[monthOf(on)].toUpperCase()} {on.slice(2, 4)}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  setting: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.xs },
  stampRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  set: { flex: 1, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  strong: { fontFamily: font.inter.semibold, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  list: { flexGrow: 0, flexShrink: 1, borderTopWidth: 1.5, borderTopColor: colors.pencil },
  row: {
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  title: { flex: 1, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 20, color: colors.ink },
  place: { width: 112, height: 36, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint, borderRadius: 3 },
  stamp: {
    width: 112,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-5deg' }],
  },
  ink: { fontFamily: font.mono.bold, fontSize: 15, color: LATE, letterSpacing: -0.3 },
});
