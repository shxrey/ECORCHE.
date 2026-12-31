import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, CAMS, capsule, floor, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, post, rod } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mix3, mul, norm, smooth, type V3 } from '@/lib/formDemo/math';

/**
 * Pulldowns, pull day: the Wide-Grip Lat Pulldown (pull-a1's 1A, pull-b1),
 * the Close-Grip Burnout (pull-a1's 1B) and the Straight-Arm Cable Pullover
 * (pull-b4, the program's one pure lat isolation).
 */

const Z: V3 = [0, 0, 1];
const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.35],
];
const SEAT = 48;
const HIP: V3 = [0, SEAT + 9, 0];
const PULLEY: V3 = [14, 236, 0];

type Grip = 'wide' | 'close';

function makePulldown(grip: Grip): Demo {
  const wide = grip === 'wide';
  const half = wide ? 42 : 7;
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    void phase;
    const q = smooth(p);
    let stretch = 1;
    if (mode === 'half') stretch = 0.55;
    const lean = mode === 'lean' ? mix(-6, -36, q) : mix(-5, -14, q);
    const elev = mode === 'shrug' ? mix(5 * stretch, 3.5, q) : mix(5 * stretch, -1.5, q);
    const t = trunk({ hip: HIP, lean, elev, protract: mix(1.5, -3, q), nod: -lean * 0.4 - 4 });
    const S = mix3(t.shoulder.R, t.shoulder.L, 0.5);
    const up = Math.sqrt(61.4 * 61.4 - (half - 18) ** 2);
    const top: V3 = [S[0] + 4, S[1] + up * stretch + (1 - stretch) * 12, 0];
    const chest = wide ? madd(madd(t.neck, t.thorax.f, 15), t.thorax.u, -6) : madd(madd(t.neck, t.thorax.f, 19), t.thorax.u, 1);
    const bar = mix3(top, chest, q);
    const spec = (s: Side) => {
      const k = sign(s);
      const elbow: V3 = wide ? [-0.15, -1, k * 1.1] : [0.5, -1, k * 0.4];
      return { hand: [bar[0], bar[1], k * half] as V3, elbow, palm: wide ? ([1, 0, 0] as V3) : ([0, 0, -k] as V3), crease: [1, 0, 0] as V3 };
    };
    const foot = (s: Side) => leg(t, s, { foot: [50, 0, sign(s) * 16], ...footAngles(s, 0, 8), knee: [1, 0.4, 0] });
    return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
  }
  const barOf = (P: Pose): V3 => mix3(P.arms.R.h, P.arms.L.h, 0.5);
  return {
    id: wide ? 'wide-pulldown' : 'close-grip-pulldown',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'back', label: 'Behind', cam: CAMS.back },
    ],
    tempo: TEMPO,
    words: { ecc: 'Let up', conc: 'Pull' },
    muscles: [
      { m: 'lats', act: wide ? 0.88 : 0.86 },
      { m: 'biceps', act: wide ? 0.55 : 0.6 },
      { m: 'midBack', act: 0.42 },
      { m: 'rearDelt', act: 0.3 },
    ],
    pose: at,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 85));
      cv.push(-12, path('fd-pad', wbox(cv, [6, SEAT - 3, 0], 40, 6.5, 36)));
      post(cv, [6, 0, 0], [6, SEAT - 6, 0], 7, 'fd-eq2', -60);
      post(cv, [-40, 0, 0], [-40, PULLEY[1] + 6, 0], 9, 'fd-eq2', -70);
      post(cv, [-40, PULLEY[1] + 2, 0], [PULLEY[0] + 6, PULLEY[1] + 2, 0], 6, 'fd-eq2', -70);
      // knee pads over the thighs
      const kp: V3 = [30, SEAT + 24, 0];
      cv.push(cv.depth(kp) + 0.5, path('fd-pad', capsule(cv, madd(kp, Z, -20), 5, madd(kp, Z, 20), 5)));
      const bar = barOf(P);
      cableLine(cv, PULLEY, bar, cv.depth(bar) - 3);
      if (wide) {
        rod(cv, madd(bar, Z, -58), madd(bar, Z, 58), 1.6);
        for (const k of [-1, 1]) rod(cv, madd(madd(bar, Z, k * 58), [0, 1, 0], 0), madd(madd(bar, Z, k * 64), [0, -1, 0], 6), 1.6);
      } else {
        rod(cv, madd(bar, Z, -9), madd(bar, Z, 9), 1.6);
        rod(cv, bar, madd(bar, [0, 1, 0], 9), 1.4);
      }
      if (view === 'side') {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, angleAt(A.s, A.e, A.h), false, 7));
        if (mode === 'lean' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
        if (mode === 'half' && p < 0.2) cv.over.push(label(cv, bar, 'no full stretch', { dx: 8, dy: -4, bad: true }));
      } else if (mode === 'shrug' && p > 0.6) for (const s of SIDES) cv.over.push(warn(cv, P.shoulder[s], 6));
    },
    readouts: [
      {
        label: 'Elbow bend',
        value: (P) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h),
        hint: (v) => (v > 165 ? 'full stretch' : v < 70 ? 'elbows down' : ''),
      },
      {
        label: 'Torso',
        value: (P) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG,
        show: (v) => `${Math.round(v)}° back`,
        hint: (v) => (v > 25 ? { text: 'leaning back too far', bad: true } : 'still'),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: wide
          ? 'Thighs snug under the pads. A wide grip, palms facing away. Start from a dead hang, arms straight, shoulders up.'
          : 'Thighs snug under the pads. A close, neutral grip on the handle, palms facing each other.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 16, q[1]];
        },
      },
      {
        title: 'Pull',
        text: wide
          ? 'Drive your elbows straight down into your pockets, bringing the bar to your upper chest. Keep your torso still.'
          : 'Pull until the handle reaches your chin, elbows down and forward, torso still.',
        at: startOf(TEMPO, 'top') + 0.1,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 12, q[1] + 6];
        },
      },
      {
        title: 'Let up',
        text: 'Take a full 3 seconds back up to a dead-hang stretch, shoulders rising, and hold it for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(barOf(P));
          return [q[0] + 12, q[1] - 6];
        },
      },
    ],
    mistakes: [
      {
        id: 'lean',
        label: 'Leaning back',
        looks: 'Leaning far back and swinging your body to get the bar down.',
        why: 'It turns the pulldown into a row and lets momentum do the work your lats should.',
        fix: 'Lean back only slightly and keep your torso still. Only your arms and shoulders move.',
      },
      {
        id: 'half',
        label: 'No full stretch',
        looks: 'The bar stops above your head instead of going all the way up.',
        why: 'You skip the stretched dead hang, which is where your lats get the most out of each rep.',
        fix: 'Let your arms straighten and your shoulders rise at the top, then hold for a second.',
      },
      {
        id: 'shrug',
        label: 'Shrugging',
        looks: 'Your shoulders stay hunched up by your ears at the bottom.',
        why: 'Your lats pull your shoulders down, so if they stay up, your lats haven’t done their part.',
        fix: 'Start each pull by drawing your shoulders down, then drive your elbows down.',
      },
    ],
  };
}

export const widePulldown = makePulldown('wide');
export const closeGripPulldown = makePulldown('close');

/* ---------- Straight-Arm Cable Pullovers ---------- */

const PULL_PULLEY: V3 = [58, 205, 0];

function pulloverPose(p: number, mode: string, phase: PhaseKind, even = false): Pose {
  const q = smooth(p);
  let lean = 24;
  if (mode === 'swing') lean = phase === 'conc' ? mix(24, 46, Math.sin(Math.PI * q * 0.5)) : mix(10, 24, q);
  // as drawn, the hinge deepens and eases off the same way, so the lifter never jumps between the two
  if (mode === 'swing' && even) lean = mix(10, 46, Math.sin(Math.PI * q * 0.5));
  const t = trunk({ hip: [-6, STAND_HIP - 4, 0], lean, nod: -lean * 0.6 });
  const F = t.thorax;
  const from = mode === 'short' ? 102 : 156;
  const phi = mix(from, 6, q) * DEG;
  const reach = mode === 'bend' ? 60 - 20 * Math.sin(Math.PI * q) : 60.5;
  const spec = (s: Side) => {
    const k = sign(s);
    const dir = norm(add(mul(F.u, -Math.cos(phi)), mul(F.f, Math.sin(phi))));
    return { hand: madd(madd(t.shoulder[s], dir, reach), F.r, -k * 4), elbow: [-0.2, 0.3, k] as V3, palm: mul(F.u, 1), crease: [0, 0, -k] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [12, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const straightArmPullover: Demo = {
  id: 'straight-arm-pullover',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: TEMPO,
  words: { ecc: 'Let up', conc: 'Sweep down' },
  muscles: [
    { m: 'lats', act: 0.88 },
    { m: 'lowerChest', act: 0.22 },
    { m: 'tricepsLong', act: 0.3 },
  ],
  pose: pulloverPose,
  drawn: (p, mode, phase) => pulloverPose(p, mode, phase, true),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    const pl = column(cv, PULL_PULLEY[0] + 6, 0, PULL_PULLEY[1], [-6, 0, 0]);
    const bar = mix3(P.arms.R.h, P.arms.L.h, 0.5);
    cableLine(cv, pl, bar, cv.depth(bar) - 3);
    rod(cv, madd(bar, Z, -24), madd(bar, Z, 24), 1.6);
    const A = P.arms.R;
    if (mode === 'bend' && p > 0.2 && p < 0.85) cv.over.push(warn(cv, A.e, 6));
    if (mode === 'swing' && p > 0.3) cv.over.push(warn(cv, P.hip, 8));
  },
  readouts: [
    {
      label: 'Arms vs torso',
      value: (P) => {
        const A = P.arms.R;
        const a = norm([A.h[0] - A.s[0], A.h[1] - A.s[1], A.h[2] - A.s[2]]);
        const d = -(a[0] * P.thorax.u[0] + a[1] * P.thorax.u[1] + a[2] * P.thorax.u[2]);
        return Math.acos(Math.max(-1, Math.min(1, d))) / DEG;
      },
      hint: (v) => (v > 140 ? 'overhead: full stretch' : v < 15 ? 'at the thighs' : ''),
    },
    {
      label: 'Elbows',
      value: (P) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h),
      hint: (v) => (v < 150 ? { text: 'bending', bad: true } : 'locked straight'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Face the high pulley holding a straight bar or rope, hinge forward slightly at the hips, arms straight overhead.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 16, q[1] + 2];
      },
    },
    {
      title: 'Sweep down',
      text: 'Pull the bar down in an arc to your thighs using only your shoulders. Elbows stay locked, so your biceps can’t help.',
      at: startOf(TEMPO, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1] + 4];
      },
    },
    {
      title: 'Let up',
      text: 'Let your arms rise back overhead for 3 seconds into a full stretch, and hold it for 1 second.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'bend',
      label: 'Elbows bending',
      looks: 'Your elbows bend as the bar comes down, like a pushdown.',
      why: 'Your triceps and biceps join in, and it stops being the program’s one lat isolation.',
      fix: 'Lock your elbows and keep them straight from top to bottom.',
    },
    {
      id: 'swing',
      label: 'Hinging to pull',
      looks: 'Bending further at the hips with each rep to throw the bar down.',
      why: 'Your bodyweight moves the bar instead of your lats.',
      fix: 'Set a slight hip hinge and hold it. Only your arms move.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your arms only rise to about shoulder height between reps.',
      why: 'You skip the overhead stretch, where the lats work hardest in this exercise.',
      fix: 'Let your arms go all the way back overhead, in line with your body.',
    },
  ],
};

