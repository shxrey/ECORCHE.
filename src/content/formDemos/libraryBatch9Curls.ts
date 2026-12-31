import { BODY, arms, legs, pose, sign, SIDES, trunk, type Side, type Trunk } from '@/lib/formDemo/body';
import { ball, capsule, orbit, path } from '@/lib/formDemo/draw';
import type { PhaseKind } from '@/lib/formDemo/demo';
import { cableLine, column, handle, post, rod } from '@/lib/formDemo/kit';
import { add, dist, madd, mix, mix3, neg, norm, sstep, sub, type V3 } from '@/lib/formDemo/math';
import { dirAt, legDirs } from './limbs';
import { cues, ground, hip, knee, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { folded, roller } from './libraryBatch9Kit';
import { foldedOver } from './redraw';

/** Hamstring curls: two with the body as the weight, one on a ball and one on a cable. */

const kneeRead = { label: 'Knee angle', value: knee };
const hipRead = { label: 'Hip angle', value: hip, hint: (v: number) => (v < 155 ? { text: 'hips bending', bad: true } : 'straight') };

/* ---------- Nordic Hamstring Curl ---------- */

const MAT = 5;
const FALL = 74;

export const nordicCurl = lesson({
  id: 'nordic-curl',
  views: [view('back', 'From behind', orbit(-24, 14))],
  words: { ecc: 'Resist', pause: 'Catch', conc: 'Push up' },
  muscles: [{ m: 'hamstrings', act: 0.95 }, { m: 'glutes', act: 0.3 }],
  pose(p, mode, phase: PhaseKind) {
    const d = 1 - p;
    // a drop gets ahead of the slow version, then waits on the hands
    const fall = FALL * (mode === 'drop' && phase === 'ecc' ? 1 - (1 - d) ** 2.6 : d);
    const fold = mode === 'hips' ? sstep(0, 0.6, d) : 0;
    const thigh = fall * (1 - 0.3 * fold);
    const at = madd([0, MAT + 6, 0], dirAt(90 - thigh), BODY.thigh);
    const t = trunk({ hip: at, lean: fall + 14 * fold, nod: -0.3 * fall });
    const down = sstep(44, 66, fall);
    const hold = (s: Side) => {
      const k = sign(s);
      const ready = madd(madd(madd(t.waist, t.thorax.u, 22), t.thorax.f, 30), t.thorax.r, 17 * k);
      const floor: V3 = [t.shoulder[s][0] + 4, 3.5, 22 * k];
      return { hand: mix3(ready, floor, down), elbow: add(neg(t.thorax.u), [0, 0.2, 0.8 * k]), palm: norm(mix3(t.thorax.f, neg(Y), down)) };
    };
    const shin = (s: Side) => ({ ankle: [-43, MAT + 5, 11 * sign(s)] as V3, dir: [-1, 0.06, 0] as V3, up: [0.06, 1, 0] as V3, knee: X });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, shin('R'), shin('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, 18, 92);
    cv.push(-70, path('fd-pad', capsule(cv, [-66, MAT - 2.5, 0], 2.5, [14, MAT - 2.5, 0], 2.5)));
    const c: V3 = [P.legs.R.ankle[0] + 5, MAT + 14.5, 0];
    roller(cv, c, 22, 4.4, cv.depth(c) + 16);
    for (const k of [-1, 1]) post(cv, [c[0], 0, 26 * k], [c[0], c[1] + 3, 26 * k], 4, 'fd-eq', cv.depth([c[0], 0, 26 * k]));
  },
  readouts: [kneeRead, hipRead],
  steps: cues(
    ['Catch yourself', 'When you can’t hold on any longer, catch the floor with your hands.', p => p.arms.R.h, 12, 9],
    ['Push back up', 'Push off with your hands and let your hamstrings pull you upright again.', p => p.head, 4, -19],
    ['Lower slowly', 'Ankles anchored, straight from knees to head. Lean forward as slowly as you can. Start with a band or a short range.', p => p.waist, -15, -17],
  ),
  mistakes: [
    { id: 'hips', label: 'Bending at the hips', looks: 'Your hips push back and your chest drops first.', why: 'Folding shortens the lever, so your hamstrings have less to hold.', fix: 'Squeeze your glutes and move everything from knees to head as one piece.', focus: p => p.hip },
    { id: 'drop', label: 'Dropping to the floor', looks: 'You fall most of the way instead of lowering yourself.', why: 'The slow lowering is the part that trains your hamstrings here.', fix: 'Fight it all the way. Use a band or go less far until you can.', focus: p => p.neck },
  ],
});

/* ---------- Glute-Ham Raise ---------- */

const GHD = 86;

export const gluteHamRaise = lesson({
  id: 'glute-ham-raise',
  views: [view('back', 'From behind', orbit(-24, 14))],
  words: { ecc: 'Lower', conc: 'Curl up', top: 'Squeeze' },
  muscles: [{ m: 'hamstrings', act: 0.92 }, { m: 'glutes', act: 0.58 }, { m: 'gastrocnemius', act: 0.4 }],
  pose(p, mode) {
    const d = 1 - p;
    const fold = mode === 'hips' ? sstep(0, 0.55, p) * (1 - sstep(0.75, 1, p)) : 0;
    const arch = mode === 'arch' ? 1 - 0.8 * p : 0;
    const fall = 86 * d;
    const at = madd([0, GHD, 0], dirAt(90 - fall + 20 * fold), BODY.thigh);
    const t = trunk({ hip: at, lean: fall + 26 * fold, lumbar: -26 * arch, thoracic: -14 * arch, nod: -0.16 * fall });
    const plant = (s: Side) => ({ ankle: [-43, GHD, 11 * sign(s)] as V3, dir: [0, -1, 0] as V3, up: [1, 0, 0] as V3, knee: [0.6, -1, 0] as V3 });
    return pose(t, folded(t), legs(t, plant('R'), plant('L')));
  },
  redraw: (P) => foldedOver(P),
  scene({ cv }) {
    ground(cv, 4, 92);
    // the round pad sits in front of the knees, under the thighs once they're level
    const pad: V3 = [17, GHD - 21, 0];
    cv.push(-30, path('fd-pad', capsule(cv, madd(pad, Z, -22), 11.5, madd(pad, Z, 22), 11.5)));
    post(cv, [17, 0, 0], [17, GHD - 30, 0], 7);
    post(cv, [-58, 2.5, 0], [40, 2.5, 0], 6);
    post(cv, [-54, 0, 0], [-54, GHD + 6, 0], 6);
    // foot plate, and a roller over and under the ankles
    cv.push(-31, path('fd-eq', capsule(cv, [-52, GHD - 22, 0], 2.4, [-52, GHD + 8, 0], 2.4)));
    for (const k of [-1, 1]) roller(cv, [-37, GHD + 10 * k, 0], 19, 4.6, k > 0 ? 24 : -24);
    post(cv, [-54, GHD + 12, 0], [-37, GHD + 10, 0], 3);
  },
  readouts: [kneeRead, hipRead],
  steps: cues(
    ['Lower to level', 'Lower forward with your body straight until you’re level with the floor.', p => p.head, 4, -18],
    ['Curl yourself up', 'Pull with your hamstrings and squeeze your glutes to come back upright.', p => p.waist, -15, -17],
    ['Knees behind the pad', 'Set the foot plate so your knees sit just behind the pad, feet flat against the plate.', p => p.legs.R.knee, -5, 21],
  ),
  mistakes: [
    { id: 'hips', label: 'Hips going first', looks: 'Your hips push back and up while your chest stays low.', why: 'You fold instead of curling, so your hamstrings skip the hard part.', fix: 'Squeeze your glutes and rise as one straight piece from knees to head.', focus: p => p.hip },
    { id: 'arch', label: 'Arching the back', looks: 'Your chest lifts but your lower back bends to do it.', why: 'Your back muscles raise you in place of your hamstrings and glutes.', fix: 'Keep your ribs down and your glutes tight the whole way.', focus: p => p.neck },
  ],
});

/* ---------- Stability Ball Leg Curl ---------- */

const R = 24;
const UPPER: V3 = [-55, 11, 0];
/** The trunk lying at `rise`° above level, its shoulders on the floor. */
const bridge = (rise: number): Trunk => {
  const spec = { lean: -90 - rise, nod: 0.9 * rise };
  const o = trunk({ ...spec, hip: [0, 0, 0] });
  return trunk({ ...spec, hip: sub(UPPER, [o.shoulder.R[0], o.shoulder.R[1], 0]) });
};

/** Where the ball and the ankles are with the ball rolled in by q. */
function rolled(q: number) {
  const c: V3 = [mix(76.4, 54, q), R, 0];
  return { c, ankle: madd(c, dirAt(mix(98, 130, q)), R + 6.5) };
}

export const stabilityBallLegCurl = lesson({
  id: 'stability-ball-leg-curl',
  views: [view('angle', 'Three-quarter', orbit(32, 6)), view('back', 'Glutes', orbit(-20, -6))],
  words: { ecc: 'Roll out', conc: 'Curl in' },
  muscles: [{ m: 'hamstrings', act: 0.84 }, { m: 'glutes', act: 0.58 }],
  pose(p, mode) {
    const q = mode === 'short' ? 0.45 * p : p;
    const { ankle } = rolled(q);
    // the hips rise until shoulders, hips and knees make one line
    let lo = 0;
    let hi = 70;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const t = bridge(mid);
      if (dist(madd(t.hip, dirAt(mid), BODY.thigh), ankle) < BODY.shin - 0.4) lo = mid;
      else hi = mid;
    }
    const sag = (mode === 'hips' ? mix(9, 20, p) : 0) + 9 * q;
    const t = bridge(lo - sag);
    const toes = dirAt(mix(84, 52, q));
    const plant = (s: Side) => ({ ankle: [ankle[0], ankle[1], 9 * sign(s)] as V3, dir: toes, up: norm([-toes[1], toes[0], 0]), knee: Y });
    const rest = (s: Side) => ({ hand: [UPPER[0] + 50, 3.5, 34 * sign(s)] as V3, elbow: [0, -0.2, sign(s)] as V3, palm: neg(Y) });
    return pose(t, arms(t, rest('R'), rest('L')), legs(t, plant('R'), plant('L')));
  },
  scene({ cv, mode, p }) {
    ground(cv, 8, 108);
    const { c } = rolled(mode === 'short' ? 0.45 * p : p);
    cv.push(-12, path('fd-pad', ball(cv, c, R)));
  },
  readouts: [kneeRead, { label: 'Hip angle', value: hip, hint: (v) => (v < 158 ? { text: 'hips sagging', bad: true } : 'hips up') }],
  steps: cues(
    ['Hips up', 'Lie on your back with your heels on the ball. Lift your hips into a straight line from shoulders to heels.', p => p.hip, -10, -19],
    ['Curl the ball in', 'Bend your knees to pull the ball toward you. Your hips stay up.', p => p.legs.R.knee, 6, -17],
    ['Roll out slowly', 'Let the ball roll back out under control until your legs are straight.', p => p.legs.R.toe, 14, -7],
  ),
  mistakes: [
    { id: 'hips', label: 'Hips dropping', looks: 'Your hips sink toward the floor as the ball comes in.', why: 'Your glutes let go, and bent hips slacken the hamstrings.', fix: 'Squeeze your glutes first and push your hips up as you curl.', focus: p => p.hip },
    { id: 'short', label: 'Half a curl', looks: 'The ball stops well short of you.', why: 'Your hamstrings never get to their shortest, hardest point.', fix: 'Pull until your feet are nearly flat on the ball.', focus: p => p.legs.R.ankle },
  ],
});

/* ---------- Standing Cable Leg Curl ---------- */

export const cableLegCurl = lesson({
  id: 'cable-leg-curl',
  views: [view('back', 'From behind', orbit(-26, 5))],
  words: { ecc: 'Lower', conc: 'Curl', top: 'Squeeze' },
  muscles: [{ m: 'hamstrings', act: 0.9, side: 'R' }, { m: 'gastrocnemius', act: 0.3, side: 'R' }],
  pose(p, mode) {
    // The other foot stands on a low step so the curling foot clears the floor.
    const t = trunk({ hip: [0, 101, 0], lean: 13, nod: -2 });
    const thigh = -76 - (mode === 'swing' ? 40 * p : 0);
    const bend = mix(8, mode === 'short' ? 58 : 116, p);
    const hold = (s: Side) => ({ hand: [47, 121, 15 * sign(s)] as V3, elbow: [-0.4, -1, 0.5 * sign(s)] as V3, palm: [0, 0, -sign(s)] as V3 });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, legDirs(t, 'R', dirAt(thigh), dirAt(thigh - bend)), { foot: [14, 8, -13] }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 14, 78);
    post(cv, [-13, 4, -13], [27, 4, -13], 8);
    const pulley = column(cv, 78, 0, 12, [-5, 0, 0]);
    const A = P.legs.R.ankle;
    const cuff = madd(A, norm(sub(pulley, A)), 6);
    cableLine(cv, pulley, cuff);
    // the cuff, and the bar to hold on to
    rod(cv, madd(A, Z, -4.6), madd(A, Z, 4.6), 5, cv.depth(A) - 1);
    for (const s of SIDES) {
      post(cv, [78, 121, 0], P.arms[s].h, 3);
      handle(cv, P.arms[s].h, Y);
    }
  },
  readouts: [kneeRead],
  steps: cues(
    ['Set up', 'Cuff on one ankle, face the low pulley and hold on. Start with that leg nearly straight.', p => p.arms.R.h, 3, -16],
    ['Heel to glute', 'Curl your heel up toward your glute and squeeze.', p => p.head, 5, -19],
    ['Thigh stays still', 'Lower slowly with your thigh still and slightly in front of you. Both legs make one set.', p => p.legs.R.knee, 18, -4],
  ),
  mistakes: [
    { id: 'swing', label: 'Thigh swinging back', looks: 'Your knee travels behind you as the heel comes up.', why: 'Your hip does the moving, so your hamstring curls the weight less.', fix: 'Pin your thigh slightly in front of you and bend only the knee.', focus: p => p.legs.R.knee },
    { id: 'short', label: 'Stopping halfway', looks: 'Your heel turns around well below your knee.', why: 'The last part of the curl, where the hamstring squeezes, is left out.', fix: 'Use less weight and bring your heel as close to your glute as you can.', focus: p => p.legs.R.ankle },
  ],
});

