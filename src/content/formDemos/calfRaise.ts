import { ankleOver, arms, footAngles, leg, pose, sign, trunk, type Leg, type Pose, type Side } from '@/lib/formDemo/body';
import { box, CAMS, capsule, floor, guide, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { post } from '@/lib/formDemo/kit';
import { madd, mix, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * The Calf Routine (legs-a6, legs-b6): 6A standing calf raises (straight
 * knees: the gastrocnemius), straight into 6B seated calf raises (bent knees:
 * the soleus). Full stretch, a pause, as high onto the toes as possible and
 * a short squeeze at the top.
 */

const STEP_Y = 12;
const FOOT_HALF = 12;
const Z: V3 = [0, 0, 1];

const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 1],
];
const BOUNCE: Tempo = [
  ['ecc', 0.8],
  ['pause', 0],
  ['conc', 0.6],
  ['top', 0.15],
];

/** heel below (−) or above (+) the ball of the foot, in degrees of foot tilt */
function pitchAt(p: number, mode: string): number {
  if (mode === 'short') return mix(-1, 13, p);
  return mix(-24, 31, p);
}

/** the foot's tilt: + heel up, − heel down (degrees) */
const footTilt = (L: Leg) => Math.asin(Math.max(-1, Math.min(1, -L.dir[1]))) * (180 / Math.PI);

function standing(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const pitch = pitchAt(p, mode);
  const bendKnees = mode === 'knees' ? 26 * sstep(0, 0.6, 1 - p) : 0;
  const feet = (s: Side) => {
    const ball: V3 = [0, STEP_Y, sign(s) * FOOT_HALF];
    return { ball, ...footAngles(s, pitch, 0) };
  };
  // the ankle under the hips, legs straight (or bent, for the mistake)
  const fr = feet('R');
  const ankle = ankleOver(fr.ball, fr.dir, fr.up);
  const legLen = 2 * 43 * Math.sin(((180 - bendKnees) / 2) * (Math.PI / 180)) - 0.4;
  const hip: V3 = [ankle[0] - bendKnees * 0.25, ankle[1] + Math.sqrt(Math.max(1, legLen * legLen - 9)), 0];
  const t = trunk({ hip, lean: 3 + bendKnees * 0.15 });
  const legsOf = (s: Side) => {
    const f = feet(s);
    return leg(t, s, { foot: f.ball, dir: f.dir, up: f.up, knee: [1, 0, 0] });
  };
  // hands on the handles in front of the shoulder pads
  const hand = (s: Side): V3 => madd(madd(madd(t.shoulder[s], t.thorax.f, 13), t.thorax.u, 9), Z, -sign(s) * 3);
  const spec = (s: Side) => ({ hand: hand(s), elbow: [0.1, -1, sign(s) * 0.3] as V3, palm: [0, 0, -sign(s)] as V3 });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legsOf('R'), L: legsOf('L') });
}

const SEAT_HIP: V3 = [-40, 64, 0];
function seated(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const pitch = pitchAt(p, mode);
  const t = trunk({ hip: SEAT_HIP, lean: 6 });
  const legsOf = (s: Side) => {
    const f = footAngles(s, pitch, 0);
    return leg(t, s, { foot: [17, STEP_Y, sign(s) * FOOT_HALF], dir: f.dir, up: f.up, knee: [0.6, 1, 0] });
  };
  const L = { R: legsOf('R'), L: legsOf('L') };
  const hand = (s: Side): V3 => madd(L[s].knee, [-6, 12, sign(s) * 9], 1);
  const spec = (s: Side) => ({ hand: hand(s), elbow: [-0.3, -1, sign(s) * 0.6] as V3, palm: [0, -1, 0] as V3 });
  return pose(t, arms(t, spec('R'), spec('L')), L);
}

function make(kind: 'standing' | 'seated'): Demo {
  const at = kind === 'standing' ? standing : seated;
  const steps: Demo['steps'] = [
    {
      title: 'Set up',
      text:
        kind === 'standing'
          ? 'Balls of your feet on the edge of the step, shoulders under the pads, knees straight but not locked.'
          : 'Sit with the pad snug on your lower thighs and the balls of your feet on the edge of the step.',
      at: startOf(TEMPO, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(kind === 'standing' ? P.head : P.legs.R.knee);
        return kind === 'standing' ? [q[0] - 16, q[1]] : [q[0] + 2, q[1] - 26];
      },
    },
    {
      title: 'Lower',
      text: 'Lower your heels for 3 seconds, as far below the step as they go.',
      at: startOf(TEMPO, 'ecc') + 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.heel);
        return [q[0] - 12, q[1] + 4];
      },
    },
    {
      title: 'Stretch',
      text: 'Hold the bottom stretch for 1 second. No bouncing.',
      at: startOf(TEMPO, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.ankle);
        return [q[0] - 14, q[1] - 10];
      },
    },
    {
      title: 'Rise',
      text: 'Rise as high onto your toes as you can and hold the squeeze for a moment.',
      at: startOf(TEMPO, 'top') + 0.5,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.toe);
        return [q[0] + 12, q[1] - 4];
      },
    },
  ];
  const mistakes: Demo['mistakes'] = [
    {
      id: 'bounce',
      label: 'Bouncing',
      looks: 'Dropping fast and bouncing straight back up out of the bottom.',
      why: 'Your Achilles tendon’s spring does the lifting instead of your calves, and you skip the pause in the stretch.',
      fix: 'Lower for 3 seconds, hold the stretch for 1, then rise.',
      tempo: BOUNCE,
    },
    {
      id: 'short',
      label: 'Short reps',
      looks: 'Tiny reps: your heels never drop below the step and you barely rise.',
      why: 'Calves grow best through a full stretch and a full squeeze, and you’re skipping both.',
      fix: 'Let your heels sink as low as they go, then rise as high onto your toes as you can.',
    },
  ];
  if (kind === 'standing')
    mistakes.push({
      id: 'knees',
      label: 'Bending the knees',
      looks: 'Bending your knees at the bottom and straightening them to push the weight up.',
      why: 'Your legs throw the weight up instead of your calves, and bent knees take the gastrocnemius (the muscle this one targets) out of play.',
      fix: 'Keep your knees straight but not locked. Only your ankles move.',
    });
  return {
    id: kind === 'standing' ? 'standing-calf-raise' : 'seated-calf-raise',
    views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Rise', pause: 'Stretch', top: 'Squeeze' },
    muscles: kind === 'standing' ? [{ m: 'gastrocnemius', act: 0.9 }, { m: 'soleus', act: 0.45 }] : [{ m: 'soleus', act: 0.88 }, { m: 'gastrocnemius', act: 0.25 }],
    pose: at,
    scene({ cv, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 70));
      cv.push(-30, path('fd-eq', wbox(cv, [14, STEP_Y / 2, 0], 30, STEP_Y, 56)));
      const L = P.legs.R;
      if (kind === 'standing') {
        // shoulder pads on a lever from the machine behind
        for (const s of ['R', 'L'] as Side[]) {
          const top = madd(P.shoulder[s], P.thorax.u, 7.5);
          cv.push(cv.depth(top) + 1, path('fd-pad', box(cv, top, P.thorax.f, P.thorax.u, Z, 16, 7, 11)));
        }
        const mid = madd(madd(P.shoulder.R, P.shoulder.L, 1), P.thorax.u, 0);
        const beam: V3 = [mid[0] / 2 - 10, mid[1] / 2 + 11, 0];
        post(cv, beam, [-55, beam[1] + 2, 0], 6, 'fd-eq2', -40);
        post(cv, [-55, 2, 0], [-55, 205, 0], 8, 'fd-eq2', -60);
      } else {
        cv.push(-11, path('fd-pad', wbox(cv, [-38, 50, 0], 42, 6.5, 40)));
        post(cv, [-38, 2, 0], [-38, 46, 0], 7, 'fd-eq2', -60);
        // the knee pad, riding on the lower thighs
        const knees = madd(P.legs.R.knee, P.legs.L.knee, 1);
        const padC: V3 = [knees[0] / 2 - 7, knees[1] / 2 + 10, 0];
        cv.push(cv.depth(padC) + 1, path('fd-pad', capsule(cv, madd(padC, Z, -18), 4.8, madd(padC, Z, 18), 4.8)));
        post(cv, madd(padC, Z, 22), [padC[0] - 6, 2, 22], 4, 'fd-eq', cv.depth([0, 0, 22]));
      }
      // the step's edge level, and how far below and above it the heel goes
      cv.over.push(guide(cv, [L.ball[0] - 32, STEP_Y, L.ball[2]], [L.ball[0] + 4, STEP_Y, L.ball[2]], mode === 'short'));
      if (p < 0.25 || mode === 'short') cv.over.push(label(cv, [L.ball[0] - 32, STEP_Y, L.ball[2]], mode === 'short' ? 'heel never drops' : 'step', { dx: -2, dy: -3, anchor: 'end', bad: mode === 'short' }));
      if (mode === 'knees' && p < 0.6) cv.over.push(warn(cv, L.knee, 6));
    },
    readouts: [
      {
        label: 'Foot',
        value: (P) => footTilt(P.legs.R),
        show: (v) => (Math.abs(v) < 3 ? 'Level' : `${Math.abs(Math.round(v))}° heel ${v < 0 ? 'down' : 'up'}`),
        hint: (v) => (v < -15 ? 'deep stretch' : v > 22 ? 'high on the toes' : ''),
      },
      {
        label: 'Heel',
        value: (P) => P.legs.R.heel[1] - STEP_Y,
        show: (v) => (Math.abs(v) < 1 ? 'Level' : `${Math.abs(Math.round(v))} cm ${v < 0 ? 'below' : 'above'}`),
        hint: () => 'vs the step',
      },
    ],
    steps,
    mistakes,
  };
}

export const standingCalfRaise = make('standing');
export const seatedCalfRaise = make('seated');
