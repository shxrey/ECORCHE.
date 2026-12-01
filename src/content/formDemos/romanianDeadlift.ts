import { arms, footAngles, leg, pose, sign, STAND_HIP, trunk, type Leg, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { CAMS, floor, guide, label, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type PhaseKind } from '@/lib/formDemo/demo';
import { barbell, dumbbell } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * Romanian deadlifts (legs-a4 with a barbell, legs-b4 with dumbbells): soft
 * knees, hips pushed back until the hamstrings stretch, the weight kept
 * against the legs (a barbell in front, dumbbells along the sides), back
 * flat; then hips forward to stand.
 */

const BALL_X = 12;
const FOOT_HALF = 13;
const MID_X = 5;
const ARM = 61.4;

type Kind = 'barbell' | 'dumbbell';

/** The front (or, for dumbbells, the middle) of the near leg, in x, at height y. */
function legX(L: Leg, y: number, kind: Kind): number {
  const front = kind === 'barbell';
  const a = madd(L.hip, L.ant, front ? 8 : 0);
  const k = madd(L.knee, L.ant, front ? 6 : 0);
  const n = madd(L.ankle, [1, 0, 0], front ? 4 : 1);
  if (y >= k[1]) return a[0] + ((k[0] - a[0]) * (y - a[1])) / (k[1] - a[1] || 1);
  return k[0] + ((n[0] - k[0]) * (y - k[1])) / (n[1] - k[1] || 1);
}

function makePose(kind: Kind) {
  const grip = kind === 'barbell' ? 25 : 23;
  return function at(p: number, mode: string, phase: PhaseKind): Pose {
    void phase;
    const d = 1 - p;
    let lean = 65 * d;
    let hipX = mix(-1, -27, d);
    let hipY = STAND_HIP - 0.4 - 9 * d;
    let lumbar = 0;
    let thoracic = 0;
    if (mode === 'round') {
      lean = 50 * d;
      hipX = mix(-1, -16, d);
      hipY = STAND_HIP - 0.4 - 7 * d;
      lumbar = 24 * sstep(0.35, 1, d);
      thoracic = 18 * sstep(0.35, 1, d);
    }
    if (mode === 'squat') {
      lean = 40 * d;
      hipX = mix(-1, -16, d);
      hipY = STAND_HIP - 0.4 - 30 * d;
    }
    if (mode === 'lean') {
      const back = sstep(0.75, 1, p);
      lean -= 13 * back;
      hipX += 7 * back;
      lumbar -= 6 * back;
    }
    const t: Trunk = trunk({ hip: [hipX, hipY, 0], lean, lumbar, thoracic, nod: -0.3 * (lean + lumbar + thoracic) });
    const feet = (s: Side) => leg(t, s, { foot: [BALL_X, 0, sign(s) * FOOT_HALF], ...footAngles(s, 0, 6) });
    const L = { R: feet('R'), L: feet('L') };
    // the hands hang from the shoulders, swung back or forward to keep the weight against the legs
    const hand = (s: Side): V3 => {
      const S = t.shoulder[s];
      const z = sign(s) * grip;
      const dz = z - S[2];
      const reachXY = Math.sqrt(Math.max(1, ARM * ARM - dz * dz));
      if (mode === 'drift') return [S[0] + 2, S[1] - reachXY, z];
      let y = S[1] - reachXY;
      let x = S[0];
      for (let i = 0; i < 4; i++) {
        x = legX(L.R, y, kind) + (kind === 'barbell' ? 2.6 : 0);
        y = S[1] - Math.sqrt(Math.max(1, reachXY * reachXY - (x - S[0]) ** 2));
      }
      return [x, y, z];
    };
    const spec = (s: Side) =>
      kind === 'barbell'
        ? { hand: hand(s), elbow: [-0.6, 0.2, sign(s) * 0.3] as V3, palm: [-1, 0, 0] as V3 }
        : { hand: hand(s), elbow: [-0.8, 0.1, sign(s) * 0.4] as V3, palm: [0, 0, -sign(s)] as V3 };
    return pose(t, arms(t, spec('R'), spec('L')), L);
  };
}

const hipHinge = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;
const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);
const T = PROGRAM_TEMPO;

function make(kind: Kind): Demo {
  const at = makePose(kind);
  const weightAt = (P: Pose): V3 => {
    const a = P.arms.R.h;
    const b = P.arms.L.h;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0];
  };
  return {
    id: kind === 'barbell' ? 'barbell-rdl' : 'dumbbell-rdl',
    views: [{ id: 'side', label: 'Side', cam: CAMS.side }],
    words: { ecc: 'Lower', conc: 'Stand' },
    muscles: [
      { m: 'hamstrings', act: 0.9 },
      { m: 'glutes', act: 0.78 },
      { m: 'lowerBack', act: 0.5 },
      { m: 'forearmFlexors', act: 0.3 },
    ],
    pose: at,
    scene({ cv, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 75));
      if (kind === 'barbell') barbell(cv, weightAt(P), [0, 0, 1], { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] });
      else for (const s of ['R', 'L'] as Side[]) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 15, r: 8 });
      // the weight's path, kept over the middle of the foot at the bottom
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(weightAt(at(i / 16, mode, 'conc')));
      cv.over.push(track(cv, pts));
      const w = weightAt(P);
      const off = mode === 'drift' && p < 0.8;
      cv.over.push(guide(cv, [MID_X, 0, 0], [MID_X, 120, 0], off));
      if (off) {
        cv.over.push(label(cv, [MID_X, 120, 0], 'away from the legs', { dx: 3, dy: 2, bad: true }));
        cv.over.push(warn(cv, w, 6));
      }
      if (mode === 'round' && p < 0.45) cv.over.push(warn(cv, madd(madd(P.waist, P.lumbar.f, -4), P.lumbar.u, -4), 7.5));
      if (mode === 'squat' && p < 0.6) cv.over.push(warn(cv, P.legs.R.knee, 6.5));
      if (mode === 'lean' && p > 0.8) cv.over.push(warn(cv, P.waist, 7));

    },
    readouts: [
      { label: 'Hip hinge', value: hipHinge, hint: (v) => (v > 40 ? 'torso tipped forward' : v < 5 ? 'standing tall' : '') },
      {
        label: 'Knee angle',
        value: kneeAngle,
        hint: (v, mode) => (mode === 'squat' && v < 140 ? { text: 'too much bend', bad: true } : 'soft, fixed bend'),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text:
          kind === 'barbell'
            ? 'Stand tall, feet hip-width, the bar against your thighs with your hands just outside your legs. Soften your knees a little and keep them there.'
            : 'Stand tall, feet hip-width, a dumbbell in each hand at your sides, palms in. Soften your knees a little and keep them there.',
        at: startOf(T, 'top') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] - 16, q[1]];
        },
      },
      {
        title: 'Hips back',
        text:
          kind === 'barbell'
            ? 'Push your hips back for 3 seconds, sliding the bar down your thighs and shins. Back flat, chest proud.'
            : 'Push your hips back for 3 seconds, the dumbbells sliding down the sides of your legs. Back flat, chest proud.',
        at: startOf(T, 'ecc') + 1.5,
        during: ['ecc'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.hip);
          return [q[0] - 16, q[1] - 4];
        },
      },
      {
        title: 'Bottom',
        text: 'Stop when you feel a deep stretch in your hamstrings, before your lower back starts to round. Hold it for 1 second.',
        at: startOf(T, 'pause') + 0.5,
        during: ['pause'],
        mark: ({ cv, right }) => {
          const q = cv.P(right.legs.R.knee);
          return [q[0] - 22, q[1] + 6];
        },
      },
      {
        title: 'Stand',
        text: 'Drive your hips forward to stand tall, the weight close to your legs all the way up.',
        at: startOf(T, 'conc') + 0.45,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(weightAt(P));
          return [q[0] + 14, q[1]];
        },
      },
    ],
    mistakes: [
      {
        id: 'round',
        label: 'Back rounding',
        looks: 'Your back rounds as you reach the weight lower, and your hips barely move back.',
        why: 'The stretch moves off your hamstrings, and your lower back ends up holding the load.',
        fix: 'Your depth is where your hips can’t go back any further. Stop there, with your back flat.',
      },
      {
        id: 'squat',
        label: 'Squatting it',
        looks: 'Your knees bend a lot and your hips drop, so it turns into a squat.',
        why: 'With bent knees the hamstrings stay slack. They only stretch when your hips go back over fairly straight legs.',
        fix: 'Keep the same soft knee bend all the way and push your hips back, not down.',
      },
      {
        id: 'drift',
        label: 'Weight drifting',
        looks: kind === 'barbell' ? 'The bar swings away from your legs as you go down.' : 'The dumbbells swing out in front of your legs as you go down.',
        why: 'The further the weight is from your legs, the more your lower back has to hold it, and you tip forward.',
        fix: kind === 'barbell' ? 'Keep the bar touching your thighs and shins the whole way.' : 'Keep the dumbbells brushing the sides of your legs the whole way.',
      },
      {
        id: 'lean',
        label: 'Leaning back',
        looks: 'At the top you lean back and push your hips out past your feet.',
        why: 'It squeezes your lower back and adds nothing for the glutes or hamstrings.',
        fix: 'Stand up tall and stop when your hips are straight, right over your feet.',
      },
    ],
  };
}

export const barbellRdl = make('barbell');
export const dumbbellRdl = make('dumbbell');
