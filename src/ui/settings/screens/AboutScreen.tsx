import { useRouter, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { font } from '@/theme/fonts';

import { colors, space } from '../../tokens';
import { appVersion } from '../about/version';
import { SettingsPage } from '../SettingsPage';
import { Blank, Card, Fact, Job, scrapText } from '../pieces';

export function AboutScreen() {
  const router = useRouter();
  const go = (path: string) => router.push(path as Href);
  return (
    <SettingsPage
      title="About"
      left={
        <>
          <Card tilt={-0.5}>
            <Text style={styles.name}>Bucket List</Text>
            <View style={styles.red} />
            <Text style={scrapText.body}>
              For the things you have done and the things you mean to. Every list looks like what it is about: films are
              tickets, pubs are beer mats, swims are vials of water. Turn any of them over and there is a plain list on
              the back.
            </Text>
            <View style={styles.facts}>
              <Fact label="Version">{appVersion}</Fact>
              {flags.demoBackend ? (
                <Fact label="Preview">
                  <Text style={[scrapText.body, styles.said]}>
                    It all runs on this device, with no server. The other people in it are invented, and no email is ever sent.
                  </Text>
                </Fact>
              ) : null}
              <Fact label="Contact" last>
                <Blank>[CONTACT EMAIL], still to be supplied</Blank>
              </Fact>
            </View>
          </Card>
        </>
      }
      right={
        <Card title="Small print">
          <Job label="Terms" line="A draft for now, with its gaps showing." onPress={() => go('/settings/terms')} />
          <Job
            label="Privacy policy"
            line="What is known about you, why, and what you can do about it. Also a draft."
            onPress={() => go('/settings/privacy-policy')}
          />
          <Job
            label="Where the lists come from"
            line="The sources of the ready-made lists, their licences and when each was fetched."
            onPress={() => go('/settings/sources')}
          />
          <Job
            label="Open-source software"
            line="The work of other people that this app is built from."
            last
            onPress={() => go('/settings/licences')}
          />
        </Card>
      }
    />
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: font.inter.bold, fontSize: 32, lineHeight: 40, letterSpacing: -1, color: colors.ink },
  red: { height: 2, backgroundColor: colors.margin, marginHorizontal: -space.lg, marginTop: space.sm, marginBottom: space.md },
  facts: { marginTop: space.md },
  said: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
});
