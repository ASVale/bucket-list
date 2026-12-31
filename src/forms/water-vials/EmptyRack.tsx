import { Canvas, Rect, Shader } from '@shopify/react-native-skia';
import { PixelRatio, Pressable, StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { vialShader, woodShader } from './glass';
import type { Metrics } from './layout';
import { palette } from './palette';
import { vialUniforms } from './Vial';
import type { VialWords } from './wording';

const STILL = {
  pour: 0, solid: 0, cork: 0, corkY: 0, bubbles: 0, time: 0, slosh: 0, chop: 0, calm: 0, ground: 1, alpha: 1,
};

/** A rack with nothing in it yet: clean glass, a blank label, and the way to start. */
export function EmptyRack({ m, words, onFlip }: { m: Metrics; words: VialWords['empty']; onFlip: () => void }) {
  return (
    <View>
      <Canvas pointerEvents="none" style={{ width: m.width, height: m.canvasHeight }}>
        <Rect x={0} y={m.railTop} width={m.width} height={m.canvasHeight - m.railTop}>
          <Shader
            source={woodShader}
            uniforms={{
              uX: [m.left - 4, m.width - m.left + 4],
              uTop: m.railTop,
              uDepth: m.railDepth,
              uFront: m.railFront,
              uLeft: m.left,
              uPitch: m.pitch,
              uR: m.radius,
              uSeed: 3,
              uPx: 1 / PixelRatio.get(),
            }}
          />
        </Rect>
        {Array.from({ length: m.perShelf }, (_, column) => (
          <Rect
            key={column}
            x={0}
            y={0}
            width={m.pitch}
            height={m.canvasHeight}
            transform={[{ translateX: m.left + column * m.pitch }]}>
            <Shader
              source={vialShader}
              uniforms={vialUniforms(
                m,
                { id: '', rgb: [0, 0, 0], level: 0, seed: column / m.perShelf, filled: false },
                STILL,
              )}
            />
          </Rect>
        ))}
      </Canvas>
      <View style={styles.note}>
        <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={styles.heading}>
          {words.heading}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.body}>
          {words.body}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onFlip}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.75 }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.buttonText}>{words.add}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    alignSelf: 'center',
    width: '86%',
    maxWidth: 380,
    marginTop: 16,
    padding: 20,
    alignItems: 'center',
    backgroundColor: palette.paper,
    borderRadius: 3,
    transform: [{ rotate: '-0.7deg' }],
    boxShadow: '0px 0px 0px 0.5px rgba(120, 112, 86, 0.3), 1px 3px 7px rgba(23, 59, 68, 0.18)',
  },
  heading: { fontFamily: font.fraunces.semiboldItalic, fontSize: 22, color: palette.ink, textAlign: 'center' },
  body: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: palette.soft,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  button: {
    height: 48,
    paddingHorizontal: 26,
    borderRadius: 24,
    justifyContent: 'center',
    backgroundColor: palette.teal,
  },
  buttonText: { fontFamily: font.inter.semibold, fontSize: 15, color: '#fff' },
});
