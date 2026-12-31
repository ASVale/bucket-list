/**
 * The finale: the picture of the year, and the two brass buttons that save it
 * or send it.
 *
 * What is shown is the very PNG that is saved (`share/useYearPicture`), as a
 * print on the chimney breast, so what the person keeps is what they saw. It
 * is made on the device when this card comes on show, and goes nowhere until
 * a button is pressed: to their photos (asking only to add to them) or to the
 * share sheet, with the picture and nothing else.
 *
 * One person's year and a group's both end here: which it is, is in the model
 * (`mantelOf`, `groupMantelOf`).
 *
 * The sample ends here too, with nothing to save or send: only that the year is made up,
 * and one plate that goes to the person's own lists.
 *
 * `LapStory` and `GroupStory` mount this through the stage's `renderOver`, which is outside
 * the stage's own gestures: the buttons take their presses, and a tap anywhere
 * else falls through to the stage and turns back a card as it does elsewhere.
 * Nothing here but a button, or the slip while it is up, takes a touch.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { FULL_FROM } from '@/core/wrapped';
import { InWords } from '@/core/wrapped/words';
import { haptic } from '@/forms/shared/haptics';
import { announce } from '@/ui/a11y/announce';

import { canSaveToPhotos, savePicture, sharePicture, type Handed } from '../share/handPicture';
import type { MantelModel } from '../share/mantelModel';
import { PICTURE_SHAPE, useYearPicture } from '../share/useYearPicture';
import type { CardPlace } from '../Story';
import { Stud } from './bits';
import { Art, Part, Room, useOrigin, useStage, Words, type Box, type Stage } from './Card';
import { easeOut, entering, span, useArrive, useEnter, type Clock } from './motion';
import { brass, face, ink, STAGE_WIDTH } from './tokens';

/** The chimney breast the print hangs on: what `LapStory` paints behind this card, and pulls it away from. */
export const MANTEL_WALL = '#1E3836';
/** The marks and the cross over it. */
export const MANTEL_INK = ink.onDark;

/** Whose sample it is, and what the way out of it does. */
export interface MantelSample {
  name: string;
  onBegin(): void;
}

export interface MantelProps {
  /** What is on the picture. The same object for as long as it is the same year: a new one is a new picture. */
  model: MantelModel | null;
  /** The picture is a group's: the slips say that it does not tell who ticked what. */
  group?: boolean;
  /** The year is made up: there is nothing to save or send. */
  sample?: MantelSample;
  place: CardPlace;
  /** How the picture is handed over. The real ways unless said: this is for the proof page and for tests. */
  hands?: { save: typeof savePicture; send: typeof sharePicture };
}

const paper = '#F4ECD3';
const claret = '#8E1F2B';

/** The card's arrival: the print drops into place. */
const ARRIVAL = 900;
/** The picture is painted once the print has landed, so that the painting does not catch the fall. */
const PAINT_AFTER = 700;
/** Once the picture is in: it comes up out of the paper, the light crosses it, the buttons rise. */
const SHOWING = 1500;

type Said = { head: string; words: string; more?: string; settings?: boolean; stays?: boolean; glad?: boolean };

/** What the slip says for each way it can go. */
function saidFor(handed: Handed, group: boolean): Said {
  switch (handed) {
    case 'saved':
      return canSaveToPhotos
        ? { head: 'Saved', words: 'It is in your photos.', more: 'Bucket List added this one picture. It cannot see anything else there.', glad: true }
        : { head: 'Saved', words: 'Saved as a file.', more: 'Look for it where this browser keeps what it downloads.', glad: true };
    case 'shared':
      // A phone does not say whether it was sent or the sheet was closed, so this claims neither.
      return Platform.OS === 'web'
        ? { head: 'Sent', words: 'Off it goes.', more: group ? 'Only the picture went, and it does not say who ticked what.' : 'Only the picture went: no notes, and none of your own photographs.', glad: true }
        : { head: 'Over to you', words: 'The picture went to the share sheet, and nothing else did.', more: group ? 'It does not say who ticked what, and no one sees it unless you picked them.' : 'No notes, none of your own photographs, and no one sees it unless you picked them.', glad: true };
    case 'saved-instead':
      return { head: 'Saved instead', words: 'This browser cannot send a picture, so it was saved as a file.', more: 'Look for it where this browser keeps what it downloads, and send it from there.', glad: true };
    case 'put-away':
      return { head: 'Not sent', words: 'Put away again. Nothing was sent.', more: 'It is here whenever you want it.' };
    case 'refused':
      return {
        head: 'Not saved',
        words: 'Bucket List is not allowed to add to your photos, so the picture was not saved.',
        more: Platform.OS === 'ios'
          ? 'To allow it: Settings, then Apps, Bucket List, Photos, and choose Add Photos Only. Nothing in your library was read, and nothing would be.'
          : 'To allow it: Settings, then Apps, Bucket List, Permissions, and allow Photos. Nothing in your library was read, and nothing would be.',
        settings: true,
        stays: true,
      };
    case 'failed':
      return { head: 'That did not work', words: 'The picture could not be handed over. Nothing was saved or sent.', more: 'Please try again.', stays: true };
  }
}

const fileName = (label: string) => `bucket-list-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'year'}.png`;

/** The stage hands every card a new `place` whenever anything about the story changes: the finale draws again only when its own has. */
const samePlace = (a: CardPlace, b: CardPlace) =>
  a.index === b.index &&
  a.active === b.active &&
  a.width === b.width &&
  a.height === b.height &&
  a.reduced === b.reduced &&
  a.buttons === b.buttons &&
  a.insets.top === b.insets.top &&
  a.insets.bottom === b.insets.bottom &&
  a.insets.left === b.insets.left &&
  a.insets.right === b.insets.right;

export const Mantel = memo(Finale, (was, now) => was.model === now.model && was.group === now.group && was.sample === now.sample && was.hands === now.hands && samePlace(was.place, now.place));

function Finale({ model, group = false, sample, place, hands }: MantelProps) {
  const stage = useStage(place);
  const picture = useYearPicture(model, place.active, place.reduced ? 0 : PAINT_AFTER);
  const clock = useArrive(place, ARRIVAL);
  const showing = useSharedValue(0);
  // The picture the image has read: a new one has to be read before it is shown.
  const [read, setRead] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'send' | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const putAway = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ready = picture.state === 'ready';
  const uri = ready ? picture.uri : null;

  const loaded = uri !== null && read === uri;
  // The sample's way on does not wait on a picture that will not come.
  const show = loaded || (sample !== undefined && picture.state === 'failed');
  useEffect(() => {
    if (!show) {
      showing.set(0);
      return;
    }
    showing.set(place.reduced ? SHOWING : withTiming(SHOWING, { duration: SHOWING, easing: Easing.linear }));
  }, [show, place.reduced, showing]);

  const waits = place.buttons;
  const say = useCallback((next: Said | null) => {
    clearTimeout(putAway.current);
    setSaid(next);
    if (!next) return;
    announce(`${next.words} ${next.more ?? ''}`.trim());
    // With a screen reader, or the stage's own buttons, it waits to be put away: nothing is read out against a clock.
    if (!next.stays && !waits) putAway.current = setTimeout(() => setSaid(null), 6500);
  }, [waits]);
  useEffect(() => () => clearTimeout(putAway.current), []);
  // Turned away from: the slip is not waiting there on the way back.
  const [wasOnShow, setWasOnShow] = useState(place.active);
  if (wasOnShow !== place.active) {
    setWasOnShow(place.active);
    if (!place.active) setSaid(null);
  }

  const png = ready ? picture.png : null;
  const label = model?.label ?? '';
  const hand = useCallback(
    async (how: 'save' | 'send') => {
      if (!png || busy) return;
      haptic.tap();
      say(null);
      setBusy(how);
      const handed = await (how === 'save' ? hands?.save ?? savePicture : hands?.send ?? sharePicture)(png, fileName(label)).catch((): Handed => 'failed');
      setBusy(null);
      const next = saidFor(handed, group);
      if (next.glad) haptic.ticked();
      else if (handed !== 'put-away') haptic.warned();
      say(next);
    },
    [busy, group, hands, label, png, say],
  );
  const save = useCallback(() => void hand('save'), [hand]);
  const send = useCallback(() => void hand('send'), [hand]);

  const plan = useMemo(() => planOf(stage), [stage]);
  if (!model) return null;

  const device = Platform.OS === 'web' ? 'device' : Platform.OS === 'ios' && Platform.isPad ? 'iPad' : 'phone';
  return (
    <View style={styles.fill} pointerEvents="box-none">
      <View style={[styles.fill, { backgroundColor: MANTEL_WALL }]} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="mantelTeal" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#2D504D" />
              <Stop offset="1" stopColor="#1A3432" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} y={0} width={stage.span} height={stage.h} fill="url(#mantelTeal)" />
        </Room>
      </View>

      <Part box={[stage.x, 0, stage.width, stage.height]} view={[0, 0, STAGE_WIDTH, stage.h]}>
        <Panel box={plan.panel} showing={showing} />
        <Print
          plan={plan}
          clock={clock}
          showing={showing}
          uri={uri}
          state={picture.state}
          spoken={model.spoken}
          onLoad={() => setRead(uri)}
          onAgain={picture.again}
        />
        {sample ? (
          <Ending plan={plan} sample={sample} showing={showing} />
        ) : (
          <>
            <Plate box={plan.save} kind="brass" label="Save the picture" hint={canSaveToPhotos ? 'Adds the picture to your photos. Bucket List asks only to add to them.' : 'Saves the picture as a file.'} showing={showing} at={520} off={!ready || !loaded} busy={busy === 'save'} onPress={save} />
            <Plate box={plan.send} kind="cream" label="Send it to someone" hint="Opens the share sheet with the picture and nothing else." showing={showing} at={660} off={!ready || !loaded} busy={busy === 'send'} onPress={send} />
            <Small plan={plan} showing={showing} lines={[`Made on this ${device}.`, 'Nothing leaves it until you send it.']} />
            <Slip plan={plan} said={said} reduced={place.reduced} onPutAway={() => say(null)} />
          </>
        )}
      </Part>
    </View>
  );
}

/** Under a sample's picture: that it is one, the way to a year of one's own, and how little that takes. */
function Ending({ plan, sample, showing }: { plan: Plan; sample: MantelSample; showing: SharedValue<number> }) {
  const { u } = useOrigin();
  const fade = useAnimatedStyle(() => entering('fade', showing.value, 520, u));
  const [x, y, w, h] = plan.save;
  const mid = STAGE_WIDTH / 2;
  const said = [`${sample.name}’s year is made up.`, 'Yours won’t be: it is told from what you tick.'];
  return (
    <>
      <Part box={[x - 12, y - 4, w + 24, h + 8]} style={fade}>
        <View accessible accessibilityRole="text" accessibilityLabel={`Sample. ${said.join(' ')}`} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Words x={mid} y={y + h / 2 - 3} face={face.italic} size={21} color="#F6E3A8" align="centre">{said[0]!}</Words>
        <Words x={mid} y={y + h / 2 + 18} face={face.formItalic} size={14.5} color="#D8E0D2" align="centre">{said[1]!}</Words>
      </Part>
      <Plate box={plan.send} kind="brass" label="Start your own year" hint="Closes the sample and goes to your lists." showing={showing} at={660} off={false} busy={false} onPress={() => { haptic.tap(); sample.onBegin(); }} />
      <Small plan={plan} showing={showing} lines={['Tick one thing and it has begun.', `${InWords(FULL_FROM)} make a full story.`]} />
    </>
  );
}

interface Plan {
  /** The print, paper and all; and the picture inside its border. */
  print: Box;
  picture: Box;
  save: Box;
  send: Box;
  panel: Box;
  /** The baseline of the first of the two small lines. */
  small: number;
  /** How far above the bottom of the stage the slip's foot rests: it is placed by its foot, so a longer one grows upwards. */
  footUp: number;
}

/** Where everything goes on a stage: the print as large as leaves room for the buttons under it. */
function planOf(stage: Stage): Plan {
  const tight = stage.clear < 690;
  const border = 6;
  const plate = tight ? 50 : 58;
  const between = tight ? 10 : 14;
  const under = (tight ? 16 : 22) + plate * 2 + between + (tight ? 12 : 16) + 34 + (tight ? 6 : 12);
  const wide = Math.min(STAGE_WIDTH - 2 * 15 - 2 * border, (stage.clear - under - (tight ? 6 : 12) - 2 * border) / (1 / PICTURE_SHAPE));
  const tall = wide / PICTURE_SHAPE;
  const all = tall + 2 * border + under;
  // What is left over goes mostly underneath: the print hangs high, as a picture does.
  const top = stage.top + Math.max(tight ? 4 : 10, (stage.clear - all) * 0.38);
  const print: Box = [(STAGE_WIDTH - wide) / 2 - border, top, wide + 2 * border, tall + 2 * border];
  const first = top + print[3] + (tight ? 16 : 22);
  const save: Box = [36, first, STAGE_WIDTH - 72, plate];
  const send: Box = [36, first + plate + between, STAGE_WIDTH - 72, plate];
  const small = send[1] + plate + (tight ? 12 : 16) + 13;
  return {
    print,
    picture: [print[0] + border, top + border, wide, tall],
    save,
    send,
    panel: [18, first - (tight ? 9 : 12), STAGE_WIDTH - 38, small + 19 + (tight ? 8 : 12) - (first - (tight ? 9 : 12))],
    small,
    footUp: stage.h - stage.bottom + 12,
  };
}

/** The panel let into the chimney breast that the buttons are fixed to, as under the prototype's mantel. It comes with them. */
function Panel({ box, showing }: { box: Box; showing: SharedValue<number> }) {
  const { u } = useOrigin();
  const [x, y, w, h] = box;
  const fade = useAnimatedStyle(() => entering('fade', showing.value, 420, u));
  return (
    <Part box={[x - 2, y - 2, w + 6, h + 6]} style={fade}>
      <Art box={[x - 2, y - 2, w + 6, h + 6]}>
        <Rect x={x} y={y} width={w} height={h} rx={3} fill="#0A1C1B" opacity={0.16} />
        <Rect x={x} y={y} width={w} height={h} rx={3} fill="none" stroke="#0F2423" strokeWidth={2} />
        <Rect x={x + 2} y={y + 2} width={w} height={h} rx={3} fill="none" stroke="#4A7672" strokeWidth={1} opacity={0.7} />
      </Art>
    </Part>
  );
}

/** The picture, as a print: its paper, the picture coming up out of it, and the light that crosses it once. */
function Print({ plan, clock, showing, uri, state, spoken, onLoad, onAgain }: {
  plan: Plan;
  clock: Clock;
  showing: SharedValue<number>;
  uri: string | null;
  state: 'idle' | 'making' | 'ready' | 'failed';
  spoken: string;
  onLoad(): void;
  onAgain(): void;
}) {
  const { u } = useOrigin();
  const [x, y, w, h] = plan.print;
  const [px, py, pw, ph] = plan.picture;
  const drop = useEnter(clock, 'drop', 80, 0);
  const developed = useAnimatedStyle(() => ({ opacity: easeOut(span(showing.value, 0, 700)) }));
  const waiting = useAnimatedStyle(() => ({ opacity: 1 - easeOut(span(showing.value, 0, 400)) }));
  const light = useAnimatedStyle(() => {
    const k = span(showing.value, 380, 900);
    return { opacity: interpolate(k, [0, 0.15, 0.85, 1], [0, 0.5, 0.5, 0]), transform: [{ translateX: interpolate(k, [0, 1], [-0.7, 1.1]) * pw * u }, { skewX: '-18deg' }] };
  });
  const failed = state === 'failed';
  return (
    <Part box={plan.print} pivot="top" style={drop}>
      {/* The shadow it throws on the wall: flat layers, lit from the top left. */}
      <Art box={[x - 4, y - 4, w + 24, h + 26]}>
        {[0.5, 0.8, 1.1].map((k, at) => (
          <Rect key={at} x={x + 7 * k - at * 1.2} y={y + 10 * k - at * 1.2} width={w + at * 2.4} height={h + at * 2.4} rx={1 + at * 1.5} fill="#06100F" opacity={0.17} />
        ))}
        <Rect x={x} y={y} width={w} height={h} fill="#FBF6E6" />
        <Rect x={x} y={y} width={w} height={1.2} fill="#fff" opacity={0.8} />
        <Rect x={px} y={py} width={pw} height={ph} fill="#EFE6CD" />
        <Rect x={px} y={py} width={pw} height={ph} fill="none" stroke="#B9B29C" strokeWidth={0.6} />
      </Art>
      <View
        style={[styles.picture, { left: (px - x) * u, top: (py - y) * u, width: pw * u, height: ph * u }]}
        pointerEvents={failed ? 'box-none' : 'none'}
        accessible={!failed}
        accessibilityRole="image"
        accessibilityLabel={state === 'ready' ? spoken : 'Your picture is being made.'}>
        {uri ? (
          <Animated.View style={[StyleSheet.absoluteFill, developed]}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onLoad={onLoad} fadeDuration={0} accessibilityIgnoresInvertColors />
          </Animated.View>
        ) : null}
        <Animated.View style={[styles.light, { width: pw * u * 0.22 }, light]} />
      </View>
      {failed ? (
        <>
          <Words x={STAGE_WIDTH / 2} y={py + ph * 0.42} face={face.italic} size={21} color="#1D373D" align="centre">The picture would not come out.</Words>
          <Words x={STAGE_WIDTH / 2} y={py + ph * 0.42 + 24} face={face.formItalic} size={13} color="#5B5340" align="centre">Nothing was lost. It can be made again.</Words>
          <Again box={[STAGE_WIDTH / 2 - 70, py + ph * 0.42 + 44, 140, 46]} onPress={onAgain} />
        </>
      ) : (
        <Part box={plan.picture} style={waiting}>
          <Art box={plan.picture}>
            <Path d={`M${STAGE_WIDTH / 2 - 46} ${py + ph / 2 + 16}h36M${STAGE_WIDTH / 2 + 10} ${py + ph / 2 + 16}h36`} stroke="#B9963F" strokeWidth={0.8} />
            <Path d={`M${STAGE_WIDTH / 2} ${py + ph / 2 + 12}l4 4-4 4-4-4z`} fill="#B9963F" />
          </Art>
          <Words x={STAGE_WIDTH / 2} y={py + ph / 2} face={face.italic} size={19} color="#1D373D" align="centre">Hanging your year</Words>
          <Words x={STAGE_WIDTH / 2} y={py + ph / 2 + 38} face={face.formItalic} size={12} color="#5B5340" align="centre">the picture is being made on this device</Words>
        </Part>
      )}
    </Part>
  );
}

/** A brass plate to press, or a cream one edged in brass. */
function Plate({ box, kind, label, hint, showing, at, off, busy, onPress }: {
  box: Box;
  kind: 'brass' | 'cream';
  label: string;
  hint: string;
  showing: SharedValue<number>;
  at: number;
  off: boolean;
  busy: boolean;
  onPress(): void;
}) {
  const { u } = useOrigin();
  const [x, y, w, h] = box;
  const rise = useAnimatedStyle(() => entering('rise', showing.value, at, u));
  const id = kind === 'brass' ? 'mantelBrass' : 'mantelCream';
  const mid = y + h / 2;
  return (
    <Part box={box} style={rise}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ disabled: off, busy }}
        disabled={off}
        onPress={onPress}
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && { transform: [{ translateY: 1.5 * u }] }, busy && styles.busy]}>
        <Art box={[x - 2, y - 2, w + 10, h + 12]}>
          <Defs>
            <Stud />
            <LinearGradient id="mantelBrass" x1="0.4" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor="#F5E3A2" />
              <Stop offset="0.26" stopColor={brass.mid} />
              <Stop offset="0.62" stopColor="#C99B3B" />
              <Stop offset="1" stopColor="#E7C873" />
            </LinearGradient>
            <LinearGradient id="mantelCream" x1="0.4" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor="#FDFBF2" />
              <Stop offset="0.7" stopColor="#EFE9D8" />
              <Stop offset="1" stopColor="#E2DAC4" />
            </LinearGradient>
          </Defs>
          {[0.5, 0.8, 1.1].map((k, layer) => (
            <Rect key={layer} x={x + 3 * k - layer} y={y + 5 * k - layer} width={w + layer * 2} height={h + layer * 2} rx={5 + layer} fill="#000" opacity={0.15} />
          ))}
          <Rect x={x} y={y} width={w} height={h} rx={5} fill={`url(#${id})`} />
          {kind === 'brass' ? (
            <>
              <Rect x={x + 1.5} y={y + 1.2} width={w - 3} height={2} rx={1} fill="#FFFADC" opacity={0.75} />
              <Rect x={x + 1.5} y={y + h - 3.2} width={w - 3} height={2} rx={1} fill="#6E4B0A" opacity={0.45} />
              <Rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={4.5} fill="none" stroke="#5A3E08" strokeOpacity={0.55} strokeWidth={1} />
            </>
          ) : (
            <>
              <Rect x={x + 4} y={y + 4} width={w - 8} height={5} fill="#fff" opacity={0.6} />
              <Rect x={x + 1.5} y={y + 1.5} width={w - 3} height={h - 3} rx={3.8} fill="none" stroke="#C9A04A" strokeWidth={3} />
              <Rect x={x + 3.5} y={y + 3.5} width={w - 7} height={h - 7} rx={2.2} fill="none" stroke="#503705" strokeOpacity={0.5} strokeWidth={1} />
            </>
          )}
          {[x + 16.5, x + w - 16.5].map((sx) => (
            <Path key={sx} d={`M${sx - 4.5} ${mid}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0`} fill="url(#lapStud)" stroke="#3C2800" strokeOpacity={0.6} strokeWidth={0.5} />
          ))}
        </Art>
        {kind === 'brass' ? <Words x={x + w / 2} y={mid + 6.6} face={face.book} size={18} color="#FFF4C8" opacity={0.7} align="centre" w={w}>{label}</Words> : null}
        <Words x={x + w / 2} y={mid + 5.8} face={face.book} size={18} color={kind === 'brass' ? '#3A2905' : '#1E2B2A'} align="centre" w={w}>{label}</Words>
      </Pressable>
    </Part>
  );
}

/** "Try again", when the picture could not be made. */
function Again({ box, onPress }: { box: Box; onPress(): void }) {
  const { u } = useOrigin();
  const [x, y, w, h] = box;
  return (
    <Part box={box}>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" accessibilityHint="Makes the picture again." onPress={onPress} style={({ pressed }) => [StyleSheet.absoluteFill, pressed && { transform: [{ translateY: 1.5 * u }] }]}>
        <Art box={[x - 2, y - 2, w + 8, h + 10]}>
          <Defs>
            <LinearGradient id="mantelBrass" x1="0.4" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor="#F5E3A2" />
              <Stop offset="0.26" stopColor={brass.mid} />
              <Stop offset="0.62" stopColor="#C99B3B" />
              <Stop offset="1" stopColor="#E7C873" />
            </LinearGradient>
          </Defs>
          {[0.5, 0.8, 1.1].map((k, layer) => (
            <Rect key={layer} x={x + 2 * k - layer * 0.6} y={y + 4 * k - layer * 0.6} width={w + layer * 1.2} height={h + layer * 1.2} rx={4 + layer} fill="#3B2A10" opacity={0.13} />
          ))}
          <Rect x={x} y={y} width={w} height={h} rx={4} fill="url(#mantelBrass)" />
          <Rect x={x + 1.5} y={y + 1.2} width={w - 3} height={2} rx={1} fill="#FFFADC" opacity={0.75} />
          <Rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} rx={3.5} fill="none" stroke="#5A3E08" strokeOpacity={0.55} strokeWidth={1} />
        </Art>
        <Words x={x + w / 2} y={y + h / 2 + 5.4} face={face.book} size={16} color="#3A2905" align="centre" w={w}>Try again</Words>
      </Pressable>
    </Part>
  );
}

/** The two small lines under the buttons: where the picture was made, and that it has gone nowhere. */
function Small({ plan, showing, lines }: { plan: Plan; showing: SharedValue<number>; lines: readonly [string, string] }) {
  const { u } = useOrigin();
  const fade = useAnimatedStyle(() => entering('fade', showing.value, 820, u));
  return (
    <Part box={[0, plan.small - 14, STAGE_WIDTH, 40]} style={fade}>
      <View accessible accessibilityRole="text" accessibilityLabel={lines.join(' ')} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Words x={STAGE_WIDTH / 2} y={plan.small} face={face.formItalic} size={13} color="#D8E0D2" align="centre">{lines[0]}</Words>
      <Words x={STAGE_WIDTH / 2} y={plan.small + 19} face={face.formItalic} size={13} color="#D8E0D2" align="centre">{lines[1]}</Words>
    </Part>
  );
}

/**
 * The slip of paper that comes up to say what happened: torn off along its
 * top, a little crooked. A tap puts it away; all but the ones that ask
 * something of the person put themselves away.
 */
function Slip({ plan, said, reduced, onPutAway }: { plan: Plan; said: Said | null; reduced: boolean; onPutAway(): void }) {
  const { u } = useOrigin();
  // The last thing said stays on the paper while it goes back down.
  const [kept, setKept] = useState<Said | null>(said);
  if (said && said !== kept) setKept(said);
  const up = useSharedValue(0);
  useEffect(() => {
    up.set(reduced ? (said ? 1 : 0) : withTiming(said ? 1 : 0, { duration: said ? 420 : 260, easing: said ? Easing.bezier(0.3, 1.3, 0.5, 1) : Easing.in(Easing.quad) }));
  }, [reduced, said, up]);
  const style = useAnimatedStyle(() => ({
    opacity: reduced ? up.value : 1,
    transform: [{ translateY: reduced ? 0 : (1 - up.value) * 420 * u }, { rotate: '-1.2deg' }],
  }));
  const wide = STAGE_WIDTH - 68;
  const teeth = Math.floor(wide / 12);
  const scallops = `M0 9V5${Array.from({ length: teeth }, () => 'a4.2 4.2 0 0 0 8.4 0h3.6').join('').replace(/h3\.6$/, '')}h${wide - teeth * 12 + 3.6}V9Z`;
  const shown = kept ?? { head: '', words: '' };
  return (
    <Animated.View
      style={[styles.slip, { left: 34 * u, width: wide * u, bottom: plan.footUp * u }, style]}
      pointerEvents={said ? 'auto' : 'none'}
      aria-hidden={!said}
      accessibilityElementsHidden={!said}
      importantForAccessibility={said ? 'auto' : 'no-hide-descendants'}>
      <View style={[styles.slipShade, { top: 13 * u, left: 3 * u, right: -3 * u, bottom: -4 * u }]} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${shown.words} ${shown.more ?? ''} Put this away.`.trim()} onPress={onPutAway}>
        <Art box={[0, 0, wide, 9]}>
          <Path d={scallops} fill={paper} />
        </Art>
        <View style={[styles.slipPaper, { marginTop: 8.6 * u, paddingHorizontal: 21 * u, paddingTop: 12 * u, paddingBottom: (shown.settings && Platform.OS !== 'web' ? 10 : 17) * u }]}>
          <Text style={[styles.slipHead, { fontSize: 9.5 * u, letterSpacing: 2.5 * u, marginBottom: 7 * u }]} maxFontSizeMultiplier={1.3}>{shown.head.toUpperCase()}</Text>
          <Text style={[styles.slipWords, { fontSize: 16.5 * u, lineHeight: 22.5 * u }]} maxFontSizeMultiplier={1.3}>{shown.words}</Text>
          {shown.more ? <Text style={[styles.slipMore, { fontSize: 12.5 * u, lineHeight: 18 * u, marginTop: 7 * u }]} maxFontSizeMultiplier={1.3}>{shown.more}</Text> : null}
          <Text style={[styles.slipFoot, { fontSize: 10 * u, letterSpacing: 0.6 * u, marginTop: 10 * u }]} maxFontSizeMultiplier={1.3}>Tap to put this away.</Text>
        </View>
      </Pressable>
      {shown.settings && Platform.OS !== 'web' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Settings"
          onPress={() => void Linking.openSettings().catch(() => {})}
          style={({ pressed }) => [styles.slipLink, { paddingHorizontal: 21 * u, minHeight: 44, opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.slipLinkText, { fontSize: 15 * u }]} maxFontSizeMultiplier={1.3}>Open Settings</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  picture: { position: 'absolute', overflow: 'hidden' },
  light: { position: 'absolute', top: '-10%', bottom: '-10%', left: 0, backgroundColor: '#FFF7DA' },
  busy: { opacity: 0.72 },
  slip: { position: 'absolute' },
  slipShade: { position: 'absolute', backgroundColor: '#06100F', opacity: 0.28 },
  slipPaper: { backgroundColor: paper },
  slipHead: { fontFamily: face.mono, color: claret },
  slipWords: { fontFamily: face.formItalic, color: '#2A2118' },
  slipMore: { fontFamily: face.formItalic, color: '#4A4233' },
  slipFoot: { fontFamily: face.monoLight, color: '#6B6048' },
  slipLink: { backgroundColor: paper, justifyContent: 'center', paddingBottom: 6 },
  slipLinkText: { fontFamily: face.form, color: claret, textDecorationLine: 'underline' },
});
