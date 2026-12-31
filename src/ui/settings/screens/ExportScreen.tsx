import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { countOf } from '@/core';
import type { DataExport } from '@/services/backend/types';
import { picturesKept } from '@/services/pictures';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';

import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { InkButton, PencilButton } from '../../sketch/buttons';
import { sentenceList } from '../../social/words';
import { colors, space } from '../../tokens';
import { categoriesOf, fileName, sizeOf, type Handed } from '../data/copyOfData';
import { handOverFile, handOverZip, sweepExports } from '../data/handOver';
import { picturesToCopy, writeCopy } from '../data/pictureCopy';
import { SettingsPage } from '../SettingsPage';
import { Card, Outcome, scrapText } from '../pieces';
import { problemOf } from '../problem';

const web = Platform.OS === 'web';

const HANDED: Record<Handed, string> = {
  downloaded: 'Downloaded. Look where your browser puts things.',
  shared: 'If you chose somewhere, that is where it is. This app keeps no copy of the file.',
  failed: 'That did not work, and no file was made. Try again.',
};

/** What is kept about you, counted, and the file to take away. */
export function ExportScreen() {
  const [data, setData] = useState<DataExport | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  // One may be left from last time, if the app was closed too soon.
  useEffect(sweepExports, []);
  useEffect(() => {
    let live = true;
    void useSession
      .getState()
      .exportData()
      .then((result) => {
        if (!live) return;
        setData(result.ok ? result.value : null);
        setProblem(result.ok ? null : problemOf(result.error, 'Nothing was exported.'));
      });
    return () => {
      live = false;
    };
  }, [tries]);

  return (
    <SettingsPage
      title="Export my data"
      parent="/settings/privacy"
      left={
        data ? (
          <Receipt data={data} />
        ) : (
          <Card>
            <LiveText style={problem ? scrapText.problem : scrapText.body}>
              {problem ?? 'Counting it all up…'}
            </LiveText>
            {problem ? <PencilButton label="Try again" onPress={() => setTries(tries + 1)} style={styles.button} /> : null}
          </Card>
        )
      }
      right={data ? <TakeAway data={data} /> : null}
    />
  );
}

/** A till receipt of everything in the file. */
function Receipt({ data }: { data: DataExport }) {
  const rows = categoriesOf(data);
  return (
    <Card title="What is in it">
      <Text style={scrapText.body}>
        {data.account.email
          ? 'Your account: your email address in full, when you joined, your age confirmation and the terms you accepted. Your profile. And:'
          : 'When you started using the app on this device, your picture and interests. And:'}
      </Text>
      <View style={styles.rows}>
        {rows.map(({ label, count, detail }) => (
          <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${count}, ${detail}`}>
            <View style={styles.words}>
              <Text style={[scrapText.strong, count === 0 && styles.none]}>{label}</Text>
              <Text style={scrapText.quiet}>{detail}</Text>
            </View>
            <Text style={[styles.count, count === 0 && styles.none]}>{count === 0 ? 'none' : count}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function TakeAway({ data }: { data: DataExport }) {
  const [handed, setHanded] = useState<Handed | null>(null);
  const [asking, setAsking] = useState(false);
  const [text] = useState(() => JSON.stringify(data, null, 2));
  const [pictures] = useState(() => picturesToCopy(useStore.getState().lists, useStore.getState().trackers));
  const [weight, setWeight] = useState(0);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (pictures.length > 0) picturesKept().then(({ bytes }) => setWeight(bytes), () => {});
  }, [pictures]);
  const inside = fileName(data);
  const name = pictures.length > 0 ? fileName(data, 'zip') : inside;
  const take = async () => {
    setAsking(false);
    setHanded(null);
    setLeft(0);
    setHanded(
      pictures.length === 0
        ? await handOverFile(name, text)
        : await handOverZip(name, async (write) => setLeft(await writeCopy({ name: inside, text }, pictures, write))),
    );
  };
  return (
    <>
      <Card title="Take it away">
        <Text style={styles.file}>{name}</Text>
        <Text style={scrapText.quiet}>
          {pictures.length > 0
            ? `About ${sizeOf(text.length + weight)}. A zipped folder: a data file (JSON) that any text editor can open, and your ${countOf(pictures.length, 'picture')}.`
            : `${sizeOf(text.length)}, a data file (JSON) that any text editor can open.`}
        </Text>
        <Text style={[scrapText.body, styles.gap]}>
          It has {sentenceList(['your notes', ...(pictures.length > 0 ? ['your pictures'] : []), ...(data.account.email ? ['your email address'] : [])])} in it, readable by anyone who opens it. It also
          names your friends, the people in your groups, and anyone typed for “Choose together”. Keep it somewhere
          private.
        </Text>
        <InkButton label={web ? 'Download the file' : 'Save or send the file'} onPress={() => (web ? void take() : setAsking(true))} style={styles.button} />
        <Outcome tone={handed === 'failed' ? 'problem' : 'good'}>{handed && HANDED[handed]}</Outcome>
        <Outcome tone="problem">{handed && handed !== 'failed' && left > 0 ? `${countOf(left, 'picture')} could not be read, so ${left === 1 ? 'it is' : 'they are'} not in it.` : null}</Outcome>
      </Card>
      {asking ? (
        // On a phone the next thing up is a list of chats, among other places.
        <ConfirmSlip
          question="Send it only to yourself"
          consequence={`This copy holds ${data.account.email ? 'your email address and ' : ''}every note you have written${pictures.length > 0 ? ', with your pictures' : ''}. Save it to your files or send it to yourself, and check who it is going to.`}
          confirmLabel="Choose where"
          cancelLabel="Not now"
          onCancel={() => setAsking(false)}
          onConfirm={() => void take()}
        />
      ) : null}
      <Card title="What is left out" colour="#FFF1A8" tilt={0.5}>
        {data.omitted.map(({ what, why }) => (
          <View key={what} style={styles.omitted}>
            <Text style={scrapText.strong}>{what}</Text>
            <Text style={[scrapText.quiet, styles.why]}>{why}</Text>
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: space.md, borderTopWidth: 1.5, borderTopColor: colors.ink },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.rule },
  words: { flex: 1 },
  count: { fontFamily: font.mono.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  none: { color: colors.pencil, fontFamily: font.inter.medium },
  file: { fontFamily: font.mono.bold, fontSize: 15, lineHeight: 22, color: colors.ink },
  gap: { marginTop: space.md },
  button: { marginTop: space.lg },
  omitted: { paddingVertical: space.sm },
  why: { color: '#5E4F14' },
});
