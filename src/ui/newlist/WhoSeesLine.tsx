import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import type { OwnVisibility } from '../listsettings/words';
import { TextButton } from '../sketch/buttons';
import { useCanMeet } from '../social/Guest';
import { colors, space } from '../tokens';
import { useDraft } from './draft';
import { WhoSees } from './WhoSees';

const SAID: Record<OwnVisibility, string> = {
  public: 'Everyone can see it',
  friends: 'Friends can see it',
  groups: 'Only your groups can see it',
  private: 'Only you can see it',
};

/**
 * Who will see the list being made, in the line over the button that makes it: a list
 * starts as everybody's to see, so nobody may make one without having been told.
 * Without an account nobody else can see any of it, and there is nothing to say.
 */
export function WhoSeesLine() {
  const can = useCanMeet();
  const visibility = useDraft((state) => state.visibility);
  const [choosing, setChoosing] = useState(false);
  if (!can) return null;
  if (choosing) return <WhoSees onDone={() => setChoosing(false)} />;
  return (
    <View style={styles.line}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.said}>{SAID[visibility]}</Text>
      <TextButton label="Change" accessibilityLabel={`${SAID[visibility]}. Change who can see it`} onPress={() => setChoosing(true)} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  said: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.ink },
});
