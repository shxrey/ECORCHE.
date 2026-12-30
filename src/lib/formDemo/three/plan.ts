import type { Pose, Side } from '../body';
import type { Demo } from '../demo';
import type { Cam } from '../draw';
import { DEG, dist, type V3 } from '../math';
import type { HudInfo } from './hud';
import { arcAngle, type Lift3D } from './lift';
import { Rig } from './rig';

/** What a lift's stage needs worked out from its demo before the first frame: the set angles, the camera and what the overlay says. Nothing here draws. */

export interface Preset {
  id: string;
  label: string;
  yaw: number;
  pitch: number;
}
export const HOME = 'reset';
const SHORT: Record<string, string> = { 'From above': 'Top' };

/** The camera angle of one of the demo's own views. */
function angleOf(cam: Cam): { yaw: number; pitch: number } {
  const pitch = Math.asin(Math.max(-1, Math.min(1, cam.D[1]))) / DEG;
  // straight down has no bearing of its own: the bottom of the picture is where the viewer stands
  const from = Math.abs(cam.D[1]) > 0.95 ? [-cam.U[0], -cam.U[2]] : [cam.D[0], cam.D[2]];
  return { yaw: Math.atan2(from[0], from[1]) / DEG, pitch: Math.min(pitch, 86) };
}

/** The angle buttons: the demo's own views, the lift's others, and the one it opens on. */
export const presetsOf = (demo: Demo, lift: Lift3D): Preset[] => [
  ...demo.views.map((v) => ({ id: v.id, label: SHORT[v.label] ?? v.label, ...angleOf(v.cam) })),
  ...(lift.more ?? []),
  { id: HOME, label: 'Reset', ...lift.open },
];

/** Points round the lifter's joints through the rep: what the camera keeps in the picture. */
function outline(poses: Pose[]): V3[] {
  const at: V3[] = [];
  const round = (p: V3, by: number) => {
    for (const k of [-by, by]) at.push([p[0] + k, p[1], p[2]], [p[0], Math.max(0, p[1] + k), p[2]], [p[0], p[1], p[2] + k]);
  };
  for (const P of poses) {
    round(P.head, 13);
    round(P.hip, 14);
    for (const s of ['R', 'L'] as const) {
      round(P.arms[s].h, 6);
      round(P.arms[s].e, 6);
      round(P.legs[s].knee, 8);
      round(P.legs[s].ball, 9);
      round(P.legs[s].heel, 5);
    }
  }
  return at;
}

export function rigOf(demo: Demo, lift: Lift3D): Rig {
  const through = [demo.pose(0, 'right', 'pause'), demo.pose(0.5, 'right', 'ecc'), demo.pose(1, 'right', 'top')];
  return new Rig([...(lift.fit ?? outline(through)), ...(lift.frame ?? [])], lift.wide ?? [], { ...lift.open, zoom: 1 });
}

export function overlayOf(demo: Demo, lift: Lift3D): HudInfo {
  const low = demo.pose(0, 'right', 'pause');
  const high = demo.pose(1, 'right', 'top');
  const N = lift.curved ? 30 : 10;
  const way = (mode: string, s: Side): V3[][] =>
    lift.turns
      ? [Array.from({ length: N + 1 }, (_, i) => lift.travel(demo.pose(1 - i / N, mode, 'conc'), s))]
      : (['ecc', 'conc'] as const).map((k) => Array.from({ length: N + 1 }, (_, i) => lift.travel(demo.pose(k === 'ecc' ? 1 - i / N : i / N, mode, k), s)));
  const same = (a: V3[], b: V3[], by: number) => a.every((p) => b.some((q) => dist(p, q) < by));
  const down = way('right', 'R');
  // most bars come back the way they went: one line then, two when they don't
  const lines = lift.turns || same(down[1], down[0], 2) ? 1 : 2;
  const pathsOf = (s: Side) => {
    const path = way('right', s).slice(0, lines);
    const wrong = (mode: string) => {
      const w = way(mode, s).slice(0, lines);
      return w.every((l, i) => same(l, path[i], 2.2)) && w.every((l, i) => same(path[i], l, 2.2)) ? null : w;
    };
    return { path, wrong: Object.fromEntries(demo.mistakes.map((m) => [m.id, wrong(m.id)])) };
  };
  const { path, wrong } = pathsOf('R');
  return {
    steps: demo.steps,
    ranges: lift.arcs.map((a) => [arcAngle(a, low, 'R'), arcAngle(a, high, 'R')]),
    path,
    mistakes: Object.fromEntries(demo.mistakes.map((m) => [m.id, { label: m.label, path: wrong[m.id] }])),
    ...(lift.across && !lift.one && { left: pathsOf('L') }),
    low,
    high,
  };
}
