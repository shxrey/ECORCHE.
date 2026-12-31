import { ankleOver, arms, leg, pose, sign, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, floor, path, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type PhaseKind } from '@/lib/formDemo/demo';
import { post } from '@/lib/formDemo/kit';
import { add, angleAt, dist, madd, mix, mul, norm, rot, solve, sstep, type V3 } from '@/lib/formDemo/math';
import { releg } from './redraw';

/**
 * Leg Press, "The Widowmaker" (legs-a3, legs-b3): a 45° sled. Lower under
 * control until the knees are bent to about 90° with the hips still down,
 * press through the whole foot, stop just short of locking the knees, and
 * keep going until the legs refuse to extend.
 */

const HIP: V3 = [0, 50, 0];
const LEAN = -46;
/** the sled's rail: up and forward at 45° */
const RAIL = norm([1, 1, 0]);
/** across the platform, toward the toes (up and back) */
const UPP = norm([-1, 1, 0]);
/** the platform as drawn: tipped this far past square to the rail, the feet lower on it, so the hips can stay down at the bottom */
const TILT = 20;
const LOW = 3;
const RISE = 12;
const FOOT_HALF = 16;
const Z: V3 = [0, 0, 1];

function at(p: number, mode: string, phase: PhaseKind): Pose {
  void phase;
  const d = 1 - p;
  let reach = mix(56.4, 84.2, p);
  let lean = LEAN;
  let lumbar = 0;
  let hip = HIP;
  let heel = 0;
  if (mode === 'half') reach = mix(71, 84.2, p);
  if (mode === 'lockout') reach = mix(56.4, 84.9, p);
  if (mode === 'butt') {
    const curl = sstep(0.55, 1, d);
    reach = mix(48, 84.2, p);
    lean = LEAN - 17 * curl;
    lumbar = 23 * curl;
    hip = add(HIP, mul(RAIL, 3 * curl));
  }
  if (mode === 'heels') heel = 16 * sstep(0.45, 1, d);
  const thoracic = LEAN - lean - lumbar;
  const t = trunk({ hip, lean, lumbar, thoracic, nod: 12 });
  const foot = (s: Side) => {
    const k = sign(s);
    const ankle = madd(madd(madd(t.hipJoint[s], RAIL, reach), UPP, RISE), Z, k * (FOOT_HALF - 9));
    const ball = madd(madd(ankle, UPP, 14), RAIL, 8);
    const dir = rot(UPP, Z, -heel);
    const up = rot(mul(RAIL, -1), Z, -heel);
    return leg(t, s, { foot: ball, dir, up, knee: [-0.35, 1, 0] });
  };
  const hand = (s: Side): V3 => madd(madd(madd(t.hip, t.pelvis.f, 11), t.pelvis.u, -3), Z, sign(s) * 29);
  const spec = (s: Side) => ({ hand: hand(s), elbow: [-0.6, -0.6, sign(s) * 0.4] as V3, palm: [0, 0, -sign(s)] as V3 });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

/** The feet on the tilted platform: each as far out along the rail as keeps the knee bent as it was. */
function onPlate(P: Pose, mode: string): Pose {
  let Q = P;
  for (const s of ['R', 'L'] as Side[]) {
    const L = P.legs[s];
    const dir = rot(L.dir, Z, -TILT);
    const up = rot(L.up, Z, -TILT);
    const ankleAt = (x: number) => {
      const ball = madd(madd([L.hip[0], L.hip[1], L.ball[2]], RAIL, x), UPP, mode === 'heels' ? -2 : LOW);
      return ankleOver(ball, dir, up);
    };
    const far = dist(L.hip, L.ankle);
    Q = releg(Q, s, { ankle: ankleAt(solve((x) => dist(L.hip, ankleAt(x)) - far, 20, 110)), dir, up });
  }
  return Q;
}

const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const hipAngle = (P: Pose) => angleAt(P.neck, P.hip, P.legs.R.knee);
const T = PROGRAM_TEMPO;

export const legPress: Demo = {
  id: 'leg-press',
  views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
  words: { ecc: 'Lower', conc: 'Press' },
  muscles: [
    { m: 'quads', act: 0.9 },
    { m: 'glutes', act: 0.62 },
    { m: 'adductors', act: 0.3 },
  ],
  pose: at,
  drawn: (p, mode, phase) => onPlate(at(p, mode, phase), mode),
  scene({ cv, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [40, 0, 0], 100));
    // the frame, the rail and the seat
    post(cv, [-60, 4, 0], [150, 4, 0], 8, 'fd-eq2', -60);
    post(cv, madd(madd(HIP, RAIL, 10), UPP, -24), madd(madd(HIP, RAIL, 165), UPP, -24), 6, 'fd-eq2', -60);
    post(cv, [-20, 4, 0], madd(HIP, UPP, -14), 6, 'fd-eq2', -58);
    const { u, f } = trunk({ hip: HIP, lean: LEAN }).pelvis;
    cv.push(-12, path('fd-pad', box(cv, madd(madd(HIP, u, 34), f, -12.5), f, u, Z, 6.5, 76, 34)));
    cv.push(-11, path('fd-pad', box(cv, madd(madd(HIP, u, -12), f, 7), f, u, Z, 40, 6.5, 40)));
    // the platform on its sled
    const balls = madd(P.legs.R.ball, P.legs.L.ball, 1);
    const mid: V3 = [balls[0] / 2, balls[1] / 2, 0];
    const out = rot(RAIL, Z, -TILT);
    const along = rot(UPP, Z, -TILT);
    const plate = madd(madd(mid, out, 2.4), along, 0);
    cv.push(cv.depth(plate) - 40, path('fd-eq', box(cv, plate, out, along, Z, 4, 62, 72)));
    cv.push(cv.depth(plate) - 41, path('fd-eq2', box(cv, madd(madd(plate, RAIL, 8), UPP, -6), RAIL, UPP, Z, 12, 34, 56)));
    const L = P.legs.R;
    const bend = kneeAngle(P);
    cv.over.push(angleArc(cv, L.hip, L.knee, L.ankle, bend, mode === 'lockout' && bend > 176, 9));
    if (mode === 'lockout' && p > 0.85) cv.over.push(warn(cv, L.knee, 6.5));
    if (mode === 'butt' && p < 0.35) cv.over.push(warn(cv, madd(P.hip, P.pelvis.u, -10), 8));
    if (mode === 'heels' && p < 0.5) cv.over.push(warn(cv, L.heel, 5.5));
  },
  readouts: [
    {
      label: 'Knee angle',
      value: kneeAngle,
      hint: (v, mode) => (v > 176 ? { text: 'locked out', bad: true } : v < 100 ? 'deep' : mode === 'half' ? { text: 'not deep enough', bad: true } : ''),
    },
    { label: 'Hip angle', value: hipAngle, hint: (v) => (v < 55 ? { text: 'hips curling up', bad: true } : 'hips down on the seat') },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Back and hips flat against the pad, feet about shoulder-width in the middle of the platform. Hold the handles and release the safeties.',
      at: startOf(T, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 4, q[1] - 16];
      },
    },
    {
      title: 'Down',
      text: 'Lower the sled for 3 seconds, knees tracking over your toes, until they are bent to about 90°.',
      at: startOf(T, 'ecc') + 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] - 2, q[1] - 14];
      },
    },
    {
      title: 'Bottom',
      text: 'Go only as deep as your hips stay down and your lower back stays on the pad. Hold for 1 second.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 4, q[1] + 15];
      },
    },
    {
      title: 'Press',
      text: 'Push through your whole foot. Stop just short of locking your knees and go straight into the next rep, until your legs won’t extend.',
      at: startOf(T, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.toe);
        return [q[0] + 12, q[1] - 4];
      },
    },
  ],
  mistakes: [
    {
      id: 'butt',
      label: 'Hips curling up',
      looks: 'At the bottom your hips curl up off the seat and your lower back rounds off the pad.',
      why: 'Under a heavy sled that puts the load on your lower back. It’s a common way to hurt it on this machine.',
      fix: 'Lower only as far as your hips stay down and your back stays flat on the pad.',
    },
    {
      id: 'half',
      label: 'Short reps',
      looks: 'Moving the sled only a short way, knees barely bending.',
      why: 'A heavy load moved a short distance feels hard, but you skip the deep range where your quads and glutes work most.',
      fix: 'Lower until your knees are bent to about 90°, as deep as your hips stay down.',
    },
    {
      id: 'lockout',
      label: 'Locking the knees',
      looks: 'At the top your knees snap fully straight and lock.',
      why: 'The load rests on your knee joints instead of your quads, and your quads get a break every rep.',
      fix: 'Stop just short of straight and go straight into the next rep.',
    },
    {
      id: 'heels',
      label: 'Heels lifting',
      looks: 'At the bottom your heels come off the platform and you push through your toes.',
      why: 'Your knees take extra strain and you lose the drive from your glutes.',
      fix: 'Keep your whole foot flat on the platform and push through your heels and mid-foot.',
    },
  ],
};
