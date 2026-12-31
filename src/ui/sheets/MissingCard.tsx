import { StyleSheet, Text } from 'react-native';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { InkButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { Entry, Sheet } from './Sheet';

/** What a sheet shows when it has nothing to show. */
export function MissingCard(props: { eyebrow: string; title: string; text: string; onClose: () => void }) {
  const { eyebrow, title, text, onClose } = props;
  return (
    <Sheet eyebrow={eyebrow} title={title} closeLabel="Close" onClose={onClose}>
      <Entry>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{text}</Text>
        <InkButton label="Go back" onPress={onClose} style={styles.button} />
      </Entry>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.ink },
  button: { marginTop: space.xl },
});
