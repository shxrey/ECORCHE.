import { Group } from 'three';
import { madd, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { at, backrest, stackBeside } from './machines';
import { atElbow, atHead, atHip, both } from './parts';
import { axleFor, elbows, grip, headrest, housing, settled, stool, swung } from './swings';

/** Machines that are pressed sitting down: forward, up and forward, overhead, and down beside the hips. */

const SIDE = { yaw: 8, pitch: 5 };
const FRONT = { yaw: 80, pitch: 6 };
const travel: Lift3D['travel'] = (P) => P.arms.R.h;
const eachHand = { at: (P) => both((s) => P.arms[s].h), r: 9, arc: 'elbow', view: SIDE } satisfies Lift3D['faults'][string];
const eachShoulder = { at: (P) => both((s) => P.shoulder[s]), r: 10, view: SIDE } satisfies Lift3D['faults'][string];
const eachElbow = { at: (P) => both((s) => P.arms[s].e), r: 9, view: FRONT } satisfies Lift3D['faults'][string];

/* ---------- chest press ---------- */

const CHEST: V3 = [19, 94, 36];
const chestAxle = axleFor([41, 22, 38], CHEST, [49, 95, 22]);
const chestArms = swung(chestAxle, CHEST, [0, 1, 0]);
const chest: Lift3D = {
  ...chestArms,
  open: { yaw: 40, pitch: 10 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 52, -36, 14, [84, 30]);
    const on = backrest(kit, still, settled(start), 4, 60);
    kit.beam([-36, 3, 0], on(30, 13), 6, 6, kit.frame, still);
    const { hub } = chestAxle;
    for (const k of [-1, 1]) {
      kit.beam([-36, 3, 38 * k], [54, 3, 38 * k], 6, 5, kit.frame, still);
      kit.box([54, 2.8, 38 * k], [2.4, 5.6, 7], 0.8, kit.rubber, still);
      kit.beam([hub[0], 3, 38 * k], at(hub, 38 * k), 6, 4, kit.frame, still);
      housing(kit, still, hub, 38 * k);
    }
    set.add(still);
    kit.weld(still, false);
    const move = chestArms.arms(kit, set, (g, k, near) => {
      const h = at(CHEST, k * CHEST[2]);
      const foot: V3 = [h[0] + 0.6, h[1] - 12, h[2]];
      kit.beam(at(hub, k * 38), foot, 5.4, 4, near(kit.frame, 0.35), g);
      grip(kit, g, h, [0, 1, 0], 12, 10);
    });
    const raise = stackBeside(kit, set, -62, 0, 124, 0);
    return {
      update(P) {
        move(P);
        raise(chestArms.turned(P) * 0.9);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { short: eachHand, reach: eachShoulder },
};

/* ---------- incline press ---------- */

const UPPER: V3 = [-4, 98, 35];
const upperAxle = axleFor([-34, 157, 40], UPPER, [22, 129, 16]);
const upperArms = swung(upperAxle, UPPER, [0, 0, -1]);
const inclined: Lift3D = {
  ...upperArms,
  open: { yaw: 42, pitch: 10 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 52, -56, 12, [96, 44]);
    const on = backrest(kit, still, settled(start), 4, 62);
    kit.beam([-6, 38, 0], on(10, 10.4), 5, 5, kit.frame, still);
    const { hub } = upperAxle;
    const mast = -54;
    kit.beam([mast, hub[1], -48], [mast, hub[1], 48], 6, 6, kit.frame, still);
    kit.beam([mast, 78, 0], on(46, 12), 5, 5, kit.frame, still);
    kit.beam([mast, 78, -44], [mast, 78, 44], 5, 5, kit.frame, still);
    for (const k of [-1, 1]) {
      kit.beam([mast, 3, 44 * k], [mast, hub[1], 44 * k], 7, 6, kit.frame, still);
      kit.beam([mast, hub[1], 47 * k], at(hub, 47 * k), 5, 4, kit.frame, still);
      housing(kit, still, hub, 47 * k);
    }
    set.add(still);
    kit.weld(still, false);
    const move = upperArms.arms(kit, set, (g, k, near) => {
      const h = at(UPPER, k * UPPER[2]);
      const out = at(h, k * 47);
      kit.beam(at(hub, k * 47), out, 5.4, 4, near(kit.frame, 0.35), g);
      grip(kit, g, h, [0, 0, -k], 12, 9);
    });
    const raise = stackBeside(kit, set, -74, 0, 124, 0);
    return {
      update(P) {
        move(P);
        raise(upperArms.turned(P) * 0.7);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { short: eachHand, shrug: eachShoulder },
  // (the top of the machine, where its arms hang)
  frame: [[-54, 162, 48], [-54, 162, -48]],
};

/* ---------- shoulder press ---------- */

const CHIN: V3 = [4, 119, 36];
const overAxle = axleFor([-70, 132, 44], CHIN, [-2, 162, 31]);
const overArms = swung(overAxle, CHIN, [0, 0, -1]);
const overhead: Lift3D = {
  ...overArms,
  bend: true,
  open: { yaw: 44, pitch: 7 },
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 55, -52, 30, [70, 52]);
    const on = backrest(kit, still, start, 4, 58);
    headrest(kit, still, on, 70, 5);
    kit.beam([-26, 3, 0], on(30, 13), 6, 6, kit.frame, still);
    const { hub } = overAxle;
    kit.beam(at(hub, -48), at(hub, 48), 6, 6, kit.frame, still);
    kit.beam(on(58, 12), at(hub, 0), 5, 5, kit.frame, still);
    for (const k of [-1, 1]) housing(kit, still, hub, 48 * k);
    set.add(still);
    kit.weld(still, false);
    const move = overArms.arms(kit, set, (g, k, near) => {
      const h = at(CHIN, k * CHIN[2]);
      kit.beam(at(hub, k * 47), at(h, k * 47), 5.4, 4, near(kit.frame, 0.35), g);
      grip(kit, g, h, [0, 0, -k], 11, 9);
    });
    const raise = stackBeside(kit, set, -70, 0, 150, 0);
    return {
      update(P) {
        move(P);
        raise(overArms.turned(P) * 1.2);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHip, atElbow, 'low', 'high'],
  faults: {
    flare: eachElbow,
    // (the ribs, flaring up)
    arch: { at: (P) => [madd(P.waist, P.thorax.f, 11)], r: 12, view: SIDE },
    half: eachHand,
    shrug: { ...eachShoulder, view: FRONT },
    bounce: { at: (P) => both((s) => P.arms[s].h), r: 9, always: true },
  },
};

/* ---------- dip ---------- */

const BESIDE: V3 = [5, 63, 27];
const dipAxle: ReturnType<typeof axleFor> = { hub: [-52, 53.5, 38], along: [0, 0, 1] };
/** (tipped up at the front while the arms are bent, as the forearms are) */
const LIE: V3 = [0.848, 0.53, 0];
const dipArms = swung(dipAxle, BESIDE, LIE);
const dip: Lift3D = {
  ...dipArms,
  open: { yaw: -30, pitch: 9 },
  more: [
    { id: 'side', label: 'Side', yaw: 0, pitch: 4 },
    { id: 'front', label: 'Front', yaw: 90, pitch: 6 },
  ],
  build(kit, set, start) {
    const still = new Group();
    stool(kit, still, 56, -52, 30, [84, 52]);
    const on = backrest(kit, still, start, 4, 48, 26);
    kit.beam([-30, 3, 0], on(26, 13), 6, 6, kit.frame, still);
    const { hub } = dipAxle;
    kit.beam([hub[0], 3, 0], [hub[0], hub[1], 0], 7, 7, kit.frame, still);
    kit.beam(at(hub, -38), at(hub, 38), 6, 6, kit.frame, still);
    for (const k of [-1, 1]) housing(kit, still, hub, 38 * k);
    set.add(still);
    kit.weld(still, false);
    const move = dipArms.arms(kit, set, (g, k, near) => {
      const h = at(BESIDE, k * BESIDE[2]);
      const heel: V3 = [h[0] - LIE[0] * 9, h[1] - LIE[1] * 9, h[2]];
      const frame = near(kit.frame, 0.35);
      const elbow = at([heel[0] - 5, heel[1] - 3, 0], k * 38);
      kit.beam(at(hub, k * 38), elbow, 5.4, 4, frame, g);
      kit.beam(elbow, heel, 4, 3.6, frame, g);
      grip(kit, g, h, LIE, 9, 8);
    });
    const raise = stackBeside(kit, set, -74, 0, 124, 0);
    return {
      update(P) {
        move(P);
        raise(-dipArms.turned(P) * 1.4);
      },
    };
  },
  travel,
  arcs: elbows,
  marks: [atHead, 'high', 'low'],
  faults: { flare: { ...eachElbow, view: { yaw: -80, pitch: 10 } }, short: { ...eachHand, view: { yaw: -10, pitch: 5 } } },
};

export const LIFTS: Record<string, Lift3D> = {
  'machine-chest-press': chest,
  'incline-machine-press': inclined,
  'machine-shoulder-press': overhead,
  'machine-dip': dip,
};
