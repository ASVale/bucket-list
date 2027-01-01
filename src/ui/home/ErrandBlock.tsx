import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { examplesOn, type Collection, type ItemId, type ItemView } from '@/core';
import { topicOf } from '@/core/rewards/topics';
import { preloadForm } from '@/forms/registry';
import { haptic } from '@/forms/shared/haptics';
import { own, useStore } from '@/state/store';
import { useList, useListMeta } from '@/state/useList';
import { useFontsReady } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

import { Doodle } from '../launcher/Doodle';
import { useOurs } from '../launcher/useOurs';
import { useLarger } from '../shell/larger';
import { listPath } from '../shell/openOnList';
import { minTouch } from '../tokens';
import { errandLook, lettersOf, type ErrandLook } from './errandLook';
import { ErrandPaper } from './ErrandPaper';
import { doFirst, dueMark, shownNow, sideNote, type Held } from './errandPicks';
import { Faces, useCompany } from './Faces';
import { Grip } from './Grip';
import type { Carry } from './grips';
import { ICONS } from './look';
import { MENU_ACTION, menuOn, STEP_ACTIONS, stepOf, type OpenMenu } from './menu';
import { slipKey, type SlipWords } from './Slip';
import { BOX, GOING_MS, letters, ROW_ROOM, TickRow } from './TickRow';
import { useToday } from './useToday';

/** How long something ticked stays where it is, to be seen ticked. */
const SEEN_MS = 1150;

interface JustTicked extends Held<ItemView> {
  key: number;
  going: boolean;
}

const NONE: never[] = [];

/** One list of errands on its own paper: the next few things on it, to be ticked where they are. */
export const ErrandBlock = memo(function ErrandBlock({ collection, few, onMenu, onSlip, carry, onStep }: {
  collection: Collection;
  /** How many things to show. */
  few: number;
  onMenu: OpenMenu;
  onSlip: (slip: SlipWords) => void;
  /** Where it can be picked up by its name and moved. */
  carry?: Carry;
  onStep?: (by: -1 | 1) => void;
}) {
  const { id, title, wording, formId } = collection;
  const router = useRouter();
  const { lines, big } = useLarger();
  const ours = useOurs(id);
  const look = useMemo(() => errandLook(collection, ours), [collection, ours]);
  const lettered = useFontsReady(lettersOf(look));
  const list = useList(id);
  const fixed = useListMeta(id)?.fixed ?? false;
  const example = useStore((state) => examplesOn(state.trackers[id]) > 0);
  const company = useCompany(id);
  const today = useToday();

  const [ticked, setTicked] = useState<readonly JustTicked[]>(NONE);
  const [added, setAdded] = useState<readonly ItemId[]>(NONE);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const dated = list?.dated ?? NONE;
  const todo = list?.todo ?? NONE;
  const entries = list?.tracker.entries;
  // One that has been taken back is no longer held.
  const held = ticked.filter(({ item }) => entries?.[item.id]?.status === 'done');
  const shown = shownNow(doFirst(dated, todo), held, few, added);
  // Whom a present is for, or the room a job is in, is worth saying. The aisle something is on is not.
  const grouped = useMemo(() => ['gift', 'diy'].includes(topicOf(collection) ?? ''), [collection]);

  // Anything not here when the list was first drawn is seen to come in.
  const [first] = useState(() => new Set(shown.map((item) => item.id)));

  const latest = useRef({ shown, company });
  useEffect(() => {
    latest.current = { shown, company };
  });
  const press = useCallback(
    (itemId: ItemId) => {
      const store = useStore.getState();
      const at = latest.current.shown.findIndex((item) => item.id === itemId);
      const item = latest.current.shown[at];
      const before = own(store.trackers, id);
      if (!item || !before) return;
      const untick = () => {
        const now = useStore.getState();
        now.untick(id, itemId);
        // Back where it was, and not at the top.
        now.reorder(id, before.queue);
      };
      if (before.entries[itemId]?.status === 'done') {
        haptic.warned();
        store.untick(id, itemId);
        return;
      }
      const key = slipKey();
      setTicked((was) => [...was.filter((one) => one.item.id !== itemId), { item, at, key, going: false }]);
      store.tick(id, itemId);
      if (own(useStore.getState().trackers, id)?.entries[itemId]?.status !== 'done') return;
      haptic.ticked();
      const later = (ms: number, run: () => void) => {
        const timer = setTimeout(() => {
          timers.current.delete(timer);
          run();
        }, ms);
        timers.current.add(timer);
      };
      later(SEEN_MS, () => setTicked((was) => was.map((one) => (one.key === key ? { ...one, going: true } : one))));
      later(SEEN_MS + GOING_MS, () => setTicked((was) => was.filter((one) => one.key !== key)));
      const names = latest.current.company?.names;
      const forWhom = !names ? `Ticked, on ${title}` : names.length === 1 ? `Ticked for you and ${names[0]}` : `Ticked for everybody on ${title}`;
      onSlip({ key, title: item.title, line: forWhom, undo: untick });
    },
    [id, title, onSlip],
  );

  const total = list?.stats.total ?? 0;
  const left = todo.length;
  const count = !list || total === 0 ? '' : left === 0 ? 'All done' : `${left} ${wording.todo}`;
  const { left: edge, right: end, gap } = ROW_ROOM[look.cut];
  const open = () => router.push(listPath(id));
  const spoken = [title, example ? 'example' : null, company?.words, list && total === 0 ? 'nothing on it yet' : count].filter(Boolean).join(', ');

  const head = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint="Opens the whole list. Press and hold to move, pin or archive it"
      accessibilityActions={onStep ? MENU_AND_STEPS : MENU}
      onAccessibilityAction={({ nativeEvent }) => {
        const by = stepOf(nativeEvent.actionName);
        if (by) onStep?.(by);
        else if (nativeEvent.actionName === MENU_ACTION.name) onMenu(collection);
      }}
      onPressIn={() => {
        haptic.tap();
        preloadForm(formId);
      }}
      onPress={open}
      onLongPress={carry ? undefined : ({ nativeEvent }) => onMenu(collection, nativeEvent)}
      delayLongPress={420}
      style={({ pressed }) => [styles.head, headOf[look.cut], look.cut === 'board' && sign(look.band), big && styles.headWraps, pressed && styles.pressed]}>
      {look.doodle ? <Doodle name={look.doodle} size={25} color={look.cut === 'tag' ? '#7A5A2C' : '#6F6A60'} /> : null}
      <View style={[styles.name, big && styles.nameWraps]}>
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)} style={[letters(look.title), styles.title]}>{title}</Text>
        {company ? <Faces company={company} size={24} style={look.cut === 'board' ? styles.facesOnBoard : undefined} /> : null}
      </View>
      <View style={styles.count}>
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)} style={letters(look.count)}>{count}</Text>
        <Svg width={9} height={14} viewBox="8 4 9 16">
          <Path d={ICONS.on} fill="none" stroke={look.count.colour} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );

  return (
    <View {...menuOn((at) => onMenu(collection, at))} style={!lettered && styles.unlettered}>
      <ErrandPaper look={look}>
        {/* By its name and not by what is on it, which is ticked and swiped. */}
        {carry ? <Grip id={id} carry={carry} onHeld={(at) => onMenu(collection, at)}>{head}</Grip> : head}

        {shown.map((item) => {
          const now = held.find((one) => one.item.id === item.id);
          return (
            <TickRow
              key={item.id}
              id={item.id}
              title={item.title}
              look={look}
              due={dueMark(item, today)}
              note={sideNote(item, grouped)}
              done={now !== undefined}
              going={now?.going ?? false}
              born={!first.has(item.id)}
              onPress={press}
            />
          );
        })}
        {list && shown.length === 0 ? (
          <View style={[styles.none, { paddingLeft: edge, paddingRight: end, columnGap: gap }, look.cut === 'board' ? styles.noneOnBoard : { borderTopWidth: 1, borderTopColor: look.rule ?? undefined }]}>
            <Svg width={24} height={24} viewBox="0 0 25 25" style={styles.box}>
              {total > 0 ? <Path d="M3.5 13.5L9.5 20Q14 9 22.5 3" fill="none" stroke={look.tick} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" /> : null}
            </Svg>
            <Text maxFontSizeMultiplier={PLAIN} style={[letters(look.row), styles.noneText]}>
              {total > 0 ? `Nothing left ${wording.todo}` : 'Nothing on it yet'}
            </Text>
          </View>
        ) : null}
        {fixed ? null : (
          <AddLine look={look} title={title} onAdd={(words) => {
            const made = useStore.getState().addItem(id, words);
            if (!made) return false;
            setAdded((was) => [...was, made]);
            return true;
          }} onDone={() => setAdded(NONE)} />
        )}
      </ErrandPaper>
    </View>
  );
});

const MENU = [MENU_ACTION];
const MENU_AND_STEPS = [MENU_ACTION, ...STEP_ACTIONS];

/** The next empty line. Press it to write on it; it stays, for the thing after that. */
function AddLine({ look, title, onAdd, onDone }: {
  look: ErrandLook;
  title: string;
  onAdd: (words: string) => boolean;
  onDone: () => void;
}) {
  const [writing, setWriting] = useState(false);
  const [words, setWords] = useState('');
  const field = useRef<TextInputInstance>(null);
  const { left, right, gap } = ROW_ROOM[look.cut];
  const board = look.cut === 'board';
  const add = () => {
    if (!words.trim()) return;
    if (!onAdd(words)) {
      haptic.warned();
      return;
    }
    haptic.thud();
    setWords('');
  };
  const line = [
    styles.add,
    { paddingLeft: left, paddingRight: right, columnGap: gap },
    board ? styles.addOnBoard : { borderTopWidth: look.cut === 'parcel' ? 1.3 : 1, borderTopColor: look.rule ?? undefined },
  ];
  if (!writing) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add something to ${title}`}
        onPress={() => {
          haptic.tap();
          setWriting(true);
        }}
        style={({ pressed }) => [line, pressed && styles.pressed]}>
        <Svg width={24} height={24} viewBox="0 0 25 25" style={styles.box}>
          <Path d="M12.5 5V20M5 12.5H20" fill="none" stroke={look.note.colour} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <Text maxFontSizeMultiplier={PLAIN} style={[letters({ ...look.row, colour: look.note.colour }), styles.addText]}>Add</Text>
      </Pressable>
    );
  }
  return (
    <View style={line}>
      <Svg width={24} height={24} viewBox="0 0 25 25" style={styles.box}>
        <Path d={BOX} fill="none" stroke={look.note.colour} strokeWidth={1.7} strokeDasharray="3.5 3" strokeLinecap="round" />
      </Svg>
      <TextInput
        ref={field}
        autoFocus
        value={words}
        onChangeText={setWords}
        onSubmitEditing={add}
        submitBehavior="submit"
        // The web keeps to the old name for it.
        blurOnSubmit={false}
        onBlur={() => {
          if (words.trim()) return;
          setWriting(false);
          onDone();
        }}
        onKeyPress={({ nativeEvent }) => {
          if (nativeEvent.key === 'Escape') field.current?.blur();
        }}
        returnKeyType="done"
        maxLength={120}
        maxFontSizeMultiplier={PLAIN}
        accessibilityLabel={`Something to add to ${title}`}
        style={[letters(look.row), styles.field, { borderBottomColor: look.row.colour, lineHeight: undefined }]}
      />
      {words.trim() ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add ${words.trim()}`}
          onPress={() => {
            add();
            field.current?.focus();
          }}
          style={({ pressed }) => [styles.put, pressed && styles.pressed]}>
          <Text maxFontSizeMultiplier={PLAIN} style={[letters({ ...look.row, caps: false }), styles.putText]}>Add</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The enamel sign on a pegboard, with a line painted just inside its edge. */
const sign = (enamel?: string) => ({
  backgroundColor: enamel,
  boxShadow: `inset 0px 0px 0px 2.5px ${enamel}, inset 0px 0px 0px 3.5px rgba(242,231,204,0.55), 0px 2px 4px rgba(40,25,5,0.4)`,
});

const headOf = StyleSheet.create({
  pad: { paddingLeft: 62, paddingRight: 16 },
  board: {
    paddingHorizontal: 14,
    borderRadius: 3,
  },
  parcel: { paddingRight: 0 },
  tag: { paddingTop: 2 },
  sheet: {},
  strip: {},
});

const styles = StyleSheet.create({
  // Its room is kept while its lettering is on the way, and nothing is seen in the wrong one.
  unlettered: { opacity: 0 },
  head: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.7 },
  name: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  // In very large text the total goes under the name, which has the line to itself.
  headWraps: { flexWrap: 'wrap', rowGap: 0, paddingBottom: 8 },
  nameWraps: { flexWrap: 'wrap', minWidth: '75%' },
  title: { flexShrink: 1, marginVertical: 6 },
  facesOnBoard: { marginVertical: 4 },
  count: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  box: { flexShrink: 0, overflow: 'visible' },
  none: { flexDirection: 'row', alignItems: 'center', minHeight: 46 },
  noneOnBoard: { marginTop: 7, backgroundColor: '#F4EACB', borderRadius: 2 },
  noneText: { flex: 1 },
  add: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch + 2 },
  // Written straight on the board, there being no slat there yet.
  addOnBoard: { marginTop: 7, borderRadius: 2, backgroundColor: 'rgba(244,234,203,0.62)' },
  addText: { paddingVertical: 8 },
  field: { flex: 1, minWidth: 0, minHeight: 40, paddingVertical: 0, borderBottomWidth: 1.5, outlineStyle: 'solid', outlineWidth: 0 },
  put: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  putText: { textDecorationLine: 'underline' },
});
