import { arms, footAngles, leg, pose, sign, SIDES, trunk, type Side, type Trunk } from '@/lib/formDemo/body';
import { orbit } from '@/lib/formDemo/draw';
import { dumbbell } from '@/lib/formDemo/kit';
import { clamp, DEG, mix, smooth, sstep } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { cues, ground, hip, knee, lesson, view, X } from './libraryBatch5Guide';
import { block } from './libraryBatch8Kit';

/** Arms hanging straight down with a dumbbell each, whatever the trunk does. */
const hanging = (t: Trunk) => {
  const hold = (s: Side) => armDirs(t, s, dirAt(-92, 0.13 * sign(s)), dirAt(-87, 0.08 * sign(s)));
  return arms(t, hold('R'), hold('L'));
};

/* ---------- Dumbbell Reverse Lunge and Deficit Reverse Lunge ---------- */

// The right foot never moves. The left one steps back first, and only then do
// the hips sink; on the way up they rise together and the foot comes back last.
function lungeBack(deficit: boolean) {
  const step = deficit ? 9 : 0;
  return lesson({
    id: deficit ? 'deficit-reverse-lunge' : 'reverse-lunge',
    // the deficit version is for the glutes, so it's seen from behind
    views: [deficit ? view('back', 'From behind', orbit(-60, 6)) : view('side', 'Side', orbit(24, 4))],
    words: { ecc: 'Step back', conc: 'Drive up' },
    muscles: deficit
      ? [{ m: 'glutes', act: 0.84 }, { m: 'quads', act: 0.7 }, { m: 'hamstrings', act: 0.42 }]
      : [{ m: 'quads', act: 0.82 }, { m: 'glutes', act: 0.75 }],
    pose(p, mode) {
      const d = 1 - p;
      const back = smooth(clamp(d / 0.55, 0, 1));
      const sink = smooth(clamp((d - (deficit ? 0.14 : 0.22)) / (deficit ? 0.86 : 0.78), 0, 1));
      const stride = mode === 'short' ? 58 : mode === 'high' ? 86 : 98;
      const low = mode === 'high' ? 66 : 49;
      const heel = mode === 'heel' ? sink : 0;
      const rear = 0.42 * stride;
      const lean = mode === 'upright' ? mix(2, -3, sink) : mix(2, deficit ? 27 : 11, sink);
      const t = trunk({ hip: [mix(0, -rear, 0.45 * back + 0.55 * sink) + 13 * heel, mix(93.2 + step, low, sink), 0], lean, nod: -0.45 * lean });
      const front = leg(t, 'R', { foot: [14, step, 11], ...footAngles('R', 24 * heel, 4), knee: [1, 0, 0.08] });
      const pitch = 58 * back;
      const lift = 13 * Math.sin(Math.PI * back) * (1 - sink);
      const trail = leg(t, 'L', { foot: [14 - stride * back, mix(step, 0, back) + lift + 6.5 * Math.sin(pitch * DEG), -11], ...footAngles('L', pitch, 0), knee: X });
      return pose(t, hanging(t), { R: front, L: trail });
    },
    scene({ cv, pose: P }) {
      ground(cv, -34, 86);
      if (deficit) block(cv, [6, step, 0], [44, step, 48]);
      for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { r: 6.5 });
    },
    readouts: deficit
      ? [{ label: 'Front hip', value: hip }, { label: 'Front knee', value: knee }]
      : [{ label: 'Front knee', value: knee }],
    steps: deficit
      ? cues(
          ['Lean and reach down', 'Lean slightly forward and lower until your back knee nearly touches the floor.', p => p.legs.L.knee, -6, 19],
          ['Drive through the heel', 'Push through your front heel to bring your back foot up onto the step again.', p => p.legs.R.toe, 14, -7],
          ['Step off the back', 'Stand on a step 5–10 cm high and take a long step back off it.', p => p.head, 17, -4],
        )
      : cues(
          ['Drop the back knee', 'Lower your back knee toward the floor. Your front shin stays close to upright.', p => p.legs.L.knee, -5, 17],
          ['Drive through the heel', 'Push through your front heel to stand up and bring your back foot home.', p => p.legs.R.toe, 14, -5],
          ['Long step back', 'Step straight back into a long lunge with your front foot flat. Do both legs for one set.', p => p.head, 17, -4],
        ),
    mistakes: deficit
      ? [
          { id: 'upright', label: 'Bolt upright', looks: 'Your chest stays vertical all the way down.', why: 'Your front hip bends less, so the glute gets less of the stretch the step gives you.', fix: 'Lean slightly forward from the hips, with your back flat.', focus: p => p.neck },
          { id: 'high', label: 'Stopping high', looks: 'Your back knee stays far off the floor.', why: 'You lose the extra depth, which is the whole reason for the step.', fix: 'Lower until your back knee nearly touches the floor.', focus: p => p.legs.L.knee },
        ]
      : [
          { id: 'short', label: 'Short step', looks: 'Your back foot lands close behind you and your front knee gets crowded.', why: 'Your knee slides far forward, so you lose the upright shin that makes this version easier on it.', fix: 'Step back far enough that your front shin stays close to upright.', focus: p => p.legs.L.ankle },
          { id: 'heel', label: 'Front heel lifting', looks: 'Your weight rolls onto your front toes and the heel comes up.', why: 'You lose balance, and the push goes through your toes instead of your whole leg.', fix: 'Sit back a little and keep your front heel down.', focus: p => p.legs.R.heel },
        ],
  });
}

export const reverseLunge = lungeBack(false);
export const deficitReverseLunge = lungeBack(true);

/* ---------- Dumbbell Step-Up ---------- */

const BOX = 46;

export const stepUp = lesson({
  id: 'step-up',
  views: [view('side', 'Side', orbit(24, 4))],
  words: { ecc: 'Lower', conc: 'Step up' },
  muscles: [{ m: 'quads', act: 0.84 }, { m: 'glutes', act: 0.74 }],
  pose(p, mode) {
    // The front foot stays on the box. The back foot leaves the floor as the
    // front leg takes over, clears the edge and lands beside it.
    const q = smooth(p);
    const shift = mode === 'edge' ? -20 : 0;
    const t = trunk({ hip: [mix(-29, 1 + shift, q ** 0.8), mix(90, BOX + 93, q), 0], lean: mix(26, 2, q), nod: mix(-10, 0, q) });
    const front = leg(t, 'R', { foot: [15 + shift, BOX, 11], ...footAngles('R', mode === 'edge' ? 8 : 0, 4), knee: [1, 0.1, 0.05] });
    const push = mode === 'push' ? 1 - sstep(0.12, 0.4, p) : 0;
    const over = sstep(0.38, 1, p);
    const pitch = 34 * push + 26 * Math.sin(Math.PI * sstep(0.05, 1, p));
    const y = BOX * sstep(0.04, 0.72, p) + 9 * Math.sin(Math.PI * sstep(0.3, 1, p)) + 6.5 * Math.sin(Math.max(0, pitch) * DEG);
    const trail = leg(t, 'L', { foot: [mix(-34, 15 + shift, over), y, -11], ...footAngles('L', pitch, 4), knee: X });
    return pose(t, hanging(t), { R: front, L: trail });
  },
  scene({ cv, pose: P }) {
    ground(cv, -4, 78);
    block(cv, [11, BOX, 0], [46, BOX, 46]);
    for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { r: 6.5 });
  },
  readouts: [{ label: 'Working knee', value: knee }],
  steps: cues(
    ['Whole foot on the box', 'Use a box about knee height and put your whole foot on it, heel included.', p => p.legs.R.toe, 13, -9],
    ['Stand up on one leg', 'Drive through the foot on the box to stand up. Don’t push off your back leg.', p => p.head, 17, -4],
    ['Lower slowly', 'Let the working leg lower you until your back foot touches the floor. Both legs make one set.', p => p.legs.L.heel, -14, -4],
  ),
  mistakes: [
    { id: 'push', label: 'Pushing off the back leg', looks: 'Your back heel pops up as that leg springs you onto the box.', why: 'The back leg does part of the lift, so the leg on the box gets an easier set.', fix: 'Keep your weight over the front foot and let the back foot just leave the floor.', focus: p => p.legs.L.heel },
    { id: 'edge', label: 'Heel off the box', looks: 'Only the front of your foot is on the box and your heel hangs off.', why: 'You push from your toes and it’s easy to slip.', fix: 'Slide your whole foot onto the box before you step up.', focus: p => p.legs.R.heel },
  ],
});
