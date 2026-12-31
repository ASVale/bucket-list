import IconEye from '@tabler/icons-react-native/IconEye';
import IconEyeOff from '@tabler/icons-react-native/IconEyeOff';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { FormTab, FormTabs } from '../shared/tabs';
import { ballSheet, scissorsSheet, tagSheet, wallSheet, wrappedTabSheet } from './draw/cupboard';
import { swatchSheet } from './draw/parcel';
import { fitHand } from './hand';
import { C } from './palette';
import { NOBODY, type Person } from './rows';
import { ShelfLabel, wantedWords } from './PileHead';
import { Stretched } from './Stretched';
import { Written } from './Written';
import type { PileWords } from './wording';

const BOARD = 58;

/** The painted boards at the back. They stay where they are: along their length nothing would be seen to move. */
export const Wall = memo(function Wall({ width, height }: { width: number; height: number }) {
  const joins = Array.from({ length: Math.ceil(width / BOARD) }, (_, at) => Math.round(at * BOARD + 26));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Stretched sheet={wallSheet(Math.ceil(width), Math.ceil(height))} w={width} h={height} />
      {joins.map((x) => (
        <View key={x} style={[styles.join, { left: x }]}>
          <View style={styles.bevel} />
          <View style={styles.dark} />
          <View style={styles.lit} />
        </View>
      ))}
    </View>
  );
});

/** Plain brown paper for what is still to find; done up for what has been. */
export function Tabs({ tabs, width, paper }: { tabs: FormTabs; width: number; paper: number }) {
  // Side by side on a phone, one under the other on the narrow door of an iPad.
  const over = width < 260;
  const w = over ? width : Math.round((width - 10) / 2);
  return (
    <View {...tabs.listProps} style={over ? { gap: 2 } : styles.tabs}>
      {[tabs.todo, tabs.done].map((one) => <Tab key={one.id} tab={one} w={w} paper={paper} />)}
    </View>
  );
}

function Tab({ tab: { id, label, count, selected, props }, w, paper }: { tab: FormTab; w: number; paper: number }) {
  const grown = useGrown();
  const h = Math.round(44 * grown);
  const left = id === 'todo' ? 33 : 17;
  const figure = String(count);
  const words = fitHand(label, { width: w - left - 26 - figure.length * 10 * grown, lines: 1, max: 23 * grown, min: 14 });
  return (
    <Pressable
      {...props}
      onPress={() => {
        haptic.tap();
        props.onPress();
      }}
      style={{ width: w, height: h + 8 }}>
      <View style={{ width: w, height: h, transform: [{ rotate: id === 'todo' ? '-0.8deg' : '0.7deg' }, { translateY: selected ? 0 : 2 }, { scale: selected ? 1 : 0.95 }], opacity: selected ? 1 : 0.62 }}>
        {id === 'todo' ? <SheetImage sheet={tagSheet(w, h, { tone: 'kraft' })} /> : <SheetImage sheet={wrappedTabSheet(paper, w, h)} />}
        <View style={[styles.tabWords, { left }]}>
          <Written text={words} colour={C.marker} seed={id} />
          <Text maxFontSizeMultiplier={PAINTED} style={styles.figure}>{figure}</Text>
        </View>
      </View>
      {selected ? (
        <Svg pointerEvents="none" width={w * 0.7} height={7} viewBox="0 0 100 7" preserveAspectRatio="none" style={styles.under}>
          <Path d="M2 4.500C20 1.800 41 2.200 60 3.600C75 4.700 88 3 98 2.200" stroke={C.chalk} strokeWidth={2.400} strokeLinecap="round" fill="none" />
        </Svg>
      ) : null}
    </Pressable>
  );
}

interface PeopleProps {
  people: readonly Person[];
  only: string | null;
  words: PileWords;
  /** Counting the wrapped ones, and not what is still to find. */
  wrapped: boolean;
  onOnly(id: string | null): void;
}

/** Whose is whose: a scrap of each person's paper. One of them alone can be looked at. */
export function People({ people, only, words, wrapped, onOnly, down, pad }: PeopleProps & { down?: boolean; pad: number }) {
  const grown = useGrown();
  const countOf = (person: Person) => (wrapped ? person.wrapped : person.left);
  const say = wrapped ? words.wrapped : words.left;
  const all = people.reduce((sum, person) => sum + countOf(person), 0);
  const choices = [{ id: null, name: words.everyone, paper: null, left: all, person: null }, ...people.map((person) => ({
    id: person.id, name: person.id === NOBODY ? words.nobody : person.id, paper: person.paper, left: countOf(person), person,
  }))];
  return (
    <ScrollView
      horizontal={!down}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      style={down ? { flex: 1 } : { flexGrow: 0 }}
      contentContainerStyle={down ? { paddingVertical: 6, gap: 4 } : { paddingHorizontal: pad, gap: 14 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Whose to show" style={down ? { gap: 6 } : { flexDirection: 'row', gap: 12 }}>
        {choices.map(({ id, name, paper, left, person }) => {
          const on = only === id;
          const size = down ? 42 : 34;
          const when = person && wantedWords(person);
          return (
            <Pressable
              key={id ?? '*'}
              accessibilityRole="radio"
              accessibilityLabel={`${name}, ${say(left)}`}
              aria-checked={on}
              onPress={() => {
                haptic.tap();
                onOnly(on ? null : id);
              }}
              style={[styles.person, { minHeight: down ? 56 : 48 }, !on && only !== null && { opacity: 0.6 }]}>
              <View style={{ width: size, height: size, transform: [{ rotate: `${paper === null ? 3 : (paper % 3) * 4 - 5}deg` }] }}>
                <SheetImage sheet={swatchSheet(paper, size)} />
              </View>
              <View>
                <View style={styles.who}>
                  <Written text={fitHand(name, { width: down ? 118 : 160, lines: 1, max: (down ? 23 : 21) * grown, min: 16 })} colour={C.chalk} seed={name} />
                  {down ? null : <Text maxFontSizeMultiplier={PAINTED} style={styles.many}>{left}</Text>}
                </View>
                {down ? <Text numberOfLines={grown > 1 ? 2 : 1} maxFontSizeMultiplier={PAINTED} style={[styles.when, grown > 1 && { maxWidth: 122 }]}>{when?.[1] && left && !wrapped ? `${say(left)}, ${when[1]}` : say(left)}</Text> : null}
                {on ? <Ring /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** A chalk line drawn under the one that was chosen. */
function Ring() {
  return (
    <Svg pointerEvents="none" width="100%" height={7} viewBox="0 0 100 7" preserveAspectRatio="none" style={styles.ring}>
      <Path d="M1 4C22 1.500 42 5 62 3C76 1.800 90 3.600 99 2.600" stroke="#F2C76A" strokeWidth={2.600} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** Disguises every parcel, for when the person it is for walks in. */
export function Peeker({ hidden, words, onPress }: { hidden: boolean; words: PileWords; onPress(): void }) {
  const Icon = hidden ? IconEyeOff : IconEye;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={hidden ? words.show : words.hide}
      aria-checked={hidden}
      onPress={onPress}
      style={({ pressed }) => [styles.peeker, pressed && { opacity: 0.6 }]}>
      <Icon size={23} color={hidden ? '#F2C76A' : C.chalk} strokeWidth={1.9} />
    </Pressable>
  );
}

/** Said over the shelves when a disguised parcel is touched. */
export function NotNow({ words }: { words: PileWords }) {
  return (
    <LiveView says={words.notNow.join(', ')} pointerEvents="none" style={{ transform: [{ rotate: '-1.2deg' }] }}>
      <ShelfLabel title={words.notNow[0]} under={words.notNow[1]} />
    </LiveView>
  );
}

/** The tag that chooses for you. */
export function StuckTag({ width, name, words, disabled, small, onPress }: {
  width: number; name: string | null; words: PileWords; disabled: boolean; small: boolean; onPress(): void;
}) {
  const grown = useGrown();
  const narrow = width < 260;
  const h = Math.round((narrow ? 74 : small ? 50 : 58) * grown);
  const text = disabled ? 'Nothing left to pick from' : words.pick.full;
  const from = words.from(name);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={disabled ? text : words.pick.spoken}
      accessibilityHint={disabled || !from ? undefined : from}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ width, height: h }, pressed && { transform: [{ translateY: 1.5 }, { rotate: '-0.4deg' }] }]}>
      <SheetImage sheet={tagSheet(Math.round(width), h)} />
      <View style={styles.stuck}>
        <Written text={fitHand(text, { width: width - 52, lines: narrow ? 2 : 1, max: 25 * grown, min: 16 })} colour={C.marker} seed="stuck" />
        {small || narrow || disabled || !from ? null : <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={styles.stuckSmall}>{from}</Text>}
      </View>
    </Pressable>
  );
}

/** A bare shelf, or a note where there is nothing to show. */
export function Bare({ title, line, button, onPress }: { title: string; line: string; button?: string; onPress?(): void }) {
  const grown = useGrown();
  const h = Math.round(52 * grown);
  return (
    <View style={styles.bare}>
      <View accessible accessibilityLabel={`${title} ${line}`} style={{ alignItems: 'center' }}>
        <Written text={fitHand(title, { width: 280, lines: grown > 1 ? 3 : 2, max: 34 * grown, min: 22 * grown })} colour={C.chalk} seed={title} />
        <Text maxFontSizeMultiplier={PAINTED} style={styles.bareLine}>{line}</Text>
      </View>
      {button && onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={button} onPress={onPress} style={({ pressed }) => [{ width: 210, height: h, marginTop: 18 }, pressed && { opacity: 0.8 }]}>
          <SheetImage sheet={tagSheet(210, h, { tone: 'cream' })} />
          <View style={styles.stuck}><Written text={fitHand(button, { width: 160, lines: 1, max: 23 * grown, min: 16 })} colour={C.marker} seed={button} /></View>
        </Pressable>
      ) : null}
      <View aria-hidden pointerEvents="none" style={styles.tools}>
        <View style={{ width: 64, height: 64 }}><SheetImage sheet={ballSheet(64)} /></View>
        <View style={{ width: 130, height: 58, marginTop: 8 }}><SheetImage sheet={scissorsSheet(130)} /></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  join: { position: 'absolute', top: 0, bottom: 0, width: 7, flexDirection: 'row' },
  bevel: { width: 3, backgroundColor: 'rgba(16,32,26,0.2)' },
  dark: { width: 1.5, backgroundColor: 'rgba(12,26,21,0.72)' },
  lit: { width: 1.2, backgroundColor: 'rgba(232,246,236,0.2)' },
  tabs: { flexDirection: 'row', gap: 10 },
  tabWords: { position: 'absolute', right: 12, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  figure: { fontFamily: font.barlow.bold, fontSize: 18, lineHeight: 22, color: C.red, marginLeft: 2, fontVariant: ['tabular-nums'] },
  under: { position: 'absolute', bottom: -1, left: '15%' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 2 },
  who: { flexDirection: 'row', alignItems: 'center' },
  many: { fontFamily: font.patrick.regular, fontSize: 15, lineHeight: 19, color: C.chalkSoft, marginLeft: -1, marginTop: 3 },
  when: { fontFamily: font.patrick.regular, fontSize: 14, lineHeight: 17, color: C.chalkSoft },
  ring: { position: 'absolute', bottom: -6, left: 0 },
  peeker: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stuck: { position: 'absolute', left: 38, right: 8, top: 0, bottom: 0, justifyContent: 'center' },
  stuckSmall: { fontFamily: font.patrick.regular, fontSize: 14, lineHeight: 16, color: C.pencil },
  bare: { alignItems: 'center', paddingHorizontal: 26, paddingTop: 56, paddingBottom: 30 },
  bareLine: { fontFamily: font.patrick.regular, fontSize: 18, lineHeight: 24, color: C.chalkSoft, textAlign: 'center', marginTop: 8, maxWidth: 300 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 44, marginTop: 44 },
});
