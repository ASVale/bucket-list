import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { flags } from '@/config/flags';
import { topicOf } from '@/core/rewards/topics';
import { hasRecipe, leftLastTime, type Due, type ItemId } from '@/core';
import type { ChecklistExtras, ListFormActions, ListFormProps, PlaceExtras, PlainListProps } from '@/forms/contract';
import PlainList from '@/forms/plain';
import { getForm } from '@/forms/registry';
import { BASELINE } from '@/forms/shared/baseline';
import { Flip } from '@/forms/shared/Flip';
import { haptic } from '@/forms/shared/haptics';
import { moment } from '@/forms/shared/moments';
import { whenStill } from '@/forms/shared/turns';
import { usePicker } from '@/forms/useFormProps';
import { useKeepInStep } from '@/services/sync/useKeepInStep';
import { carriedOver } from '@/state/carriedOver';
import { useRewardsStore } from '@/state/rewards';
import { useStore } from '@/state/store';
import { useList, useListMeta } from '@/state/useList';
import { useTickedBy } from '@/state/useTickedBy';
import { announce } from '@/ui/a11y/announce';
import { FilmsNews } from '@/ui/letterboxd/FilmsNews';
import { useKeepUp } from '@/ui/letterboxd/keepUp';
import { OfferCorner } from '@/ui/listviews/OfferCorner';
import { hasMap } from '@/maps/kind';
import { useListViews } from '@/ui/listviews/useListViews';
import { useReminderOffer } from '@/ui/sheets/reminderOffer';
import { fetchListSheets } from '@/ui/shell/ahead';
import { useTellFrontUp } from '@/ui/shell/stage';
import { GroupList } from '@/ui/social/group/GroupList';
import { InFull, useTellTicked } from '@/ui/social/group/InFull';
import { useGoing } from '@/ui/social/group/useGoing';
import { useGroupView } from '@/ui/social/group/view';

/** How long a form's "done" state is left on show before the rating sheet rises. */
const RATE_DELAY_MS = 550;

/** A list of one's own as it is; a group's as the group's page of it, or in its full design if that was chosen. */
export default function ListScreen() {
  const { id, write } = useLocalSearchParams<{ id: string; write?: string }>();
  const meta = useListMeta(id);
  const groupId = meta?.visibility === 'group' ? meta.groupId : undefined;
  useKeepInStep();
  const view = useGroupView(groupId !== undefined, id);
  if (!groupId) return <OpenList />;
  if (view === 'shared') return <GroupList key={id} listId={id} groupId={groupId} writing={write === '1'} />;
  return <InFull listId={id} groupId={groupId}><OpenList /></InFull>;
}

/**
 * The host of every list. It owns the data and the rules; the form on the
 * front and the plain list on the back only present them (see
 * src/forms/contract.ts).
 */
function OpenList() {
  /**
   * `side=back` opens the list on its plain side (the views' "List" tab), and
   * `write=1` with it puts the cursor in, for a list that was just made.
   */
  const { id, side, write } = useLocalSearchParams<{ id: string; side?: string; write?: string }>();
  const router = useRouter();
  const list = useList(id);
  const form = getForm(list?.collection.formId);
  const [flipped, setFlipped] = useState(side === 'back');
  // The back is only built once it has been asked for.
  const [backWanted, setBackWanted] = useState(side === 'back');
  // Asked to write on a list that is already open, front side up: turn it over.
  const [asked, setAsked] = useState(write);
  if (asked !== write) {
    setAsked(write);
    if (write && side === 'back') {
      setFlipped(true);
      setBackWanted(true);
    }
  }
  const startWriting = useMemo<PlainListProps['startWriting']>(
    () => (write && side === 'back' ? { begun: () => router.setParams({ write: undefined }) } : undefined),
    [write, side, router],
  );

  const rateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (rateTimer.current) clearTimeout(rateTimer.current);
    },
    [],
  );

  const pick = usePicker(list?.items ?? []);
  /** What the randomiser last put forward, so that taking it can be told from "do next". */
  const offered = useRef<ItemId | null>(null);

  const tellTicked = useTellTicked();
  const items = useRef(list?.items);
  useEffect(() => {
    items.current = list?.items;
  }, [list?.items]);

  /** Two or more to choose between, on a list that is chosen from at all. */
  const canChooseTogether = list?.collection.kind !== 'checklist' && (list?.items.length ?? 0) >= 2;
  const actions = useMemo<ListFormActions>(() => {
    const store = useStore.getState;
    /** For somebody who cannot see it happen: "Paddington 2, watched". The list's own words for how it now stands. */
    const say = (itemId: ItemId, now: 'done' | 'todo') => {
      const list = store().lists[id];
      const title = items.current?.find((one) => one.id === itemId)?.title;
      if (list && title) announce(`${title}, ${list.wording[now]}`);
    };
    const tookPick = (itemId: ItemId) => {
      if (offered.current !== itemId) return;
      offered.current = null;
      useRewardsStore
        .getState()
        .record({ type: 'took-randomiser-pick', at: Date.now(), collectionId: id, itemId });
    };
    return {
      tick: (itemId: ItemId) => {
        tookPick(itemId);
        tellTicked(store().tick(id, itemId));
        moment('ticked');
        haptic.ticked();
        say(itemId, 'done');
        // A checklist is ticked in passing: nobody rates the bin bags.
        if (store().lists[id]?.kind === 'checklist') return;
        if (rateTimer.current) clearTimeout(rateTimer.current);
        rateTimer.current = setTimeout(() => {
          router.push(`/list/${id}/rate/${itemId}`);
        }, RATE_DELAY_MS);
      },
      untick: (itemId: ItemId) => {
        store().untick(id, itemId);
        tellTicked(null);
        haptic.warned();
        say(itemId, 'todo');
      },
      openItem: (itemId: ItemId) => {
        // A dish with its recipe written down is opened to be cooked; its card is one tap on from there.
        const item = items.current?.find((one) => one.id === itemId);
        router.push(item && hasRecipe(item) ? `/list/${id}/recipe/${itemId}` : `/list/${id}/item/${itemId}`);
      },
      openRecipe: (itemId: ItemId) => {
        router.push(`/list/${id}/recipe/${itemId}`);
      },
      pick: (pool) => {
        const item = pick(pool);
        offered.current = item?.status === 'todo' ? item.id : null;
        return item;
      },
      makeNext: (itemId: ItemId) => {
        store().makeNext(id, itemId);
        tookPick(itemId);
        haptic.thud();
      },
      shortlist: (itemId: ItemId) => {
        store().shortlist(id, itemId);
        haptic.tap();
      },
      unshortlist: (itemId: ItemId) => {
        store().unshortlist(id, itemId);
        haptic.tap();
      },
      together: canChooseTogether ? () => router.push(`/list/${id}/together`) : undefined,
      add: () => router.push(`/list/${id}/add`),
      flip: () => {
        setBackWanted(true);
        setFlipped((current) => !current);
      },
      back: () => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      },
    };
  }, [id, router, pick, canChooseTogether, tellTicked]);

  const onReorder = useCallback((order: ItemId[]) => useStore.getState().reorder(id, order), [id]);
  const onAddItem = useCallback(
    (title: string) => {
      useStore.getState().addItem(id, title);
    },
    [id],
  );
  const onAddFromSheet = useCallback(() => router.push(`/import?to=${id}` as never), [router, id]);
  const isFilms = list ? topicOf(list.collection) === 'film' : false;
  const onAddFromLetterboxd = useMemo(
    () => (isFilms ? () => router.push(`/letterboxd?to=${id}` as never) : undefined),
    [isFilms, router, id],
  );
  useKeepUp(id);
  const onRemoveItem = useCallback(
    (itemId: ItemId) => useStore.getState().removeItem(id, itemId),
    [id],
  );
  const lossOf = useGoing(id);
  const customIds = useMemo(
    () => new Set(list?.tracker.customItems.map((item) => item.id) ?? []),
    [list?.tracker.customItems],
  );
  // Of a ready-made set, only what they added is theirs to take off.
  const fixed = useListMeta(id)?.fixed ?? false;
  const isCustom = useCallback((itemId: ItemId) => !fixed || customIds.has(itemId), [fixed, customIds]);

  const places = useMemo<PlaceExtras>(
    () => ({
      setTags: (itemId, tags) => useStore.getState().setItemDetails(id, itemId, { tags }),
      addPlace: (place) => 
        useStore.getState().addMany(id, [{ item: place, done: false }], `“${place.title.trim()}”`)[0] ?? null,
      setPlace: (itemId, at) => useStore.getState().setPlace(id, itemId, at),
    }),
    [id],
  );

  useTellFrontUp(flipped || !form.Component ? null : actions.flip);
  const views = useListViews(id, 'list', list ? hasMap({ id, items: list.items }) : false);
  const dates = useMemo<PlainListProps['dates']>(
    () => (flags.dueDates ? {
      set: (itemId: ItemId, due: Due | null) => {
        if (!due) {
          useStore.getState().clearDue(id, itemId);
          return;
        }
        useStore.getState().setDue(id, itemId, due);
        void useReminderOffer.getState().dateSet('list');
      },
      pickDay: (itemId: ItemId) => router.push(`/list/${id}/item/${itemId}?due=1`),
    } : undefined),
    [id, router],
  );
  const rounds = useMemo<PlainListProps['rounds']>(() => {
    if (list?.collection.kind !== 'checklist') return undefined;
    const { collection, tracker } = list;
    return {
      completed: tracker.rounds?.completed ?? 0,
      lastFinishedAt: tracker.rounds?.lastFinishedAt,
      notTicked: leftLastTime(tracker, collection).map((item) => item.title),
      notTickedIds: tracker.rounds?.left,
      carriedOver: carriedOver(tracker, collection),
      loses: !flags.dueDates ? [] : [
        ...(list.done.some(({ id: itemId }) => tracker.entries[itemId]?.due) ? ['due dates' as const] : []),
        ...(tracker.target && list.todo.length === 0 ? ['finish date' as const] : []),
      ],
      startAgain: () => useStore.getState().startAgain(id),
    };
  }, [list, id]);
  const isChecklist = list?.collection.kind === 'checklist';
  const tickedBy = useTickedBy(id, isChecklist, list?.stats.done ?? 0);
  const checklist = useMemo<ChecklistExtras | undefined>(
    () => (rounds ? { rounds, addItem: onAddItem, tickedBy } : undefined),
    [rounds, onAddItem, tickedBy],
  );

  const formProps = useMemo<ListFormProps | null>(
    () =>
      list && {
        collection: list.collection,
        items: list.items,
        todo: list.todo,
        shortlist: list.shortlist,
        rest: list.rest,
        done: list.done,
        next: list.next,
        stats: list.stats,
        actions,
        checklist,
        views,
        places,
      },
    [list, actions, checklist, views, places],
  );
  const Form = form.Component;
  const frontName = Form ? form.info.name : null;
  // Each side is kept as an element, so that it is only drawn again when what it
  // shows has changed, and not each time a sheet opens or closes over it.
  const front = useMemo(() => (Form && formProps ? <Form {...formProps} /> : null), [Form, formProps]);
  const plain = useMemo(
    () =>
      formProps && (!Form || backWanted) ? (
        <PlainList
          {...formProps}
          frontName={frontName}
          onReorder={onReorder}
          onAddItem={onAddItem}
          onRemoveItem={onRemoveItem}
          lossOf={lossOf}
          isCustom={isCustom}
          dates={dates}
          rounds={rounds}
          startWriting={startWriting}
          onAddFromSheet={onAddFromSheet}
          onAddFromLetterboxd={onAddFromLetterboxd}
        />
      ) : null,
    [Form, formProps, backWanted, frontName, onReorder, onAddItem, onRemoveItem, lossOf, isCustom, dates, rounds, startWriting, onAddFromSheet, onAddFromLetterboxd],
  );
  // The side that is face down keeps up too, but only once the tap is dealt with.
  const frontInTime = useDeferredValue(front);
  const plainInTime = useDeferredValue(plain);

  // In a browser, once the list has come to rest, the sheets a tick opens are
  // fetched and the back is built behind the front a little at a time, so that
  // neither is waited for when it is asked for: turning the card over for the
  // first time took as long again as opening the list. Not on a phone until it
  // has been tried on one (docs/performance.md).
  const there = Boolean(formProps);
  const hasFront = Form !== null;
  useEffect(() => {
    if (Platform.OS !== 'web' || !there || BASELINE) return;
    return whenStill(() => {
      fetchListSheets();
      if (hasFront) startTransition(() => setBackWanted(true));
    });
  }, [there, hasFront]);

  // For the measuring kit: a list with no form of its own is in, and the back of one that has.
  const plainIn = plain !== null;
  useEffect(() => {
    if (plainIn) moment(Form ? 'back-in' : 'form-in');
  }, [plainIn, Form]);

  if (!list) {
    // Saved state is still loading, or the id is unknown.
    return <View style={{ flex: 1, backgroundColor: form.info.backdrop }} />;
  }

  if (!Form) {
    return (
      <>
        <StatusBar style="dark" />
        {plain}
        <OfferCorner place="list" above={208} />
        <FilmsNews listId={id} />
      </>
    );
  }

  return (
    <>
      <StatusBar style={flipped ? 'dark' : form.info.statusBar} />
      <Flip
        flipped={flipped}
        backdrop={form.info.backdrop}
        front={flipped ? frontInTime : front}
        back={flipped ? plain : plainInTime}
      />
      <OfferCorner place="list" above={208} />
      <FilmsNews listId={id} />
    </>
  );
}
