import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { setName } from '@/ui/launcher/format';

import { haptic } from '../shared/haptics';
import { oneOf } from '../words';
import { slotRect, type Metrics } from './metrics';
import { C } from './palette';
import { Paper } from './Paper';
import { Slant } from './Slant';

/** An album nobody has printed anything in yet. */
export function BlankAlbum({ title, noun, metrics: m, onFlip }: { title: string; noun: string; metrics: Metrics; onFlip(): void }) {
  const slots = Array.from({ length: m.rows * m.columns }, (_, i) => slotRect(m, i, m.rows * m.columns));
  const name = setName(title, {
    width: (m.width - 80) / m.grown, height: m.grown > 1 ? 56 : undefined, ratio: 0.53, min: 18 / m.grown, max: 31, lines: 3,
  });
  const noteTop = m.gridTop + m.gridH / 2 - 100 * m.grown;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Paper width={m.width} height={m.height} number={1} />
      <Svg width={m.width} height={m.height} style={StyleSheet.absoluteFill}>
        {slots.map((slot, i) => (
          <Rect
            key={i}
            x={slot.x + 1}
            y={slot.y + 1}
            width={slot.w - 2}
            height={slot.h - 2}
            rx={4}
            fill="none"
            stroke={C.slotLine}
            strokeOpacity={0.5}
            strokeWidth={1.3}
            strokeDasharray="4.5 3.2"
          />
        ))}
      </Svg>
      <View style={[styles.heading, { top: m.top, height: 44 * m.grown }]}>
        <Slant size={name.size} numberOfLines={3} color={C.ink} accessibilityRole="header">
          {name.text}
        </Slant>
      </View>
      <View style={[styles.note, { top: noteTop, width: Math.min(268 * m.grown, m.width - 24) }]}>
        <Slant size={24} color={C.ink}>
          A brand new album
        </Slant>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.text}>{`Nothing printed in it yet. Turn it over and write in the first ${noun}.`}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptic.tap();
            onFlip();
          }}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.buttonText}>{`Turn over and add ${oneOf(noun)}`}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { position: 'absolute', left: 50, right: 54, justifyContent: 'center', alignItems: 'flex-start' },
  note: {
    position: 'absolute',
    alignSelf: 'center',
    padding: 20,
    alignItems: 'center',
    gap: 10,
    borderRadius: 5,
    backgroundColor: C.white,
    transform: [{ rotate: '-1.8deg' }],
    boxShadow: '0px 4px 12px rgba(40,30,10,0.32)',
  },
  text: { fontFamily: font.outfit.medium, fontSize: 14.5, lineHeight: 20, color: C.grey, textAlign: 'center' },
  button: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 5,
    justifyContent: 'center',
    backgroundColor: C.blue,
  },
  buttonText: {
    fontFamily: font.barlow.bold,
    fontSize: 16.5,
    letterSpacing: 0.4,
    color: C.white,
    textTransform: 'uppercase',
  },
});
