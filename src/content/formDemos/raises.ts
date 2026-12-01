import { arm, footAngles, handOnHip, leg, pose, sign, STAND_HIP, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { CAMS, floor, guide, label, warn } from '@/lib/formDemo/draw';
import { startOf, type Demo, type PhaseKind, type Tempo } from '@/lib/formDemo/demo';
import { cableLine, column, handle } from '@/lib/formDemo/kit';
import { add, angleAt, DEG, madd, mix, mul, norm, smooth, sub, type V3 } from '@/lib/formDemo/math';

/**
 * Cable lateral raises, push day: Crossbody Cable Lateral Raise (push-a5,
 * the low cable from the far side, across the body) and Cable Lateral
 * Raises (push-b5, the low pulley in front). One arm at a time (the right
 * here), leading with the elbow, up to about shoulder height.
 */

type Kind = 'crossbody' | 'front';
const TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.35],
];

function make(kind: Kind): Demo {
  const cross = kind === 'crossbody';
  const pulley: V3 = cross ? [10, 14, -52] : [48, 14, 22];
  function at(p: number, mode: string, phase: PhaseKind): Pose {
    void phase;
    const q = smooth(p);
    const sway = mode === 'swing' ? 9 * Math.sin(Math.PI * q) : 0;
    const t = trunk({ hip: [0, STAND_HIP - 1.5, 0], lean: 3 + sway * 0.4, bend: -sway, elev: mode === 'shrug' ? { R: 4.5 * q } : 0, nod: -2 });
    const S = t.shoulder.R;
    // the hand's direction from the shoulder: at the bottom, then out to the side in the shoulder blade's plane
    const d0: V3 = cross ? norm([0.22, -0.88, -0.42]) : norm([0.2, -0.97, 0.12]);
    const topLift = mode === 'high' ? 0.62 : -0.04;
    const d1: V3 = norm([0.42, topLift, 0.9]);
    const d = norm(add(mul(d0, 1 - q), mul(d1, q)));
    const hand = madd(S, d, 58.5);
    const R = arm(t, 'R', { hand, elbow: [-0.55, 0.45, 0.7], palm: [0, -1, 0], crease: [1, 0.2, 0] });
    const L = arm(t, 'L', handOnHip(t, 'L'));
    const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 14], ...footAngles(s, 0, 8), knee: [1, 0, 0] });
    return pose(t, { R, L }, { R: foot('R'), L: foot('L') });
  }
  const armLift = (P: Pose) => {
    const v = sub(P.arms.R.e, P.arms.R.s);
    return Math.asin(Math.max(-1, Math.min(1, v[1] / Math.hypot(v[0], v[1], v[2])))) / DEG;
  };
  return {
    id: cross ? 'crossbody-lateral-raise' : 'cable-lateral-raise',
    views: [
      { id: 'front', label: 'Front', cam: CAMS.front },
      { id: 'side', label: 'Side', cam: CAMS.side },
    ],
    tempo: TEMPO,
    words: { ecc: 'Lower', conc: 'Raise' },
    muscles: [
      { m: 'sideDelt', act: cross ? 0.9 : 0.87, side: 'R' },
      { m: 'frontDelt', act: cross ? 0.35 : 0.3, side: 'R' },
    ],
    pose: at,
    scene({ cv, view, pose: P, mode, p }) {
      cv.push(-99, floor(cv, [0, 0, 0], 90));
      const pl = column(cv, pulley[0] + (cross ? 0 : 8), pulley[2] + (cross ? -6 : 0), pulley[1], cross ? [0, 0, 6] : [-8, 0, 0], cross ? 200 : 60);
      const h = P.arms.R.h;
      cableLine(cv, pl, h);
      handle(cv, h, P.arms.R.palm[1] < 0 ? [1, 0, 0] : [0, 1, 0], 5);
      if (view === 'front') {
        // shoulder height
        const S = P.shoulder.R;
        const high = mode === 'high' && p > 0.6;
        cv.over.push(guide(cv, [S[0], S[1], S[2]], [S[0], S[1], S[2] + 70], high));
        if (p > 0.7) cv.over.push(label(cv, [S[0], S[1], S[2] + 70], high ? 'too high: traps take over' : 'shoulder height', { dy: -4, anchor: 'end', bad: high }));
        if (mode === 'shrug' && p > 0.6) cv.over.push(warn(cv, madd(P.shoulder.R, P.thorax.u, 3), 6));
        if (mode === 'swing' && p > 0.2 && p < 0.8) cv.over.push(warn(cv, P.waist, 8));
      }
    },
    readouts: [
      {
        label: 'Upper arm',
        value: armLift,
        show: (v) => (Math.abs(v) <= 4 ? 'Level' : `${Math.abs(Math.round(v))}° ${v < 0 ? 'below' : 'above'}`),
        hint: (v) => (v > 15 ? { text: 'above shoulder height', bad: true } : v > -8 ? 'about shoulder height' : 'vs shoulder height'),
      },
      { label: 'Elbow bend', value: (P) => angleAt(P.arms.R.s, P.arms.R.e, P.arms.R.h), hint: () => 'soft, slightly bent' },
    ],
    steps: [
      {
        title: 'Set up',
        text: cross
          ? 'Stand side-on to a low pulley and take the handle in your far hand, so the cable runs across the front of your body.'
          : 'Stand facing the low pulley, the handle in one hand in front of your thigh.',
        at: startOf(TEMPO, 'pause') + 0.01,
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.head);
          return [q[0], q[1] - 16];
        },
      },
      {
        title: 'Raise',
        text: 'Lead with your elbow, out and up in an arc, to about shoulder height. Keep your shoulder down.',
        at: startOf(TEMPO, 'top') + 0.1,
        during: ['conc', 'top'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.e);
          return [q[0], q[1] - 13];
        },
      },
      {
        title: 'Lower',
        text: cross
          ? 'Lower for 3 seconds back across your body. The cable keeps your side delt working at the bottom, so hold the stretch for 1 second.'
          : 'Lower for 3 seconds. Don’t let the cable snap your arm back down. Hold the bottom for 1 second.',
        at: startOf(TEMPO, 'pause') + 0.5,
        during: ['ecc', 'pause'],
        mark: ({ cv, pose: P }) => {
          const q = cv.P(P.arms.R.h);
          return [q[0], q[1] + 13];
        },
      },
    ],
    mistakes: [
      {
        id: 'shrug',
        label: 'Shrugging',
        looks: 'Your shoulder rises toward your ear as your arm goes up.',
        why: 'Your upper traps take over the lift, and your side delt does less.',
        fix: 'Keep your shoulder down and think of pushing your hand out wide, not up.',
      },
      {
        id: 'high',
        label: 'Too high',
        looks: 'Raising your arm well above shoulder height.',
        why: 'Above shoulder height your traps take over, so the extra range does little for your side delt.',
        fix: 'Stop at about shoulder height and lower from there.',
      },
      {
        id: 'swing',
        label: 'Swinging',
        looks: 'Leaning and swinging your body to get the arm up.',
        why: 'Momentum lifts the weight instead of your side delt.',
        fix: 'Stand tall and still. Go lighter if you need to swing.',
      },
    ],
  };
}

export const crossbodyLateralRaise = make('crossbody');
export const cableLateralRaise = make('front');
