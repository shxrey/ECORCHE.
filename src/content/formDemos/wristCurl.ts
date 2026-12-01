import { arms, footAngles, legs, pose, sign, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { CAMS, floor, label, path, warn, wbox } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type PhaseKind } from '@/lib/formDemo/demo';
import { barbell } from '@/lib/formDemo/kit';
import { DEG, dist, madd, mix, solve, sstep, sub, type V3 } from '@/lib/formDemo/math';

/**
 * Forearm finishers on leg day: Barbell Wrist Curls (legs-a7, palms up, the
 * flexors) and Reverse Barbell Curls (legs-b7, palms down, the extensors).
 * Both are wrist-only: forearms braced on the thighs, the bar curled by the
 * hands alone. Shown close up.
 */

type Kind = 'flexors' | 'extensors';
const SEAT = 46;
const HIP: V3 = [0, SEAT + 9, 0];
const WRIST_X = 47;
const WRIST_Y = 61;
const WRIST_Z = 12;

/** The wrist's bend: + the hand up from the forearm's line, − down. */
function wristAt(p: number, mode: string, kind: Kind): number {
  if (mode === 'short') return mix(-14, 38, p);
  return kind === 'flexors' ? mix(-62, 48, p) : mix(-58, 40, p);
}

function make(kind: Kind): Demo {
  const elbowOn = (s: Side, lift: number): V3 => [WRIST_X - 25 + lift * 0.25, WRIST_Y + lift * 0.5, sign(s) * WRIST_Z];
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    void phase;
    const lift = mode === 'lift' ? 15 * sstep(0.25, 1, p) : 0;
    // lean the trunk until the upper arms just reach the elbows resting on the thighs
    const lean = solve((l) => dist(trunk({ hip: HIP, lean: l }).shoulder.R, elbowOn('R', 0)) - 30, 20, 80);
    const t = trunk({ hip: HIP, lean, nod: -18 });
    const phi = wristAt(p, mode, kind) * DEG;
    const handDir: V3 = [Math.cos(phi), Math.sin(phi), 0];
    const palm: V3 = kind === 'flexors' ? [-Math.sin(phi), Math.cos(phi), 0] : [Math.sin(phi), -Math.cos(phi), 0];
    const spec = (s: Side) => {
      const wrist: V3 = [WRIST_X, WRIST_Y + lift, sign(s) * WRIST_Z];
      return { hand: madd(wrist, handDir, 7), handDir, elbow: [-0.4, -1, sign(s) * 0.3] as V3, palm };
    };
    const L = legs(t, { foot: [54, 0, 17], ...footAngles('R', 0, 8) }, { foot: [54, 0, -17], ...footAngles('L', 0, 8) });
    return pose(t, arms(t, spec('R'), spec('L')), L);
  }
  const wristBend = (P: Pose) => {
    const A = P.arms.R;
    const fa = sub(A.w, A.e);
    const hd = sub(A.h, A.w);
    return (Math.atan2(hd[1], hd[0]) - Math.atan2(fa[1], fa[0])) / DEG;
  };
  const T = PROGRAM_TEMPO;
  const flex = kind === 'flexors';
  return {
    id: flex ? 'wrist-curl' : 'reverse-wrist-curl',
    views: [{ id: 'side', label: 'Side, close up', cam: CAMS.side, crop: [22, -84, 54, 42] }],
    words: { ecc: 'Lower', conc: 'Curl' },
    muscles: [{ m: flex ? 'forearmFlexors' : 'forearmExtensors', act: 0.92 }],
    pose: at,
    scene({ cv, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [30, 0, 0], 90));
      cv.push(-30, path('fd-pad', wbox(cv, [-8, SEAT - 3.5, 0], 60, 7, 30)));
      const grip = madd(P.arms.R.h, P.arms.L.h, 1);
      barbell(cv, [grip[0] / 2, grip[1] / 2, 0], [0, 0, 1], { half: 62, sleeve: 44, plates: [] });
      if (mode === 'lift' && p > 0.4) cv.over.push(warn(cv, P.arms.R.e, 6));
      if (p < 0.2 && mode !== 'short') cv.over.push(label(cv, P.arms.R.h, flex ? 'bar at the fingertips' : 'hand bent down', { dx: 8, dy: 10 }));
      if (mode === 'short' && p < 0.3) cv.over.push(label(cv, P.arms.R.h, 'no stretch', { dx: 8, dy: 8, bad: true }));
    },
    readouts: [
      {
        label: 'Wrist',
        value: wristBend,
        show: (v) => (Math.abs(v) < 4 ? 'Straight' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'up' : 'down'}`),
        hint: (v) => (v < -40 ? 'full stretch' : v > 30 ? 'full squeeze' : ''),
      },
      {
        label: 'Forearms',
        value: (P) => P.arms.R.w[1] - WRIST_Y,
        show: (v) => (v < 2 ? 'On the thighs' : `${Math.round(v)} cm up`),
        hint: (v) => (v < 2 ? 'braced' : { text: 'lifting off', bad: true }),
      },
    ],
    steps: [
      {
        title: 'Set up',
        text: flex
          ? 'Sit on the end of a bench, forearms along your thighs, palms up, wrists just past your knees.'
          : 'Sit on the end of a bench, forearms along your thighs, palms down, wrists just past your knees.',
        at: startOf(T, 'top') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0], q[1] - 6];
        },
      },
      {
        title: 'Lower',
        text: flex
          ? 'Lower for 3 seconds and let the bar roll down to your fingertips.'
          : 'Lower for 3 seconds, bending your wrists down as far as they go.',
        at: startOf(T, 'ecc') + 1.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] + 8, q[1] + 5];
        },
      },
      {
        title: flex ? 'Curl' : 'Lift',
        text: flex
          ? 'Close your fingers and curl the bar up with your wrists alone. Squeeze at the top.'
          : 'Lift the bar with your wrists alone, knuckles up and back. Squeeze at the top.',
        at: startOf(T, 'top') + 0.15,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0] + 8, q[1] - 6];
        },
      },
    ],
    mistakes: [
      {
        id: 'lift',
        label: 'Forearms lifting',
        looks: 'Your forearms come up off your thighs as the bar rises.',
        why: 'Your biceps and shoulders join in, so your forearms do less of the work.',
        fix: 'Keep your forearms pinned to your thighs. Only your hands move.',
      },
      {
        id: 'short',
        label: 'Short reps',
        looks: flex ? 'The bar never rolls down past your palms.' : 'Your wrists barely bend down before each rep.',
        why: 'You skip the stretch at the bottom, half of what makes this exercise work.',
        fix: flex ? 'Let the bar roll all the way to your fingertips, then curl it back up.' : 'Let your wrists bend all the way down, then lift.',
      },
      {
        id: 'bounce',
        label: 'Rushing',
        looks: 'Fast, bouncing reps with no pause at the bottom.',
        why: 'Momentum moves the bar instead of your forearms, and you skip the 3-second lowering.',
        fix: 'Count 3 on the way down, hold for 1, then curl.',
        tempo: [
          ['ecc', 0.8],
          ['pause', 0],
          ['conc', 0.6],
          ['top', 0.15],
        ],
      },
    ],
  };
}

export const wristCurl = make('flexors');
export const reverseWristCurl = make('extensors');
