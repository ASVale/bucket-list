import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FormId } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { CommunityListDetail } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { communityActions, friendActions, useCommunityList, useFriendsDoing } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { Over } from '../shell/Over';
import { InkButton, TextButton } from '../sketch/buttons';
import { BackButton, Pencilled, ProblemLine, ProblemSlip, Stuck, useAct } from '../social/bits';
import { reportThing } from '../social/comments/words';
import { VisitorsBook } from '../social/comments/VisitorsBook';
import { useCanMeet } from '../social/Guest';
import { ReportSlip } from '../social/ReportSlip';
import { ago, firstName } from '../social/words';
import { LiveForm } from '../styles/LiveForm';
import { Lined } from '../Lined';
import { MiniObject } from '../styles/MiniObject';
import { lookOfDraft, type ListLook } from '../styles/previewData';
import { StylePicker } from '../styles/StylePicker';
import { colors, minTouch, space, type as size } from '../tokens';
import { colourOf } from './look';
import { listLook } from './objects';
import { Paper } from './Parts';
import { sectionHref } from './published';
import { TakeHome } from './TakeHome';
import { countLine } from './words';

/** One list, close to: what is on it, who made it, and adding it to yours. */
export function ListPage({ id, width, onBack, backLabel }: {
  id: string; width: number; onBack: () => void; backLabel: string;
}) {
  const insets = useSafeAreaInsets();
  const { data, status, error, refresh } = useCommunityList(id);
  /** Kept while its report is finished, as it leaves Discover at once. */
  const [reported, setReported] = useState<CommunityListDetail | null>(null);
  const list = reported ?? data;
  const spread = width >= 760;
  const pad = width >= 600 ? 32 : width < 360 ? 16 : 20;
  return (
    <View style={styles.fill}>
      {list ? null : <Paper />}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 72 }}>
        {list ? (
          <Opened
            key={list.id} list={list} width={width} pad={pad} spread={spread} top={insets.top}
            back={<BackButton onPress={onBack} label={backLabel} />}
            leaving={reported !== null} onReported={setReported} onBack={onBack}
          />
        ) : (
          <View style={{ flex: 1, paddingTop: insets.top + space.md, paddingHorizontal: pad }}>
            <View style={styles.narrow}>
              <BackButton onPress={onBack} label={backLabel} />
              <View style={{ height: space.xl }} />
              {status === 'error' && error ? (
                error.kind === 'not-found' ? <NotHere /> : <ProblemSlip error={error} onAgain={() => void refresh()} />
              ) : <Pencilled label="Fetching the list" rows={3} height={120} />}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/** Taken down by its owner, reported by you, or never there. */
function NotHere() {
  const router = useRouter();
  return (
    <Stuck>
      <Text style={styles.title} accessibilityRole="header">This list isn’t here</Text>
      <Text style={styles.text}>It has been taken down, or it isn’t one you can see.</Text>
      <InkButton label="See what’s new instead" onPress={() => router.replace(sectionHref('new'))} style={{ marginTop: space.lg }} />
    </Stuck>
  );
}

function Opened({ list, width, pad, spread, top, back, leaving, onReported, onBack }: {
  list: CommunityListDetail; width: number; pad: number; spread: boolean; top: number; back: ReactNode;
  leaving: boolean; onReported: (list: CommunityListDetail) => void; onBack: () => void;
}) {
  const [formId, setFormId] = useState<FormId>(list.formId);
  const [choosing, setChoosing] = useState(false);
  const { collection } = list;
  const look = useMemo(
    () => lookOfDraft({ title: list.title, kind: list.kind, ranked: collection.ranked, wording: list.wording, items: collection.items }, formId),
    [list.title, list.kind, list.wording, collection, formId],
  );
  const stand = useMemo(() => listLook(list, formId), [list, formId]);
  const inner = Math.min(width - pad * 2, spread ? 1000 : 560);
  const left = spread ? Math.round((inner - 40) * 0.5) : inner;
  const right = spread ? inner - left - 40 : inner;

  const about = (
    <View style={styles.block}>
      <Text style={styles.title} accessibilityRole="header">{list.title}</Text>
      <Text style={styles.count}>{countLine(list.itemCount, list.wording)}</Text>
      {list.description ? <Text style={styles.description}>{list.description}</Text> : null}
      {leaving ? null : <View style={styles.take}><TakeHome list={list} formId={formId} onStyle={() => setChoosing(true)} /></View>}
      <Maker list={list} />
    </View>
  );
  const rest = (
    <>
      <Contents list={list} />
      <FriendsWithIt id={list.id} />
      {leaving ? null : <View style={styles.block}><VisitorsBook listId={list.id} /></View>}
      <Trouble list={list} leaving={leaving} onReported={onReported} onBack={onBack} />
    </>
  );
  return (
    <>
      <View style={{ paddingTop: top + space.md, paddingHorizontal: pad, backgroundColor: colourOf(list) }}>
        <View pointerEvents="none" style={[styles.above, { backgroundColor: colourOf(list) }]} />
        <View style={{ width: inner, alignSelf: 'center' }}>{back}</View>
        <View style={styles.stage}>
          <Animated.View entering={FadeInDown.duration(260).reduceMotion(ReduceMotion.System)} style={styles.object}>
            <MiniObject look={stand} formId={formId} roomWidth={Math.min(width - pad * 2, 380)} roomHeight={196} maxScale={1.25} />
          </Animated.View>
        </View>
      </View>
      <View style={[styles.paper, { paddingHorizontal: pad }]}>
        <View style={[{ width: inner, alignSelf: 'center' }, spread && styles.spread]}>
          <View style={{ width: left }}>
            {about}
            <Preview look={look} formId={formId} width={left} />
          </View>
          <View style={{ width: right }}>{rest}</View>
        </View>
      </View>
      {choosing ? (
        <Over label="Change the style" onClose={() => setChoosing(false)}>
          <Animated.View entering={SlideInDown.duration(280).reduceMotion(ReduceMotion.System)} style={styles.picker}>
            <StylePicker
              look={look} current={formId}
              suggested={{ formId: list.formId, reason: 'as it comes' }}
              onUse={(next) => {
                setFormId(next);
                setChoosing(false);
              }}
              onClose={() => setChoosing(false)}
            />
          </Animated.View>
        </Over>
      ) : null}
    </>
  );
}

/** Where it came from: open data, or a person. */
function Maker({ list }: { list: CommunityListDetail }) {
  const router = useRouter();
  const { author, source } = list;
  if (author) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Published by ${author.displayName}, ${ago(list.publishedAt, new Date())}`}
        accessibilityHint="Opens their page"
        onPress={() => {
          haptic.tap();
          router.push(`/user/${author.id}` as Href);
        }}
        style={({ pressed }) => [styles.maker, { opacity: pressed ? 0.6 : 1 }]}>
        <Avatar id={author.avatarId} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={styles.makerName}>{author.displayName}</Text>
          <Text style={styles.small}>@{author.username} · published {ago(list.publishedAt, new Date())}</Text>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={[styles.maker, styles.official]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.makerName}>One of Bucket List’s own</Text>
        {source ? (
          <Text style={styles.small}>
            Facts from {source.name} ({source.licence}), as they stood on {dayMonthYear(source.retrieved)}. {source.url}
          </Text>
        ) : <Text style={styles.small}>Picked by hand. No outside source.</Text>}
      </View>
    </View>
  );
}

/** Long enough for the page itself to be up first. */
const LIVE_AFTER_MS = 350;

/** The real form with this list in it, small. */
function Preview({ look, formId, width }: { look: ListLook; formId: FormId; width: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), LIVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={styles.block}>
      <Text style={styles.heading} accessibilityRole="header">How it looks when you open it</Text>
      <View style={styles.preview}>
        {ready ? <LiveForm look={look} formId={formId} maxWidth={Math.min(width, 300)} maxHeight={500} /> : null}
      </View>
    </View>
  );
}

const FIRST = 8;
const MORE = 40;

/** What is on it, in plain writing. More is shown only when asked for. */
function Contents({ list }: { list: CommunityListDetail }) {
  const { items } = list.collection;
  const [shown, setShown] = useState(FIRST);
  const left = items.length - shown;
  return (
    <View style={styles.block}>
      <Text style={styles.heading} accessibilityRole="header">What’s on it</Text>
      <View style={styles.sheet}>
        {items.slice(0, shown).map((item, index) => (
          <View key={item.id} style={styles.item} accessible accessibilityLabel={[item.title, item.subtitle].filter(Boolean).join(', ')}>
            <Text style={styles.number}>{index + 1}</Text>
            <View style={{ flex: 1 }}>
              <Lined style={styles.itemTitle} numberOfLines={2}>{item.title}</Lined>
              {item.subtitle ? <Lined style={styles.small} numberOfLines={1}>{item.subtitle}</Lined> : null}
            </View>
          </View>
        ))}
      </View>
      {left > 0 ? (
        <TextButton label={left <= MORE ? `Show the other ${left}` : `Show ${MORE} more of the ${left} left`} onPress={() => setShown(shown + Math.min(left, MORE))} />
      ) : null}
    </View>
  );
}

function FriendsWithIt({ id }: { id: string }) {
  const router = useRouter();
  const { data } = useFriendsDoing(id);
  if (!data || data.length === 0) return null;
  // By name, and only names: this is who, not how far along they are.
  const friends = [...data].sort((a, b) => (a.person.displayName < b.person.displayName ? -1 : 1));
  return (
    <View style={styles.block}>
      <Text style={styles.heading} accessibilityRole="header">Friends who have it</Text>
      {friends.map(({ person }) => (
        <Pressable
          key={person.id}
          accessibilityRole="button"
          accessibilityLabel={person.displayName}
          accessibilityHint="Opens their page"
          onPress={() => {
            haptic.tap();
            router.push(`/user/${person.id}` as Href);
          }}
          style={({ pressed }) => [styles.friend, { opacity: pressed ? 0.6 : 1 }]}>
          <Avatar id={person.avatarId} size={38} />
          <Lined style={[styles.makerName, { flex: 1 }]} numberOfLines={1}>{person.displayName}</Lined>
        </Pressable>
      ))}
    </View>
  );
}

/** Reporting the list, and blocking whoever made it. */
function Trouble({ list, leaving, onReported, onBack }: {
  list: CommunityListDetail; leaving: boolean; onReported: (list: CommunityListDetail) => void; onBack: () => void;
}) {
  const [asking, setAsking] = useState<'report' | 'block' | null>(null);
  const myId = useSession((state) => state.profile?.id);
  const can = useCanMeet();
  const { problem, run } = useAct();
  const { author } = list;
  if (author?.id === myId && author) return null;
  const name = author ? firstName(author.displayName) : '';
  if (asking === 'block' && author) {
    return (
      <View style={styles.block}>
        <ConfirmSlip
          question={`Block ${name}?`}
          consequence={`Neither of you will see the other anywhere: not pages, lists, comments or news. If you are friends, that ends. ${name} isn’t told. You can unblock them later.`}
          confirmLabel="Block" cancelLabel="Don’t block"
          onCancel={() => setAsking(null)}
          onConfirm={() => void run(() => friendActions.block(author.id)).then((result) => result?.ok && onBack())}
        />
        <ProblemLine error={problem} />
      </View>
    );
  }
  return (
    <View style={styles.block}>
      {asking === 'report' ? (
        <ReportSlip
          name="this list" words={reportThing('list')}
          // Closing the thank-you is leaving a list that is no longer here.
          onClose={() => (leaving ? onBack() : setAsking(null))}
          onSend={async (reason, details) => {
            const result = await communityActions.report(list.id, reason, details || undefined);
            if (result.ok) onReported(list);
            return result;
          }}
        />
      ) : <TextButton label="Report this list" destructive onPress={() => setAsking('report')} />}
      {asking === 'report' && author && can ? <TextButton label={`Block ${name} as well`} destructive onPress={() => setAsking('block')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1, backgroundColor: colors.card, overflow: 'hidden' },
  narrow: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  above: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: 800 },
  stage: { marginTop: space.sm, marginBottom: space.xl },
  object: { alignItems: 'center' },
  take: { marginTop: space.lg },
  paper: { flexGrow: 1, backgroundColor: colors.card },
  spread: { flexDirection: 'row', gap: 40, alignItems: 'flex-start' },
  block: { marginTop: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 33, letterSpacing: -0.8, color: colors.ink },
  count: { fontFamily: font.mono.medium, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: 4 },
  description: { fontFamily: font.inter.regular, fontSize: 17, lineHeight: 25, color: colors.ink, marginTop: space.md },
  text: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 23, color: colors.pencil, marginTop: 4 },
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: colors.ink, marginBottom: space.sm },
  maker: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.lg, paddingVertical: space.sm, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule },
  official: { borderStyle: 'dashed', borderColor: colors.faint },
  makerName: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  preview: { minHeight: 500, alignItems: 'center', justifyContent: 'center' },
  sheet: { borderTopWidth: 2, borderTopColor: colors.margin },
  item: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.rule },
  number: { width: 32, textAlign: 'right', fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 21, color: colors.pencil },
  itemTitle: { fontFamily: font.inter.medium, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  friend: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
});
