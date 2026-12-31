import { arms, footAngles, leg, pose, sign, SIDES, trunk, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { angleArc, box, CAMS, disc, floor, label, path, track, warn } from '@/lib/formDemo/draw';
import { PROGRAM_TEMPO, startOf, type Demo } from '@/lib/formDemo/demo';
import { barbell, handle, post, rod } from '@/lib/formDemo/kit';
import { add, madd, mix, norm, smooth, solve, sub, type V3 } from '@/lib/formDemo/math';
import { barOf, drop, elbowBend, midShoulders, onChest, SQUEEZE, torsoAngle, UP, Z } from './libraryBatch4Kit';
import { dirAt, footFrom, legDirs } from './limbs';

/**
 * Library demos (Phase 2, batch 4): the Landmine T-Bar
 * Row, Seated Machine Row, Barbell Seal Row, Inverted Row and the Assisted
 * Pull-Up Machine.
 */

const T = PROGRAM_TEMPO;

/* ---------- Landmine T-Bar Row ---------- */

const TB_HIP: V3 = [-22, 84, 0];
const TB_PIVOT: V3 = [-150, 5, 0];

function tBarTrunk(p: number, mode: string): Trunk {
  const q = smooth(p);
  const rise = mode === 'upright' ? 28 * q : 0;
  const round = mode === 'round' ? mix(24, 12, q) : 0;
  return trunk({ hip: TB_HIP, lean: 50 - rise - round * 0.5, lumbar: round, thoracic: round * 0.5, nod: -20 + rise * 0.4, protract: mix(4, -4, q) });
}

/** Where the bar is, turned `deg`° up about the landmine, `along` cm out from it. */
const onBar = (deg: number, along: number): V3 => madd(TB_PIVOT, dirAt(deg), along);
const TB_GRIP = 176;

function tBarPose(p: number, mode: string): Pose {
  const t = tBarTrunk(p, mode);
  const q = smooth(p);
  // the bar turns about its anchor: from arms' length to where the plates meet the chest
  const S0 = midShoulders(tBarTrunk(0, mode));
  const low = solve((a) => Math.hypot(onBar(a, TB_GRIP)[0] - S0[0], onBar(a, TB_GRIP)[1] - S0[1]) - 60, 0, 28);
  const chest = tBarTrunk(1, 'right');
  const high = solve((a) => onBar(a, TB_GRIP)[1] - onChest(chest, 3, 20)[1], 0, 45);
  const h = onBar(mix(low, high, q), TB_GRIP);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [h[0], h[1], k * 6] as V3, elbow: [-1, 0.35, 0.3 * k] as V3, palm: [0, 0, -k] as V3 };
  };
  const foot = (s: Side) => leg(t, s, { foot: [10, 0, sign(s) * 22], ...footAngles(s, 0, 14), knee: [1, 0, 0.25 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: foot('R'), L: foot('L') });
}

export const landmineTBarRow: Demo = {
  id: 'landmine-t-bar-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  words: { ecc: 'Lower', conc: 'Row' },
  muscles: [
    { m: 'midBack', act: 0.78 },
    { m: 'lats', act: 0.72 },
    { m: 'lowerBack', act: 0.5 },
    { m: 'rearDelt', act: 0.45 },
  ],
  pose: (p, mode) => tBarPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-40, 0, 0], view === 'side' ? 120 : 60));
    const h = barOf(P);
    const ax = norm(sub(h, TB_PIVOT));
    // the landmine: a base plate and a sleeve the bar's end sits in
    cv.push(-60, path('fd-eq2', box(cv, [TB_PIVOT[0], 1.5, 0], [1, 0, 0], UP, Z, 26, 3, 26)));
    cv.push(-59, path('fd-eq', box(cv, madd(TB_PIVOT, ax, 6), ax, norm([-ax[1], ax[0], 0]), Z, 22, 6, 6)));
    // the bar between the legs, the V-handle under it, and the plates just past the hands
    rod(cv, TB_PIVOT, madd(h, ax, 34), 1.5, cv.depth(h) - 2);
    for (const s of SIDES) handle(cv, P.arms[s].h, ax, 7);
    rod(cv, madd(P.arms.R.h, ax, 7), madd(P.arms.L.h, ax, 7), 1.2);
    for (const off of [22, 27]) {
      const c = madd(h, ax, off);
      cv.push(cv.depth(c) + 0.2, path('fd-plate', disc(cv, c, ax, 16, 4.4)));
    }
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(tBarPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (mode === 'upright' && p > 0.4) cv.over.push(warn(cv, P.waist, 8));
      if (mode === 'round') cv.over.push(warn(cv, P.waist, 8));
      if (p < 0.1 && mode === 'right') cv.over.push(label(cv, h, 'arms straight', { dx: 7, dy: 24 }));
    }
  },
  readouts: [
    { label: 'Torso from upright', value: torsoAngle, hint: (v) => (v < 34 ? { text: 'too upright', bad: true } : v > 60 ? { text: 'chest dropping', bad: true } : 'about 45°: good') },
    { label: 'Elbow bend', value: elbowBend },
  ],
  steps: [
    {
      title: 'Hinge',
      text: 'Straddle the bar, hook a V-handle under it near the plates, and hinge to about 45° with a flat back and soft knees.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] - 6, q[1] - 14];
      },
    },
    {
      title: 'Row',
      text: 'Row the plates to your chest, elbows close to your sides, without your torso rising.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 4, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds until your arms are straight and your shoulder blades spread.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.h);
        return [q[0] - 12, q[1] + 10];
      },
    },
  ],
  mistakes: [
    {
      id: 'upright',
      label: 'Standing up',
      looks: 'Your torso rises on every rep until you’re almost upright.',
      why: 'Your hips and lower back heave the bar up, and the row turns into a shrug.',
      fix: 'Hold the same hinge for the whole set; take a plate off if you can’t.',
    },
    {
      id: 'round',
      label: 'Back rounding',
      looks: 'Your back rounds over the bar, most of all at the bottom.',
      why: 'It puts the load on your spine instead of the muscles that should hold it flat.',
      fix: 'Brace, lift your chest and keep your back flat, bending your knees a little more if you need to.',
    },
  ],
};

/* ---------- Seated Machine Row ---------- */

const MR_HIP: V3 = [0, 52, 0];
/** The levers hang from the frame over the middle of the handles' travel, so they swing back level at mid-chest height. */
const MR_PIVOT: V3 = [47, 192, 0];
const MR_LEVER = 111;

function machineRowPose(p: number, mode: string): Pose {
  const q = smooth(mode === 'short' ? 0.4 + 0.6 * p : p);
  const back = mode === 'chest' ? smooth(p) : 0;
  const t = trunk({ hip: MR_HIP, lean: 6 - 24 * back, nod: -4 + 12 * back, protract: mix(5, -4, q) });
  const S = midShoulders(t);
  // the handles' x from arms' length to beside the chest; their height follows the lever's arc
  const start = midShoulders(trunk({ hip: MR_HIP, lean: 6, protract: 5 }));
  const x = mix(start[0] + 55.5, S[0] + 24, q);
  const y = MR_PIVOT[1] - drop(MR_LEVER, x - MR_PIVOT[0], 0);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [x, y, k * mix(17, 20, q)] as V3, elbow: [-1, -0.45, 0.35 * k] as V3, palm: [0, 0, -k] as V3, crease: UP };
  };
  const legOf = (s: Side) => leg(t, s, { foot: [46, 0, sign(s) * 20], knee: [1, 0.2, 0.15 * sign(s)] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const machineRow: Demo = {
  id: 'machine-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.top },
  ],
  tempo: SQUEEZE,
  words: { ecc: 'Reach', conc: 'Row', top: 'Squeeze', pause: 'Stretch' },
  muscles: [
    { m: 'midBack', act: 0.78 },
    { m: 'lats', act: 0.68 },
    { m: 'rearDelt', act: 0.45 },
    { m: 'biceps', act: 0.4 },
  ],
  pose: (p, mode) => machineRowPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [20, 0, 0], 85));
    cv.push(-40, path('fd-pad', box(cv, [-2, MR_HIP[1] - 9, 0], [1, 0, 0], UP, Z, 36, 6.5, 34)));
    post(cv, [-2, 0, 0], [-2, MR_HIP[1] - 12, 0], 6);
    // the chest pad, on an arm from the machine's column
    const pad: V3 = [25, MR_HIP[1] + 34, 0];
    cv.push(-38, path('fd-pad', box(cv, pad, UP, [1, 0, 0], Z, 34, 6.5, 26)));
    post(cv, pad, [78, pad[1], 0], 5, 'fd-eq2', -78);
    post(cv, [80, 0, 0], [80, MR_PIVOT[1] + 6, 0], 9, 'fd-eq2', -80);
    post(cv, [84, MR_PIVOT[1] + 2, 0], [MR_PIVOT[0] - 4, MR_PIVOT[1] + 2, 0], 7, 'fd-eq2', -80);
    for (const s of SIDES) {
      const h = P.arms[s].h;
      const k = sign(s);
      const pivot: V3 = [MR_PIVOT[0], MR_PIVOT[1], k * 28];
      const end: V3 = [h[0], h[1] + 9, k * 28];
      post(cv, pivot, end, 3.4, 'fd-eq2', view === 'side' ? -60 : cv.depth(h) + 4);
      rod(cv, end, [h[0], h[1] + 7, h[2]], 1.3, cv.depth(h) - 1);
      handle(cv, h, UP, 8);
    }
    // the bar the levers hang from: see-through from above, so the hands show under it
    const beam = path('fd-eq2 fd-see', box(cv, MR_PIVOT, [1, 0, 0], UP, Z, 6, 6, 62));
    if (view === 'top') cv.push(190, beam);
    if (view === 'side') {
      if (mode === 'chest' && p > 0.4) cv.over.push(warn(cv, [20, pad[1], 0], 9));
      if (p < 0.1) cv.over.push(label(cv, P.arms.R.h, mode === 'short' ? 'arms still bent' : 'arms straight', { dx: 4, dy: 24, anchor: 'middle', bad: mode === 'short' }));
      if (p > 0.9 && mode !== 'chest') cv.over.push(label(cv, P.arms.R.e, 'squeeze', { dx: -9, dy: 12, anchor: 'end' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 155 ? 'arms long' : v < 90 ? 'squeezed back' : mode === 'short' && v < 130 ? { text: 'no stretch', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Set the seat so the handles are at mid-chest height. Sit with your chest on the pad and your feet flat.',
      at: startOf(SQUEEZE, 'pause') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 14, q[1] - 8];
      },
    },
    {
      title: 'Row',
      text: 'Pull your elbows back past your torso and squeeze your shoulder blades together, chest staying on the pad.',
      at: startOf(SQUEEZE, 'top') + 0.3,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 12, q[1] - 6];
      },
    },
    {
      title: 'Reach',
      text: 'Let the handles go forward for 3 seconds until your arms are straight and your shoulder blades spread.',
      at: startOf(SQUEEZE, 'pause') + 0.8,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 4, q[1] - 14];
      },
    },
  ],
  mistakes: [
    {
      id: 'chest',
      label: 'Chest off the pad',
      looks: 'You lean back off the pad to finish the pull.',
      why: 'Your body weight and lower back move the stack instead of your upper back.',
      fix: 'Keep your chest on the pad, and use a weight you can row without leaning.',
    },
    {
      id: 'short',
      label: 'No stretch',
      looks: 'Your arms never straighten between reps.',
      why: 'The stretch at the front is half the point of a guided row: your back can take it safely there.',
      fix: 'Let the handles pull your shoulder blades forward before each rep.',
    },
  ],
};

/* ---------- Barbell Seal Row ---------- */

const SR_HIP: V3 = [-30, 96, 0];
const SR_TOP = 80;
const SR_GRIP = 34;

function sealTrunk(p: number, mode: string): Trunk {
  const q = smooth(p);
  const heave = mode === 'heave' ? 17 * q : 0;
  return trunk({ hip: SR_HIP, lean: 90, lumbar: -heave * 0.6, thoracic: -heave * 0.6, nod: -14, protract: mix(4, -4, q) });
}

function sealPose(p: number, mode: string): Pose {
  const t = sealTrunk(p, mode);
  const q = smooth(mode === 'short' ? 0.62 * p : p);
  const S0 = midShoulders(sealTrunk(0, 'right'));
  // from arms' length to the underside of the bench, straight up under the lower chest
  const x = mix(S0[0] - 1, S0[0] - 11, q);
  const y = mix(S0[1] - drop(61, 1, SR_GRIP - 18), SR_TOP - 9, q);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [x, y, k * SR_GRIP] as V3, elbow: [-0.6, 0.7, 0.8 * k] as V3, palm: [-1, 0, 0] as V3 };
  };
  const shin = dirAt(184);
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, dirAt(187, 0.05 * sign(s)), shin, footFrom(shin)));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const sealRow: Demo = {
  id: 'seal-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.top },
  ],
  words: { ecc: 'Lower', conc: 'Row' },
  muscles: [
    { m: 'midBack', act: 0.8 },
    { m: 'lats', act: 0.7 },
    { m: 'rearDelt', act: 0.55 },
  ],
  pose: (p, mode) => sealPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [-40, 0, 0], 100));
    cv.push(view === 'top' ? cv.depth([0, SR_TOP, 0]) : -30, path('fd-pad', box(cv, [-42, SR_TOP - 3.5, 0], [1, 0, 0], UP, Z, 156, 7, 26)));
    for (const x of [-104, 29]) post(cv, [x, 0, 0], [x, SR_TOP - 7, 0], 7, 'fd-eq2', view === 'top' ? 20 : -40);
    barbell(cv, barOf(P), Z, { half: 100, sleeve: 72, plates: [[77, 18, 4.6]] });
    if (view === 'side') {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) pts.push(barOf(sealPose(i / 16, mode)));
      cv.over.push(track(cv, pts));
      if (mode === 'heave' && p > 0.4) cv.over.push(warn(cv, madd(P.waist, P.thorax.u, 14), 9));
      if (p > 0.9 && mode !== 'heave') cv.over.push(label(cv, barOf(P), mode === 'short' ? 'short of the bench' : 'up to the bench', { dx: -23, dy: 13, anchor: 'end', bad: mode === 'short' }));
      if (p < 0.1) cv.over.push(label(cv, barOf(P), 'plates off the floor', { dx: -23, dy: 13, anchor: 'end' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 160 ? 'full stretch' : v < 90 ? 'bar at the bench' : mode === 'short' && v < 125 ? { text: 'stopped short', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Lie face down on a bench high enough that the bar hangs at arm’s length without touching the floor.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.waist);
        return [q[0] - 10, q[1] - 16];
      },
    },
    {
      title: 'Row',
      text: 'Pull the bar up to the underside of the bench. Chest and hips stay down, so your back does it all.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 2, q[1] - 12];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to a full stretch, arms straight.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(barOf(P));
        return [q[0] - 27, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'short',
      label: 'Stopping short',
      looks: 'The bar turns around before it reaches the bench.',
      why: 'The last few centimetres are where your shoulder blades squeeze together and your mid-back works hardest.',
      fix: 'Touch the underside of the bench on every rep, taking weight off if you can’t.',
    },
    {
      id: 'heave',
      label: 'Chest lifting',
      looks: 'Your chest peels up off the bench to meet the bar.',
      why: 'Your lower back starts helping, which the bench is there to rule out.',
      fix: 'Press your chest into the bench and move only your arms and shoulder blades.',
    },
  ],
};

/* ---------- Inverted Row ---------- */

const IR_BAR = 102;
const IR_GRIP = 29;
const IR_ANKLE_X = 88;

/** The body as one line from the heels, `deg`° up from the floor, face up, head toward −x. */
function reclined(deg: number, sag: number, q: number): { t: Trunk; shin: V3 } {
  const shin = dirAt(-deg);
  const foot = footFrom(shin);
  // the heel stays on the floor
  const ankle: V3 = [IR_ANKLE_X, 3 + 5.5 * foot.dir[1] + 6.5 * foot.up[1], 0];
  const hip = madd(ankle, shin, -85.4);
  return { t: trunk({ hip: add(hip, [0, -sag, 0]), lean: -(90 - deg) - sag * 0.9, lumbar: sag * 0.9, nod: 6, protract: mix(3, -4, q) }), shin };
}

function invertedPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const at = (deg: number, s = 0, qq = q) => reclined(deg, s, qq).t;
  // at the top the chest meets the bar; at the bottom the arms are straight
  const topDeg = solve((d) => onChest(at(d, 0, 1), 17, 21)[1] - (IR_BAR - 2), 0, 60);
  const barX = onChest(at(topDeg, 0, 1), 17, 21)[0];
  const away = (t: Trunk) => Math.hypot(barX - midShoulders(t)[0], IR_BAR - midShoulders(t)[1], IR_GRIP - 18);
  const sag = mode === 'sag' ? 13 : 0;
  const lowDeg = solve((d) => away(at(d, sag, 0)) - 61.3, 0, 40);
  const deg = mix(lowDeg, mode === 'short' ? mix(lowDeg, topDeg, 0.55) : topDeg, q);
  const { t } = reclined(deg, sag, q);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [barX, IR_BAR, k * IR_GRIP] as V3, elbow: [0.75, -0.8, 0.8 * k] as V3, palm: [1, 0.2, 0] as V3 };
  };
  const line = reclined(deg, 0, q);
  const foot = footFrom(line.shin);
  const ankle0 = madd(line.t.hip, line.shin, 85.4);
  const legOf = (s: Side) => leg(t, s, { ankle: [ankle0[0], ankle0[1], sign(s) * 9], ...foot, knee: [0.2, 1, 0] });
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const invertedRow: Demo = {
  id: 'inverted-row',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'top', label: 'From above', cam: CAMS.topHeadUp },
  ],
  words: { ecc: 'Lower', conc: 'Pull' },
  muscles: [
    { m: 'midBack', act: 0.78 },
    { m: 'lats', act: 0.72 },
    { m: 'rearDelt', act: 0.5 },
    { m: 'glutes', act: 0.35 },
  ],
  pose: (p, mode) => invertedPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [0, 0, 0], 100));
    const bar = barOf(P);
    for (const k of [-1, 1]) {
      post(cv, [bar[0], 0, k * 58], [bar[0], IR_BAR + 22, k * 58], 6, 'fd-eq2', view === 'top' ? 10 : -80);
      cv.push(view === 'top' ? 11 : -79, path('fd-eq2', box(cv, [bar[0], 1.5, k * 58], [1, 0, 0], UP, Z, 50, 3, 8)));
    }
    rod(cv, [bar[0], IR_BAR, -64], [bar[0], IR_BAR, 64], 1.6, cv.depth(bar) + (view === 'top' ? 1 : -1));
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), false, 8));
      if (mode === 'sag') cv.over.push(warn(cv, P.hip, 9));
      if (p > 0.9 && mode !== 'sag') cv.over.push(label(cv, bar, mode === 'short' ? 'short of the bar' : 'chest to the bar', { dx: 12, dy: -10, bad: mode === 'short' }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 160 ? 'arms straight' : v < 80 ? 'chest at the bar' : mode === 'short' && v < 120 ? { text: 'stopped short', bad: true } : '') }],
  steps: [
    {
      title: 'Hang',
      text: 'Set a bar at about hip height. Hang under it with straight arms, your body in one line from heels to head.',
      at: startOf(T, 'pause') + 0.5,
      during: ['pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0], q[1] - 16];
      },
    },
    {
      title: 'Pull',
      text: 'Pull your chest to the bar with your elbows about 45° from your sides, body still in one line.',
      at: startOf(T, 'top') + 0.2,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] + 4, q[1] + 14];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to straight arms. Raise your feet or wear a vest to make it harder.',
      at: 1.5,
      during: ['ecc'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.head);
        return [q[0] - 16, q[1] - 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'sag',
      label: 'Hips sagging',
      looks: 'Your hips drop toward the floor and your body folds in the middle.',
      why: 'You lift less of your own weight, and your lower back hangs instead of being held.',
      fix: 'Squeeze your glutes and abs so you move as one straight plank.',
    },
    {
      id: 'short',
      label: 'Stopping short',
      looks: 'Your chest never reaches the bar.',
      why: 'The top is where your shoulder blades squeeze together and your mid-back does its work.',
      fix: 'Pull until your chest touches. Raise the bar or bend your knees if you can’t yet.',
    },
  ],
};

/* ---------- Assisted Pull-Up Machine ---------- */

const AP_BAR = 226;
const AP_GRIP = 33;

function assistedPose(p: number, mode: string): Pose {
  const q = smooth(p);
  const rel = mix(mode === 'half' ? -39 : -58, -14, q);
  const make = (hip: V3) => trunk({ hip, lean: mix(-2, -11, q), nod: mix(-4, -10, q), elev: mix(2.5, -1.5, q), protract: mix(1.5, -2.5, q) });
  const probe = make([0, 0, 0]).shoulder.R;
  const t = make([-probe[0] - mix(1, 7, q), AP_BAR + rel - probe[1], 0]);
  const spec = (s: Side) => {
    const k = sign(s);
    return { hand: [0, AP_BAR, k * AP_GRIP] as V3, elbow: [0.2, -0.3, k] as V3, palm: [1, 0, 0] as V3 };
  };
  // kneeling: the shins flat along the pad, the feet trailing off its back edge
  const legOf = (s: Side) => leg(t, s, legDirs(t, s, [0.12, -1, 0.02 * sign(s)], [-1, -0.03, 0], { dir: norm([-1, -0.35, 0]), up: norm([0.35, -1, 0]) }));
  return pose(t, arms(t, spec('R'), spec('L')), { R: legOf('R'), L: legOf('L') });
}

export const assistedPullUp: Demo = {
  id: 'assisted-pull-up',
  views: [
    { id: 'side', label: 'Side', cam: CAMS.side },
    { id: 'back', label: 'Back', cam: CAMS.back },
  ],
  words: { ecc: 'Lower', conc: 'Pull', pause: 'Stretch' },
  muscles: [
    { m: 'lats', act: 0.8 },
    { m: 'biceps', act: 0.5 },
    { m: 'midBack', act: 0.45 },
  ],
  pose: (p, mode) => assistedPose(p, mode),
  scene({ cv, view, pose: P, mode, p }) {
    cv.push(-99, floor(cv, [10, 0, 0], 80));
    // the frame in front of the lifter, the handles reaching back from it
    for (const k of [-1, 1]) {
      post(cv, [52, 0, k * 40], [52, AP_BAR + 10, k * 40], 7, 'fd-eq2', -80);
      post(cv, [52, AP_BAR + 6, k * 40], [2, AP_BAR + 6, k * 40], 5, 'fd-eq2', -79);
      rod(cv, [2, AP_BAR + 5, k * 40], [0, AP_BAR, k * 42], 1.4);
      rod(cv, [0, AP_BAR, k * 22], [0, AP_BAR, k * 44], 1.8, cv.depth([0, AP_BAR, k * 33]) + (view === 'side' ? -1 : 1));
    }
    // the knee pad rides up and down the frame, pushing up with the weight you choose
    const L = P.legs.R;
    const padY = L.knee[1] - 6.4;
    const pad: V3 = [L.knee[0] - 14, padY - 3.5, 0];
    cv.push(view === 'side' ? -30 : cv.depth(pad) - 6, path('fd-pad', box(cv, pad, [1, 0, 0], UP, Z, 44, 7, 40)));
    post(cv, [pad[0] + 10, padY - 9, 0], [52, padY - 9, 0], 5, 'fd-eq2', -70);
    cv.push(-69, path('fd-eq', box(cv, [52, padY - 9, 0], [1, 0, 0], UP, Z, 10, 16, 88)));
    if (view === 'side') {
      const A = P.arms.R;
      cv.over.push(angleArc(cv, A.s, A.e, A.h, elbowBend(P), mode === 'half' && p < 0.2, 8));
      if (p > 0.9) cv.over.push(label(cv, P.head, 'chin over', { dx: -14, dy: -4, anchor: 'end' }));
      if (mode === 'half' && p < 0.12) cv.over.push(label(cv, P.arms.R.e, 'still bent', { dx: -12, dy: 0, anchor: 'end', bad: true }));
    }
  },
  readouts: [{ label: 'Elbow bend', value: elbowBend, hint: (v, mode) => (v > 160 ? 'full stretch' : v < 70 ? 'top' : mode === 'half' && v > 95 && v < 125 ? { text: 'no full hang', bad: true } : '') }],
  steps: [
    {
      title: 'Set up',
      text: 'Choose the least help that still lets you do 8–12 strict reps: on this machine, a bigger number means more help. Kneel on the pad and take the handles.',
      at: startOf(T, 'pause') + 0.2,
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.legs.R.knee);
        return [q[0] + 14, q[1] - 6];
      },
    },
    {
      title: 'Pull',
      text: 'Pull your elbows down and your chest toward the handles until your chin is over them.',
      at: startOf(T, 'top') + 0.1,
      during: ['conc', 'top'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.arms.R.e);
        return [q[0] - 12, q[1] + 6];
      },
    },
    {
      title: 'Lower',
      text: 'Lower for 3 seconds to a full stretch, arms straight. Take help off as you get stronger.',
      at: startOf(T, 'pause') + 0.8,
      during: ['ecc', 'pause'],
      mark: ({ cv, pose: P }) => {
        const q = cv.P(P.shoulder.R);
        return [q[0] - 16, q[1] + 6];
      },
    },
  ],
  mistakes: [
    {
      id: 'half',
      label: 'No full hang',
      looks: 'Your elbows stay bent at the bottom of every rep.',
      why: 'You skip the stretch, where the lats do some of their best work, and the first part of a real pull-up stays weak.',
      fix: 'Lower until your arms are straight, adding a little help if you can’t.',
    },
    {
      id: 'drop',
      label: 'Riding the pad',
      looks: 'You drop fast and let the pad bounce you back up.',
      why: 'The machine does the hardest part of the rep, and you skip the slow lowering that builds strength for real pull-ups.',
      fix: 'Take 3 seconds down, stop in the stretch, then pull.',
      tempo: [
        ['ecc', 0.7],
        ['pause', 0],
        ['conc', 0.7],
        ['top', 0.2],
      ],
    },
  ],
};
