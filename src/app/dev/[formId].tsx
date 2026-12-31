// Development only: renders one form against a fixture list, with working
// actions but no saved state and no navigation. This is the "contract check"
// surface: /dev/<formId>?fixture=sample|empty|one|none-done|all-done|long
// &title= gives the list another name, to see how a long one fits.
// On a checklist, &with=Rachel has every other sample tick made by her.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import {
  addItem,
  doNext,
  leftLastTime,
  nextUp,
  removeCustomItem,
  reorder,
  shortlist,
  startAgain,
  statsOf,
  tick,
  toViews,
  untick,
  untickInPlace,
  unshortlist,
  type Item,
  type ItemId,
} from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import type { ListFormActions, ListFormProps } from '@/forms/contract';
import { buildFixture, isFixtureName } from '@/forms/fixtures';
import PlainList from '@/forms/plain';
import { getForm } from '@/forms/registry';
import { Flip } from '@/forms/shared/Flip';
import { usePicker, useSplit } from '@/forms/useFormProps';
import { carriedOver } from '@/state/carriedOver';

/**
 * In an export made for measuring (`EXPO_PUBLIC_PERF_PAGES=1`, see
 * `scripts/perf/README.md`) the page is there as well, so that the 200-item
 * fixtures can be timed in production code. Never set it in anything shipped.
 */
const SHOWN = __DEV__ || process.env.EXPO_PUBLIC_PERF_PAGES === '1';

export default function FormFixture() {
  return SHOWN ? <FormFixtureScreen /> : <Redirect href="/" />;
}

function FormFixtureScreen() {
  const params = useLocalSearchParams<{ formId: string; fixture?: string; title?: string; with?: string }>();
  const form = getForm(params.formId);
  const fixtureName = isFixtureName(params.fixture) ? params.fixture : 'sample';

  const base =
    sampleCollections.find((collection) => collection.id === form.info.drawnFor) ??
    sampleCollections.find((collection) => collection.formId === form.info.id) ??
    sampleCollections[0];
  const fixture = useMemo(() => {
    const made = buildFixture(fixtureName, base, sampleSeeds[base.id]);
    return params.title ? { ...made, collection: { ...made.collection, title: params.title } } : made;
  }, [fixtureName, base, params.title]);

  const [tracker, setTracker] = useState(fixture.tracker);
  const [edits, setEdits] = useState<Record<ItemId, Partial<Item>>>({});
  const edit = (itemId: ItemId, change: Partial<Item>) =>
    setEdits((current) => ({ ...current, [itemId]: { ...current[itemId], ...change } }));
  const [flipped, setFlipped] = useState(false);
  const [log, setLog] = useState('');

  const items = useMemo(() => toViews(fixture.collection, tracker).map((item) => ({ ...item, ...edits[item.id] })), [fixture.collection, tracker, edits]);
  const split = useSplit(items);
  const pick = usePicker(items);

  const partnerTicks = useMemo(() => {
    const done = params.with ? (sampleSeeds[base.id]?.done ?? []) : [];
    return Object.fromEntries(done.flatMap(({ itemId }, at) => (at % 2 ? [] : [[itemId, params.with!]])));
  }, [params.with, base.id]);

  const actions: ListFormActions = {
    tick: (itemId) => {
      setTracker((current) => tick(current, itemId, new Date()));
      setLog(`tick ${itemId} (the app would now open the rating sheet)`);
    },
    untick: (itemId) =>
      setTracker((current) =>
        fixture.collection.kind === 'checklist'
          ? untickInPlace(current, fixture.collection, itemId)
          : untick(current, itemId),
      ),
    openItem: (itemId) => setLog(`openItem ${itemId}`),
    pick,
    makeNext: (itemId) =>
      setTracker((current) => doNext(current, fixture.collection, itemId)),
    shortlist: (itemId) => setTracker((current) => shortlist(current, fixture.collection, itemId)),
    unshortlist: (itemId) => setTracker((current) => unshortlist(current, fixture.collection, itemId)),
    add: () => setLog('add'),
    flip: () => setFlipped((current) => !current),
    together: fixture.collection.kind === 'checklist' ? undefined : () => setLog('together'),
    back: () => setLog('back'),
  };

  const props: ListFormProps = {
    collection: fixture.collection,
    items,
    ...split,
    next: nextUp(items),
    stats: statsOf(items),
    actions,
    checklist:
      fixture.collection.kind === 'checklist'
        ? {
            rounds: {
              completed: tracker.rounds?.completed ?? 0,
              lastFinishedAt: tracker.rounds?.lastFinishedAt,
              notTicked: leftLastTime(tracker, fixture.collection).map((item) => item.title),
              notTickedIds: tracker.rounds?.left,
              carriedOver: carriedOver(tracker, fixture.collection),
              loses: [],
              startAgain: () => {
                setTracker((current) => startAgain(current, fixture.collection, new Date()));
                setLog('startAgain');
              },
            },
            addItem: (title) =>
              title.trim() &&
              setTracker((current) => addItem(current, { id: `custom-${Date.now().toString(36)}-dev`, title: title.trim() })),
            tickedBy: partnerTicks,
          }
        : undefined,
    places: {
      setTags: (itemId, tags) => edit(itemId, { tags }),
      addPlace: (place) => {
        if (!place.title.trim()) return null;
        const id = `custom-${Date.now().toString(36)}-dev`;
        setTracker((current) => addItem(current, { ...place, id }));
        return id;
      },
      setPlace: (itemId, { lat, lng, facts }) =>
        edit(itemId, { lat, lng, facts: { ...items.find(({ id }) => id === itemId)?.facts, ...facts } }),
    },
  };

  const plain = (
    <PlainList
      {...props}
      frontName={form.Component ? form.info.name : null}
      onReorder={(order: ItemId[]) =>
        setTracker((current) => ({ ...current, queue: reorder(current.queue, order) }))
      }
      onAddItem={(title) =>
        setTracker((current) => addItem(current, { id: `custom-${Date.now()}`, title }))
      }
      onRemoveItem={(itemId) => setTracker((current) => removeCustomItem(current, itemId))}
      isCustom={(itemId) => tracker.customItems.some((item) => item.id === itemId)}
    />
  );

  const Form = form.Component;
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={form.info.statusBar} />
      {Form ? (
        <Flip flipped={flipped} backdrop={form.info.backdrop} front={<Form {...props} />} back={plain} />
      ) : (
        plain
      )}
      {log ? (
        <Text
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 8,
            right: 8,
            bottom: 2,
            fontSize: 10,
            color: '#fff',
            backgroundColor: 'rgba(0,0,0,0.6)',
            paddingHorizontal: 6,
            textAlign: 'center',
          }}>
          dev: {log}
        </Text>
      ) : null}
    </View>
  );
}
