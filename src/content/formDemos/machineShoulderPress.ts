import { arms, footAngles, legs, pose, sign, SIDES, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, capsule, floor, guide, label, path, track, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, PROGRAM_TEMPO, type Demo } from '@/lib/formDemo/demo';
import { angleAt, DEG, madd, mix, mix3, norm, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';

/**
 * Seated Machine Shoulder Press (legs-a1): the prototype the program's author
 * approved (27 Nov 2026), moved onto the shared player.
 */

const SEAT = 46;
const HIP: V3 = [0, SEAT + 9, 0];
const LEAN = -10; // the back pad leans back 10°

// Relative to each shoulder joint (x forward, y up, z outward): where the grips and elbows are at the bottom and top.
const HAND_BOTTOM: V3 = [13.8, 15.7, 17.7];
const HAND_TOP: V3 = [7, 58.7, 12.9];
const ELBOW_BOTTOM: V3 = [13.8, -15, 22];
const ELBOW_TOP: V3 = [6.3, 27.2, 11];

const base = trunk({ hip: HIP, lean: LEAN });
const S0 = base.shoulder.R;

// The grips swing on an arc around a pivot behind the seat (as a real machine does).
const HB = [S0[0] + HAND_BOTTOM[0], S0[1] + HAND_BOTTOM[1]] as const;
const HT = [S0[0] + HAND_TOP[0], S0[1] + HAND_TOP[1]] as const;
const MID = [(HB[0] + HT[0]) / 2, (HB[1] + HT[1]) / 2];
const DV = [HT[0] - HB[0], HT[1] - HB[1]];
const DL = Math.hypot(DV[0], DV[1]);
const NV = [DV[1] / DL, -DV[0] / DL];
const PIV = [MID[0] - 80 * NV[0], MID[1] - 80 * NV[1]];
const RAD = Math.hypot(HB[0] - PIV[0], HB[1] - PIV[1]);
const TH_B = Math.atan2(HB[1] - PIV[1], HB[0] - PIV[0]);
const TH_T = Math.atan2(HT[1] - PIV[1], HT[0] - PIV[0]);

function grip(p: number, side: Side, sh: V3): V3 {
  const th = TH_B + (TH_T - TH_B) * p;
  const z = sh[2] + sign(side) * mix(HAND_BOTTOM[2], HAND_TOP[2], p);
  return [PIV[0] + RAD * Math.cos(th), PIV[1] + RAD * Math.sin(th), z];
}

function at(p: number, mode: string): Pose {
  let pp = p;
  let arch = 0;
  let shrug = 0;
  if (mode === 'half') pp = 0.42 + 0.58 * p;
  if (mode === 'arch') arch = 0.8 + 0.2 * smooth(p);
  if (mode === 'shrug') {
    shrug = sstep(0.72, 1, p);
    pp = p + 0.17 * shrug;
  }
  const t = trunk({ hip: HIP, lean: LEAN + 13 * arch, lumbar: -14 * arch, thoracic: -3 * arch, elev: 4.5 * shrug });
  const q = Math.min(1, pp);
  const spec = (side: Side) => {
    const k = sign(side);
    const pole = mode === 'flare' ? mix3([0, -12, 28], [0, 27, 13], q) : mix3(ELBOW_BOTTOM, ELBOW_TOP, q);
    return { hand: grip(pp, side, t.shoulder[side]), elbow: [pole[0], pole[1], pole[2] * k] as V3, palm: [1, 0, 0] as V3 };
  };
  const L = legs(t, { foot: [55, 0, 15], ...footAngles('R', 0, 10) }, { foot: [55, 0, -15], ...footAngles('L', 0, 10) });
  return pose(t, arms(t, spec('R'), spec('L')), L);
}

const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const upperArmLift = (P: Pose) => {
  const ua = sub(P.arms.R.e, P.arms.R.s);
  return Math.asin(Math.max(-1, Math.min(1, ua[1] / Math.hypot(ua[0], ua[1], ua[2])))) / DEG;
};
const elbowsForward = (P: Pose) => {
  const ua = sub(P.arms.R.e, P.arms.R.s);
  return Math.atan2(ua[0], Math.abs(ua[2])) / DEG;
};

const T = PROGRAM_TEMPO;

export const machineShoulderPress: Demo = {
  id: 'machine-shoulder-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'frontDelt', act: 0.85 },
    { m: 'sideDelt', act: 0.35 },
    { m: 'upperChest', act: 0.55 },
    { m: 'triceps', act: 0.5 },
  ],
  pose: at,
  scene({ cv, view, pose: P, right, mode, p }) {
    const side = view === 'side';
    // the machine: floor, base, post, seat and back pad
    cv.push(-99, floor(cv, [20, 0, 0], 75));
    const { u: up, f: fwd } = base.pelvis;
    cv.push(-40, path('fd-eq2', wbox(cv, [-2, 1.5, 0], 66, 3, 50)));
    cv.push(-40, path('fd-eq2', wbox(cv, [4, SEAT / 2, 0], 7, SEAT, 7)));
    cv.push(-1, path('fd-pad', wbox(cv, [6, SEAT - 3, 0], 46, 6.5, 40)));
    const padC = madd(madd(HIP, up, 38), fwd, -12.5);
    cv.push(-12, path('fd-pad', box(cv, padC, fwd, up, [0, 0, 1], 6.5, 78, 30)));
    cv.push(-14, path('fd-eq2', capsule(cv, madd(padC, fwd, -6), 2.2, [-24, 2, 0], 2.2)));
    // the grips, on levers that swing from the pivot behind the seat
    for (const s of SIDES) {
      const h = P.arms[s].h;
      const k = sign(s);
      const outer: V3 = [h[0], h[1], h[2] + 4.5 * k];
      const back = norm([PIV[0] - h[0], PIV[1] - h[1], 0]);
      cv.push(cv.depth(h) - 1, path('fd-metal', capsule(cv, [h[0], h[1], h[2] - 4.5 * k], 1.8, outer, 1.8)));
      cv.push(-20, path("fd-eq", capsule(cv, outer, 2.3, madd(madd(outer, back, 16), [0, 0, 1], 2 * k), 2.3)));
    }
    if (side) {
      // the grips' path, the bottom (chin level) and the elbow's angle
      const pts: V3[] = [];
      for (let i = 0; i <= 30; i++) pts.push(grip(-0.04 + (1.24 * i) / 30, 'R', P.shoulder.R));
      cv.over.push(track(cv, pts));
      const hb = grip(0, 'R', right.shoulder.R);
      const half = mode === 'half';
      cv.over.push(guide(cv, [hb[0] - 6, hb[1], hb[2]], [hb[0] + 40, hb[1], hb[2]], half));
      if (half || p < 0.3) cv.over.push(label(cv, [hb[0] + 8, hb[1], hb[2]], half ? 'chin: missed' : 'chin level', { dy: -3, bad: half }));
      const A = P.arms.R;
      const bend = elbowBend(P);
      cv.over.push(angleArc(cv, A.s, A.e, A.h, bend, bend > 176));
      if (mode === 'flare' || (mode === 'shrug' && bend > 176)) cv.over.push(warn(cv, A.e));
      if (mode === 'arch') {
        const gap = madd(madd(P.hip, P.pelvis.u, 14), P.pelvis.f, -9);
        cv.over.push(warn(cv, gap, 6));
        cv.over.push(label(cv, gap, 'gap', { dx: -9, dy: 3, anchor: 'end', bad: true }));
      }
    } else {
      // wrists stacked over the elbows
      for (const s of SIDES) {
        const A = P.arms[s];
        const tilt = Math.atan2(Math.abs(A.h[2] - A.e[2]), A.h[1] - A.e[1]) / DEG;
        cv.over.push(guide(cv, A.e, [A.e[0], A.e[1] + 31, A.e[2]], tilt > 20));
        if (mode === 'flare') cv.over.push(warn(cv, A.e));
      }
    }
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v > 176 ? { text: 'locked out', bad: true } : v > 152 ? 'almost straight' : v < 75 ? 'deep stretch' : ''),
    },
    {
      label: 'Upper arm',
      value: upperArmLift,
      show: (v) => (Math.abs(v) <= 3 ? 'Level' : `${Math.abs(Math.round(v))}° ${v < 0 ? 'below' : 'above'}`),
      hint: () => 'vs shoulder height',
    },
    {
      label: 'Elbows forward',
      value: elbowsForward,
      hint: (v) => (v < 15 ? { text: 'flared out', bad: true } : v > 55 ? { text: 'too far in', bad: true } : 'aim for 20–45°'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Set the seat so the handles start level with your chin. Back and head on the pad, feet flat.',
      at: startOf(T, 'pause') + 0.01,
      mark: ({ cv }) => {
        const q = cv.P([-30, 70, 0]);
        return [q[0], q[1]];
      },
    },
    {
      title: 'Elbows',
      text: 'About 30° in front of your body, not straight out to the sides. Wrists stay stacked over your elbows.',
      at: startOf(T, 'ecc') + 1.8,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 8, q[1] + 13];
      },
    },
    {
      title: 'Bottom',
      text: 'Lower for 3 seconds until the handles reach chin level. Hold the stretch for 1 second.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, right }) => {
        const q = cv.P(grip(0, 'R', right.shoulder.R));
        return [q[0] + 47, q[1]];
      },
    },
    {
      title: 'Top',
      text: 'Drive through your palms. Stop just before your elbows lock, and keep your shoulders down.',
      at: startOf(T, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, right }) => {
        const q = cv.P(grip(1, 'R', right.shoulder.R));
        return [q[0] + 11, q[1]];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbows flared',
      looks: 'Elbows point straight out to the sides, in line with your body.',
      why: 'It puts the shoulder joint in a more stressed position, and it usually cuts the range at the bottom.',
      fix: 'Bring your elbows about 30° forward so they sit under your hands.',
    },
    {
      id: 'arch',
      label: 'Back arched',
      looks: 'Your lower back peels off the pad and your chest lifts toward the handles.',
      why: 'The press turns into an incline press: more chest, less shoulder, and more load on your lower back.',
      fix: 'Ribs down, lower back on the pad. If you can’t keep it there, the weight is too heavy.',
    },
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The handles stop well above chin level.',
      why: 'You skip the stretched position: the part this program pauses in on purpose.',
      fix: 'Lower until the handles reach your chin, then hold for 1 second.',
    },
    {
      id: 'shrug',
      label: 'Shrug + lockout',
      looks: 'At the top, your shoulders rise toward your ears and your elbows snap straight.',
      why: 'Your traps take over and your delts rest at the top, so each rep does less. Slamming into lockout also strains the elbows.',
      fix: 'Shoulders down. Stop just before your elbows lock.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping in about a second and bouncing straight back up.',
      why: 'Momentum does the work, and you skip the 3-second lowering and the 1-second pause the program prescribes.',
      fix: 'Count 3 on the way down, hold for 1, then press.',
      tempo: [
        ['ecc', 1],
        ['pause', 0],
        ['conc', 0.8],
        ['top', 0.2],
      ],
    },
  ],
  boxes: [
    [-59, -175, 158, 179],
    [-79, -176, 158, 180],
  ],
};
