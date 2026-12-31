import { arms, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, disc, floor, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { barbell, handle, post, rod } from '@/lib/formDemo/kit';
import { add, angleAt, madd, mix, mix3, mul, smooth, type V3 } from '@/lib/formDemo/math';
import { armDirs, handOf, legDirs, toward } from './limbs';
import { apart } from './redraw';

/**
 * Library demos (Phase 2, batch 1): Incline Barbell Bench Press,
 * Weighted Chest Dips and the Pec Deck Fly.
 */

const Z: V3 = [0, 0, 1];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const bendRead = { label: 'Elbow bend', value: elbowBend };

/* ---------- Incline Barbell Bench Press ---------- */

const INCLINE = 30;
const IB_HIP: V3 = [0, 50, 0];
const IB_GRIP = 40;
const IB_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 0.35],
];

function inclineTrunk(): Trunk {
  return trunk({ hip: IB_HIP, lean: -(90 - INCLINE), protract: -2.5, nod: 10 });
}

function inclinePose(p: number, mode: string): Pose {
  const t = inclineTrunk();
  const F = t.thorax;
  const mid = mix3(t.shoulder.R, t.shoulder.L, 0.5);
  const q = smooth(mode === 'half' ? 0.45 + 0.55 * p : p);
  // the bar touches the upper chest (the neck, flared), and finishes over the shoulders
  const touch = madd(madd(t.waist, F.u, mode === 'flare' ? 27 : 21), F.f, 21);
  const top: V3 = [mid[0], mid[1] + 55, 0];
  const bar: V3 = [mix(touch[0], top[0], Math.sqrt(q)), mix(touch[1], top[1], q), 0];
  const spec = (s: Side) => {
    const k = sign(s);
    const elbow = mode === 'flare' ? add(mul(F.u, 0.3), mul(F.r, k * 1.6)) : add(add(mul(F.f, -1), mul(F.r, k * 0.85)), mul(F.u, -0.35));
    return { hand: [bar[0], bar[1], k * IB_GRIP] as V3, elbow, palm: F.u };
  };
  const foot = (s: Side) => leg(t, s, { foot: [IB_HIP[0] + 46, 0, sign(s) * 30], knee: [0.4, 1, 0.3 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);

export const inclineBarbellPress: Demo = {
  id: 'incline-barbell-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: IB_TEMPO,
  words: { ecc: 'Lower', conc: 'Press', pause: 'Touch' },
  muscles: [
    { m: 'upperChest', act: 0.88 },
    { m: 'frontDelt', act: 0.72 },
    { m: 'triceps', act: 0.55 },
  ],
  pose: (p, mode) => inclinePose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    const side = view === 'side';
    cv.push(-99, floor(cv, [0, 0, 0], side ? 90 : 75));
    const pel = inclineTrunk().pelvis;
    cv.push(-35, path('fd-pad', box(cv, madd(madd(IB_HIP, pel.u, 34), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 74, 28)));
    cv.push(-34, path('fd-pad', box(cv, [8, 40, 0], [1, 0, 0], [0, 1, 0], Z, 34, 6.5, 30)));
    post(cv, [4, 0, 0], [4, 37, 0], 6);
    post(cv, [-30, 0, 0], madd(madd(IB_HIP, pel.u, 30), pel.f, -16), 5);
    for (const k of [-1, 1]) post(cv, [-38, 0, k * 52], [-38, 128, k * 52], 6, 'fd-eq2', -70);
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] });
    if (side) {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(inclinePose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (p < 0.2) cv.over.push(label(cv, barOf(P), mode === 'flare' ? 'toward the neck' : 'upper chest', { dx: 9, dy: -6, bad: mode === 'flare' }));
      if (mode === 'half' && p < 0.3) cv.over.push(label(cv, barOf(P), 'stopped short', { dx: 9, dy: 8, bad: true }));
    } else if (mode === 'flare') {
      for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6.5));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v > 170 ? 'arms straight' : v < 80 ? 'bar on the chest' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Bench at about 30°, eyes under the bar, feet flat. Squeeze your shoulder blades back and down and grip a little wider than your shoulders.',
      at: startOf(IB_TEMPO, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 8, q[1] - 16];
      },
    },
    {
      title: 'Lower',
      text: 'Lower the bar for 3 seconds to your upper chest, just below the collarbones, elbows a little in from straight out.',
      at: startOf(IB_TEMPO, 'ecc') + 1.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
    {
      title: 'Press',
      text: 'Press the bar up and slightly back until it’s over your shoulders, without your shoulder blades coming off the bench.',
      at: startOf(IB_TEMPO, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 14, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'flare',
      label: 'Elbows flared',
      looks: 'Elbows straight out to the sides and the bar coming down to your neck.',
      why: 'It strains the front of your shoulders and moves the work off your upper chest.',
      fix: 'Bring your elbows in a little and touch the bar just below your collarbones.',
    },
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The bar stops well above your chest.',
      why: 'You skip the stretch at the bottom, where the upper chest does its hardest work.',
      fix: 'Lower until the bar lightly touches your upper chest, then press.',
    },
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping the bar fast and bouncing it off your chest.',
      why: 'The bounce does the bottom of the lift for you and skips the slow lowering.',
      fix: 'Take 3 seconds down, touch lightly, then drive.',
      tempo: [
        ['ecc', 0.8],
        ['pause', 0],
        ['conc', 0.8],
        ['top', 0.2],
      ],
    },
  ],
};

/* ---------- Weighted Chest Dips ---------- */

const DIP_BAR_Y = 122;

function dipPose(p: number, mode: string, deep = -0.45): Pose {
  const d = mode === 'shallow' ? 0.5 * (1 - p) : 1 - p;
  const q = smooth(1 - d);
  const shrug = mode === 'shrug' ? d : 0;
  const make = (hip: V3) => trunk({ hip, lean: mix(12, 26, d), nod: -6, elev: 6 * shrug, protract: 4 * shrug });
  const ua = (s: Side) => toward([-0.9, deep, 0.25 * sign(s)], [0.12, -1, 0.12 * sign(s)], q);
  const fa = (s: Side) => toward([0.12, -1, 0.05 * sign(s)], [0.12, -1, 0.12 * sign(s)], q);
  const probe = make([0, 0, 0]);
  const h = handOf(probe, 'R', ua('R'), fa('R'));
  const t = make([-h[0], DIP_BAR_Y - h[1], 0]);
  const legOf = (s: Side) => legDirs(t, s, [0.3, -1, 0.06 * sign(s)], [-1, -0.45, 0]);
  return pose(t, arms(t, armDirs(t, 'R', ua('R'), fa('R'), { palm: [0, 0, -1] }), armDirs(t, 'L', ua('L'), fa('L'), { palm: [0, 0, 1] })), {
    R: leg(t, 'R', legOf('R')),
    L: leg(t, 'L', legOf('L')),
  });
}

export const weightedChestDip: Demo = {
  id: 'weighted-chest-dip',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'lowerChest', act: 0.86 },
    { m: 'triceps', act: 0.78 },
    { m: 'frontDelt', act: 0.6 },
  ],
  pose: (p, mode) => dipPose(p, mode),
  // down to where the words say: the shoulders just below the elbows
  drawn: (p, mode) => dipPose(p, mode, 0.04),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    for (const s of SIDES) {
      const z = P.arms[s].h[2];
      rod(cv, [-32, DIP_BAR_Y, z], [40, DIP_BAR_Y, z], 2.2, cv.depth([0, DIP_BAR_Y, z]) - 2);
      post(cv, [36, 0, z], [36, DIP_BAR_Y, z], 6, 'fd-eq2', cv.depth([36, 0, z]) - 30);
    }
    // the dip belt's plate, hanging between the thighs
    const plate = madd(madd(P.hip, P.pelvis.u, -30), P.pelvis.f, 6);
    cv.push(cv.depth(plate) + 0.5, path('fd-plate', disc(cv, plate, Z, 13, 3)));
    for (const s of SIDES) rod(cv, P.hipJoint[s], plate, 0.6);
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'shallow' && p < 0.2, 8));
      if (mode === 'shrug' && p < 0.3) cv.over.push(warn(cv, P.shoulder.R, 7));
      if (p < 0.15 && mode === 'right') cv.over.push(label(cv, P.shoulder.R, 'leaning forward', { dx: 10, dy: -10 }));
    }
  },
  readouts: [{ ...bendRead, hint: (v) => (v < 100 ? 'upper arms parallel' : v > 170 ? 'locked out' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Load a dip belt and support yourself on the bars with straight arms, knees bent and ankles behind you.',
      at: 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 12, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lean your chest forward and lower for 3 seconds until your shoulders are just below your elbows and your chest stretches. Hold for a second.',
      at: startOf(PROGRAM_TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 10, q[1] + 6];
      },
    },
    {
      title: 'Press',
      text: 'Press back up to straight arms, keeping the forward lean and your shoulders down away from your ears.',
      at: startOf(PROGRAM_TEMPO, 'conc') + 0.6,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.shoulder.R);
        return [q[0] + 12, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'shallow',
      label: 'Too shallow',
      looks: 'Your elbows barely bend before you press back up.',
      why: 'The lower chest gets its stretch at the bottom; a shallow dip turns it into a triceps lockout.',
      fix: 'Go lighter and lower until your upper arms are about parallel to the floor.',
    },
    {
      id: 'shrug',
      label: 'Shoulders rolling up',
      looks: 'At the bottom your shoulders hunch up toward your ears and roll forward.',
      why: 'It loads the front of the shoulder joint instead of the chest, and it’s how dips hurt shoulders.',
      fix: 'Keep your shoulders down and back, and stop the dip where you can still hold them there.',
    },
  ],
};

/* ---------- Pec Deck Fly ---------- */

const PD_HIP: V3 = [0, 51, 0];

function pecDeckPose(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const t = trunk({ hip: PD_HIP, lean: -4, nod: -2, protract: mode === 'round' ? 5 * smooth(p) : -2 });
  const F = t.thorax;
  const q = smooth(p);
  const a = mode === 'short' ? mix(25, 80, q) : mix(-22, 80, q);
  const bend = mode === 'bent' ? mix(45, 95, q) : 40;
  const rad = (x: number) => (x * Math.PI) / 180;
  const spec = (s: Side) => {
    const k = sign(s);
    const ua = add(add(mul(F.r, k * Math.cos(rad(a))), mul(F.f, Math.sin(rad(a)))), mul(F.u, -0.12));
    const fa = add(add(mul(F.r, k * Math.cos(rad(a + bend))), mul(F.f, Math.sin(rad(a + bend)))), mul(F.u, -0.05));
    return armDirs(t, s, ua, fa, { palm: mul(F.r, -k) });
  };
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, [1, 0, 0.08 * sign(s)], [0.1, -1, 0]));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

/** "Pressing it": the fists stop side by side, not through each other. */
const pecDeckDrawn: Demo['pose'] = (p, mode, phase) => apart(pecDeckPose(p, mode, phase), 5, { least: true });

export const pecDeckFly: Demo = {
  id: 'pec-deck-fly',
  views: [
    { id: 'top', label: 'From above', cam: CAMS.top },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  words: { ecc: 'Open', conc: 'Squeeze' },
  muscles: [
    { m: 'chest', act: 0.9 },
    { m: 'frontDelt', act: 0.45 },
  ],
  pose: pecDeckPose,
  drawn: pecDeckDrawn,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 75));
    cv.push(-40, path('fd-pad', box(cv, [6, PD_HIP[1] - 9, 0], [1, 0, 0], [0, 1, 0], Z, 40, 6.5, 36)));
    cv.push(-41, path('fd-pad', box(cv, [-12, PD_HIP[1] + 34, 0], [0, 1, 0], [-1, 0, 0], Z, 62, 6.5, 32)));
    post(cv, [-20, 0, 0], [-20, 150, 0], 8, 'fd-eq2', -80);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      const pivot: V3 = [-8, P.shoulder[s][1] + 22, sign(s) * 14];
      const grip = madd(h, [0, 1, 0], 8);
      rod(cv, pivot, grip, 1.8, cv.depth(grip) - 3);
      handle(cv, h, [0, 1, 0], 8);
    }
    if (view === 'top') {
      if (p < 0.15) cv.over.push(label(cv, P.arms.R.h, mode === 'short' ? 'no stretch' : 'chest stretched', { dx: 8, dy: 4, bad: mode === 'short' }));
      if (mode === 'bent' && p > 0.6) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
    } else if (mode === 'round' && p > 0.6) cv.over.push(warn(cv, P.shoulder.R, 7));
  },
  readouts: [{ ...bendRead, hint: (v, mode) => (mode === 'bent' && v < 110 ? { text: 'turning into a press', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Set the seat so the handles are at chest height. Sit tall with your back and head against the pad, elbows slightly bent.',
      at: startOf(PROGRAM_TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 14, q[1]];
      },
    },
    {
      title: 'Squeeze',
      text: 'Bring the handles together in a wide arc in front of your chest, keeping the same slight bend in your elbows. Squeeze.',
      at: startOf(PROGRAM_TEMPO, 'conc') + 0.6,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 6];
      },
    },
    {
      title: 'Open',
      text: 'Let your arms open for 3 seconds until you feel a stretch across your chest, and hold it for a second.',
      at: startOf(PROGRAM_TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 10, q[1] + 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'bent',
      label: 'Pressing it',
      looks: 'Your elbows bend more and more as the handles come together.',
      why: 'Bending the elbows turns the fly into a press, and the triceps take work the chest should do.',
      fix: 'Lock in a slight bend and keep it: the movement is at the shoulder only.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'The handles never open past your chest.',
      why: 'The stretched position is where a fly builds the chest best.',
      fix: 'Let your arms open until your chest stretches, then hold for a second.',
    },
    {
      id: 'round',
      label: 'Shoulders rolling forward',
      looks: 'As the handles meet, your shoulders come off the pad and round forward.',
      why: 'The front delts take over and the chest does less.',
      fix: 'Keep your shoulder blades against the pad and stop where the handles meet.',
    },
  ],
};
