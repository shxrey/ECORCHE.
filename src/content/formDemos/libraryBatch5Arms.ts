import { arms, footAngles, legs, pose, SIDES, sign, stance, trunk, type Pose, type Side } from '@/lib/formDemo/body';
import { guide, orbit } from '@/lib/formDemo/draw';
import { barbell, benchPad, cableLine, column, dumbbell, handle, post, rope } from '@/lib/formDemo/kit';
import { angleBetween, madd, mix, mix3, mul, neg, rot, smooth, sub, type V3 } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { cues, elbow, ground, lesson, view, X, Y, Z } from './libraryBatch5Guide';

// The alternating pair takes two complete 3-1-X reps. The first lowering
// phase also contains the other arm's turn. Invert progressOf's cosine to
// recover seconds so both hands finish each descent before the other moves.
function alternating(p: number, phase: string, s: Side) {
  if (phase !== 'ecc') return s === 'R' ? p : 0;
  const time = 8.35 * Math.acos(2 * p - 1) / Math.PI;
  const lower = (seconds: number) => (1 + Math.cos(Math.PI * Math.min(1, seconds / 3))) / 2;
  if (s === 'R') return lower(time);
  return time < 5 ? smooth(time - 4) : lower(Math.max(0, time - 5.35));
}

function curl(id: 'barbell-curl' | 'dumbbell-curl' | 'cable-curl') {
  const pair = id === 'dumbbell-curl';
  const cable = id === 'cable-curl';
  const steps = cues(
    ['Start long', cable ? 'Face the low pulley. Step back with an underhand grip until the cable is taut.' :
      pair ? 'Stand with both weights at your sides and your palms forward.' : 'Take a shoulder-width underhand grip and stand tall with the bar by your thighs.', p => p.arms.R.h, pair ? -36 : 21, 15],
    ['Curl', pair ? 'Curl one dumbbell, turning your little finger slightly up. Keep the upper arm still.' : 'Bend the elbows and squeeze at the top with your upper arms at your sides.', p => p.arms.R.s, -17, -8],
    [pair ? 'Alternate' : 'Lower', pair ? 'Finish lowering one weight before curling the other. Both arms make a rep.' : 'Take three seconds to straighten the elbows without leaning back.', p => p.arms.R.e, -14, 4],
  );
  if (pair) {
    steps[0].at = 8.85;
    steps[1].at = 10.5;
    steps[2].at = 5.15;
  }
  return lesson({
    id, steps,
    views: [view('angle', 'Three-quarter', orbit(pair ? 62 : 32, 3))],
    tempo: pair ? [['ecc', 8.35], ['pause', 1], ['conc', 1], ['top', 0.35]] : undefined,
    words: { ecc: pair ? 'Alternate' : 'Lower', conc: 'Curl', top: 'Squeeze' },
    muscles: [{ m: 'biceps', act: 0.9 }, { m: 'brachialis', act: 0.6 }, { m: 'forearmFlexors', act: 0.4 }],
    pose(p, mode, phase) {
      const t = trunk({ hip: [0, 93, 0] });
      const hold = (s: Side) => {
        const q = pair ? alternating(p, phase, s) : p;
        const drift = mode === 'drift' ? 35 * q : 0;
        const a = -89 + drift;
        const b = a + mix(mode === 'short' ? 53 : 13, 137, q);
        return armDirs(t, s, dirAt(a, (pair ? 0.2 : 0.05) * sign(s)), dirAt(b, pair ? 0.15 * sign(s) : 0),
          { palm: dirAt(b + 90) });
      };
      return pose(t, arms(t, hold('R'), hold('L')), stance(t, 14, 16));
    },
    scene({ cv, pose: P }) {
      ground(cv, cable ? 33 : 0, cable ? 90 : 63);
      if (pair) {
        for (const s of SIDES) {
          const a = P.arms[s];
          const turn = 10 * (1 - elbowAngle(P, s) / 180);
          dumbbell(cv, a.h, rot(Z, X, -sign(s) * turn), { half: 12, r: 7 });
        }
        return;
      }
      const mid = mix3(P.arms.R.h, P.arms.L.h, 0.5);
      if (cable) {
        const pulley = column(cv, 96, 0, 10, [-4, 0, 0], 153);
        cableLine(cv, pulley, mid);
        handle(cv, mid, Z, 29);
      } else barbell(cv, mid, Z, { half: 63, sleeve: 43, plates: [[49, 10, 4]] });
      cv.push(-90, guide(cv, [0, 84, 0], [0, 144, 0]));
    },
    readouts: pair ? [{ label: 'Right elbow', value: elbow }, { label: 'Left elbow', value: P => elbowAngle(P, 'L') }] : [{ label: 'Elbow angle', value: elbow }],
    mistakes: [
      { id: 'drift', label: 'Elbows forward', looks: 'The elbows swing ahead of the ribs.', why: 'The shoulder lifts the weight through the finish.', fix: 'Keep the upper arm by your side.', focus: p => pair && p.arms.L.e[0] > p.arms.R.e[0] ? p.arms.L.e : p.arms.R.e },
      { id: 'short', label: 'Half return', looks: 'The elbow stays bent at the bottom.', why: 'The biceps skip the long position.', fix: 'Lower to long arms before the next curl.', focus: p => p.arms.R.h },
    ],
  });
}
function elbowAngle(P: Pose, s: Side) {
  const a = P.arms[s];
  return angleBetween(sub(a.s, a.e), sub(a.w, a.e));
}

export const barbellCurl = curl('barbell-curl');
export const dumbbellCurl = curl('dumbbell-curl');
export const cableCurl = curl('cable-curl');

export const ropePushdown = lesson({
  id: 'rope-pushdown',
  views: [view('angle', 'Three-quarter', orbit(42, 3))],
  words: { ecc: 'Return', conc: 'Press down', top: 'Spread' },
  muscles: [{ m: 'triceps', act: 0.94 }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 92, 0], lean: 11 });
    const hold = (s: Side) => {
      const q = mode === 'short' ? 0.63 * p : p;
      const swing = mode === 'swing' ? 30 * (1 - p) - 15 * p : 0;
      return armDirs(t, s, dirAt(-96 + swing), dirAt(mix(14, -85, q) + swing, sign(s) * mix(-0.32, 0.16, q)));
    };
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 14, 16));
  },
  scene({ cv, pose: P }) {
    ground(cv, 19, 84);
    const pulley = column(cv, 75, 0, 197, [-4, 0, 0]);
    const h = P.arms.R.h;
    const mid: V3 = [h[0], h[1], 0];
    const line = sub(pulley, mid);
    // The two ends spread as the clip approaches the hands. Each half stays 34 cm.
    const clip = madd(mid, line, Math.sqrt(34 ** 2 - h[2] ** 2) / Math.hypot(...line));
    cableLine(cv, pulley, clip);
    rope(cv, clip, [h, P.arms.L.h]);
  },
  readouts: [{ label: 'Elbow angle', value: elbow }],
  steps: cues(
    ['Pin the elbows', 'Lean slightly forward with the upper arms against your sides.', p => p.arms.R.e, -12, 6],
    ['Push apart', 'Straighten the elbows and separate the rope ends beside your thighs.', p => p.arms.R.h, 12, 9],
    ['Guide it back', 'Allow the forearms just above level while the elbows stay put.', p => p.head, -16, -6],
  ),
  mistakes: [
    { id: 'swing', label: 'Moving elbows', looks: 'The upper arms drive back.', why: 'The shoulders move the rope.', fix: 'Hold the elbows beside your ribs.', focus: p => p.arms.R.e },
    { id: 'short', label: 'Bent finish', looks: 'The hands stop in front of the body.', why: 'Elbow extension ends early.', fix: 'Finish with long arms and spread the rope.', focus: p => p.arms.R.h },
  ],
});

export const lyingDumbbellExtension = lesson({
  id: 'lying-dumbbell-extension',
  views: [view('angle', 'Side', orbit(18, 6))],
  words: { ecc: 'Bend', conc: 'Extend' },
  muscles: [{ m: 'tricepsLong', act: 0.93 }, { m: 'tricepsLateral', act: 0.7 }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 53, 0], lean: -90 });
    const hold = (s: Side) => {
      const a = 92 + (mode === 'drift' ? 33 * (1 - p) : 0);
      return armDirs(t, s, dirAt(a, 0.1 * sign(s)), dirAt(a + mix(mode === 'short' ? 55 : 113, 5, p)), { palm: mul(Z, -sign(s)) });
    };
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 55, 20));
  },
  scene({ cv, pose: P }) {
    ground(cv, -16, 100);
    benchPad(cv, [-32, 43, 0], X, Y, 116);
    for (const x of [-73, 12]) post(cv, [x, 0, 0], [x, 38, 0], 7);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { r: 6, half: 12 });
  },
  readouts: [{ label: 'Elbow angle', value: elbow }],
  steps: cues(
    ['Beside the head', 'Lower each dumbbell beside your head with palms facing inward.', p => p.arms.R.h, -17, -7],
    ['Extend', 'Straighten the elbows to bring both weights over your shoulders.', p => p.arms.R.e, 16, 0],
    ['Stay planted', 'Keep your shoulders on the pad and both feet steady on the floor.', p => p.legs.R.knee, 14, -6],
  ),
  mistakes: [
    { id: 'drift', label: 'Pullover', looks: 'The elbows travel behind the head.', why: 'Shoulder motion changes the path of the weights.', fix: 'Keep the upper arms pointing up.', focus: p => p.arms.R.e },
    { id: 'short', label: 'Half bend', looks: 'The weights hover high above the ears.', why: 'The triceps miss the stretch.', fix: 'Allow more elbow bend on the return.', focus: p => p.arms.R.h },
  ],
});

export const benchDip = lesson({
  id: 'bench-dip',
  views: [view('side', 'Side', orbit(11, 4))],
  words: { ecc: 'Dip', conc: 'Press' },
  muscles: [{ m: 'triceps', act: 0.91 }],
  pose(p, mode) {
    const q = mode === 'short' ? mix(0.5, 1, p) : p;
    const t = trunk({ hip: [mode === 'away' ? 19 * (1 - p) : 0, mix(20, 58, q), 0], lean: -5 });
    const grip = (s: Side) => ({ hand: [-16, 48, sign(s) * 19] as V3, elbow: neg(X), palm: neg(Y) });
    const foot = (s: Side) => ({ ankle: [65, 9, sign(s) * 12] as V3, knee: Y, ...footAngles(s, -28) });
    return pose(t, arms(t, grip('R'), grip('L')), legs(t, foot('R'), foot('L')));
  },
  scene({ cv }) {
    ground(cv, 0, 97);
    benchPad(cv, [-29, 44, 0], Z, Y, 90, 34);
    for (const k of [-1, 1]) post(cv, [-29, 0, 34 * k], [-29, 38, 34 * k], 7);
  },
  readouts: [{ label: 'Elbow angle', value: elbow }],
  steps: cues(
    ['Dip close', 'Keep your back close to the edge. Bend the elbows to bring your upper arms near level.', p => p.arms.R.e, -13, -7],
    ['Press up', 'Press the bench away and straighten the arms with the shoulders down.', p => p.head, 16, -4],
    ['Plant your hands', 'Hold the edge with fingers forward. Bend the knees for an easier version.', p => p.arms.R.h, -9, 12],
  ),
  mistakes: [
    { id: 'away', label: 'Hips forward', looks: 'A gap opens behind the hips.', why: 'The arms reach farther behind the torso.', fix: 'Descend close to the bench.', focus: p => p.hip },
    { id: 'short', label: 'Small dip', looks: 'The elbows barely bend.', why: 'The triceps work through a shorter range.', fix: 'Bring your feet closer and control the descent.', focus: p => p.arms.R.e },
  ],
});

export const dumbbellWristCurl = lesson({
  id: 'dumbbell-wrist-curl',
  views: [view('side', 'Side', orbit(8, 4))],
  words: { ecc: 'Unroll', conc: 'Curl' },
  muscles: [{ m: 'forearmFlexors', act: 0.97 }],
  pose(p, mode) {
    const t = trunk({ hip: [0, 53, 0], lean: 50, nod: -15 });
    const hold = (s: Side) => {
      const angle = mode === 'elbows' ? 30 * p : 0;
      const handDir = dirAt(angle + mix(mode === 'short' ? 0 : -51, 59, p));
      const e = madd(t.shoulder[s], dirAt(-106), 30);
      const w = madd(e, dirAt(angle), 25);
      return { hand: madd(w, handDir, 7), elbow: neg(X), palm: Y, handDir };
    };
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 58, 20, 3));
  },
  scene({ cv, pose: P }) {
    ground(cv, 16, 75);
    benchPad(cv, [-6, 43, 0], X, Y, 45, 38);
    post(cv, [-6, 0, 0], [-6, 39, 0], 7);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, Z, { r: 5, half: 11 });
  },
  readouts: [{ label: 'Wrist bend', value: P => angleBetween(sub(P.arms.R.w, P.arms.R.e), sub(P.arms.R.h, P.arms.R.w)) }],
  steps: cues(
    ['Palms up', 'Rest both forearms on the thighs with the wrists just past the knees.', p => p.arms.R.e, -15, 6],
    ['Curl the hands', 'Close your fingers and curl the weights upward at the wrists.', p => p.arms.R.h, 14, -8],
    ['Roll down', 'Let the weights roll toward your fingers as you lower into the stretch.', p => p.arms.R.w, 1, 22],
  ),
  mistakes: [
    { id: 'elbows', label: 'Forearms lift', looks: 'The wrists leave the knees.', why: 'An elbow curl lifts the dumbbells.', fix: 'Keep your forearms supported.', focus: p => p.arms.R.w },
    { id: 'short', label: 'Stopping level', looks: 'The hands never dip below the wrists.', why: 'The lengthened position is skipped.', fix: 'Allow the wrists to open slowly.', focus: p => p.arms.R.h },
  ],
});
