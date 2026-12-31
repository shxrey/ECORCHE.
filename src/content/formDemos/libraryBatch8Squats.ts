import { ankleOver, arms, footAngles, handOnHip, legs, pose, sign, SIDES, stance, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { ball, capsule, loft, orbit, path, ring } from '@/lib/formDemo/draw';
import { barbell, benchPad, handle, post, rod } from '@/lib/formDemo/kit';
import { add, DEG, madd, mix, neg, sstep, type V3 } from '@/lib/formDemo/math';
import { dirAt } from './limbs';
import { cues, ground, hip, knee, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { block, onBack, shoulderPads, weight } from './libraryBatch8Kit';
import { foldedOver } from './redraw';

/* ---------- Safety Bar Squat ---------- */

/** The bar's two handles, reaching forward over the shoulders. */
const grip = (t: Trunk, s: Side): V3 => madd(madd(madd(t.neck, t.thorax.f, 27), t.thorax.u, -9), t.thorax.r, 14 * sign(s));

export const safetyBarSquat = lesson({
  id: 'safety-bar-squat',
  views: [view('angle', 'Three-quarter', orbit(40, 5)), view('side', 'Side', orbit(4, 2))],
  words: { ecc: 'Sit down', conc: 'Stand' },
  muscles: [{ m: 'quads', act: 0.88 }, { m: 'glutes', act: 0.68 }, { m: 'midBack', act: 0.45 }],
  pose(p, mode) {
    const d = 1 - (mode === 'high' ? mix(0.45, 1, p) : p);
    const lean = 4 + 28 * d;
    // the bar stays over the middle of the foot; the mistake lets it run forward
    const back = onBack(trunk({ hip: [0, 0, 0], lean }))[0];
    const tip = mode === 'tip' ? 25 * sstep(0, 0.8, d) : 0;
    const t = trunk({ hip: [2 - back, mix(93.2, 44, d) + tip * 0.2, 0], lean: lean + tip, nod: -0.5 * (lean + tip) });
    const hold = (s: Side) => ({ hand: grip(t, s), elbow: [0, -1, 0.35 * sign(s)] as V3, palm: [0, 0, -sign(s)] as V3 });
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13, 20, 16));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 86);
    barbell(cv, onBack(P), Z, { half: 92, sleeve: 66, plates: [[73, 22.5, 4.6]] });
    for (const s of SIDES) {
      const k = sign(s);
      const back = madd(madd(onBack(P), P.thorax.r, 12 * k), P.thorax.u, 3);
      const top = madd(madd(madd(P.neck, P.thorax.f, 6), P.thorax.u, 5), P.thorax.r, 12 * k);
      const front = madd(madd(madd(P.neck, P.thorax.f, 16), P.thorax.u, 1), P.thorax.r, 13 * k);
      cv.push(cv.depth(back) + 1, path('fd-pad', capsule(cv, back, 4, top, 4)));
      cv.push(cv.depth(top) + 6, path('fd-pad', capsule(cv, top, 4, front, 3.6)));
      rod(cv, front, P.arms[s].h, 1.6);
      handle(cv, P.arms[s].h, add(P.thorax.f, [0, -0.5, 0]), 6);
    }
  },
  readouts: [{ label: 'Knee angle', value: knee }],
  steps: cues(
    ['Sit to depth', 'Sit down between your knees until your thighs are at least parallel, with your whole foot on the floor.', p => p.legs.R.knee, -17, 15],
    ['Push into the pad', 'Stand up while pushing your upper back into the pad, so the bar can’t tip you forward.', p => p.head, -19, -4],
    ['Hold the handles', 'Rest the padded bar on your upper back, hold the handles in front and brace before you go down.', p => p.arms.L.h, 14, 8],
  ),
  mistakes: [
    { id: 'tip', label: 'Tipping forward', looks: 'Your chest drops and the bar runs out over your toes.', why: 'Your back ends up holding the bar while your quads do less.', fix: 'Push your upper back into the pad all the way up.', focus: p => p.neck },
    { id: 'high', label: 'Stopping high', looks: 'Your hips turn around well above your knees.', why: 'You miss the deep part of the squat, where the glutes and adductors gain most.', fix: 'Use less weight and sit until your thighs are at least parallel.', focus: p => p.hip },
  ],
});

/* ---------- Pendulum Squat and V-Squat ---------- */

interface Lever {
  pivot: V3;
  /** the hips' distance from the pivot */
  r: number;
  /** the lever's angle at the bottom and at the top */
  low: number;
  high: number;
  /** the trunk's lean with the lever level */
  lean: number;
  /** the balls of the feet on the platform, its slope, and the stance */
  foot: V3;
  slope: number;
  half: number;
  toeOut: number;
}

// The back pad is fixed to a lever, so the hips follow an arc about its pivot
// and the trunk turns by exactly as much as the lever does.
const PENDULUM: Lever = { pivot: [-104, 76, 0], r: 100, low: -17.5, high: 14.5, lean: -8, foot: [21, 13, 0], slope: 12, half: 11, toeOut: 6 };
const VSQUAT: Lever = { pivot: [-128, 78, 0], r: 124, low: -12.5, high: 10.5, lean: -8, foot: [24, 13, 0], slope: 8, half: 20, toeOut: 14 };

function leverPose(L: Lever, p: number, mode: string): Pose {
  const a = mix(mode === 'short' ? mix(L.low, L.high, 0.5) : L.low, L.high, p);
  const t = trunk({ hip: madd(L.pivot, dirAt(a), L.r), lean: L.lean - a, nod: 6 + 0.4 * a });
  const hold = (s: Side) => {
    const k = sign(s);
    return { hand: madd(madd(madd(t.shoulder[s], t.thorax.f, 17), t.thorax.u, 5), Z, 2 * k), elbow: [0, -1, 0.5 * k] as V3, palm: [0, 0, -k] as V3 };
  };
  const up = mode === 'feet' ? 17 : 0;
  const rise = mode === 'heels' ? 24 * sstep(0.35, 0.9, 1 - p) : 0;
  const foot = (s: Side) => {
    const ball = madd(L.foot, dirAt(L.slope), up);
    return { foot: [ball[0], ball[1], L.half * sign(s)] as V3, ...footAngles(s, rise - L.slope, L.toeOut) };
  };
  return pose(t, arms(t, hold('R'), hold('L')), legs(t, foot('R'), foot('L')));
}

/** The platform, the pads on the lifter's back and shoulders, and the lever's beam up to them. */
function leverMachine(ctx: Parameters<Parameters<typeof lesson>[0]['scene']>[0], L: Lever) {
  const { cv, pose: P } = ctx;
  const along = dirAt(L.slope);
  ground(cv, -28, 108);
  block(cv, madd(L.foot, along, 2), [58, 4, 62], along, dirAt(L.slope + 90), -90);
  post(cv, [L.foot[0] + 18, 0, 0], [L.foot[0] + 18, L.foot[1], 0], 9, 'fd-eq2', -95);
  const back = madd(madd(P.waist, P.thorax.u, 4), P.thorax.f, -8);
  benchPad(cv, back, P.thorax.u, P.thorax.f, 64, 32, 6, cv.depth(back) - 34);
  shoulderPads(cv, P);
  for (const s of SIDES) {
    handle(cv, P.arms[s].h, Y, 7);
    rod(cv, madd(P.arms[s].h, Y, -6), madd(P.arms[s].h, P.thorax.f, -12), 1.3);
  }
  return madd(back, P.thorax.f, -6);
}

export const pendulumSquat = lesson({
  id: 'pendulum-squat',
  views: [view('side', 'Side', orbit(24, 4))],
  words: { ecc: 'Sink', conc: 'Drive' },
  muscles: [{ m: 'quads', act: 0.94 }, { m: 'glutes', act: 0.5 }],
  pose: (p, mode) => leverPose(PENDULUM, p, mode),
  scene(ctx) {
    const { cv, pose: P } = ctx;
    const C = PENDULUM.pivot;
    const back = leverMachine(ctx, PENDULUM);
    for (const k of [-1, 1]) {
      post(cv, [C[0], 0, 30 * k], [C[0], C[1], 30 * k], 6, 'fd-eq2', -100);
      post(cv, [C[0] - 16, 2, 30 * k], [30, 2, 30 * k], 5, 'fd-eq2', -101);
    }
    rod(cv, madd(C, Z, -34), madd(C, Z, 34), 2.4, -92);
    post(cv, C, back, 6, 'fd-eq', -88);
    // the counterweight swings up behind as the lifter sinks
    const out = neg(dirAt(PENDULUM.lean - Math.atan2(P.thorax.u[0], P.thorax.u[1]) / DEG));
    const arm = madd(C, out, 26);
    post(cv, C, arm, 5, 'fd-eq', -87);
    weight(cv, madd(arm, Z, 8), 15);
    weight(cv, madd(arm, Z, -8), 15);
  },
  readouts: [{ label: 'Knee angle', value: knee }],
  steps: cues(
    ['Sink deep', 'Go as deep as your knees allow and let them travel well forward over your toes.', p => p.legs.L.knee, 15, 1],
    ['Drive up', 'Push through your whole foot and stop just before your knees lock out.', p => p.head, 17, -4],
    ['Feet low and close', 'Shoulders under the pads, back on the pad, feet low and close together on the platform.', p => p.legs.R.heel, -15, -8],
  ),
  mistakes: [
    { id: 'short', label: 'Cutting the depth', looks: 'You turn around with your knees only half bent.', why: 'The deep bend is where this machine loads the quads best.', fix: 'Take some weight off and sink until your knees are fully bent.', focus: p => p.hip },
    { id: 'feet', label: 'Feet too high', looks: 'Your feet sit up the platform, so your shins stay upright.', why: 'Your knees can’t travel forward, and the work moves from your quads to your hips.', fix: 'Slide your feet back down, under your hips.', focus: p => p.legs.R.ball },
  ],
});

export const machineVSquat = lesson({
  id: 'machine-v-squat',
  views: [view('angle', 'Three-quarter', orbit(42, 5))],
  words: { ecc: 'Sit down', conc: 'Drive' },
  muscles: [{ m: 'quads', act: 0.9 }, { m: 'glutes', act: 0.58 }, { m: 'adductors', act: 0.3 }],
  pose: (p, mode) => leverPose(VSQUAT, p, mode),
  scene(ctx) {
    const { cv, pose: P } = ctx;
    const C = VSQUAT.pivot;
    leverMachine(ctx, VSQUAT);
    // two long arms run from the pivot behind to the shoulder pads, with the plates on them
    for (const k of [-1, 1]) {
      const from = madd(C, Z, 38 * k);
      const to = madd(madd(P.neck, P.thorax.f, -12), Z, 38 * k);
      post(cv, [C[0], 0, 38 * k], from, 6, 'fd-eq2', -100);
      post(cv, [C[0] - 10, 2, 38 * k], [36, 2, 38 * k], 5, 'fd-eq2', -101);
      post(cv, from, to, 5, 'fd-eq', -60);
      post(cv, to, madd(to, Z, -24 * k), 5, 'fd-eq', -58);
      const horn = add(from, [(to[0] - from[0]) * 0.72, (to[1] - from[1]) * 0.72, 0]);
      weight(cv, madd(horn, Z, 9 * k), 19);
    }
  },
  readouts: [{ label: 'Knee angle', value: knee }],
  steps: cues(
    ['Pass parallel', 'Sit down with your back on the pad until your thighs go just past parallel.', p => p.legs.L.knee, 16, 2],
    ['Whole foot', 'Drive up through your whole foot and stop just short of locking your knees.', p => p.legs.R.heel, -15, -7],
    ['Set your shoulders', 'Shoulders under the pads, back flat on the pad, feet about shoulder width.', p => p.head, 14, -13],
  ),
  mistakes: [
    { id: 'heels', label: 'Heels coming up', looks: 'Your heels leave the platform as you sit down.', why: 'You lose your base and push through your toes instead of your whole foot.', fix: 'Set your feet a little higher on the platform and keep your heels down.', focus: p => p.legs.R.heel },
    { id: 'short', label: 'Half reps', looks: 'Your thighs stop well above parallel.', why: 'You skip the hardest part of the squat, where the quads are most stretched.', fix: 'Lower the weight and sit until your thighs pass parallel.', focus: p => p.hip },
  ],
});

/* ---------- Belt Squat ---------- */

const BELT_FLOOR = 16;
const BELT_PIVOT: V3 = [-102, 24, 0];

export const beltSquat = lesson({
  id: 'belt-squat',
  views: [view('angle', 'Three-quarter', orbit(34, 4))],
  words: { ecc: 'Sit down', conc: 'Stand' },
  muscles: [{ m: 'quads', act: 0.88 }, { m: 'glutes', act: 0.64 }, { m: 'adductors', act: 0.35 }],
  pose(p, mode) {
    const d = 1 - (mode === 'high' ? mix(0.45, 1, p) : p);
    const fold = mode === 'fold' ? 30 * sstep(0, 0.85, d) : 0;
    const t = trunk({ hip: [mix(-1, -19, d), mix(93.2, 40, d) + BELT_FLOOR, 0], lean: mix(2, 19, d) + fold, nod: -0.5 * (17 * d + fold) });
    const hold = (s: Side) => ({ hand: [42, 118, 20 * sign(s)] as V3, elbow: [-0.2, -1, 0.5 * sign(s)] as V3, palm: [0, -1, 0] as V3 });
    return pose(t, arms(t, hold('R'), hold('L')), stance(t, 13, 24, 20, BELT_FLOOR));
  },
  scene({ cv, pose: P }) {
    ground(cv, -20, 98);
    for (const s of SIDES) {
      const k = sign(s);
      block(cv, [6, BELT_FLOOR, 26 * k], [62, 14, 24], X, Y, cv.depth([0, 0, 26 * k]) - 45);
      post(cv, [50, 0, 20 * k], [50, 118, 20 * k], 4, 'fd-eq2', cv.depth([50, 60, 20 * k]) - 40);
      rod(cv, [50, 118, 20 * k], [40, 118, 20 * k], 1.8);
    }
    rod(cv, [50, 118, -20], [50, 118, 20], 1.8, -2);
    // the belt, and its straps down to the lever that carries the plates
    const P0 = P.pelvis;
    const at = (h: number, grow: number) => ring(madd(P.base, P0.u, h), P0.f, P0.r, 13.4 + grow, 5.6 + grow, 16 + grow);
    cv.push(cv.depth(P.base) + 3, path('fd-pad', loft(cv, [at(-8, 1), at(-4, 1.2), at(0, 1)], 0.35, 0.3)));
    const clip = add(P.hip, [9, -26, 0]);
    for (const s of SIDES) {
      const from = madd(madd(madd(P.base, P0.u, -5), P0.f, 10), P0.r, 11 * sign(s));
      cv.push(cv.depth(from) + 4, path('fd-rope', capsule(cv, from, 1.5, clip, 1.3)));
    }
    const end: V3 = [clip[0] - 2, clip[1] - 9, 0];
    cv.push(cv.depth(clip), path('fd-metal', ball(cv, clip, 2)));
    rod(cv, clip, end, 1.2);
    post(cv, [BELT_PIVOT[0], 0, 0], BELT_PIVOT, 8, 'fd-eq2', -85);
    post(cv, [BELT_PIVOT[0], 2, 0], [-26, 2, 0], 6, 'fd-eq2', -86);
    post(cv, BELT_PIVOT, end, 5, 'fd-eq', cv.depth([-30, 0, 0]) - 34);
    const load = madd(BELT_PIVOT, add(end, neg(BELT_PIVOT)), 0.42);
    for (const k of [-1, 1]) weight(cv, madd(load, Z, 9 * k), 16);
  },
  readouts: [{ label: 'Knee angle', value: knee }],
  steps: cues(
    ['Full depth', 'Sit straight down between your knees as deep as you can, with your chest up.', p => p.hip, -22, 5],
    ['Stand up', 'Drive through your whole foot and stand tall. The belt lifts the weight, not your back.', p => p.head, -17, -4],
    ['Clip in', 'Clip the belt around your hips, stand on the platform and hold the handles only for balance.', p => p.arms.L.h, 13, -11],
  ),
  mistakes: [
    { id: 'fold', label: 'Folding forward', looks: 'Your chest drops toward the handles as you sit down.', why: 'Your hips do more of the lift and your quads get less of it.', fix: 'Keep your chest up and sit straight down. Use the handles for balance only.', focus: p => p.neck },
    { id: 'high', label: 'Half squat', looks: 'You turn around well above parallel.', why: 'Your back isn’t the limit here, so there’s no reason to skip the deep part.', fix: 'Lower the weight and sit to full depth.', focus: p => p.hip },
  ],
});

/* ---------- Sissy Squat ---------- */

export const sissySquat = lesson({
  id: 'sissy-squat',
  views: [view('side', 'Side', orbit(20, 3))],
  words: { ecc: 'Lean back', conc: 'Push up' },
  muscles: [{ m: 'quads', act: 0.88 }, { m: 'rectusFemoris', act: 0.75 }],
  pose(p, mode) {
    // Shin and thigh each turn about the joint below; the trunk carries on the thigh's line.
    const d = 1 - (mode === 'short' ? mix(0.5, 1, p) : p);
    const { dir, up } = footAngles('R', mix(24, 50, d), 0);
    const ankle = ankleOver([0, 5, 0], dir, up);
    const shin = dirAt(mix(86, 30, d));
    const back = mode === 'hips' ? mix(92, 150, d) : mix(92, 128, d);
    const mid = madd(madd(ankle, shin, 43), dirAt(back), 43);
    const lean = mode === 'hips' ? mix(-2, 34, d) : -(back - 90);
    const t = trunk({ hip: [mid[0], mid[1], 0], lean, nod: mix(4, 16, d) });
    const foot = (s: Side) => ({ ankle: [ankle[0], ankle[1], 10 * sign(s)] as V3, dir, up, knee: X });
    const left = { hand: [21, 106, -30] as V3, elbow: [-0.4, -1, -0.4] as V3, palm: [0, 0, 1] as V3 };
    return pose(t, arms(t, handOnHip(t, 'R'), left), legs(t, foot('R'), foot('L')));
  },
  scene({ cv }) {
    ground(cv, 0, 78);
    post(cv, [21, 0, -34], [21, 150, -34], 5, 'fd-eq2', -90);
    post(cv, [0, 2, -34], [42, 2, -34], 5, 'fd-eq2', -91);
  },
  readouts: [{ label: 'Knee angle', value: knee }, { label: 'Hip angle', value: hip, hint: (v) => (v < 150 ? { text: 'hips bending', bad: true } : 'straight') }],
  steps: cues(
    ['Deep quad stretch', 'Go down until you feel a deep stretch along the front of your thighs.', p => p.legs.R.knee, 16, 3],
    ['Push back up', 'Straighten your knees to come back up, with your hips still open.', p => p.hip, -21, 4],
    ['Lean back in one line', 'Hold a support, rise onto your toes and lean back as your knees travel forward. Knees to shoulders stay in one line.', p => p.head, -17, -4],
  ),
  mistakes: [
    { id: 'hips', label: 'Bending the hips', looks: 'Your hips sit back and your chest comes forward.', why: 'Bending at the hip shortens the rectus femoris, so it loses the stretch this lift is for.', fix: 'Squeeze your glutes and keep a straight line from knees to shoulders.', focus: p => p.hip },
    { id: 'short', label: 'Knees stopping short', looks: 'Your knees barely travel past your toes.', why: 'You turn around before your quads are stretched.', fix: 'Hold the support a little harder and let your knees travel further forward.', focus: p => p.legs.R.knee },
  ],
});

/* ---------- Reverse Nordic Curl ---------- */

const MAT = 5;

export const reverseNordic = lesson({
  id: 'reverse-nordic',
  views: [view('side', 'Side', orbit(22, 3))],
  words: { ecc: 'Lean back', conc: 'Pull up' },
  muscles: [{ m: 'rectusFemoris', act: 0.86 }, { m: 'quads', act: 0.8 }],
  pose(p, mode) {
    const d = 1 - p;
    const back = 52 * d;
    const fold = mode === 'hips' ? 42 * d : 0;
    const arch = mode === 'arch' ? 24 * d : 0;
    const top = madd([0, MAT + 5.5, 0], dirAt(91 + back), 43);
    const t = trunk({ hip: top, lean: -back - 1 + fold, lumbar: -arch, thoracic: -arch * 0.4, nod: 4 + 14 * d });
    const hold = (s: Side) => {
      const k = sign(s);
      return { hand: madd(madd(madd(t.waist, t.thorax.u, 18), t.thorax.f, 22.5), t.thorax.r, -9 * k), elbow: add(neg(t.thorax.u), [t.thorax.f[0] * 0.5, 0, 0.9 * k]), palm: neg(t.thorax.f) };
    };
    const shin = (s: Side) => ({ ankle: [-43, MAT + 5, 11 * sign(s)] as V3, dir: [-1, 0.06, 0] as V3, up: [0.06, 1, 0] as V3, knee: X });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, shin('R'), shin('L')));
  },
  redraw: (P) => foldedOver(P),
  scene({ cv, pose: P }) {
    ground(cv, -26, 86);
    cv.push(-70, path('fd-pad', capsule(cv, [-66, MAT - 2.5, 0], 2.5, [14, MAT - 2.5, 0], 2.5)));
    // a padded bar holds the ankles down
    const c: V3 = [P.legs.R.ankle[0] + 5, MAT + 14.5, 0];
    cv.push(cv.depth([c[0], 0, 0]) + 16, path('fd-pad', capsule(cv, madd(c, Z, -22), 4.4, madd(c, Z, 22), 4.4)));
    for (const k of [-1, 1]) post(cv, [c[0], 0, 26 * k], [c[0], c[1] + 3, 26 * k], 4, 'fd-eq', cv.depth([c[0], 0, 26 * k]));
  },
  readouts: [{ label: 'Knee angle', value: knee }, { label: 'Hip angle', value: hip, hint: (v, mode) => (v < 155 ? { text: mode === 'arch' ? 'lower back bending' : 'hips bending', bad: true } : 'straight') }],
  steps: cues(
    ['As far as you control', 'Stop at the lowest point you can still pull yourself out of. Use a band or go less far to start.', p => p.legs.R.knee, 16, -5],
    ['Pull up with your quads', 'Straighten your knees to bring your body back up as one piece.', p => p.head, 2, -20],
    ['Lean back as one piece', 'Kneel tall with your shins anchored, then lean back slowly with a straight line from knees to head.', p => p.hip, -22, -4],
  ),
  mistakes: [
    { id: 'hips', label: 'Folding at the hips', looks: 'Your hips drop back while your chest stays forward.', why: 'The front of the thigh loses its stretch and the lift gets much easier.', fix: 'Squeeze your glutes and keep your hips open. Go less far if you have to.', focus: p => p.shoulder.R },
    { id: 'arch', label: 'Arching the back', looks: 'Your lower back bends backward to reach further down.', why: 'The extra range comes from your spine, not your knees.', fix: 'Keep your ribs down and stop where the line from knees to head breaks.', focus: p => p.neck },
  ],
});
