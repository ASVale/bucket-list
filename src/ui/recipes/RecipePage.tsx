import IconArrowBackUp from '@tabler/icons-react-native/IconArrowBackUp';
import IconCamera from '@tabler/icons-react-native/IconCamera';
import IconBasket from '@tabler/icons-react-native/IconBasket';
import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconClipboardText from '@tabler/icons-react-native/IconClipboardText';
import IconExternalLink from '@tabler/icons-react-native/IconExternalLink';
import IconPencil from '@tabler/icons-react-native/IconPencil';
import IconToolsKitchen2 from '@tabler/icons-react-native/IconToolsKitchen2';
import { useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hostOf, type RecipeDetails } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { TapedPicture } from '../pictures/PictureEntry';
import { picturePaths } from '../pictures/words';
import { capitalise, duration } from '../sheets/words';
import { BrassButton, ChalkButton, Dial, InkWords, RoundButton } from './controls';
import { useCooking } from './kitchen';
import { Chalk, ChalkLine, Docket, kitchen, Ledge, Slate, TinCard, Worktop } from './paint';
import { Ingredients, Method } from './parts';
import { paths, Room, type AtHand } from './Room';
import { TimerRail } from './TimerRail';
import { linesFor, portionsLabel, usePortions, type Portions } from './useRecipe';

/** A dish, laid out to be cooked from: what goes in beside what to do. */
export function RecipePage({ listId, itemId }: { listId: string; itemId: string }) {
  return (
    <Room listId={listId} itemId={itemId}>
      {(at) => <Page {...at} />}
    </Room>
  );
}

function Page({ list, item, recipe }: AtHand) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, width, landscape } = useLayout();
  const { collection } = list;
  const to = paths(collection.id, item.id);
  const portions = usePortions(collection.id, item.id, recipe);
  const { page: cookingAt } = useCooking(collection.id, item.id);
  const beside = size === 'regular';
  const go = (href: string) => router.push(href as never);
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/list/${collection.id}`));

  const written = recipe !== undefined && recipe.ingredients.length + recipe.method.length > 0;
  const lines = recipe ? linesFor(recipe, portions.factor) : [];
  const cooked = item.status === 'done';

  const board = (
    <Slate style={beside && landscape ? undefined : { transform: [{ rotate: beside ? '0deg' : '-0.5deg' }] }}>
      <View style={[styles.board, beside && styles.boardWide]}>
        {item.group ? <Chalk size={22} tone={kitchen.pink}>{item.group}</Chalk> : null}
        <Chalk accessibilityRole="header" size={beside ? 50 : 42}>{item.title}</Chalk>
        <ChalkLine width={beside ? 220 : 160} />
        {item.subtitle ? <Chalk size={22} tone={kitchen.dusty} style={styles.under}>{item.subtitle}</Chalk> : null}
        {item.tags?.length ? <Chalk size={22} tone={kitchen.dusty} style={styles.under}>{item.tags.join(', ')}</Chalk> : null}
        {cooked ? (
          <Chalk size={22} tone={kitchen.green}>
            {[`${capitalise(collection.wording.done)} ${dayMonthYear(item.doneAt)}`.trim(), score(item.score)].filter(Boolean).join(', ')}
          </Chalk>
        ) : null}
      </View>
    </Slate>
  );

  const ingredients = (
    <TinCard tab="What goes in" tilt={beside ? 0 : 0.35} tabAt={16}>
      {lines.length > 0 ? (
        <>
          <Ingredients lines={lines} />
          <View style={styles.cardFoot}>
            <InkWords label="Add to a shopping list" icon={IconBasket} onPress={() => go(to.shop)} />
          </View>
        </>
      ) : (
        <Unwritten text="Nobody has said what goes in yet." label="Write the ingredients" onPress={() => go(to.edit)} />
      )}
    </TinCard>
  );

  const method = (
    <TinCard tab="What to do" tilt={beside ? 0 : -0.3} tabAt={beside ? 30 : 118} splashed={cooked}>
      {recipe && recipe.method.length > 0 ? (
        <Method steps={recipe.method} large={beside} />
      ) : (
        <Unwritten text="No steps written down yet." label="Write the method" onPress={() => go(to.edit)} />
      )}
      {portions.factor !== 1 && recipe?.method.some((step) => /\d/.test(step)) ? (
        <Text style={styles.caution}>
          The steps are as they were written, so any amounts in them are for {portions.written} {portionsLabel({ now: portions.written, known: portions.known })}.
        </Text>
      ) : null}
      {recipe ? <Source recipe={recipe} /> : null}
    </TinCard>
  );

  const photo = picturePaths(collection.id, item.id);
  // As wide as the column it is in; on a phone, a little less than the page.
  const across = beside ? (landscape ? 392 : 316) : Math.min(width - 56, 420);
  const dish = item.picture ? (
    <View style={styles.dish}>
      <TapedPicture picture={item.picture} title={item.title} room={{ width: across, height: beside ? 330 : 280 }} tilt={1.2} onPress={() => go(photo.view)} />
    </View>
  ) : (
    <View style={styles.dish}>
      <ChalkButton label="Add a picture of it" say={`Add a picture of ${item.title}`} icon={IconCamera} onPress={() => go(photo.edit)} />
    </View>
  );

  const note = <Note text={item.note} cooked={cooked} onPress={() => go(to.card)} />;

  return (
    <View style={styles.room}>
      <Worktop />
      <View style={{ height: insets.top }} />
      <View style={[styles.bar, beside && { paddingHorizontal: 26 }]}>
        <RoundButton say={`Back to ${collection.title}`} icon={IconChevronLeft} onPress={back} />
        <View style={styles.fill} />
        {written ? <RoundButton say="Change this recipe" icon={IconPencil} onPress={() => go(to.edit)} /> : null}
      </View>
      <TimerRail itemId={item.id} />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.page,
          { paddingBottom: 28 },
          beside && { paddingTop: 16, paddingHorizontal: Math.max(26, (width - 1180) / 2 + 26) },
        ]}>
        {!written ? (
          <View style={[styles.blank, beside && styles.blankWide]}>
            {board}
            <BlankCard noun={collection.wording.noun} onWrite={() => go(to.edit)} onPaste={() => go(`${to.edit}?paste=1`)} />
            {recipe ? <Source recipe={recipe} loose /> : null}
            {dish}
            {note}
          </View>
        ) : beside ? (
          <View style={styles.columns}>
            <View style={{ width: landscape ? 392 : 316, gap: 22 }}>
              {landscape ? board : null}
              {item.picture ? dish : null}
              {recipe ? <Order recipe={recipe} portions={portions} /> : null}
              {ingredients}
            </View>
            <View style={styles.wide}>
              {landscape ? null : board}
              {method}
              {item.picture ? null : dish}
              {note}
            </View>
          </View>
        ) : (
          <>
            {board}
            {item.picture ? dish : null}
            {recipe ? <Order recipe={recipe} portions={portions} /> : null}
            {ingredients}
            {method}
            {item.picture ? null : dish}
            {note}
          </>
        )}
      </ScrollView>
      {written ? (
        <Ledge foot={insets.bottom}>
          <BrassButton
            label={cookingAt === undefined ? 'Start cooking' : 'Carry on cooking'}
            icon={IconToolsKitchen2}
            onPress={() => go(to.cook)}
            style={styles.fill}
          />
        </Ledge>
      ) : null}
    </View>
  );
}

/** The docket: how many for, and how long it takes. */
function Order({ recipe, portions }: { recipe: RecipeDetails; portions: Portions }) {
  const { prepMinutes = 0, cookMinutes = 0 } = recipe;
  const { now, written, set } = portions;
  const unit = portionsLabel(portions);
  const times: [string, number][] = [['Prep', prepMinutes], ['Cook', cookMinutes]];
  if (prepMinutes && cookMinutes) times.push(['In all', prepMinutes + cookMinutes]);
  const known = times.filter(([, minutes]) => minutes > 0);
  return (
    <Docket tilt={-0.6}>
      <View style={styles.order}>
        <View style={styles.serves}>
          <Text style={styles.printed}>{portions.known ? 'Cooking for' : 'How many batches'}</Text>
          <Dial
            value={String(now)}
            unit={unit}
            less={portions.known ? 'One person fewer' : 'One batch fewer'}
            more={portions.known ? 'One person more' : 'One batch more'}
            onLess={now > 1 ? () => set(now - 1) : undefined}
            onMore={now < 99 ? () => set(now + 1) : undefined}
          />
        </View>
        {known.length > 0 ? (
          <View style={styles.times}>
            {known.map(([label, minutes]) => (
              <View key={label} accessible accessibilityLabel={`${label}: ${duration(minutes)}`} style={styles.time}>
                <Text style={styles.printed}>{label}</Text>
                <Text maxFontSizeMultiplier={PLAIN} style={styles.minutes}>{duration(minutes)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {now !== written ? (
        <View style={styles.scaled}>
          <Text style={styles.scaledText}>Written for {written}. The amounts below are worked out for {now}.</Text>
          <InkWords label={`Back to ${written}`} icon={IconArrowBackUp} tone={kitchen.print} onPress={() => set(written)} />
        </View>
      ) : null}
    </Docket>
  );
}

function Unwritten({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  return (
    <View style={styles.unwritten}>
      <Text style={styles.unwrittenText}>{text}</Text>
      <InkWords label={label} icon={IconPencil} onPress={onPress} />
    </View>
  );
}

/** Where it came from. A link shows where it goes, and goes there only when it is pressed. */
function Source({ recipe: { source, sourceUrl }, loose = false }: { recipe: RecipeDetails; loose?: boolean }) {
  if (!source && !sourceUrl) return null;
  return (
    <View style={[styles.source, loose && styles.sourceLoose]}>
      {source ? <Text style={styles.sourceText}>From {source}</Text> : null}
      {sourceUrl ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${hostOf(sourceUrl)} in your browser`}
          onPress={() => {
            haptic.tap();
            Linking.openURL(sourceUrl).catch(() => {});
          }}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.55 }]}>
          <IconExternalLink size={18} color={kitchen.ink} />
          <Text style={styles.linkText}>{hostOf(sourceUrl)}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The person's own note, stuck beside the method. The item's card is where it is written. */
function Note({ text, cooked, onPress }: { text?: string; cooked: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text ? `Your note: ${text}. ` : ''}Open its card: note, date, rating and comments`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.note, pressed && { opacity: 0.8 }]}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.noteText}>{text ?? (cooked ? 'How did it go? Make a note for next time.' : 'Room for a note: what to change, who likes it.')}</Text>
      <Text style={styles.noteFoot}>Open its card for the note, date, rating and comments</Text>
    </Pressable>
  );
}

const HINTS = ['how much of it, and what it is', 'one line for each', 'then what to do, step by step'];

function BlankCard({ noun, onWrite, onPaste }: { noun: string; onWrite: () => void; onPaste: () => void }) {
  return (
    <TinCard tab="Not written down yet" tilt={-0.6}>
      <View style={styles.blankInner}>
        <Text style={styles.blankTitle}>How do you make this one?</Text>
        <Text style={styles.blankText}>
          Write down what goes into this {noun} and how it is made, and you can cook from it, change how many it feeds and send what you need to your shopping list.
        </Text>
        <BrassButton label="Write it out" icon={IconPencil} onPress={onWrite} />
        <View style={styles.pasteWay}>
          <ChalkButton label="Paste one in" say="Paste a recipe in" icon={IconClipboardText} onPress={onPaste} style={styles.paste} />
        </View>
      </View>
      <View aria-hidden style={styles.hints}>
        {HINTS.map((hint) => (
          <View key={hint} style={styles.hintRow}><Text maxFontSizeMultiplier={PLAIN} style={styles.hint}>{hint}</Text></View>
        ))}
      </View>
    </TinCard>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  room: { flex: 1, backgroundColor: '#80512E' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  page: { paddingHorizontal: 16, paddingTop: 6, gap: 24 },
  columns: { flexDirection: 'row', gap: 28, alignItems: 'flex-start' },
  wide: { flex: 1, gap: 24 },
  board: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16, gap: 1 },
  boardWide: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
  under: { marginTop: 3 },
  cardFoot: { paddingHorizontal: 18, paddingTop: 8 },
  dish: { alignItems: 'center' },
  caution: { marginHorizontal: 18, marginTop: 4, marginBottom: 6, fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: kitchen.soft },

  order: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 8 },
  serves: { alignItems: 'flex-start' },
  printed: { fontFamily: font.inter.semibold, fontSize: 13, lineHeight: 18, color: kitchen.soft },
  times: { gap: 1, paddingBottom: 6, minWidth: 128 },
  time: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 14 },
  minutes: { fontFamily: font.courier.bold, fontSize: 17, lineHeight: 23, color: kitchen.print },
  scaled: { marginHorizontal: 16, paddingTop: 7, paddingBottom: 2, borderTopWidth: 1.4, borderTopColor: '#B9B2A2', borderStyle: 'dashed' },
  scaledText: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: kitchen.print },

  unwritten: { marginTop: 12, borderTopWidth: 1.6, borderTopColor: kitchen.redLine, paddingHorizontal: 18, paddingTop: 14 },
  unwrittenText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: kitchen.soft },

  source: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, marginHorizontal: 18, marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: kitchen.ruling },
  sourceLoose: { marginHorizontal: 0, paddingHorizontal: 16, paddingVertical: 6, borderTopWidth: 0, backgroundColor: kitchen.card, borderRadius: 3 },
  sourceText: { flexShrink: 1, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: kitchen.soft, paddingVertical: 8 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkText: { fontFamily: font.inter.semibold, fontSize: 15, color: kitchen.ink, textDecorationLine: 'underline' },

  note: {
    alignSelf: 'center', width: '88%', maxWidth: 380, minHeight: 110, justifyContent: 'space-between', gap: 10,
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12, backgroundColor: kitchen.note, borderBottomRightRadius: 22,
    transform: [{ rotate: '1.1deg' }], boxShadow: '0px 9px 13px rgba(24,11,2,0.4), inset 0px 14px 16px rgba(190,150,30,0.16)',
  },
  noteText: { fontFamily: font.caveat.bold, fontSize: 25, lineHeight: 29, color: kitchen.ink, paddingHorizontal: 3 },
  noteFoot: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: '#5C4E16' },

  blank: { gap: 26 },
  blankWide: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  blankInner: { paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  blankTitle: { fontFamily: font.caveat.bold, fontSize: 33, lineHeight: 37, color: kitchen.ink, paddingHorizontal: 3 },
  blankText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: kitchen.print },
  pasteWay: { backgroundColor: kitchen.slate, borderRadius: 10, padding: 5 },
  paste: { borderColor: 'rgba(244,241,232,0.55)' },
  hints: { marginTop: 18, borderTopWidth: 1.6, borderTopColor: kitchen.redLine },
  hintRow: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: kitchen.ruling },
  hint: { fontFamily: font.caveat.semibold, fontSize: 22, lineHeight: 27, color: '#7C8798', paddingHorizontal: 3 },
});
