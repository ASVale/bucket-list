import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toViews } from '@/core';
import { acceptDamage, flushSaves, goOnWithout } from '@/state/saving';
import { getCollection, useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { LiveText, useLive } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { saveAsSpreadsheet } from '../import/saveSheet';
import { useLayout } from '../layout';
import { PaperClip, Scrap, scrapText } from '../listsettings/scraps';
import { listPath, openOnList } from '../shell/openOnList';
import { useTabBarHeight } from '../shell/TabBar';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors, space } from '../tokens';
import { troubleWords, type Trouble } from './words';

const titleOf = (id: string) => getCollection(id)?.title;

/** A slip clipped to the desk. Everything round it still works. */
export function SavingNote({ trouble, overTabs, onAside }: {
  trouble: Trouble;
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
  const [trying, setTrying] = useState(false);
  const [told, setTold] = useState<string | null>(null);
  const { title, text } = troubleWords(trouble, titleOf);

  const live = useLive(`${title}. ${text}`, { how: 'assertive' });

  /** When it works the slip goes, because there is nothing to say any more. */
  const attempt = async (work: () => Promise<unknown> | void) => {
    if (trying) return;
    setTrying(true);
    setTold(null);
    await Promise.resolve(work()).catch(() => {});
    setTrying(false);
    setTold('That did not work. Nothing has been lost by trying.');
  };
  const copyOf = async (id: string) => {
    const { lists, trackers } = useStore.getState();
    const list = lists[id];
    const tracker = trackers[id];
    if (!list || !tracker) return;
    const handed = await saveAsSpreadsheet(list.title, toViews(list, tracker));
    if (handed === 'failed') setTold('The copy could not be made.');
    else setTold(handed === 'downloaded' ? 'Saved. Look in your downloads.' : 'Passed on.');
  };
  const pictures = <TextButton label="Look at the pictures" onPress={() => router.push('/settings/pictures')} />;
  const lists = <TextButton label="Look at the lists" onPress={() => router.push('/settings/lists')} />;
  const notNow = (label: string, says: string) => <PencilButton label={label} accessibilityLabel={says} onPress={onAside} style={styles.button} />;

  const [buttons, links] = ((): [React.ReactNode, React.ReactNode] => {
    switch (trouble.kind) {
      case 'refused':
        return [<InkButton key="ok" label="All right" onPress={onAside} style={styles.button} />, <>{pictures}{lists}</>];
      case 'over':
        return [<InkButton key="ok" label="All right" onPress={onAside} style={styles.button} />, trouble.why === 'lists' ? lists : null];
      case 'unsaved': {
        const id = trouble.ids.find((one) => getCollection(one));
        return [
          <>
            {id
              ? <PencilButton label="Save a copy" accessibilityLabel={`Save a copy of ${titleOf(id)} as a spreadsheet`} onPress={() => void copyOf(id)} style={styles.button} />
              : notNow('Not now', 'Not now. The last changes are not saved')}
            <InkButton label={trying ? 'Trying…' : 'Try again'} accessibilityLabel="Try to save again" onPress={() => void attempt(flushSaves)} style={styles.button} />
          </>,
          <>
            {id ? <TextButton label="The list’s settings" onPress={() => router.push(`${listPath(id)}/settings` as Href)} /> : lists}
            {trouble.full ? pictures : null}
            {id ? <TextButton label="Not now" accessibilityLabel="Not now. The last changes are not saved" onPress={onAside} /> : null}
          </>,
        ];
      }
      case 'unread':
        return [
          <>
            {notNow('Not now', 'Not now. Look at the examples')}
            <InkButton label={trying ? 'Trying…' : 'Try again'} accessibilityLabel="Try to open my lists again" onPress={() => void attempt(() => useStore.persist.rehydrate())} style={styles.button} />
          </>,
          <TextButton
            key="without"
            label="Open what can be read"
            accessibilityLabel="Open the lists that can be read, and keep the others to one side"
            onPress={() => void attempt(() => {
              goOnWithout();
              return useStore.persist.rehydrate();
            })}
          />,
        ];
      case 'damaged': {
        const { id } = trouble.damage;
        return [
          <>
            {id !== null && getCollection(id)
              ? <PencilButton label="Open it" accessibilityLabel={`Open ${titleOf(id)}`} onPress={() => openOnList(id)} style={styles.button} />
              : null}
            <InkButton label="Carry on" accessibilityLabel="Carry on with what is here, and let the damaged copy go" onPress={() => void acceptDamage(id)} style={styles.button} />
          </>,
          <TextButton key="later" label="Keep it for now" accessibilityLabel="Keep the damaged copy for now. Ask me next time" onPress={onAside} />,
        ];
      }
      case 'account':
        return [
          <>
            {notNow('Not now', 'Not now. Tell me next time')}
            <InkButton
              label={trouble.why === 'refused' ? 'See which' : 'What to do'}
              onPress={() => router.push(trouble.why === 'refused' || trouble.why === 'no-copy' ? '/settings/lists' : '/settings/account')}
              style={styles.button}
            />
          </>,
          trouble.why === 'no-copy' ? pictures : null,
        ];
      case 'low':
        return [
          <>
            {notNow('Not now', 'Not now. Tell me next time')}
            <InkButton label="Look at the pictures" onPress={() => router.push('/settings/pictures')} style={styles.button} />
          </>,
          <>{lists}<TextButton label="Keep a copy of it all" onPress={() => router.push('/settings/export')} /></>,
        ];
    }
  })();

  const regular = size === 'regular';
  const noteWidth = Math.min(width - 28, 420);
  const bottom = insets.bottom + (regular ? space.xl : overTabs ? tabBar + space.sm : space.lg);
  const words = (
    <>
      <View style={styles.head}>
        <Text style={styles.title} role="heading" maxFontSizeMultiplier={PLAIN}>{title}</Text>
        <View style={styles.mark} aria-hidden>
          <Sketch mark="ring" color={colors.margin} strokeWidth={2} seed={3} />
          <Text style={styles.markText} maxFontSizeMultiplier={1}>!</Text>
        </View>
      </View>
      <Text style={scrapText.body} maxFontSizeMultiplier={PLAIN}>{text}</Text>
      <View style={styles.row}>{buttons}</View>
      {told ? <LiveText style={[scrapText.quiet, styles.told]} maxFontSizeMultiplier={PLAIN}>{told}</LiveText> : null}
      <View style={styles.foot}>{links}</View>
    </>
  );
  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(180) : SlideInDown.duration(340)}
      role="region"
      aria-label="A note about saving your lists"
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
  // The ring stands a little above the first line.
  long: { flexGrow: 0, marginTop: -10 },
  longInner: { paddingTop: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: 6 },
  title: { flex: 1, fontFamily: font.inter.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.4, color: colors.ink },
  mark: { width: 34, height: 34, marginTop: -8, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '6deg' }] },
  markText: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 32, color: colors.margin },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  button: { flexGrow: 1 },
  told: { marginTop: space.sm },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.lg, marginTop: space.xs },
});
