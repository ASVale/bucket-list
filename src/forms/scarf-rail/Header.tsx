import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { FormTabs } from '../shared/tabs';
import { enamelSheet, panelSheet } from './draw/room';
import type { Metrics } from './metrics';
import { C } from './palette';
import type { Standing } from './rows';
import { shortGroup } from './wording';

/** Gold leaf as it is read on cream: 4.9 to 1. */
const TALLY = '#8A5A1C';

/** The panelling along the top of the wall: the list's name, the two signs, and the divisions lettered along the foot. */
export function Header({ title, m, tabs, groups, all, only, onOnly, onBack, onAdd, onFlip }: {
  title: string;
  m: Metrics;
  tabs: FormTabs;
  groups: Standing[];
  /** The whole list, those in no group among them. */
  all: { done: number; total: number };
  only: string | null;
  onOnly(group: string | null): void;
  onBack(): void;
  onAdd(): void;
  onFlip(): void;
}) {
  const { h, title: top, tabs: at, chips } = m.header;
  const each = (at.w - 8) / 2;
  const usual = title.length > 22 ? 24 : title.length > 14 ? 29 : 40;
  // Large, a middling name is lettered to fit its line, or goes on two.
  const room = (m.wide ? at.x - 8 : m.width - 90) - 70;
  const fit = Math.max(24, Math.min(usual, room / (title.length * 0.5 * m.grown)));
  const lines = title.length > 22 || title.length * 0.5 * fit * m.grown > room + 1 ? 2 : 1;
  // Two lines over the tabs are no taller than the room above them.
  const size = lines === 2 && !m.wide ? Math.min(fit, (at.y - top) / (2 * 1.16 * m.grown)) : fit;
  const tall = groups.length > 1 ? h : chips + 10;
  return (
    <View style={[styles.header, { height: tall }]}>
      <SheetImage sheet={panelSheet(m.width, tall, 'foot')} />
      <View style={[styles.top, { top, width: m.wide ? at.x - 8 : m.width, height: at.y > top + 20 ? at.y - top : at.h + (at.y - top) * 2 }]}>
        <ChromeButton kind="back" color={C.cream} onPress={onBack} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.title, { fontSize: size, lineHeight: size * (lines === 2 ? 1.16 : 1.22) }]}>{title}</Text>
        {m.wide ? null : (
          <View style={styles.pair}>
            <ChromeButton kind="add" color={C.cream} onPress={onAdd} />
            <ChromeButton kind="flip" color={C.cream} onPress={onFlip} />
          </View>
        )}
      </View>
      {m.wide ? <ChromeButton kind="add" color={C.cream} onPress={onAdd} style={{ position: 'absolute', right: 50, top: at.y + at.h / 2 - 20 }} /> : null}
      {m.wide ? <ChromeButton kind="flip" color={C.cream} onPress={onFlip} style={{ position: 'absolute', right: 10, top: at.y + at.h / 2 - 20 }} /> : null}
      <View {...tabs.listProps} style={[styles.tabs, { left: at.x, top: at.y, width: at.w, height: at.h }]}>
        {[tabs.todo, tabs.done].map((one) => {
          const ink = one.selected ? C.claretInk : '#F1D9CF';
          return (
            <Pressable
              key={one.id}
              {...one.props}
              onPress={() => {
                if (!one.selected) haptic.tap();
                one.props.onPress();
              }}
              style={{ width: each, height: at.h, transform: [{ translateY: one.selected ? 0 : 1 }] }}>
              <SheetImage sheet={enamelSheet(each, at.h - 4, `tab-${one.id}`, one.selected ? { fill: '#F5EDD8', line: C.claretInk, chips: 3 } : { fill: '#5B0F1E', line: '#B98468', chips: 3, dull: true })} />
              <View style={[styles.sign, { paddingTop: 8 + (m.grown - 1) * 13 }]}>
                <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit style={[styles.word, { color: ink }]}>{one.label}</Text>
                <Text maxFontSizeMultiplier={PAINTED} style={[styles.count, { color: one.selected ? TALLY : C.goldPale }]}>{one.count}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {groups.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.chips, { top: chips }]} contentContainerStyle={[styles.along, (m.wide || groups.length < 4) && { justifyContent: 'flex-start', gap: 14 }]}>
          {[null, ...groups].map((one) => {
            const on = only === (one?.group ?? null);
            const { done, total } = one ?? all;
            const name = one ? shortGroup(one.group) : 'All';
            return (
              <Pressable
                key={one?.group ?? 'all'}
                accessibilityRole="button"
                aria-pressed={on}
                accessibilityLabel={`${one?.group ?? 'All of them'}, ${done} of ${total}${on ? ', showing' : ''}`}
                onPress={() => {
                  haptic.tap();
                  onOnly(one?.group ?? null);
                }}
                style={styles.chip}>
                <View style={[styles.painted, on && styles.lit]}>
                  <Text maxFontSizeMultiplier={PAINTED} style={[styles.division, on && { color: C.claretInk }]}>{name}</Text>
                  <Text maxFontSizeMultiplier={PAINTED} style={[styles.tally, on && { color: TALLY }]}>{`${done}/${total}`}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** How tall the header is when there are no divisions to letter along it. */
export const headerHeight = (m: Metrics, grouped: boolean) => (grouped ? m.header.h : m.header.chips + 10);

const styles = StyleSheet.create({
  header: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2, boxShadow: '0px 5px 9px rgba(35,18,4,0.5)' },
  top: { position: 'absolute', left: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  pair: { flexDirection: 'row' },
  title: { flex: 1, fontFamily: font.anton.regular, letterSpacing: 1, textTransform: 'uppercase', color: C.cream, textShadowColor: 'rgba(25,0,5,0.75)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 0 },
  tabs: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  sign: { flex: 1, marginBottom: 4, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 9, paddingHorizontal: 12 },
  word: { fontFamily: font.anton.regular, fontSize: 20, lineHeight: 28, letterSpacing: 1.1, textTransform: 'uppercase', flexShrink: 1 },
  count: { fontFamily: font.anton.regular, fontSize: 20, lineHeight: 28, letterSpacing: 0.5 },
  chips: { position: 'absolute', left: 0, right: 0, height: 44, flexGrow: 0 },
  along: { paddingHorizontal: 9, alignItems: 'center', minWidth: '100%', justifyContent: 'space-between' },
  chip: { height: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  painted: { flexDirection: 'row', alignItems: 'baseline', gap: 4, paddingHorizontal: 6, paddingTop: 2, paddingBottom: 3, borderRadius: 2 },
  lit: { backgroundColor: '#F3EBD5', boxShadow: '0px 1.5px 0px rgba(20,0,5,0.55)' },
  division: { fontFamily: font.barlow.bold, fontSize: 16, lineHeight: 20, letterSpacing: 0.6, textTransform: 'uppercase', color: '#EBC9C2' },
  tally: { fontFamily: font.barlow.semibold, fontSize: 14, lineHeight: 20, letterSpacing: 0.2, color: '#D9A79F', fontVariant: ['tabular-nums'] },
});
