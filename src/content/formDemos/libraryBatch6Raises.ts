import { arms, stance, SIDES, sign, trunk, pose, type Pose } from '@/lib/formDemo/body';
import { cableLine, column, dumbbell, handle, post, rope } from '@/lib/formDemo/kit';
import { add, angleBetween, madd, mix, neg, norm, rot, sub } from '@/lib/formDemo/math';
import { armDirs, dirAt } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { movement, middle, hand, joint, shoulder, both } from './libraryMotion';

const lift = (p: Pose) => angleBetween(sub(joint(p), p.shoulder.R), neg(Y));

export const cableFrontRaise = movement({
  id: 'cable-front-raise', camera: [25], work: ['frontDelt', 'upperChest'],
  action: 'Raise',
  read: ['Arm lift', lift],
  steps: [
    'Face away from the pulley with the rope between your legs.',
    'Keep both arms long and lift the rope to eye level.',
    'Lower the ends slowly toward your thighs.',
  ],
  fault: [joint, 'Curling up', 'The elbows bend on the lift.', 'The rope comes in close and shortens the lever.', 'Keep the elbow angle steady.'],
  second: ['rock', shoulder, 'Leaning back', 'The chest tips back as the rope rises.', 'Torso swing starts the raise.', 'Brace and lift the rope with the shoulders.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 92, 0], lean: mode === 'rock' ? -20 * p : 0 });
    const a = -71 + 88 * p;
    return both(t, s => armDirs(t, s, dirAt(a - (mode === 'fault' ? 40 * p : 0), -0.17 * sign(s)), dirAt(a + 5)));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    const pulley = column(cv, -80, 0, 9, X, 122);
    const clip = madd(middle(P), norm(sub(pulley, middle(P))), 24);
    rope(cv, clip, SIDES.map(s => P.arms[s].h));
    cableLine(cv, pulley, clip);
  },
});

export const leanAwayLateralRaise = movement({
  id: 'lean-away-lateral-raise', camera: [79], work: ['sideDelt'],
  action: 'Raise',
  side: 'R', read: ['Arm lift', lift],
  steps: [
    'Hold the post and lean away with your feet near its base.',
    'Lift the dumbbell out until your elbow reaches shoulder height.',
    'Keep the lean as you lower. Repeat on the other side.',
  ],
  fault: [joint, 'Overlifting', 'The elbow rises above the shoulder.', 'The shoulder hikes toward the ear.', 'Stop with the elbow level with the shoulder.'],
  second: ['bend', hand, 'Folding the arm', 'The hand drops well below the elbow.', 'Bending the elbow shortens the lever.', 'Reach out with a steady, soft elbow.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 87, 26], bend: 17, elev: { R: mode === 'fault' ? 7 * p : 0 } });
    const a = 6 + (mode === 'fault' ? 110 : 84) * p;
    return pose(t, arms(t, armDirs(t, 'R', rot(neg(Y), X, -a), add(rot(neg(Y), X, -a + (mode === 'bend' ? 43 * p : 0)), [0.24, 0, 0])),
      { hand: [5, 151, -26], elbow: [0, -1, -1] }), stance(t, 14, 9, 0));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    post(cv, [5, 0, -26], [5, 181, -26]);
    dumbbell(cv, hand(P), X);
  },
});

export const cableYRaise = movement({
  id: 'cable-y-raise', camera: [78], work: ['sideDelt', 'rearDelt', 'midBack'],
  action: 'Open',
  read: ['Arm lift', lift],
  steps: [
    'Cross the low cables and start with hands crossed ahead of your hips.',
    'Sweep up and out into a Y with thumbs up and elbows soft.',
    'Bring the hands back across each other under control.',
  ],
  fault: [hand, 'Stopping low', 'The hands stop below shoulder height.', 'The upward part of the Y disappears.', 'Use lighter resistance and finish just above shoulder level.'],
  second: ['uncross', hand, 'Stopping apart', 'The hands stay outside the hips on the return.', 'The shoulders miss the bottom of the sweep.', 'Bring the handles across one another in front.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0] });
    return both(t, s => {
      const a = mix(mode === 'uncross' ? 10 : -22, mode === 'fault' ? 65 : 108, p);
      const d = rot(neg(Y), X, -a * sign(s));
      return armDirs(t, s, add(d, [s === 'R' ? 0.36 : 0.22, 0, 0]), add(d, [s === 'R' ? 0.46 : 0.32, 0, 0]));
    });
  },
  scene({ cv, pose: P }) {
    ground(cv);
    for (const s of SIDES) {
      cableLine(cv, column(cv, 38, -99 * sign(s), 8, Y, 140), P.arms[s].h);
      handle(cv, P.arms[s].h, X);
    }
  },
});

export const cableUprightRow = movement({
  id: 'cable-upright-row', camera: [61], work: ['sideDelt', 'upperTraps'],
  action: 'Pull',
  steps: [
    'Stand facing a low pulley and take a shoulder-width overhand grip.',
    'Lead with the elbows and stop at shoulder level with wrists below them.',
    'Lower the bar close to your body until the arms straighten.',
  ],
  fault: [joint, 'High pull', 'The elbows climb past shoulder level.', 'The shrug carries the bar past the target.', 'Finish with upper arms level.'],
  second: ['away', hand, 'Bar swings out', 'The bar travels away from the chest.', 'The arms reach forward instead of leading with the elbows.', 'Bring the bar up close with elbows wide.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0] });
    return both(t, s => ({
      hand: [16 + (mode === 'away' ? 26 * p : 0), mix(83, mode === 'fault' ? 145 : 131, p), 21 * sign(s)],
      elbow: [0, 0.35, sign(s)], palm: neg(Y),
    }));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    handle(cv, middle(P), Z, 32);
    cableLine(cv, column(cv, 55, 0, 7, Y, 120), middle(P));
  },
});

export const cableShrug = movement({
  id: 'cable-shrug', camera: [53], work: ['upperTraps'],
  action: 'Shrug',
  read: ['Shoulder rise', p => p.elev.R + 3, 'cm'],
  steps: [
    'Stand between low pulleys with a handle in each hand.',
    'Raise the shoulders up and slightly back. Hold with long arms.',
    'Let both shoulders sink to the full stretch.',
  ],
  fault: [hand, 'Arm pull', 'The elbows bend as the handles rise.', 'The arms take over the shrug.', 'Leave the elbows long and move the shoulders.'],
  second: ['uneven', shoulder, 'Uneven shrug', 'The right shoulder stays low.', 'One side does most of the lift.', 'Raise both shoulders together and pause level.'],
  pose(p, mode) {
    const t = trunk({ hip: [0, 93, 0], elev: { R: -3 + (mode === 'uneven' ? 2 : 11) * p, L: -3 + 11 * p }, protract: -2 * p });
    return both(t, s => armDirs(t, s, dirAt(-94, 0.19 * sign(s)), dirAt(-86 + (mode === 'fault' ? 52 * p : 0), 0.2 * sign(s))));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    for (const s of SIDES) {
      handle(cv, P.arms[s].h, X);
      cableLine(cv, column(cv, 0, 70 * sign(s), 9, Y, 122), P.arms[s].h);
    }
  },
});
