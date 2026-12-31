import IconPencil from '@tabler/icons-react-native/IconPencil';
import IconX from '@tabler/icons-react-native/IconX';
import { memo, useCallback, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type TextInputInstance, useWindowDimensions } from 'react-native';

import type { Item } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { TEXT_LIMITS } from '@/state/store';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { InkButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, minTouch, space } from '../tokens';
import { useDraft } from './draft';
import { readLines, tellLines } from './paste';
import type { Settled } from './topics';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

const ROW = 48;

/** Write things down one after another, or paste a whole list at once. */
export function ItemsStep({
  settled,
  inset,
  onBrowse,
  onSheet,
}: {
  settled: Settled;
  /** Side padding of the card. */
  inset: number;
  onBrowse: () => void;
  /** Bring them in from a spreadsheet instead. */
  onSheet: () => void;
}) {
  const items = useDraft((state) => state.items);
  const line = useDraft((state) => state.line);
  const [told, setTold] = useState<string | null>(null);
  const field = useRef<TextInputInstance>(null);
  const page = useRef<ComponentRef<typeof FlatList<Item>>>(null);
  const { noun } = settled.wording;

  const take = (text: string) => {
    const draft = useDraft.getState();
    const read = readLines(text, draft.items.map((item) => item.title), TEXT_LIMITS.itemTitle);
    if (read.add.length > 0) {
      draft.addItems(read.add);
      haptic.tap();
    } else if (read.duplicates > 0) haptic.warned();
    draft.setLine('');
    setTold(tellLines(read, noun, TEXT_LIMITS.itemTitle));
    field.current?.focus();
  };

  const remove = useCallback((id: string) => {
    useDraft.getState().removeItem(id);
    setTold(null);
  }, []);

  // The ruled lines are further apart for larger words.
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const row = Math.round(ROW * big);

  return (
    <FlatList
      ref={page}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => <Line item={item} number={index + 1} inset={inset} onRemove={remove} big={big} />}
      getItemLayout={(_, index) => ({ length: row, offset: row * index, index })}
      windowSize={7}
      style={styles.page}
      contentContainerStyle={{ paddingBottom: space.xl }}
      keyboardShouldPersistTaps="handled"
      // A line just written, or fifty just pasted, end with the pen in view.
      onContentSizeChange={() => {
        if (items.length > 0) page.current?.scrollToEnd({ animated: true });
      }}
      ListFooterComponent={
        <View style={{ paddingHorizontal: inset }}>
          <View style={styles.write}>
            <View style={styles.pen}>
              <IconPencil size={20} strokeWidth={1.8} color={colors.ink} />
            </View>
            <PencilField
              ref={field}
              // Several lines, or the line breaks in a paste would be lost.
              multiline
              value={line}
              onChangeText={(text) => {
                if (text.includes('\n') || text.includes('\r')) take(text);
                else useDraft.getState().setLine(text);
              }}
              onSubmitEditing={() => take(useDraft.getState().line)}
              submitBehavior="submit"
              returnKeyType="next"
              placeholder={items.length === 0 ? `The first ${noun}…` : `Another ${noun}…`}
              placeholderTextColor={colors.pencil}
              accessibilityLabel={`Write a ${noun}. Return adds it. Pasting several lines adds them all.`}
              maxFontSizeMultiplier={PLAIN}
              style={[styles.input, { height: Math.round(48 * big) }]}
            />
            {line.trim() ? (
              <InkButton label="Add" onPress={() => take(line)} style={styles.add} />
            ) : null}
          </View>
          <LiveView>
            {told ? <Text style={styles.told}>{told}</Text> : null}
          </LiveView>
          {items.length === 0 ? (
            <Text style={styles.hint}>
              Return starts the next. Got a list somewhere already? Copy it and paste the lot here, one to a line.
            </Text>
          ) : null}
          <View style={styles.browse}>
            <Text style={styles.hint}>Kept in Excel or Google Sheets?</Text>
            <TextButton label="Bring in a spreadsheet" onPress={onSheet} />
            <Text style={styles.hint}>Rather not start from nothing?</Text>
            <TextButton label="Find a ready-made list" onPress={onBrowse} />
          </View>
          <Text style={styles.private}>
            Only you will see this list. You can share it later from the list’s settings.
          </Text>
        </View>
      }
    />
  );
}

const Line = memo(function Line({
  item,
  number,
  inset,
  onRemove,
  big,
}: {
  item: Item;
  number: number;
  inset: number;
  onRemove: (id: string) => void;
  big: number;
}) {
  return (
    <View style={[styles.line, { marginHorizontal: inset, height: Math.round(ROW * big) }]}>
      <Text style={[styles.number, { width: 36 * big }]} maxFontSizeMultiplier={PLAIN}>
        {number}
      </Text>
      <Lined style={styles.title} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>
        {item.title}
      </Lined>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Take ${item.title} off`}
        onPress={() => {
          haptic.tap();
          onRemove(item.id);
        }}
        style={styles.remove}>
        <IconX size={17} strokeWidth={1.8} color={colors.pencil} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  line: { height: ROW, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.rule },
  number: { width: 36, fontFamily: font.mono.regular, fontSize: 12, color: colors.pencil },
  title: { flex: 1, fontFamily: font.inter.medium, fontSize: 16, color: colors.ink },
  remove: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  write: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
  },
  pen: { width: 36 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 48,
    padding: 0,
    paddingTop: 13,
    paddingBottom: 0,
    fontFamily: font.inter.medium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: 'top',
   
  },
  add: { minHeight: minTouch, paddingVertical: space.sm },
  told: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.tickGreen, marginTop: space.md },
  hint: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: space.md },
  browse: { marginTop: space.md },
  private: {
    fontFamily: font.inter.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.pencil,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    paddingTop: space.md,
    marginTop: space.md,
  },
});
