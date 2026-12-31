import IconArrowDown from '@tabler/icons-react-native/IconArrowDown';
import IconArrowLeft from '@tabler/icons-react-native/IconArrowLeft';
import IconArrowRight from '@tabler/icons-react-native/IconArrowRight';
import IconArrowUp from '@tabler/icons-react-native/IconArrowUp';
import IconCamera from '@tabler/icons-react-native/IconCamera';
import IconPhoto from '@tabler/icons-react-native/IconPhoto';
import IconRotate2 from '@tabler/icons-react-native/IconRotate2';
import IconScissors from '@tabler/icons-react-native/IconScissors';
import IconX from '@tabler/icons-react-native/IconX';
import IconZoomIn from '@tabler/icons-react-native/IconZoomIn';
import IconZoomOut from '@tabler/icons-react-native/IconZoomOut';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { isExamplePicture, moveCrop, startCrop, TIGHTEST, visitsOf, zoomCrop, type ItemView, type PictureCrop, type Visit } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { hasCamera, openPhoneSettings } from '@/services/pictures';
import { getCollection, useStore } from '@/state/store';
import { useItem, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { MissingCard } from '../sheets/MissingCard';
import { useCloseSheet } from '../sheets/Sheet';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { ItemObject } from '../together/objects/ItemObject';
import { space } from '../tokens';
import { Art } from './Art';
import { MountedPhoto, MOUNTS } from './mounts';
import { bench as paint, cutPath, CuttingMat, Rule } from './paint';
import { HOLE, Stage } from './Stage';
import { TryOut, type Artwork } from './useArtwork';
import { usePictureJob, type PictureJob } from './usePictureJob';
import { cutShape, pictureWords, VISIT_WORDS, type CutShape } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';
import { BucketMark, BucketScreen } from '../brand/BucketLoad';

/** Give something a picture: choose it, cut it to shape, and see it printed before it is kept. */
export default function PictureScreen() {
  const { id, itemId, visit: visitId } = useLocalSearchParams<{ id: string; itemId: string; visit?: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const found = useItem(id, itemId);
  const close = useCloseSheet(getCollection(id) ? id : undefined);
  if (!hydrated) return <BucketScreen label="Fetching the picture" quiet dark style={styles.room} />;
  // A visit that has been taken off is not the thing itself: its picture must not be cut by mistake.
  const visit = visitId ? visitsOf(found?.list.tracker.entries[itemId]).find((one) => one.id === visitId) : undefined;
  if (!found || (visitId && !visit)) {
    return (
      <MissingCard
        eyebrow="Nothing filed here"
        title="This card is blank"
        text="There is nothing on this list by that name. It may have been taken off."
        onClose={close}
      />
    );
  }
  return <Bench key={visitId ?? found.item.id} list={found.list} item={found.item} visit={visit} onClose={close} />;
}

function Bench({ list, item, visit, onClose }: { list: ListState; item: ItemView; visit?: Visit; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height, size } = useLayout();
  const { collection } = list;
  const job = usePictureJob(collection.id, item, visit);
  const { bench, crop } = job;
  const shape = visit ? 'square' : cutShape(collection, item);
  const words = visit ? VISIT_WORDS : pictureWords(collection, item);
  const [asking, setAsking] = useState(false);

  // Side by side on an iPad on its side; one above the other everywhere else.
  const beside = size === 'regular' && width > height;
  const stage = Math.round(beside ? Math.min(width * 0.52, height - 170) : Math.min(width - 32, height * 0.46, 560));
  const saved = (visit ?? item).picture;
  const drawing = !!saved && isExamplePicture(saved.id);
  const same = bench?.kept && saved && saved.crop.x === crop.x && saved.crop.y === crop.y && saved.crop.side === crop.side;

  const table = (
    <View style={{ width: stage, alignSelf: 'center' }}>
      <Rule width={stage} />
      {bench ? (
        <Stage
          key={bench.uri}
          uri={bench.uri}
          width={bench.width}
          height={bench.height}
          crop={crop}
          shape={shape}
          foot={!visit && collection.formId === 'beer-mats'}
          stage={stage}
          label={`${bench.kept && drawing ? 'The' : 'Your'} picture of ${item.title}, under the cutter. Use the buttons to move it or bring it closer`}
          onCrop={job.setCrop}
        />
      ) : (
        <Waiting stage={stage} shape={shape} busy={!job.looked || job.busy === 'choosing'} />
      )}
    </View>
  );

  const side = (
    <View style={[styles.side, beside ? styles.sideBeside : { width: Math.min(width - 32, 560), alignSelf: 'center' }]}>
      {bench ? (
        <>
          <Tools crop={crop} picture={bench} onCrop={job.setCrop} />
          <Slip>
            <View style={styles.finished}>
              <Finished list={list} item={item} loose={!!visit} art={{ source: { uri: bench.uri }, cut: { width: bench.width, height: bench.height, crop } }} />
              <View style={styles.finishedWords}>
                <Text style={styles.slipTitle}>How it will look</Text>
                <Text style={styles.quiet}>Only what is inside the cutter is printed. All of the picture is kept, so you can move it later.</Text>
              </View>
            </View>
          </Slip>
          <Troubles job={job} />
          {asking ? (
            <ConfirmSlip
              question="Take the picture off?"
              consequence={`${drawing ? 'It is a drawing that came with the example, and cannot be put back on its own' : 'It is deleted from this device and cannot be brought back'}. ${visit ? 'The day and what you wrote stay' : `${item.title} stays on the list`}.`}
              confirmLabel="Take it off"
              cancelLabel="Keep it"
              onCancel={() => setAsking(false)}
              onConfirm={() => {
                setAsking(false);
                job.remove();
              }}
            />
          ) : (
            <Slip>
              <InkButton
                label={job.busy === 'keeping' ? 'Printing it…' : same ? 'Leave it as it is' : bench.kept ? 'Cut it again' : 'Cut it out and keep it'}
                icon={<IconScissors size={20} color="#FFFDF8" />}
                onPress={() => {
                  if (same) onClose();
                  else void job.keep().then((kept) => kept && onClose());
                }}
              />
              <View style={styles.row}>
                <TextButton label="Use a different picture" onPress={() => void job.get('library')} />
                {hasCamera() ? <TextButton label="Take one now" onPress={() => void job.get('camera')} /> : null}
                {saved ? <TextButton destructive label="Take it off" onPress={() => setAsking(true)} /> : null}
              </View>
            </Slip>
          )}
        </>
      ) : job.looked ? (
        <>
          <Slip>
            <Text style={styles.slipTitle}>{words.goes}</Text>
            <Text style={styles.quiet}>{words.hint}</Text>
            <View style={styles.choices}>
              {hasCamera() ? (
                <InkButton label="Take one now" icon={<IconCamera size={21} color="#FFFDF8" />} onPress={() => void job.get('camera')} />
              ) : null}
              {hasCamera() ? (
                <PencilButton label="Choose one you have" icon={<IconPhoto size={21} color={paint.ink} />} onPress={() => void job.get('library')} />
              ) : (
                <InkButton label="Choose a picture" icon={<IconPhoto size={21} color="#FFFDF8" />} onPress={() => void job.get('library')} />
              )}
            </View>
          </Slip>
          <Troubles job={job} />
          <Text style={styles.promise}>
            It stays on this device. It is never published, shared or shown to a group, and where and when it was taken is
            removed.
          </Text>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={styles.room}>
      <StatusBar style="light" />
      <CuttingMat />
      <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close, without changing anything"
          onPress={() => {
            haptic.tap();
            onClose();
          }}
          style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
          <IconX size={24} color={paint.print} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.titles}>
          <Lined style={styles.eyebrow} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>{collection.title}</Lined>
          <Lined style={styles.title} numberOfLines={1} maxFontSizeMultiplier={PLAIN} accessibilityRole="header">{item.title}</Lined>
        </View>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 28 }, beside && styles.beside]}
        keyboardShouldPersistTaps="handled">
        {table}
        {side}
      </ScrollView>
    </View>
  );
}

/** Before there is a picture: the place it will go, marked out in chalk. */
function Waiting({ stage, shape, busy }: { stage: number; shape: CutShape; busy: boolean }) {
  const size = stage * HOLE;
  return (
    <LiveView arrives={false}
      style={[styles.waiting, { width: stage, height: stage }]}
      accessible
      accessibilityLabel={busy ? 'Getting the picture ready' : 'No picture yet'}>
      <Svg width={stage} height={stage} style={StyleSheet.absoluteFill}>
        <Path d={cutPath(shape, size, (stage - size) / 2)} fill="#0C2C23" fillOpacity={0.28} stroke={paint.print} strokeWidth={2.4} strokeDasharray="11 8" strokeLinecap="round" />
      </Svg>
      {busy ? <BucketMark size={stage * 0.3} dark /> : <IconPhoto size={stage * 0.17} color={paint.print} strokeWidth={1.3} />}
      {busy ? <Text style={styles.waitingText}>Getting it ready…</Text> : null}
    </LiveView>
  );
}

/** A piece of card lying on the mat, with something written on it. */
function Slip({ children }: { children: ReactNode }) {
  return <View style={styles.slip}>{children}</View>;
}

/** Everything a finger can do to the picture, as buttons. */
function Tools({ crop, picture, onCrop }: {
  crop: PictureCrop;
  picture: { width: number; height: number };
  onCrop: (crop: PictureCrop) => void;
}) {
  const { width, height } = picture;
  const move = (across: number, down: number) => () => onCrop(moveCrop(crop, across, down, width, height));
  const zoom = (by: number) => () => onCrop(zoomCrop(crop, by, width, height));
  // The buttons say which way the picture goes, which is the opposite of the cutter.
  const step = 0.08;
  const can = (across: number, down: number) => {
    const to = moveCrop(crop, across, down, width, height);
    return Math.abs(to.x - crop.x) + Math.abs(to.y - crop.y) > 1e-6;
  };
  return (
    <View style={styles.tools} accessibilityRole="toolbar" accessibilityLabel="Move the picture">
      <Tool say="Move the picture left" icon={IconArrowLeft} off={!can(step, 0)} onPress={move(step, 0)} />
      <Tool say="Move the picture right" icon={IconArrowRight} off={!can(-step, 0)} onPress={move(-step, 0)} />
      <Tool say="Move the picture up" icon={IconArrowUp} off={!can(0, step)} onPress={move(0, step)} />
      <Tool say="Move the picture down" icon={IconArrowDown} off={!can(0, -step)} onPress={move(0, -step)} />
      <Tool say="Closer" icon={IconZoomIn} off={crop.side <= TIGHTEST + 1e-6} onPress={zoom(1.2)} />
      <Tool say="Further away" icon={IconZoomOut} off={crop.side >= 1} onPress={zoom(1 / 1.2)} />
      <Tool say="Put it back as it started" icon={IconRotate2} onPress={() => onCrop(startCrop(width, height))} />
    </View>
  );
}

function Tool({ say, icon: Icon, off = false, onPress }: {
  say: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  off?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      aria-disabled={off}
      disabled={off}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.tool, pressed && styles.toolPressed, off && { opacity: 0.42 }]}>
      <Icon size={22} color="#22292C" strokeWidth={2} />
    </Pressable>
  );
}

/** The object with the picture on it, small, or in its style's own mount, or the print itself where there is neither. */
function Finished({ list, item, loose, art }: { list: ListState; item: ItemView; loose: boolean; art: Artwork }) {
  const trying = useMemo(() => ({ itemId: item.id, art }), [item.id, art]);
  const { formId } = list.collection;
  const printed = !loose && ['beer-mats', 'sticker-album'].includes(formId);
  return (
    <View style={styles.finishedArt} accessible accessibilityRole="image" accessibilityLabel={`${item.title} with your picture on it`}>
      {printed ? (
        <TryOut value={trying}>
          <ItemObject collection={list.collection} item={item} room={{ width: 128, height: 152 }} plain />
        </TryOut>
      ) : !loose && MOUNTS[formId] ? (
        <MountedPhoto formId={formId} item={item} art={art} room={{ width: 128, height: 152 }} />
      ) : (
        <View style={styles.loosePrint}>
          <Art art={art} width={112} height={112} />
        </View>
      )}
    </View>
  );
}

function Troubles({ job }: { job: PictureJob }) {
  const { trouble } = job;
  if (!trouble) return null;
  if (trouble.kind === 'said') {
    return (
      <LiveView how="assertive" style={[styles.slip, styles.trouble]}>
        <Text style={styles.troubleText}>{trouble.text}</Text>
      </LiveView>
    );
  }
  return (
    <ConfirmSlip
      tone="offer"
      question="The camera is not allowed"
      consequence={
        trouble.ask
          ? 'That is fine. You can choose a picture you already have, or allow the camera and try again.'
          : 'That is fine. You can choose a picture you already have, or allow the camera for this app in your phone’s settings.'
      }
      cancelLabel={trouble.ask ? 'Ask me again' : 'Open settings'}
      confirmLabel="Choose a picture"
      onCancel={() => {
        job.setTrouble(null);
        if (trouble.ask) void job.get('camera');
        else openPhoneSettings();
      }}
      onConfirm={() => void job.get('library')}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  room: { flex: 1, backgroundColor: paint.mat },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8, backgroundColor: 'rgba(10,38,30,0.55)' },
  close: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, minWidth: 0 },
  eyebrow: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 16, color: '#BFDCCB' },
  title: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, color: '#FFFFFF' },
  page: { flexGrow: 1, paddingTop: 12, gap: 16 },
  beside: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34, paddingHorizontal: 30 },
  side: { gap: 14 },
  sideBeside: { flex: 1, maxWidth: 440 },
  waiting: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  waitingText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: paint.print },
  slip: {
    backgroundColor: '#FFFDF8',
    borderRadius: 3,
    paddingHorizontal: space.lg,
    paddingVertical: space.md + 2,
    boxShadow: '0px 6px 14px rgba(4,20,14,0.42)',
  },
  slipTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: paint.ink },
  quiet: { marginTop: 3, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5F5A50' },
  choices: { marginTop: space.lg, gap: space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: 4 },
  tools: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
    padding: 5,
    borderRadius: 10,
    backgroundColor: '#3B4449',
    boxShadow: '0px 5px 11px rgba(4,20,14,0.42), inset 0px 1px 0px rgba(255,255,255,0.18)',
    alignSelf: 'center',
  },
  tool: {
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: paint.steel,
    boxShadow: 'inset 0px 1.5px 0px rgba(255,255,255,0.8), inset 0px -2px 0px rgba(40,50,55,0.35)',
  },
  toolPressed: { backgroundColor: '#AEB5B9', transform: [{ translateY: 1 }] },
  finished: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  finishedArt: { width: 128, alignItems: 'center', justifyContent: 'center' },
  finishedWords: { flex: 1, minWidth: 0 },
  loosePrint: { padding: 7, backgroundColor: paint.paper, transform: [{ rotate: '-1.5deg' }], boxShadow: '1px 3px 7px rgba(50,40,20,0.36)' },
  promise: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: paint.print, paddingHorizontal: 4 },
  trouble: { borderLeftWidth: 5, borderLeftColor: '#E5484D' },
  troubleText: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: paint.ink },
});
