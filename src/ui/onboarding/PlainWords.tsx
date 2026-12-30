import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { font } from '@/theme/fonts';

import { colors } from '../tokens';

/** A small, quiet paragraph. */
export function Small({ children }: { children: ReactNode }) {
  return <Text style={styles.small}>{children}</Text>;
}

/** Words inside a paragraph that open one of the legal pages. */
export function PageLink({ to, children }: { to: 'terms' | 'privacy-policy'; children: string }) {
  const router = useRouter();
  return (
    <Text
      accessibilityRole="link"
      onPress={() => router.push(`/settings/${to}` as Href)}
      style={styles.link}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#5E594F' },
  link: { fontFamily: font.inter.semibold, color: colors.ink, textDecorationLine: 'underline' },
});
