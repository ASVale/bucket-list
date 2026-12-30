import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Component, useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';

import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { DeskNotice } from './DeskNotice';
import { clearFirstPaint } from './firstPaint';

/** Shown in place of a page that broke. Says nothing technical in a release. */
export function Spilt({ error, onPress }: { error: Error; onPress: () => void }) {
  useEffect(() => {
    // It may have broken before the splash screen was put away.
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <DeskNotice
      mark="blot"
      title="Ink everywhere"
      text="Something went wrong with that page. What you have written is safe on this device."
      action="Back to my lists"
      onPress={onPress}>
      {__DEV__ ? (
        <Text style={styles.detail} numberOfLines={4}>
          {error.message}
        </Text>
      ) : null}
    </DeskNotice>
  );
}

/** The app's own front page, which is not the site's when it is served from a folder. */
const HOME = `${process.env.EXPO_BASE_URL ?? ''}/`;

/** Every catch that is showing the page above: one fault can break several. */
const caught = new Set<() => void>();
let leftAt = 0;
/** Broken again this soon after going home: only starting afresh will help. */
const AGAIN_MS = 10_000;

function leave() {
  const again = Date.now() - leftAt < AGAIN_MS;
  leftAt = Date.now();
  if (again && Platform.OS === 'web') {
    window.location.replace(HOME);
    return;
  }
  router.dismissTo('/');
  for (const clear of [...caught]) clear();
}

/**
 * Round every screen of the root navigator: one that breaks is replaced by the
 * page above and the rest of the app carries on underneath. Going home clears
 * them all, since home may have been broken by the same thing.
 */
export class ScreenCatch extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch() {
    caught.add(this.clear);
  }

  componentWillUnmount() {
    caught.delete(this.clear);
  }

  private clear = () => {
    caught.delete(this.clear);
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    return error ? <Spilt error={error} onPress={leave} /> : this.props.children;
  }
}

/**
 * The last resort, when the root layout itself broke. There is no navigator
 * left to go back with, so go home by address and draw everything again.
 */
export function RootSpilt({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const home = () => {
    if (Platform.OS === 'web') {
      window.location.replace(HOME);
      return;
    }
    router.replace('/');
    void retry();
  };
  useEffect(clearFirstPaint, []);
  return <Spilt error={error} onPress={home} />;
}

const styles = StyleSheet.create({
  detail: {
    fontFamily: font.mono.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.pencil,
    maxWidth: 420,
    marginTop: space.lg,
    textAlign: 'center',
  },
});
