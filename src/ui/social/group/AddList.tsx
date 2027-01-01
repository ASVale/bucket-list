import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { looksBack, personalCopyOf, type Collection, type FormId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { CommunityListSummary, GroupSummary } from '@/services/backend/types';
import { groupActions, groupListActions, useCommunity } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollections, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { BlankCovers, Covers } from '../../discover/Covers';
import { UNEVEN } from '../../home/look';
import { LIST_SORTS } from '../../listSorts';
import { formForName, readTopic } from '../../newlist/topics';
import { PencilField } from '../../sketch/PencilField';
import { useWordSize } from '../../sketch/useWordSize';
import { TextButton } from '../../sketch/buttons';
import { BucketLine } from '../../brand/BucketLoad';
import { colors, minTouch, space } from '../../tokens';
import { ProblemLine, ProblemSlip, useAct } from '../bits';
import { Artwork, Rise, Tile, TickBox, WideButton } from './pieces';
import { OWN_PRIVATE, SHARE_ONE, SHOWN } from './words';

export interface Added {
  listId: string;
  title: string;
  /** Started just now, with nothing on it: go straight to writing. */
  empty?: boolean;
}

type Pane = { at: 'choose' } | { at: 'new' } | { at: 'ready' } | { at: 'yours'; list: Collection } | { at: 'one'; list: CommunityListSummary };

const TITLES = { choose: 'Add a list', new: 'A new list', ready: 'Ready-made lists', yours: 'Share this one?', one: 'Add this one?' } as const;

/** Put a list in a group: a new one, one like one of yours, or a ready-made one. Says what each means before it is done. */
export function AddList({ group, onClose, onAdded }: { group: GroupSummary; onClose: () => void; onAdded: (list: Added) => void }) {
  const [pane, setPane] = useState<Pane>({ at: 'choose' });
  const [query, setQuery] = useState('');
  const back = pane.at === 'choose' ? undefined : () => setPane({ at: pane.at === 'one' ? 'ready' : 'choose' });
  return (
    <Rise title={TITLES[pane.at]} closeLabel="Cancel" tall onClose={onClose} onBack={back}>
      {pane.at === 'choose' ? <Choose group={group} onPane={setPane} /> : null}
      {pane.at === 'new' ? <NewOne group={group} onAdded={onAdded} /> : null}
      {pane.at === 'yours' ? <Yours group={group} list={pane.list} onAdded={onAdded} /> : null}
      {pane.at === 'ready' ? <Ready query={query} onQuery={setQuery} onOne={(list) => setPane({ at: 'one', list })} /> : null}
      {pane.at === 'one' ? <One group={group} list={pane.list} onAdded={onAdded} /> : null}
    </Rise>
  );
}

const GAP = 14;

function Choose({ group, onPane }: { group: GroupSummary; onPane: (pane: Pane) => void }) {
  const lists = useCollections();
  const meta = useStore((state) => state.meta);
  const { scale } = useWordSize();
  const [width, setWidth] = useState(0);
  const here = new Set(group.lists.map((one) => one.personalId));
  const mine = lists.filter((list) => meta[list.id]?.visibility !== 'group' && !here.has(list.id));
  const columns = width > 460 && scale < 1.4 ? 3 : 2;
  const tile = (width - GAP * (columns - 1)) / columns;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <WideButton label="Start a new one" plus onPress={() => onPane({ at: 'new' })} />
      <View style={{ height: 10 }} />
      <WideButton label="From ready-made lists" outline onPress={() => onPane({ at: 'ready' })} />
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.head}>Or share one of yours</Text>
      {mine.length ? <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{SHARE_ONE}</Text>
        : <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{lists.length === 0 ? 'You have no lists of your own yet.' : 'Every list you have is in here already.'}</Text>}
      {width > 0 ? (
        <View style={styles.tiles}>
          {mine.map((list) => (
            <Tile
              key={list.id} listId={list.id} title={list.title} formId={list.formId} width={tile} height={Math.round(tile * 0.755)}
              hint="Says what sharing it means, before you do" onPress={() => onPane({ at: 'yours', list })}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** What sharing one of yours means, and whether they see what you have done on it: the list's own "Who can see it". */
function Yours({ group, list, onAdded }: { group: GroupSummary; list: Collection; onAdded: (list: Added) => void }) {
  const was = useListMeta(list.id)?.visibility ?? 'groups';
  const [seen, setSeen] = useState(was !== 'private');
  const { busy, problem, run } = useAct();
  const add = async () => {
    // Before it goes in, so that nothing is seen for a moment.
    if (seen !== (was !== 'private') && !(await run(() => groupActions.setVisibility(list.id, seen ? 'groups' : 'private')))?.ok) return;
    const result = await run(() => groupListActions.add(group.id, list.id));
    if (!result?.ok) return;
    haptic.thud();
    onAdded({ listId: result.value.listId, title: list.title });
  };
  return (
    <View>
      <View style={styles.art}><Artwork listId={list.id} title={list.title} width={204} height={154} /></View>
      <Point>Your own list stays exactly as it is.</Point>
      <Point>The group gets one of its own, with the same things on it and nothing ticked.</Point>
      <Point>{looksBack(list) ? 'A tick there means you did it together, so it’s ticked on yours too. You can take it off yours if you weren’t there.' : 'What you tick there yourself is ticked on yours too.'}</Point>
      <Pressable
        accessibilityRole="switch" aria-checked={seen} accessibilityLabel={`Let them see mine. ${seen ? SHOWN : OWN_PRIVATE}`}
        onPress={() => { haptic.step(); setSeen(!seen); }} style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
        <TickBox ticked={seen} />
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.strong}>Let them see mine</Text>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>{seen ? SHOWN : `Your own list is kept private: people in the group see nothing on it. They see what you write and rate on the group’s.`}</Text>
        </View>
      </Pressable>
      <WideButton label={busy ? 'Adding it…' : `Add it to ${group.name}`} busy={busy} onPress={() => void add()} />
      <ProblemLine error={problem} />
    </View>
  );
}

function Point({ children }: { children: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.dot} />
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

function NewOne({ group, onAdded }: { group: GroupSummary; onAdded: (list: Added) => void }) {
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<'lookBack' | 'errands' | null>(null);
  const { busy, problem, run } = useAct();
  // Read from the name until they say: "Weekly shop" is errands, "Places to eat" is not.
  const topic = useMemo(() => readTopic(name), [name]);
  const guess = looksBack({ id: '', title: name, kind: topic.kind, formId: 'plain', ranked: false, items: [], wording: topic.wordings[0] }) ? 'lookBack' : 'errands';
  const sort = chosen ?? guess;
  const make = async () => {
    const title = name.trim();
    if (!title) return;
    // As its name suggests, unless they said the other: then a list that starts again, or one that does not.
    const as = sort === guess ? topic : sort === 'errands' ? { kind: 'checklist' as const, ranked: false } : { kind: 'queue' as const, ranked: false };
    const formId: FormId = sort === guess ? formForName(title) : sort === 'errands' ? 'fridge-pad' : 'plain';
    const result = await run(() => groupListActions.create(group.id, { title, kind: as.kind, ranked: as.ranked, formId, wording: topic.wordings[0] }));
    if (!result?.ok) return;
    if (sort !== guess) useStore.getState().setLookBack(result.value.listId, sort === 'lookBack');
    haptic.thud();
    onAdded({ listId: result.value.listId, title, empty: true });
  };
  return (
    <View>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>What’s it called?</Text>
      <PencilField
        autoFocus value={name} onChangeText={setName} placeholder="Places to eat" placeholderTextColor={colors.pencil} accessibilityLabel="What it’s called"
        maxLength={60} returnKeyType="done" onSubmitEditing={() => void make()} style={styles.input} focusStyle={styles.writing}
      />
      <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>What kind?</Text>
      <View style={styles.kinds} accessibilityRole="radiogroup" accessibilityLabel="What kind of list">
        {(['lookBack', 'errands'] as const).map((id) => (
          <Pressable
            key={id} accessibilityRole="radio" aria-checked={sort === id} accessibilityLabel={`${LIST_SORTS[id].one}. ${LIST_SORTS[id].line}`}
            onPress={() => { haptic.step(); setChosen(id); }} style={({ pressed }) => [styles.kind, sort === id && styles.kindOn, { opacity: pressed ? 0.7 : 1 }]}>
            <Text maxFontSizeMultiplier={1.5} style={styles.strong}>{LIST_SORTS[id].one}</Text>
          </Pressable>
        ))}
      </View>
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.small, { marginBottom: space.xl }]}>
        {sort === 'errands' ? 'Shopping, packing, jobs: ticked in passing, and it can start again.' : 'Things to do and look back on. A tick is for everyone in the group.'}
      </Text>
      <WideButton label={busy ? 'Making it…' : 'Make the list'} busy={busy} disabled={!name.trim()} onPress={() => void make()} />
      <ProblemLine error={problem} />
    </View>
  );
}

function Ready({ query, onQuery, onOne }: { query: string; onQuery: (query: string) => void; onOne: (list: CommunityListSummary) => void }) {
  const lists = useCommunity({ search: query });
  const [width, setWidth] = useState(0);
  return (
    <View style={{ paddingTop: 4 }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <PencilField
        value={query} onChangeText={onQuery} placeholder="Pubs, films, days out" placeholderTextColor={colors.pencil} accessibilityLabel="Look for a ready-made list"
        returnKeyType="search" style={[styles.input, { marginBottom: space.lg }]} focusStyle={styles.writing}
      />
      {width === 0 ? null : lists.status === 'loading' ? <BlankCovers rows={2} label="Fetching ready-made lists" />
        : lists.status === 'error' && lists.error ? <ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} />
        : lists.status === 'empty' ? <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Nothing by that name. Try one word of it.</Text>
        : (
          <>
            <Covers name="group" lists={lists.items} width={width} onOpen={(id) => { const list = lists.items.find((one) => one.id === id); if (list) onOne(list); }} />
            {lists.hasMore ? (
              <View style={styles.moreRow}>
                {lists.loadingMore ? <BucketLine label="Fetching more" /> : <TextButton label="Show more" onPress={() => void lists.loadMore()} />}
              </View>
            ) : null}
          </>
        )}
    </View>
  );
}

function One({ group, list, onAdded }: { group: GroupSummary; list: CommunityListSummary; onAdded: (list: Added) => void }) {
  const { busy, problem, run } = useAct();
  const own = useStore((state) => personalCopyOf(state, list.id));
  const isPrivate = useListMeta(own ?? undefined)?.visibility === 'private';
  const add = async () => {
    const result = await run(() => groupListActions.addReadyMade(group.id, list.id));
    if (!result?.ok) return;
    haptic.thud();
    onAdded({ listId: result.value.listId, title: list.title });
  };
  return (
    <View>
      <View style={styles.art}><Artwork listId={list.id} title={list.title} formId={list.formId} kind={list.kind} wording={list.wording} width={204} height={154} /></View>
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.strong, styles.name]}>{list.title}</Text>
      <Point>{`The group gets it with nothing ticked${list.kind === 'checklist' ? '' : ', and one tick there is for everyone'}.`}</Point>
      {own ? <Point>{`You have this one yourself, so the two are linked. Yours stays as it is. ${isPrivate ? OWN_PRIVATE : SHOWN}`}</Point> : null}
      <View style={{ height: space.md }} />
      <WideButton label={busy ? 'Adding it…' : `Add it to ${group.name}`} busy={busy} onPress={() => void add()} />
      <ProblemLine error={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: space.xl },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: '#55514A' },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#55514A' },
  strong: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 22, marginTop: space.lg },
  art: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.xl },
  name: { textAlign: 'center', fontSize: 17, lineHeight: 23, marginBottom: space.md },
  point: { flexDirection: 'row', gap: 11, paddingVertical: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 7, backgroundColor: colors.highlighter, borderWidth: 1, borderColor: colors.ink },
  link: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, marginTop: space.md, marginBottom: space.md, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.rule },
  label: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: space.md, marginBottom: 7 },
  input: { minHeight: 50, borderWidth: 1.8, borderColor: colors.ink, paddingHorizontal: 13, fontFamily: font.inter.regular, fontSize: 16.5, color: colors.ink, backgroundColor: '#FFFFFF', ...UNEVEN },
  writing: { boxShadow: `0px 0px 0px 3px ${colors.highlighter}` },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 9 },
  kind: { flexGrow: 1, flexBasis: 130, minHeight: Math.max(minTouch, 50), alignItems: 'center', justifyContent: 'center', borderWidth: 1.4, borderColor: '#8C877D', backgroundColor: '#FFFFFF', ...UNEVEN },
  kindOn: { borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.highlighter },
  moreRow: { minHeight: 48, marginTop: space.lg, justifyContent: 'center' },
});
