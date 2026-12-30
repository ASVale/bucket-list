/** A place on the sheet (map space: the coordinates the projection gives). */
export interface ClusterInput {
  id: string;
  x: number;
  y: number;
}

export interface Cluster {
  /** Stable for the same members, so React can keep a cluster's node between zoom levels. */
  key: string;
  /** Centre of the members, in map space. A lone pin keeps its own position. */
  x: number;
  y: number;
  ids: string[];
}

/**
 * Gather pins that would overlap on screen into clusters.
 *
 * Greedy and deterministic: pins are taken in the order given (put the ones
 * that matter most first: they become the seeds), and each seed takes every
 * free pin within `radius` screen points of it. A coarse grid keeps it close
 * to linear, so re-running it as the zoom changes is cheap (92 grounds take
 * well under a millisecond).
 *
 * @param scale    screen points per map unit (the zoom)
 * @param radius   pins closer than this many screen points merge
 * @param alone    ids that never join a cluster (the selected pin, "next")
 */
export function clusterPoints(
  points: readonly ClusterInput[],
  scale: number,
  radius: number,
  alone: ReadonlySet<string> = new Set(),
): Cluster[] {
  const reach = radius / Math.max(scale, 1e-9);
  const reach2 = reach * reach;
  const cellOf = (value: number) => Math.floor(value / reach);
  const grid = new Map<string, number[]>();
  points.forEach((point, index) => {
    if (alone.has(point.id)) return;
    const key = `${cellOf(point.x)}:${cellOf(point.y)}`;
    const cell = grid.get(key);
    if (cell) cell.push(index);
    else grid.set(key, [index]);
  });

  const taken = new Array<boolean>(points.length).fill(false);
  const clusters: Cluster[] = [];
  points.forEach((seed, index) => {
    if (taken[index]) return;
    taken[index] = true;
    if (alone.has(seed.id)) {
      clusters.push({ key: seed.id, x: seed.x, y: seed.y, ids: [seed.id] });
      return;
    }
    const members = [seed];
    const cx = cellOf(seed.x);
    const cy = cellOf(seed.y);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        for (const other of grid.get(`${gx}:${gy}`) ?? []) {
          if (taken[other]) continue;
          const candidate = points[other];
          const dx = candidate.x - seed.x;
          const dy = candidate.y - seed.y;
          if (dx * dx + dy * dy <= reach2) {
            taken[other] = true;
            members.push(candidate);
          }
        }
      }
    }
    if (members.length === 1) {
      clusters.push({ key: seed.id, x: seed.x, y: seed.y, ids: [seed.id] });
      return;
    }
    let x = 0;
    let y = 0;
    for (const member of members) {
      x += member.x;
      y += member.y;
    }
    clusters.push({
      key: `${seed.id}+${members.length - 1}`,
      x: x / members.length,
      y: y / members.length,
      ids: members.map((member) => member.id),
    });
  });
  return clusters;
}

/**
 * Zoom is snapped to thirds of a doubling before clustering, so clusters are
 * recomputed a few times during a pinch rather than on every frame.
 */
export function clusterLevel(scale: number): number {
  'worklet';
  return Math.round(Math.log2(Math.max(scale, 1e-6)) * 3);
}

export function scaleOfLevel(level: number): number {
  return 2 ** (level / 3);
}
