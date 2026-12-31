import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { catalogue } from '@/forms/catalogue';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { InkButton } from '../sketch/buttons';
import { styleInfo } from '../styles/info';
import { MiniObject, objectFit } from '../styles/MiniObject';
import type { ListLook } from '../styles/previewData';
import { colors, space } from '../tokens';
import { scrapText } from './scraps';

/** How much of the object the pocket hides. */
const TUCKED = 26;
const PEAK = 24;

/** The library pocket inside the cover, with the list's own object in it. */
export function StylePocket({ look, onChange }: { look: ListLook; onChange: () => void }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { formId } = look.collection;
  const { width, height } = size;
  const fit = objectFit(formId, Math.max(60, width - 56), 150, 1.05);
  const flap = `M0 ${PEAK}H${width * 0.3}Q${width / 2} -${PEAK * 0.7} ${width * 0.7} ${PEAK}H${width}V${height}H0Z`;
  return (
    <View>
      <View style={[styles.card, { marginBottom: -(TUCKED + PEAK), minHeight: fit.height * fit.scale }]}>
        {width > 0 ? <MiniObject look={look} formId={formId} roomWidth={width - 56} roomHeight={150} maxScale={1.05} /> : null}
      </View>
      <View
        style={styles.pocket}
        onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
        {width > 0 ? (
          <View pointerEvents="none" style={styles.paper} aria-hidden>
            <Svg width={width} height={height + 6}>
              <Path d={flap} fill="#3C2814" opacity={0.25} x={1} y={4} />
              <Path d={flap} fill="#D3B27C" stroke="#B08E55" strokeWidth={1} />
              <Path d={`M12 ${PEAK + 14}V${height - 10}H${width - 12}V${PEAK + 14}`} fill="none" stroke="#9A7843" strokeWidth={1} strokeDasharray="5 4" />
            </Svg>
          </View>
        ) : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.name} accessibilityRole="header">
          {catalogue[formId].name}
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.quiet, styles.becomes]}>{styleInfo(formId).becomes}</Text>
        <InkButton label="Change style" onPress={onChange} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', justifyContent: 'flex-end' },
  pocket: { paddingTop: PEAK + 20, paddingHorizontal: 28, paddingBottom: 24, alignItems: 'center' },
  paper: { ...StyleSheet.absoluteFill },
  name: { textAlign: 'center', fontFamily: font.inter.bold, fontSize: 19, letterSpacing: -0.3, color: colors.ink },
  becomes: { textAlign: 'center', color: '#4A3A1D', marginTop: 2 },
  button: { alignSelf: 'stretch', marginTop: space.md },
});
