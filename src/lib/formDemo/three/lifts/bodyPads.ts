import { Group } from 'three';
import { arm as armTo, type Pose, type Side } from '../../body';
import { add, madd, mul, neg, norm, sub, type V3 } from '../../math';
import { lay } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { backPad, crossBench, foot } from './benches';
import { hipArc, k, SIDE, spine, still } from './bodyweight';
import { offTrunk } from './clear';
import { at, footplate, pad, roller } from './machines';
import { atHead, beside, both, hands, lowBack } from './parts';

/** Bodyweight lifts on a bench or a pad: a hip thrust on one leg, two crunches on a sloping bench, and the back extension. */

const Z: V3 = [0, 0, 1];

/* ---------- single-leg hip thrust ---------- */

/** the near edge of the bench, under the shoulder blades, as in the other hip thrusts */
const EDGE: V3 = [-44, 45.5, 0];
/** Open hands resting on the belly, on its skin and not in it. */
const onBelly = (P: Pose): Pose => nudge(P, offTrunk(P, hands(P), 2.6));
const singleThrust: Lift3D = {
  open: { yaw: 28, pitch: 9 },
  more: [{ id: 'level', label: 'Side on', yaw: 0, pitch: 4 }],
  one: 'R',
  grip: { open: { R: 'loose', L: 'loose' }, curl: () => [8, 14] },
  hold: onBelly,
  build: still((kit, g) => crossBench(kit, g, EDGE[0] - 15, EDGE[1])),
  travel: (P) => add(P.legs.R.hip, [0, 0, 14]),
  arcs: [{ ...hipArc, label: 'Working hip', tag: (P) => madd(P.hip, P.pelvis.f, -22) }],
  marks: ['low', 'high', (P) => madd(P.legs.L.knee, P.legs.L.ant, 8)],
  faults: {
    toes: { at: (P) => [P.legs.R.heel], r: 8, view: SIDE },
    half: { at: (P) => [P.hip], r: 13, arc: 'hip', view: SIDE },
  },
  frame: [[-80, 30, 0]],
};

/* ---------- incline reverse crunch ---------- */

const SEAT: V3 = [16, 50, 0];
const TIP = 30;
/** the bar across the top of the bench */
const HANDLE: V3 = [-58, 82, 15];
const reverseCrunch: Lift3D = {
  open: { yaw: 32, pitch: 14 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: { bar: Z },
  build: still((kit, g) => {
    const on = backPad(kit, g, SEAT, -TIP, -73, 10, 11.6, 30);
    // two legs, joined along the floor, and the handle on its bracket
    kit.beam([on(-56, 0)[0], 1, 0], on(-56, -21), 6, 6, kit.frame, g);
    kit.beam([on(-4, 0)[0], 1, 0], on(-4, -21), 6, 6, kit.frame, g);
    kit.beam([on(-62, 0)[0], 3, 0], [on(4, 0)[0], 3, 0], 6, 6, kit.frame, g);
    foot(kit, g, on(-62, 0)[0], 54);
    foot(kit, g, on(4, 0)[0], 44);
    kit.beam(on(-64, -22), [HANDLE[0] - 4, HANDLE[1] - 13, 0], 5, 5, kit.frame, g);
    kit.beam([HANDLE[0] - 4, HANDLE[1] - 13, 0], at(HANDLE, 0), 4, 4, kit.frame, g);
    kit.rod(at(HANDLE, -23), at(HANDLE, 23), 1.6, kit.steel, g, 20);
    for (const s of [-1, 1]) {
      kit.rod(at(HANDLE, s * 9), at(HANDLE, s * 22), 1.85, kit.rubber, g, 20);
      kit.ball(at(HANDLE, s * 23), 1.95, kit.rubber, g);
    }
  }),
  travel: (P) => add(P.legs.R.knee, [0, 0, 7]),
  curved: true,
  arcs: [spine, { ...hipArc, tag: (P) => madd(P.hip, P.pelvis.f, -20) }],
  marks: [atHead, 'high', 'low'],
  faults: {
    knees: { at: (P) => [P.hip], r: 13, arc: 'spine', view: SIDE },
    drop: { at: (P) => [lowBack(P)], r: 13, view: SIDE, always: true },
  },
};

/* ---------- weighted decline crunch ---------- */

const DECLINE = 17;
const HIPS: V3 = [6, 60, 0];
const PLATE = 14;
/** The plate flat on the chest, its middle between the hands. */
const plateAt = (P: Pose): V3 => madd(hands(P), P.thorax.f, 0.6);
/** The hands on the rim of a plate that lies on the 3D chest, a little in front of the drawing's. */
const onChest = (P: Pose): Pose => {
  const { f, u } = P.thorax;
  return nudge(P, add(madd([0, 0, 0], f, CHEST), madd([0, 0, 0], u, -1)).map((v, i) => (i === 2 ? PLATE + 1.6 - P.arms.R.h[2] : v)) as unknown as V3);
};
const CHEST = 5;
const declineCrunch: Lift3D = {
  open: { yaw: 30, pitch: 13 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  grip: { open: { R: 'loose', L: 'loose' }, curl: () => [30, 34] },
  hold: onChest,
  build(kit, set, start) {
    const g = new Group();
    const on = backPad(kit, g, HIPS, DECLINE, -72, 10, 12, 30);
    // the high end's post carries the rollers, one behind the knees and one over the feet
    const { knee, ankle, ant } = start.legs.R;
    const down = norm(sub(at(ankle, 0), at(knee, 0)));
    const behind = norm([down[1], -down[0], 0]);
    const back = behind[0] * ant[0] + behind[1] * ant[1] > 0 ? neg(behind) : behind;
    const under = madd(madd(at(knee, 0), down, 9), back, 5.2 + 5.6);
    const over = madd(madd(at(ankle, 0), down, -5), back, -(3.8 + 4.6));
    roller(kit, g, under, 22, 5.6);
    roller(kit, g, over, 22, 4.6);
    const stem = madd(under, down, 26);
    kit.beam([under[0], 3, 0], under, 6, 6, kit.frame, g);
    kit.beam(on(2, -21), madd(under, [0, -1, 0], 26), 5, 5, kit.frame, g);
    kit.beam([under[0], stem[1] - 8, 0], over, 4, 4, kit.frame, g);
    kit.beam([on(-58, 0)[0], 1, 0], on(-58, -21), 6, 6, kit.frame, g);
    kit.beam([on(-58, 0)[0], 3, 0], [under[0], 3, 0], 6, 6, kit.frame, g);
    foot(kit, g, on(-58, 0)[0], 50);
    foot(kit, g, under[0], 54);
    set.add(g);
    kit.weld(g, false);
    const plate = kit.plate(PLATE, 3);
    set.add(plate);
    return { update: (P) => lay(plate, plateAt(P), P.thorax.f, P.thorax.u) };
  },
  travel: beside(20, (P) => madd(P.neck, P.thorax.f, 4)),
  curved: true,
  arcs: [spine, hipArc],
  marks: ['low', 'high', (P, _l, _h, s) => P.legs[s].toe],
  faults: {
    hips: { at: (P) => [P.hip], r: 13, arc: 'spine', view: SIDE, always: true },
    high: { at: (P) => both((s) => P.shoulder[s]), r: 9, view: SIDE },
  },
};

/* ---------- back extension ---------- */

/** the way down the legs, and out of their front: the frame leans at 45° */
const DOWN: V3 = norm([-1, -1, 0]);
const FRONT: V3 = norm([1, -1, 0]);
const HIP: V3 = [2, 88, 0];
/** where the middle of the pad's face is, down the legs from the hips and out in front of them: set right, on the thighs, and too high, on the belly */
const [SET, HIGH]: V3[] = [madd(madd([0, 0, 0], DOWN, 26), FRONT, 11.4), madd(madd([0, 0, 0], DOWN, 10), FRONT, 15.6)];
/** The equipment is only told the pose, so the mistake that moves the pad says so in it. */
type Padded = Pose & { tooHigh?: boolean };
const padded = (P: Pose, { mode }: { mode: string }): Padded => ({ ...upHigh(P), tooHigh: mode === 'pad' });
/** Arms crossed high, a hand on each shoulder: folded lower, as drawn, the forearms would meet the pad as the body bends over it. */
const upHigh = (P: Pose): Pose => {
  const { u, f, r } = P.thorax;
  const one = (s: Side, over: number) => {
    const hand = add(madd(madd(P.waist, u, 23 - 2.6 * over), f, 16.5 + 4 * over), [0, 0, -11 * k(s)]);
    return armTo(P, s, { hand, handDir: norm(madd(mul(u, 0.5), r, -k(s))), elbow: madd(madd(f, u, -0.7), r, 0.35 * k(s)), palm: neg(f) });
  };
  return { ...P, arms: { R: one('R', 0), L: one('L', 1) } };
};
const extension: Lift3D = {
  open: { yaw: 26, pitch: 10 },
  grip: { open: { R: 'loose', L: 'loose' } },
  hold: padded,
  build(kit, set, start) {
    const g = new Group();
    const { ankle, up } = start.legs.R;
    // the plate the feet stand on, square to the legs
    const sole = madd(madd(at(ankle, 0), up, -8.2), start.legs.R.dir, 5);
    footplate(kit, g, sole, up, 34, 48);
    roller(kit, g, madd(madd(at(ankle, 0), DOWN, -9), FRONT, -(4.8 + 4.6)), 23, 4.6);
    // the rail the pad slides on, from the plate's post up past the hips
    const rail = (down: number): V3 => madd(madd(HIP, DOWN, down), FRONT, 31);
    kit.beam(rail(18), rail(78), 6, 6, kit.frame, g);
    kit.beam(rail(76), madd(sole, up, -2), 6, 6, kit.frame, g);
    for (const s of [-1, 1]) {
      const r = madd(madd(at(ankle, 24 * s), DOWN, -9), FRONT, -9.4);
      kit.beam(r, madd(at(sole, 24 * s), up, -2), 3.4, 3.4, kit.frame, g);
    }
    const [low, high] = [rail(66), rail(22)];
    kit.beam([high[0], 1, 0], high, 6, 6, kit.frame, g);
    kit.beam([low[0] - 12, 3, 0], [high[0] + 14, 3, 0], 7, 6, kit.frame, g);
    foot(kit, g, low[0] - 12, 56);
    foot(kit, g, high[0] + 14, 60);
    set.add(g);
    kit.weld(g, false);
    // two halves with a gap between, on the carriage that sets their height
    const rest = new Group();
    const face = add(HIP, SET);
    for (const s of [-1, 1]) {
      const half = new Group();
      half.position.z = 10.6 * s;
      pad(kit, half, face, neg(FRONT), 22, 18, 7);
      rest.add(half);
    }
    kit.beam(madd(madd(face, FRONT, 12), DOWN, 0), madd(madd(face, FRONT, 12), DOWN, 22), 5, 14, kit.frame, rest);
    kit.beam(madd(madd(face, FRONT, 12), DOWN, 20), madd(madd(face, FRONT, 19), DOWN, 20), 8, 9, kit.frame, rest);
    set.add(rest);
    kit.weld(rest);
    return {
      update(P: Padded) {
        rest.position.set(...(P.tooHigh ? sub(HIGH, SET) : ([0, 0, 0] as const)));
      },
    };
  },
  travel: (P) => P.neck,
  curved: true,
  arcs: [hipArc],
  marks: ['low', 'high', (P, _l, _h, s: Side) => add(madd(add(HIP, SET), FRONT, 4), [0, 0, 20 * k(s)])],
  faults: {
    over: { at: (P) => [lowBack(P)], r: 13, view: SIDE },
    pad: { at: () => [add(HIP, HIGH)], r: 12, view: SIDE, always: true },
  },
  // (as high as the head goes, past straight)
  frame: [[22, 176, 0]],
};

export const LIFTS: Record<string, Lift3D> = {
  'single-leg-hip-thrust': singleThrust,
  'incline-reverse-crunch': reverseCrunch,
  'weighted-decline-crunch': declineCrunch,
  'back-extension': extension,
};
