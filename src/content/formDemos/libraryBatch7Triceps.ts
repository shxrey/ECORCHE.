import { handOnHip, legs, SIDES, sign, stance, trunk, type Side } from '@/lib/formDemo/body';
import { ball, disc, path } from '@/lib/formDemo/draw';
import { barbell, benchPad, cableLine, column, handle, post, rod } from '@/lib/formDemo/kit';
import { madd, mix, mul, neg } from '@/lib/formDemo/math';
import { armDirs, dirAt, legDirs } from './limbs';
import { ground, X, Y, Z } from './libraryBatch5Guide';
import { both, center, hand, joint, lift, shoulder } from './libraryBatch7Guide';
import { carried } from './redraw';

export const tricepsDip = lift({
  id: 'triceps-dip', angle: -28, offsets: [[20, 14], [13, -18], [-39, -9]], words: { ecc: 'Lower', conc: 'Press' },
  muscles: [{ m: 'triceps', act: 0.92 }],
  instructions: [
    'Support yourself between the bars, torso upright and elbows pointing back.',
    'Press to straight arms with your elbows close to your sides.',
    'Lower until your upper arms are about parallel to the floor.',
  ],
  mistakes: [
    ['dive', shoulder, 'Diving forward', 'The shoulders dive ahead of the hands.', 'The chest takes more of the press.', 'Keep the torso tall on the descent.'],
    ['short', shoulder, 'Shallow dip', 'The shoulders stop well above the elbows.', 'The dip skips the lower part of the press.', 'Descend under control toward level upper arms.'],
  ],
  pose(p, mode) {
    const q = mode === 'short' ? mix(0.42, 1, p) : p;
    const dive = mode === 'dive' ? 35 * (1 - p) : 0;
    const t = trunk({ hip: [17 * (1 - q) - dive * 0.36, 86 + 30.25 * q, 0], lean: 3 + dive });
    const leg = (s: Side) => legDirs(t, s, dirAt(-83), dirAt(-147));
    return both(t, s => ({
      hand: [0, 104, 26 * sign(s)], elbow: [-1, 0, 0.1 * sign(s)], palm: mul(Z, -sign(s)),
    }), legs(t, leg('R'), leg('L')));
  },
  // on higher bars, so the toes clear the floor
  redraw: (P) => carried(P, [0, 8, 0], true),
  scene({ cv }) {
    ground(cv);
    for (const k of [-1, 1]) {
      post(cv, [30, 0, 26 * k], [30, 112, 26 * k]);
      rod(cv, [-24, 112, 26 * k], [32, 112, 26 * k], 2);
    }
  },
});

export const machineDip = lift({
  id: 'machine-dip', angle: -38, offsets: [[26, 9], [16, -14], [-32, 8]], words: { ecc: 'Return', conc: 'Press down' },
  muscles: [{ m: 'triceps', act: 0.92 }],
  instructions: [
    'Sit tall with the handles beside your hips and elbows tucked back.',
    'Press the handles straight down until your arms are long.',
    'Let the handles rise until the elbows bend to about a right angle.',
  ],
  mistakes: [
    ['flare', joint, 'Elbows wide', 'The elbows point out to the sides.', 'The upper arms lose their tucked path.', 'Point the elbows behind the seat.'],
    ['short', hand, 'Bent finish', 'The handles stop beside the waist.', 'The elbows stay bent through the press.', 'Finish pushing down before letting the handles rise.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 56, 0] });
    return both(t, s => ({
      hand: [5, mix(63, mode === 'short' ? 56 : 44.1, p), 27 * sign(s)],
      elbow: [-1, 0, sign(s) * (mode === 'flare' ? 2 : 0.1)], palm: mul(Z, -sign(s)),
    }), stance(t, 60, 21));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    benchPad(cv, [0, 46, 0], X, Y, 37);
    post(cv, [0, 0, 0], [0, 41, 0]);
    for (const s of SIDES) {
      const z = 27 * sign(s);
      const h = P.arms[s].h;
      post(cv, [28, 0, z], [28, 75, z]);
      rod(cv, madd(h, X, -10), [28, h[1], z], 2);
    }
  },
});

export const frenchPress = lift({
  id: 'ez-bar-french-press', angle: 47, offsets: [[-9, -22], [50, 1], [58, -7]], words: { ecc: 'Lower', conc: 'Extend' },
  muscles: [{ m: 'tricepsLong', act: 0.94 }, { m: 'triceps', act: 0.75 }],
  instructions: [
    'Sit tall with hands on the inner bends of an EZ bar overhead.',
    'Straighten the elbows, keeping the upper arms pointed up.',
    'Bend only the elbows to lower the bar behind the head until you feel the stretch.',
  ],
  mistakes: [
    ['flare', joint, 'Elbows flare', 'The elbows spread as the bar descends.', 'The upper arms shift instead of staying fixed.', 'Keep the elbows pointing up.'],
    ['short', hand, 'High return', 'The bar barely clears the crown.', 'The triceps miss the deep bend.', 'Let the bar travel farther behind the head.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 54, 0] });
    const flare = mode === 'flare' ? 0.6 * (1 - p) : 0;
    return both(t, s => {
      const upper = dirAt(99, sign(s) * flare);
      // Keep the two hands on the same inner bends, even when the elbows flare.
      const z = (-4 * sign(s) - 30 * upper[2]) / 32;
      const lower = dirAt(mix(mode === 'short' ? 164 : 221, 104, p), z / Math.sqrt(1 - z * z));
      return armDirs(t, s, upper, lower, { crease: neg(X) });
    }, stance(t, 58, 22));
  },
  scene({ cv, pose: P }) {
    ground(cv);
    benchPad(cv, [0, 44, 0], X, Y, 34);
    post(cv, [0, 0, 0], [0, 39, 0]);
    const c = center(P);
    handle(cv, madd(c, X, 3), Z, 7);
    for (const k of [-1, 1]) {
      const point = (z: number, x = 0) => madd(madd(c, Z, k * z), X, x);
      rod(cv, point(7, 3), point(21, -3));
      rod(cv, point(21, -3), point(30));
      rod(cv, point(30), point(54), 2);
      cv.push(cv.depth(point(44)), path('fd-plate', disc(cv, point(44), Z, 10, 4)));
    }
  },
});

export const jmPress = lift({
  id: 'jm-press', angle: 14, offsets: [[-10, -21], [-2, 22], [24, -12]], words: { ecc: 'Lower', conc: 'Press' },
  muscles: [{ m: 'triceps', act: 0.92 }, { m: 'tricepsLong', act: 0.76 }],
  instructions: [
    'Start light on a flat bench with the bar over your chest and hands close.',
    'Press the bar back over the chest along the same path.',
    'Bend the elbows forward and tip the forearms toward the face to bring the bar toward the chin.',
  ],
  mistakes: [
    ['chest', hand, 'Bench press path', 'The bar heads to the chest.', 'The forearms stay upright and the press loses its elbow bend.', 'Tip the forearms toward the chin.'],
    ['short', hand, 'High reversal', 'The bar turns around far above the chin.', 'The elbows barely bend.', 'Lighten the bar and let the elbows fold forward.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [0, 54, 0], lean: -90 });
    const q = mode === 'short' ? mix(0.43, 1, p) : p;
    return both(t, s => armDirs(t, s, dirAt(mix(mode === 'chest' ? -23 : 2, 75, q), 0.16 * sign(s)),
      dirAt(mix(mode === 'chest' ? 94 : 141, 82, q), -0.1 * sign(s)), { palm: X }), stance(t, 56, 31));
  },
  scene({ cv, pose: P }) {
    ground(cv, -10, 86);
    benchPad(cv, [-33, 44, 0], X, Y, 114);
    for (const x of [-74, 7]) post(cv, [x, 0, 0], [x, 39, 0]);
    barbell(cv, center(P), Z, { half: 70, sleeve: 48, plates: [[54, 7, 4]] });
  },
});

export const cableKickback = lift({
  id: 'cable-kickback', angle: -21, offsets: [[-32, 15], [25, 0], [-12, -26]], words: { ecc: 'Return', conc: 'Extend' },
  muscles: [{ m: 'triceps', act: 0.95, side: 'R' }],
  instructions: [
    'Hold the ball of a low cable and hinge with the working upper arm against your side.',
    'Straighten the arm behind you without moving the elbow.',
    'Return to a right angle at the elbow. Repeat on the other side.',
  ],
  mistakes: [
    ['drop', joint, 'Elbow drops', 'The elbow swings below the ribs on the return.', 'The shoulder swings the hand back on the next rep.', 'Keep the upper arm in line with the torso.'],
    ['short', hand, 'Stopping bent', 'The hand stops below the hip.', 'The elbow misses full extension.', 'Use a lighter load and finish with a straight arm.'],
  ],
  pose(p, mode) {
    const t = trunk({ hip: [-18, 82, 0], lean: 66, nod: -20 });
    const a = -156 + (mode === 'drop' ? 51 * (1 - p) : 0);
    return both(t, s => s === 'L' ? handOnHip(t, s) :
      armDirs(t, s, dirAt(a, 0.19), dirAt(a + 90 - (mode === 'short' ? 42 : 86) * p, 0.11), { palm: neg(Z) }));
  },
  scene({ cv, pose: P }) {
    ground(cv, 20, 86);
    cableLine(cv, column(cv, 93, 31, 8, neg(X), 119), hand(P));
    cv.push(cv.depth(hand(P)) - 1, path('fd-eq', ball(cv, hand(P), 4)));
  },
});

function pushdown(reverse: boolean) {
  return lift({
    id: reverse ? 'reverse-grip-pushdown' : 'pushdown-v-bar', angle: -22, offsets: [[18, 13], [18, -12], [-28, -3]],
    words: { ecc: 'Return', conc: 'Push down' },
    muscles: [{ m: 'triceps', act: 0.94 }],
    instructions: [
      reverse ? 'Grip the high straight bar underhand. Keep wrists straight and elbows at your sides.' :
        'Hold both sides of a V-bar from a high pulley with elbows by your ribs.',
      'Push down until your arms are straight and squeeze the triceps.',
      reverse ? 'Return slowly without letting your elbows slide forward.' :
        'Let the forearms rise to just above parallel without moving your elbows.',
    ],
    mistakes: [
      ['drift', joint, 'Elbows forward', 'The elbows follow the bar on the return.', 'The shoulders help drive the next press.', 'Keep the elbows beside your ribs.'],
      ['short', hand, 'Half press', 'The bar stops at the waist.', 'The elbows never straighten.', 'Push the bar all the way down before returning.'],
    ],
    pose(p, mode) {
      const t = trunk({ hip: [0, 92, 0], lean: 9 });
      const a = -84 + (mode === 'drift' ? 36 * (1 - p) : 0);
      const b = mix(14, mode === 'short' ? -36 : -81, p);
      return both(t, s => armDirs(t, s, dirAt(a), dirAt(b, reverse ? 0 : -0.13 * sign(s)),
        { palm: reverse ? dirAt(b + 90) : mul(Z, -sign(s)) }));
    },
    scene({ cv, pose: P }) {
      ground(cv, 10, 76);
      const clip = madd(center(P), Y, reverse ? 0 : 10);
      cableLine(cv, column(cv, 73, 0, 188, neg(X), 198), clip);
      if (reverse) handle(cv, clip, Z, 27);
      else for (const s of SIDES) rod(cv, clip, madd(P.arms[s].h, [0, -0.72, sign(s)], 4), 2);
    },
  });
}

export const vBarPushdown = pushdown(false);
export const reverseGripPushdown = pushdown(true);
