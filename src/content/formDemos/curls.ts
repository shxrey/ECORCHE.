import { arm, arms, footAngles, handOnHip, leg, pose, sign, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, dumbbell, handle, post, rod } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mul, norm, rot, smooth, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * The curls, pull day: Face-Away Bayesian Cable Curls (pull-a7, pull-b7: the
 * arm behind the body, the long head stretched), EZ-Bar Preacher Curls
 * (pull-a8) and Hammer-Grip Preacher Curls (pull-b8, the brachialis).
 */

const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.5],
];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);

/** An elbow-only arm: the upper arm along ua, the forearm turned from it by (180 − bend)° about axis. */
function hinged(t: Trunk, s: Side, ua: V3, bend: number, axis: V3): { hand: V3; elbow: V3 } {
  const S = t.shoulder[s];
  const E = madd(S, ua, 30);
  return { hand: madd(E, rot(ua, axis, 180 - bend), 32), elbow: E };
}

/* ---------- Face-Away Bayesian Cable Curls ---------- */

function bayesianPose(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const q = smooth(p);
  const sway = mode === 'swing' ? 10 * Math.sin(Math.PI * q) : 0;
  const t = trunk({ hip: [-3, STAND_HIP - 6.6, 0], lean: 6 - sway, nod: -4 });
  const F = t.thorax;
  const down = mul(F.u, -1);
  const back = mode === 'elbow' ? mix(26, -16, q) : 26;
  // the upper arm hangs behind the body (a turn about the right axis by −back takes it backward)
  const ua = norm(rot(down, F.r, -back));
  const bend = mode === 'short' ? mix(118, 48, q) : mix(172, 48, q);
  const { hand, elbow } = hinged(t, 'R', ua, bend, F.r);
  const R = arm(t, 'R', { hand, elbow: add(elbow, mul(t.shoulder.R, -1)), palm: F.f, crease: F.f });
  const L = arm(t, 'L', handOnHip(t, 'L'));
  const foot = (s: Side) => leg(t, s, { foot: [s === 'R' ? -20 : 26, 0, sign(s) * 13], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  return pose(t, { R, L }, { R: foot('R'), L: foot('L') });
}

export const bayesianCurl: Demo = {
  id: 'bayesian-curl',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  tempo: TEMPO,
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [
    { m: 'biceps', act: 0.89, side: 'R' },
    { m: 'brachialis', act: 0.42, side: 'R' },
    { m: 'forearmFlexors', act: 0.3, side: 'R' },
  ],
  pose: bayesianPose,
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 85));
    const pl = column(cv, -62, 20, 16, [6, 0, 0], 60);
    const h = P.arms.R.h;
    cableLine(cv, pl, h);
    handle(cv, h, [0, 0, 1], 5);
    const A = P.arms.R;
    cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
    if (mode === 'elbow' && p > 0.4) cv.over.push(warn(cv, A.e, 6));
    if (mode === 'swing' && p > 0.2 && p < 0.85) cv.over.push(warn(cv, P.waist, 8));
    if (p < 0.2 && mode === 'right') cv.over.push(label(cv, A.e, 'arm behind the body', { dx: -8, dy: 12, anchor: 'end' }));
  },
  readouts: [
    {
      label: 'Upper arm',
      value: (P) => {
        const ua = norm([P.arms.R.e[0] - P.arms.R.s[0], P.arms.R.e[1] - P.arms.R.s[1], P.arms.R.e[2] - P.arms.R.s[2]]);
        return Math.asin(Math.max(-1, Math.min(1, -(ua[0] * P.thorax.f[0] + ua[1] * P.thorax.f[1] + ua[2] * P.thorax.f[2])))) / DEG;
      },
      show: (v) => (Math.abs(v) < 3 ? 'By your side' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'behind' : 'in front'}`),
      hint: (v) => (v > 10 ? 'long head stretched' : { text: 'stretch lost', bad: true }),
    },
    { label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'full stretch' : v < 60 ? 'full squeeze' : '') },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Stand facing away from a low pulley, one foot forward. Let the cable pull your working arm back behind your body.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 16, q[1]];
      },
    },
    {
      title: 'Curl',
      text: 'Curl the handle up while your upper arm stays back, behind your torso. Squeeze at the top.',
      at: startOf(TEMPO, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] - 8];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to a straight arm, behind you, and hold the stretch for 1 second.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 4, q[1] + 13];
      },
    },
  ],
  mistakes: [
    {
      id: 'elbow',
      label: 'Elbow drifting forward',
      looks: 'Your upper arm swings forward as you curl, ending in front of your body.',
      why: 'The arm-behind-the-body position is the whole point: it stretches the long head of the biceps. Drifting forward loses it.',
      fix: 'Keep your upper arm still and behind your torso. Only your forearm moves.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your arm never straightens at the bottom.',
      why: 'You skip the deep stretch, which is what makes this curl S-tier.',
      fix: 'Let your arm go fully straight behind you, then hold for a second.',
    },
    {
      id: 'swing',
      label: 'Swinging',
      looks: 'Leaning and rocking your body to get the handle moving.',
      why: 'Momentum lifts the weight instead of your biceps.',
      fix: 'Stand still and tall. Go lighter if you need to swing.',
    },
  ],
};

/* ---------- Preacher curls (EZ bar and hammer grip) ---------- */

type Grip = 'ez' | 'hammer';
const PAD_ANGLE = 45;

function makePreacher(grip: Grip): Demo {
  const ez = grip === 'ez';
  /** `off`: which way the lifting elbows go from the pad (1 = down into it, as the shared movement has it; the drawings take them up off it) */
  function at(p: number, mode: string, phase: PhaseKind, off = 1): Pose {
    void phase;
    const q = smooth(p);
    const t = trunk({ hip: [0, 56, 0], lean: 24, nod: -10 });
    const lift = mode === 'lift' ? 26 * sstep(0.45, 1, q) : 0;
    const bend = mode === 'short' ? mix(124, 50, q) : mix(164, 50, q);
    const spec = (s: Side) => {
      const k = sign(s);
      const a = (PAD_ANGLE + off * lift) * DEG;
      const ua = norm([Math.cos(a), -Math.sin(a), -k * 0.12]);
      const { hand, elbow } = hinged(t, s, ua, bend, [0, 0, 1]);
      const handAt = madd(hand, [0, 0, 1], -k * (ez ? 4 : 1));
      return { hand: handAt, elbow: add(elbow, mul(t.shoulder[s], -1)), palm: ez ? ([0, 1, 0] as V3) : ([0, 0, -k] as V3), crease: [0, 1, 0] as V3 };
    };
    const foot = (s: Side) => leg(t, s, { foot: [36, 0, sign(s) * 16], ...footAngles(s, 0, 10), knee: [1, 0.4, 0] });
    return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
  }
  return {
    id: ez ? 'ez-preacher-curl' : 'hammer-preacher-curl',
    views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
    muscles: ez
      ? [
          { m: 'biceps', act: 0.9 },
          { m: 'brachialis', act: 0.55 },
          { m: 'forearmFlexors', act: 0.32 },
        ]
      : [
          { m: 'brachialis', act: 0.87 },
          { m: 'biceps', act: 0.64 },
          { m: 'brachioradialis', act: 0.35 },
        ],
    pose: at,
    drawn: (p, mode, phase) => at(p, mode, phase, -0.7),
    scene({ cv, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [10, 0, 0], 75));
      cv.push(-12, path('fd-pad', wbox(cv, [0, 47, 0], 34, 6.5, 32)));
      post(cv, [0, 2, 0], [0, 44, 0], 6, 'fd-eq2', -60);
      // the angled pad under the upper arms
      const a = PAD_ANGLE * DEG;
      const along: V3 = [Math.cos(a), -Math.sin(a), 0];
      const S = P.shoulder.R;
      const padTop = madd(madd([S[0], S[1], 0], along, 17), [Math.sin(a), Math.cos(a), 0], -6.5);
      cv.push(-8, path('fd-pad', box(cv, padTop, along, [Math.sin(a), Math.cos(a), 0], [0, 0, 1], 34, 7, 34)));
      post(cv, [24, 2, 0], madd(padTop, along, 10), 6, 'fd-eq2', -60);
      if (ez) rod(cv, madd(P.arms.R.h, [0, 0, 1], 10), madd(P.arms.L.h, [0, 0, 1], -10), 1.5);
      else for (const s of ['R', 'L'] as Side[]) dumbbell(cv, P.arms[s].h, rot(norm([P.arms[s].h[0] - P.arms[s].w[0], P.arms[s].h[1] - P.arms[s].w[1], 0]), [0, 0, 1], 90), { half: 14, r: 7.5 });
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
      if (mode === 'lift' && p > 0.5) cv.over.push(warn(cv, A.e, 6));
    },
    readouts: [
      {
        label: 'Elbow bend',
        value: elbowBend,
        hint: (v, mode) => (v > 155 ? 'full stretch' : v < 60 ? 'peak squeeze' : mode === 'short' ? { text: 'stopping short', bad: true } : ''),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: ez
          ? 'Sit with your armpits snug over the top of the pad, the backs of your arms flat on it. Hold the EZ bar on its angled grips.'
          : 'Sit with your armpits snug over the top of the pad, the backs of your arms flat on it. Hold the weights with your palms facing each other.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 16, q[1]];
        },
      },
      {
        title: 'Curl',
        text: 'Curl up while your upper arms stay pinned to the pad, and squeeze hard at the top.',
        at: startOf(TEMPO, 'top') + 0.2,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] + 10, q[1] - 8];
        },
      },
      {
        title: 'Lower',
        text: 'Lower for 3 seconds until your arms are almost straight, and hold the stretch for 1 second. No bouncing at the bottom.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] + 10, q[1] + 8];
        },
      },
    ],
    mistakes: [
      {
        id: 'lift',
        label: 'Elbows lifting',
        looks: 'Your upper arms lift off the pad as you curl up.',
        why: 'Your shoulders join in, which is exactly the cheating the pad is there to stop.',
        fix: 'Keep the backs of your arms flat on the pad the whole time.',
      },
      {
        id: 'short',
        label: 'Short reps',
        looks: 'Stopping well before your arms straighten.',
        why: 'You skip the stretched half of the rep.',
        fix: 'Lower until your arms are almost straight, then curl.',
      },
      {
        id: 'drop',
        label: 'Dropping',
        looks: 'Letting the weight drop and bouncing out of the bottom.',
        why: 'With straight arms on the pad, a bounce strains the elbow and biceps tendon, and you skip the 3-second lowering.',
        fix: 'Lower for a slow 3-count and pause before curling.',
        tempo: [
          ['ecc', 0.7],
          ['pause', 0],
          ['conc', 0.8],
          ['top', 0.2],
        ],
      },
    ],
  };
}

export const ezPreacherCurl = makePreacher('ez');
export const hammerPreacherCurl = makePreacher('hammer');
