import { useNavigation, useRouter, useSegments } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';

import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { colors, minTouch, space } from '../tokens';
import { Menu, type MenuProps } from './Menu';
import { PaneProvider } from './SettingsPage';
import { pathOf, sectionOf } from './sections';

/**
 * Room for settings. On a wide window the menu stays on the left and the
 * part that was chosen fills the right. Otherwise it adds nothing, and the menu
 * is a page of its own.
 */
export function SettingsShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { size, width } = useLayout();
  // No menu for someone reading the terms before they have joined.
  const settled = useSession((state) => state.status === 'guest' || state.status === 'signed-in');
  const beside = settled && size === 'regular';
  const side = width >= 1100 ? 372 : 316;
  const page = (useSegments() as string[])[1];
  const pane = useMemo(() => ({ width: beside ? width - side : width, beside }), [beside, width, side]);
  return (
    <View style={styles.room}>
      {beside ? (
        <View key="menu" style={[styles.side, { width: side }]}>
          <MenuColumn
            width={side - 40}
            open={sectionOf(page)}
            onOpen={(section) => {
              // One part is swapped for another; membership is its own screen.
              if (section === 'membership') router.push(pathOf(section));
              else if (section !== page) router.replace(pathOf(section));
            }}
            // This layout's own place in the app, however many parts have been opened since.
            onLeave={() => (navigation.canGoBack() ? navigation.goBack() : router.replace('/'))}
          />
        </View>
      ) : null}
      <View key="page" style={styles.fill}>
        <PaneProvider value={pane}>{children}</PaneProvider>
      </View>
    </View>
  );
}

/** The heading, the way out, and the menu under them. */
export function MenuColumn({ onLeave, ...menu }: MenuProps & { onLeave: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        alignItems: 'center',
        paddingTop: insets.top + space.sm,
        paddingBottom: insets.bottom + space.xxxl,
      }}>
      <View style={[styles.head, { width: menu.width }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Leave settings"
          onPress={() => {
            haptic.tap();
            onLeave();
          }}
          style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}>
          <IconChevronLeft size={24} color={colors.ink} strokeWidth={2} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
          Settings
        </Text>
      </View>
      <Menu {...menu} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, flexDirection: 'row', backgroundColor: colors.paper },
  fill: { flex: 1, minWidth: 0 },
  side: { zIndex: 1, backgroundColor: colors.paper, borderRightWidth: 1, borderRightColor: colors.rule },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
  back: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  title: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.8, color: colors.ink },
});
