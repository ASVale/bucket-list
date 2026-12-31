import IconClipboardText from '@tabler/icons-react-native/IconClipboardText';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import IconX from '@tabler/icons-react-native/IconX';
import { usePreventRemove, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasRecipe, hostOf, readIngredients, RECIPE_LIMITS, sameRecipe, type RecipeDetails } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { canEditItem, useStore } from '@/state/store';
import { useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import { useLayout } from '../layout';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { duration } from '../sheets/words';
import { TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors } from '../tokens';
import { BrassButton, InkWords, RoundButton } from './controls';
import { badLink, fromDraft, ingredientRow, moved, nameless, stepRow, toDraft, type Draft, type IngredientRow, type StepRow } from './draft';
import { clearCooking } from './kitchen';
import { Chalk, Docket, kitchen, Ledge, TinCard, Worktop } from './paint';
import { PasteBlock } from './PasteBlock';
import { paths, Room, type AtHand } from './Room';
import { IngredientLines, StepLines } from './WriteLines';
import { Lined } from '../Lined';
import { LiveText, LiveView } from '../a11y/Live';
import { useModal } from '../a11y/useModal';

/** Writing a recipe down, or changing it, on the card it is kept on. */
export function EditRecipe({ listId, itemId, paste = false }: { listId: string; itemId: string; paste?: boolean }) {
  return (
    <Room listId={listId} itemId={itemId}>
      {(at) => <Writable {...at} paste={paste} />}
    </Room>
  );
}

/** A ready-made set is asked about first; anything else is written on straight away. */
function Writable({ paste, ...at }: AtHand & { paste: boolean }) {
  const { id, title } = at.list.collection;
  // Read for its own sake: `canEditItem` looks at the same record.
  const fixed = useListMeta(id)?.fixed ?? false;
  const router = useRouter();
  if (!fixed || canEditItem(id, at.item.id)) return <Writing {...at} paste={paste} />;
  const back = () => (router.canGoBack() ? router.back() : router.replace(paths(id, at.item.id).recipe as never));
  return (
    <View style={styles.room}>
      <Worktop />
      <View style={styles.asking}>
        <ConfirmSlip
          tone="offer"
          question={`Make “${title}” your own?`}
          consequence="It is a fixed set, so what is on it can’t be changed until it is yours. Every tick, date, rating, note and picture stays. It will stop being set beside your friends’ lists, and will not get corrections to the set. You can’t turn it back."
          confirmLabel="Make it my own"
          cancelLabel="Leave it as it is"
          onCancel={back}
          onConfirm={() => {
            useStore.getState().makeOwn(id);
            haptic.thud();
          }}
        />
      </View>
    </View>
  );
}

type Row = IngredientRow | StepRow;
interface Gone {
  what: 'ingredients' | 'method';
  row: Row;
  at: number;
  label: string;
}

function Writing({ list, item, recipe, paste }: AtHand & { paste: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, width, landscape } = useLayout();
  const beside = size === 'regular';
  const listId = list.collection.id;
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  const [draft, setDraft] = useState<Draft>(() => toDraft(recipe));
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [gone, setGone] = useState<Gone | null>(null);
  const [pasting, setPasting] = useState(paste);
  const [asking, setAsking] = useState<'leave' | 'scrap' | null>(null);
  const modal = useModal(() => setAsking(null), { open: asking !== null });
  const [checked, setChecked] = useState(false);

  const made = useMemo(() => fromDraft(draft), [draft]);
  const changed = !sameRecipe(made, recipe) || badLink(draft) || nameless(draft) !== undefined;
  const leaveHow = useRef<(() => void) | null>(null);
  const allowLeaving = usePreventRemove(changed, ({ repeat }) => {
    leaveHow.current = repeat;
    setAsking('leave');
  });

  const leave = () => (router.canGoBack() ? router.back() : router.replace(paths(listId, item.id).recipe as never));
  const set = (change: Partial<Draft>) => setDraft((now) => ({ ...now, ...change }));

  /** Return starts another line, and several pasted into one are told apart. */
  const writeIngredient = useCallback((row: IngredientRow) => {
    const [first, ...more] = row.name.split(/\r?\n/);
    if (more.length === 0) {
      setDraft((now) => ({ ...now, ingredients: now.ingredients.map((one) => (one.key === row.key ? row : one)) }));
      return;
    }
    const rows = more
      .filter((text, index) => text.trim() || index === more.length - 1)
      .map((text) => ingredientRow(readIngredients(text)[0]));
    const read = row.quantity.trim() ? undefined : readIngredients(first)[0];
    setDraft((now) => {
      const room = Math.max(0, RECIPE_LIMITS.ingredients - now.ingredients.length);
      const kept: IngredientRow = { ...row, name: first, ...read };
      return { ...now, ingredients: now.ingredients.flatMap((one) => (one.key === row.key ? [kept, ...rows.slice(0, room)] : [one])) };
    });
    setFresh(rows[rows.length - 1].key);
    setOpen(rows[rows.length - 1].key);
  }, []);
  /** Return starts another step, and steps pasted into one are told apart. */
  const writeStep = useCallback((row: StepRow) => {
    const [first, ...more] = row.text.split(/\r?\n/);
    if (more.length === 0) {
      setDraft((now) => ({ ...now, method: now.method.map((one) => (one.key === row.key ? row : one)) }));
      return;
    }
    const rows = more.filter((text, index) => text.trim() || index === more.length - 1).map(stepRow);
    setDraft((now) => {
      const room = Math.max(0, RECIPE_LIMITS.steps - now.method.length);
      return { ...now, method: now.method.flatMap((one) => (one.key === row.key ? [{ ...row, text: first }, ...rows.slice(0, room)] : [one])) };
    });
    setFresh(rows[rows.length - 1].key);
  }, []);
  const add = useCallback((what: 'ingredients' | 'method') => {
    const row = what === 'ingredients' ? ingredientRow() : stepRow();
    setDraft((now) => {
      const rows: Row[] = now[what];
      if (rows.length >= (what === 'ingredients' ? RECIPE_LIMITS.ingredients : RECIPE_LIMITS.steps)) return now;
      return { ...now, [what]: [...rows, row] };
    });
    setFresh(row.key);
    setOpen(row.key);
  }, []);
  const moveIngredient = useCallback((key: string, by: 1 | -1) => setDraft((now) => ({ ...now, ingredients: moved(now.ingredients, key, by) })), []);
  const moveStep = useCallback((key: string, by: 1 | -1) => setDraft((now) => ({ ...now, method: moved(now.method, key, by) })), []);
  const { ingredients, method } = draft;
  const remove = useCallback(
    (what: 'ingredients' | 'method', key: string) => {
      const rows: Row[] = what === 'ingredients' ? ingredients : method;
      const at = rows.findIndex((row) => row.key === key);
      const row = rows[at];
      if (!row) return;
      const words = 'text' in row ? row.text : row.name;
      setDraft((now) => ({ ...now, [what]: (now[what] as Row[]).filter((one) => one.key !== key) }));
      setGone(words.trim() ? { what, row, at, label: what === 'method' ? `Step ${at + 1}` : words.trim() } : null);
    },
    [ingredients, method],
  );
  const removeIngredient = useCallback((key: string) => remove('ingredients', key), [remove]);
  const removeStep = useCallback((key: string) => remove('method', key), [remove]);
  const putBack = () => {
    if (!gone) return;
    const { what, row, at } = gone;
    setDraft((now) => {
      const rows: Row[] = [...now[what]];
      rows.splice(at, 0, row);
      return { ...now, [what]: rows };
    });
    setGone(null);
  };

  const takePasted = (pasted: RecipeDetails, how: 'add' | 'replace') => {
    const { ingredients: more, method: steps } = pasted;
    /** What was pasted fills a gap, and takes the place of what is there only when that was asked for. */
    const number = (there: string, found: number | undefined) => (found && (how === 'replace' || !there) ? String(found) : there);
    setDraft((now) => ({
      ...now,
      serves: number(now.serves, pasted.serves),
      prep: number(now.prep, pasted.prepMinutes),
      cook: number(now.cook, pasted.cookMinutes),
      ingredients: more.length === 0 ? now.ingredients : [...(how === 'add' ? now.ingredients.filter(({ name, quantity }) => name.trim() || quantity.trim()) : []), ...more.map(ingredientRow)].slice(0, RECIPE_LIMITS.ingredients),
      method: steps.length === 0 ? now.method : [...(how === 'add' ? now.method.filter(({ text }) => text.trim()) : []), ...steps.map(stepRow)].slice(0, RECIPE_LIMITS.steps),
    }));
    setFresh(null);
    setOpen(null);
    setPasting(false);
  };

  const keep = (what: RecipeDetails | null) => {
    // Turned away, and a slip says why. What was written is still here to be put right.
    if (!useStore.getState().setRecipe(listId, item.id, what)) {
      haptic.warned();
      return;
    }
    // What was ticked off and which step it was at are by number, and the numbers may have moved.
    clearCooking(listId, item.id);
    haptic.thud();
    allowLeaving();
    leave();
  };
  const save = () => {
    if (badLink(draft) || nameless(draft)) {
      haptic.warned();
      setChecked(true);
      return;
    }
    if (changed) keep(made ?? null);
    else leave();
  };

  const covered = asking !== null || pasting;
  const ingredientCard = (
    <TinCard tab="What goes in" tabAt={16}>
      <View style={styles.lines}>
        <IngredientLines
          rows={ingredients}
          scrollRef={scrollRef}
          open={open}
          fresh={fresh}
          onOpen={setOpen}
          onChange={writeIngredient}
          onOrder={(rows) => set({ ingredients: rows })}
          onMove={moveIngredient}
          onRemove={removeIngredient}
        />
      </View>
      <View style={styles.foot}>
        {gone?.what === 'ingredients' ? <PutBack label={gone.label} onPress={putBack} /> : null}
        {checked && nameless(draft) ? <LiveText style={styles.wrong}>One of the amounts has nothing beside it. Say what it is, or take it off.</LiveText> : null}
        {ingredients.length < RECIPE_LIMITS.ingredients ? (
          <InkWords label={ingredients.length ? 'Another ingredient' : 'The first ingredient'} icon={IconPlus} onPress={() => add('ingredients')} />
        ) : (
          <Text style={styles.help}>That is {RECIPE_LIMITS.ingredients}, as many as a card holds.</Text>
        )}
        <Text style={styles.help}>End a line with a colon, like “For the sauce:”, to make it a heading.</Text>
      </View>
    </TinCard>
  );
  const methodCard = (
    <TinCard tab="What to do" tabAt={beside ? 26 : 118}>
      <View style={styles.lines}>
        <StepLines
          rows={method}
          scrollRef={scrollRef}
          open={open}
          fresh={fresh}
          onOpen={setOpen}
          onChange={writeStep}
          onOrder={(rows) => set({ method: rows })}
          onMove={moveStep}
          onRemove={removeStep}
        />
      </View>
      <View style={styles.foot}>
        {gone?.what === 'method' ? <PutBack label={gone.label} onPress={putBack} /> : null}
        {method.length < RECIPE_LIMITS.steps ? (
          <InkWords label={method.length ? 'Another step' : 'The first step'} icon={IconPlus} onPress={() => add('method')} />
        ) : (
          <Text style={styles.help}>That is {RECIPE_LIMITS.steps}, as many as a card holds.</Text>
        )}
        <Text style={styles.help}>Write a time, like “simmer for 10 minutes”, and you can set a timer for it while you cook.</Text>
      </View>
    </TinCard>
  );
  const sourceCard = (
    <TinCard tab="Where it’s from" tabAt={beside ? 26 : 60}>
      <View style={[styles.lines, styles.source]}>
        <Text style={styles.label}>Who or what it came from</Text>
        <PencilField
          value={draft.source}
          onChangeText={(source) => set({ source })}
          accessibilityLabel="Where the recipe is from"
          placeholder="Mum, or a book and its page"
          placeholderTextColor={colors.pencil}
          maxLength={RECIPE_LIMITS.source}
          style={styles.wideField}
        />
        <Text style={styles.label}>A link to it</Text>
        <PencilField
          value={draft.link}
          onChangeText={(link) => set({ link })}
          accessibilityLabel="A link to the recipe"
          placeholder="https://"
          placeholderTextColor={colors.pencil}
          autoCapitalize="none"
          autoCorrect={false}
          inputMode="url"
          maxLength={RECIPE_LIMITS.link}
          style={styles.wideField}
        />
        {badLink(draft) ? (
          checked || draft.link.length > 12 ? <LiveText style={styles.wrong}>That isn’t a link that can be kept. It has to be a web address starting https://</LiveText> : null
        ) : made?.sourceUrl ? (
          <Text style={styles.help}>Goes to {hostOf(made.sourceUrl)}, when you press it.</Text>
        ) : null}
      </View>
    </TinCard>
  );
  const docket = (
    <Docket tilt={beside ? 0 : -0.4}>
      <View style={styles.numbers}>
        <NumberField label="Feeds" unit="people" value={draft.serves} most={RECIPE_LIMITS.serves} onChange={(serves) => set({ serves })} />
        <NumberField label="Prep" unit="minutes" value={draft.prep} most={RECIPE_LIMITS.minutes} onChange={(prep) => set({ prep })} />
        <NumberField label="Cook" unit="minutes" value={draft.cook} most={RECIPE_LIMITS.minutes} onChange={(cook) => set({ cook })} />
      </View>
    </Docket>
  );
  const scrap = hasRecipe(item) ? (
    <View style={styles.scrap}>
      <InkWords label="Throw this recipe away" onPress={() => setAsking('scrap')} tone="#A63A2F" />
    </View>
  ) : null;

  const big = grown(useWindowDimensions().fontScale, PLAIN) > 1;
  const board = (
    <View style={[styles.name, big && styles.nameAlone]}>
      <Chalk accessibilityRole="header" numberOfLines={big ? 2 : 1} size={30}>{item.title}</Chalk>
    </View>
  );
  return (
    <View style={styles.room}>
      <View
        style={styles.fill}
        aria-hidden={covered}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <Worktop />
        <View style={{ height: insets.top }} />
        <View style={[styles.bar, big && { justifyContent: 'space-between' }, beside && { paddingHorizontal: 26 }]}>
          <RoundButton say="Leave without saving" icon={IconX} onPress={leave} />
          {big ? null : board}
          <RoundButton say="Paste a recipe in" icon={IconClipboardText} onPress={() => setPasting(true)} />
        </View>
        {/* Larger words give the name a line to itself, so it is not broken in two. */}
        {big ? <View style={styles.underBar}>{board}</View> : null}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
          <Animated.ScrollView
            ref={scrollRef}
            style={styles.fill}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DISMISS_ON_DRAG}
            contentContainerStyle={[styles.page, beside && { paddingHorizontal: Math.max(26, (width - 1180) / 2 + 26) }]}>
            {beside ? (
              <View style={styles.columns}>
                <View style={[styles.column, { flex: landscape ? 0.82 : 1 }]}>
                  {docket}
                  {ingredientCard}
                </View>
                <View style={styles.column}>
                  {methodCard}
                  {sourceCard}
                  {scrap}
                </View>
              </View>
            ) : (
              <>
                {docket}
                {ingredientCard}
                {methodCard}
                {sourceCard}
                {scrap}
              </>
            )}
          </Animated.ScrollView>
          <Ledge
            foot={insets.bottom}
            notice={!checked ? undefined : badLink(draft) ? 'The link can’t be kept. Change it, or take it out.' : nameless(draft) ? 'An amount has nothing beside it. Say what it is.' : undefined}>
            <BrassButton label="Save the recipe" onPress={save} style={styles.fill} />
          </Ledge>
        </KeyboardAvoidingView>
      </View>
      {pasting ? (
        <PasteBlock
          hasSome={(made?.ingredients.length ?? 0) + (made?.method.length ?? 0) > 0}
          onTake={takePasted}
          onClose={() => setPasting(false)}
        />
      ) : null}
      {asking ? (
        <View {...modal} aria-label={asking === 'leave' ? 'Leave without saving?' : 'Throw this recipe away?'} style={styles.shade}>
          <View style={styles.slip}>
            {asking === 'leave' ? (
              <ConfirmSlip
                question="Leave without saving?"
                consequence={recipe ? 'What you have changed will be lost. The recipe stays as it was.' : 'What you have written will be lost.'}
                cancelLabel="Keep writing"
                confirmLabel="Leave it"
                onCancel={() => setAsking(null)}
                onConfirm={() => {
                  setAsking(null);
                  allowLeaving();
                  leaveHow.current?.();
                }}
              />
            ) : (
              <ConfirmSlip
                question="Throw this recipe away?"
                consequence={`The ingredients and method go for good. ${item.title} stays on your list, with its note, date and rating.`}
                cancelLabel="Keep it"
                confirmLabel="Throw it away"
                onCancel={() => setAsking(null)}
                onConfirm={() => keep(null)}
              />
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PutBack({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <LiveView says={`${label} taken off.`} style={styles.putBack}>
      <Lined numberOfLines={2} style={[styles.help, styles.fill]}>{label} taken off.</Lined>
      <TextButton label="Put it back" onPress={onPress} />
    </LiveView>
  );
}

function NumberField({ label, unit, value, most, onChange }: { label: string; unit: string; value: string; most: number; onChange: (value: string) => void }) {
  const minutes = unit === 'minutes' && Number(value) >= 60 ? duration(Number(value)) : unit;
  const { fontScale, width } = useWindowDimensions();
  // On a narrow phone larger words take the three figures onto two lines.
  const tight = width < 360 && grown(fontScale, PLAIN) > PAINTED;
  return (
    <View style={[styles.number, tight && { flexBasis: 110, flexGrow: 1 }]}>
      <Text style={styles.printed}>{label}</Text>
      <PencilField
        value={value}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, '').replace(/^0+/, '');
          onChange(Number(digits) > most ? String(most) : digits);
        }}
        accessibilityLabel={`${label}, ${unit}`}
        placeholder="–"
        placeholderTextColor={kitchen.soft}
        inputMode="numeric"
        maxLength={5}
        maxFontSizeMultiplier={PLAIN}
        style={styles.numberField}
      />
      <Text style={styles.printed}>{minutes}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  room: { flex: 1, backgroundColor: '#80512E' },
  asking: { flex: 1, justifyContent: 'center', alignSelf: 'center', width: '90%', maxWidth: 420 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  underBar: { flexDirection: 'row', paddingHorizontal: 14, paddingBottom: 8 },
  nameAlone: { marginHorizontal: 6 },
  name: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, borderRadius: 4, backgroundColor: kitchen.slate, boxShadow: '0px 0px 0px 4px #93643A, 0px 0px 0px 5px #3F2611, inset 0px 3px 7px rgba(0,0,0,0.5)', marginHorizontal: 6 },
  page: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 30, gap: 24 },
  columns: { flexDirection: 'row', gap: 26, alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: 24 },
  lines: { marginTop: 12, borderTopWidth: 1.6, borderTopColor: kitchen.redLine },
  foot: { paddingHorizontal: 16, paddingTop: 6, gap: 2 },
  help: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: kitchen.soft },
  wrong: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: '#A63A2F', paddingVertical: 6 },
  putBack: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  source: { paddingHorizontal: 18, paddingTop: 12 },
  label: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: kitchen.soft, marginTop: 6 },
  wideField: { minHeight: 46, paddingHorizontal: 4, fontFamily: font.inter.medium, fontSize: 16, color: kitchen.print, borderBottomWidth: 1, borderBottomColor: kitchen.ruling, marginBottom: 8 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 8, paddingHorizontal: 12, paddingTop: 20, paddingBottom: 10 },
  number: { flex: 1, alignItems: 'center' },
  printed: { fontFamily: font.inter.semibold, fontSize: 13, lineHeight: 18, color: kitchen.soft },
  numberField: { width: '84%', maxWidth: 92, minHeight: 46, textAlign: 'center', fontFamily: font.courier.bold, fontSize: 24, color: kitchen.print, borderBottomWidth: 1.4, borderBottomColor: '#B9B2A2' },
  scrap: { alignSelf: 'center', paddingHorizontal: 16, backgroundColor: kitchen.card, borderRadius: 3 },
  shade: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(25,12,3,0.6)' },
  slip: { width: '100%', maxWidth: 400 },
});
