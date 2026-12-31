import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import { useCan, useEntitlements } from '@/state/entitlements';
import { useYearInReview } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';

import { useLayout } from '../layout';
import { useUpsell } from '../premium';
import { InkButton, PencilButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useBack } from '../social/bits';
import { colors, minTouch, space } from '../tokens';
import { YearCover } from './YearCover';
import { pagesFor } from './YearPages';
import { isFreeYear, yearAsText, yearFromAddress, yearsWithSomething } from './yearText';

const END_PAPER = '#DBE4CE';

/** The year in review: a book turned a page at a time. */
export function YearStory() {
  const { year: asked } = useLocalSearchParams<{ year?: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const known = useEntitlements((state) => state.hydrated);
  const pastYears = useCan('year.book');
  if (!hydrated || !known) return <View style={styles.fill} />;
  const year = yearFromAddress(asked, pastYears);
  return <Story key={year} year={year} />;
}

function Story({ year }: { year: number }) {
  const review = useYearInReview(year);
  const name = useSession((state) => state.profile?.displayName?.trim() ?? '');
  const close = useBack('/me');
  const insets = useSafeAreaInsets();
  const { width, height, size } = useLayout();
  const reduced = useReducedMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const pages = useMemo(() => pagesFor(review), [review]);
  const last = pages.length;
  const wide = size === 'regular';
  const pad = wide ? 56 : 22;
  const paperWidth = Math.min(width - pad * 2 - (wide ? 120 : 0), 760);
  const top = insets.top + 62;
  const foot = insets.bottom + 74;

  const turn = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(last, to));
      if (next === page) return;
      haptic.step();
      setPage(next);
      scroller.current?.scrollTo({ x: next * width, animated: !reduced });
    },
    [last, page, reduced, width],
  );
  useEffect(() => {
    // Turning the device keeps the place. A turn of the page scrolls for itself.
    scroller.current?.scrollTo({ x: page * width, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') turn(page + 1);
      if (event.key === 'ArrowLeft') turn(page - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, turn]);

  const sheet = (index: number, key: string, paper: string, children: ReactNode) => (
    <View
      key={key}
      style={{ width, height, backgroundColor: paper }}
      aria-hidden={index !== page}
      accessibilityElementsHidden={index !== page}
      importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}>
      <Grain opacity={0.16} frequency={0.55} blendMode="srcOver" style={styles.grain} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: height, paddingTop: top, paddingBottom: foot, alignItems: 'center' }}>
        <View style={{ width: paperWidth, flexGrow: 1 }}>
          <Written on={index === page}>{children}</Written>
        </View>
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.fill, { backgroundColor: pages[page]?.paper ?? END_PAPER }]}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => {
          const { x } = nativeEvent.contentOffset;
          const at = Math.round(x / width);
          // While a turn is under way the nearest page is still the old one.
          if (at !== page && Math.abs(x - at * width) < 2) setPage(at);
        }}>
        {pages.map(({ id, Page, paper }, index) =>
          sheet(index, id, paper, <Page review={review} width={paperWidth} height={height - top - foot} name={name} />),
        )}
        {sheet(last, 'end', END_PAPER, <Ending year={year} text={yearAsText(review)} total={review.total} width={paperWidth} />)}
      </ScrollView>

      <View style={[styles.bar, { top: insets.top + 8, left: insets.left + 14, right: insets.right + 14 }]}>
        <View style={styles.tabs} accessible accessibilityRole="progressbar" accessibilityLabel={`Page ${page + 1} of ${last + 1}, ${pages[page]?.label ?? 'The end'}`}>
          {Array.from({ length: last + 1 }, (_, index) => (
            <View key={index} style={[styles.tab, { backgroundColor: index < page ? 'rgba(27,27,27,0.55)' : index === page ? colors.ink : 'rgba(27,27,27,0.17)', height: index === page ? 7 : 4 }]} />
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the book"
          onPress={() => {
            haptic.tap();
            close();
          }}
          style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
          <Svg width={20} height={20}><Path d="M3 3Q9 9 17 17M17 3Q10 9 3 17" fill="none" stroke={colors.ink} strokeWidth={2.2} strokeLinecap="round" /></Svg>
        </Pressable>
      </View>

      <View pointerEvents="box-none" style={[styles.turns, { bottom: insets.bottom + 14, left: insets.left + pad, right: insets.right + pad }]}>
        <Turn back label="Page before" hidden={page === 0} onPress={() => turn(page - 1)} />
        <Turn label="Next page" hidden={page === last} onPress={() => turn(page + 1)} />
      </View>
    </View>
  );
}

/** A page is written when it is first turned to, and stays written. */
function Written({ on, children }: { on: boolean; children: ReactNode }) {
  const [seen, setSeen] = useState(on);
  if (on && !seen) setSeen(true);
  return seen || on ? children : null;
}

function Turn({ back = false, label, hidden, onPress }: { back?: boolean; label: string; hidden: boolean; onPress: () => void }) {
  if (hidden) return <View />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.turn, { opacity: pressed ? 0.55 : 1 }]}>
      <Sketch mark="ring" color={colors.ink} strokeWidth={1.7} seed={back ? 3 : 8} />
      <Svg width={24} height={18} style={back ? { transform: [{ scaleX: -1 }] } : undefined}>
        <Path d="M2 9.4Q12 8 21 9.2M14 2L21.6 9.2L13.4 16.2" fill="none" stroke={colors.ink} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

function Ending({ year, text, total, width }: { year: number; text: string; total: number; width: number }) {
  const router = useRouter();
  const { check, slip } = useUpsell();
  const [said, setSaid] = useState('');
  const years = useMemo(() => [...new Set([new Date().getFullYear(), ...yearsWithSomething()])].slice(0, 12), []);

  const share = async () => {
    setSaid('');
    try {
      await Share.share({ message: text });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (error instanceof Error && error.name === 'AbortError') return;
      if (Platform.OS !== 'web') {
        setSaid('That couldn’t be shared just now.');
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        setSaid('Copied. Paste it wherever you like.');
      } catch {
        setSaid('This browser won’t let it be copied.');
      }
    }
  };

  return (
    <View style={styles.ending}>
      <Text style={styles.endTitle} accessibilityRole="header">{total === 0 ? 'The rest is up to you' : `That was ${year}`}</Text>
      <Text style={styles.endText}>{total === 0 ? 'Come back when there is something in it.' : 'Send it to anyone you like. Your notes stay out of it.'}</Text>
      <View style={styles.endButtons}>
        {total > 0 ? <InkButton label="Share it" onPress={share} style={styles.endButton} /> : null}
        <PencilButton
          label="Open the year book"
          onPress={() => {
            if (check('year.book')) router.push(`/me/book?year=${year}` as Href);
          }}
          style={styles.endButton}
        />
      </View>
      {said ? <LiveText style={styles.said}>{said}</LiveText> : null}
      {years.length > 1 ? (
        <>
          <Text style={styles.shelfTitle}>Other years</Text>
          <View style={styles.shelf}>
            {years.filter((one) => one !== year).map((one) => (
              <Pressable
                key={one}
                accessibilityRole="button"
                accessibilityLabel={`Open ${one}`}
                onPress={() => {
                  haptic.tap();
                  if (isFreeYear(one) || check('year.book', { title: `Go back to ${one}` })) router.setParams({ year: String(one) });
                }}
                style={({ pressed }) => ({ transform: [{ translateY: pressed ? 3 : 0 }] })}>
                <YearCover year={one} width={Math.min(76, (width - 48) / 4)} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {slip}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#C9D9B6' },
  grain: { opacity: 0.5 },
  bar: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tabs: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, height: minTouch },
  tab: { flex: 1, borderRadius: 1 },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  turns: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  turn: { width: 58, height: 48, alignItems: 'center', justifyContent: 'center' },
  ending: { flexGrow: 1, justifyContent: 'center' },
  endTitle: { fontFamily: font.inter.bold, fontSize: 38, lineHeight: 43, letterSpacing: -1.2, color: colors.ink },
  endText: { fontFamily: font.inter.regular, fontSize: 17, lineHeight: 25, color: '#3E463A', marginTop: space.sm },
  endButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xl },
  endButton: { flexGrow: 1, maxWidth: 320 },
  said: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: space.md },
  shelfTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink, marginTop: 34, marginBottom: space.md },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, borderBottomWidth: 7, borderBottomColor: '#8A5C33', paddingBottom: 1 },
});
