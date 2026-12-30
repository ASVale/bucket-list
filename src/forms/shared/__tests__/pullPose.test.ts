import { poseAt, trackOf, untilted, type PullTurn, type Rect } from '../pullPose';

const front: Rect = { x: 46, y: 200, width: 300, height: 440 };
const spine: Rect = { x: 90, y: 500, width: 28, height: 160 };
const lying: Rect = { x: 60, y: 600, width: 200, height: 30 };

/** The four sides of the edge on the screen, when it is edge on and `roll` is a quarter turn or none. */
function edgeOnScreen(from: Rect, turn: PullTurn, tilt = 0) {
  const track = trackOf(from, tilt, turn, front);
  const { x, y, scale, roll, angle, hinge } = poseAt(track, 0);
  expect(angle).toBe(0);
  // Edge on, the middle of the edge is the middle of the thing.
  expect(track.over ? hinge + track.depth / 2 : hinge - track.depth / 2).toBeCloseTo(0);
  const along = (track.over ? track.width : track.height) * scale;
  const deep = track.depth * scale;
  const upright = !track.over && roll === 0;
  const [width, height] = upright ? [deep, along] : [along, deep];
  return { x: x - width / 2, y: y - height / 2, width, height };
}

test.each([['side', spine], ['over', lying], ['stand', lying]] as const)('%s: starts exactly where it was in the row', (turn, from) => {
  const at = edgeOnScreen(from, turn);
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(at[side]).toBeCloseTo(from[side]);
});

test.each(['side', 'over', 'stand'] as const)('%s: ends square on, full size, in the middle', (turn) => {
  const track = trackOf(turn === 'side' ? spine : lying, 0, turn, front);
  const pose = poseAt(track, 1);
  expect(pose).toMatchObject({ x: 196, y: 420, scale: 1, angle: 90 });
  expect(pose.roll).toBeCloseTo(0);
  // The hinge is then at the front's left side, or its foot.
  expect(pose.hinge).toBeCloseTo(turn === 'over' ? 220 : -150);
});

test('turns one way only, with no jumps', () => {
  const track = trackOf(spine, 0, 'side', front);
  const poses = Array.from({ length: 101 }, (_, at) => poseAt(track, at / 100));
  poses.slice(1).forEach((pose, at) => {
    expect(pose.angle).toBeGreaterThanOrEqual(poses[at].angle);
    expect(Math.abs(pose.angle - poses[at].angle)).toBeLessThan(3);
    expect(Math.hypot(pose.x - poses[at].x, pose.y - poses[at].y)).toBeLessThan(8);
  });
  // Up out of the row before anything else.
  expect(poses[10].y).toBeLessThan(poses[0].y);
  expect(poses[10].angle).toBe(0);
});

test('a leaning thing is measured by its own sides, and starts leaning', () => {
  const lean = (8 * Math.PI) / 180;
  const box = { width: 28 * Math.cos(lean) + 160 * Math.sin(lean), height: 160 * Math.cos(lean) + 28 * Math.sin(lean) };
  const found = untilted({ x: 0, y: 0, ...box }, -8);
  expect(found.width).toBeCloseTo(28);
  expect(found.height).toBeCloseTo(160);
  expect(poseAt(trackOf({ x: 0, y: 0, ...box }, -8, 'side', front), 0).roll).toBe(-8);
});
