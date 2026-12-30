import { StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';

import { SwelledRule } from './Drawn';
import type { CreditsLayout } from './layout';
import { C } from './palette';
import { PlateButton } from './TitleCard';
import { face } from './type';
import { programme, roman, type Wording } from './wording';

interface FootProps { items: readonly ItemView[]; layout: CreditsLayout; words: Wording; title: string; onAdd(): void }

/** Two columns of credit, as the technical ones are set. */
function Technical({ role, name, layout }: { role: string; name: string; layout: CreditsLayout }) {
  const { scale } = layout;
  return (
    <View style={styles.pair}>
      <Text style={[styles.role, { fontSize: 12 * scale, lineHeight: 19 * scale }]} maxFontSizeMultiplier={1}>{role}</Text>
      <Text style={[styles.name, { fontSize: 14 * scale, lineHeight: 19 * scale }]} maxFontSizeMultiplier={1}>{name}</Text>
    </View>
  );
}

/** Where the bill runs out: how long it would all take, and room for one more. */
export function BillFoot({ items, layout, words, onAdd }: Omit<FootProps, 'title'>) {
  const all = programme(items);
  const { scale } = layout;
  return (
    <View style={styles.foot}>
      <SwelledRule width={150} />
      {all ? <Technical role={words.howLong} name={all.time} layout={layout} /> : null}
      {all && all.untold ? <Text style={[styles.aside, { fontSize: 14 * scale, lineHeight: 19 * scale }]} maxFontSizeMultiplier={1}>{words.untold(all.untold)}</Text> : null}
      <View style={styles.gap} />
      <PlateButton label={words.add} width={Math.min(318, layout.roll.w - 40)} scale={scale} onPress={onAdd} />
    </View>
  );
}

/** The last card of the credits: the small print, the maker's name and the year in Roman numerals. */
export function CastFoot({ items, layout, words, title }: Omit<FootProps, 'onAdd'>) {
  const all = programme(items);
  const { scale } = layout;
  const years = items.flatMap(({ doneAt }) => (doneAt ? [Number(doneAt.slice(0, 4))] : [])).filter(Boolean);
  const [from, to] = [Math.min(...years), Math.max(...years)];
  return (
    <View style={styles.foot}>
      <SwelledRule width={150} />
      {all ? <Technical role={words.beenLong} name={all.time} layout={layout} /> : null}
      <Text style={[styles.aside, styles.small, { fontSize: 14.5 * scale, lineHeight: 20 * scale }]} maxFontSizeMultiplier={1}>{words.disclaimer}</Text>
      <Text style={[styles.maker, { fontSize: 15 * scale, lineHeight: 21 * scale }]} numberOfLines={2} maxFontSizeMultiplier={1}>{title}</Text>
      {years.length ? (
        <Text style={[styles.year, { fontSize: 12 * scale, lineHeight: 18 * scale }]} accessibilityLabel={from === to ? String(to) : `${from} to ${to}`} maxFontSizeMultiplier={1}>
          {from === to ? roman(to) : `${roman(from)} – ${roman(to)}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { flex: 1, alignItems: 'center', paddingTop: 34, paddingHorizontal: 20 },
  pair: { flexDirection: 'row', alignSelf: 'stretch', gap: 14, marginTop: 18, alignItems: 'baseline' },
  role: { flex: 1, textAlign: 'right', fontFamily: face.role, color: C.dim, letterSpacing: 0.8 },
  name: { flex: 1, fontFamily: face.name, color: C.lamp, letterSpacing: 0.8 },
  aside: { fontFamily: face.aside, color: C.dim, textAlign: 'center', marginTop: 5 },
  small: { maxWidth: 290, marginTop: 24 },
  gap: { height: 24 },
  maker: { fontFamily: face.name, color: C.soft, letterSpacing: 1.8, textAlign: 'center', marginTop: 26, maxWidth: 320 },
  year: { fontFamily: face.role, color: C.gold, letterSpacing: 3, marginTop: 4 },
});
