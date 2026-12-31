import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PRIVACY_NOTICE_VERSION } from '@/core';
import type { BackendError } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { PaperClip, Scrap, scrapText } from '../listsettings/scraps';
import { useTabBarHeight } from '../shell/TabBar';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { ProblemLine } from '../social/bits';
import { colors, space } from '../tokens';
import { noticeWords } from './words';

/** Blue-black, as an office date stamp prints. */
const STAMP = '#2F4C7D';

/**
 * A slip left on the desk, clipped and date-stamped. Everything round it still
 * works: there is no veil, and it can be put aside until the next time.
 */
export function NoticeNote({ overTabs, onAside }: {
  /** The phone's tab bar is showing, and must stay clear. */
  overTabs: boolean;
  onAside: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, width, height } = useLayout();
  const { large } = useWordSize();
  const tabBar = useTabBarHeight();
  const reduced = useReducedMotion();
  const [error, setError] = useState<BackendError | null>(null);
  const [saving, setSaving] = useState(false);
  const { title, text, stamp } = noticeWords(PRIVACY_NOTICE_VERSION, new Date());

  const live = useLive(`${title}. ${text}`);

  const seen = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    // When it is recorded this note goes, because the session says so.
    const result = await useSession.getState().acknowledgeNotice();
    if (!result.ok) {
      setError(result.error);
      setSaving(false);
    }
  };

  const regular = size === 'regular';
  const noteWidth = Math.min(width - 28, 420);
  const bottom = insets.bottom + (regular ? space.xl : overTabs ? tabBar + space.sm : space.lg);
  const words = (
    <>
      <View style={[styles.head, large && styles.wrap]}>
        <Text style={[styles.title, large && styles.beside]} role="heading" maxFontSizeMultiplier={PLAIN}>{title}</Text>
        {stamp ? (
          <View style={styles.stamp} aria-hidden>
            <Sketch mark="box" color={STAMP} strokeWidth={1.8} seed={5} />
            <Text style={styles.stampText} maxFontSizeMultiplier={PLAIN}>{stamp}</Text>
          </View>
        ) : null}
      </View>
      <Text style={scrapText.body} maxFontSizeMultiplier={PLAIN}>{text}</Text>
      <View style={styles.row}>
        <PencilButton
          label="I’ve seen it"
          accessibilityLabel="I’ve seen the new privacy notice"
          onPress={() => void seen()}
          style={styles.button}
        />
        <InkButton
          label="Read it"
          accessibilityLabel="Read the new privacy notice"
          onPress={() => router.push('/settings/privacy-policy')}
          style={styles.button}
        />
      </View>
      <ProblemLine error={error} />
      <View style={styles.foot}>
        <View style={styles.refuse}>
          <Text style={scrapText.quiet} maxFontSizeMultiplier={PLAIN}>Don’t accept it?</Text>
          <TextButton label="Delete my account" destructive onPress={() => router.push('/settings/delete-account')} />
        </View>
        <TextButton
          label="Not now"
          accessibilityLabel="Not now. Show me this next time"
          onPress={onAside}
        />
      </View>
    </>
  );
  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(180) : SlideInDown.duration(340)}
      role="region"
      aria-label="A note about your privacy"
      {...live}
      style={[styles.place, { width: noteWidth, bottom }, regular ? { right: insets.right + space.xl } : { left: (width - noteWidth) / 2 }]}>
      <Scrap tilt={regular ? 0.9 : -0.6} style={styles.note}>
        <PaperClip left={20} />
        {large ? (
          // In big words it can be taller than the screen.
          <ScrollView style={[styles.long, { maxHeight: height - insets.top - bottom - 90 }]} contentContainerStyle={styles.longInner} bounces={false}>
            {words}
          </ScrollView>
        ) : (
          words
        )}
      </Scrap>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  note: { paddingTop: 40, paddingBottom: space.xs, boxShadow: '3px 9px 22px rgba(40,28,10,0.38)' },
  // The stamp stands a little above the first line.
  long: { flexGrow: 0, marginTop: -10 },
  longInner: { paddingTop: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: 6 },
  wrap: { flexWrap: 'wrap', rowGap: 14 },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
  title: { flex: 1, fontFamily: font.inter.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.4, color: colors.ink },
  stamp: { paddingHorizontal: 9, paddingVertical: 6, marginTop: -10, transform: [{ rotate: '5deg' }], opacity: 0.85 },
  stampText: { fontFamily: font.mono.bold, fontSize: 13, lineHeight: 17, letterSpacing: 0.6, color: STAMP },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  button: { flexGrow: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, marginTop: space.xs },
  refuse: { maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
});
