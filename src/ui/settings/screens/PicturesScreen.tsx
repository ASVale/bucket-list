import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { countOf, ownPicturesOf, PICTURE_LIMITS, toViews, type CollectionId, type ItemPicture, type ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { eraseAllPictures, picturesKept, type Usage } from '@/services/pictures';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { Print } from '../../pictures/Print';
import { openOnList } from '../../shell/openOnList';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { TextButton } from '../../sketch/buttons';
import { capital } from '../../together/words';
import { colors, space } from '../../tokens';
import { sizeOf } from '../data/copyOfData';
import { SettingsPage } from '../SettingsPage';
import { Card, Fact, Job, Outcome, scrapText, Toggle } from '../pieces';

/** Shown at once; the rest are asked for. Each is a picture to read from the device. */
const PAGE = 24;

interface Held {
  listId: CollectionId;
  listTitle: string;
  item: ItemView;
  picture: ItemPicture;
}

/** Every picture the person has given to something, later visits included, the latest first. */
function useHeld(): Held[] {
  const lists = useStore((state) => state.lists);
  const trackers = useStore((state) => state.trackers);
  return useMemo(
    () =>
      Object.values(lists)
        .flatMap((list) => {
          const tracker = trackers[list.id];
          // Most lists have none, and are not worth laying out to find that.
          if (!tracker || !Object.values(tracker.entries).some((entry) => ownPicturesOf(entry).length > 0)) return [];
          return toViews(list, tracker).flatMap((item) =>
            ownPicturesOf(tracker.entries[item.id]).map((picture) => ({ listId: list.id, listTitle: list.title, item, picture })),
          );
        })
        .sort((a, b) => (b.picture.addedAt ?? '').localeCompare(a.picture.addedAt ?? '')),
    [lists, trackers],
  );
}

export function PicturesScreen() {
  const held = useHeld();
  const offer = useSettings((state) => state.offerPictures);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let live = true;
    picturesKept().then((now) => live && setUsage(now), () => {});
    return () => {
      live = false;
    };
  }, [held]);

  return (
    <SettingsPage
      title="Your pictures"
      parent="/settings/privacy"
      left={
        <Card title={held.length === 0 ? 'None yet' : capital(countOf(held.length, 'picture'))}>
          <Text style={scrapText.body}>
            {held.length === 0
              ? 'Open anything on a list and choose “Give it a picture”. A pub’s sign is printed on its beer mat, a ground goes on its sticker, a finished dish on its recipe.'
              : 'Tap one to open its card.'}
          </Text>
          <Text style={[scrapText.quiet, styles.gap]}>The drawings on the example lists came with the app. They are not yours, so they are not counted here.</Text>
          {held.length > 0 ? (
            <View style={styles.prints}>
              {held.slice(0, shown).map(({ listId, listTitle, item, picture }, index) => (
                <Print
                  key={`${listId}/${item.id}/${picture.id}`}
                  picture={picture}
                  size={86}
                  caption={item.title}
                  tilt={[-2, 1.4, -0.8, 2.1][index % 4]!}
                  label={`Picture of ${item.title}, on ${listTitle}. Opens its card`}
                  onPress={() => openOnList(listId, item.id)}
                />
              ))}
            </View>
          ) : null}
          {held.length > shown ? <TextButton label={`Show ${Math.min(PAGE, held.length - shown)} more`} onPress={() => setShown(shown + PAGE)} /> : null}
        </Card>
      }
      right={
        <>
          <Card title="Room they take">
            <Fact label="On this device">
              <Text style={styles.figure}>{usage ? sizeOf(usage.bytes) : 'Counting…'}</Text>
            </Fact>
            <Fact label="Room for" last>
              <Text style={[scrapText.body, styles.said]}>
                {PICTURE_LIMITS.pictures} pictures, or {sizeOf(PICTURE_LIMITS.total).replace('.0', '')}, whichever comes first.
              </Text>
            </Fact>
          </Card>
          <Card title="When you tick something off" tilt={0.4}>
            <Toggle
              label="Suggest a picture"
              line="One line on the card that comes up, such as “Snap the sign”. Once for each thing, and never in the way."
              on={offer}
              onChange={(on) => useSettings.getState().setOfferPictures(on)}
            />
          </Card>
          <Card title="Where they are">
            <Text style={scrapText.body}>
              Only on this device. They are not published with a list, sent with a link, or shown to a group, and nothing is
              uploaded. Where and when each was taken is removed before it is kept.
            </Text>
            <Text style={[scrapText.body, styles.gap]}>
              An iPhone’s own backup may include them; Android’s does not. A copy of your data has them in it.
            </Text>
            <RemoveAll count={held.length} />
          </Card>
        </>
      }
    />
  );
}

function RemoveAll({ count }: { count: number }) {
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState<{ tone: 'good' | 'problem'; text: string } | null>(null);
  const remove = async () => {
    setAsking(false);
    haptic.warned();
    useStore.getState().removeAllPictures();
    try {
      await eraseAllPictures();
      setSaid({ tone: 'good', text: 'All gone. Everything on your lists is still there.' });
    } catch {
      setSaid({ tone: 'problem', text: 'They are off your lists, but some could not be deleted. The app tries again when it is next opened.' });
    }
  };
  return (
    <View style={styles.gap}>
      {asking ? (
        <ConfirmSlip
          question={`Remove ${count === 1 ? 'the picture' : `all ${count} pictures`}?`}
          consequence="They are deleted from this device and cannot be brought back. The things they are of stay on your lists, with their ticks and notes."
          confirmLabel="Remove them"
          cancelLabel="Keep them"
          onCancel={() => setAsking(false)}
          onConfirm={() => void remove()}
        />
      ) : count > 0 ? (
        <Job label="Remove all pictures" line="You will be asked first." destructive last onPress={() => setAsking(true)} />
      ) : null}
      <Outcome tone={said?.tone ?? 'good'}>{said?.text ?? null}</Outcome>
    </View>
  );
}

const styles = StyleSheet.create({
  prints: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.lg, marginBottom: space.sm },
  figure: { fontFamily: font.mono.bold, fontSize: 20, lineHeight: 26, color: colors.ink },
  said: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
  gap: { marginTop: space.md },
});
