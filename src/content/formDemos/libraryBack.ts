import { arms, footAngles, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, disc, floor, label, path, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type Tempo } from '@/lib/formDemo/demo';
import { column, handle, post, rod } from '@/lib/formDemo/kit';
import { add, angleAt, dist, madd, mix, mix3, mul, norm, rot, smooth, solve, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { drop } from './libraryBatch4Kit';
import { armDirs, dirAt, legDirs, toward } from './limbs';
import { apart, cableRope, elbowPole, rearm } from './redraw';

/**
 * Library demos (Phase 2, batch 1): Weighted Pull-Ups, Chin-Ups,
 * the Chest-Supported T-Bar Row and Face Pulls.
 */

const Z: V3 = [0, 0, 1];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const T = PROGRAM_TEMPO;

/* ---------- Weighted Pull-Ups and Chin-Ups ---------- */

const BAR_Y = 232;

type Hang = 'pull-up' | 'chin-up' | 'neutral';

/** The shoulder this far from the hand: a full hang, the elbows just off straight. */
const FULL = 61.4;

/** `flat`: as drawn, hanging to straight arms and swinging back a little as the face passes the bar. */
function hangPose(kind: Hang, p: number, mode: string, flat = false): Pose {
  const chin = kind === 'chin-up';
  const neutral = kind === 'neutral';
  const grip = chin ? 20 : neutral ? 24 : 36;
  const q = smooth(p);
  const high = mode === 'short' ? -30 : -13;
  const lean = mix(-3, chin || neutral ? -10 : -14, q);
  const make = (hip: V3) => trunk({ hip, lean, nod: mix(0, -10, q), elev: mix(2.5, -1.5, q), protract: mix(1.5, -2.5, q) });
  const probe = make([0, 0, 0]).shoulder.R;
  const low = mode === 'half' ? -38 : flat ? -drop(FULL, 0, grip - probe[2]) : -57;
  const rel = mix(low, high, q);
  const t = make([-probe[0] - mix(0, 6, q) - (flat && !neutral ? 6 * sstep(0.35, 0.9, q) : 0), BAR_Y + rel - probe[1], 0]);
  const spec = (s: Side) => {
    const k = sign(s);
    const pole: V3 = chin ? [1, -0.4, 0.25 * k] : neutral ? [0.8, -0.4, 0.45 * k] : [0.15, -0.3, k];
    const palm: V3 = chin ? [-1, 0, 0] : neutral ? [0, 0, -k] : [1, 0, 0];
    return { hand: [0, BAR_Y, k * grip] as V3, elbow: pole, palm };
  };
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, [0.15, -1, 0.03 * sign(s)], [-0.4, -1, 0]));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

function makeHang(kind: Hang): Demo {
  const chin = kind === 'chin-up';
  const neutral = kind === 'neutral';
  const at = (p: number, mode: string) => hangPose(kind, p, mode);
  return {
    id: chin ? 'chin-up' : neutral ? 'neutral-grip-pull-up' : 'weighted-pull-up',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'back', label: 'Back', cam: CAMS.back },
    ],
    words: { ecc: 'Lower', conc: 'Pull' },
    muscles: neutral
      ? [
          { m: 'lats', act: 0.88 },
          { m: 'biceps', act: 0.62 },
          { m: 'brachialis', act: 0.55 },
          { m: 'midBack', act: 0.5 },
        ]
      : chin
      ? [
          { m: 'lats', act: 0.85 },
          { m: 'biceps', act: 0.78 },
          { m: 'midBack', act: 0.5 },
        ]
      : [
          { m: 'lats', act: 0.9 },
          { m: 'midBack', act: 0.6 },
          { m: 'biceps', act: 0.55 },
        ],
    pose: at,
    drawn: (p, mode) => hangPose(kind, p, mode, true),
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 80));
      if (neutral) {
        // two parallel handles, front to back, off a crossbar in front of the face
        rod(cv, [18, BAR_Y + 10, -62], [18, BAR_Y + 10, 62], 1.8, cv.depth([18, BAR_Y + 10, 0]) - 2);
        for (const s of SIDES) {
          const z = P.arms[s].h[2];
          rod(cv, [-14, BAR_Y, z], [14, BAR_Y, z], 1.8, cv.depth([0, BAR_Y, z]) + (view === 'side' ? -1 : 1));
          rod(cv, [18, BAR_Y + 10, z], [14, BAR_Y, z], 1.2);
        }
      } else rod(cv, [0, BAR_Y, -62], [0, BAR_Y, 62], 1.8, cv.depth([0, BAR_Y, 0]) + (view === 'side' ? -1 : 1));
      for (const k of [-1, 1]) post(cv, [0, 0, k * 64], [0, BAR_Y + 4, k * 64], 6, 'fd-eq2', -80);
      if (!chin && !neutral) {
        const plate = madd(madd(P.hip, P.pelvis.u, -32), P.pelvis.f, 7);
        cv.push(cv.depth(plate) + 0.5, path('fd-plate', disc(cv, plate, Z, 13, 3)));
        for (const s of SIDES) rod(cv, P.hipJoint[s], plate, 0.6);
      }
      if (view === 'side') {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
        if (mode === 'short' && p > 0.85) cv.over.push(label(cv, P.head, neutral ? 'chin below the handles' : 'chin below the bar', { dx: -12, dy: -4, anchor: 'end', bad: true }));
        if (mode === 'right' && p > 0.9) cv.over.push(label(cv, P.head, neutral ? 'chin over the handles' : 'chin over the bar', { dx: -12, dy: -4, anchor: 'end' }));
      }
    },
    readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'full hang' : v < 70 ? 'top' : '') }],
    steps: [
      {
        title: 'Hang',
        text: neutral
          ? 'Hang from the parallel handles, palms facing each other, arms straight and shoulders set down.'
          : chin
          ? 'Hang from the bar with your palms facing you, hands about shoulder width, arms straight and shoulders set down.'
          : 'Hang from the bar with an overhand grip a little wider than your shoulders and the weight on a dip belt, arms straight.',
        at: startOf(T, 'pause') + 0.5,
        during: ['pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] + 14, q[1]];
        },
      },
      {
        title: 'Pull',
        text: neutral
          ? 'Pull your chest up between the handles with your elbows close to your sides, until your chin is over them.'
          : chin
          ? 'Pull your chest toward the bar, elbows driving down in front of you, until your chin is over it.'
          : 'Pull your elbows down to your sides and your chest toward the bar until your chin is over it. No swinging.',
        at: startOf(T, 'top') + 0.1,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 12, q[1] + 6];
        },
      },
      {
        title: 'Lower',
        text: 'Lower for 3 seconds all the way to straight arms, and feel your lats stretch before the next rep.',
        at: 1.5,
        during: ['ecc'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.shoulder.R);
          return [q[0] - 14, q[1] + 4];
        },
      },
    ],
    mistakes: [
      {
        id: 'half',
        label: 'No full hang',
        looks: 'Your elbows stay bent at the bottom of every rep.',
        why: 'You skip the stretched position, where the lats grow best, and the rep is easier than it looks.',
        fix: 'Lower until your arms are straight, then start the next rep.',
      },
      {
        id: 'short',
        label: 'Stopping short',
        looks: 'Your chin never gets over the bar.',
        why: 'The top is where your lats and upper back finish the pull; stopping short skips it.',
        fix: chin || neutral ? `Use less weight or an assisted machine until your chin clears the ${neutral ? 'handles' : 'bar'}.` : 'Take weight off the belt until your chin clears the bar on every rep.',
      },
    ],
  };
}

export const weightedPullUp = makeHang('pull-up');
export const chinUp = makeHang('chin-up');
export const neutralGripPullUp = makeHang('neutral');

/* ---------- Chest-Supported T-Bar Row ---------- */

const ROW_HIP: V3 = [-20, 92, 0];
const ROW_LEAN = 52;

function rowTrunk(mode: string, q: number): Trunk {
  const lift = mode === 'chest' ? 16 * q : 0;
  return trunk({ hip: ROW_HIP, lean: ROW_LEAN - lift, nod: -18, protract: mix(4, -3, q) });
}

function tBarPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.55 * p : p);
  const t = rowTrunk(mode, q);
  const spec = (s: Side) => {
    const k = sign(s);
    const S = t.shoulder[s];
    const hand = add(S, [mix(3, -22, q), mix(-59, -24, q), -k * 6]);
    return { hand, elbow: [-1, 0.3, 0.35 * k] as V3, palm: [0, 0, -k] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [6, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0.2, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

/** The machine as drawn: the lever turns about an axle low behind the feet, a grip on it beside each side of the ribs, the plates on its far end. */
const TB_HUB: V3 = [-75, 14, 0];
const TB_LONG = 114.5;
const TB_OUT = 25;
const onTBar = (deg: number, z = 0): V3 => madd([TB_HUB[0], TB_HUB[1], z], dirAt(deg), TB_LONG);
/** where the lever is with the arms straight, and at the top, degrees */
const TB_LOW = solve((a) => dist(onTBar(a, TB_OUT), rowTrunk('right', 0).shoulder.R) - 61.3, 10, 45);
const TB_HIGH = 48.5;
function drawnTBar(p: number, mode: string): Pose {
  let P = tBarPose(p, mode);
  const a = mix(TB_LOW, TB_HIGH, smooth(mode === 'short' ? 0.55 * p : p));
  for (const s of SIDES) P = rearm(P, s, { hand: onTBar(a, sign(s) * TB_OUT), elbow: [-1, 0.3, 0.35 * sign(s)], palm: [0, 0, -sign(s)] });
  return P;
}

export const chestSupportedTBarRow: Demo = {
  id: 'chest-supported-t-bar-row',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  words: { ecc: 'Lower', conc: 'Row' },
  muscles: [
    { m: 'midBack', act: 0.88 },
    { m: 'lats', act: 0.78 },
    { m: 'rearDelt', act: 0.6 },
    { m: 'biceps', act: 0.45 },
  ],
  pose: (p, mode) => tBarPose(p, mode),
  drawn: drawnTBar,
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 95));
    const ref = rowTrunk('right', 0);
    const padC = madd(madd(ref.waist, ref.thorax.u, 15), ref.thorax.f, 15.5);
    cv.push(-30, path('fd-pad', box(cv, padC, ref.thorax.f, ref.thorax.u, Z, 7, 58, 32)));
    post(cv, [padC[0] + 10, 0, 0], madd(padC, ref.thorax.f, 4), 7, 'fd-eq2', -60);
    post(cv, [-10, 2, 0], [40, 2, 0], 6, 'fd-eq2', -60);
    const grip = mix3(P.arms.R.h, P.arms.L.h, 0.5);
    const to = norm(sub(grip, TB_HUB));
    const along = rot(to, Z, 4 - TB_LOW);
    const end = madd(TB_HUB, along, 150);
    post(cv, [TB_HUB[0], 0, 0], TB_HUB, 7, 'fd-eq2', -60);
    for (const s of SIDES) {
      const z = sign(s) * 30;
      const h = P.arms[s].h;
      const back = cv.depth([0, 0, z]) - 6;
      const foot = madd([TB_HUB[0], TB_HUB[1], z], along, 106);
      rod(cv, [TB_HUB[0], TB_HUB[1], z], [end[0], end[1], z], 2.4, back);
      rod(cv, foot, madd([h[0], h[1], z], rot(to, Z, -90), 6), 2, back);
      handle(cv, h, rot(to, Z, -90), 7);
      cv.push(back + 1, path('fd-plate', disc(cv, [end[0], end[1], sign(s) * 38], Z, 22.5, 4.6)));
    }
    const A = P.arms.R;
    cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
    if (mode === 'chest' && p > 0.4) cv.over.push(warn(cv, padC, 9));
    if (mode === 'short' && p > 0.4) cv.over.push(label(cv, A.e, 'stopped short', { dx: -10, dy: -8, anchor: 'end', bad: true }));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 165 ? 'arms long' : v < 80 ? 'squeezed' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Chest on the pad, feet on the platform, neutral handles in reach with straight arms. Let your shoulder blades spread.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] + 10, q[1] - 12];
      },
    },
    {
      title: 'Row',
      text: 'Drive your elbows back past your body and squeeze your shoulder blades together. Your chest stays on the pad.',
      at: startOf(T, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 12, q[1] - 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to straight arms and let your upper back stretch forward.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 10, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'chest',
      label: 'Chest off the pad',
      looks: 'Your chest lifts off the pad as you pull, and your back helps the weight up.',
      why: 'The pad is there so your back can’t cheat; lifting off turns it back into a heaving barbell row.',
      fix: 'Keep your chest pressed into the pad and use a weight you can row with your back alone.',
    },
    {
      id: 'short',
      label: 'Short pulls',
      looks: 'The handles only come halfway up.',
      why: 'The squeeze at the top is where the mid-back does its work.',
      fix: 'Row until your elbows pass your body, then hold the squeeze for a moment.',
    },
  ],
};

/* ---------- Face Pulls ---------- */

const FP_TEMPO: Tempo = [
  ['ecc', 2],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 0.8],
];
const PULLEY: V3 = [72, 172, 0];

function facePullPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const t = trunk({ hip: [-6, 92, 0], lean: mode === 'lean' ? mix(-4, -24, q) : -4, nod: -2 });
  const F = t.thorax;
  const spec = (s: Side) => {
    const k = sign(s);
    const reachDir = norm(add(add(F.f, mul(F.u, 0.14)), mul(F.r, 0.1 * k)));
    const elbowEnd = mode === 'low' ? add(add(mul(F.r, 0.6 * k), mul(F.u, -0.6)), mul(F.f, -0.35)) : add(add(mul(F.r, k), mul(F.u, 0.1)), mul(F.f, -0.3));
    const handEnd = mode === 'low' ? add(add(F.f, mul(F.u, 0.15)), mul(F.r, -0.2 * k)) : add(add(F.u, mul(F.f, 0.25)), mul(F.r, -0.35 * k));
    return armDirs(t, s, toward(reachDir, elbowEnd, q), toward(reachDir, handEnd, q), { palm: mul(F.r, -k) });
  };
  const foot = (s: Side) => leg(t, s, { foot: [s === 'R' ? -10 : 18, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

/** The rope is one length, so the hands part only as far as beside the ears. */
const BY_THE_EAR = 26;
function drawnFacePull(p: number, mode: string): Pose {
  const q = smooth(p);
  let P = apart(facePullPose(p, mode), mix(12, BY_THE_EAR, sstep(0, 0.7, q)));
  if (mode === 'low') return P;
  for (const s of SIDES) {
    const A = P.arms[s];
    const ear = madd(madd(P.head, P.headF.f, 3), P.headF.r, sign(s) * BY_THE_EAR);
    P = rearm(P, s, { hand: mix3(A.h, ear, sstep(0.25, 1, q)), elbow: elbowPole(A), palm: A.palm });
  }
  return P;
}

export const facePull: Demo = {
  id: 'face-pull',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.top },
  ],
  tempo: FP_TEMPO,
  words: { ecc: 'Return', conc: 'Pull', top: 'Hold' },
  muscles: [
    { m: 'rearDelt', act: 0.85 },
    { m: 'midBack', act: 0.7 },
    { m: 'upperTraps', act: 0.4 },
  ],
  pose: (p, mode) => facePullPose(p, mode),
  drawn: drawnFacePull,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 90));
    const pl = column(cv, PULLEY[0] + 4, 0, PULLEY[1], [-4, 0, 0]);
    cableRope(cv, P, pl, 30);
    if (view === 'side') {
      if (mode === 'low' && p > 0.6) cv.over.push(warn(cv, P.arms.R.e, 6));
      if (mode === 'lean' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
      if (mode === 'right' && p > 0.85) cv.over.push(label(cv, P.arms.R.h, 'hands by the ears', { dx: 8, dy: -10 }));
    } else if (p > 0.85 && mode === 'right') cv.over.push(label(cv, P.arms.R.e, 'elbows high and wide', { dx: 8, dy: 0 }));
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend }],
  steps: [
    {
      title: 'Set up',
      text: 'Set a rope at about head height. Grip it with your thumbs toward you and step back until your arms are straight.',
      at: startOf(FP_TEMPO, 'pause') + 0.2,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 14, q[1] - 4];
      },
    },
    {
      title: 'Pull',
      text: 'Pull the rope toward your face, elbows high and out, and pull the ends apart so your hands finish beside your ears.',
      at: startOf(FP_TEMPO, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 6, q[1] - 12];
      },
    },
    {
      title: 'Return',
      text: 'Let the rope go back slowly to straight arms without your shoulders rolling forward.',
      at: 1,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 8, q[1] + 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'low',
      label: 'Elbows low',
      looks: 'Your elbows drop to your sides and the rope comes to your chest, like a row.',
      why: 'With the elbows down the lats and biceps take over; the rear delts and the rotators work with the elbows high.',
      fix: 'Keep your elbows at shoulder height and pull the rope to your face.',
    },
    {
      id: 'lean',
      label: 'Leaning back',
      looks: 'You lean back further on every rep to get the rope moving.',
      why: 'Your body weight moves the rope, so the small muscles this is for barely work.',
      fix: 'Stand tall, go lighter, and move only your arms.',
    },
  ],
};
