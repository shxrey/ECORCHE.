import { arm, arms, footAngles, handOnHip, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, CAMS, floor, guide, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, handle, rod } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mix3, mul, norm, rot, smooth, sstep, type V3 } from '@/lib/formDemo/math';
import { apart, cableRope } from './redraw';

/**
 * The triceps, push day: Overhead Cable Extensions (push-a6, facing away
 * from a pulley at head height), Cable Pushdowns (push-a7), Crossbody Cable
 * Extensions (push-b6, one arm) and Overhead Rope Extensions (push-b7,
 * facing away from a low pulley).
 */

const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.35],
];
const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);

function stance(lean: number, stagger: boolean, extra: { lumbar?: number } = {}) {
  const t = trunk({ hip: [stagger ? -4 : 0, STAND_HIP - (stagger ? 6.6 : 1.5), 0], lean, lumbar: extra.lumbar ?? 0, nod: -lean * 0.4 });
  const foot = (s: Side) => {
    const x = stagger ? (s === 'R' ? 26 : -20) : 10;
    return leg(t, s, { foot: [x, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
  };
  return { t, legs: { R: foot('R'), L: foot('L') } };
}

/** An elbow-only arm: the upper arm along `ua` from the shoulder, the forearm bent back from it by (180 − bend)° about `axis`. */
function hinged(t: Trunk, s: Side, ua: V3, bend: number, axis: V3, inward = 0): { hand: V3; elbow: V3 } {
  const k = sign(s);
  const S = t.shoulder[s];
  const E = madd(madd(S, ua, 30), t.thorax.r, -k * inward);
  const fd = rot(ua, axis, 180 - bend);
  return { hand: madd(E, fd, 32), elbow: E };
}

/* ---------- the two overhead extensions ---------- */

function makeOverhead(kind: 'high' | 'low'): Demo {
  const high = kind === 'high';
  const lean = high ? 28 : 4;
  const tilt = high ? 18 : 10; // the upper arms, forward of the trunk's line
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    const q = smooth(p);
    const { t, legs } = stance(lean, high, { lumbar: mode === 'arch' ? -14 : 0 });
    const F = t.thorax;
    const bend = mode === 'short' ? mix(88, 168, q) : mix(36, 168, q);
    let swing = 0;
    if (mode === 'pullover' && phase === 'conc') swing = 38 * Math.sin((Math.PI / 2) * q);
    if (mode === 'pullover' && phase === 'top') swing = 38;
    if (mode === 'pullover' && phase === 'ecc') swing = 38 * (1 - sstep(0, 0.6, 1 - q));
    const spec = (s: Side) => {
      const k = sign(s);
      const out = mode === 'flare' ? 16 : -3;
      const ua0 = norm(add(add(mul(F.u, Math.cos(tilt * DEG)), mul(F.f, Math.sin(tilt * DEG))), mul(F.r, (k * out) / 30)));
      const ua = rot(ua0, F.r, -swing);
      const { hand, elbow } = hinged(t, s, ua, bend, F.r);
      const spread = !high && mode !== 'flare' ? 4 * q : 0;
      return { hand: madd(hand, F.r, k * (spread - 1)), elbow: add(sub3(elbow, t.shoulder[s]), mul(F.f, 0.5)), palm: mul(F.r, -k) };
    };
    return pose(t, arms(t, spec('R'), spec('L')), legs);
  }
  // the rope is one length, so flared elbows can't take the hands any further apart than this
  const drawn: Demo['pose'] = (p, mode, phase) => (mode === 'flare' ? apart(at(p, mode, phase), 17, { flare: 1.6 }) : at(p, mode, phase));
  const pulley: V3 = high ? [-62, 168, 0] : [-38, 12, 0];
  return {
    id: high ? 'overhead-cable-extension' : 'overhead-rope-extension',
    views: [
      { id: 'side', label: 'Side', cam: CAMS.side },
      { id: 'front', label: 'Front', cam: CAMS.front },
    ],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Extend' },
    muscles: [
      { m: 'tricepsLong', act: high ? 0.92 : 0.9 },
      { m: 'triceps', act: 0.6 },
      { m: 'tricepsLateral', act: 0.5 },
    ],
    pose: at,
    drawn,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 90));
      const pl = column(cv, pulley[0] - 6, 0, pulley[1], [6, 0, 0], high ? 210 : 60);
      cableRope(cv, P, pl, 23);
      if (view === 'side') {
        const A = P.arms.R;
        cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
        if (mode === 'pullover' && p > 0.3) cv.over.push(warn(cv, A.e, 6));
        if (mode === 'arch') cv.over.push(warn(cv, P.waist, 8));
      } else if (mode === 'flare') for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
    },
    readouts: [
      {
        label: 'Elbow bend',
        value: elbowBend,
        hint: (v, mode) => (v < 50 ? 'deep stretch' : v > 165 ? 'arms straight' : mode === 'short' ? { text: 'never reaching the stretch', bad: true } : ''),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: high
          ? 'Face away from the pulley with a rope at about head height, one foot forward, leaning forward a little. Elbows up beside your head.'
          : 'Stand or kneel facing away from a low pulley, the rope behind your head, elbows pointing forward overhead.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] + 16, q[1] + 4];
        },
      },
      {
        title: 'Stretch',
        text: 'Lower the rope behind your head for 3 seconds into a deep stretch, elbows still. Hold it for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] - 12, q[1]];
        },
      },
      {
        title: 'Extend',
        text: high
          ? 'Straighten your arms forward and up, moving only at the elbows.'
          : 'Straighten your arms forward and up, pulling the rope ends slightly apart at the top for a hard squeeze.',
        at: startOf(TEMPO, 'top') + 0.1,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] + 12, q[1] - 6];
        },
      },
    ],
    mistakes: [
      {
        id: 'flare',
        label: 'Elbows flaring',
        looks: 'Your elbows splay out wide to the sides.',
        why: 'The pull moves off the long head of your triceps and onto your shoulders.',
        fix: 'Keep your elbows pointing forward, about shoulder-width apart.',
      },
      {
        id: 'short',
        label: 'No stretch',
        looks: 'The rope never goes down behind your head.',
        why: 'The deep overhead stretch is the whole point: it’s what makes this the long head’s best exercise.',
        fix: 'Let the rope sink behind your head until your triceps stretch, then hold for a second.',
      },
      high
        ? {
            id: 'pullover',
            label: 'Elbows dropping',
            looks: 'Your upper arms swing down as you extend, like a pullover.',
            why: 'Your lats and shoulders join in, and the triceps lose the overhead stretch.',
            fix: 'Keep your upper arms still beside your head. Only your elbows move.',
          }
        : {
            id: 'arch',
            label: 'Back arching',
            looks: 'Your lower back arches to get your arms overhead.',
            why: 'It loads your lower back, and the arch does part of the overhead reach for your shoulders, so the long head of your triceps stretches less.',
            fix: 'Ribs down and stomach braced. Kneel if that helps you stay still.',
          },
    ],
  };
}

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export const overheadCableExtension = makeOverhead('high');
export const overheadRopeExtension = makeOverhead('low');

/* ---------- Cable Pushdowns ---------- */

function pushdownPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const { t, legs } = stance(mode === 'lean' ? 32 : 10, false);
  const F = t.thorax;
  const bend = mode === 'short' ? mix(118, 176, q) : mix(64, 176, q);
  const drift = mode === 'drift' ? 34 * (1 - q) : 0;
  const spec = (s: Side) => {
    const k = sign(s);
    const down = norm(add(mul(F.u, -1), mul(F.f, 0.06)));
    const ua = rot(down, F.r, -drift);
    const { hand, elbow } = hinged(t, s, ua, bend, F.r, 1);
    return { hand: madd(hand, F.r, -k * 4), elbow: add(sub3(elbow, t.shoulder[s]), mul(F.f, -0.4)), palm: mul(F.u, -1) };
  };
  return pose(t, arms(t, spec('R'), spec('L')), legs);
}

export const pushdown: Demo = {
  id: 'cable-pushdown',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  tempo: TEMPO,
  words: { ecc: 'Let up', conc: 'Push down' },
  muscles: [
    { m: 'tricepsLateral', act: 0.88 },
    { m: 'triceps', act: 0.7 },
    { m: 'tricepsLong', act: 0.45 },
  ],
  pose: pushdownPose,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 80));
    const pl = column(cv, 52, 0, 200, [-6, 0, 0]);
    const mid = mix3(P.arms.R.h, P.arms.L.h, 0.5);
    cableLine(cv, pl, mid);
    rod(cv, madd(P.arms.R.h, [0, 0, 1], 4), madd(P.arms.L.h, [0, 0, 1], -4), 1.6);
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
      // the elbow stays pinned at the side
      cv.over.push(guide(cv, A.s, madd(A.s, [0, -1, 0], 36), mode === 'drift' && p < 0.6));
      if (mode === 'drift' && p < 0.6) cv.over.push(warn(cv, A.e, 6));
      if (mode === 'lean') cv.over.push(warn(cv, P.waist, 8));
    }
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v > 170 ? 'locked out: squeeze' : v < 75 ? 'full stretch' : ''),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Face the high pulley, stand tall with a slight lean, and pin your elbows to your sides.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 16, q[1]];
      },
    },
    {
      title: 'Push down',
      text: 'Straighten your arms fully, moving only at the elbows. Your elbows don’t move forward or back.',
      at: startOf(TEMPO, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 12, q[1]];
      },
    },
    {
      title: 'Let up',
      text: 'Let the bar rise for 3 seconds until your forearms are past level, and hold for 1 second.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 12, q[1] + 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'drift',
      label: 'Elbows drifting',
      looks: 'Your elbows float forward as the bar comes up.',
      why: 'Your shoulders join in, and the lateral head (the one this targets) loses its work.',
      fix: 'Pin your elbows to your sides and keep them there.',
    },
    {
      id: 'lean',
      label: 'Leaning over',
      looks: 'Bending over the bar and pushing it down with your bodyweight.',
      why: 'Your body moves the bar instead of your triceps.',
      fix: 'Stand tall with only a slight lean. Go lighter if you need to lean.',
    },
    {
      id: 'short',
      label: 'Short reps',
      looks: 'The bar only travels a short way, never rising past your waist.',
      why: 'You skip the stretched half of the rep.',
      fix: 'Let the bar rise until your forearms are past level, then push all the way down.',
    },
  ],
};

/* ---------- Crossbody Cable Extensions (one arm) ---------- */

function crossbodyPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const { t, legs } = stance(mode === 'lean' ? 22 : 6, false);
  const S = t.shoulder.R;
  const reachIn = mode === 'short' ? 0.45 : 0;
  // the hand from beside the far shoulder down across to the far hip
  const start: V3 = [S[0] + 17, S[1] - 9, -6];
  const end: V3 = [S[0] + 13, S[1] - 53, -9];
  const hand = mix3(mix3(start, end, reachIn), end, q);
  const out = mode === 'elbow' ? 1.6 : 0.35;
  const R = arm(t, 'R', { hand, elbow: [-0.3, -1, out], palm: [0, 0, -1] });
  const L = arm(t, 'L', handOnHip(t, 'L'));
  return pose(t, { R, L }, legs);
}

export const crossbodyExtension: Demo = {
  id: 'crossbody-cable-extension',
  views: [
    { id: 'front', label: 'Front', cam: CAMS.front },
    { id: 'side', label: 'Side', cam: CAMS.side },
  ],
  tempo: TEMPO,
  words: { ecc: 'Let up', conc: 'Extend' },
  muscles: [
    { m: 'tricepsLateral', act: 0.85, side: 'R' },
    { m: 'triceps', act: 0.78, side: 'R' },
  ],
  pose: crossbodyPose,
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 90));
    const pl = column(cv, 22, -70, 200, [0, 0, 6]);
    const h = P.arms.R.h;
    cableLine(cv, pl, h);
    handle(cv, h, [1, 0, 0], 5);
    if (view === 'front') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 7));
      if (mode === 'elbow' && p > 0.2) cv.over.push(warn(cv, A.e, 6));
      if (mode === 'lean') cv.over.push(warn(cv, P.waist, 8));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v) => (v > 160 ? 'squeeze' : v < 70 ? 'full stretch' : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Stand side-on to a high pulley and take the handle in your far hand, up by the opposite shoulder. Pin that elbow to your ribs.',
      at: startOf(TEMPO, 'pause') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Extend',
      text: 'Pull down and across your body in one arc, finishing with your hand near the opposite hip. Your elbow stays tight to your ribs.',
      at: startOf(TEMPO, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 12, q[1] + 4];
      },
    },
    {
      title: 'Let up',
      text: 'Let the handle rise back across for 3 seconds, and hold the stretch for 1 second.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 12, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'elbow',
      label: 'Elbow flaring',
      looks: 'Your elbow lifts away from your ribs as you pull.',
      why: 'Your shoulder starts doing the pulling, and your triceps do less.',
      fix: 'Keep your elbow pinned to your ribs. Only your forearm moves.',
    },
    {
      id: 'short',
      label: 'Short reps',
      looks: 'The handle never comes back up past your chest.',
      why: 'You skip the stretched part of the rep.',
      fix: 'Let the handle come all the way back up by your opposite shoulder before the next rep.',
    },
    {
      id: 'lean',
      label: 'Leaning in',
      looks: 'Bending at the waist and twisting toward the cable.',
      why: 'Your body moves the weight instead of your arm.',
      fix: 'Stand tall and still. Go lighter if you need to lean.',
    },
  ],
};
