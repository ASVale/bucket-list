import IconArrowDown from '@tabler/icons-react-native/IconArrowDown';
import IconArrowUp from '@tabler/icons-react-native/IconArrowUp';
import IconGripVertical from '@tabler/icons-react-native/IconGripVertical';
import IconTrash from '@tabler/icons-react-native/IconTrash';
import { useCallback, type ReactElement } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';
import type Animated from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';

import { isHeading, readIngredient, RECIPE_LIMITS } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { PencilField } from '../sketch/PencilField';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch } from '../tokens';
import type { Icon } from './controls';
import type { IngredientRow, StepRow } from './draft';
import { kitchen } from './paint';

interface LinesProps<T> {
  rows: readonly T[];
  scrollRef: AnimatedRef<Animated.ScrollView>;
  /** The line being worked on: its tools are out. */
  open: string | null;
  /** The line just added, which takes the keyboard. */
  fresh: string | null;
  onOpen: (key: string) => void;
  onChange: (row: T) => void;
  onOrder: (rows: T[]) => void;
  onMove: (key: string, by: 1 | -1) => void;
  onRemove: (key: string) => void;
}

const keyOf = (row: { key: string }) => row.key;

/** Lines that can be carried to another place by the grip. */
function Carried<T extends { key: string }>({ rows, scrollRef, onOrder, children }: {
  rows: readonly T[];
  scrollRef: AnimatedRef<Animated.ScrollView>;
  onOrder: (rows: T[]) => void;
  children: (row: T, index: number) => ReactElement;
}) {
  const renderItem = useCallback<SortableGridRenderItem<T>>(({ item, index }) => children(item, index), [children]);
  return (
    <Sortable.Grid
      columns={1}
      data={rows as T[]}
      keyExtractor={keyOf}
      renderItem={renderItem}
      customHandle
      scrollableRef={scrollRef}
      overDrag="vertical"
      dragActivationDelay={60}
      dragActivationFailOffset={40}
      activeItemScale={1.02}
      activeItemShadowOpacity={0.24}
      inactiveItemOpacity={1}
      itemEntering={null}
      itemExiting={null}
      onDragStart={() => haptic.tap()}
      onOrderChange={() => haptic.step()}
      onDragEnd={({ data, fromIndex, toIndex }) => {
        if (fromIndex === toIndex) return;
        haptic.thud();
        onOrder(data);
      }}
    />
  );
}

/** Move and take off, for whoever cannot or would rather not drag. */
function Tools({ what, index, last, onMove, onRemove }: {
  what: string;
  index: number;
  last: number;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
}) {
  const tool = (label: string, say: string, ToolIcon: Icon, onPress: () => void, off = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      aria-disabled={off}
      disabled={off}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tool, { opacity: off ? 0.35 : pressed ? 0.5 : 1 }]}>
      <ToolIcon size={18} color={kitchen.ink} />
      <Text style={styles.toolText}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.tools}>
      {tool('Up', `Move ${what} up`, IconArrowUp, () => onMove(-1), index === 0)}
      {tool('Down', `Move ${what} down`, IconArrowDown, () => onMove(1), index === last)}
      {tool('Take off', `Take off ${what}`, IconTrash, onRemove)}
    </View>
  );
}

const Grip = () => (
  <Sortable.Handle style={styles.grip}>
    <IconGripVertical size={20} color={kitchen.soft} />
  </Sortable.Handle>
);

/** A browser that cannot fit a field to its text is told how many lines to allow. */
const rowsFor = (text: string, across: number) =>
  Platform.OS === 'web' ? { rows: Math.max(1, Math.ceil(text.length / across)) } : null;

/** "200 g flour" typed all together: the amount goes where amounts go. */
function apart(row: IngredientRow): IngredientRow {
  const read = row.quantity.trim() ? null : readIngredient(row.name);
  return read?.quantity ? { ...row, quantity: read.quantity, name: read.name } : row;
}

export function IngredientLines(props: LinesProps<IngredientRow>) {
  const { rows, open, fresh, onOpen, onChange, onMove, onRemove } = props;
  const line = useCallback(
    (row: IngredientRow, index: number) => {
      const heading = isHeading({ name: row.name.trim(), ...(row.quantity.trim() && { quantity: row.quantity }) });
      return (
        <View style={styles.line}>
          <View style={styles.across}>
            <Grip />
            {heading ? null : (
              <PencilField
                value={row.quantity}
                onChangeText={(quantity) => onChange({ ...row, quantity: quantity.replace(/[\r\n]+/g, ' ') })}
                multiline
                scrollEnabled={false}
                {...rowsFor(row.quantity, 11)}
                onFocus={() => onOpen(row.key)}
                accessibilityLabel={`Ingredient ${index + 1}, how much`}
                placeholder={index === 0 && !row.name ? '200 g' : '–'}
                placeholderTextColor="#7C8798"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={RECIPE_LIMITS.quantity}
                maxFontSizeMultiplier={PLAIN}
                style={styles.quantity}
              />
            )}
            <PencilField
              value={row.name}
              autoFocus={row.key === fresh}
              onChangeText={(name) => onChange({ ...row, name })}
              onFocus={() => onOpen(row.key)}
              onBlur={() => onChange(apart(row))}
              multiline
              scrollEnabled={false}
              {...rowsFor(row.name, 22)}
              accessibilityLabel={`Ingredient ${index + 1}, what it is`}
              placeholder="plain flour"
              placeholderTextColor={colors.pencil}
              autoCapitalize="none"
              maxLength={RECIPE_LIMITS.ingredient}
              style={[styles.name, heading && styles.heading]}
            />
          </View>
          {open === row.key ? (
            <Tools
              what={row.name.trim() || `ingredient ${index + 1}`}
              index={index}
              last={rows.length - 1}
              onMove={(by) => onMove(row.key, by)}
              onRemove={() => onRemove(row.key)}
            />
          ) : null}
        </View>
      );
    },
    [rows.length, open, fresh, onOpen, onChange, onMove, onRemove],
  );
  return <Carried rows={rows} scrollRef={props.scrollRef} onOrder={props.onOrder}>{line}</Carried>;
}

export function StepLines(props: LinesProps<StepRow>) {
  const { rows, open, fresh, onOpen, onChange, onMove, onRemove } = props;
  const line = useCallback(
    (row: StepRow, index: number) => (
      <View style={styles.line}>
        <View style={[styles.across, { alignItems: 'flex-start' }]}>
          <Grip />
          <View style={styles.number}>
            <Sketch mark="ring" color={kitchen.redLine} strokeWidth={1.7} seed={index + 3} />
            <Text maxFontSizeMultiplier={PLAIN} style={styles.numeral}>{index + 1}</Text>
          </View>
          <PencilField
            value={row.text}
            autoFocus={row.key === fresh}
            onChangeText={(text) => onChange({ ...row, text })}
            onFocus={() => onOpen(row.key)}
            accessibilityLabel={`Step ${index + 1}`}
            placeholder={index === 0 ? 'Heat the oven to 200°C.' : 'Then…'}
            placeholderTextColor={colors.pencil}
            multiline
            scrollEnabled={false}
            {...rowsFor(row.text, 34)}
            maxLength={RECIPE_LIMITS.step}
            style={styles.step}
          />
        </View>
        {open === row.key ? (
          <Tools
            what={`step ${index + 1}`}
            index={index}
            last={rows.length - 1}
            onMove={(by) => onMove(row.key, by)}
            onRemove={() => onRemove(row.key)}
          />
        ) : null}
      </View>
    ),
    [rows.length, open, fresh, onOpen, onChange, onMove, onRemove],
  );
  return <Carried rows={rows} scrollRef={props.scrollRef} onOrder={props.onOrder}>{line}</Carried>;
}

const styles = StyleSheet.create({
  line: { backgroundColor: '#F9F5E9', borderBottomWidth: 1, borderBottomColor: kitchen.ruling, paddingRight: 14 },
  across: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  grip: { width: minTouch, height: 52, alignItems: 'center', justifyContent: 'center' },
  quantity: {
    width: 100, minHeight: minTouch, paddingHorizontal: 5, paddingTop: 9, paddingBottom: 9, textAlignVertical: 'top',
    fontFamily: font.caveat.bold, fontSize: 23, lineHeight: 26, color: kitchen.ink,
    ...({ fieldSizing: 'content' } as object),
  },
  name: {
    flex: 1, minWidth: 0, minHeight: minTouch, paddingHorizontal: 6, paddingTop: 11, paddingBottom: 11, textAlignVertical: 'top',
    fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: kitchen.print,
    ...({ fieldSizing: 'content' } as object),
  },
  heading: { fontFamily: font.inter.bold, color: '#A63A2F' },
  number: { width: 34, height: 34, marginTop: 9, marginRight: 8, alignItems: 'center', justifyContent: 'center' },
  numeral: { fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 30, paddingHorizontal: 5, color: '#A63A2F' },
  // `fieldSizing` lets a browser grow the field to its text, as a phone does.
  step: {
    flex: 1, minWidth: 0, minHeight: 58, paddingHorizontal: 6, paddingTop: 13, paddingBottom: 13, textAlignVertical: 'top',
    fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: kitchen.print,
    ...({ fieldSizing: 'content' } as object),
  },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingLeft: minTouch, paddingBottom: 4 },
  tool: { minHeight: minTouch, minWidth: minTouch, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9 },
  toolText: { fontFamily: font.inter.semibold, fontSize: 14, color: kitchen.ink },
});
