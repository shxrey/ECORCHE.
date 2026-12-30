import { leg as legTo, type Leg, type Pose, type Side } from '../../body';
import { add, madd, rot, sstep, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { hipArc, legsUp, SIDE, spine, station, still } from './bodyweight';
import { atHead, both, type Mark } from './parts';

/** Hanging from a bar and curling the legs up: the abs' lifts. The path is the legs'. */

const Z: V3 = [0, 0, 1];
/** posts behind the lifter, whose legs come up in front */
const POSTS = -56;
const bar = (y: number) => still((kit, g) => station(kit, g, { y, posts: POSTS }));
const over = (y: number) => [-40, 40].map((z): V3 => [0, y + 8, z]);
const atHand: Mark = (P, _l, _h, s) => add(P.arms[s].h, [0, 6, 0]);
const swinging = { at: (P: Pose) => [P.hip], r: 14, view: SIDE };

/* ---------- knee raise ---------- */

const kneeRaise: Lift3D = {
  open: { yaw: 34, pitch: 5 },
  grip: { bar: Z },
  build: bar(226),
  travel: (P) => P.legs.R.knee,
  curved: true,
  arcs: [legsUp('Hip', 'knee')],
  marks: [atHand, 'high', 'low'],
  faults: { short: { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'hip', view: SIDE }, swing: swinging },
  frame: over(226),
};

/* ---------- leg raise ---------- */

const legRaise: Lift3D = {
  open: { yaw: 28, pitch: 5 },
  grip: { bar: Z },
  build: bar(224),
  travel: (P) => P.legs.R.ankle,
  curved: true,
  arcs: [legsUp('Legs', 'knee')],
  marks: [atHead, 'high', 'low'],
  faults: {
    legs: { at: (P) => [P.hip], r: 14, arc: 'hip', view: SIDE },
    swing: swinging,
    drop: { at: (P) => both((s) => P.legs[s].ankle), r: 9, view: SIDE, always: true },
  },
  frame: over(224),
};

/* ---------- toes to bar ---------- */

/**
 * The drawing's legs run on past the bar, so it's the ankles that meet it.
 * Here the toes do: the legs stop a little sooner and the feet flex over it.
 */
function toesOver(P: Pose, by: number): Pose {
  const one = (s: Side): Leg => {
    const L = P.legs[s];
    const turn = (v: V3, deg = SOONER * by) => rot(v, Z, -deg);
    const ankle = add(L.hip, turn(sub(L.ankle, L.hip)));
    const knee = add(L.hip, turn(sub(L.knee, L.hip)));
    const flex = (v: V3) => rot(turn(v), Z, FLEX * by);
    return legTo(P, s, { ankle, dir: flex(L.dir), up: flex(L.up), knee: sub(knee, madd(L.hip, sub(ankle, L.hip), 0.5)) });
  };
  return { ...P, legs: { R: one('R'), L: one('L') } };
}
const [SOONER, FLEX] = [7, 52];
const toes: Lift3D = {
  open: { yaw: 26, pitch: 5 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: { bar: Z },
  hold: (P, { p, mode }) => (mode === 'bent' ? P : toesOver(P, sstep(0.45, 1, p))),
  build: bar(224),
  travel: (P) => P.legs.R.ball,
  curved: true,
  arcs: [hipArc, spine],
  marks: ['low', 'high', atHead],
  faults: { swing: swinging, bent: { at: (P) => both((s) => P.legs[s].ankle), r: 10, view: SIDE } },
  frame: over(224),
};

export const LIFTS: Record<string, Lift3D> = {
  'hanging-knee-raise': kneeRaise,
  'hanging-leg-raise': legRaise,
  'toes-to-bar': toes,
};
