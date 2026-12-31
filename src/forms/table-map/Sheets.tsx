import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';

import type { ExportTally } from './exportFiles';
import type { SaveResult, Preference } from './keyRules';
import { isKnownLink, LEGAL } from './links';
import { ink } from './palette';
import { Circled, InkButton, Label, Para, Sheet } from './parts';
import { MOST_TAGS, TAG_LENGTH, TITLE_LENGTH, tidyTag, withoutTag, withTag, type NewPlace } from './places';
import type { Decision } from './provider/decide';
import type { Found, LatLng, PlaceSearch, ProviderId, Suggestion } from './provider/types';
import { MAP_NAMES, mapInSentence, type Words } from './wording';
import { BucketLine } from '@/ui/brand/BucketLoad';

const FINDING = 'Finding it';

/** The sheets laid over the form: tags, a new place, taking the list away, which map, and the first-use notice. */
export interface Room {
  width: number;
  height: number;
  wide: boolean;
  bottomInset: number;
}

const openKnown = (url: string) => {
  if (!isKnownLink(url)) return;
  haptic.tap();
  Linking.openURL(url).catch(() => {});
};

/** A line to write on. What is typed is in the person's own hand; the label is printed. */
function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.fieldLabel}>{label.toUpperCase()}</Text>
      <TextInput
        maxFontSizeMultiplier={PAINTED}
        accessibilityLabel={label}
        placeholderTextColor={ink.sepiaFaint}
        autoCorrect={false}
        {...input}
        style={[styles.field, input.secureTextEntry && styles.fieldPlain]}
      />
      {hint ? <Text maxFontSizeMultiplier={PAINTED} style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

const Cross = () => (
  <Svg width={11} height={11} viewBox="0 0 11 11" style={styles.cross}>
    <Path d="M1.5 1.8c2.6 2.4 5.2 5 7.8 7.6M9.6 1.4c-2.8 2.6-5.4 5.2-8 8" stroke={ink.biro} strokeWidth={1.6} strokeLinecap="round" fill="none" />
  </Svg>
);

// ── Tags ─────────────────────────────────────────────────────────────────────

interface TagEditorProps {
  room: Room;
  item: ItemView;
  /** Every tag used anywhere on the list, most used first. */
  known: readonly string[];
  onChange(tags: string[]): void;
  onClose(): void;
}

/** Each change is kept as it is made: there is no "save" to forget. */
export function TagEditor({ room, item, known, onChange, onClose }: TagEditorProps) {
  const [typed, setTyped] = useState('');
  const tags = item.tags ?? [];
  const full = tags.length >= MOST_TAGS;
  const offers = known.filter((one) => !tags.some((tag) => tag.toLowerCase() === one.toLowerCase())).slice(0, 14);
  const add = (text: string) => {
    const next = withTag(tags, text);
    if (next.length !== tags.length) onChange(next);
    setTyped('');
  };
  return (
    <Sheet {...room} kicker="Tags" title={item.title} onClose={onClose}>
      <Para>A tag is your own word for a place, to filter the map by afterwards. Ring as many as you like.</Para>
      <Label>{`On this one · ${tags.length} of ${MOST_TAGS}`}</Label>
      {tags.length > 0 ? (
        <View style={styles.wrap}>
          {tags.map((tag) => (
            <Circled key={tag} text={tag} size={23} label={`Take off the tag ${tag}`} onPress={() => onChange(withoutTag(tags, tag))} trailing={<Cross />} />
          ))}
        </View>
      ) : (
        <Text maxFontSizeMultiplier={PAINTED} style={styles.italic}>None yet.</Text>
      )}
      <View style={styles.addRow}>
        <View style={styles.grow}>
          <Field
            label="A new tag"
            value={typed}
            onChangeText={setTyped}
            maxLength={TAG_LENGTH}
            placeholder="date night"
            returnKeyType="done"
            editable={!full}
            onSubmitEditing={() => add(typed)}
          />
        </View>
        <InkButton label="Add" kind="block" disabled={full || tidyTag(typed) === ''} onPress={() => add(typed)} spoken="Add the tag" />
      </View>
      {full ? <Text maxFontSizeMultiplier={PAINTED} style={styles.italic}>{`That is ${MOST_TAGS}, which is as many as one place can carry. Take one off to add another.`}</Text> : null}
      {offers.length > 0 ? (
        <>
          <Label>Used elsewhere on this list</Label>
          <View style={styles.wrap}>
            {offers.map((tag) => (
              <Circled key={tag} text={tag} ringed={false} size={23} label={`Add the tag ${tag}`} onPress={full ? undefined : () => add(tag)} />
            ))}
          </View>
        </>
      ) : null}
      <InkButton label="Done" onPress={onClose} />
    </Sheet>
  );
}

// ── A new place ──────────────────────────────────────────────────────────────

interface AddPlaceProps {
  room: Room;
  words: Words;
  at: LatLng;
  /** The nearest area we can name, to save typing; the person may change it. */
  area: string;
  /** What they typed into search, if that is how it was found: never Google's own name for it. */
  typed: string;
  from: 'pin' | 'google';
  facts: Record<string, string>;
  kinds: readonly string[];
  tags: readonly string[];
  onAdd(place: NewPlace): void;
  onClose(): void;
}

const PRICES = ['£', '££', '£££', '££££'] as const;

export function AddPlace({ room, words, at, area, typed, from, facts, kinds, tags: known, onAdd, onClose }: AddPlaceProps) {
  const [title, setTitle] = useState(typed);
  const [kind, setKind] = useState('');
  const [where, setWhere] = useState(area);
  const [cost, setCost] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const ready = title.trim() !== '';
  return (
    <Sheet {...room} kicker={from === 'google' ? 'Found with Google' : 'A pin of your own'} title={words.addTitle} onClose={onClose}>
      <Field
        label={words.nameLabel}
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_LENGTH}
        autoFocus={Platform.OS !== 'web' || !typed}
        placeholder="As you would say it to a friend"
        hint={from === 'google' ? 'This is the name kept on your list: your own words, not Google’s.' : undefined}
      />
      <Field label={words.kind} value={kind} onChangeText={setKind} maxLength={60} placeholder={words.kindPlaceholder} />
      {kinds.length > 0 ? (
        <View style={styles.wrapTight}>
          {kinds.slice(0, 12).map((one) => (
            <Circled key={one} text={one} ringed={kind.trim().toLowerCase() === one.toLowerCase()} chosen={kind.trim().toLowerCase() === one.toLowerCase()} size={21} onPress={() => setKind(one)} />
          ))}
        </View>
      ) : null}
      <Field label="Area" value={where} onChangeText={setWhere} maxLength={120} placeholder="Which part of town" />
      <Label>Price</Label>
      <View style={styles.wrapTight}>
        {PRICES.map((one) => (
          <Circled key={one} text={one} ringed={cost === one} chosen={cost === one} size={26} label={`Price ${one.length} of 4`} onPress={() => setCost(cost === one ? '' : one)} />
        ))}
      </View>
      {known.length > 0 ? (
        <>
          <Label>Tags</Label>
          <View style={styles.wrapTight}>
            {known.slice(0, 12).map((one) => {
              const on = tags.includes(one);
              return <Circled key={one} text={one} ringed={on} chosen={on} size={21} onPress={() => setTags(on ? withoutTag(tags, one) : withTag(tags, one))} />;
            })}
          </View>
        </>
      ) : null}
      <InkButton
        kind="block"
        label="Put it on the list"
        disabled={!ready}
        onPress={() =>
          onAdd({
            title: title.trim(),
            ...(where.trim() ? { subtitle: where.trim() } : {}),
            ...(kind.trim() ? { group: kind.trim() } : {}),
            ...(tags.length ? { tags } : {}),
            lat: at.lat,
            lng: at.lng,
            facts: { ...facts, ...(cost ? { price: cost } : {}) },
          })
        }
      />
    </Sheet>
  );
}

// ── Taking the list to another map ───────────────────────────────────────────

export type ExportScope = 'showing' | 'todo';
export type ExportFormat = 'kml' | 'csv';

interface TakeAwayProps {
  room: Room;
  words: Words;
  filtering: boolean;
  tallies: Readonly<Record<ExportScope, ExportTally>>;
  onExport(scope: ExportScope, format: ExportFormat): Promise<'downloaded' | 'shared' | 'failed'>;
  onClose(): void;
}

export function TakeAway({ room, words, filtering, tallies, onExport, onClose }: TakeAwayProps) {
  const [scope, setScope] = useState<ExportScope>(filtering ? 'showing' : 'todo');
  const [said, setSaid] = useState('');
  const tally = tallies[scope];
  const web = Platform.OS === 'web';
  const go = async (format: ExportFormat) => {
    setSaid('');
    const result = await onExport(scope, format);
    setSaid(
      result === 'failed'
        ? 'The file could not be made. Nothing has left this device.'
        : result === 'downloaded' ? 'Saved where this browser keeps its downloads.' : 'Handed to the share sheet.',
    );
  };
  const scopes: [ExportScope, string][] = [
    ['todo', `Everything ${words.todo}`],
    ['showing', filtering ? 'Only what the filters show now' : `The whole list, ${words.done} as well`],
  ];
  return (
    <Sheet {...room} kicker="A file to take away" title={words.takeAway} onClose={onClose}>
      <Label>Which places</Label>
      <View>
        {scopes.map(([id, label]) => (
          <Choice key={id} label={label} detail={`${tallies[id].total}`} chosen={scope === id} onPress={() => setScope(id)} />
        ))}
      </View>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.italic}>
        {tally.total === 0
          ? 'There is nothing to put in the file.'
          : [
              `${tally.placed} of ${tally.total} go with where they are.`,
              tally.byLink > 0 ? `${tally.byLink} found with Google’s search go by name and a Google Maps link only: Google’s terms do not let its coordinates be copied out.` : '',
              tally.nowhere > 0 ? `${tally.nowhere} have no place on the map yet, so they go by name alone.` : '',
            ].filter(Boolean).join(' ')}
      </Text>
      <View style={styles.pair}>
        <InkButton kind="block" label={web ? 'Download KML' : 'Share as KML'} disabled={tally.total === 0} onPress={() => void go('kml')} style={styles.grow} />
        <InkButton label={web ? 'Download CSV' : 'Share as CSV'} disabled={tally.total === 0} onPress={() => void go('csv')} style={styles.grow} />
      </View>
      {said ? <LiveText maxFontSizeMultiplier={PAINTED} style={styles.said}>{said}</LiveText> : null}

      <Label>Then what</Label>
      <Para>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.strong}>Google. </Text>
        On a computer, open My Maps, make a new map, choose Import and give it the KML file. Your places appear as a layer, with your notes. The map
        then shows in the Google Maps app under You, then Maps. The phone app can look at it but not import.
      </Para>
      <InkButton kind="quiet" label="Open Google My Maps" onPress={() => openKnown(LEGAL.myMaps)} style={styles.left} />
      <Para>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.strong}>Apple. </Text>
        Apple Maps takes no file. Open a place’s card, press “Open in Apple Maps”, and add it to a Guide there, one at a time.
      </Para>
      <Para>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.strong}>A spreadsheet. </Text>
        The CSV opens in Numbers, Excel or Google Sheets, a place to a line.
      </Para>

      <Label>Keeping it in step by itself</Label>
      <Para>
        It cannot be done, by us or anyone. Neither Google nor Apple lets another app write to the places you have saved with them, so there is no
        live link to switch on. When the list has changed, make the file again.
      </Para>
    </Sheet>
  );
}

function Choice({ label, detail, chosen, onPress, disabled }: { label: string; detail?: string; chosen: boolean; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={[label, detail].filter(Boolean).join(', ')}
      aria-checked={chosen}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.choice, pressed && styles.pressed, disabled && styles.off]}>
      <View style={styles.box}>
        {chosen ? (
          <Svg width={22} height={20} viewBox="0 0 22 20" style={styles.boxTick}>
            <Path d="M3 10.5c2 1.8 3.4 3.6 4.6 6.2C10.6 10.4 14.6 5.6 20 2" stroke={ink.biro} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : null}
      </View>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.choiceLabel, chosen && styles.choiceOn]}>{label}</Text>
      {detail ? <Text maxFontSizeMultiplier={PAINTED} style={styles.choiceDetail}>{detail}</Text> : null}
    </Pressable>
  );
}

// ── Which map ────────────────────────────────────────────────────────────────

interface WhichMapProps {
  room: Room;
  decision: Decision;
  prefer: Preference;
  /** A key is kept on this device, or the app was built with one. Never the key itself. */
  key_: 'none' | 'saved' | 'build';
  onPrefer(prefer: Preference): void;
  onSaveKey(text: string): Promise<SaveResult>;
  onRemoveKey(): void;
  onClose(): void;
}

export function WhichMap({ room, decision, prefer, key_, onPrefer, onSaveKey, onRemoveKey, onClose }: WhichMapProps) {
  const [typed, setTyped] = useState('');
  const [said, setSaid] = useState('');
  const ios = Platform.OS === 'ios';
  const save = async () => {
    const result = await onSaveKey(typed);
    // Whatever was typed is forgotten here either way: it is never shown again.
    setTyped('');
    setSaid(result.ok ? 'Saved on this device.' : result.why);
  };
  const maps: [Preference, string, string, boolean][] = [
    ['auto', 'Choose for me', 'Google’s if there is a key, else Apple’s on an iPhone, else our drawing', false],
    ['drawn', MAP_NAMES.drawn, 'London on a paper mat. Nothing is sent to anyone', false],
    ['google', MAP_NAMES.google, key_ === 'none' ? 'Real streets, and search by name. Needs a key: see below' : 'Real streets, and search by name', key_ === 'none'],
    ['apple', MAP_NAMES.apple, ios ? 'Real streets. No key, and no search by name' : 'Only on an iPhone or iPad', !ios],
  ];
  return (
    <Sheet {...room} kicker="Which map" title={`Showing ${mapInSentence(decision.provider)}`} onClose={onClose}>
      <Para>{decision.because}</Para>
      <View accessibilityRole="radiogroup">
        {maps.map(([id, label, detail, disabled]) => (
          <View key={id}>
            <Choice label={label} chosen={prefer === id} disabled={disabled} onPress={() => onPrefer(id)} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.choiceNote}>{detail}</Text>
          </View>
        ))}
      </View>

      <Label>Use Google’s map</Label>
      <Para>
        Google’s map only works with a key, which is a long password Google gives the owner of an app. This app does not come with one: you paste your
        own here, and it stays on this device.
      </Para>
      <View style={styles.steps}>
        <Step n="1">On a computer, open Google’s page “Maps Demo Key” and sign in with an ordinary Google account. No card is asked for.</Step>
        <Step n="2">Press the button there to get a key, and copy it. It begins with a capital A and a capital I: “AIza”.</Step>
        <Step n="3">Paste it below and press Save. Then choose Google’s map above.</Step>
      </View>
      <InkButton kind="quiet" label="Open Google’s demo key page" onPress={() => openKnown(LEGAL.googleDemoKey)} style={styles.left} />
      <Text maxFontSizeMultiplier={PAINTED} style={styles.italic}>
        A demo key is for trying things: 100 maps and 100 searches a day, and Google does not allow it for everyday use. For that it takes a Google
        Cloud key with a card behind it; the first 10,000 maps a month are free.
      </Text>

      {key_ === 'saved' ? (
        <View style={styles.keyKept}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.strongLine}>A key is saved on this device.</Text>
          <InkButton label="Remove the key" onPress={onRemoveKey} style={styles.left} />
        </View>
      ) : null}
      {key_ === 'build' ? <Text maxFontSizeMultiplier={PAINTED} style={styles.strongLine}>This copy of the app was built with a key. One saved here would be used instead.</Text> : null}
      <Field
        label={key_ === 'saved' ? 'A different key' : 'Your key'}
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setSaid('');
        }}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        textContentType="none"
        maxLength={80}
        placeholder="Paste it here"
        hint={Platform.OS === 'web' ? 'Kept in this browser’s storage for this site.' : 'Kept in this phone’s keychain.'}
      />
      <InkButton kind="block" label="Save the key" disabled={typed.trim() === ''} onPress={() => void save()} />
      {said ? <LiveText maxFontSizeMultiplier={PAINTED} style={styles.said}>{said}</LiveText> : null}

      <Label>What Google learns</Label>
      <GoogleLearns />
      <Label>What Apple learns</Label>
      <AppleLearns />
    </Sheet>
  );
}

function Step({ n, children }: { n: string; children: ReactNode }) {
  return (
    <View style={styles.step}>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.stepN}>{n}</Text>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.stepText}>{children}</Text>
    </View>
  );
}

function GoogleLearns() {
  return (
    <>
      <Para>
        While Google’s map is on screen this device asks Google for the piece of map you are looking at, so Google sees which area that is, along with
        your internet address and what kind of device this is. When you search for a place by name, Google sees what you type.
      </Para>
      <Para>We send Google nothing about you or your list: no names of places you have saved, no notes, tags, scores or pictures.</Para>
    </>
  );
}

function AppleLearns() {
  return (
    <>
      <Para>
        While Apple’s map is on screen this device asks Apple for the piece of map you are looking at, so Apple sees which area that is, the time, and
        the device’s language and model. There is no search here to type into.
      </Para>
      <Para>We send Apple nothing about you or your list.</Para>
    </>
  );
}

// ── The first-use notice ─────────────────────────────────────────────────────

interface NoticeProps {
  room: Room;
  provider: Exclude<ProviderId, 'drawn'>;
  onYes(): void;
  onNo(): void;
}

/** Shown once, before anything is asked of Google or Apple. Saying no is a full answer: the drawing stays. */
export function Notice({ room, provider, onYes, onNo }: NoticeProps) {
  const name = MAP_NAMES[provider];
  return (
    <Sheet {...room} kicker="Before anything is sent" title={`Show ${name}?`} onClose={onNo}>
      <Para>So far this list has talked to nobody. {name} is drawn by {provider === 'google' ? 'Google' : 'Apple'}, so showing it means asking them for it.</Para>
      {provider === 'google' ? <GoogleLearns /> : <AppleLearns />}
      <Para>You can change your mind at any time under “Which map”.</Para>
      <View style={styles.pairDown}>
        <InkButton kind="block" label={`Show ${name}`} onPress={onYes} />
        <InkButton label="Stay on our own drawing" onPress={onNo} />
      </View>
      <View style={styles.legal}>
        {provider === 'google' ? (
          <>
            <InkButton kind="quiet" label="Google Maps terms" onPress={() => openKnown(LEGAL.googleTerms)} />
            <InkButton kind="quiet" label="Google’s privacy policy" onPress={() => openKnown(LEGAL.googlePrivacy)} />
          </>
        ) : (
          <InkButton kind="quiet" label="Apple’s privacy policy" onPress={() => openKnown(LEGAL.applePrivacy)} />
        )}
      </View>
    </Sheet>
  );
}

// ── Search by name (Google's map only) ───────────────────────────────────────

interface SearchProps {
  room: Room;
  search: PlaceSearch;
  onFound(found: Found, typed: string): void;
  onDropPin(): void;
  onClose(): void;
}

/**
 * What is typed goes to Google, a moment after the typing stops. Its
 * suggestions are shown here and nowhere else, and never kept: what is kept is
 * the person's own words for the place, and Google's number for it.
 */
export function SearchPlace({ room, search, onFound, onDropPin, onClose }: SearchProps) {
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Suggestion[]>([]);
  const [said, setSaid] = useState('');
  const turn = useRef(0);

  useEffect(() => {
    const mine = ++turn.current;
    if (typed.trim().length < 2) return;
    const timer = setTimeout(() => {
      search
        .suggest(typed)
        .then((list) => {
          if (turn.current !== mine) return;
          setFound(list);
          setSaid(list.length === 0 ? 'Google knows nowhere by that name near here.' : '');
        })
        .catch((error: unknown) => turn.current === mine && setSaid(error instanceof Error ? error.message : 'The search did not answer.'));
    }, 350);
    return () => clearTimeout(timer);
  }, [typed, search]);

  const close = () => {
    search.cancel();
    onClose();
  };
  const choose = (one: Suggestion) => {
    setSaid(FINDING);
    search
      .resolve(one.placeId)
      .then((place) => (place ? onFound(place, typed.trim()) : setSaid('Google could not say where that is.')))
      .catch((error: unknown) => setSaid(error instanceof Error ? error.message : 'Google could not say where that is.'));
  };
  const shown = typed.trim().length < 2 ? [] : found;
  return (
    <Sheet {...room} kicker="Search by name" title="Where is it?" onClose={close}>
      <Field label="Its name" value={typed} onChangeText={setTyped} autoFocus maxLength={120} placeholder="Start typing" returnKeyType="search" />
      <Text maxFontSizeMultiplier={PAINTED} style={styles.italic}>What you type here is sent to Google, and nothing else is.</Text>
      {said === FINDING ? <BucketLine label="Finding it" words={styles.said} /> : said ? <LiveText maxFontSizeMultiplier={PAINTED} style={styles.said}>{said}</LiveText> : null}
      <View>
        {shown.map((one) => (
          <Pressable
            key={one.placeId}
            accessibilityRole="button"
            accessibilityLabel={`${one.main}, ${one.secondary}`}
            onPress={() => {
              haptic.tap();
              choose(one);
            }}
            style={({ pressed }) => [styles.found, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.foundMain}>{one.main}</Text>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.foundSecond}>{one.secondary}</Text>
          </Pressable>
        ))}
      </View>
      {shown.length > 0 ? <Text maxFontSizeMultiplier={PAINTED} style={styles.fieldHint}>Suggestions by Google</Text> : null}
      <InkButton label="Drop a pin by hand instead" onPress={onDropPin} />
    </Sheet>
  );
}

// ── Everything else ──────────────────────────────────────────────────────────

interface MoreProps {
  room: Room;
  kicker?: string;
  title: string;
  /** `id` where two lines may read the same: two places with one name. */
  lines: readonly { id?: string; label: string; detail: string; onPress(): void }[];
  onClose(): void;
}

/** The back of the menu: the things done once in a while. */
export function More({ room, kicker = 'Also', title, lines, onClose }: MoreProps) {
  return (
    <Sheet {...room} kicker={kicker} title={title} onClose={onClose}>
      <View>
        {lines.map((line) => (
          <Pressable
            key={line.id ?? line.label}
            accessibilityRole="button"
            accessibilityLabel={line.label}
            accessibilityHint={line.detail}
            onPress={() => {
              haptic.tap();
              line.onPress();
            }}
            style={({ pressed }) => [styles.moreLine, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.moreLabel}>{line.label}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.moreDetail}>{line.detail}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 0, marginTop: -8 },
  wrapTight: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4, rowGap: 0, marginTop: -10 },
  grow: { flex: 1 },
  left: { alignSelf: 'flex-start' },
  cross: { marginLeft: 2, marginRight: 4 },
  pressed: { opacity: 0.55 },
  off: { opacity: 0.4 },
  italic: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 17, lineHeight: 22, color: ink.sepiaSoft },
  strong: { fontFamily: font.sofia.bold, color: ink.sepia },
  strongLine: { fontFamily: font.sofia.bold, fontSize: 16, lineHeight: 21, color: ink.sepia },
  said: { fontFamily: font.reenie.regular, fontSize: 24, lineHeight: 26, color: ink.biro, paddingRight: 5 },

  fieldLabel: { fontFamily: font.sofia.bold, fontSize: 12.5, lineHeight: 16, letterSpacing: 2.2, color: ink.sepiaSoft },
  field: {
    minHeight: 44,
    paddingVertical: 4,
    paddingHorizontal: 2,
    fontFamily: font.reenie.regular,
    fontSize: 28,
    lineHeight: 32,
    color: ink.biro,
    borderBottomWidth: 1.5,
    borderColor: ink.sepia,
  },
  fieldPlain: { fontFamily: font.sofia.medium, fontSize: 18, lineHeight: 24, letterSpacing: 2 },
  fieldHint: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 15.5, lineHeight: 20, color: ink.sepiaSoft, marginTop: 4 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },

  pair: { flexDirection: 'row', gap: 12 },
  pairDown: { gap: 12 },
  legal: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 },

  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
  box: { width: 20, height: 20, borderWidth: 1.5, borderColor: ink.sepia, borderRadius: 1 },
  boxTick: { position: 'absolute', left: 0, top: -6 },
  choiceLabel: { flex: 1, fontFamily: font.sofia.semibold, fontSize: 18, lineHeight: 23, color: ink.sepia },
  choiceOn: { fontFamily: font.sofia.bold },
  choiceDetail: { fontFamily: font.cormorant.bold, fontVariant: ['lining-nums'], fontSize: 19, lineHeight: 23, color: ink.tomato },
  choiceNote: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 15.5, lineHeight: 19, color: ink.sepiaSoft, marginLeft: 32, marginTop: -8, marginBottom: 6 },

  steps: { gap: 8 },
  step: { flexDirection: 'row', gap: 12 },
  stepN: { minWidth: 22, fontFamily: font.dmSerif.regular, fontSize: 24, lineHeight: 27, color: ink.tomato, textAlign: 'center' },
  stepText: { flex: 1, fontFamily: font.sofia.medium, fontSize: 16, lineHeight: 22, color: ink.sepia },
  keyKept: { gap: 10, borderLeftWidth: 3, borderColor: ink.bottle, paddingLeft: 10 },

  found: { minHeight: 52, justifyContent: 'center', borderBottomWidth: 1, borderColor: ink.cardEdge, paddingVertical: 6 },
  foundMain: { fontFamily: font.sofia.bold, fontSize: 18, lineHeight: 22, color: ink.sepia },
  foundSecond: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16, lineHeight: 20, color: ink.sepiaSoft },
  moreLine: { minHeight: 60, justifyContent: 'center', borderBottomWidth: 1, borderColor: ink.cardEdge, paddingVertical: 8 },
  moreLabel: { fontFamily: font.dmSerif.regular, fontSize: 20, lineHeight: 25, color: ink.sepia },
  moreDetail: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16.5, lineHeight: 20, color: ink.sepiaSoft },
});
