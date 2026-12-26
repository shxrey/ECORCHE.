import { stance, SIDES, sign, trunk } from '@/lib/formDemo/body';
import { type Ctx } from '@/lib/formDemo/demo';
import { benchPad, dumbbell, post } from '@/lib/formDemo/kit';
import { add, angleBetween, mix, mul, neg, norm, sub } from '@/lib/formDemo/math';
import { armDirs, dirAt, toward } from './limbs';
import { ground, elbow, X, Y, Z } from './libraryBatch5Guide';
import { movement, hand, joint, shoulder, both } from './libraryMotion';

function prone(kind: 'row' | 'shrug' | 't' | 'y') {
  return (p: number, mode: string) => {
    const shrug = kind === 'shrug';
    const t = trunk({ hip: [0, 73, 0], lean: 55, nod: -9, elev: mode === 'hike' ? 10 * p : 0,
      protract: mix(5, mode === 'hike' ? 3 : -5, p) });
    return both(t, s => {
      const out = mul(Z, sign(s));
      const target = mode === 'sweep' ? sub(out, t.thorax.u)
        : kind === 'y' && mode !== 'wide' ? add(out, t.thorax.u) : out;
      const row = kind === 'row';
      const bent = mode === 'fault';
      const end = row && bent ? neg(t.thorax.u) : shrug ? (bent ? neg(X) : neg(Y)) : target;
      const upper = toward([0, -1, 0.15 * sign(s)], end, mode === 'low' ? 0.58 * p : p);
      const lower = row || bent || shrug ? dirAt(-84, 0.09 * sign(s)) : norm(add(upper, [0.12, 0, 0]));
      return armDirs(t, s, upper, lower);
    }, stance(t, -30, 23));
  };
}

function support({ cv, pose: P }: Ctx) {
  ground(cv);
  benchPad(cv, [24, 76, 0], dirAt(35), dirAt(125), 65, 26);
  post(cv, [27, 0, 0], [27, 76, 0]);
  post(cv, [4, 2, 0], [51, 2, 0]);
  for (const s of SIDES) dumbbell(cv, P.arms[s].h, X, { half: 10, r: 5 });
}

export const rearDeltRow = movement({
  id: 'rear-delt-row', camera: [-55], work: ['rearDelt', 'midBack'],
  action: 'Row',
  steps: [
    'Lie chest down with the bells under your shoulders.',
    'Pull the elbows wide until the upper arms form a T across your back.',
    'Keep your chest down as you reach toward the floor.',
  ],
  fault: [joint, 'Tucked row', 'The elbows travel toward the hips.', 'The pull shifts away from the rear delts.', 'Lead out to the sides at shoulder level.'],
  second: ['low', joint, 'Low elbows', 'The elbows stop below the back.', 'The rear delts miss the end of the row.', 'Draw both elbows up to the plane of your back.'],
  pose: prone('row'),
  scene: support,
});

export const kelsoShrug = movement({
  id: 'kelso-shrug', camera: [-38], work: ['midBack', 'upperTraps'],
  action: 'Squeeze', returnWord: 'Release',
  read: ['Elbow angle', elbow],
  steps: [
    'Let your shoulder blades spread with both weights hanging free.',
    'Draw the blades together without curling the weights.',
    'Let the shoulders reach forward again while the chest stays down.',
  ],
  fault: [joint, 'Rowing', 'The elbows pull behind the ribs.', 'Arm motion hides the shoulder-blade movement.', 'Keep both arms hanging straight down.'],
  second: ['hike', shoulder, 'Shrugging upward', 'The shoulders crowd the ears.', 'The blades rise instead of sliding together.', 'Keep the neck long and draw the blades back.'],
  pose: prone('shrug'),
  scene: support,
});

export const proneTRaise = movement({
  id: 'prone-t-raise', camera: [-62], work: ['rearDelt', 'midBack'],
  action: 'Raise',
  read: ['Arm lift', p => angleBetween(sub(joint(p), p.shoulder.R), neg(Y))],
  steps: [
    'Rest your chest on the incline and let the arms hang.',
    'Spread the arms into a T with thumbs up and elbows long.',
    'Control the arc back down to hanging arms.',
  ],
  fault: [hand, 'Rowing the weights', 'The elbows bend sharply.', 'The hands stop reaching away from the body.', 'Use lighter bells and reach long.'],
  second: ['sweep', hand, 'Sweeping back', 'The bells drift toward the hips.', 'The arms form a low V instead of a T.', 'Reach sideways in line with the shoulders.'],
  pose: prone('t'),
  scene: support,
});

export const proneYRaise = movement({
  id: 'prone-y-raise', camera: [-62], work: ['midBack', 'upperTraps', 'rearDelt'],
  action: 'Raise',
  read: ['Arm lift', p => angleBetween(sub(joint(p), p.shoulder.R), neg(Y))],
  steps: [
    'Rest your chest on the incline and let the arms hang.',
    'Reach diagonally overhead, thumbs up, making a Y in line with the torso.',
    'Control the arc back down to hanging arms.',
  ],
  fault: [hand, 'Rowing the weights', 'The elbows bend sharply.', 'The hands stop reaching away from the body.', 'Use lighter bells and reach long.'],
  second: ['wide', hand, 'Arms too wide', 'The arms finish straight out to the sides.', 'The overhead reach is lost.', 'Aim diagonally past the ears to form a Y.'],
  pose: prone('y'),
  scene: support,
});
