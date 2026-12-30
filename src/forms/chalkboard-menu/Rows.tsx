import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { hasRecipe, type ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { Chalk, Mark } from './Drawn';
import { COOKED_TWO_LINES, cookingTime, dietMark, dueNote, ems, handOf, hash, ROW_HEIGHT, type MenuRow } from './hand';
import type { BoardLayout } from './layout';
import { leaderSheet, pointerSheet, recipeSheet, ringSheet, tickSheet, underlineSheet } from './marks';
import { colour } from './palette';

/** Written a little smaller, as a hand would, when the dish is long for its line. */
function sizeFor(title: string, wanted: number, room: number) {
  const fits = room / (ems(title) * 1.03);
  // Too long even so: better cut short than too small to read.
  return fits < wanted * 0.64 ? wanted * 0.84 : Math.min(wanted, fits);
}

/** Dots from the dish to the end of the line, as many as there is room for. */
function Leader({ item, layout, faint }: { item: ItemView; layout: BoardLayout; faint?: boolean }) {
  const slip = (hash(item.id) >>> 3) % 24;
  return (
    <View style={{ flexGrow: 1, flexShrink: 0, flexBasis: 14, height: 6, marginTop: 10, overflow: 'hidden', opacity: faint ? 0.55 : 1 }}>
      <Mark sheet={leaderSheet(layout.inner)} x={-slip} y={0} />
    </View>
  );
}

function Line({ item, label, onPress, children, height }: {
  item: ItemView; label: string; onPress: (id: string) => void; children: ReactNode; height: number;
}) {
  const { tilt, lift } = handOf(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens its details"
      onPress={() => {
        haptic.tap();
        onPress(item.id);
      }}
      style={({ pressed }) => ({
        // A thumb's height, though the lines are a little closer than that.
        height: height + 2, marginVertical: -1, flexDirection: 'row', alignItems: 'center', gap: 3, opacity: pressed ? 0.55 : 1,
        transform: [{ translateY: lift }, { rotate: `${tilt}deg` }],
      })}>
      {children}
    </Pressable>
  );
}

/** Room the little recipe card takes up in a line, its gap included. */
const CARD = 20;

function Dish({ item, first, layout, onOpen }: { item: ItemView; first: boolean; layout: BoardLayout; onOpen: (id: string) => void }) {
  const { size, slant } = handOf(item.id);
  const time = cookingTime(item.facts?.minutes);
  const due = dueNote(item);
  const soon = due && item.due !== 'later' ? due : '';
  const diet = dietMark(item);
  const { scale, inner } = layout;
  const recipe = hasRecipe(item);
  const aside = soon || (first ? 'up next' : time);
  const taken = 17 + 14 + 32 + (ems(aside) * 20 + ems(diet) * 17) * scale + (diet ? 4 : 0) + (first ? 22 : 0) + (recipe ? CARD : 0);
  const said = [
    item.title, first && 'up next', item.group, time, due,
    diet && (diet === '(ve)' ? 'vegan' : 'vegetarian'), recipe && 'has a recipe',
  ];
  return (
    <Line item={item} label={said.filter(Boolean).join(', ')} onPress={onOpen} height={ROW_HEIGHT.dish}>
      {first ? <Mark sheet={pointerSheet()} style={{ marginLeft: -4 }} /> : null}
      <Chalk
        size={sizeFor(item.title, 26 * scale * size, inner - taken)}
        tone={first ? colour.yellow : colour.white}
        style={{ flexShrink: 1, transform: [{ skewX: `${-slant}deg` }] }}>
        {item.title}
      </Chalk>
      {diet ? <Chalk size={17 * layout.scale} tone={colour.green} style={{ flexShrink: 0, marginLeft: -9 }}>{diet}</Chalk> : null}
      {recipe ? <Mark sheet={recipeSheet(first ? colour.yellow : colour.dusty)} /> : null}
      <Leader item={item} layout={layout} />
      {aside ? (
        <Chalk size={20 * layout.scale} weight="semibold" tone={first || soon ? colour.yellow : colour.dusty} style={{ flexShrink: 0 }}>
          {aside}
        </Chalk>
      ) : null}
      <Mark sheet={ringSheet(17, first ? colour.yellow : colour.dusty, 1.8)} />
    </Line>
  );
}

/** Bright when it has just gone up, then settling into the rest. */
function Drying({ text, size }: { text: string; size: number }) {
  const dry = useSharedValue(0);
  useEffect(() => {
    dry.value = withDelay(1800, withTiming(1, { duration: 4200 }));
  }, [dry]);
  const style = useAnimatedStyle(() => ({ color: interpolateColor(dry.value, [0, 1], [colour.white, colour.faint]) }));
  return (
    <Animated.Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[{ flexShrink: 1, fontFamily: font.caveat.semibold, fontSize: size, lineHeight: Math.round(size * 1.28) }, style]}>
      {text}
    </Animated.Text>
  );
}

function Cooked({ item, word, fresh, layout, onOpen }: {
  item: ItemView; word: string; fresh: boolean; layout: BoardLayout; onOpen: (id: string) => void;
}) {
  const { size, slant } = handOf(item.id);
  const rated = score(item.score);
  const when = dayMonth(item.doneAt);
  const recipe = hasRecipe(item);
  const letters = sizeFor(
    item.title,
    23 * layout.scale * size,
    layout.inner - 22 - 14 - 38 - (recipe ? CARD : 0) - (ems(when) * 19 + 37) * layout.scale,
  );
  return (
    <Line
      item={item}
      label={[item.title, `${word} ${when}`.trim(), rated ? `scored ${rated}` : 'not rated', hasRecipe(item) && 'has a recipe'].filter(Boolean).join(', ')}
      onPress={onOpen}
      height={ROW_HEIGHT.cooked}>
      <Mark sheet={tickSheet(hash(item.id) >>> 0)} style={{ opacity: fresh ? 1 : 0.78 }} />
      {fresh ? <Drying text={item.title} size={letters} /> : (
        <Chalk
          size={letters}
          weight="semibold"
          tone={colour.faint}
          style={{ flexShrink: 1, transform: [{ skewX: `${-slant}deg` }] }}>
          {item.title}
        </Chalk>
      )}
      {recipe ? <Mark sheet={recipeSheet(colour.faint)} /> : null}
      <Leader item={item} layout={layout} faint />
      <Chalk size={19 * layout.scale} weight="semibold" tone={colour.faint} style={{ flexShrink: 0 }}>{when}</Chalk>
      <Chalk size={21 * layout.scale} tone="#D9C489" style={{ flexShrink: 0, width: 37 * layout.scale + 8, textAlign: 'right' }}>{rated}</Chalk>
    </Line>
  );
}

/** The same in a narrower column: its name, and under it the day and the score. */
function CookedInTwo({ item, word, fresh, layout, onOpen }: {
  item: ItemView; word: string; fresh: boolean; layout: BoardLayout; onOpen: (id: string) => void;
}) {
  const { size, slant } = handOf(item.id);
  const rated = score(item.score);
  const when = dayMonth(item.doneAt);
  const letters = sizeFor(item.title, 25 * layout.scale * size, layout.inner - 34);
  return (
    <Line item={item} label={[item.title, `${word} ${when}`.trim(), rated ? `scored ${rated}` : 'not rated', hasRecipe(item) && 'has a recipe'].filter(Boolean).join(', ')} onPress={onOpen} height={COOKED_TWO_LINES}>
      <Mark sheet={tickSheet(hash(item.id) >>> 0)} style={{ opacity: fresh ? 1 : 0.78, alignSelf: 'flex-start', marginTop: 10 }} />
      <View style={{ flex: 1 }}>
        {fresh ? <Drying text={item.title} size={letters} /> : (
          <Chalk size={letters} weight="semibold" tone={colour.dusty} style={{ transform: [{ skewX: `${-slant}deg` }] }}>{item.title}</Chalk>
        )}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: -3 }}>
          <Chalk size={19 * layout.scale} weight="semibold" tone={colour.faint}>{when || word}</Chalk>
          {rated ? <Chalk size={20 * layout.scale} tone="#D9C489">{rated}</Chalk> : null}
          {hasRecipe(item) ? <Mark sheet={recipeSheet(colour.faint)} style={{ marginTop: 4 }} /> : null}
        </View>
      </View>
    </Line>
  );
}

function RowOf({ row, layout, word, fresh, twoLines = false, onOpen, onFlip }: {
  row: MenuRow;
  layout: BoardLayout;
  word: string;
  fresh: boolean;
  twoLines?: boolean;
  onOpen: (id: string) => void;
  onFlip: () => void;
}) {
  const { scale, pad } = layout;
  let body: ReactNode;
  if (row.kind === 'dish') body = <Dish item={row.item} first={row.first} layout={layout} onOpen={onOpen} />;
  else if (row.kind === 'cooked' && twoLines) body = <CookedInTwo item={row.item} word={word} fresh={fresh} layout={layout} onOpen={onOpen} />;
  else if (row.kind === 'cooked') body = <Cooked item={row.item} word={word} fresh={fresh} layout={layout} onOpen={onOpen} />;
  else if (row.kind === 'course') {
    body = (
      <Chalk accessibilityRole="header" size={31 * scale} tone={colour.pink} style={{ marginTop: 8, transform: [{ rotate: '-0.6deg' }] }}>
        {row.title}
      </Chalk>
    );
  } else if (row.kind === 'cookedHead') {
    const rule = underlineSheet(76 * scale, false);
    body = (
      <View style={{ marginTop: 16 }}>
        <Chalk accessibilityRole="header" size={30 * scale} tone={colour.green}>{row.title}</Chalk>
        <Mark sheet={rule} x={0} y={33 * scale} style={{ opacity: 0.45 }} />
      </View>
    );
  } else {
    const turn = row.kind === 'more' || row.turn;
    body = (
      <Pressable
        disabled={!turn}
        accessibilityRole={turn ? 'button' : 'text'}
        accessibilityLabel={row.kind === 'more' ? `${row.count} more ${word}. Turn over to see them all` : row.text}
        onPress={onFlip}
        style={({ pressed }) => ({ height: ROW_HEIGHT[row.kind], justifyContent: 'center', opacity: pressed ? 0.55 : 1 })}>
        <Chalk size={21 * scale} weight="semibold" tone={turn ? colour.yellow : colour.faint}>
          {row.kind === 'more' ? `+${row.count} more, over the page` : row.text}
        </Chalk>
      </Pressable>
    );
  }
  return <View style={{ height: row.kind === 'cooked' && twoLines ? COOKED_TWO_LINES : ROW_HEIGHT[row.kind], marginHorizontal: pad }}>{body}</View>;
}

export const Row = memo(RowOf);
