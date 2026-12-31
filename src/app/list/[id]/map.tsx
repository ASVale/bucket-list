import { useLocalSearchParams, useRouter } from 'expo-router';
import { lazy, Suspense, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { withEngine } from '@/forms/shared/engine';
import { usePicker } from '@/forms/useFormProps';
import { NoMap } from '@/maps/chrome/NoMap';
import { dressFor } from '@/maps/dress';
import { hasMap } from '@/maps/kind';
import { useList, type ListState } from '@/state/useList';
import { useStore } from '@/state/store';
import { isLight, progressLine } from '@/ui/launcher/format';
import { useLayout } from '@/ui/layout';
import { ViewTabs } from '@/ui/listviews/ViewTabs';
import { useListViews } from '@/ui/listviews/useListViews';
import { Opening } from '@/ui/shell/Opening';
import { colors } from '@/ui/tokens';

// The map, its shapes and its drawing code are fetched when a map is opened,
// not with the app.
const ListMap = lazy(() => withEngine(() => import('@/maps/ListMap')));

export default function ListMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const list = useList(id);
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(id ? `/list/${id}` : '/');
  }, [router, id]);

  if (!list) {
    return (
      <NoMap
        title="That list is not here"
        body="It may have been removed, or it is still being fetched."
        action="Back"
        onAction={back}
      />
    );
  }
  return <Mapped key={list.collection.id} list={list} back={back} />;
}

function Mapped({ list, back }: { list: ListState; back(): void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const { collection, items } = list;
  const mappable = hasMap(collection);
  const views = useListViews(collection.id, 'map', true);
  const pick = usePicker(items);
  const open = useCallback((itemId: string) => router.push(`/list/${collection.id}/item/${itemId}`), [router, collection.id]);
  const makeNext = useCallback((itemId: string) => useStore.getState().makeNext(collection.id, itemId), [collection.id]);

  return (
    <View style={[styles.desk, { paddingTop: insets.top }]}>
      <ViewTabs views={views} current="map" />
      <View style={[styles.card, { backgroundColor: mappable ? dressFor(collection.formId).backdrop : colors.paper }]}>
        {mappable ? (
          <Suspense
            fallback={
              <Opening
                title={collection.title}
                line={progressLine(list.stats, collection.wording)}
                backdrop={dressFor(collection.formId).backdrop}
                light={!isLight(dressFor(collection.formId).backdrop)}
                width={width}
                onBack={back}
              />
            }>
            <ListMap list={list} pick={pick} onBack={back} onOpen={open} onMakeNext={makeNext} />
          </Suspense>
        ) : (
          <NoMap
            title="Nothing here goes on a map"
            body={`A map is drawn for lists of places: countries, grounds, pubs, swims. ${collection.title} is not that kind of list, and is none the worse for it.`}
            action="Back to the list"
            onAction={back}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.rule },
  card: { flex: 1, overflow: 'hidden' },
});
