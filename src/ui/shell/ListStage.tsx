import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getForm } from '@/forms/registry';
import { wordsFor } from '@/forms/words';
import { hasMap } from '@/maps/kind';
import { useStore } from '@/state/store';
import { useList } from '@/state/useList';

import { BREAKPOINTS, useLayout } from '../layout';
import { SideTabs } from '../listviews/SideTabs';
import { useListViews } from '../listviews/useListViews';
import { Beside } from './Beside';
import { space } from '../tokens';
import { DeskNotice } from './DeskNotice';
import { Ground } from './Ground';
import { LISTS_RAIL, ListsRail } from './ListsRail';
import { listPath } from './openOnList';
import { PickedUp } from './PickedUp';
import { FrontUp, placeOnStage, STAGE_WIDTH, StageProvider, type TurnOver } from './stage';

/**
 * Where an open list is shown. On a phone, simply the screen. On an iPad or a
 * wide window, the other lists stand down the left and the form has the rest, as
 * much of it as its catalogue entry asks for (`stage`). The room it stands in is
 * carried out to the edges, with the list's other views as tabs on the right and,
 * where there is space, its name and how far along it is on the left.
 */
export function ListStage({ id, children }: { id: string; children: ReactNode }) {
  const router = useRouter();
  const { size, width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const list = useList(id);
  const collection = list?.collection;
  const formId = collection?.formId;
  const hydrated = useStore((state) => state.hydrated);
  const { info } = getForm(formId);
  const regular = size === 'regular';
  const views = useListViews(id, 'list', collection ? hasMap(collection) : false);
  const [front, setFront] = useState<{ over: TurnOver } | null>(null);
  // The list is already open: its tab turns the form over to the plain side.
  const sideViews = useMemo(
    () => views.map((view) => (view.id === 'list' && front ? { ...view, onPress: front.over } : view)),
    [views, front],
  );
  // The rail has dealt with the left edge.
  const inside = useMemo(() => ({ ...insets, left: 0 }), [insets]);

  // Kept the same from one tick to the next, so that the rail is left alone.
  const onChoose = useCallback((next: string) => router.replace(listPath(next)), [router]);
  const onHome = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);

  if (hydrated && !collection) {
    return (
      <DeskNotice
        mark="question"
        title="Nothing here"
        text="There is no list by that name on this device. It may have been deleted, or the link may be an old one."
        action="Back to my lists"
        onPress={() => router.dismissTo('/')}
      />
    );
  }

  if (!regular) {
    return (
      <View style={[styles.fill, { backgroundColor: info.backdrop }]}>
        <PickedUp style={styles.fill}>{children}</PickedUp>
      </View>
    );
  }

  const wide = width >= BREAKPOINTS.wide;
  const pane = width - (wide ? LISTS_RAIL.wide : LISTS_RAIL.narrow) - insets.left;
  const fills = info.stage?.edgeToEdge ?? false;
  const place = placeOnStage(pane, info.stage?.regular ?? STAGE_WIDTH);
  const dark = info.statusBar === 'light';
  return (
    <View style={[styles.row, { backgroundColor: info.backdrop }]}>
      <ListsRail
        current={id}
        wide={wide}
        onChoose={onChoose}
        onHome={onHome}
      />
      <View style={styles.pane}>
        {fills ? null : <Ground formId={info.id} dark={dark} medals={info.id === 'sticker-album' && !!list && !wordsFor(list.collection, info.id).home} />}
        {list && !fills && place.beside ? (
          <Beside list={list} width={place.beside} height={height} top={insets.top} dark={dark} />
        ) : null}
        {/* Under the page, so that its shadow falls on them. */}
        {front && !fills ? (
          <View style={[styles.tabs, { left: place.left + place.width - 2, top: insets.top + space.xl }]}>
            <SideTabs views={sideViews} width={place.tabs} from="page" />
          </View>
        ) : null}
        <PickedUp
          key={id}
          style={[
            styles.stage,
            { backgroundColor: info.backdrop },
            fills ? { left: 0, width: pane } : { left: place.left, width: place.width },
            fills ? null : { boxShadow: `0px 0px 34px rgba(20,14,4,${dark ? 0.6 : 0.24})` },
          ]}>
          <SafeAreaInsetsContext.Provider value={inside}>
            <StageProvider width={fills ? pane : place.width} height={height} column={fills ? place : undefined}>
              <FrontUp.Provider value={setFront}>{children}</FrontUp.Provider>
            </StageProvider>
          </SafeAreaInsetsContext.Provider>
        </PickedUp>
        {front && fills ? (
          <View style={[styles.tabs, { right: 0, top: insets.top + space.xl }]}>
            <SideTabs views={sideViews} width={place.tabs} from="screen" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  pane: { flex: 1, overflow: 'hidden' },
  tabs: { position: 'absolute' },
  stage: { position: 'absolute', top: 0, bottom: 0 },
});
