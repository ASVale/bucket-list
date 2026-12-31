import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dateIn, everythingDone, memoriesFor, type CalendarDate, type Memory, type MemoryLists } from '@/core';
import { useMyTrackers } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

import { HAND_ROOM } from '../launcher/format';
import { useLayout } from '../layout';
import { useLarger } from '../shell/larger';
import { useContentWidth } from '../shell/room';
import { useCloseSheet } from '../sheets/Sheet';
import { BackButton } from '../together/BackBar';
import { colors } from '../tokens';
import { album, dayWords } from './album';
import { Leaf } from './Leaf';
import { MonthPages, Quiet } from './MonthPages';
import { Corners } from './Mounted';
import { Picture } from './Picture';
import { BucketLoad } from '../brand/BucketLoad';

const BINDING = 30;

/** The album: this week in other years, and any month of them. */
export function MemoriesPage() {
  const insets = useSafeAreaInsets();
  const { size, height } = useLayout();
  const width = useContentWidth();
  const { big } = useLarger();
  const leave = useCloseSheet(undefined);
  const today = useToday();
  const hand = useFontsReady(['Caveat_700Bold']);
  const hydrated = useStore((state) => state.hydrated);
  const trackers = useMyTrackers(useStore((state) => state.trackers));
  const collections = useStore((state) => state.lists);
  const lists = useMemo<MemoryLists>(() => ({ trackers, collections }), [trackers, collections]);
  const near = useMemo(() => memoriesFor(lists, today).filter(({ closeness }) => closeness !== 'month'), [lists, today]);
  const oldest = useMemo(() => everythingDone(lists).some(({ on }) => on.slice(0, 4) < today.slice(0, 4)), [lists, today]);

  const regular = size === 'regular';
  // On its side an iPad has the album open at two pages.
  const spread = regular && width > height && width >= 900;
  const leafWidth = spread ? Math.min(width - 72, 1240) / 2 : regular ? Math.min(width - 64, 860) : width;
  const side = regular ? 44 : 20;
  const inside = leafWidth - side * 2 - (spread ? 0 : regular ? BINDING : 0);

  const back = <BackButton label="Close the album" onPress={leave} color={album.pencil} style={styles.back} />;
  const heading = (
    <View style={styles.head}>
      {back}
      <Text style={[styles.title, regular && styles.titleLarge]} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
        On this day
      </Text>
      <Text style={styles.date} maxFontSizeMultiplier={PLAIN}>
        {dayWords(today).replace(/ \d{4}$/, '')}, and the days around it
      </Text>
    </View>
  );
  const ready = hydrated && hand;

  let pages;
  if (!ready) pages = <Leaf style={regular ? [styles.leaf, { width: spread ? leafWidth * 2 : leafWidth }] : styles.fill}><BucketLoad label="Finding what happened on this day" quiet size={112} style={styles.fill} /></Leaf>;
  else if (!oldest) {
    pages = (
      <Leaf style={regular ? [styles.leaf, { width: spread ? leafWidth * 2 : leafWidth }] : styles.fill} holes={regular ? BINDING : undefined}>
        <ScrollView contentContainerStyle={[styles.newContent, { padding: side, paddingTop: regular ? 36 : insets.top + 4 }]}>
          <View style={styles.newBack}>{back}</View>
          <Unfilled />
        </ScrollView>
      </Leaf>
    );
  } else {
    const week = <Week memories={near} width={inside} columns={spread || !regular || big ? 1 : 2} />;
    const month = (
      <MonthPages lists={lists} today={today} width={inside} columns={regular && !spread ? (big ? 2 : 3) : inside < 300 || big ? 1 : 2} />
    );
    pages = spread ? (
      <View style={styles.spread}>
        <Leaf style={[styles.leaf, { width: leafWidth }]}>
          <ScrollView contentContainerStyle={{ padding: side, paddingTop: 36 }}>
            {heading}
            {week}
          </ScrollView>
          <View pointerEvents="none" style={[styles.gutter, { right: 0, transform: [{ scaleX: -1 }] }]} />
        </Leaf>
        <Leaf style={[styles.leaf, { width: leafWidth }]}>
          <ScrollView contentContainerStyle={{ padding: side, paddingTop: 36 }}>{month}</ScrollView>
          <View pointerEvents="none" style={[styles.gutter, { left: 0 }]} />
        </Leaf>
      </View>
    ) : (
      <Leaf style={regular ? [styles.leaf, { width: leafWidth, paddingLeft: BINDING }] : styles.fill} holes={regular ? BINDING : undefined}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: side,
            paddingTop: regular ? 36 : insets.top + 4,
            paddingBottom: insets.bottom + 48,
          }}>
          {heading}
          {week}
          <View style={styles.tear} />
          {month}
        </ScrollView>
      </Leaf>
    );
  }

  return (
    <View
      style={[
        styles.page,
        regular && { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28, alignItems: 'center' },
      ]}>
      <StatusBar style={regular ? 'dark' : 'light'} />
      {pages}
    </View>
  );
}

/** Ticking off fifty things in one evening should not bury the rest of the album. */
const FIRST = 8;

function Week({ memories, width, columns }: { memories: Memory[]; width: number; columns: number }) {
  const [all, setAll] = useState(false);
  if (memories.length === 0) {
    return (
      <View style={styles.none}>
        <View style={styles.gap}>
          <Corners width={170} height={118} />
        </View>
        <Text style={styles.noneText} maxFontSizeMultiplier={PLAIN}>
          Nothing this week in earlier years. Some weeks are like that.
        </Text>
      </View>
    );
  }
  const alone = memories.length === 1 || columns === 1;
  const cell = alone ? Math.min(width, 380) : Math.floor((width - 28) / 2);
  return (
    <>
    <View style={[styles.week, alone && styles.stacked]}>
      {(all ? memories : memories.slice(0, FIRST)).map((memory, index) => (
        <Picture key={memory.key} memory={memory} width={cell} index={index} saysWhen />
      ))}
    </View>
    {!all && memories.length > FIRST ? (
      <Quiet label={`Show the other ${memories.length - FIRST}`} onPress={() => setAll(true)} />
    ) : null}
    </>
  );
}

/** Nobody has a last year yet on their first day. */
function Unfilled() {
  return (
    <View style={styles.unfilled}>
      <View style={styles.gaps}>
        <View style={[styles.gap, { transform: [{ rotate: '-3deg' }] }]}>
          <Corners width={170} height={118} />
        </View>
        <View style={[styles.gapSmall, { transform: [{ rotate: '4deg' }] }]}>
          <Corners width={112} height={112} />
        </View>
      </View>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
        The album is empty
      </Text>
      <Text style={styles.noneText} maxFontSizeMultiplier={PLAIN}>
        What you tick off is kept with its date. A year from now it turns up here, and with your lists, with whatever you wrote about it.
      </Text>
    </View>
  );
}

function useToday(): CalendarDate {
  const [today, setToday] = useState(() => dateIn(new Date()));
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => state === 'active' && setToday(dateIn(new Date())));
    return () => app.remove();
  }, []);
  return today;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  leaf: { flex: 1, borderRadius: 3, overflow: 'hidden', boxShadow: '1px 5px 16px rgba(40,34,20,0.24)' },
  spread: { flex: 1, flexDirection: 'row' },
  gutter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 40,
    boxShadow: 'inset 26px 0px 22px -18px rgba(0,0,0,0.75)',
  },
  head: { marginBottom: 20 },
  back: { marginLeft: -12 },
  title: { fontFamily: font.caveat.bold, fontSize: 44, lineHeight: 50, color: album.pencil, paddingRight: HAND_ROOM },
  titleLarge: { fontSize: 58, lineHeight: 64 },
  date: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 22, color: album.soft },
  week: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 28 },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'center', gap: 36 },
  tear: { height: 1, backgroundColor: album.line, marginTop: 38, marginBottom: 22 },
  none: { alignItems: 'center', gap: 18, paddingVertical: 20 },
  gap: { width: 170, height: 118 },
  gapSmall: { width: 112, height: 112 },
  gaps: { flexDirection: 'row', alignItems: 'center', gap: 26, marginBottom: 14, transform: [{ scale: 0.92 }] },
  noneText: { maxWidth: 330, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: album.pencil, textAlign: 'center' },
  newContent: { flexGrow: 1 },
  newBack: { alignSelf: 'flex-start' },
  unfilled: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 60 },
});
