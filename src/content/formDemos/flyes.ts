import { arms, footAngles, inFrame, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { box, CAMS, floor, label, path, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, handle, post } from '@/lib/formDemo/kit';
import { add, angleAt, madd, mix, mix3, mul, norm, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';

/**
 * The flyes: Slight-Incline Cable Bench Flyes (push-a4), Adjustable Cable
 * Crossovers (push-b4, standing, pulleys high) and Reverse Cable Crossovers
 * for the rear delts (pull-a5, pull-b5). Arms in a wide arc with a soft,
 * fixed bend at the elbows.
 */

const Z: V3 = [0, 0, 1];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
/** Shoulder to hand with the elbows softly bent: 134° in the shared movement (which the 3D straightens by 4°), 138° as drawn. */
const SOFT = 57;
const DRAWN = 57.9;
const SQUEEZE: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];
const BOUNCE: Tempo = [
  ['ecc', 0.8],
  ['pause', 0],
  ['conc', 0.7],
  ['top', 0.15],
];

/** A standing lifter: feet staggered (right foot forward) or level, a slight forward lean. */
function standing(lean: number, opts: { stagger?: boolean; protract?: number; elev?: number; hipBack?: number } = {}) {
  // a split stance sits lower, so the back leg still reaches the floor
  const t = trunk({ hip: [-(opts.hipBack ?? 0) - (opts.stagger ? 4 : 0), STAND_HIP - (opts.stagger ? 6.6 : 1.5), 0], lean, protract: opts.protract, elev: opts.elev, nod: -lean * 0.5 });
  const st = opts.stagger ?? false;
  const foot = (s: Side) => {
    const k = sign(s);
    const x = st ? (s === 'R' ? 22 : -20) : 10;
    return leg(t, s, { foot: [x, 0, k * 13], ...footAngles(s, 0, 10), knee: [1, 0, 0.1 * k] });
  };
  return { t, legs: { R: foot('R'), L: foot('L') } };
}

/** A hand on an arc around its shoulder: from direction d0 (at p = 0) to d1, `reach` away. */
const arc = (t: Trunk, s: Side, d0: V3, d1: V3, q: number, reach: number): V3 => {
  const k = sign(s);
  const flip = (d: V3): V3 => [d[0], d[1], d[2] * k];
  const local = norm(mix3(flip(d0), flip(d1), q));
  return inFrame(t.shoulder[s], t.thorax, local[0] * reach, local[1] * reach, local[2] * reach);
};

/* ---------- Slight-Incline Cable Bench Flyes ---------- */

function flyPose(p: number, mode: string, phase: PhaseKind, soft = SOFT): Pose {
  void phase;
  const t = trunk({ hip: [0, 50, 0], lean: -75, protract: -2.5, nod: 6 });
  const foot = (s: Side) => leg(t, s, { foot: [46, 0, sign(s) * 30], ...footAngles(s, 0, 16), knee: [0.4, 1, 0.3 * sign(s)] });
  const q = smooth(p);
  let th = mix(-10, 98, q);
  if (mode === 'short') th = mix(32, 98, q);
  const reach = mode === 'press' ? soft - 20 * Math.sin(Math.PI * Math.min(1, q * 1.1)) : soft;
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    const a = (th * Math.PI) / 180;
    const hand = inFrame(t.shoulder[s], F, reach * Math.sin(a), -3, k * reach * Math.cos(a));
    return { hand, elbow: add(add(mul(F.r, k), mul(F.f, -0.45)), mul(F.u, 0.25)), palm: mul(F.r, -k) };
  };
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const cableFly: Demo = {
  id: 'incline-cable-fly',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Open', conc: 'Hug', top: 'Squeeze' },
  muscles: [
    { m: 'chest', act: 0.92 },
    { m: 'frontDelt', act: 0.38 },
  ],
  pose: flyPose,
  drawn: (p, mode, phase) => flyPose(p, mode, phase, DRAWN),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 95));
    const pel = trunk({ hip: [0, 50, 0], lean: -75 }).pelvis;
    cv.push(-35, path('fd-pad', box(cv, madd(madd([0, 50, 0], pel.u, 36), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 84, 28)));
    cv.push(-34, path('fd-pad', box(cv, [10, 40, 0], [1, 0, 0], [0, 1, 0], Z, 34, 6.5, 30)));
    post(cv, [6, 0, 0], [6, 37, 0], 6);
    for (const s of SIDES) {
      const k = sign(s);
      const pulley = column(cv, -42, k * 78, 42, [0, 0, -k * 4], 70);
      const h = P.arms[s].h;
      cableLine(cv, pulley, h);
      handle(cv, h, P.thorax.u, 5.5);
    }
    if (view === 'side') {
      if (mode === 'press' && p > 0.15 && p < 0.85) cv.over.push(warn(cv, P.arms.R.e, 6));
    } else if (p < 0.2) cv.over.push(label(cv, P.arms.R.h, mode === 'short' ? 'no stretch' : 'deep stretch', { dx: -6, dy: 12, anchor: 'end', bad: mode === 'short' }));
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v < 135 ? { text: 'pressing, not flying', bad: true } : 'soft and fixed'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Bench at a slight incline between the pulleys, set slightly below shoulder height. A soft bend in your elbows that stays the same all set.',
      at: startOf(SQUEEZE, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 6, q[1] - 16];
      },
    },
    {
      title: 'Open',
      text: 'Open your arms wide for 3 seconds until you feel a deep stretch across your chest. Hold it for 1 second.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] + 10];
      },
    },
    {
      title: 'Hug',
      text: 'Bring your hands together in a wide arc, as if hugging a barrel. Squeeze for half a second at the top.',
      at: startOf(SQUEEZE, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 13, q[1] - 8];
      },
    },
  ],
  mistakes: [
    {
      id: 'press',
      label: 'Turning it into a press',
      looks: 'Your elbows bend more and more as the handles come in, like a press.',
      why: 'Your triceps and shoulders take over, and this fly is meant to work the chest alone.',
      fix: 'Lock in a soft elbow bend and keep it the same from the stretch to the squeeze.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your arms never open past the sides of your body.',
      why: 'The stretch at the bottom is the part of a fly that builds the most.',
      fix: 'Open your arms until you feel a deep stretch across your chest, then hold it for a second.',
    },
    {
      id: 'bounce',
      label: 'Rushing',
      looks: 'Fast reps that snap out of the stretch and clash together at the top.',
      why: 'Momentum moves the handles, and you skip the squeeze and the slow 3-second opening.',
      fix: 'Open for 3 seconds, hold the stretch, hug the handles in and squeeze for half a second.',
      tempo: BOUNCE,
    },
  ],
};

/* ---------- Adjustable Cable Crossovers (standing, pulleys high) ---------- */

function crossoverPose(p: number, mode: string, phase: PhaseKind, soft = SOFT): Pose {
  void phase;
  const q = smooth(p);
  const lean = mode === 'lean' ? mix(14, 38, q) : 14;
  const { t, legs } = standing(lean, { stagger: true });
  let from: V3 = [-0.16, 0.12, 1];
  if (mode === 'short') from = [0.6, -0.3, 0.75];
  const to: V3 = [0.58, -0.8, -0.18];
  const reach = mode === 'press' ? soft - 19 * Math.sin(Math.PI * Math.min(1, q * 1.1)) : soft;
  const spec = (s: Side) => ({ hand: arc(t, s, from, to, q, reach), elbow: add(add(mul(t.thorax.r, sign(s)), mul(t.thorax.u, 0.6)), mul(t.thorax.f, -0.3)), palm: mul(t.thorax.r, -sign(s)) });
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

export const cableCrossover: Demo = {
  id: 'cable-crossover',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Open', conc: 'Cross', top: 'Squeeze' },
  muscles: [
    { m: 'lowerChest', act: 0.9 },
    { m: 'chest', act: 0.5 },
    { m: 'frontDelt', act: 0.32 },
  ],
  pose: crossoverPose,
  drawn: (p, mode, phase) => crossoverPose(p, mode, phase, DRAWN),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 95));
    for (const s of SIDES) {
      const k = sign(s);
      const pulley = column(cv, -12, k * 82, 190, [0, 0, -k * 4]);
      const h = P.arms[s].h;
      cableLine(cv, pulley, h);
      handle(cv, h, [0, 1, 0], 5.5);
    }
    if (view === 'front') {
      if (mode === 'press' && p > 0.15 && p < 0.85) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
      if (p > 0.8) cv.over.push(label(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), 'in front of the hips', { dy: 16, anchor: 'middle' }));
    } else if (mode === 'lean' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v < 135 ? { text: 'pressing, not flying', bad: true } : 'soft and fixed'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Pulleys set high. Stand between them with one foot forward, a slight lean, and a soft bend in your elbows.',
      at: startOf(SQUEEZE, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Open',
      text: 'Let your arms open out and up for 3 seconds until your chest stretches. Hold for 1 second.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0], q[1] - 12];
      },
    },
    {
      title: 'Cross',
      text: 'Bring your hands down and in on a high-to-low arc until they meet in front of your hips. Squeeze for half a second.',
      at: startOf(SQUEEZE, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(mix3(P.arms.R.h, P.arms.L.h, 0.5));
        return [q[0], q[1] + 30];
      },
    },
  ],
  mistakes: [
    {
      id: 'press',
      label: 'Turning it into a press',
      looks: 'Your elbows bend more and more as the handles come down, like a press.',
      why: 'Your triceps take over, and the arc stops stretching and squeezing the chest.',
      fix: 'Keep the same soft bend at your elbows from the stretch to the squeeze.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your hands never go back past your body before the next rep.',
      why: 'The stretch at the start is the part of a fly that builds the most.',
      fix: 'Let the cables pull your arms out and back until your chest stretches.',
    },
    {
      id: 'lean',
      label: 'Bending over',
      looks: 'Leaning further forward with each rep to drive the handles down with your bodyweight.',
      why: 'Your bodyweight does the work your chest should, and the line of pull changes from rep to rep.',
      fix: 'Lock in a slight lean and keep it. Move only your arms.',
    },
  ],
};

/* ---------- Reverse Cable Crossovers (rear delts) ---------- */

function reversePose(p: number, mode: string, phase: PhaseKind, soft = SOFT, over = 0): Pose {
  void phase;
  const q = smooth(p);
  const squeeze = mode === 'squeeze' ? sstep(0.5, 1, q) : 0;
  const { t, legs } = standing(6, { protract: mix(2.5, -1, q) - 5 * squeeze, elev: mode === 'shrug' ? 4.5 * q : 0 });
  const from: V3 = [1, -0.12, -0.42];
  const to: V3 = [-0.1, -0.05, 1];
  const reach = mode === 'bent' ? soft - 18 * q : soft - 8 * squeeze;
  // the arms cross in front one over the other, not through each other
  const handAt = (s: Side): V3 => {
    const h = arc(t, s, from, to, q, reach);
    const apart = sign(s) * over * (1 - sstep(0.1, 0.6, q));
    return apart ? madd(t.shoulder[s], norm(sub(add(h, [0, apart, 0]), t.shoulder[s])), reach) : h;
  };
  const spec = (s: Side) => ({ hand: handAt(s), elbow: add(add(mul(t.thorax.r, sign(s)), mul(t.thorax.u, 0.5)), mul(t.thorax.f, -0.2)), palm: mul(t.thorax.u, -1) });
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

export const reverseCrossover: Demo = {
  id: 'reverse-cable-crossover',
  views: [
    { id: 'top', label: 'From above', cam: CAMS.top },
    { id: 'back', label: 'Behind', cam: CAMS.back },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Return', conc: 'Pull apart', top: 'Squeeze' },
  muscles: [
    { m: 'rearDelt', act: 0.91 },
    { m: 'midBack', act: 0.32 },
  ],
  pose: reversePose,
  drawn: (p, mode, phase) => reversePose(p, mode, phase, DRAWN, 5),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 95));
    for (const s of SIDES) {
      const k = sign(s);
      // the cables cross in front of the chest: each hand holds the far column's cable
      const pulley = column(cv, 78, -k * 80, 132, [0, 0, k * 4]);
      const h = P.arms[s].h;
      cableLine(cv, pulley, h);
      handle(cv, h, [0, 1, 0], 5);
    }
    if (view === 'back') {
      if (mode === 'squeeze' && p > 0.6) cv.over.push(warn(cv, madd(P.neck, P.thorax.u, -10), 9));
      if (mode === 'shrug' && p > 0.5) for (const s of SIDES) cv.over.push(warn(cv, P.shoulder[s], 6));
    } else if (mode === 'bent' && p > 0.5) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v < 135 ? { text: 'too much bend', bad: true } : 'soft and fixed'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Pulleys at chest height. Take the left cable in your right hand and the right one in your left, so they cross in front of your chest. Soft elbows.',
      at: startOf(SQUEEZE, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 18, q[1]];
      },
    },
    {
      title: 'Pull apart',
      text: 'Pull your hands apart and back in a wide arc, leading with your elbows. This should feel like the backs of your shoulders, not your mid-back.',
      at: startOf(SQUEEZE, 'conc') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1]];
      },
    },
    {
      title: 'Return',
      text: 'Let them cross back over in front of you for 3 seconds, and hold the stretch for 1 second.',
      at: startOf(SQUEEZE, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(mix3(P.arms.R.h, P.arms.L.h, 0.5));
        return [q[0], q[1] - 14];
      },
    },
  ],
  mistakes: [
    {
      id: 'squeeze',
      label: 'Rowing it',
      looks: 'Pinching your shoulder blades hard together and bending your elbows at the end.',
      why: 'Your mid-back takes over and the rear delts, the muscle this is for, do less.',
      fix: 'Squeeze your shoulder blades only slightly, and think of sweeping your hands out wide.',
    },
    {
      id: 'bent',
      label: 'Elbows bending',
      looks: 'Your elbows bend more and more as you pull.',
      why: 'It shortens the arc and turns the move into a row, so your back takes over.',
      fix: 'Keep a soft, fixed bend in your elbows the whole way.',
    },
    {
      id: 'shrug',
      label: 'Shrugging',
      looks: 'Your shoulders rise toward your ears as you pull.',
      why: 'Your upper traps take over the pull from your rear delts.',
      fix: 'Keep your shoulders down and away from your ears.',
    },
  ],
};

