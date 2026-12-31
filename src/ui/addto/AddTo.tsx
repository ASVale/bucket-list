import IconPencil from '@tabler/icons-react-native/IconPencil';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { hasRecipe, hasShortlist, type ItemId, type ItemView } from '@/core';
import { topicOf } from '@/core/rewards/topics';
import { shortRoll } from '@/forms/plain/wording';
import { haptic } from '@/forms/shared/haptics';
import { oneOf } from '@/forms/words';
import { TEXT_LIMITS, useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { announce } from '@/ui/a11y/announce';
import { LiveView } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';
import { readLines } from '@/ui/newlist/paste';
import { ConfirmSlip } from '@/ui/sheets/ConfirmSlip';
import { EDGE, Entry, INDENT, Sheet, useCloseSheet } from '@/ui/sheets/Sheet';
import { goesWith } from '@/ui/sheets/words';
import { InkButton, TextButton } from '@/ui/sketch/buttons';
import { PencilField } from '@/ui/sketch/PencilField';
import { useWordSize } from '@/ui/sketch/useWordSize';
import { colors, minTouch, space } from '@/ui/tokens';

import { addToTitle, canShortlist, findOn, MOST_FOUND, planPaste, sameAs, tellPlan, type PastePlan } from './plan';
import { AddedLine, FoundLine } from './Rows';
import { onListAs, type Suggesting, type Suggestion } from './suggestion';

/** One thing this sheet did, which can be undone. */
interface Added {
  key: number;
  title: string;
  /** What it was, where that is not plain from the title. */
  how?: string;
  /** Put on the list. */
  added: ItemId[];
  /** On a ready-made set already, and put on the shortlist. */
  chosen: ItemId[];
  /** Takes off what was filled in by itself. */
  not?: () => void;
}

/**
 * The one way to add to any list from its front: write a name, press Return,
 * write the next. On a ready-made set what is there already is found first, and
 * where there is a `lookup` the real thing is offered. Return never waits for it.
 */
export function AddTo({ list, lookup }: { list: ListState; lookup?: Suggesting }) {
  const { collection, items } = list;
  const { id, wording } = collection;
  const router = useRouter();
  const close = useCloseSheet(id);
  const { scale } = useWordSize();
  const field = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [paste, setPaste] = useState<PastePlan | null>(null);
  const [done, setDone] = useState<Added[]>([]);
  const [told, setTold] = useState<string | null>(null);
  /** Return was pressed on what may be half a name. */
  const [asking, setAsking] = useState(false);
  const count = useRef(0);
  /** The one whose Undo is being asked about. */
  const [doubting, setDoubting] = useState<number | null>(null);

  // In a browser the card is out of sight, and nothing on it can be written in,
  // until it starts to rise. So `autoFocus` comes too early there: ask again until it takes.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let frame = 0;
    const ask = (left: number) => {
      field.current?.focus();
      if (left > 0 && !field.current?.isFocused()) frame = requestAnimationFrame(() => ask(left - 1));
    };
    frame = requestAnimationFrame(() => ask(40));
    return () => cancelAnimationFrame(frame);
  }, []);

  const set = hasShortlist(collection);
  const noun = wording.noun.trim() || 'thing';
  const same = useMemo(() => sameAs(text, items), [text, items]);
  const found = useMemo(() => (set ? findOn(text, items) : same ? [same] : []), [set, text, items, same]);
  const shown = found.slice(0, MOST_FOUND);
  const suggested = (text.trim() ? (lookup?.suggestions ?? []) : [])
    .filter((one) => !onListAs(one, shown))
    .slice(0, MOST_FOUND - shown.length);
  const title = readLines(text, [], TEXT_LIMITS.itemTitle).add[0] ?? '';

  const say = (written: string) => {
    setText(written);
    lookup?.onText(written);
  };
  const finish = (one: Omit<Added, 'key'>, says: string) => {
    haptic.tap();
    announce(says);
    setDone((before) => [{ ...one, key: ++count.current }, ...before]);
    say('');
    setPaste(null);
    setTold(null);
    setAsking(false);
    field.current?.focus();
  };
  const refuse = (what: string) => {
    haptic.warned();
    setTold(`There is no room left on this device, so ${what} not added. Nothing you had is lost.`);
  };

  const add = (name: string) => {
    const itemId = useStore.getState().addItem(id, name);
    if (!itemId) return refuse(`“${name}” was`);
    finish({ title: name, added: [itemId], chosen: [] }, `Added ${name}`);
    // Looked up afterwards, and never waited for.
    void lookup?.onTyped?.(itemId, name).then((filled) => {
      if (!filled) return;
      setDone((before) => before.map((one) => (one.added[0] === itemId ? { ...one, how: filled.detail, not: filled.undo } : one)));
      announce(`${name}: found ${filled.detail}`);
    });
  };
  const choose = (item: ItemView) => {
    useStore.getState().shortlist(id, item.id);
    finish({ title: item.title, how: 'Put on the shortlist', added: [], chosen: [item.id] }, `${item.title} is on the shortlist`);
  };
  const addReal = (one: Suggestion) => {
    const name = one.item.title;
    const [itemId] = useStore.getState().addMany(id, [{ item: one.item, done: false }], `“${name}”`);
    if (!itemId) return refuse(`“${name}” was`);
    lookup?.onAdded?.(itemId, one);
    finish({ title: name, how: one.detail ?? one.item.subtitle, added: [itemId], chosen: [] }, `Added ${name}`);
  };
  const open = (item: ItemView) => router.push(`/list/${id}/${hasRecipe(item) ? 'recipe' : 'item'}/${item.id}`);

  /** Return, or the button. */
  const enter = (written: string) => {
    const name = readLines(written, [], TEXT_LIMITS.itemTitle).add[0];
    field.current?.focus();
    if (!name) return say('');
    const there = sameAs(name, items);
    if (there && canShortlist(collection, there)) return choose(there);
    if (there) {
      say(name);
      haptic.warned();
      announce(`${there.title} is already on the list`);
      return;
    }
    // On a set, half a name is more likely to be looking for something than to be all of it.
    if (set && findOn(name, items).length > 0) {
      say(name);
      setAsking(true);
      return;
    }
    add(name);
  };
  const write = (written: string) => {
    setTold(null);
    setAsking(false);
    if (!/[\r\n]/.test(written)) return say(written);
    if (written.split(/[\r\n]+/).filter((line) => line.trim()).length < 2) return enter(written);
    say('');
    setPaste(planPaste(written, collection, items, TEXT_LIMITS.itemTitle));
  };

  const addPaste = ({ add: names, choose: chosen }: PastePlan) => {
    const store = useStore.getState();
    const what = names.length === 1 ? `“${names[0]}”` : `Those ${names.length} lines`;
    const added = names.length > 0 ? store.addMany(id, names.map((name) => ({ item: { title: name }, done: false })), what) : [];
    if (names.length > 0 && added.length === 0) return refuse(names.length === 1 ? `${what} was` : 'they were');
    chosen.forEach((item) => store.shortlist(id, item.id));
    const all = [...names, ...chosen.map((item) => item.title)];
    finish(
      { title: shortRoll(all, 3), how: all.length > 1 ? `${all.length} at once` : undefined, added, chosen: chosen.map((item) => item.id) },
      `Added ${all.length}`,
    );
  };

  /** What would be lost with it: whatever has been done with the things since they were added. */
  const losses = (one: Added) =>
    items.filter((item) => one.added.includes(item.id)).map((item) => goesWith(item)).find(Boolean) ?? null;
  const askUndo = (one: Added) => (losses(one) ? setDoubting(one.key) : undo(one));
  const undo = (one: Added) => {
    setDoubting(null);
    const store = useStore.getState();
    if (one.added.length > 0) store.removeMany(id, one.added);
    one.chosen.forEach((itemId) => store.unshortlist(id, itemId));
    haptic.warned();
    announce(`Undone: ${one.title}`);
    setDone((before) => before.filter(({ key }) => key !== one.key));
  };

  const notThis = (one: Added) => {
    one.not?.();
    announce(`Taken off: ${one.how ?? ''}`);
    setDone((before) => before.map((each) => (each.key === one.key ? { ...each, how: undefined, not: undefined } : each)));
  };

  const standing = (item: ItemView) =>
    item.status === 'done' ? `Already on the list, ${wording.done}. Open it`
    : set ? 'Already on the shortlist. Open it'
    : 'Already on the list. Open it';

  const own = (
    <View style={styles.own}>
      <LiveView>
        <Text maxFontSizeMultiplier={PLAIN} style={asking ? styles.ask : styles.small}>
          {asking ? 'Is it one of these? If not:' : found.length > 0 ? 'None of these?' : 'Nothing on the list by that name.'}
        </Text>
      </LiveView>
      <TextButton label={`Add “${title}” as a new one`} onPress={() => add(title)} />
    </View>
  );
  const ownToo = set && title !== '' && !same;

  return (
    <Sheet
      eyebrow={list.stats.total === 0 ? 'Nothing on it yet' : `${set ? list.shortlist.length : list.stats.todo} ${set ? 'on the shortlist' : wording.todo}`}
      title={addToTitle(collection.title)}
      closeLabel="Done"
      onClose={close}>
      <View style={styles.write}>
        <View pointerEvents="none" style={styles.pen}>
          <IconPencil size={20} strokeWidth={1.8} color={colors.ink} />
        </View>
        <PencilField
          ref={field}
          autoFocus
          // Several lines, or the line breaks in a paste would be lost.
          multiline
          value={text}
          onChangeText={write}
          onSubmitEditing={() => enter(text)}
          submitBehavior="submit"
          returnKeyType="done"
          placeholder={set ? 'Find one, or write your own…' : `Another ${noun}…`}
          placeholderTextColor={colors.pencil}
          accessibilityLabel={
            set
              ? `Find ${oneOf(noun)} on the list, or write one of your own`
              : `Write ${oneOf(noun)}. Return adds it. Pasting several lines adds them all.`
          }
          maxFontSizeMultiplier={PLAIN}
          style={[styles.input, { height: Math.round(48 * scale) }]}
        />
        <InkButton label="Add" accessibilityLabel={title ? `Add ${title}` : 'Add'} onPress={() => enter(text)} style={styles.add} />
      </View>

      <LiveView>
        {told ? <Text maxFontSizeMultiplier={PLAIN} style={styles.told}>{told}</Text> : null}
      </LiveView>

      {paste ? (
        <Entry label={tellPlan(paste, noun)}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>
            {[shortRoll([...paste.add, ...paste.choose.map((item) => item.title)], 4), paste.left].filter(Boolean).join('\n')}
          </Text>
          <View style={styles.both}>
            {paste.add.length + paste.choose.length > 0 ? (
              <InkButton label={paste.add.length + paste.choose.length > 1 ? `Add all ${paste.add.length + paste.choose.length}` : 'Add it'} onPress={() => addPaste(paste)} style={styles.add} />
            ) : null}
            <TextButton label={paste.add.length + paste.choose.length > 0 ? 'Leave them' : 'Close'} accessibilityLabel="Leave these lines out" onPress={() => { setPaste(null); setTold(null); field.current?.focus(); }} />
          </View>
        </Entry>
      ) : null}

      {/* Once it has been asked for it goes over them, where a keyboard does not cover it. */}
      {ownToo && asking ? own : null}
      {shown.length + suggested.length > 0 ? (
        <View style={styles.list}>
          {shown.map((item) =>
            canShortlist(collection, item) ? (
              <FoundLine key={item.id} item={item} does="Put on the shortlist" label={`Put ${item.title} on the shortlist`} plus onPress={() => choose(item)} />
            ) : (
              <FoundLine key={item.id} item={item} does={standing(item)} label={`${item.title}. ${standing(item)}`} onPress={() => open(item)} />
            ),
          )}
          {suggested.map((one) => {
            const there = onListAs(one, items);
            const detail = one.detail ?? one.item.subtitle;
            return (
              <FoundLine
                key={one.key} item={{ title: one.item.title, subtitle: detail }} picture={one.picture ?? null}
                does={there ? standing(there) : 'Add this one'} plus={!there}
                label={there ? `${there.title}. ${standing(there)}` : `Add ${[one.item.title, detail].filter(Boolean).join(', ')}`}
                onPress={() => (there ? open(there) : addReal(one))}
              />
            );
          })}
          {found.length > MOST_FOUND ? (
            <Text maxFontSizeMultiplier={PLAIN} style={[styles.small, styles.more]}>{`And ${found.length - MOST_FOUND} more. Type a little more of the name.`}</Text>
          ) : null}
        </View>
      ) : null}
      {ownToo && !asking ? own : null}

      {done.length > 0 ? (
        <Entry label="Just added">
          {done.map((one) =>
            doubting === one.key ? (
              <ConfirmSlip
                key={one.key}
                question={`Undo adding ${one.title}?`}
                consequence={(one.added.length > 1 ? 'Something has been done with these since. It goes with them, and cannot be undone.' : losses(one)) ?? ''}
                confirmLabel="Undo it"
                cancelLabel="Keep it"
                onCancel={() => setDoubting(null)}
                onConfirm={() => undo(one)}
              />
            ) : (
              <AddedLine key={one.key} title={one.title} how={one.how} onUndo={() => askUndo(one)} onNot={one.not && (() => notThis(one))} />
            ),
          )}
        </Entry>
      ) : text || paste ? null : (
        <Text maxFontSizeMultiplier={PLAIN} style={[styles.small, styles.hint]}>
          {set
            ? `Type part of a name to find it among the ${items.length} here, or write one of your own.`
            : 'Return adds it and starts the next. Got a list somewhere already? Copy it and paste the lot here, one to a line.'}
        </Text>
      )}

      <View style={styles.links}>
        <TextButton label="Add from a spreadsheet" onPress={() => router.push(`/import?to=${id}` as never)} />
        {topicOf(collection) === 'film' ? (
          <TextButton label="Bring in from Letterboxd" onPress={() => router.push(`/letterboxd?to=${id}` as never)} />
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  write: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 58, marginLeft: INDENT, marginRight: EDGE,
    borderBottomWidth: 1, borderBottomColor: colors.rule,
  },
  // In the margin, where the other marks go.
  pen: { position: 'absolute', left: 13 - INDENT },
  input: {
    flex: 1, minWidth: 0, padding: 0, paddingTop: 13, paddingBottom: 0, fontFamily: font.inter.medium, fontSize: 17,
    color: colors.ink, textAlignVertical: 'top',
  },
  add: { minHeight: minTouch, paddingVertical: space.sm },
  ask: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.ink },
  more: { marginTop: space.sm },
  told: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: space.md, marginLeft: INDENT, marginRight: EDGE },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  hint: { marginTop: space.lg, marginLeft: INDENT, marginRight: EDGE },
  both: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.lg, rowGap: space.sm, marginTop: space.md },
  list: { marginLeft: INDENT, marginRight: EDGE },
  own: { marginTop: space.md, marginLeft: INDENT, marginRight: EDGE },
  links: { marginTop: space.xl, marginLeft: INDENT, marginRight: EDGE },
});
