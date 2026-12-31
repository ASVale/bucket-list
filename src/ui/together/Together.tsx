import { usePreventRemove, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import {
  dealHand,
  outcomeOf,
  pick,
  tidyChoosers,
  type Ballot,
  type ItemId,
  type ItemView,
} from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useRewardsStore } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useGroupMembers } from '@/state/social';
import { useStore } from '@/state/store';
import { useList, useListMeta, type ListState } from '@/state/useList';

import { useLayout } from '../layout';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { MissingCard } from '../sheets/MissingCard';
import { useCloseSheet } from '../sheets/Sheet';
import { Blotter } from './Blotter';
import { recallChoosers, rememberChoosers } from './chooserNames';
import type { Chosen } from './chosen';
import { Curtain } from './Curtain';
import { Rack, RACK_WIDTH } from './Rack';
import { Reveal } from './Reveal';
import { poolOf, SetUp, type Terms } from './SetUp';
import { NEUTRAL, tintOf } from './tints';
import { Voting } from './Voting';
import { Winner } from './Winner';
import { useModal } from '../a11y/useModal';

/**
 * Pick together: one phone, two to four people. Each goes through the same hand
 * in secret, then the envelopes are opened. Nothing about who said what is ever
 * saved, or shown as anyone's in particular.
 */
export function Together({ listId, section }: { listId: string; section?: string }) {
  const list = useList(listId);
  const hydrated = useStore((state) => state.hydrated);
  const leave = useCloseSheet(undefined);
  const names = useFirstNames(listId, list?.collection.sharedWith);
  if (hydrated && !list) {
    return (
      <MissingCard
        eyebrow="Nothing filed here"
        title="This card is blank"
        text="There is no list by that name on this device. It may have been deleted."
        onClose={leave}
      />
    );
  }
  return (
    <>
      <StatusBar style="dark" />
      {list && names ? (
        <Table list={list} names={names} section={section} />
      ) : (
        <Blotter tint={NEUTRAL}>{null}</Blotter>
      )}
    </>
  );
}

/** Whoever chose last time; else the group; else you and whoever it is shared with. */
function useFirstNames(listId: string, sharedWith?: string): string[] | null {
  const [recalled, setRecalled] = useState<string[] | null | undefined>(undefined);
  const groupId = useListMeta(listId)?.groupId;
  const members = useGroupMembers(groupId);
  const me = useSession((state) => state.profile);
  useEffect(() => {
    let live = true;
    void recallChoosers(listId).then((names) => live && setRecalled(names));
    return () => {
      live = false;
    };
  }, [listId]);

  return useMemo(() => {
    if (recalled === undefined || (groupId && members.status === 'loading')) return null;
    if (recalled) return recalled;
    const first = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? '';
    const mine = first(me?.displayName);
    const others = (members.data ?? [])
      .filter(({ role, person }) => role !== 'invited' && person.id !== me?.id)
      .map(({ person }) => first(person.displayName));
    if (others.length > 0) return tidyChoosers([mine, ...others]);
    return tidyChoosers([mine, sharedWith && sharedWith.length <= 16 ? sharedWith : '']);
  }, [recalled, groupId, members.status, members.data, me, sharedWith]);
}

type Phase =
  | { at: 'setup' }
  | { at: 'curtain'; who: number }
  | { at: 'vote'; who: number }
  | { at: 'reveal' }
  | { at: 'winner'; chosen: Chosen };

function Table({ list, names: firstNames, section }: { list: ListState; names: string[]; section?: string }) {
  const { collection, items } = list;
  const router = useRouter();
  const reduced = useReducedMotion();
  const { size, width, height } = useLayout();
  const [terms, setTerms] = useState<Terms>(() => ({
    names: firstNames,
    count: 8,
    pool: poolOf(items, 'todo', null).length >= 2 || poolOf(items, 'done', null).length < 2 ? 'todo' : 'done',
    section: section && items.some(({ group }) => group === section) ? section : null,
  }));
  const [phase, setPhase] = useState<Phase>({ at: 'setup' });
  const [hand, setHand] = useState<ItemView[]>([]);
  const [ballots, setBallots] = useState<Ballot[]>([]);
  /** What has been dealt, so that dealing again brings different ones. */
  const dealt = useRef<ItemId[]>([]);
  const dealtFrom = useRef('');
  /** What has come out of the hat for this hand. */
  const [drawn, setDrawn] = useState<ItemId[]>([]);
  const [asking, setAsking] = useState(false);
  const modal = useModal(() => setAsking(false), { open: asking });
  const leaveHow = useRef<(() => void) | null>(null);

  const underWay = phase.at === 'vote' || phase.at === 'curtain' || phase.at === 'reveal';
  const allowLeaving = usePreventRemove(underWay, ({ repeat }) => {
    leaveHow.current = repeat;
    setAsking(true);
  });

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(`/list/${collection.id}`);
  }, [router, collection.id]);

  const deal = useCallback(
    (now: Terms) => {
      const candidates = poolOf(items, now.pool, now.section);
      if (candidates.length < 2) {
        setPhase({ at: 'setup' });
        return;
      }
      const from = `${now.pool}/${now.section ?? ''}`;
      if (dealtFrom.current !== from) dealt.current = [];
      dealtFrom.current = from;
      setDrawn([]);
      if (now.names.length === 1) {
        // Nobody to agree with: the ordinary randomiser.
        const { item, seen } = pick(candidates, { pool: 'both', seen: dealt.current });
        dealt.current = seen;
        if (item) setPhase({ at: 'winner', chosen: { item, yes: 1, loves: 0 } });
        return;
      }
      const next = dealHand(candidates.map(({ id }) => id), { count: now.count, seen: dealt.current });
      dealt.current = next.seen;
      const byId = new Map(candidates.map((item) => [item.id, item]));
      setHand(next.ids.map((id) => byId.get(id)!));
      setBallots(now.names.map(() => []));
      setPhase({ at: 'vote', who: 0 });
    },
    [items],
  );

  const start = (now: Terms) => {
    setTerms(now);
    void rememberChoosers(collection.id, now.names);
    haptic.thud();
    deal(now);
  };

  const { names } = terms;
  const who = phase.at === 'vote' || phase.at === 'curtain' ? phase.who : null;
  const tint = who === null ? NEUTRAL : tintOf(who);
  const rack = size === 'regular' && width > height && who !== null;
  const stage = rack ? width - RACK_WIDTH : width;
  const matches = useMemo(
    () => (hand.length > 0 ? outcomeOf(hand.map(({ id }) => id), ballots).matches.length : 0),
    [hand, ballots],
  );

  return (
    <View style={styles.fill}>
      <Blotter tint={tint}>
        <View
          style={styles.row}
          aria-hidden={asking}
          accessibilityElementsHidden={asking}
          importantForAccessibility={asking ? 'no-hide-descendants' : 'auto'}>
          {rack ? <Rack title={collection.title} names={names} turn={who} /> : null}
          <Animated.View
            key={`${phase.at}${who ?? ''}`}
            entering={reduced ? undefined : FadeIn.duration(180)}
            style={styles.fill}>
            {phase.at === 'setup' ? (
              <SetUp list={list} initial={terms} onStart={start} onBack={leave} />
            ) : phase.at === 'curtain' ? (
              <Curtain
                names={names}
                next={phase.who}
                width={stage}
                onReady={() => setPhase({ at: 'vote', who: phase.who })}
                onLeave={leave}
              />
            ) : phase.at === 'vote' ? (
              <Voting
                collection={collection}
                hand={hand}
                name={names[phase.who]}
                place={phase.who}
                width={stage}
                ballot={ballots[phase.who]}
                onBallot={(ballot) =>
                  setBallots((all) => all.map((one, index) => (index === phase.who ? ballot : one)))
                }
                onSealed={() =>
                  setPhase(
                    phase.who + 1 < names.length ? { at: 'curtain', who: phase.who + 1 } : { at: 'reveal' },
                  )
                }
                onLeave={leave}
              />
            ) : phase.at === 'reveal' ? (
              <Reveal
                collection={collection}
                hand={hand}
                names={names}
                ballots={ballots}
                seen={drawn}
                width={stage}
                onChoose={(chosen, seen) => {
                  setDrawn(seen);
                  setPhase({ at: 'winner', chosen });
                }}
                onDealAgain={() => deal(terms)}
                onLeave={leave}
              />
            ) : (
              <Winner
                key={phase.chosen.item.id}
                collection={collection}
                chosen={phase.chosen}
                choosers={names.length}
                more={names.length > 1 && matches > 1}
                width={stage}
                onMakeNext={() => {
                  const itemId = phase.chosen.item.id;
                  useStore.getState().makeNext(collection.id, itemId);
                  useRewardsStore.getState().record({
                    type: 'took-randomiser-pick',
                    at: Date.now(),
                    collectionId: collection.id,
                    itemId,
                  });
                }}
                onOpen={() => router.push(`/list/${collection.id}/item/${phase.chosen.item.id}`)}
                onAnother={() => setPhase({ at: 'reveal' })}
                onDealAgain={() => deal(terms)}
                onDone={leave}
              />
            )}
          </Animated.View>
        </View>
      </Blotter>
      {asking ? (
        <View {...modal} aria-label="Stop choosing?" style={styles.shade}>
          <View style={styles.slip}>
            <ConfirmSlip
              question="Stop choosing?"
              consequence="The envelopes go in the bin, unopened. Your list stays as it is."
              cancelLabel="Carry on"
              confirmLabel="Stop"
              onCancel={() => setAsking(false)}
              onConfirm={() => {
                setAsking(false);
                allowLeaving();
                leaveHow.current?.();
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  shade: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(43,36,22,0.46)',
  },
  slip: { width: '100%', maxWidth: 400 },
});
