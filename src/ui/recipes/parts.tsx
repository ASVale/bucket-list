import IconCheck from '@tabler/icons-react-native/IconCheck';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { durationsIn } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { minTouch } from '../tokens';
import { Chalk, held, kitchen } from './paint';
import type { Line } from './useRecipe';

const said = ({ quantity, name, asWritten }: Line) => [quantity, name].filter(Boolean).join(' ') + (asWritten ? ', amount as written' : '');

/** The ingredients on their card: amounts written in, names printed. */
export function Ingredients({ lines }: { lines: readonly Line[] }) {
  return (
    <View role="list" style={styles.ingredients}>
      {lines.map((line) =>
        line.heading ? (
          <Text key={line.index} accessibilityRole="header" style={styles.heading}>{line.name.replace(/:$/, '')}</Text>
        ) : (
          <View key={line.index} role="listitem" accessible accessibilityLabel={said(line)} style={styles.row}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.quantity}>{held(line.quantity ?? '')}</Text>
            <View style={styles.nameSide}>
              <Text style={styles.name}>{line.name}</Text>
              {line.asWritten ? <Text style={styles.asWritten}>amount as written</Text> : null}
            </View>
          </View>
        ),
      )}
    </View>
  );
}

/** The same, to tick off as they come out of the cupboard. */
export function Gathering({ lines, got, onToggle, on = 'card' }: {
  lines: readonly Line[];
  got: readonly number[];
  onToggle: (index: number) => void;
  on?: 'card' | 'slate';
}) {
  const slate = on === 'slate';
  return (
    <View style={slate ? undefined : styles.ingredients}>
      {lines.map((line) => {
        if (line.heading) {
          return slate ? (
            <Chalk key={line.index} accessibilityRole="header" size={24} tone={kitchen.pink} style={styles.slateHeading}>
              {line.name.replace(/:$/, '')}
            </Chalk>
          ) : (
            <Text key={line.index} accessibilityRole="header" style={styles.heading}>{line.name.replace(/:$/, '')}</Text>
          );
        }
        const have = got.includes(line.index);
        return (
          <Pressable
            key={line.index}
            role="checkbox"
            aria-checked={have}
            accessibilityLabel={said(line)}
            onPress={() => {
              if (have) haptic.tap();
              else haptic.thud();
              onToggle(line.index);
            }}
            style={({ pressed }) => [styles.gather, slate && styles.gatherSlate, pressed && { opacity: 0.6 }]}>
            <View style={styles.box}>
              <Sketch mark="box" color={slate ? kitchen.dusty : kitchen.ink} strokeWidth={1.7} seed={line.index + 2} />
              {have ? <IconCheck size={25} color={slate ? kitchen.green : '#2F7D5B'} strokeWidth={3.2} style={styles.tick} /> : null}
            </View>
            <View style={[styles.gatherText, have && { opacity: 0.62 }]}>
              <Text style={[styles.gatherName, slate && { color: kitchen.chalk }, have && styles.struck]}>
                {line.quantity ? <Text style={[styles.gatherAmount, slate && { color: kitchen.yellow }]}>{held(line.quantity)}  </Text> : null}
                {line.name}
              </Text>
              {line.asWritten ? <Text style={[styles.asWritten, slate && { color: kitchen.dusty }]}>amount as written</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A step, with how long things take gone over in highlighter. */
export function StepText({ step, style, mark }: { step: string; style: StyleProp<TextStyle>; mark: StyleProp<TextStyle> }) {
  const pieces: { text: string; marked: boolean }[] = [];
  let rest = step;
  for (const { text } of durationsIn(step)) {
    const at = rest.indexOf(text);
    if (at < 0) continue;
    pieces.push({ text: rest.slice(0, at), marked: false }, { text, marked: true });
    rest = rest.slice(at + text.length);
  }
  return (
    <Text style={style}>
      {pieces.map(({ text, marked }, index) => (marked ? <Text key={index} style={mark}>{text.replace(/ /g, '\u00a0')}</Text> : text))}
      {rest}
    </Text>
  );
}

/** The method on its card, numbered in red. */
export function Method({ steps, large }: { steps: readonly string[]; large: boolean }) {
  return (
    <View role="list" style={styles.method}>
      {steps.map((step, index) => (
        <View key={index} role="listitem" style={[styles.step, index > 0 && styles.ruled]}>
          <View style={styles.number}>
            <Sketch mark="ring" color={kitchen.redLine} strokeWidth={1.8} seed={index + 3} />
            <Text accessibilityLabel={`Step ${index + 1}`} maxFontSizeMultiplier={PLAIN} style={styles.numeral}>{index + 1}</Text>
          </View>
          <StepText step={step} style={[styles.stepText, large && styles.stepLarge]} mark={styles.marked} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ingredients: { borderTopWidth: 1.6, borderTopColor: kitchen.redLine, marginTop: 12 },
  heading: {
    fontFamily: font.inter.bold, fontSize: 15, lineHeight: 21, color: '#A63A2F',
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 5, borderBottomWidth: 1, borderBottomColor: kitchen.ruling,
  },
  row: {
    flexDirection: 'row', gap: 12, minHeight: 42, paddingHorizontal: 18, paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: kitchen.ruling,
  },
  quantity: { width: 96, paddingHorizontal: 3, fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 26, color: kitchen.ink },
  nameSide: { flex: 1, paddingTop: 2 },
  name: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: kitchen.print },
  asWritten: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: kitchen.soft },

  gather: {
    flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 52, paddingHorizontal: 18, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: kitchen.ruling,
  },
  gatherSlate: { paddingHorizontal: 0, borderBottomColor: 'rgba(191,211,201,0.22)' },
  box: { width: 27, height: 27 },
  tick: { position: 'absolute', left: 2, top: -3 },
  gatherText: { flex: 1 },
  gatherName: { fontFamily: font.inter.medium, fontSize: 18, lineHeight: 25, color: kitchen.print },
  gatherAmount: { fontFamily: font.inter.bold, color: kitchen.ink },
  struck: { textDecorationLine: 'line-through' },
  slateHeading: { marginTop: 14, marginBottom: 2 },

  method: { borderTopWidth: 1.6, borderTopColor: kitchen.redLine, marginTop: 12 },
  step: { flexDirection: 'row', gap: 14, paddingHorizontal: 18, paddingVertical: 15 },
  ruled: { borderTopWidth: 1, borderTopColor: kitchen.ruling },
  number: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  numeral: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 34, paddingHorizontal: 5, color: '#A63A2F' },
  stepText: { flex: 1, minHeight: minTouch - 6, paddingTop: 6, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 25, color: kitchen.print },
  stepLarge: { fontSize: 18, lineHeight: 29, paddingTop: 4 },
  marked: { backgroundColor: 'rgba(255,225,77,0.55)' },
});
