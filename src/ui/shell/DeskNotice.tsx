import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DeskPaper } from '../launcher/DeskPaper';
import { InkButton } from '../sketch/buttons';
import { colors, space } from '../tokens';

/** A whole page that has only one thing to say, and one way on. */
export function DeskNotice({ mark, title, text, action, onPress, children }: {
  /** What is scribbled on the card. */
  mark: 'question' | 'blot';
  title: string;
  text: string;
  action: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={styles.desk}>
      <DeskPaper />
      <ScrollView style={styles.fill} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      {/* In a View, or a browser paints it under the desk. */}
      <View aria-hidden>
        <Svg width={220} height={150} viewBox="0 0 220 150">
          <Path d="M22 22L186 12L196 122L30 134Z" fill="#3C2814" opacity={0.14} transform="translate(4 8)" />
          <Path d="M22 22L186 12L196 122L30 134Z" fill={colors.card} />
          <Path d="M24 48L188 38" stroke={colors.margin} strokeWidth={2} />
          <Path d="M40 70L116 65M42 90L96 87" stroke={colors.rule} strokeWidth={2} />
          {mark === 'question' ? (
            <Path
              d="M138 64Q140 50 153 52Q166 55 161 68Q158 76 151 80L151 88M151.5 99L151.6 99"
              fill="none"
              stroke={colors.ink}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <Path
              d="M148 58Q160 50 168 62Q180 66 172 78Q174 92 160 90Q150 100 143 89Q128 88 134 75Q130 62 148 58ZM183 94A3.5 3.5 0 1 0 183.1 94ZM126 98A2.5 2.5 0 1 0 126.1 98ZM178 52A2 2 0 1 0 178.1 52Z"
              fill="#263A5E"
            />
          )}
        </Svg>
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      <InkButton label={action} onPress={onPress} style={styles.button} />
      {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  title: {
    fontFamily: font.inter.bold,
    fontSize: 26,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: colors.ink,
    marginTop: space.lg,
    textAlign: 'center',
  },
  text: {
    fontFamily: font.inter.medium,
    fontSize: 16,
    lineHeight: 24,
    color: colors.pencil,
    textAlign: 'center',
    maxWidth: 380,
    marginTop: space.sm,
    marginBottom: space.xl,
  },
  button: { width: '100%', maxWidth: 320 },
});
