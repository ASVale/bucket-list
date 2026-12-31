import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import { countOf } from '@/core';
import { topicOf } from '@/core/rewards/topics';
import { upperFirst } from '@/core/schedule/words';
import { useStore } from '@/state/store';
import { useList, useListMeta, type ListState } from '@/state/useList';
import { stamp } from '@/forms/shared/dates';
import { useLayout } from '@/ui/layout';

import { KeepUpCard } from '../letterboxd/KeepUpCard';
import { ViewFrame } from '../listviews/ViewFrame';
import { formForName, readTopic, styleReason } from '../newlist/topics';
import { lookOf } from '../styles/previewData';
import { StylePicker } from '../styles/StylePicker';
import { DISMISS_ON_DRAG } from '../keyboard';
import { space } from '../tokens';
import { FinishByNote, ItemsStrip, ReminderTag } from './DatesCards';
import { Housekeeping } from './Housekeeping';
import { LookBackCard } from './LookBackCard';
import { NamePlate } from './NamePlate';
import { EndPaper } from './scraps';
import { SharingCard } from './SharingCard';
import { SortCard } from './SortCard';
import { StylePocket } from './StylePocket';

/**
 * A list's settings: the inside cover of its notebook, with everything about
 * the list pasted, clipped or tied in. `?open=style` starts on the picker.
 */
export function ListSettings({ listId }: { listId: string }) {
  const { open } = useLocalSearchParams<{ open?: string }>();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [picking, setPicking] = useState(open === 'style');
  const list = useList(listId);

  return (
    <View style={styles.fill}>
      <ViewFrame listId={listId} view="settings" paper={<EndPaper />}>
        {(state) => <Cover list={state} onPickStyle={() => setPicking(true)} />}
      </ViewFrame>
      {picking && list ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
          <Picker
            list={list}
            onClose={() => {
              setPicking(false);
              if (open === 'style') router.setParams({ open: undefined });
            }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

function Picker({ list, onClose }: { list: ListState; onClose: () => void }) {
  const { collection, items } = list;
  const look = useMemo(() => lookOf(collection, items), [collection, items]);
  const reason = styleReason(collection.title);
  return (
    <StylePicker
      look={look}
      sampleId={readTopic(collection.title).sampleId}
      current={collection.formId}
      suggested={reason ? { formId: formForName(collection.title), reason } : null}
      onUse={(formId) => {
        useStore.getState().setForm(collection.id, formId);
        onClose();
      }}
      onClose={onClose}
    />
  );
}

function Cover({ list, onPickStyle }: { list: ListState; onPickStyle: () => void }) {
  const insets = useSafeAreaInsets();
  const { size, width, gutter } = useLayout();
  const meta = useListMeta(list.collection.id);
  const scroller = useRef<ScrollViewInstance>(null);
  const { collection, items, stats, tracker, pace } = list;
  const { id, wording } = collection;
  const look = useMemo(() => lookOf(collection, items), [collection, items]);
  if (!meta) return null;

  const spread = size === 'regular';
  const films = topicOf(collection) === 'film';
  const since = meta.addedAt ? `, kept since ${stamp(meta.addedAt)}` : '';
  const progress = stats.total === 0 ? 'nothing on it yet' : `${stats.done} of ${stats.total} ${wording.done}`;

  const left = (
    <>
      <NamePlate key={id} listId={id} title={collection.title} below={`${progress}${since}`} />
      <StylePocket look={look} onChange={onPickStyle} />
      <SortCard collection={collection} />
      <ItemsStrip listId={id} count={upperFirst(countOf(stats.total, wording.noun))} noun={wording.noun} films={films} />
      {films ? <KeepUpCard listId={id} /> : null}
      {/* Fills the shorter page of the spread. */}
      {flags.dueDates && spread ? <ReminderTag listId={id} /> : null}
    </>
  );
  const right = (
    <>
      <SharingCard listId={id} meta={meta} />
      {flags.dueDates ? <FinishByNote listId={id} finishBy={tracker.target?.finishBy} pace={pace} wording={wording} /> : null}
      {flags.dueDates && !spread ? <ReminderTag listId={id} /> : null}
      <LookBackCard collection={collection} tracker={tracker} />
      <Housekeeping list={list} meta={meta} onAsk={() => scroller.current?.scrollToEnd({ animated: true })} />
    </>
  );

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={DISMISS_ON_DRAG}
        contentContainerStyle={{
          paddingTop: space.lg,
          paddingHorizontal: spread ? Math.max(gutter, (width - 1080) / 2) : Math.max(gutter, (width - 520) / 2),
          paddingBottom: insets.bottom + space.xxxl,
        }}>
        {spread ? (
          <View style={styles.spread}>
            <View style={styles.page}>{left}</View>
            <View style={styles.page}>{right}</View>
          </View>
        ) : (
          <View style={styles.stack}>
            {left}
            {right}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  spread: { flexDirection: 'row', gap: 44 },
  // As tall as what is on it, or the room left at the foot is lost.
  stack: { gap: 30 },
  page: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, gap: 30 },
});
