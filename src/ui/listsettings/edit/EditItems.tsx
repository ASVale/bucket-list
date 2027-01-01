import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { countOf, pluralOf, type ItemId, type ItemView } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { ChromeButton } from '@/forms/shared/ChromeButton';
import { haptic } from '@/forms/shared/haptics';
import { canEditItem, useStore } from '@/state/store';
import { useList, useListMeta, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { DeskPaper } from '@/ui/launcher/DeskPaper';
import { useLayout } from '@/ui/layout';

import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { MissingCard } from '../../sheets/MissingCard';
import { InkButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { LiveView } from '../../a11y/Live';
import { fitted, useWordSize } from '../../sketch/useWordSize';
import { useGoing } from '../../social/group/useGoing';
import { colors, space } from '../../tokens';
import { editRows, finds, sectionsOf, tagsOf, toggleAll, withTag, type EditRow } from './bulk';
import { ItemRow, MARGIN, SectionRow } from './EditRow';
import { Tray, type Job } from './Tray';

/** Change many lines at once: names, sections, tags, and what goes. */
export function EditItems({ listId }: { listId: string }) {
  const router = useRouter();
  const list = useList(listId);
  const hydrated = useStore((state) => state.hydrated);
  const leave = () => (router.canGoBack() ? router.back() : router.replace(`/list/${listId}/settings` as never));
  if (list) return <Page list={list} onLeave={leave} />;
  return hydrated ? (
    <MissingCard
      eyebrow="Nothing here"
      title="This page is blank"
      text="There is no list by that name on this device. It may have been deleted."
      onClose={leave}
    />
  ) : (
    <View style={styles.screen} />
  );
}

/** What making a ready-made set your own changes, and what it does not. */
const OWNING =
  'Every tick, date, rating, note and picture stays. You can then rename, add and remove whatever you like. It will stop being set beside your friends’ lists, and will not get corrections to the set. You can’t turn it back.';

/** What a change did, and how things were before it. */
interface Undo {
  text: string;
  before: ItemView[];
  what: 'group' | 'tags';
}

function Page({ list, onLeave }: { list: ListState; onLeave: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, width, height, gutter } = useLayout();
  const { scale, large } = useWordSize();
  const beside = size === 'regular';
  const { collection, items } = list;
  const { id, wording } = collection;
  const store = useStore.getState;

  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<ItemId>>(new Set());
  const [openId, setOpenId] = useState<ItemId | null>(null);
  const [job, setJob] = useState<Job>(null);
  const [undo, setUndo] = useState<Undo | null>(null);

  /** A ready-made set, until it is made the person's own. */
  const fixed = useListMeta(id)?.fixed ?? false;
  const going = useGoing(id);
  const [making, setMaking] = useState<'asking' | 'made' | null>(null);

  const free = useMemo(
    () => new Set(items.filter((item) => !fixed || canEditItem(id, item.id)).map((item) => item.id)),
    [id, items, fixed],
  );
  const chosen = useMemo(() => items.filter((item) => picked.has(item.id)), [items, picked]);
  const shown = useMemo(() => finds(items, query), [items, query]);
  const rows = useMemo(() => editRows(shown), [shown]);
  const sections = useMemo(() => sectionsOf(items), [items]);
  const tags = useMemo(() => tagsOf(items), [items]);
  const freeShown = useMemo(() => shown.filter((item) => free.has(item.id)).map((item) => item.id), [shown, free]);
  const fixedCount = items.length - free.size;
  const allChosen = freeShown.length > 0 && freeShown.every((itemId) => picked.has(itemId));
  const countLabel = countOf(chosen.length, wording.noun);

  const choose = useCallback((itemId: ItemId) => {
    setUndo(null);
    setPicked((now) => toggleAll(now, [itemId]));
  }, []);
  const save = useCallback(
    (itemId: ItemId, title: string, detail: string) => {
      const state = useStore.getState();
      // The second line first, so that renaming knows whether it is the person's own.
      state.setItemDetails(id, itemId, { subtitle: detail });
      state.renameItem(id, itemId, title);
    },
    [id],
  );
  const letGo = () => {
    setPicked(new Set());
    setJob(null);
  };

  const move = (section: string | undefined) => {
    const before = chosen;
    for (const item of before) store().setItemDetails(id, item.id, { group: section });
    haptic.thud();
    setUndo({ text: `${upperFirst(countLabel)} moved to ${section ?? 'no section'}.`, before, what: 'group' });
    letGo();
  };
  const tag = (name: string, on: boolean) => {
    const before = chosen;
    for (const item of before) store().setItemDetails(id, item.id, { tags: withTag(item, name, on) });
    setUndo({ text: `“${name}” ${on ? 'put on' : 'taken off'} ${countLabel}.`, before, what: 'tags' });
  };
  const putBack = () => {
    if (!undo) return;
    for (const item of undo.before) {
      store().setItemDetails(id, item.id, undo.what === 'group' ? { group: item.group } : { tags: item.tags });
    }
    haptic.tap();
    setUndo(null);
  };
  const remove = () => {
    for (const item of chosen) store().removeItem(id, item.id);
    haptic.slam();
    setUndo(null);
    letGo();
  };

  const tray = (
    <>
      <Tray
        chosen={chosen}
        sections={sections}
        tags={tags}
        noun={wording.noun}
        doneWord={wording.done}
        countLabel={countLabel}
        job={job}
        onJob={setJob}
        onMove={move}
        onTag={tag}
        onDelete={remove}
        loss={job === 'delete' ? going?.(chosen) : undefined}
        onClear={letGo}
        standing={beside}
      />
      {undo ? (
        <LiveView style={[styles.undo, large && styles.wrap]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.undoText}>{undo.text}</Text>
          <TextButton label="Undo" onPress={putBack} />
        </LiveView>
      ) : null}
    </>
  );

  const renderRow = ({ item: row }: { item: EditRow }) => {
    if (row.kind === 'item') {
      return (
        <ItemRow
          item={row.item}
          doneWord={wording.done}
          chosen={picked.has(row.item.id)}
          fixed={!free.has(row.item.id)}
          open={openId === row.item.id}
          onChoose={choose}
          onOpen={setOpenId}
          onSave={save}
        />
      );
    }
    const ids = row.ids.filter((itemId) => free.has(itemId));
    return (
      <SectionRow
        name={row.name}
        count={row.ids.length}
        canChoose={ids.length > 0}
        allChosen={ids.length > 0 && ids.every((itemId) => picked.has(itemId))}
        onToggle={() => {
          setUndo(null);
          setPicked((now) => toggleAll(now, ids));
        }}
      />
    );
  };

  const trayWanted = beside || chosen.length > 0 || undo !== null;
  const side = beside ? Math.max(gutter, (width - 1040) / 2) : 0;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <DeskPaper />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.spread, { paddingTop: insets.top + (beside ? space.lg : 0), paddingHorizontal: side }]}>
          <View style={[styles.card, beside && styles.raised]}>
            <View style={styles.bar}>
              <ChromeButton kind="back" color={colors.ink} onPress={onLeave} />
              <Text maxFontSizeMultiplier={fitted(collection.title, 20, width - 70, scale)} style={styles.title} numberOfLines={1} accessibilityRole="header">
                {collection.title}
              </Text>
            </View>
            {items.length > 0 ? (
              <View style={[styles.tools, large && styles.wrap]}>
                <PencilField
                  value={query}
                  onChangeText={setQuery}
                  accessibilityLabel="Find on this list"
                  placeholder="Find…"
                  placeholderTextColor={colors.pencil}
                  autoCorrect={false}
                  clearButtonMode="while-editing"
                  style={[styles.find, large && styles.findLarge]}
                />
                {freeShown.length > 0 ? (
                  <TextButton
                    label={allChosen ? 'Choose none' : freeShown.length === 1 ? 'Choose it' : `Choose all ${freeShown.length}`}
                    onPress={() => {
                      setUndo(null);
                      setPicked((now) => toggleAll(now, freeShown));
                    }}
                  />
                ) : null}
              </View>
            ) : null}
            <View style={styles.fill}>
              <View pointerEvents="none" style={styles.marginLine} />
              <FlatList
                data={rows}
                keyExtractor={(row) => row.key}
                renderItem={renderRow}
                extraData={[picked, openId, free]}
                initialNumToRender={14}
                windowSize={7}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
                ListHeaderComponent={
                  fixed && making === 'asking' ? (
                    <View style={styles.asking}>
                      <ConfirmSlip
                        tone="offer"
                        question={`Make “${collection.title}” your own?`}
                        consequence={OWNING}
                        confirmLabel="Make it my own"
                        cancelLabel="Leave it as it is"
                        onCancel={() => setMaking(null)}
                        onConfirm={() => {
                          store().makeOwn(id);
                          haptic.thud();
                          setMaking('made');
                        }}
                      />
                    </View>
                  ) : fixed ? (
                    <View style={styles.fixed}>
                      <Text maxFontSizeMultiplier={PLAIN} style={styles.fixedText}>
                        This is a fixed set of {fixedCount}, so that you and your friends are ticking off the same{' '}
                        {pluralOf(wording.noun)}.
                      </Text>
                      <TextButton label="Make it my own" onPress={() => setMaking('asking')} />
                    </View>
                  ) : making === 'made' ? (
                    <LiveView style={styles.fixed}>
                      <Text maxFontSizeMultiplier={PLAIN} style={[styles.fixedText, styles.made]}>
                        It’s yours now, with everything you had on it. Change whatever you like.
                      </Text>
                    </LiveView>
                  ) : undefined
                }
                ListEmptyComponent={
                  <View style={styles.empty}>
                    <Text maxFontSizeMultiplier={PLAIN} style={styles.emptyTitle}>
                      {items.length === 0 ? 'Nothing on it yet' : `No ${wording.noun} like that`}
                    </Text>
                    {items.length === 0 ? (
                      <InkButton
                        label="Write the first one"
                        onPress={() => router.dismissTo(`/list/${id}?side=back&write=1` as never)}
                        style={styles.first}
                      />
                    ) : (
                      <TextButton label="Show everything" onPress={() => setQuery('')} />
                    )}
                  </View>
                }
              />
            </View>
          </View>
          {beside && free.size > 0 ? <View style={styles.sideTray}>{tray}</View> : null}
        </View>
        {!beside && trayWanted ? (
          <View style={[styles.bottomTray, { paddingBottom: insets.bottom + space.md }]}>
            {large ? (
              <ScrollView style={[styles.held, { maxHeight: height * 0.5 }]} bounces={false} keyboardShouldPersistTaps="handled">
                {tray}
              </ScrollView>
            ) : (
              tray
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  spread: { flex: 1, flexDirection: 'row', gap: 28 },
  card: { flex: 1, minWidth: 0, backgroundColor: colors.card },
  raised: { boxShadow: '2px 5px 14px rgba(40,28,10,0.24)' },
  bar: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: space.lg },
  title: { flex: 1, fontFamily: font.inter.bold, fontSize: 20, letterSpacing: -0.4, color: colors.ink, marginLeft: 6 },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: MARGIN + space.md,
    paddingRight: space.lg,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.ink,
  },
  find: { flex: 1, minWidth: 0, minHeight: 48, padding: 0, fontFamily: font.inter.regular, fontSize: 16, color: colors.ink },
  // For words much bigger than usual.
  wrap: { flexWrap: 'wrap', rowGap: 0 },
  findLarge: { flexGrow: 1, flexShrink: 1, flexBasis: 100 },
  held: { flexGrow: 0 },
  marginLine: { position: 'absolute', top: 0, bottom: 0, left: MARGIN, width: 1.5, backgroundColor: colors.margin, opacity: 0.55, zIndex: 1 },
  fixed: { paddingLeft: MARGIN + space.md, paddingRight: space.lg, paddingTop: space.md, backgroundColor: '#FFF6CE', borderBottomWidth: 1, borderBottomColor: colors.rule },
  fixedText: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  made: { paddingBottom: space.md, color: colors.tickGreen },
  asking: { paddingLeft: MARGIN + space.md, paddingRight: space.lg, paddingVertical: space.md, backgroundColor: '#FFF6CE' },
  empty: { paddingLeft: MARGIN + space.md, paddingRight: space.lg, paddingTop: space.xl, gap: space.md },
  emptyTitle: { fontFamily: font.inter.semibold, fontSize: 18, color: colors.ink },
  first: { alignSelf: 'flex-start' },
  sideTray: {
    width: 320,
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    padding: space.xl,
    marginTop: 40,
    boxShadow: '2px 5px 14px rgba(40,28,10,0.24)',
  },
  bottomTray: {
    backgroundColor: colors.card,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1.5,
    borderTopColor: colors.ink,
    boxShadow: '0px -4px 14px rgba(40,28,10,0.16)',
  },
  undo: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
  undoText: { flex: 1, fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.tickGreen },
});
