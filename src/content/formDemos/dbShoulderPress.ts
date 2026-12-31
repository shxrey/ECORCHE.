import { arms, footAngles, legs, pose, sign, SIDES, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, guide, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo } from '@/lib/formDemo/demo';
import { dumbbell, post } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix3, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { archedOnPad } from './redraw';

/**
 * Seated Dumbbell Shoulder Press (legs-b1): on an upright bench, from the
 * dumbbells at shoulder level up and slightly in, stopping with them a few
 * centimetres apart (no clacking).
 */

const SEAT = 46;
const HIP: V3 = [0, SEAT + 9, 0];
const LEAN = -8;
const Z: V3 = [0, 0, 1];

// relative to each shoulder joint (x forward, y up, z outward)
const HAND_BOTTOM: V3 = [8, 10, 24];
const HAND_TOP: V3 = [3, 60.5, 4];
const ELBOW_BOTTOM: V3 = [10, -16, 26];
const ELBOW_TOP: V3 = [5, 27, 9];

function at(p: number, mode: string): Pose {
  let pp = p;
  let arch = 0;
  let inward = 0;
  if (mode === 'half') pp = 0.45 + 0.55 * p;
  if (mode === 'arch') arch = 0.8 + 0.2 * smooth(p);
  if (mode === 'clack') inward = 8 * smooth((p - 0.55) / 0.45);
  const t = trunk({ hip: HIP, lean: LEAN + 13 * arch, lumbar: -14 * arch, thoracic: -3 * arch });
  const spec = (s: Side) => {
    const k = sign(s);
    const rel = mix3(HAND_BOTTOM, HAND_TOP, pp);
    const out = rel[2] + 2.5 * Math.sin(Math.PI * pp) - inward;
    const pole = mix3(ELBOW_BOTTOM, ELBOW_TOP, pp);
    const S = t.shoulder[s];
    return {
      hand: [S[0] + rel[0], S[1] + rel[1], S[2] + k * out] as V3,
      elbow: [pole[0], pole[1], k * pole[2]] as V3,
      palm: [1, 0, 0] as V3,
    };
  };
  const L = legs(t, { foot: [52, 0, 17], ...footAngles('R', 0, 10) }, { foot: [52, 0, -17], ...footAngles('L', 0, 10) });
  return pose(t, arms(t, spec('R'), spec('L')), L);
}

const elbowBend = (P: Pose) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h);
const upperArmLift = (P: Pose) => {
  const ua = sub(P.arms.R.e, P.arms.R.s);
  return Math.asin(Math.max(-1, Math.min(1, ua[1] / Math.hypot(ua[0], ua[1], ua[2])))) / DEG;
};
/** the gap between the dumbbells' inner ends */
const gap = (P: Pose) => Math.abs(P.arms.R.h[2] - P.arms.L.h[2]) - 2 * 13.5;
const T = PROGRAM_TEMPO;

export const dbShoulderPress: Demo = {
  id: 'db-shoulder-press',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'frontDelt', act: 0.83 },
    { m: 'sideDelt', act: 0.48 },
    { m: 'triceps', act: 0.52 },
  ],
  pose: at,
  // an arch big enough to see, the shoulders still on the pad
  drawn: (p, mode) => (mode === 'arch' ? archedOnPad(at(p, mode), -LEAN, 15 + 7 * p) : at(p, mode)),
  scene({ cv, view, pose: P, right, mode, p }) {
    const side = view === 'side';
    cv.push(-99, floor(cv, [20, 0, 0], side ? 75 : 70));
    const pel = trunk({ hip: HIP, lean: LEAN }).pelvis;
    cv.push(-11, path('fd-pad', wbox(cv, [4, SEAT - 3, 0], 40, 6.5, 34)));
    cv.push(-12, path('fd-pad', box(cv, madd(madd(HIP, pel.u, 34), pel.f, -12.5), pel.f, pel.u, Z, 6.5, 66, 28)));
    post(cv, [2, 2, 0], [2, SEAT - 6, 0], 6, 'fd-eq2', -60);
    post(cv, [-28, 2, 0], [40, 2, 0], 6, 'fd-eq2', -60);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { half: 15, r: 8.5 });
    if (side) {
      const A = P.arms.R;
      const bend = elbowBend(P);
      cv.over.push(angleArc(cv, A.s, A.e, A.h, bend, bend > 176));
      // the bottom: dumbbells at shoulder level
      const hb = madd(right.shoulder.R, [HAND_BOTTOM[0], HAND_BOTTOM[1], 0], 1);
      const half = mode === 'half';
      cv.over.push(guide(cv, [hb[0] - 8, hb[1], hb[2]], [hb[0] + 30, hb[1], hb[2]], half));
      if (half || p < 0.3) cv.over.push(label(cv, [hb[0] + 10, hb[1], hb[2]], half ? 'too high' : 'shoulder level', { dy: -3, bad: half }));
      if (mode === 'arch') {
        const g = madd(madd(P.hip, P.pelvis.u, 14), P.pelvis.f, -9);
        cv.over.push(warn(cv, g, 6));
      }
    } else if (mode === 'clack' && p > 0.7) {
      cv.over.push(warn(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), 9));
    }
  },
  readouts: [
    {
      label: 'Elbow bend',
      value: elbowBend,
      hint: (v) => (v > 176 ? { text: 'locked out', bad: true } : v < 80 ? 'deep stretch' : ''),
    },
    {
      label: 'Upper arm',
      value: upperArmLift,
      show: (v) => (Math.abs(v) <= 3 ? 'Level' : `${Math.abs(Math.round(v))}° ${v < 0 ? 'below' : 'above'}`),
      hint: () => 'vs shoulder height',
    },
    {
      label: 'Gap at the top',
      value: gap,
      show: (v) => (v <= 0.5 ? 'Touching' : `${Math.round(v)} cm`),
      hint: (v) => (v <= 0.5 ? { text: 'clacking', bad: true } : 'a few cm apart'),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Back flat on an upright bench, feet planted. Dumbbells at shoulder level, palms facing forward, elbows a little in front of your body.',
      at: startOf(T, 'pause') + 0.01,
      mark: ({ cv }) => {
        const q = cv.P([-30, 70, 0]);
        return [q[0], q[1]];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until the dumbbells reach shoulder level. Hold the stretch for 1 second.',
      at: startOf(T, 'pause') + 0.5,
      during: ['ecc', 'pause'],
      mark: ({ cv, right }) => {
        const hb = madd(right.shoulder.R, [HAND_BOTTOM[0], HAND_BOTTOM[1], 0], 1);
        const q = cv.P(hb);
        return [q[0] + 38, q[1]];
      },
    },
    {
      title: 'Press',
      text: 'Press up and slightly in. Stop just before your elbows lock, with the dumbbells a few centimetres apart.',
      at: startOf(T, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] + 14, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'clack',
      label: 'Clacking at the top',
      looks: 'Bringing the dumbbells together so they bump at the top.',
      why: 'Your shoulders get to rest at the top, and the path swings inward instead of pressing up.',
      fix: 'Press up and slightly in, and stop with the dumbbells a few centimetres apart.',
    },
    {
      id: 'arch',
      label: 'Back arched',
      looks: 'Your lower back peels off the pad and your chest lifts.',
      why: 'The press turns into an incline press: more chest, less shoulder, and more load on your lower back.',
      fix: 'Ribs down, lower back on the pad. If you can’t keep it there, the dumbbells are too heavy.',
    },
    {
      id: 'half',
      label: 'Half reps',
      looks: 'The dumbbells stop well above shoulder level.',
      why: 'You skip the stretched position, which this program pauses in on purpose.',
      fix: 'Lower until the dumbbells reach shoulder level, then hold for 1 second.',
    },
  ],
};
