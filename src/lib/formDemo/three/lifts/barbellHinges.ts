import { Group } from 'three';
import type { Pose } from '../../body';
import { madd, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { clear, headUp } from './clear';
import { atBack, atHip, atKnee, bar, beside, both, HEAVY, hands, hip, hipTag, knee, kneeTag, LOADED, lowBack, plates } from './parts';

/** Hinges with a barbell, from the floor, the thighs, a rack or the upper back, and the glute bridge. */

const oneEach = bar(LOADED);
const twoEach = bar(HEAVY);
const joints: Lift3D['arcs'] = [
  { id: 'hip', label: 'Hip', at: hip, r: 14, tag: hipTag },
  { id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag },
];
const SIDE = { yaw: 8, pitch: 5 };
const FRONT = { id: 'front', label: 'Front', yaw: 90, pitch: 5 };
const rounded: Lift3D['faults'][string] = { at: (P) => [madd(madd(P.waist, P.lumbar.f, -3), P.lumbar.u, -4)], r: 12 };
const upperBack = (P: Pose): V3[] => [madd(madd(P.waist, P.thorax.u, 14), P.thorax.f, -5)];
const kneesBend: Lift3D['faults'][string] = { at: (P) => both((s) => P.legs[s].knee), r: 9, arc: 'knee' };
const barStrays: Lift3D['faults'][string] = { at: (P) => both((s) => P.arms[s].h), r: 8, view: SIDE };

/** the bar slides on the front of the legs, never through them */
const onLegs = (P: Pose) => clear(P, { hang: true, low: 22.5 });

/** the top of the back, where a bar on it sits */
const behindNeck = (P: Pose): V3 => madd(madd(P.neck, P.thorax.f, -11), P.thorax.u, 2);

/* ---------- Romanian deadlift ---------- */

const rdl: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [FRONT],
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build: oneEach.build,
  ghost: oneEach.ghost,
  travel: (P, s) => [hands(P)[0], hands(P)[1], P.arms[s].h[2] * 1.45],
  arcs: joints,
  marks: [(P) => madd(P.head, P.headF.u, 9), atHip, 'low', 'high'],
  faults: {
    round: rounded,
    squat: kneesBend,
    drift: barStrays,
    lean: { at: (P) => [P.waist], r: 11, arc: 'hip', view: SIDE },
  },
  plumb: { x: 5, top: 120 },
  wide: plates(10, 50, 88),
};

/* ---------- snatch-grip Romanian deadlift ---------- */

const snatch: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [FRONT],
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build: oneEach.build,
  ghost: oneEach.ghost,
  travel: beside(57),
  arcs: joints,
  marks: [atHip, 'high', (P) => madd(madd(P.waist, P.thorax.u, 21), P.thorax.f, -18)],
  faults: { drift: barStrays, round: { at: upperBack, r: 12 } },
  plumb: { x: 5, top: 120 },
  wide: plates(10, 50, 96),
};

/* ---------- stiff-leg deadlift ---------- */

const stiff: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build: oneEach.build,
  ghost: oneEach.ghost,
  travel: beside(34),
  arcs: joints,
  marks: [atKnee, atHip, 'high'],
  faults: { round: rounded, squat: kneesBend },
  plumb: { x: 5, top: 120 },
  wide: plates(10, 40, 88),
};

/* ---------- conventional deadlift ---------- */

const conventional: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [FRONT],
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build: twoEach.build,
  ghost: twoEach.ghost,
  travel: beside(36),
  arcs: joints,
  marks: [atBack, 'high', 'low'],
  faults: { round: rounded, hips: { at: (P, s) => [P.legs[s].hip], r: 11, arc: 'knee', view: SIDE } },
  plumb: { x: 5, top: 120 },
  wide: plates(11, 23, 82),
};

/* ---------- sumo deadlift ---------- */

const sumoBar = bar({ half: 108, sleeve: 78, plates: HEAVY.plates.map(([z, r, t]) => [z + 8, r, t]) });
const sumo: Lift3D = {
  open: { yaw: 46, pitch: 9 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 3 }],
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build: sumoBar.build,
  ghost: sumoBar.ghost,
  travel: beside(26),
  // (the hip to the middle of a thigh that splays, as the readout under the picture measures it)
  arcs: [{ ...joints[0], at: (P, s) => [P.neck, P.hip, P.legs[s].knee] }, joints[1]],
  marks: [(P, _l, _h, s) => P.legs[s].ball, 'high', atHip],
  faults: { short: { ...barStrays, view: undefined }, lean: { at: (P) => [P.neck], r: 11, arc: 'hip', view: SIDE } },
  plumb: { x: 5, top: 120 },
  wide: plates(11, 23, 90),
};

/* ---------- rack pull ---------- */

/** the pins' height, where the bar rests on them */
const PIN = 46;
const [POST, WIDE, TALL] = [46, 56, 190];
const rack: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  more: [FRONT],
  grip: { bar: [0, 0, 1] },
  hold: onLegs,
  build(kit, set) {
    const g = new Group();
    const pin = PIN - 1.4 - 1.7;
    for (const k of [-1, 1]) {
      const behind = kit.screen([0, 0, k]);
      const [frame, steel] = [behind(kit.frame, 0.14), behind(kit.steel, 0.4)];
      for (const x of [-POST, POST]) {
        kit.beam([x, 0, k * WIDE], [x, TALL, k * WIDE], 6, 6, frame, g);
        // the collar the pin goes through
        kit.box([x, pin, k * WIDE], [7.4, 6, 7.4], 0.8, frame, g);
      }
      kit.rod([-POST - 6, pin, k * WIDE], [POST + 6, pin, k * WIDE], 1.7, steel, g);
      kit.beam([-POST, 3, k * WIDE], [POST, 3, k * WIDE], 6, 6, frame, g);
      kit.beam([-POST, TALL, k * WIDE], [POST, TALL, k * WIDE], 6, 6, frame, g);
    }
    // it's joined up behind the lifter
    for (const y of [3, TALL]) kit.beam([-POST, y, -WIDE], [-POST, y, WIDE], 6, 6, kit.frame, g);
    set.add(g);
    kit.weld(g, false);
    return rackBar.build(kit, set);
  },
  ghost: (kit, set, glass) => rackBar.ghost(kit, set, glass),
  travel: beside(38),
  arcs: joints,
  marks: [atBack, 'high', 'low'],
  faults: { round: { at: upperBack, r: 12 }, lean: { at: (P) => [P.waist], r: 11, arc: 'hip', view: SIDE } },
  plumb: { x: 5, top: 120 },
  wide: plates(11, 46, 82),
};
const rackBar = bar({ half: 104, sleeve: 74, plates: HEAVY.plates.map(([z, r, t]) => [z + 5, r, t]) });

/* ---------- good morning ---------- */

const morning: Lift3D = {
  open: { yaw: 25, pitch: 9 },
  grip: { bar: [0, 0, 1] },
  build: oneEach.build,
  ghost: oneEach.ghost,
  travel: beside(52),
  arcs: joints,
  marks: [behindNeck, 'low', atHip],
  faults: { round: rounded, squat: kneesBend },
  plumb: { x: 5, top: 150 },
  wide: plates(0, 110, 146),
};

/* ---------- glute bridge ---------- */

const bridgeBar = bar(LOADED, { fit: (kit, g) => void kit.rod([0, 0, -21], [0, 0, 21], 4.2, kit.pad, g, 28) });
const bridge: Lift3D = {
  open: { yaw: 24, pitch: 12 },
  grip: { bar: [0, 0, 1] },
  // the back of the head stays on the floor
  hold: (P) => headUp(P, 10),
  build: bridgeBar.build,
  ghost: bridgeBar.ghost,
  travel: beside(44),
  // (the hips finish a little past straight, where their angle would start to fall again)
  arcs: [joints[1]],
  marks: [atKnee, 'high', 'low'],
  faults: {
    half: { at: (P, s) => [P.legs[s].hip], r: 11, view: SIDE },
    arch: { at: (P) => [lowBack(P)], r: 11, view: SIDE },
  },
  // (seen this close, the ends of the bar need their room too)
  wide: [...plates(0, 30, 50), [-6, 50, 104], [-6, 50, -104]],
};

export const LIFTS: Record<string, Lift3D> = {
  'barbell-rdl': rdl,
  'snatch-grip-rdl': snatch,
  'stiff-leg-deadlift': stiff,
  'conventional-deadlift': conventional,
  'sumo-deadlift': sumo,
  'rack-pull': rack,
  'good-morning': morning,
  'barbell-glute-bridge': bridge,
};
