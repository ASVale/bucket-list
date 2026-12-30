// Development only: `PullOut` on plain coloured blocks, one row for each way of
// turning. For looking at the motion with nothing else in the way.
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PullOut, usePullOut, type PullTurn } from '@/forms/shared/PullOut';
import { font } from '@/theme/fonts';

interface Block {
  id: string;
  title: string;
  colour: string;
  turn: PullTurn;
  tilt?: number;
}

const COLOURS = ['#A33B2E', '#2F5D62', '#C98A2B', '#4B3F72', '#5B7F4A', '#B65C7A', '#33475B'];
const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];
const row = (turn: PullTurn, many: number): Block[] =>
  NAMES.slice(0, many).map((name, at) => ({
    id: `${turn}-${at}`, title: `${name} ${turn}`, colour: COLOURS[at], turn, tilt: turn === 'side' && at === many - 1 ? 8 : 0,
  }));
const BLOCKS = [...row('side', 7), ...row('stand', 4), ...row('over', 3)];

export default function PullOutPage() {
  return __DEV__ ? <Blocks /> : <Redirect href="/" />;
}

function Blocks() {
  const pull = usePullOut(BLOCKS);
  const [said, setSaid] = useState('Press one');
  const put = (turn: PullTurn) =>
    BLOCKS.filter((one) => one.turn === turn).map((one) => (
      <Pressable
        key={one.id}
        accessibilityRole="button"
        accessibilityLabel={one.title}
        onPress={(event) => pull.take(one.id, event, { tilt: one.tilt })}
        style={[turn === 'side' ? styles.spine : styles.flat, { opacity: pull.isOut(one.id) ? 0 : 1, transform: [{ rotate: `${one.tilt ?? 0}deg` }] }]}>
        <Edge one={one} />
      </Pressable>
    ));
  return (
    <View style={styles.room}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.said}>{said}</Text>
        <View style={styles.shelf}>{put('side')}</View>
        <View style={styles.pile}>{put('stand')}</View>
        <View style={styles.pile}>{put('over')}</View>
      </ScrollView>
      <PullOut
        pull={pull}
        turn={pull.item?.turn}
        size={pull.item?.turn === 'over' ? { width: 320, height: 240 } : { width: 300, height: 440 }}
        label={(one) => one.title}
        edge={(one) => <Edge one={one} />}
        front={(one, { putBack }) => (
          <View style={[styles.front, { backgroundColor: one.colour }]}>
            <Text style={styles.title}>{one.title}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => putBack(() => setSaid(`${one.title} is back in its place`))}
              style={styles.button}>
              <Text style={styles.buttonText}>Done with it</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

function Edge({ one }: { one: Block }) {
  const upright = one.turn === 'side';
  return (
    <View style={[styles.edge, { backgroundColor: one.colour }]}>
      <Text numberOfLines={1} style={[styles.name, upright && styles.upright]}>{one.title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: '#E8E1D4' },
  page: { padding: 24, paddingTop: 60, gap: 36, alignItems: 'center' },
  said: { fontFamily: font.inter.medium, fontSize: 15, color: '#3A332A' },
  shelf: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, borderBottomWidth: 8, borderColor: '#8A6A45', paddingRight: 14 },
  spine: { width: 44, height: 190 },
  pile: { gap: 2 },
  flat: { width: 220, height: 44 },
  edge: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  name: { fontFamily: font.inter.semibold, fontSize: 15, color: '#fff' },
  upright: { width: 170, flexShrink: 0, textAlign: 'center', transform: [{ rotate: '90deg' }] },
  front: { flex: 1, padding: 24, justifyContent: 'space-between', borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  title: { fontFamily: font.inter.semibold, fontSize: 32, color: '#fff' },
  button: { height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  buttonText: { fontFamily: font.inter.semibold, fontSize: 16, color: '#222' },
});
