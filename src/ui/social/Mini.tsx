import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { Collection, FormId, ListKind, Wording } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { miniatureFor } from '../launcher/miniatures';
import { colors, space } from '../tokens';
import { page } from './look';
import { wordsFor } from './words';
import { Lined } from '../Lined';

export interface MiniProps {
  listId: string;
  title: string;
  done: number;
  total: number;
  formId?: FormId;
  kind?: ListKind;
  wording?: Wording;
  /** Spoken, and what a press does. */
  label: string;
  hint: string;
  onPress: () => void;
  selected?: boolean;
  /** Written beside the object. */
  children: ReactNode;
}

const OBJECT = { width: 144, height: 104 };
const LOW: Partial<Record<FormId, number>> = { 'cinema-tickets': 82, 'departure-board': 92, 'end-credits': 82, 'fell-skyline': 92 };

/** A list as the object it is, held down like one, with a few words beside it. */
export function ListRow(props: MiniProps) {
  const { listId, title, done, total, formId, kind = 'queue', wording, label, hint, onPress, children } = props;
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const own = useCollection(listId);
  const form = own?.formId ?? formId ?? 'plain';
  const collection = useMemo<Collection>(
    () => ({
      id: listId, title, kind, formId: form, ranked: false, items: [],
      wording: wording ?? own?.wording ?? wordsFor(form),
    }),
    [listId, title, kind, form, wording, own?.wording],
  );
  const { Component } = miniatureFor(form);
  const height = LOW[form] ?? OBJECT.height;
  const stats = { total, done, todo: Math.max(0, total - done), percent: total ? Math.round((done / total) * 100) : 0 };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={onPress}
      style={styles.row}>
      <View style={{ width: OBJECT.width, alignItems: 'center' }}>
        <Component collection={collection} stats={stats} next={null} latest={null} compact width={OBJECT.width} height={height} press={press} />
      </View>
      <View style={styles.words}>{children}</View>
    </Pressable>
  );
}

export function RowTitle({ children }: { children: string }) {
  return <Lined style={styles.title} numberOfLines={2}>{children}</Lined>;
}
export function RowText({ children, strong = false }: { children: string; strong?: boolean }) {
  return <Text style={[styles.text, strong && styles.strong]}>{children}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.md },
  words: { flex: 1, gap: 2 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, letterSpacing: -0.2, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19.5, color: page.pencil },
  strong: { fontFamily: font.inter.medium, color: colors.ink },
});
