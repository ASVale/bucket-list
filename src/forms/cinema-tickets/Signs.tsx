import { Pressable, StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { ropeSheet } from './fittings';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { Paper, Print } from './PaperImage';

/** Section name, with an optional count or link at the right. */
export function Label({
  layout,
  y,
  children,
  note,
  noteLabel,
  onNote,
  at,
}: {
  layout: FoyerLayout;
  y: number;
  children: string;
  note?: string;
  noteLabel?: string;
  onNote?: () => void;
  /** Where it stands, if not over tonight's ticket. */
  at?: { left: number; width: number };
}) {
  const usual = Math.round(layout.labelH / layout.text);
  return (
    <View
      style={[styles.label, { left: layout.ticket.x, top: y, width: layout.ticket.w, height: layout.labelH }, at]}>
      <Print grows accessibilityRole="header" style={[styles.labelText, { fontSize: usual > 24 ? 19 : usual > 20 ? 17 : 15 }]}>
        {children}
      </Print>
      {note && onNote ? (
        <Pressable accessibilityRole="button" accessibilityLabel={noteLabel} onPress={onNote} style={styles.noteTarget}>
          <View style={{ height: layout.labelH, justifyContent: 'center' }}>
            <Print grows style={[styles.note, styles.noteLink]}>{note}</Print>
          </View>
        </Pressable>
      ) : note ? (
        <Print grows style={styles.note}>{note}</Print>
      ) : null}
    </View>
  );
}

/** Nobody here yet: a rope across the carpet and an invitation. */
export function EmptyFoyer({ layout, noun, home }: { layout: FoyerLayout; noun: string; home: boolean }) {
  const { ticket, strip, hemY, dock } = layout;
  const under = ticket.y + ticket.h;
  const place = strip.down
    ? { left: strip.x, width: strip.itemW, top: ticket.y + 14 }
    : { left: ticket.x, width: ticket.w, top: under + (hemY - under) * (layout.text > 1 ? 0.06 : 0.22) };
  const ropeH = Math.min(150, (dock.y - hemY) * 0.62);
  return (
    <>
      <Print
        grows
        style={[
          styles.invite,
          layout.labelH / layout.text < 20.5 && { fontSize: 15.5, lineHeight: 18.5 },
          place,
        ]}>
        {home
          ? `The projector is warm and the seats are empty. Turn this over to put your first ${noun} on the bill.`
          : `The doors are open and nobody is waiting. Turn this over to put your first ${noun} on the list.`}
      </Print>
      <View pointerEvents="none" style={[styles.through, { top: hemY + (dock.y - hemY - ropeH) * 0.55 }]}>
        <Paper sheet={ropeSheet(strip.down ? layout.column - 52 : ticket.w, ropeH)} x={ticket.x} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  through: { position: 'absolute', left: 0, top: 0 },
  label: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelText: {
    color: colour.rose,
    fontFamily: font.barlow.semibold,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
  },
  note: { color: colour.rose, fontFamily: font.mono.medium, fontSize: 11 },
  // A finger's worth of room, reaching up over the hem where nothing else is pressed.
  noteTarget: { position: 'absolute', right: 0, bottom: -2, minWidth: 64, height: 44, alignItems: 'flex-end', justifyContent: 'flex-end', paddingBottom: 2 },
  noteLink: { color: colour.bulb, textDecorationLine: 'underline' },
  invite: {
    position: 'absolute',
    color: colour.cream,
    fontFamily: font.barlow.medium,
    fontSize: 19,
    lineHeight: 25,
    textAlign: 'center',
  },
});
