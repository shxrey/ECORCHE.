import { arms, footAngles, handOnHip, legs, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { ball, capsule, orbit, path } from '@/lib/formDemo/draw';
import { benchPad, cableLine, column, handle, post, rod } from '@/lib/formDemo/kit';
import { add, angleBetween, DEG, madd, mix, mul, neg, norm, smooth, sstep, sub, type V3 } from '@/lib/formDemo/math';
import type { Tempo } from '@/lib/formDemo/demo';
import { smith } from './libraryBatch4Kit';
import { armDirs, dirAt, legDirs } from './limbs';
import { cues, ground, hip, lesson, view, X, Y, Z } from './libraryBatch5Guide';
import { block, roller, timed, weight } from './libraryBatch8Kit';
import { toesFlat } from './redraw';

/* ---------- the three hip thrusts ---------- */

/** The bench's front edge, which the upper back turns on. */
const EDGE: V3 = [-44, 42, 0];
/** Held for a second at the top. */
const HOLD: Tempo = [
  ['ecc', 2],
  ['pause', 0.5],
  ['conc', 1],
  ['top', 1],
];
const HOLD_AT: [number, number, number] = [2.2, 3.9, 1];

interface Thrust {
  /** the trunk's lean, -90 = flat */
  lean: number;
  arch?: number;
  /** keep the point over the hips on this upright line (a Smith machine's rails) */
  rail?: number;
}

const upperBack = (t: Trunk): V3 => madd(madd(t.waist, t.thorax.u, 20), t.thorax.f, -11);
/** Where a bar or pad sits, in the crease of the hips. */
const crease = (t: Trunk): V3 => madd(madd(t.hip, t.pelvis.f, 14.5), t.pelvis.u, 3);

function thrustTrunk({ lean, arch = 0, rail }: Thrust): Trunk {
  const make = (at: V3) => trunk({ hip: at, lean, lumbar: -arch, nod: mix(30, 50, (-lean - 50) / 40) + arch });
  const o = make([0, 0, 0]);
  const c = upperBack(o);
  if (rail === undefined) return make(sub(EDGE, c));
  // the back slides a little on the bench instead, so the bar can go straight up and down
  const x = rail - crease(o)[0];
  const slide = (EDGE[0] - x - c[0]) / o.thorax.u[0];
  return make([x, EDGE[1] - c[1] - slide * o.thorax.u[1], 0]);
}

/** The flat drawings stop the trunk here, with the hips straight: at -90 they're a little past it, and their angle falls again. */
const LEVEL = -86;

/** The hip number counts the knee's distance out to the side too, so it says straight below 180. */
const straight = (from: number, text = 'fully extended') => (v: number) => (v > from ? text : '');

const planted = (x: number, half: number, pitch = 0) => (s: Side) => {
  const { dir, up } = footAngles(s, pitch, 8);
  // the ball of the foot stays put when the heel comes up
  return { foot: [x + 14, 0, half * sign(s)] as V3, dir, up, knee: [0.3, 1, 0.12 * sign(s)] as V3 };
};

function machineThrust(p: number, mode: string, full = -90): Pose {
  const t = thrustTrunk({ lean: mix(-50, mode === 'half' ? -72 : full, smooth(p)) });
  const pad = crease(t);
  const hold = (s: Side) => ({ hand: madd(madd(pad, Z, 25 * sign(s)), t.pelvis.u, 3), elbow: add(mul(t.thorax.f, 0.2), [0, 0, sign(s)]), palm: neg(t.pelvis.f) });
  const foot = planted(mode === 'feet' ? 64 : 40, 18);
  return pose(t, arms(t, hold('R'), hold('L')), legs(t, foot('R'), foot('L')));
}

export const machineHipThrust = lesson({
  id: 'machine-hip-thrust',
  views: [view('side', 'Side', orbit(-25, -10))],
  tempo: HOLD,
  words: { ecc: 'Lower', conc: 'Drive', top: 'Squeeze' },
  muscles: [{ m: 'glutes', act: 0.92 }, { m: 'hamstrings', act: 0.46 }, { m: 'quads', act: 0.4 }],
  pose: (p, mode) => machineThrust(p, mode),
  drawn: (p, mode) => machineThrust(p, mode, LEVEL),
  scene({ cv, pose: P }) {
    ground(cv, 4, 94);
    benchPad(cv, [EDGE[0] - 13, EDGE[1], 0], X, Y, 26, 50, 8, -60);
    post(cv, [EDGE[0] - 13, 0, 0], [EDGE[0] - 13, EDGE[1] - 8, 0], 8, 'fd-eq2', -62);
    post(cv, [EDGE[0] - 26, 2, 0], [66, 2, 0], 6, 'fd-eq2', -63);
    // the hip pad turns about the backrest on two arms, as the lifter does
    const pad = crease(P);
    const pivot: V3 = [EDGE[0] - 13, EDGE[1] + 2, 0];
    roller(cv, pad, 19, 5.5, cv.depth(pad) + 12);
    for (const k of [-1, 1]) {
      const hub = madd(pivot, Z, 33 * k);
      const end = madd(pad, Z, 33 * k);
      rod(cv, hub, end, 1.9, k < 0 ? -58 : 34);
      rod(cv, madd(pad, Z, 18 * k), end, 1.9, k < 0 ? -57 : 33);
      cv.push(k < 0 ? -56 : 35, path('fd-eq', ball(cv, hub, 3.4)));
    }
    const stack = madd(pivot, dirAt(196), 24);
    post(cv, pivot, stack, 5, 'fd-eq', -64);
    weight(cv, madd(stack, Z, -10), 13);
  },
  readouts: [{ label: 'Hip angle', value: hip, hint: straight(150) }],
  steps: timed(cues(
    ['Set the pad', 'Rest your upper back on the backrest and set the pad across your hips, feet flat.', p => p.head, 17, -9],
    ['Drive and squeeze', 'Drive your hips up to full extension and squeeze your glutes for a beat.', p => crease(p), 6, -17],
    ['Lower with control', 'Let the pad bring your hips back down slowly.', p => p.hip, -2, 24],
  ), HOLD_AT),
  mistakes: [
    { id: 'feet', label: 'Feet too far out', looks: 'Your knees stay wide open and your shins slope away from you.', why: 'Your hamstrings take over from your glutes.', fix: 'Bring your feet in until your shins are upright at the top.', focus: p => p.legs.R.ankle },
    { id: 'half', label: 'Stopping short', looks: 'Your hips stop below the line from shoulders to knees.', why: 'The glutes work hardest at full extension, the part you’re skipping.', fix: 'Drop some weight and finish every rep with your hips fully open.', focus: p => p.hip },
  ],
});

function smithThrust(p: number, mode: string, full = -90): Pose {
  const q = smooth(p);
  const t = thrustTrunk({ lean: mix(mode === 'short' ? -72 : -46, full, q), arch: mode === 'arch' ? 17 * q : 0, rail: 5 });
  const bar = crease(t);
  const hold = (s: Side) => ({ hand: madd(bar, Z, 31 * sign(s)), elbow: add(mul(t.thorax.f, 0.2), [0, 0, sign(s)]), palm: neg(t.pelvis.f) });
  const foot = planted(42, 19);
  return pose(t, arms(t, hold('R'), hold('L')), legs(t, foot('R'), foot('L')));
}

export const smithHipThrust = lesson({
  id: 'smith-hip-thrust',
  views: [view('side', 'Side', orbit(-25, -10))],
  tempo: HOLD,
  words: { ecc: 'Lower', conc: 'Drive', top: 'Pause' },
  muscles: [{ m: 'glutes', act: 0.92 }, { m: 'hamstrings', act: 0.48 }, { m: 'quads', act: 0.42 }],
  pose: (p, mode) => smithThrust(p, mode),
  drawn: (p, mode) => smithThrust(p, mode, LEVEL),
  scene({ cv, pose: P }) {
    ground(cv, -4, 94);
    benchPad(cv, [EDGE[0] - 15, EDGE[1], 0], X, Y, 30, 108, 7, -60);
    for (const k of [-1, 1]) post(cv, [EDGE[0] - 15, 0, 44 * k], [EDGE[0] - 15, EDGE[1] - 7, 44 * k], 6, 'fd-eq2', -62);
    const bar = crease(P);
    smith(cv, bar, { top: 118, r: 20 });
    // the pad between the bar and the hips
    roller(cv, bar, 17, 4.6, cv.depth(bar) + 8);
  },
  readouts: [{ label: 'Hip angle', value: hip, hint: straight(149) }],
  steps: timed(cues(
    ['Hips almost to the floor', 'Lower until your hips nearly touch the floor, with your upper back still on the bench.', p => p.hip, -2, 21],
    ['Full extension, then pause', 'Drive the bar up until your shoulders, hips and knees line up, and hold it there.', p => p.legs.R.knee, 25, 7],
    ['Follow the rails', 'Keep the padded bar in the crease of your hips. The rails stop it rolling.', p => crease(p), 14, -35],
  ), HOLD_AT),
  mistakes: [
    { id: 'arch', label: 'Arching to finish', looks: 'Your ribs flare and your lower back bends to push the bar higher.', why: 'Your lower back takes over the end of the lift from your glutes.', fix: 'Tuck your chin, keep your ribs down and stop when your hips are straight.', focus: p => p.waist },
    { id: 'short', label: 'Tiny reps', looks: 'Your hips only drop a little before you drive up again.', why: 'Your glutes never get stretched under the load.', fix: 'Lower until your hips nearly touch the floor on every rep.', focus: p => p.hip },
  ],
});

function singleThrust(p: number, mode: string, full = -90): Pose {
  const lean = mix(-48, mode === 'half' ? -71 : full, smooth(p));
  const t = thrustTrunk({ lean });
  const tip = lean + 90;
  const rest = (s: Side) => {
    const k = sign(s);
    return { hand: madd(madd(madd(t.waist, t.thorax.u, 6), t.thorax.f, 19), Z, 6 * k), elbow: add(neg(t.thorax.f), [0, 0, 1.2 * k]), palm: neg(t.thorax.f) };
  };
  const rise = mode === 'toes' ? 34 : 0;
  // the free thigh keeps its angle to the trunk, knee toward the chest
  const free = legDirs(t, 'L', dirAt(103 - tip), dirAt(-8 - tip));
  return pose(t, arms(t, rest('R'), rest('L')), legs(t, planted(40, 8, rise)('R'), free));
}

export const singleLegHipThrust = lesson({
  id: 'single-leg-hip-thrust',
  views: [view('side', 'Side', orbit(-25, -10))],
  words: { ecc: 'Lower', conc: 'Drive', top: 'Squeeze' },
  muscles: [{ m: 'glutes', act: 0.9, side: 'R' }, { m: 'hamstrings', act: 0.52, side: 'R' }],
  pose: (p, mode) => singleThrust(p, mode),
  drawn: (p, mode) => toesFlat(singleThrust(p, mode, LEVEL)),
  scene({ cv }) {
    ground(cv, -2, 88);
    benchPad(cv, [EDGE[0] - 15, EDGE[1], 0], X, Y, 30, 108, 7, -60);
    for (const k of [-1, 1]) post(cv, [EDGE[0] - 15, 0, 44 * k], [EDGE[0] - 15, EDGE[1] - 7, 44 * k], 6, 'fd-eq2', -62);
  },
  readouts: [{ label: 'Working hip', value: hip, hint: straight(158) }],
  steps: cues(
    ['Lower slowly', 'Drop your hips toward the floor under control, with your shoulders still on the bench.', p => p.hip, -2, 21],
    ['Drive through the heel', 'Push through the planted heel until your hip is fully extended.', p => p.legs.R.knee, 17, -5],
    ['Free knee to your chest', 'Keep the other knee pulled toward your chest the whole time. Both legs make one set.', p => p.legs.L.knee, -4, -17],
  ),
  mistakes: [
    { id: 'toes', label: 'Pushing from the toes', looks: 'The heel of your planted foot lifts as you drive.', why: 'Your quads and calf take work away from the glute.', fix: 'Press the heel into the floor for the whole rep.', focus: p => p.legs.R.heel },
    { id: 'half', label: 'Hips stopping low', looks: 'Your hips stop below the line from shoulders to knee.', why: 'The glute never reaches full extension, where it works hardest.', fix: 'Go lighter or do fewer reps, and finish each one with the hip fully open.', focus: p => p.hip },
  ],
});

/* ---------- Reverse Hyperextension ---------- */

const PAD_HIP: V3 = [0, 104, 0];

export const reverseHyperextension = lesson({
  id: 'reverse-hyperextension',
  views: [view('side', 'Side', orbit(12, 25))],
  words: { ecc: 'Lower', conc: 'Raise', top: 'Squeeze' },
  muscles: [{ m: 'glutes', act: 0.84 }, { m: 'hamstrings', act: 0.68 }, { m: 'lowerBack', act: 0.55 }],
  pose(p, mode) {
    const q = smooth(p);
    const over = mode === 'arch' ? 20 * sstep(0.45, 1, q) : 0;
    // past straight, the pelvis rolls off the pad and the lower back has to bend
    const t = trunk({ hip: madd(PAD_HIP, Y, 0.34 * over), lean: 90 + over, lumbar: -over, nod: -6 });
    const a = mix(-78, mode === 'short' ? -136 : -178, q) - 1.5 * over;
    const swing = (s: Side) => legDirs(t, s, dirAt(a + 3, 0.05 * sign(s)), dirAt(a - 5, 0.02 * sign(s)));
    const hold = (s: Side) => ({ hand: [70, 82, 23 * sign(s)] as V3, elbow: [-0.6, -0.6, sign(s)] as V3, palm: [0, 0, -sign(s)] as V3 });
    return pose(t, arms(t, hold('R'), hold('L')), legs(t, swing('R'), swing('L')));
  },
  scene({ cv, pose: P }) {
    ground(cv, 8, 100);
    benchPad(cv, [33, PAD_HIP[1] - 11, 0], X, Y, 66, 36, 8, -50);
    for (const k of [-1, 1]) {
      post(cv, [40, 0, 24 * k], [40, 86, 24 * k], 6, 'fd-eq2', -52);
      post(cv, [14, 2, 24 * k], [82, 2, 24 * k], 6, 'fd-eq2', -53);
      rod(cv, [62, 84, 18 * k], [72, 82, 23 * k], 1.6);
      handle(cv, P.arms[k > 0 ? 'R' : 'L'].h, Y, 6);
    }
    // a pendulum turns in line with the hips on two arms, one each side of the legs, and lifts the ankles
    const heel = madd(P.legs.R.ankle, P.legs.R.ant, -8.5);
    const strap = madd(PAD_HIP, norm(sub([heel[0], heel[1], 0], PAD_HIP)), 86);
    const half = madd(PAD_HIP, sub(strap, PAD_HIP), 0.55);
    const bar = madd(half, P.legs.R.ant, 24);
    for (const k of [-1, 1]) {
      const z = 27 * k;
      const near = k < 0 ? -56 : 40;
      post(cv, [PAD_HIP[0], 2, z], madd(PAD_HIP, Z, z), 4, 'fd-eq2', near - 2);
      rod(cv, madd(PAD_HIP, Z, z), madd(strap, Z, z), 1.9, near);
      rod(cv, madd(half, Z, z), madd(bar, Z, z), 1.6, near);
      cv.push(near + 1, path('fd-eq', ball(cv, madd(PAD_HIP, Z, z), 3.4)));
    }
    rod(cv, madd(bar, Z, -27), madd(bar, Z, 27), 1.5);
    weight(cv, bar, 12, 9);
    roller(cv, strap, 27, 4.2);
  },
  readouts: [{ label: 'Hip angle', value: hip, hint: straight(160, 'straight') }],
  steps: cues(
    ['Hips at the edge', 'Lie face down with your hips at the edge of the pad and let your legs hang.', p => p.hip, 2, -24],
    ['Raise to straight', 'Lift your legs behind you until your hips are straight, and squeeze your glutes.', p => p.legs.R.ankle, -4, 19],
    ['Lower under control', 'Let your legs swing down slowly. Don’t drop them.', p => p.head, 13, -13],
  ),
  mistakes: [
    { id: 'arch', label: 'Kicking too high', looks: 'Your legs go above your body and your hips come off the pad.', why: 'The extra height comes from bending your lower back, not from your glutes.', fix: 'Stop when your legs are in line with your body.', focus: p => p.legs.R.ankle },
    { id: 'short', label: 'Stopping low', looks: 'Your legs stop well below the line of your body.', why: 'Your glutes finish the last part of the lift, and you’re leaving it out.', fix: 'Use less weight and raise until your hips are straight.', focus: p => p.legs.R.knee },
  ],
});

/* ---------- Standing Cable Hip Abduction ---------- */

export const cableHipAbduction = lesson({
  id: 'cable-hip-abduction',
  views: [view('back', 'From behind', orbit(-84, 4))],
  words: { ecc: 'Lower', conc: 'Raise', top: 'Hold' },
  muscles: [{ m: 'glutes', act: 0.88, side: 'R' }],
  pose(p, mode) {
    const q = smooth(p);
    const tilt = mode === 'lean' ? 21 * q : 0;
    const t = trunk({ hip: [0, 99, -1], bend: -1 - tilt, lean: 2 });
    const a = mix(-9, mode === 'short' ? 9 : 34, q) + tilt * 0.5;
    const thigh: V3 = [0.13, -Math.cos(a * DEG), Math.sin(a * DEG)];
    const hold = { hand: [8, 112, -47] as V3, elbow: [-0.6, -1, -0.3] as V3, palm: [0, 0, -1] as V3 };
    const out = legDirs(t, 'R', thigh, add(thigh, [-0.05, 0, 0]), { dir: [1, 0.12, 0], up: neg(thigh) });
    return pose(t, arms(t, handOnHip(t, 'R'), hold), legs(t, out, { foot: [14, 6, -10], ...footAngles('L', 0, 5) }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 0, 76);
    block(cv, [6, 6, -14], [40, 6, 26]);
    const pulley = column(cv, 8, -56, 13, [0, 0, 5], 172);
    rod(cv, [8, 104, -54], [8, 120, -47], 1.6);
    handle(cv, P.arms.L.h, Y, 8);
    const L = P.legs.R;
    const cuff = madd(L.ankle, sub(L.knee, L.ankle), 0.12);
    cv.push(cv.depth(L.ankle) + 3, path('fd-pad', capsule(cv, madd(L.ankle, sub(L.knee, L.ankle), 0.07), 4.6, madd(L.ankle, sub(L.knee, L.ankle), 0.16), 4.8)));
    cableLine(cv, pulley, cuff, cv.depth(L.ankle) - 4);
  },
  readouts: [{ label: 'Leg out to the side', value: (P) => angleBetween(sub(P.legs.R.ankle, P.legs.R.hip), neg(Y)) }],
  steps: cues(
    ['Cuff on the outside leg', 'Stand side-on to a low pulley with the cuff on the far ankle, and hold the frame.', p => p.legs.R.ankle, 17, -6],
    ['Raise out to the side', 'Lift the leg straight out to the side as far as it goes with your torso still.', p => p.hipJoint.R, 24, -4],
    ['Lower slowly', 'Let the cable bring the leg back in slowly. Do both legs for one set.', p => p.head, 18, -4],
  ),
  mistakes: [
    { id: 'lean', label: 'Leaning away', looks: 'Your torso tips toward the machine as the leg goes up.', why: 'Tilting your body lifts the foot without your side glute doing more.', fix: 'Stay tall and lift only as high as you can with your torso still.', focus: p => p.head },
    { id: 'short', label: 'Barely lifting', looks: 'Your foot only moves a little way out.', why: 'The glute never gets to the hard end of the range.', fix: 'Use a lighter weight and lift the leg as far out as it goes.', focus: p => p.legs.R.ankle },
  ],
});

/* ---------- Machine Glute Kickback ---------- */

const KICK_HIP: V3 = [0, 97, 0];

/** The trunk and the working thigh at p, which the roller behind the knee follows. */
function kickback(p: number, mode: string): Pose {
  const q = smooth(p);
  const arch = mode === 'arch' ? sstep(0.35, 1, q) : 0;
  const t = trunk({ hip: KICK_HIP, lean: 36 + 20 * arch, lumbar: -34 * arch, nod: -12 });
  const a = mix(-20, mode === 'short' ? -88 : -124, q) - 16 * arch;
  const work = legDirs(t, 'R', dirAt(a, 0.03), dirAt(a - mix(82, 62, q)));
  const hold = (s: Side) => armDirs(t, s, dirAt(-74 + 8 * arch, 0.12 * sign(s)), dirAt(14 - 10 * arch, 0.05 * sign(s)));
  return pose(t, arms(t, hold('R'), hold('L')), legs(t, work, { foot: [16, 5, -12], ...footAngles('L', 0, 4) }));
}

export const machineGluteKickback = lesson({
  id: 'machine-glute-kickback',
  views: [view('side', 'Side', orbit(12, 22))],
  words: { ecc: 'Return', conc: 'Drive back', top: 'Squeeze' },
  muscles: [{ m: 'glutes', act: 0.9, side: 'R' }, { m: 'hamstrings', act: 0.42, side: 'R' }],
  pose: kickback,
  scene({ cv, pose: P }) {
    ground(cv, 12, 84);
    const still = kickback(0, 'right');
    block(cv, [12, 5, -6], [58, 5, 44]);
    post(cv, [66, 0, 0], [66, 118, 0], 8, 'fd-eq2', -72);
    post(cv, [-10, 2, 0], [78, 2, 0], 6, 'fd-eq2', -74);
    // the chest pad and the forearm pad, which hold the body still
    const chest = madd(madd(still.waist, still.thorax.u, 14), still.thorax.f, 22);
    benchPad(cv, chest, still.thorax.u, neg(still.thorax.f), 38, 26, 6, -40);
    post(cv, madd(chest, still.thorax.f, 6), [66, 92, 0], 5, 'fd-eq2', -70);
    for (const s of SIDES) {
      const e = still.arms[s].e;
      const h = still.arms[s].h;
      const mid = madd(madd(e, sub(h, e), 0.4), Y, -4);
      cv.push(cv.depth(mid) - 8, path('fd-pad', capsule(cv, madd(mid, X, -9), 3.2, madd(mid, X, 9), 3.2)));
      post(cv, mid, [66, mid[1] - 4, 6 * sign(s)], 3.5, 'fd-eq2', cv.depth(mid) - 20);
      handle(cv, h, Y, 7);
    }
    // the lever turns about the hip joint and pushes on a roller behind the knee
    const L = P.legs.R;
    const hub: V3 = [KICK_HIP[0], KICK_HIP[1], -30];
    const behind = madd(madd(L.hip, sub(L.knee, L.hip), 0.84), L.ant, -10.5);
    const far: V3 = [behind[0], behind[1], -30];
    post(cv, [66, 80, -30], hub, 5, 'fd-eq2', -78);
    post(cv, [66, 80, -30], [66, 80, 0], 5, 'fd-eq2', -78);
    rod(cv, hub, far, 2.2, -64);
    cv.push(-62, path('fd-eq', ball(cv, hub, 4)));
    rod(cv, far, madd(behind, Z, 0), 2, -20);
    roller(cv, behind, 9, 4.6, cv.depth(behind) - 6);
  },
  readouts: [{ label: 'Working hip', value: hip, hint: straight(160) }],
  steps: cues(
    ['Pad behind the knee', 'Brace on the pads with the roller behind your knee, or your foot on the platform if that’s your machine.', p => p.legs.R.knee, 15, 8],
    ['Drive back', 'Push the leg back until your hip is fully extended, and squeeze your glute.', p => p.hip, -24, -4],
    ['Return slowly', 'Let the leg come forward under control. Both legs make one set.', p => p.head, 15, -10],
  ),
  mistakes: [
    { id: 'arch', label: 'Arching the back', looks: 'Your chest lifts off the pad as the leg goes higher.', why: 'The last bit of height comes from your lower back, not your glute.', fix: 'Stop when your hip is straight, with your chest still on the pad.', focus: p => p.neck },
    { id: 'short', label: 'Stopping early', looks: 'Your thigh stops pointing straight down.', why: 'Your hip never fully extends, so the glute skips its hardest part.', fix: 'Take some weight off and drive the leg all the way back.', focus: p => p.legs.R.knee },
  ],
});
