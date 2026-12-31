import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { type ItemId, type ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { TEXT_LIMITS } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, minTouch, space } from '../../tokens';

/** Where the red margin line runs. */
export const MARGIN = 52;

/** A box in the margin. A cross marks what is chosen; a tick would mean done. */
export function ChooseBox({ on }: { on: boolean }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
      <Path d="M4 4.6L19.6 4L20 19.7L4.4 20Z" fill={on ? colors.highlighter : 'none'} stroke={on ? colors.ink : '#8B8577'} strokeWidth={1.6} strokeLinejoin="round" />
      {on ? <Path d="M7.5 7.8L16.6 16.4M16.4 7.4L7.6 16.6" stroke={colors.ink} strokeWidth={2.4} strokeLinecap="round" /> : null}
    </Svg>
  );
}

export interface ItemRowProps {
  item: ItemView;
  /** What a done item is called here: "watched". */
  doneWord: string;
  chosen: boolean;
  /** Part of a ready-made set, so it stays as it is. */
  fixed: boolean;
  open: boolean;
  onChoose: (id: ItemId) => void;
  onOpen: (id: ItemId | null) => void;
  onSave: (id: ItemId, title: string, detail: string) => void;
}

export const ItemRow = memo(function ItemRow(props: ItemRowProps) {
  const { item, doneWord, chosen, fixed, open, onChoose, onOpen, onSave } = props;
  const { large } = useWordSize();
  const under = [item.subtitle, item.status === 'done' ? doneWord : null, ...(item.tags ?? []).map((tag) => `#${tag}`)]
    .filter(Boolean)
    .join('  ·  ');
  return (
    <View style={[styles.row, chosen && styles.chosen]}>
      {fixed ? (
        <View style={styles.margin} />
      ) : (
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={chosen}
          accessibilityLabel={`Choose ${item.title}`}
          onPress={() => {
            haptic.step();
            onChoose(item.id);
          }}
          style={styles.margin}>
          <ChooseBox on={chosen} />
        </Pressable>
      )}
      {open ? (
        <Rename item={item} onSave={onSave} onDone={() => onOpen(null)} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[item.title, under].filter(Boolean).join(', ')}
          accessibilityHint={fixed ? 'Part of a fixed set, so it cannot be changed' : 'Changes its name'}
          disabled={fixed}
          onPress={() => onOpen(item.id)}
          style={styles.words}>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.title, fixed && styles.fixed]}>{item.title}</Text>
          {under ? (
            <Text maxFontSizeMultiplier={PLAIN} style={styles.under} numberOfLines={large ? undefined : 2}>
              {under}
            </Text>
          ) : null}
        </Pressable>
      )}
    </View>
  );
});

function Rename({ item, onSave, onDone }: { item: ItemView; onSave: ItemRowProps['onSave']; onDone: () => void }) {
  const [title, setTitle] = useState(item.title);
  const [detail, setDetail] = useState(item.subtitle ?? '');
  // Saved on the way out, however that happens: done, another row, or scrolled off.
  const latest = useRef({ title, detail });
  useEffect(() => {
    latest.current = { title, detail };
  });
  const save = useRef(() => onSave(item.id, latest.current.title, latest.current.detail));
  useEffect(() => {
    const leave = save.current;
    return () => leave();
  }, []);
  return (
    <View style={styles.words}>
      <PencilField
        autoFocus
        value={title}
        onChangeText={setTitle}
        maxLength={TEXT_LIMITS.itemTitle}
        accessibilityLabel="Name"
        returnKeyType="done"
        onSubmitEditing={onDone}
        style={[styles.title, styles.field]}
      />
      <PencilField
        value={detail}
        onChangeText={setDetail}
        maxLength={TEXT_LIMITS.itemTitle}
        accessibilityLabel="Detail under the name"
        placeholder="A detail to go under it"
        placeholderTextColor={colors.pencil}
        returnKeyType="done"
        onSubmitEditing={onDone}
        style={[styles.detail, styles.field]}
      />
      {title.trim() ? null : <Text maxFontSizeMultiplier={PLAIN} style={styles.warn}>Left blank, it keeps its old name</Text>}
      <TextButton label="That’s it" accessibilityLabel={`Finish changing ${item.title}`} onPress={onDone} />
    </View>
  );
}

export const SectionRow = memo(function SectionRow(props: {
  name: string;
  count: number;
  allChosen: boolean;
  canChoose: boolean;
  onToggle: () => void;
}) {
  const { name, count, allChosen, canChoose, onToggle } = props;
  const { large } = useWordSize();
  const label = name || 'No section';
  return (
    <Pressable
      accessibilityRole={canChoose ? 'checkbox' : 'header'}
      aria-checked={canChoose ? allChosen : undefined}
      accessibilityLabel={canChoose ? `Choose everything in ${label}, ${count}` : `${label}, ${count}`}
      disabled={!canChoose}
      onPress={() => {
        haptic.step();
        onToggle();
      }}
      style={styles.section}>
      <View style={styles.margin}>{canChoose ? <ChooseBox on={allChosen} /> : null}</View>
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.sectionName, !name && { color: colors.pencil }]} numberOfLines={large ? undefined : 2}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.count}>{count}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.rule, minHeight: 56 },
  chosen: { backgroundColor: 'rgba(255,225,77,0.26)' },
  margin: { width: MARGIN, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  words: { flex: 1, paddingLeft: space.md, paddingRight: space.lg, paddingVertical: space.sm, justifyContent: 'center' },
  title: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  fixed: { color: '#5F5A50' },
  under: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  detail: { fontFamily: font.inter.regular, fontSize: 14, color: colors.ink },
  field: {
    minHeight: minTouch,
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.ink,
   
  },
  warn: { fontFamily: font.inter.medium, fontSize: 13, color: '#B4262B', marginTop: space.xs },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingRight: space.lg,
    backgroundColor: '#E9DFC6',
    borderBottomWidth: 1,
    borderBottomColor: '#CDBE99',
  },
  sectionName: { flex: 1, paddingLeft: space.md, fontFamily: font.inter.bold, fontSize: 16, color: colors.ink },
  count: { fontFamily: font.mono.medium, fontSize: 13, color: '#5F5A50' },
});
