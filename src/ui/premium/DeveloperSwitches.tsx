import { Pressable, StyleSheet, Text, View } from 'react-native';

import { flags, type FlagName } from '@/config/flags';
import type { Tier } from '@/core/entitlements';
import { haptic } from '@/forms/shared/haptics';
import { useEntitlements } from '@/state/entitlements';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { MEMBERSHIP } from './copy';
import { PencilTick } from './drawings';

const FLAGS: Record<FlagName, { name: string; does: string }> = {
  ads: {
    name: 'Ads',
    does: 'Shows the app’s own notices in Discover and at the end of the friends feed. Real adverts need more work first: see src/services/ads/README.md.',
  },
  purchases: {
    name: 'Purchases',
    does: 'Marks membership as on sale. There is no payment code yet, so leave this off.',
  },
  demoBackend: {
    name: 'Demo people',
    does: 'Runs accounts, friends and comments on this device with made-up people.',
  },
  demoHistory: {
    name: 'Example history',
    does: 'Counts what the example lists arrive with as the person’s own. Set by EXPO_PUBLIC_DEMO_HISTORY=1 when building, for review and filming.',
  },
  letterboxdFeed: {
    name: 'Keeping up with Letterboxd',
    does: 'Asks letterboxd.com for a member’s public diary when a films list is opened. Set by EXPO_PUBLIC_LETTERBOXD_FEED=1 when building.',
  },
  dueDates: {
    name: 'Due dates',
    does: 'Dates to do things by, finish-by dates, and the reminders and badges that go with them. Off, they are kept but not seen.',
  },
  realArtwork: {
    name: 'Real artwork',
    does: 'Posters, covers, badges and pub fronts, and looking things up while typing. Off, there are none anywhere.',
  },
};

const TIERS: { tier: Tier; name: string; line: string }[] = [
  { tier: 'free', name: 'Free', line: 'What everyone has today' },
  { tier: 'full-set', name: MEMBERSHIP, line: 'Everything unlocked' },
  { tier: 'for-two', name: `${MEMBERSHIP}, for two`, line: 'The same, with a second seat' },
];

/** For the developer page in settings: what was built in, and a tier to try on. */
export function DeveloperSwitches() {
  const tier = useEntitlements((state) => state.entitlements.tier);
  const hydrated = useEntitlements((state) => state.hydrated);
  return (
    <View>
      <Text style={styles.heading} accessibilityRole="header">
        Try a membership on
      </Text>
      <Text style={styles.note}>On this device only. Nothing is bought.</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Membership to preview">
        {TIERS.map((option, index) => {
          const chosen = option.tier === tier;
          return (
            <Pressable
              key={option.tier}
              accessibilityRole="radio"
              accessibilityLabel={`${option.name}. ${option.line}`}
              aria-disabled={!hydrated}
              aria-checked={chosen}
              disabled={!hydrated}
              onPress={() => {
                haptic.step();
                useEntitlements.getState().setPreview(option.tier);
              }}
              style={({ pressed }) => [styles.row, styles.tier, pressed && styles.pressed]}>
              <View style={styles.box}>
                <Sketch mark="box" seed={index + 2} color={colors.ink} />
                {chosen ? <PencilTick /> : null}
              </View>
              <View style={styles.words}>
                <Text style={styles.name}>{option.name}</Text>
                <Text style={styles.does}>{option.line}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.heading, styles.second]} accessibilityRole="header">
        Set when the app was built
      </Text>
      <Text style={styles.note}>To change one, edit src/config/flags.ts and rebuild.</Text>
      {(Object.keys(FLAGS) as FlagName[]).map((flag) => (
        <View key={flag} style={styles.row} accessible>
          <View style={styles.words}>
            <Text style={styles.name}>
              {FLAGS[flag].name}: {flags[flag] ? 'on' : 'off'}
            </Text>
            <Text style={styles.does}>{FLAGS[flag].does}</Text>
            <Text style={styles.code}>flags.{flag}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  second: { marginTop: space.xxl },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: 2, marginBottom: space.sm },
  row: {
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
    paddingVertical: space.md,
    minHeight: minTouch,
  },
  tier: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pressed: { backgroundColor: colors.paper },
  box: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 1 },
  name: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  does: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  code: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 18, color: colors.pencil, marginTop: 2 },
});
