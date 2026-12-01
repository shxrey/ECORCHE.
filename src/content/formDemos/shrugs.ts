import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { CAMS, floor, guide, label, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { barbell, dumbbell } from '@/lib/formDemo/kit';
import { madd, mix, mix3, smooth, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * Shrugs, pull day: Heavy Dumbbell Shrugs (pull-a6) and Heavy Barbell
 * Shrugs (pull-b6). A full stretch at the bottom, then straight up toward
 * the ears: no rolling, no bending the arms.
 */

type Kind = 'dumbbell' | 'barbell';
const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.6],
];

function make(kind: Kind): Demo {
  const bar = kind === 'barbell';
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    const q = smooth(p);
    let elev = mode === 'short' ? mix(2, 5, q) : mix(-2.5, 7, q);
    let protract = 0;
    if (mode === 'roll') protract = phase === 'conc' ? 5 * Math.sin(Math.PI * q) : phase === 'ecc' ? -5 * Math.sin(Math.PI * q) : 0;
    const bendArms = mode === 'arms' ? 40 * sstep(0.3, 1, q) : 0;
    if (mode === 'arms') elev = mix(-2.5, 4, q);
    const t = trunk({ hip: [0, STAND_HIP - 1, 0], lean: 2, elev, protract, nod: 2 });
    const spec = (s: Side) => {
      const k = sign(s);
      const S = t.shoulder[s];
      const z = bar ? k * 25 : k * 23;
      const fwd = bar ? 6 : 0;
      const len = 61.5 - bendArms * 0.35;
      const down = Math.sqrt(Math.max(1, len * len - (z - S[2]) ** 2 - fwd * fwd));
      return { hand: [S[0] + fwd, S[1] - down, z] as V3, elbow: [-1, 0.2 * (bendArms / 40), k * 0.3] as V3, palm: bar ? ([-1, 0, 0] as V3) : ([0, 0, -k] as V3) };
    };
    const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 15], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
    return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
  }
  return {
    id: bar ? 'barbell-shrug' : 'dumbbell-shrug',
    views: [
      { id: 'front', label: 'Front', cam: CAMS.front },
      { id: 'side', label: 'Side', cam: CAMS.side },
    ],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Shrug', top: 'Hold' },
    muscles: [
      { m: 'upperTraps', act: bar ? 0.95 : 0.93 },
      { m: bar ? 'forearmFlexors' : 'midBack', act: bar ? 0.35 : 0.25 },
    ],
    pose: at,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 70));
      if (bar) barbell(cv, mix3(P.arms.R.h, P.arms.L.h, 0.5), [0, 0, 1], { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] });
      else for (const s of SIDES) dumbbell(cv, P.arms[s].h, [1, 0, 0], { half: 15, r: 8.5 });
      if (view === 'front') {
        // straight up and down
        for (const s of SIDES) {
          const sh = P.shoulder[s];
          cv.over.push(guide(cv, madd(sh, [0, 1, 0], -9), madd(sh, [0, 1, 0], 16), false));
        }
        if (p > 0.85) cv.over.push(label(cv, P.head, mode === 'short' ? 'barely moving' : 'up to the ears', { dx: 16, dy: 6, bad: mode === 'short' }));
        if (mode === 'arms' && p > 0.4) for (const s of SIDES) cv.over.push(warn(cv, P.arms[s].e, 6));
      } else if (mode === 'roll' && (p > 0.15 && p < 0.85)) cv.over.push(warn(cv, P.shoulder.R, 6.5));
    },
    readouts: [
      {
        label: 'Shoulders',
        value: (P) => P.elev.R,
        show: (v) => (Math.abs(v) < 1 ? 'Level' : `${Math.abs(Math.round(v))} cm ${v < 0 ? 'down' : 'up'}`),
        hint: (v) => (v < -1 ? 'full stretch' : v > 5 ? 'full shrug' : ''),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: bar
          ? 'Stand tall with the bar in front of your thighs, hands just outside your legs, arms straight.'
          : 'Stand tall with a heavy dumbbell at each side, palms in, arms straight.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0] + 16, q[1] - 8];
        },
      },
      {
        title: 'Shrug',
        text: 'Shrug straight up toward your ears, no rolling, and hold the top for a moment.',
        at: startOf(TEMPO, 'top') + 0.3,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.shoulder.R);
          return [q[0] - 4, q[1] - 15];
        },
      },
      {
        title: 'Stretch',
        text: 'Lower for 3 seconds and let the weight pull your shoulders all the way down. Hold the stretch for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0] - 12, q[1]];
        },
      },
    ],
    mistakes: [
      {
        id: 'roll',
        label: 'Rolling',
        looks: 'Rolling your shoulders forward and back in a circle on each rep.',
        why: 'It adds wear on the shoulder joints without adding any work for the traps.',
        fix: 'Straight up, straight down.',
      },
      {
        id: 'arms',
        label: 'Bending the arms',
        looks: 'Bending your elbows to pull the weight up.',
        why: 'Your biceps take part of the load, so your traps lift less.',
        fix: 'Keep your arms straight, like ropes. Only your shoulders move.',
      },
      {
        id: 'short',
        label: 'Short reps',
        looks: 'Small shrugs that never let the shoulders drop or rise fully.',
        why: 'You miss both the stretch at the bottom and the squeeze at the top.',
        fix: 'Let the weight pull your shoulders all the way down, then shrug all the way up.',
      },
    ],
  };
}

export const dumbbellShrug = make('dumbbell');
export const barbellShrug = make('barbell');
