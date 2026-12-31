import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { LICENCES, PACKAGES } from '../about/generated';
import { SettingsPage } from '../SettingsPage';
import { Card, scrapText } from '../pieces';

/** Everything the app is built from, with each author's own notice. */
export function LicencesScreen() {
  return (
    <SettingsPage
      title="Open-source software"
      parent="/settings/about"
      left={
        <Card title={`${PACKAGES.length} packages`}>
          <Text style={scrapText.body}>
            The ones this app uses directly, free to use because their authors said so. Press one for its notice.
          </Text>
          <View style={styles.list}>
            {PACKAGES.map((one) => (
              <Package key={one.name} {...one} />
            ))}
          </View>
        </Card>
      }
      right={
        <>
          {Object.entries(LICENCES).map(([name, text]) => (
            <Licence key={name} name={name} text={text} />
          ))}
        </>
      }
    />
  );
}

function Package({ name, version, licence, notices }: (typeof PACKAGES)[number]) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      aria-expanded={open}
      accessibilityLabel={`${name}, version ${version}, ${licence}`}
      onPress={() => {
        haptic.tap();
        setOpen(!open);
      }}
      style={styles.package}>
      <View style={styles.line}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.small}>
          {version} · {licence}
        </Text>
      </View>
      {open ? (
        <Text style={scrapText.quiet}>
          {notices.length > 0 ? notices.join('\n') : 'The package gives its licence but has no notice of its own.'}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Licence({ name, text }: { name: string; text: string }) {
  const [open, setOpen] = useState(false);
  // Hard line breaks inside a paragraph are the file's, not the licence's.
  const paragraphs = text.split(/\n\s*\n/).map((part) => part.replace(/\s*\n\s*/g, ' '));
  return (
    <Card title={`${name} licence`}>
      {open ? paragraphs.map((part, index) => <Text key={index} style={styles.legal}>{part}</Text>) : null}
      <TextButton
        label={open ? 'Fold it up' : 'Read it'}
        accessibilityLabel={open ? `Fold up the ${name} licence` : `Read the ${name} licence`}
        onPress={() => setOpen(!open)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.md },
  package: { minHeight: minTouch, justifyContent: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.rule },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: space.md },
  name: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  small: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: '#5F5A50' },
  legal: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 19, color: colors.ink, marginTop: space.sm },
});
