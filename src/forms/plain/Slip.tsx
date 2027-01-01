import IconArrowDown from '@tabler/icons-react-native/IconArrowDown';
import IconArrowUp from '@tabler/icons-react-native/IconArrowUp';
import IconDice5 from '@tabler/icons-react-native/IconDice5';
import IconEraser from '@tabler/icons-react-native/IconEraser';
import IconPencil from '@tabler/icons-react-native/IconPencil';
import IconMail from '@tabler/icons-react-native/IconMail';
import IconX from '@tabler/icons-react-native/IconX';
import IconCalendarDue from '@tabler/icons-react-native/IconCalendarDue';
import { useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Due, ItemView, PickPool, Stats, Wording } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { QuickDays } from '@/ui/sheets/DueControl';
import { dueSentence } from '@/ui/sheets/futureDates';
import { goesWith } from '@/ui/sheets/words';
import { InkButton, PencilButton, TextButton } from '@/ui/sketch/buttons';
import { colors, minTouch, space, type } from '@/ui/tokens';

import { Choice } from './Choice';
import { MAX_FONT_SCALE } from './metrics';
import type { PickState } from './usePickForMe';
import { makeNextLabel } from './wording';

/* The slip is the strip of card at the bottom of the page. It holds one thing
 * at a time: the line you write on, the randomiser, or one row's actions. */

interface WriteLineProps {
  field: RefObject<ComponentRef<typeof TextInput> | null>;
  margin: number;
  noun: string;
  canPick: boolean;
  onAdd: (title: string) => void;
  onPick: () => void;
  /** Left out where there is nothing to choose together. */
  onTogether?: () => void;
  /** Room for everything on the one line. */
  wide: boolean;
  /** Bigger words than usual: the buttons go above the line, and lose their pictures. */
  large: boolean;
}

export function WriteLine({ field, margin, noun, canPick, onAdd, onPick, onTogether, wide, large }: WriteLineProps) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const writing = focused || text.length > 0;
  const above = !wide && Boolean(onTogether || large);
  const icons = wide || !large;

  const add = () => {
    const title = text.trim();
    if (!title) return;
    haptic.tap();
    onAdd(title);
    setText('');
    field.current?.focus();
  };

  const pickButton = (
    <PencilButton
      label="Pick for me"
      disabled={!canPick}
      onPress={onPick}
      icon={icons ? <IconDice5 size={20} color={canPick ? colors.ink : colors.faint} strokeWidth={1.8} /> : undefined}
      style={above ? [styles.half, !icons && styles.words] : styles.short}
    />
  );
  const togetherButton = onTogether ? (
    <PencilButton
      label="Pick together"
      accessibilityLabel="Pick together: everyone votes in secret, on this one phone"
      onPress={onTogether}
      icon={icons ? <IconMail size={20} color={colors.ink} strokeWidth={1.8} /> : undefined}
      style={wide ? styles.short : [styles.half, !icons && styles.words]}
    />
  ) : null;

  const line = (
    <View style={styles.write}>
      <View style={[styles.pencil, { width: margin }]}>
        <IconPencil size={20} color={writing ? colors.ink : colors.pencil} strokeWidth={1.8} />
      </View>
      <TextInput
        ref={field}
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={add}
        // The keyboard stays up, so the next line can follow straight on.
        submitBehavior="submit"
        blurOnSubmit={false}
        returnKeyType="done"
        // Short enough to be read whole beside the button on a 320pt phone.
        placeholder="New line…"
        placeholderTextColor={colors.pencil}
        accessibilityLabel={`Write a new ${noun} on the list`}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={styles.input}
      />
      {writing ? (
        <View
          // Taking the press here keeps the field focused on web, where a
          // press elsewhere would blur it before the tap is counted.
          onStartShouldSetResponder={() => true}>
          <InkButton label="Add" accessibilityLabel="Add this line" onPress={add} style={styles.short} />
        </View>
      ) : !above ? (
        <View style={styles.beside}>
          {togetherButton}
          {pickButton}
        </View>
      ) : null}
    </View>
  );
  if (!above) return line;
  // Above the line you write on, so that it stays put when the pencil comes out.
  return (
    <>
      {writing ? null : (
        <View style={styles.pickRow}>
          {pickButton}
          {togetherButton}
        </View>
      )}
      {line}
    </>
  );
}

function Heading({ children, onClose, closeLabel }: { children: ReactNode; onClose: () => void; closeLabel: string }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingWords}>{children}</View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        onPress={() => {
          haptic.tap();
          onClose();
        }}
        style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
        <IconX size={20} color={colors.ink} strokeWidth={1.8} />
      </Pressable>
    </View>
  );
}

interface PickSlipProps {
  state: PickState;
  item: ItemView | null;
  stats: Stats;
  /** How many are on the shortlist, on a ready-made set. */
  chosen?: number;
  wording: Wording;
  ranked: boolean;
  onRoll: (pool: PickPool) => void;
  onMakeNext: (item: ItemView) => void;
  onOpen: (item: ItemView) => void;
  onClose: () => void;
  onTogether?: () => void;
  large: boolean;
}

export function PickSlip(props: PickSlipProps) {
  const { state, item, stats, chosen, wording, ranked, onRoll, onMakeNext, onOpen, onClose, onTogether, large } = props;
  const pools: { pool: PickPool; label: string; count: number }[] = [
    ...(chosen === undefined
      ? [{ pool: 'todo' as const, label: wording.todo, count: stats.todo }]
      : [
          { pool: 'todo' as const, label: 'on the shortlist', count: chosen },
          { pool: 'undone' as const, label: wording.todo, count: stats.todo },
        ]),
    { pool: 'done', label: wording.done, count: stats.done },
    { pool: 'both', label: 'in all', count: stats.total },
  ];
  const isNext = item?.rank === 1 && item.shortlisted;

  return (
    <View style={styles.slip}>
      <Heading onClose={onClose} closeLabel="Put the randomiser away">
        {state.phase === 'choosing' ? (
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.rowTitle}>
            Pick one for me from…
          </Text>
        ) : (
          <View style={styles.pools}>
            {pools.map(({ pool, label, count }) => (
              <Choice
                key={pool}
                role="button"
                label={label}
                count={count}
                accessibilityLabel={`Pick one from ${count} ${label}`}
                active={state.pool === pool}
                disabled={count === 0}
                onPress={() => onRoll(pool)}
              />
            ))}
          </View>
        )}
      </Heading>
      {state.phase === 'choosing' ? (
        <View style={[styles.actions, styles.wrap]}>
          {pools.map(({ pool, label, count }) => (
            <PencilButton
              key={pool}
              label={`${count} ${label}`}
              accessibilityLabel={`Pick one from ${count} ${label}`}
              disabled={count === 0}
              onPress={() => onRoll(pool)}
              style={styles.pool}
            />
          ))}
        </View>
      ) : (
        <>
          <Text
            numberOfLines={large ? undefined : 2}
            adjustsFontSizeToFit={!large}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.picked, state.phase === 'shuffling' && styles.passing]}>
            {state.title || ' '}
          </Text>
          <View style={[styles.actions, { opacity: state.phase === 'picked' ? 1 : 0.35 }]}>
            {item?.status === 'done' || (!item && state.pool === 'done') ? (
              <InkButton
                label="Open it"
                onPress={() => {
                  if (item) onOpen(item);
                }}
                style={styles.grow}
              />
            ) : (
              <InkButton
                label={isNext ? 'Already next' : makeNextLabel(ranked)}
                onPress={() => {
                  if (item && state.phase === 'picked') onMakeNext(item);
                }}
                style={styles.grow}
              />
            )}
            <PencilButton
              label="Pick again"
              onPress={() => {
                if (state.pool && state.phase === 'picked') onRoll(state.pool);
              }}
              style={styles.grow}
            />
          </View>
          {onTogether ? (
            <TextButton label="Choose it together instead" onPress={onTogether} style={styles.instead} />
          ) : null}
        </>
      )}
    </View>
  );
}

interface RowSlipProps {
  item: ItemView;
  ranked: boolean;
  /** Up and down only mean something while the page is in rank order. */
  canMove: boolean;
  first: boolean;
  last: boolean;
  custom: boolean;
  /** What goes with it, where that is not simply everything on it. */
  loss?: string;
  /** Left out where the page cannot set dates. */
  onDue?: (due: Due | null) => void;
  onPickDay?: () => void;
  onMakeNext: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onClose: () => void;
  large: boolean;
}

export function RowSlip(props: RowSlipProps) {
  const { item, ranked, canMove, first, last, custom, loss, onMakeNext, onMove, onRemove, onClose } = props;
  const { onDue, onPickDay, large } = props;
  const [asking, setAsking] = useState(false);
  const [dating, setDating] = useState(false);
  const due: Due | null = item.dueOn ? { on: item.dueOn, at: item.dueAt } : null;
  const todo = item.status === 'todo';
  const isNext = item.rank === 1 && item.shortlisted;

  if (asking) {
    return (
      <View style={styles.slip}>
        <Heading onClose={onClose} closeLabel="Close">
          <Text numberOfLines={large ? undefined : 2} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.rowTitle}>
            Rub out “{item.title}”?
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.small}>
            {loss ?? goesWith(item) ?? 'Nothing is ticked, rated or noted on it. It cannot be undone.'}
          </Text>
        </Heading>
        <View style={styles.actions}>
          <PencilButton label="Keep it" onPress={() => setAsking(false)} style={styles.grow} />
          <InkButton
            label="Rub it out"
            accessibilityLabel={`Remove ${item.title} for good`}
            onPress={onRemove}
            icon={
              // A bare svg is painted under the button's ink on web; a View is not.
              <View>
                <IconEraser size={18} color={colors.margin} strokeWidth={2} />
              </View>
            }
            style={styles.grow}
          />
        </View>
      </View>
    );
  }

  if (dating && onDue) {
    return (
      <View style={styles.slip}>
        <Heading onClose={onClose} closeLabel="Close">
          <Text numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.rowTitle}>
            {item.title}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.small}>
            {due ? dueSentence(due, new Date()) : 'Due when?'}
          </Text>
        </Heading>
        <QuickDays value={due} onChange={onDue} />
        <View style={styles.dateLine}>
          {onPickDay ? <TextButton label="Another day or a time" onPress={onPickDay} /> : null}
          {due ? <TextButton destructive label="No date" onPress={() => onDue(null)} /> : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.slip}>
      <Heading onClose={onClose} closeLabel="Close">
        <Text numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.rowTitle}>
          {item.title}
        </Text>
      </Heading>
      {todo && onDue ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={due ? `${dueSentence(due, new Date())}. Change the date` : 'Give it a due date'}
          onPress={() => {
            haptic.tap();
            setDating(true);
          }}
          style={({ pressed }) => [styles.dueLine, { opacity: pressed ? 0.55 : 1 }]}>
          <IconCalendarDue size={18} color={colors.ink} strokeWidth={1.8} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.dueWords}>
            {due ? dueSentence(due, new Date()) : 'Give it a due date'}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.actions}>
        {todo ? (
          <PencilButton
            label={isNext ? 'Already next' : makeNextLabel(ranked)}
            disabled={isNext}
            onPress={onMakeNext}
            style={styles.grow}
          />
        ) : null}
        {todo && canMove ? (
          <>
            <PencilButton
              label=""
              accessibilityLabel={`Move ${item.title} up one`}
              disabled={first}
              onPress={() => onMove(-1)}
              icon={<IconArrowUp size={20} color={first ? colors.faint : colors.ink} strokeWidth={1.8} />}
              style={styles.square}
            />
            <PencilButton
              label=""
              accessibilityLabel={`Move ${item.title} down one`}
              disabled={last}
              onPress={() => onMove(1)}
              icon={<IconArrowDown size={20} color={last ? colors.faint : colors.ink} strokeWidth={1.8} />}
              style={styles.square}
            />
          </>
        ) : null}
        {custom ? (
          <PencilButton
            label={todo ? '' : 'Rub out this line'}
            accessibilityLabel={`Remove ${item.title} from the list`}
            onPress={() => setAsking(true)}
            icon={<IconEraser size={20} color={colors.margin} strokeWidth={1.8} />}
            style={todo ? styles.square : styles.grow}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  write: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingRight: space.md },
  pencil: { alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    marginLeft: space.md,
    marginRight: space.sm,
    padding: 0,
    fontFamily: font.inter.regular,
    fontSize: type.body,
    color: colors.ink,
    // Chrome draws its own focus ring at any width; the dark icon marks focus here.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  short: { minHeight: minTouch, paddingVertical: space.sm, paddingHorizontal: space.md },
  beside: { flexDirection: 'row', gap: space.sm },
  pickRow: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: minTouch, paddingVertical: space.sm, paddingHorizontal: 2, gap: 6 },
  words: { paddingHorizontal: space.sm },
  instead: { alignSelf: 'center', marginBottom: -space.sm },
  slip: { paddingHorizontal: space.lg, paddingBottom: space.md },
  heading: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.sm },
  headingWords: { flex: 1, minHeight: minTouch, justifyContent: 'center' },
  close: {
    width: minTouch,
    height: minTouch,
    marginRight: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  dueLine: {
    minHeight: minTouch,
    marginTop: -space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.sm,
  },
  dueWords: {
    fontFamily: font.inter.medium,
    fontSize: 14,
    color: colors.ink,
    textDecorationLine: 'underline',
    textDecorationColor: colors.faint,
  },
  small: { fontFamily: font.inter.regular, fontSize: type.label, color: colors.pencil },
  pools: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -10 },
  rowTitle: { fontFamily: font.inter.semibold, fontSize: type.body, lineHeight: 21, color: colors.ink },
  picked: {
    fontFamily: font.inter.bold,
    fontSize: type.heading,
    lineHeight: 25,
    minHeight: 32,
    color: colors.ink,
    marginBottom: space.sm,
  },
  passing: { color: colors.faint },
  actions: { flexDirection: 'row', gap: space.sm, paddingTop: space.xs },
  wrap: { flexWrap: 'wrap' },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: minTouch, paddingHorizontal: space.sm, paddingVertical: space.sm },
  pool: { flexGrow: 1, minHeight: minTouch, paddingHorizontal: space.sm, paddingVertical: space.sm },
  square: { width: 50, minHeight: minTouch, paddingHorizontal: 0, paddingVertical: space.sm, gap: 0 },
});
