/** What is in the cabinet, laid out in rows. Pure: no drawing here. */
import { AWARDS, badgeById, isThankYou, LEVELS, type BadgeFamily, type RewardsState, type Topic } from '@/core/rewards';

import { awardIds, count, FAMILIES, isOfTopic, levelKey, progressText, shortDate, SURPRISE } from '../rewards/words';

export type Show = 'all' | 'earned' | 'started' | Topic;

export interface Cell {
  key: string;
  /** Catalogue id, `level-7`, or the word for a surprise not yet earned. */
  id: string;
  name: string;
  note: string;
  tier: number;
  state: 'earned' | 'blind' | 'sealed';
  /** For levels: how much of the next one is inked in. */
  inked?: number;
  kind: 'badge' | 'award' | 'level';
}

export type Drawer = BadgeFamily | 'awards' | 'levels';

export type Row =
  | { type: 'head'; key: string; drawer: Drawer; name: string; line: string; tally: string }
  | { type: 'cells'; key: string; drawer: Drawer; cells: Cell[]; first: boolean; last: boolean }
  | { type: 'empty'; key: string };

function badgeCells(state: RewardsState, family: BadgeFamily, show: Show): Cell[] {
  return state.badges.flatMap((progress): Cell[] => {
    const badge = badgeById(progress.id);
    if (!badge || badge.family !== family) return [];
    const { tier, tiers, value } = progress;
    const earned = tier > 0;
    const next = tiers.find((one) => !one.earned);
    const sealed = badge.hidden && !earned;
    const started = !sealed && next !== undefined && value > 0;
    if (show === 'earned' && !earned) return [];
    if (show === 'started' && !started) return [];
    // A surprise says nothing about its subject, so it only appears in the whole.
    if (show !== 'all' && show !== 'earned' && show !== 'started' && (sealed || !isOfTopic(badge, show))) return [];
    if (sealed) return [{ key: badge.id, id: SURPRISE, name: 'A surprise', note: 'sealed', tier: 1, state: 'sealed', kind: 'badge' }];
    const at = tiers[tier - 1]?.earnedAt;
    return [{
      key: badge.id,
      id: badge.id,
      name: badge.name,
      note: earned && show !== 'started'
        ? (at ? shortDate(at) : tiers.length > 1 ? tiers[tier - 1].label : 'earned')
        : next ? (next.goal === 1 || isThankYou(badge.measure) ? 'not yet' : `${Math.min(value, next.goal)} of ${next.goal}`) : 'earned',
      tier: Math.max(1, tier),
      state: earned ? 'earned' : 'blind',
      kind: 'badge',
    }];
  });
}

const awardCells = (state: RewardsState, show: Show): Cell[] =>
  AWARDS.flatMap((award): Cell[] => {
    const progress = state.awards.find(({ id }) => id === award.id);
    const earned = progress?.earned ?? false;
    const value = progress?.value ?? 0;
    if (show === 'earned' ? !earned : show === 'started' ? earned || value === 0 : show !== 'all') return [];
    return [{
      key: award.id,
      id: award.id,
      name: award.name,
      note: earned ? (progress?.earnedAt ? shortDate(progress.earnedAt) : 'earned') : award.goal === 1 || isThankYou(award.measure) ? 'not yet' : `${Math.min(value, award.goal)} of ${award.goal}`,
      tier: 1,
      state: earned ? 'earned' : 'blind',
      kind: 'award',
    }];
  });

const levelCells = ({ level: now }: RewardsState, show: Show): Cell[] =>
  LEVELS.flatMap((level): Cell[] => {
    const reached = level.level <= now.level;
    const next = level.level === now.level + 1;
    if (show === 'earned' ? !reached : show === 'started' ? !next : show !== 'all') return [];
    return [{
      key: levelKey(level.level),
      id: levelKey(level.level),
      name: level.name,
      note: level.level === now.level ? 'now' : `no. ${level.level}`,
      tier: 1,
      state: reached ? 'earned' : 'blind',
      inked: reached ? 1 : next ? Math.min(0.96, now.fraction) : 0,
      kind: 'level',
    }];
  });

/** The whole cabinet, or part of it, `across` compartments wide. */
export function cabinetRows(state: RewardsState, show: Show, across: number): Row[] {
  const drawers: { drawer: Drawer; name: string; line: string; cells: Cell[] }[] = [
    { drawer: 'awards', name: 'Awards', line: 'The big ones. There are only eleven.', cells: awardCells(state, show) },
    ...FAMILIES.map(({ id, name, line }) => ({ drawer: id, name, line, cells: badgeCells(state, id, show) })),
    { drawer: 'levels', name: 'What it’s all kept in', line: 'From a blank page upwards, a step at a time.', cells: levelCells(state, show) },
  ];
  const rows: Row[] = [];
  for (const { drawer, name, line, cells } of drawers) {
    if (cells.length === 0) continue;
    const earned = cells.filter((cell) => cell.state === 'earned').length;
    rows.push({
      type: 'head', key: drawer, drawer, name, line,
      tally: show === 'started' ? count(cells.length, 'thing') : `${earned} of ${cells.length}`,
    });
    for (let i = 0; i < cells.length; i += across) {
      rows.push({ type: 'cells', key: `${drawer}${i}`, drawer, cells: cells.slice(i, i + across), first: i === 0, last: i + across >= cells.length });
    }
  }
  return rows.length > 0 ? rows : [{ type: 'empty', key: 'empty' }];
}

/** What a screen reader says for one compartment. */
export function spoken(cell: Cell, state: RewardsState): string {
  if (cell.state === 'sealed') return 'A surprise, in a sealed envelope';
  if (cell.kind === 'level') return `${cell.name}, level ${cell.id.slice(6)}. ${cell.state === 'earned' ? 'Reached' : 'Not reached yet'}`;
  if (cell.state === 'earned') return `${cell.name}. Earned, ${cell.note}`;
  const badge = badgeById(cell.id);
  if (badge) {
    const progress = state.badges.find(({ id }) => id === cell.id);
    const next = progress?.tiers.find(({ earned }) => !earned);
    return `${cell.name}. Not yet earned. ${next ? `${next.how} ${progressText(badge.measure, progress!.value, next.goal)}` : ''}`;
  }
  return `${cell.name}. ${awardIds.has(cell.id) ? 'An award not yet earned' : 'Not yet earned'}, ${cell.note}`;
}
