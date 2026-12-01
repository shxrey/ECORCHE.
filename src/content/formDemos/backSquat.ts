import { arms, footAngles, leg, pose, sign, SIDES, STAND_HIP, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { CAMS, floor, guide, label, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo, type PhaseKind } from '@/lib/formDemo/demo';
import { barbell } from '@/lib/formDemo/kit';
import { angleAt, DEG, madd, mix, rot, solve, sstep, type V3 } from '@/lib/formDemo/math';

/**
 * Barbell Back Squats (legs-a2, legs-b2): brace, break at the hips and knees
 * together, sit down to a full depth you can control with the bar over the
 * middle of the foot, drive up through the whole foot.
 */

const BALL_X = 10;
const FOOT_HALF = 21;
const TOE_OUT = 20;
/** the middle of the foot, where the bar stays over */
const MID_X = 3.5;
const GRIP = 42;
const BOTTOM_HIP_Y = 41;
const BOTTOM_HIP_X = -22;
/** a bar a little shorter than a real 220 cm one, so the front view isn't mostly bar */
const BAR = { half: 96, sleeve: 70, plates: [[75, 22.5, 4.6], [80, 22.5, 4.6]] as [number, number, number][] };

/** The bar on the upper back (high bar: on the traps, just below the neck). */
const barOf = (t: Trunk): V3 => madd(madd(t.neck, t.thorax.u, -3), t.thorax.f, -5.5);

function at(p: number, mode: string, phase: PhaseKind): Pose {
  let d = 1 - p;
  if (mode === 'half') d *= 0.5;
  let hipY = mix(STAND_HIP - 0.3, BOTTOM_HIP_Y, d);
  let hipX = mix(-3.4, BOTTOM_HIP_X, Math.pow(d, 0.85));
  let pitch = 0;
  let lumbar = 0;
  let barShift = 0;
  let cave = 0;
  if (mode === 'heels') {
    pitch = 13 * sstep(0.45, 1, d);
    hipX += 8 * d;
    barShift = 7 * sstep(0.3, 1, d);
  }
  if (mode === 'round') lumbar = 22 * sstep(0.62, 1, d);
  if (mode === 'goodmorning' && phase === 'conc') {
    // the hips come up first; the chest stays down
    const dh = Math.pow(d, 2.3);
    hipY = mix(STAND_HIP - 0.3, BOTTOM_HIP_Y, dh);
    hipX = mix(-3.4, BOTTOM_HIP_X, Math.pow(d, 0.55)) - 3 * Math.sin(Math.PI * d);
  }
  if (mode === 'cave') cave = 32 * Math.sin(Math.PI * Math.min(1, d * 1.15)) * (phase === 'conc' ? 1 : 0.3);
  const hip: V3 = [hipX, hipY, 0];
  const build = (lean: number) => trunk({ hip, lean, lumbar, nod: -0.3 * lean });
  const lean = solve((l) => barOf(build(l))[0] - (MID_X + barShift), -10, 80);
  const t = build(lean);
  const bar = barOf(t);
  const hand = (s: Side): V3 => [bar[0], bar[1], sign(s) * GRIP];
  const elbow = (s: Side): V3 => [-0.5, -1, 0.25 * sign(s)];
  const foot = (s: Side) => {
    const k = sign(s);
    const { dir, up } = footAngles(s, pitch, TOE_OUT);
    const toes = footAngles(s, 0, TOE_OUT).dir;
    return leg(t, s, { foot: [BALL_X, 0, k * FOOT_HALF], dir, up, knee: rot(toes, [0, 1, 0], k * cave) });
  };
  return pose(
    t,
    arms(t, { hand: hand('R'), elbow: elbow('R'), palm: [0.3, -1, 0] }, { hand: hand('L'), elbow: elbow('L'), palm: [0.3, -1, 0] }),
    { R: foot('R'), L: foot('L') },
  );
}

const thighTilt = (P: Pose) => {
  const L = P.legs.R;
  const dy = L.hip[1] - L.knee[1];
  return Math.asin(Math.max(-1, Math.min(1, dy / Math.hypot(L.hip[0] - L.knee[0], dy, L.hip[2] - L.knee[2])))) / DEG;
};
const torsoLean = (P: Pose) => Math.acos(Math.max(-1, Math.min(1, P.thorax.u[1]))) / DEG;
const kneeAngle = (P: Pose) => angleAt(P.legs.R.hip, P.legs.R.knee, P.legs.R.ankle);

const T = PROGRAM_TEMPO;

export const backSquat: Demo = {
  id: 'back-squat',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'front', label: 'Front', cam: CAMS.front },
  ],
  words: { ecc: 'Lower', conc: 'Stand' },
  muscles: [
    { m: 'quads', act: 0.88 },
    { m: 'glutes', act: 0.7 },
    { m: 'adductors', act: 0.4 },
    { m: 'abs', act: 0.45 },
    { m: 'lowerBack', act: 0.35 },
  ],
  pose: at,
  scene({ cv, view, pose: P, right, mode, p, phase }) {
    const side = view === 'side';
    cv.push(-99, floor(cv, [0, 0, 0], side ? 70 : 95));
    const bar = barOf(P);
    barbell(cv, bar, [0, 0, 1], BAR);
    if (side) {
      // the bar stays over the middle of the foot, straight up and down
      const off = Math.abs(bar[0] - MID_X) > 3;
      cv.over.push(guide(cv, [MID_X, 0, 0], [MID_X, 168, 0], off));
      cv.over.push(label(cv, [MID_X, 168, 0], off ? 'bar off mid-foot' : 'over mid-foot', { dx: 3, dy: 2, bad: off }));
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(at(i / 16, mode, 'conc')));
      cv.over.push(track(cv, pts));
      // the depth: thighs at least level with the knees
      const L = P.legs.R;
      if (p < 0.35 || mode === 'half') {
        const rk = right.legs.R.knee;
        const half = mode === 'half';
        cv.over.push(guide(cv, [rk[0] - 46, rk[1], rk[2]], [rk[0] + 6, rk[1], rk[2]], half));
        cv.over.push(label(cv, [rk[0] - 46, rk[1], rk[2]], half ? 'too high' : 'parallel', { dy: -3, anchor: 'end', dx: -3, bad: half }));
      }
      if (mode === 'round' && p < 0.3) {
        const back = madd(madd(P.base, P.lumbar.u, 6), P.lumbar.f, -6);
        cv.over.push(warn(cv, back, 7));
      }
      if (mode === 'heels' && p < 0.5) cv.over.push(warn(cv, L.heel, 5.5));
      if (mode === 'goodmorning' && phase === 'conc' && p > 0.1 && p < 0.85) cv.over.push(warn(cv, P.hip, 7));
    } else {
      // knees track over the toes
      for (const s of SIDES) {
        const L = P.legs[s];
        const toe = madd(L.ball, L.dir, 3);
        const caved = mode === 'cave' && p < 0.85;
        cv.over.push(guide(cv, toe, [toe[0], L.knee[1] + 8, toe[2]], caved));
        if (caved) cv.over.push(warn(cv, L.knee, 6.5));
      }
    }
  },
  readouts: [
    {
      label: 'Depth',
      value: thighTilt,
      show: (v) => (Math.abs(v) <= 3 ? 'Parallel' : `${Math.abs(Math.round(v))}° ${v > 0 ? 'above' : 'below'}`),
      hint: (v) => (v < -3 ? 'thighs below level' : v <= 3 ? 'thighs level' : v > 40 ? 'standing' : 'keep sitting down'),
    },
    {
      label: 'Torso lean',
      value: torsoLean,
      hint: () => 'bar over mid-foot',
    },
    {
      label: 'Knee angle',
      value: kneeAngle,
      hint: (v) => (v < 70 ? 'full depth' : v > 165 ? 'standing tall' : ''),
    },
  ],
  steps: [
    {
      title: 'Set up',
      text: 'Bar on your upper back, hands just outside your shoulders, feet about shoulder-width with the toes turned out a little. Brace your stomach hard before each rep.',
      at: startOf(T, 'top') + 0.01,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 12, q[1] - 14];
      },
    },
    {
      title: 'Down',
      text: 'Break at your hips and knees together and sit back and down for 3 seconds, keeping the bar over the middle of your foot.',
      at: startOf(T, 'ecc') + 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.hip);
        return [q[0] - 17, q[1] + 4];
      },
    },
    {
      title: 'Bottom',
      text: 'Go to a full depth you can control: thighs at least level with your knees, lower back still neutral. Hold it for 1 second.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, right }) => {
        const q = cv.P(right.legs.R.knee);
        return [q[0] - 56, q[1] + 9];
      },
    },
    {
      title: 'Up',
      text: 'Drive up through your whole foot, hips and chest rising together, knees pushed out over your toes.',
      at: startOf(T, 'conc') + 0.45,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 14, q[1] + 3];
      },
    },
  ],
  mistakes: [
    {
      id: 'cave',
      label: 'Knees caving in',
      looks: 'On the way up, your knees fall in toward each other instead of staying over your toes.',
      why: 'It twists the knee under load and takes work away from your glutes and quads.',
      fix: 'Push your knees out so they track over your toes the whole way, with your whole foot pressing the floor.',
    },
    {
      id: 'heels',
      label: 'Heels lifting',
      looks: 'At the bottom your heels come up, your knees shoot forward and the bar drifts in front of your foot.',
      why: 'Your balance tips onto your toes, so you lose the drive from your heels and hips, and the knees take extra strain.',
      fix: 'Sit back and down with your weight over the middle of your foot, whole foot on the floor. If your ankles are stiff, a slightly wider stance helps.',
    },
    {
      id: 'round',
      label: 'Back rounding',
      looks: 'At the bottom your tailbone tucks under and your lower back rounds.',
      why: 'Under a loaded bar, it moves the load from your hips and legs onto your lower back.',
      fix: 'Brace hard before each rep and stop just before your back starts to round. Your depth will improve as you get more mobile.',
    },
    {
      id: 'goodmorning',
      label: 'Hips first',
      looks: 'Out of the bottom your hips shoot up while your chest stays down, so the squat turns into a bend-over.',
      why: 'Your lower back ends up lifting the weight your quads should, and quads are what this squat is for.',
      fix: 'Lead with your chest: your hips and shoulders rise together, at the same speed.',
    },
    {
      id: 'half',
      label: 'Half reps',
      looks: 'Stopping well above parallel and standing back up.',
      why: 'You skip the deep, stretched range, the part that grows your quads and glutes the most.',
      fix: 'Sit down until your thighs are at least level with your knees, as deep as you can keep your back neutral.',
    },
  ],
};
