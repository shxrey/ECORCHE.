import { Group, SphereGeometry } from 'three';
import type { Pose } from '../../body';
import { add, madd, mix3, norm, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { nudge, plant } from '../settle';
import { headUp } from './clear';
import { carry, elbowBend, hipArc, k, lower, MAT, mat, POINTED, SIDE, still, toWrist } from './bodyweight';
import { refoot, toesOn } from './machines';
import { atHead, beside, both, elbowTag, lowBack } from './parts';

/** On the floor: two push-ups, a wheel, a leg raise, and a leg curl with the heels on a ball. */

const Z: V3 = [0, 0, 1];
const FORWARD: V3 = [1, 0, 0];
const elbows: Lift3D['arcs'][number] = { id: 'elbow', label: 'Elbow', at: toWrist, r: 10, tag: elbowTag };
const bare = still(() => {});

/* ---------- push-ups ---------- */

/** the balls of the feet, which the body swings about */
const TOES: V3 = [-96, 0, 0];
/** Hands flat on the floor and the toes with them; the hands stay put when the hips sag, where the drawing's slide a little. */
const plank = (x: number, z: number, deg: number) => (P: Pose) => {
  const Q = lower(toesOn(P, FORWARD), TOES, -deg, [28, 64]);
  return plant(nudge(Q, [x - Q.arms.R.h[0], 3.5 - Q.arms.R.h[1], z - Q.arms.R.h[2]]), { surface: 0, fingers: FORWARD, tip: TOES });
};
/** the breastbone: what goes down to the floor */
const chest = (P: Pose): V3 => madd(P.waist, P.thorax.u, 17);
const sagging = { at: (P: Pose) => [P.hip], r: 13, view: SIDE };
const press = {
  open: { yaw: 32, pitch: 13 },
  build: bare,
  travel: beside(31, chest),
  arcs: [elbows],
  reads: { 'Elbow bend': elbowBend },
} satisfies Partial<Lift3D>;

const pushUp: Lift3D = {
  ...press,
  grip: { open: { R: { fingers: [1, 0, 0.12] }, L: { fingers: [1, 0, -0.12] } } },
  hold: plank(32, 29, 3),
  marks: [atHead, 'low', 'high'],
  faults: { sag: sagging, half: { at: (P) => [chest(P)], r: 11, arc: 'elbow', view: SIDE } },
};

const diamond: Lift3D = {
  ...press,
  // (turned in until the thumbs and first fingers meet)
  grip: { open: { R: { fingers: [1, 0, -0.42] }, L: { fingers: [1, 0, 0.42] } } },
  hold: plank(26, 7, 3.5),
  marks: [atHead, 'low', 'high'],
  faults: { sag: sagging, flare: { at: (P) => both((s) => P.arms[s].e), r: 8, view: { yaw: 58, pitch: 16 } } },
};

/* ---------- ab wheel ---------- */

const WHEEL = 9;
/** the knees rest on the floor in 3D, this much higher than the drawing's, the insteps down behind them */
const KNEES = 2.6;
const wheel: Lift3D = {
  open: { yaw: 34, pitch: 11 },
  grip: { bar: Z },
  hold: (P) => nudge(refoot(carry(P, [0, KNEES, 0]), (L) => ({ ankle: L.ankle, ...POINTED })), [0, WHEEL - KNEES - P.arms.R.h[1], 1.6]),
  build(kit, set) {
    const g = new Group();
    kit.rod([0, 0, -3.2], [0, 0, 3.2], WHEEL, kit.rubber, g, 48);
    for (const s of [-1, 1]) {
      kit.rod([0, 0, 2.6 * s], [0, 0, 3.7 * s], WHEEL - 2, kit.frame, g, 40);
      kit.hoop([0, 0, 3.7 * s], WHEEL - 2.3, 0.3, kit.steel, g);
      kit.rod([0, 0, 3 * s], [0, 0, 5 * s], 2.6, kit.steel, g, 24);
      // (holes round the hub, so it's seen to turn)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI;
        const [x, y] = [4.6 * Math.cos(a), 4.6 * Math.sin(a)];
        kit.rod([x, y, 3.4 * s], [x, y, 4 * s], 1.15, kit.steel, g, 16);
      }
      kit.rod([0, 0, 4.6 * s], [0, 0, 18.4 * s], 1.6, kit.rubber, g, 20);
      kit.ball([0, 0, 18.4 * s], 2, kit.rubber, g);
    }
    kit.weld(g);
    set.add(g);
    return {
      update(P) {
        const x = (P.arms.R.h[0] + P.arms.L.h[0]) / 2;
        g.position.set(x, WHEEL, 0);
        g.rotation.z = -x / WHEEL;
      },
    };
  },
  travel: beside(23),
  arcs: [{ ...hipArc, label: 'Hips' }],
  marks: [(P) => madd(P.legs.R.knee, FORWARD, 7), 'low', 'high'],
  faults: { sag: { at: (P) => [lowBack(P)], r: 13, view: SIDE }, short: { at: (P) => [add(P.arms.R.h, [0, 0, 0])], r: 12, view: SIDE } },
  rolls: true,
};

/* ---------- lying leg raise ---------- */

/** On a mat, the hands flat under the edges of the hips, which rest on them. */
const UNDER = 3;
const legRaise: Lift3D = {
  open: { yaw: 24, pitch: 14 },
  grip: { open: { R: { fingers: FORWARD }, L: { fingers: FORWARD } } },
  hold(P) {
    const Q = carry(P, [0, UNDER, 0]);
    return plant(nudge(Q, [-4, 0, 13 - Q.arms.R.h[2]]), { surface: MAT, fingers: FORWARD });
  },
  build: still((kit, g) => mat(kit, g, -88, 44)),
  travel: (P) => P.legs.R.ankle,
  curved: true,
  arcs: [{ ...hipArc, tag: (P) => madd(P.hip, norm(mix3([-0.5, 0.86, 0], P.legs.R.dir, 0.1)), 30) }],
  marks: [atHead, 'high', 'low'],
  faults: {
    bent: { at: (P) => both((s) => P.legs[s].knee), r: 10, view: SIDE },
    high: { at: (P) => both((s) => P.legs[s].ankle), r: 9, arc: 'hip', view: SIDE },
  },
};

/* ---------- leg curl on a ball ---------- */

const BALL = 24;
/** from the ankle to the middle of the ball its heel is on */
const ON = 30.5;
const ballAt = (P: Pose): number => {
  const [x, y] = P.legs.R.ankle;
  return x + Math.sqrt(Math.max(0, ON * ON - (y - BALL) ** 2));
};
const ballCurl: Lift3D = {
  open: { yaw: 30, pitch: 11 },
  grip: { open: { R: { fingers: FORWARD }, L: { fingers: FORWARD } } },
  // (the head rests on the floor, the chin tucked, as the hips go up)
  hold: (P) => plant(headUp(P, 10), { surface: 0, fingers: FORWARD }),
  build(kit, set) {
    const ball = kit.mesh(kit.keep(new SphereGeometry(BALL, 56, 36)), kit.pad, set);
    // the ribs round it, which show it turning
    const g = new Group();
    for (const z of [-15, -9, -3, 3, 9, 15]) kit.hoop([0, 0, z], Math.sqrt(BALL * BALL - z * z), 0.26, kit.stitch, g);
    for (const turn of [0, 1]) kit.hoop([0, 0, 0], BALL, 0.3, kit.stitch, g).rotation.set(0, Math.PI / 2, 0, 'ZYX').z = (turn * Math.PI) / 2;
    kit.weld(g);
    set.add(g);
    return {
      update(P) {
        const x = ballAt(P);
        ball.position.set(x, BALL, 0);
        g.position.set(x, BALL, 0);
        g.rotation.z = -x / BALL;
      },
    };
  },
  travel: (P) => [ballAt(P), BALL, 26],
  arcs: [
    { id: 'knee', label: 'Knee', at: (P, s) => [P.legs[s].hip, P.legs[s].knee, P.legs[s].ankle], r: 12, tag: (P, s) => add(madd(P.legs[s].knee, P.legs[s].ant, 11), [0, 4, 3 * k(s)]) },
    { ...hipArc, tag: (P) => madd(P.hip, P.pelvis.f, 24) },
  ],
  marks: [(P) => madd(P.hip, P.pelvis.f, -15), 'high', 'low'],
  faults: {
    hips: { at: (P) => [P.hip], r: 14, arc: 'hip', view: SIDE },
    short: { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'knee', view: SIDE },
  },
  frame: [[104, 24, 0]],
  rolls: true,
};

export const LIFTS: Record<string, Lift3D> = {
  'push-up': pushUp,
  'diamond-push-up': diamond,
  'ab-wheel-rollout': wheel,
  'lying-leg-raise': legRaise,
  'stability-ball-leg-curl': ballCurl,
};
