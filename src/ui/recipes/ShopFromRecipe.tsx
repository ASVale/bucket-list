import IconBasket from '@tabler/icons-react-native/IconBasket';
import IconCheck from '@tabler/icons-react-native/IconCheck';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { countOf, isStaple, planShopping, shoppingKey, shoppingName, type Collection, type ItemId, type RecipeDetails, type ShoppingPlan } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { showNewList } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollections, useList } from '@/state/useList';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { EDGE, Entry, INDENT, Sheet, useCloseSheet } from '../sheets/Sheet';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch } from '../tokens';
import { held, kitchen } from './paint';
import { Room, type AtHand } from './Room';
import { linesFor, portionsLabel, usePortions, type Line } from './useRecipe';
import { LiveView } from '../a11y/Live';

/** From a recipe to the fridge door: what is needed, less what is waiting there already. */
export function ShopFromRecipe({ listId, itemId }: { listId: string; itemId: string }) {
  return (
    <Room listId={listId} itemId={itemId}>
      {(at) => <Shop {...at} recipe={at.recipe ?? { kind: 'recipe', ingredients: [], method: [] }} />}
    </Room>
  );
}

const SHOP = /\b(?:shop|shopping|groceries|grocery|supermarket|food)\b/i;
const NEW = 'new';

/** Lists to buy from: a fridge pad or anything called a shop first, then other checklists. */
export function shoppingLists(lists: readonly Collection[]): Collection[] {
  const rank = ({ formId, title }: Collection) => (SHOP.test(title) ? 0 : formId === 'fridge-pad' ? 1 : 2);
  return lists.filter(({ kind }) => kind === 'checklist').sort((a, b) => rank(a) - rank(b));
}

interface Done {
  listId: string;
  title: string;
  added: number;
  back: number;
  waiting: number;
}

function Shop({ list, item, recipe }: AtHand & { recipe: RecipeDetails }) {
  const { fontScale, width } = useWindowDimensions();
  const tight = width < 360 && grown(fontScale, PLAIN) > PAINTED;
  const router = useRouter();
  const listId = list.collection.id;
  const close = useCloseSheet(`${listId}/recipe/${item.id}`);
  const portions = usePortions(listId, item.id, recipe);
  const lines = useMemo(() => linesFor(recipe, portions.factor).filter((line) => !line.heading), [recipe, portions.factor]);
  const lists = shoppingLists(useCollections());
  const [target, setTarget] = useState<string>(() => lists[0]?.id ?? NEW);
  const onto = useList(target === NEW ? undefined : target);
  const there = useMemo(() => onto?.items ?? [], [onto]);
  const waiting = useMemo(() => new Set(there.filter(({ status }) => status === 'todo').map(({ title }) => shoppingKey(title))), [there]);
  /** What was changed by hand; anything else is chosen unless every kitchen has it. */
  const [picked, setPicked] = useState<Readonly<Record<number, boolean>>>({});
  const [done, setDone] = useState<Done | null>(null);

  const isThere = (line: Line) => waiting.has(shoppingKey(line.name));
  const isChosen = (line: Line) => !isThere(line) && (picked[line.index] ?? !isStaple(line.name));
  const chosen = lines.filter(isChosen);

  const add = () => {
    const store = useStore.getState();
    const to =
      target === NEW
        ? store.createList({ title: 'Shopping list', kind: 'checklist', formId: 'fridge-pad', ranked: false, wording: { done: 'got', todo: 'to get', noun: 'item' } })
        : target;
    if (!to) return;
    const plan: ShoppingPlan = planShopping(chosen, target === NEW ? [] : there);
    const added = store.addShopping(to, plan.add);
    // There was no room, and a slip on the desk says so.
    if (plan.add.length > 0 && added.length === 0) return;
    if (target === NEW) void showNewList(to);
    plan.back.forEach(({ id }: { id: ItemId }) => store.untick(to, id));
    haptic.ticked();
    setDone({
      listId: to,
      title: useStore.getState().lists[to]?.title ?? 'Shopping list',
      added: added.length,
      back: plan.back.length,
      waiting: lines.filter(isThere).length + plan.waiting.length,
    });
  };

  if (done) {
    return (
      <Sheet eyebrow="On the fridge" title={done.title} closeLabel="Done" onClose={close}>
        <Entry>
          <LiveView says={[done.added > 0 && `${countOf(done.added, 'thing')} written on`, done.back > 0 && `${countOf(done.back, 'thing')} put back on`, done.waiting > 0 && `${countOf(done.waiting, 'thing')} on there already`].filter(Boolean).join('. ')} style={styles.told}>
            {done.added > 0 ? <Told text={`${countOf(done.added, 'thing')} written on`} /> : null}
            {done.back > 0 ? <Told text={`${countOf(done.back, 'thing')} you’d ticked off put back on`} /> : null}
            {done.waiting > 0 ? <Told quiet text={`${countOf(done.waiting, 'thing')} ${done.waiting === 1 ? 'was' : 'were'} on there already, so not written twice`} /> : null}
          </LiveView>
          <View style={styles.buttons}>
            <PencilButton label="Back to the recipe" onPress={close} style={styles.button} />
            <InkButton label="See the list" onPress={() => router.replace(`/list/${done.listId}`)} style={styles.button} />
          </View>
        </Entry>
      </Sheet>
    );
  }

  return (
    <Sheet eyebrow={`${item.title}, for ${portions.now} ${portionsLabel(portions)}`} title="What do you need?" closeLabel="Close" onClose={close}>
      <Entry>
        {lines.length === 0 ? (
          <Text style={styles.text}>There are no ingredients written down to take shopping.</Text>
        ) : (
          <>
            <Text style={styles.label}>Write them on</Text>
            <View role="radiogroup" accessibilityLabel="Which list" style={styles.lists}>
              {[...lists.map(({ id, title }) => ({ id, title })), { id: NEW, title: 'A new shopping list' }].map(({ id, title }) => (
                <Pressable
                  key={id}
                  role="radio"
                  aria-checked={target === id}
                  onPress={() => {
                    haptic.step();
                    setTarget(id);
                  }}
                  style={styles.list}>
                  {target === id ? <Sketch mark="ring" color={colors.margin} strokeWidth={1.8} seed={7} /> : null}
                  <Text style={[styles.listText, target === id && { color: colors.ink }]}>{title}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </Entry>
      {lines.map((line) => {
        const onThere = isThere(line);
        const on = isChosen(line);
        const name = shoppingName(line.name);
        return (
          <Pressable
            key={line.index}
            role="checkbox"
            aria-checked={on}
            aria-disabled={onThere}
            disabled={onThere}
            accessibilityLabel={`${name}${line.quantity ? `, ${line.quantity}` : ''}${onThere ? ', on the list already' : ''}`}
            onPress={() => {
              haptic.tap();
              setPicked((now) => ({ ...now, [line.index]: !on }));
            }}
            style={({ pressed }) => [styles.row, tight && styles.rowTight, pressed && { opacity: 0.6 }]}>
            <View style={styles.box}>
              {onThere ? null : <Sketch mark="box" color={colors.pencil} strokeWidth={1.6} seed={line.index + 2} />}
              {on ? <IconCheck size={24} color={colors.tickGreen} strokeWidth={3} style={styles.tick} /> : null}
            </View>
            <Text style={[styles.name, tight && styles.nameTight, onThere && { color: colors.pencil }]}>{name}</Text>
            {onThere ? (
              <Text style={styles.already}>on there already</Text>
            ) : line.quantity ? (
              <Text maxFontSizeMultiplier={PLAIN} style={[styles.quantity, tight && { maxWidth: '100%', marginLeft: 'auto' }]}>{held(line.quantity)}</Text>
            ) : null}
          </Pressable>
        );
      })}
      <Entry>
        {lines.length > 0 && chosen.length === 0 ? <Text style={styles.text}>{lines.every(isThere) ? 'Everything is on that list already.' : 'Tick what you need to buy.'}</Text> : null}
        {chosen.length > 0 ? (
          <InkButton label={`Write ${countOf(chosen.length, 'thing')} on the list`} icon={<IconBasket size={20} color={colors.paper} />} onPress={add} />
        ) : (
          <TextButton label="Back to the recipe" onPress={close} />
        )}
      </Entry>
    </Sheet>
  );
}

function Told({ text, quiet = false }: { text: string; quiet?: boolean }) {
  return (
    <View style={styles.toldRow}>
      <IconCheck size={24} color={quiet ? colors.pencil : colors.tickGreen} strokeWidth={3} />
      <Text style={[styles.toldText, quiet && { color: colors.pencil }]}>{upperFirst(text)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: colors.pencil, marginBottom: 12 },
  label: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.pencil },
  lists: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -12, marginTop: 2 },
  list: { flexShrink: 1, minHeight: minTouch, justifyContent: 'center', paddingHorizontal: 15 },
  listText: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.pencil },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingLeft: INDENT, paddingRight: EDGE, paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: colors.rule,
  },
  box: { width: 24, height: 24 },
  // On a narrow phone with larger words the amount goes under the name.
  rowTight: { flexWrap: 'wrap', paddingRight: 8 },
  nameTight: { flexBasis: '70%' },
  tick: { position: 'absolute', left: 1, top: -4 },
  name: { flex: 1, minWidth: 0, fontFamily: font.inter.medium, fontSize: 17, lineHeight: 23, color: colors.ink },
  quantity: { maxWidth: '42%', flexShrink: 1, textAlign: 'right', paddingHorizontal: 4, fontFamily: font.caveat.bold, fontSize: 23, lineHeight: 26, color: kitchen.ink },
  already: { flexShrink: 1, fontFamily: font.inter.medium, fontSize: 13, color: colors.pencil },
  told: { gap: 12, marginBottom: 24 },
  toldRow: { flexDirection: 'row', gap: 10 },
  toldText: { flex: 1, fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 25, color: colors.ink },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { flexGrow: 1 },
});
