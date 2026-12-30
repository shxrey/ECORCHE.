import type { Pose, Side } from '../../body';
import { add, angleAt, clamp, madd, mix3, norm, sstep, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { handles, sharedHandle } from './handles';
import { atElbow, atHip, both, elbow, elbowTag, hands } from './parts';
import type { Handle } from './cables';

/** One handle on one column's cable: curls, a row, side raises, triceps, and two that both hands hold. */

const SIDE = { yaw: 8, pitch: 5 };
const RIGHT: readonly Side[] = ['R'];
const hand = (P: Pose): V3 => P.arms.R.h;
const beyond = (P: Pose): V3 => add(hand(P), [0, 0, 11]);
const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
const strays = { at: (P) => [P.arms.R.e], r: 8, view: SIDE } satisfies Lift3D['faults'][string];
const short = { at: (P) => [hand(P)], r: 8, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
const leans = { at: (P) => [P.neck], r: 11, view: SIDE } satisfies Lift3D['faults'][string];

const FORWARD: V3 = [1, 0, 0];
const UP: V3 = [0, 1, 0];
const OUT: V3 = [0, 0, 1];

/* ---------- curls ---------- */

const BEHIND = handles({ column: { x: -84, z: 30, y: 14, reach: 22, yaw: 180, swivel: true }, sides: RIGHT, thumb: () => OUT });
const bayesian: Lift3D = {
  ...BEHIND,
  // the hand passes beside the hip, not through it
  hold: (P) => BEHIND.hold(nudge(P, [0, 0, 5], RIGHT)),
  open: { yaw: 30, pitch: 7 },
  one: 'R',
  travel: beyond,
  arcs: elbows,
  marks: [atHip, 'high', 'low'],
  faults: { elbow: strays, short, swing: leans },
};

/** from palm in to palm up as the elbow bends */
const turnsUp = (P: Pose): V3 => {
  const { s, e, h } = P.arms.R;
  return norm(mix3(FORWARD, OUT, clamp((166 - angleAt(s, e, h)) / 45, 0, 1)));
};
const single: Lift3D = {
  ...handles({ column: { x: -46, z: 30, y: 11, reach: 22, yaw: 180, swivel: true }, sides: RIGHT, thumb: turnsUp }),
  open: { yaw: 32, pitch: 7 },
  one: 'R',
  travel: beyond,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { elbow: strays, short },
};

/* ---------- a row ---------- */

const row: Lift3D = {
  ...handles({ column: { x: 128, z: 25, y: 132, reach: 22, swivel: true }, sides: RIGHT, thumb: () => UP }),
  open: { yaw: 26, pitch: 8 },
  one: 'R',
  travel: beyond,
  arcs: elbows,
  marks: ['low', atElbow, atHip],
  faults: { fault: leans, flare: { ...strays, view: { yaw: 62, pitch: 20 } } },
};

/* ---------- side raises ---------- */

/** how far the upper arm has come up from hanging straight down */
const lift: Lift3D['arcs'][number] = {
  id: 'arm',
  label: 'Arm lift',
  at: (P) => [madd(P.arms.R.s, UP, -30), P.arms.R.s, P.arms.R.e],
  r: 17,
  tag: (P) => add(P.arms.R.s, [0, -24, 16]),
};
const FRONT = { yaw: 84, pitch: 5 };
const raise: Lift3D = {
  ...handles({ column: { x: 72, z: 24, y: 13, reach: 22, swivel: true }, sides: RIGHT, thumb: () => FORWARD }),
  open: { yaw: 58, pitch: 8 },
  one: 'R',
  travel: (P) => add(hand(P), [9, 0, 0]),
  arcs: [lift],
  marks: ['low', 'high', atElbow],
  faults: {
    shrug: { at: (P) => [P.shoulder.R], r: 9, view: FRONT },
    high: { at: (P) => [hand(P)], r: 8, arc: 'arm', view: FRONT },
    swing: { at: (P) => [P.neck], r: 11, view: FRONT },
  },
};
const crossbody: Lift3D = {
  ...raise,
  across: true,
  ...handles({ column: { x: 18, z: -76, y: 13, reach: 22, yaw: 90, swivel: true }, sides: RIGHT, thumb: () => FORWARD }),
};

/* ---------- triceps ---------- */

/** The rubber stop on the end of the cable, held on its own: the cable comes out by the thumb. */
const ball: Handle = {
  reach: 7.6,
  make(kit, ghost) {
    const g = kit.ropeEnd(ghost);
    kit.rod([0, 0, 5.6], [0, 0, 7.8], 1.1, ghost ?? kit.steel, g, 14);
    kit.weld(g);
    return g;
  },
};
const kickback: Lift3D = {
  ...handles({ column: { x: 116, z: 27, y: 11, reach: 22, swivel: true }, sides: RIGHT, what: ball }),
  open: { yaw: 20, pitch: 9 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  one: 'R',
  travel: beyond,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: { drop: strays, short },
};

const extension: Lift3D = {
  ...handles({ column: { x: 22, z: -96, y: 198, reach: 22, yaw: 90, swivel: true }, sides: RIGHT, thumb: () => FORWARD }),
  open: { yaw: 66, pitch: 7 },
  one: 'R',
  across: true,
  travel: (P) => add(hand(P), [10, 0, 0]),
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: {
    elbow: { ...strays, view: FRONT },
    short: { ...short, view: FRONT },
    lean: leans,
  },
};

/* ---------- both hands on one handle: a woodchop and a press that resists turning ---------- */

const flat = (v: V3): V3 => norm([v[0], 0, v[2]]);
/** how far the chest has turned from straight ahead, as the number under the picture measures it */
const turned: Lift3D['arcs'][number] = {
  id: 'turn',
  label: 'Torso turn',
  at: (P) => [madd(P.neck, FORWARD, 30), P.neck, madd(P.neck, flat(P.thorax.f), 30)],
  r: 30,
  tag: (P) => madd(P.neck, flat(P.thorax.f), 40),
};
const chop: Lift3D = {
  ...sharedHandle({ x: 36, z: -116, y: 196, reach: 22, yaw: 90, swivel: true }),
  open: { yaw: 64, pitch: 9 },
  across: true,
  travel: hands,
  arcs: [turned],
  marks: [(P) => P.legs.R.ball, 'high', 'low'],
  faults: {
    arms: { at: (P) => both((s) => P.shoulder[s]), r: 9, arc: 'turn', view: { yaw: 74, pitch: 26 } },
    fold: { at: (P) => [P.neck], r: 11, view: SIDE },
  },
};
/** 1 with the hands at the breastbone, 0 once they're pressed out */
const atChest = (P: Pose) => 1 - sstep(16, 44, hands(P)[0]);
const PRESSED = sharedHandle({ x: 36, z: -128, y: 134, reach: 22, yaw: 90, swivel: true }, (P) => [-0.7 * atChest(P), 1, 0]);
const pallof: Lift3D = {
  ...PRESSED,
  bend: true,
  // the fists start against the breastbone, not in it
  hold: (P) => PRESSED.hold(nudge(P, [6 * atChest(P), 0, 0])),
  open: { yaw: 50, pitch: 10 },
  more: [{ id: 'top', label: 'Top', yaw: 90, pitch: 80 }],
  across: true,
  travel: hands,
  arcs: elbows,
  marks: ['low', 'high', atElbow],
  faults: {
    fault: { at: (P) => [hands(P)], r: 10, view: { yaw: 80, pitch: 45 } },
    short: { at: (P) => [hands(P)], r: 10, arc: 'elbow', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'bayesian-curl': bayesian,
  'single-arm-cable-curl': single,
  'single-arm-cable-row': row,
  'cable-lateral-raise': raise,
  'crossbody-lateral-raise': crossbody,
  'cable-kickback': kickback,
  'crossbody-cable-extension': extension,
  'cable-woodchop': chop,
  'pallof-press': pallof,
};
