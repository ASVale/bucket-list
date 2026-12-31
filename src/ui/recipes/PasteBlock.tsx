import IconX from '@tabler/icons-react-native/IconX';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { countOf, readIngredients, readMethod, readRecipe, RECIPE_LIMITS, type RecipeDetails } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import { useLayout } from '../layout';
import { InkButton, PencilButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch } from '../tokens';
import { kitchen, TinCard } from './paint';
import { Ingredients, Method } from './parts';
import { linesFor } from './useRecipe';
import { LiveText } from '../a11y/Live';
import { useModal } from '../a11y/useModal';

export type PasteAs = 'recipe' | 'ingredients' | 'method';
const AS: [PasteAs, string][] = [['recipe', 'A whole recipe'], ['ingredients', 'Just ingredients'], ['method', 'Just the steps']];
/** Far more than fits a recipe, and few enough to read at every keystroke. */
const LONGEST = 30_000;

export function readPasted(text: string, as: PasteAs): { recipe: RecipeDetails; over: { ingredients: number; steps: number } } {
  if (as === 'recipe') {
    const { recipe = { kind: 'recipe', ingredients: [], method: [] }, over } = readRecipe(text);
    return { recipe, over };
  }
  const ingredients = as === 'ingredients' ? readIngredients(text) : [];
  const method = as === 'method' ? readMethod(text) : [];
  return {
    recipe: {
      kind: 'recipe',
      ingredients: ingredients.slice(0, RECIPE_LIMITS.ingredients),
      method: method.slice(0, RECIPE_LIMITS.steps),
    },
    over: {
      ingredients: Math.max(0, ingredients.length - RECIPE_LIMITS.ingredients),
      steps: Math.max(0, method.length - RECIPE_LIMITS.steps),
    },
  };
}

/** Somewhere to paste a recipe from a website or a note, with what it comes out as shown beside it. */
export function PasteBlock({ hasSome, onTake, onClose }: {
  /** There are lines already, so it matters whether these join them or take their place. */
  hasSome: boolean;
  onTake: (recipe: RecipeDetails, how: 'add' | 'replace') => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const beside = useLayout().size === 'regular';
  const [text, setText] = useState('');
  const [as, setAs] = useState<PasteAs>('recipe');
  const { recipe, over } = useMemo(() => readPasted(text, as), [text, as]);
  const { ingredients, method } = recipe;
  const some = ingredients.length + method.length > 0;

  const modal = useModal(onClose);

  const take = (how: 'add' | 'replace') => {
    haptic.thud();
    onTake(recipe, how);
  };

  return (
    <View {...modal} aria-label="Paste a recipe in" style={styles.shade}>
      <View style={[styles.sheet, beside && styles.sheetWide, { marginTop: insets.top + (beside ? 40 : 10) }]}>
        <View style={styles.head}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>Paste a recipe in</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close without pasting" onPress={onClose} style={styles.close}>
            <IconX size={22} color={kitchen.print} />
          </Pressable>
        </View>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.inner, beside && styles.innerWide]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={DISMISS_ON_DRAG}>
          <View style={beside ? styles.fill : undefined}>
            <Text style={styles.help}>Copy it from wherever it is, and paste the lot. Bullets and numbers are taken off for you.</Text>
            <View role="radiogroup" accessibilityLabel="What you are pasting" style={styles.kinds}>
              {AS.map(([kind, label]) => (
                <Pressable
                  key={kind}
                  role="radio"
                  aria-checked={as === kind}
                  onPress={() => {
                    haptic.step();
                    setAs(kind);
                  }}
                  style={styles.kind}>
                  {as === kind ? <Sketch mark="ring" color={kitchen.redLine} strokeWidth={1.8} seed={5} /> : null}
                  <Text style={[styles.kindText, as === kind && { color: kitchen.print }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <PencilField
              value={text}
              onChangeText={setText}
              autoFocus
              multiline
              maxLength={LONGEST}
              accessibilityLabel="Paste here"
              placeholder={'Ingredients\n200 g plain flour\n2 eggs\n\nMethod\n1. Whisk it all together…'}
              placeholderTextColor={colors.pencil}
              style={[styles.field, beside && styles.fieldWide]}
            />
          </View>
          <View style={beside ? styles.fill : undefined}>
            <LiveText arrives={false} style={styles.count}>
              {some
                ? `That makes ${[ingredients.length && countOf(ingredients.length, 'ingredient'), method.length && countOf(method.length, 'step')].filter(Boolean).join(' and ')}.`
                : 'It will appear here as it will be written down.'}
            </LiveText>
            {over.ingredients > 0 ? <Text style={styles.over}>A recipe holds {RECIPE_LIMITS.ingredients} ingredients, so the last {over.ingredients} will be left out.</Text> : null}
            {over.steps > 0 ? <Text style={styles.over}>A recipe holds {RECIPE_LIMITS.steps} steps, so the last {over.steps} will be left out.</Text> : null}
            {ingredients.length > 0 ? <TinCard tab="What goes in"><Ingredients lines={linesFor(recipe, 1)} /></TinCard> : null}
            {method.length > 0 ? <TinCard tab="What to do" tabAt={90} style={styles.second}><Method steps={method} large={false} /></TinCard> : null}
          </View>
        </ScrollView>
        {some ? (
          <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            {hasSome ? <PencilButton label="Put it in place of what’s there" onPress={() => take('replace')} style={styles.button} /> : null}
            <InkButton label={hasSome ? 'Add it to what’s there' : 'Write it down'} onPress={() => take('add')} style={styles.button} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(25,12,3,0.62)', alignItems: 'center' },
  sheet: { flex: 1, width: '100%', backgroundColor: colors.paper, borderTopLeftRadius: 6, borderTopRightRadius: 6, boxShadow: '0px -6px 26px rgba(15,7,1,0.5)' },
  sheetWide: { width: '92%', maxWidth: 960, marginBottom: 40, borderRadius: 6 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 8 },
  title: { flex: 1, fontFamily: font.caveat.bold, fontSize: 32, lineHeight: 38, color: kitchen.ink, paddingHorizontal: 3 },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  inner: { paddingHorizontal: 20, paddingBottom: 30, gap: 18 },
  innerWide: { flexDirection: 'row', gap: 30, alignItems: 'flex-start' },
  help: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.pencil },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginLeft: -10 },
  kind: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: 13 },
  kindText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.pencil },
  field: {
    minHeight: 170, maxHeight: 260, marginTop: 8, padding: 14, textAlignVertical: 'top', backgroundColor: kitchen.card, borderWidth: 1, borderColor: colors.rule,
    fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: kitchen.print,
  },
  fieldWide: { minHeight: 400, maxHeight: 460 },
  count: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 22, color: kitchen.print, marginBottom: 12 },
  over: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#A63A2F', marginBottom: 12 },
  second: { marginTop: 20 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.rule },
  button: { flexGrow: 1 },
});
