import { Group } from 'three';
import { BODY, SIDES, type Pose } from '../../body';
import { add, dist, dot, madd, mix3, rot, solve, sub, type V3 } from '../../math';
import type { Lift3D } from '../lift';
import { at, backrest, footplate, hipOpen, kneeOf, loaded, pad, refoot, riding, slab, toesOn } from './machines';
import { atHead, atHip, atKnee, both, lowBack } from './parts';
import { foot } from './benches';
import { holding, OVER } from './cables';

/** Leg presses: a sled on sloping rails, pressed from a seat that leans back. */

const Z: V3 = [0, 0, 1];
const HIP: V3 = [0, 50, 0];

interface Sled {
  /** the rails' slope, degrees, and how far out each is */
  slope: number;
  wide: number;
  /** how far below the line the feet travel the rails are, and where they start and end along it */
  under: number;
  rails: [number, number];
  /** the plate: how far it leans past square to the rails (away from the lifter), and how far it reaches below and above the balls of the feet */
  tilt: number;
  plate: [number, number];
  /** its weight plates */
  load: { r: number; count: number };
  /** how the hands hold the machine: an upright handle beside the seat, or one out to the side */
  handle: 'upright' | 'across';
}

/** where the feet press: the middle of the sled's plate, between them (or under the one that works) */
const press = (P: Pose, one: boolean): V3 => (one ? P.legs.R.ball : mix3(P.legs.R.ball, P.legs.L.ball, 0.5));

function sled(spec: Sled, one = false): Pick<Lift3D, 'build' | 'solid' | 'frame' | 'wide'> {
  const along = rot([1, 0, 0], Z, spec.slope);
  const across = rot([0, 1, 0], Z, spec.slope);
  const on = (t: number, up: number, z = 0): V3 => at(madd(madd(HIP, along, t), across, up), z);
  const [from, to] = spec.rails;
  const RAIL = spec.wide;
  return {
    build(kit, set, start) {
      const still = new Group();
      const { u, f } = start.thorax;
      const back = backrest(kit, still, start, -3, 76, 34);
      // the seat, square to the back pad
      const seat = madd(madd(HIP, u, -10.6), f, 7);
      pad(kit, still, seat, u, 36, 36);
      const under = madd(seat, u, -9.5);
      kit.beam([under[0], 3, 0], under, 7, 7, kit.frame, still);
      const brace = back(58, 11);
      kit.beam([brace[0] - 4, 3, 0], brace, 6, 6, kit.frame, still);
      // the rails, up from the floor behind the plate, tied to the seat
      const [low, high] = [on(from, spec.under), on(to, spec.under)];
      const rear = brace[0] - 8;
      kit.beam([rear, 3, 0], [high[0], 3, 0], 7, 6, kit.frame, still);
      foot(kit, still, rear, 58);
      for (const x of [low[0], high[0]]) foot(kit, still, x, 2 * RAIL + 10);
      for (const k of [-1, 1]) {
        kit.rod(at(low, k * RAIL), at(high, k * RAIL), 1.9, kit.steel, still, 20);
        for (const end of [low, high]) kit.beam([end[0], 3, k * RAIL], at(madd(end, across, -1), k * RAIL), 5, 5, kit.frame, still);
      }
      kit.beam(at(high, -RAIL), at(high, RAIL), 5, 5, kit.frame, still);
      if (one) {
        // where the other foot rests
        const { ball, dir } = start.legs.L;
        const rest = madd(ball, dir, -6);
        slab(kit, still, rest, [0, 1, 0], [32, 3, 16]);
        slab(kit, still, add(rest, [0, 0.1, 0]), [0, 1, 0], [29, 0.6, 13], kit.rubber);
        kit.beam([rest[0], 3, 0], [rest[0], 3, rest[2]], 6, 4, kit.frame, still);
      }
      // a handle each side of the seat
      const { R } = start.arms;
      for (const k of [-1, 1]) {
        const h = at(R.h, k * R.h[2]);
        const root = at(madd(seat, u, -9.5), k * 13);
        if (spec.handle === 'upright') {
          kit.beam(root, add(h, [0, -10, 0]), 3.4, 3.4, kit.frame, still);
          kit.rod(add(h, [0, -10, 0]), add(h, [0, 8, 0]), 1.6, kit.rubber, still);
        } else {
          kit.beam(root, add(h, [0, 0, -k * 7]), 3.4, 3.4, kit.frame, still);
          kit.rod(add(h, [0, 0, -k * 8]), add(h, [0, 0, k * 7]), 1.6, kit.rubber, still);
          kit.ball(add(h, [0, 0, k * 7]), 1.9, kit.rubber, still);
        }
      }
      set.add(still);
      kit.weld(still, false);

      // the sled: its plate, on struts from the runners, and the weights on their pegs
      const { g, move } = riding(set, start, (P) => [at(press(P, one), 0), along]);
      const face = rot(along, Z, 180 - spec.tilt);
      const up = rot(face, Z, -90);
      const mid = at(press(start, one), 0);
      const [lo, hi] = spec.plate;
      const plate = madd(mid, up, (hi - lo) / 2);
      footplate(kit, g, plate, face, hi + lo, one ? 50 : 60);
      const t = dot(sub(mid, HIP), along) + 15;
      const run = on(t, spec.under);
      const behind = (h: number) => madd(madd(mid, up, h), face, -4);
      kit.beam(at(run, -RAIL), at(run, RAIL), 5, 5, kit.frame, g);
      for (const k of [-1, 1]) {
        kit.beam(on(t - 9, spec.under, k * RAIL), on(t + 9, spec.under, k * RAIL), 6.4, 6.4, kit.iron, g);
        kit.beam(at(run, k * 20), at(behind(1.5 - lo), k * 20), 5, 5, kit.frame, g);
        kit.beam(at(madd(run, along, 5), k * 20), at(behind(hi - 9), k * 20), 5, 5, kit.frame, g);
      }
      loaded(kit, g, on(t + 3, spec.under + 12), RAIL + 8, { ...spec.load, from: 20 });
      kit.weld(g);
      return { update: move };
    },
    solid: [
      [on(from + 14, spec.under), 14, 0.8],
      [on(to - 12, spec.under), 14, 0.8],
    ],
    // the plate at the far end of the press, and the weights where there's room
    frame: [on(94, spec.plate[1], 0)],
    wide: [on(128, spec.under + 12, 44)],
  };
}

/**
 * The feet on a plate that tilts away: each ball `up` cm across the plate from
 * the line up from the hip, as far along the rails as keeps the knee bent as
 * the drawing has it. (There the ankle has to fold further than an ankle goes.)
 */
function tilted(P: Pose, { slope, tilt }: Pick<Sled, 'slope' | 'tilt'>, up: number, sides = SIDES): Pose {
  const along = rot([1, 0, 0], Z, slope);
  const across = rot([0, 1, 0], Z, slope);
  return refoot(P, (L, s) => {
    if (!sides.includes(s)) return null;
    const dir = rot(L.dir, Z, -tilt);
    const sole = rot(L.up, Z, -tilt);
    const far = dist(L.hip, L.ankle);
    const ankle = (t: number): V3 => {
      const ball = madd(madd(at(L.hip, L.ball[2]), along, t), across, up);
      return madd(madd(ball, dir, -BODY.ballAhead), sole, BODY.ankleUp);
    };
    return { ankle: ankle(solve((t) => dist(L.hip, ankle(t)) - far, 20, 110)), dir, up: sole };
  });
}

const ball = (P: Pose, s: 'R' | 'L'): V3 => P.legs[s].ball;
const SIDE = { yaw: 6, pitch: 5 };

/* ---------- leg press ---------- */

const PRESS: Sled = { slope: 45, wide: 32, under: -30, rails: [26, 142], tilt: 20, plate: [28, 30], load: { r: 22.5, count: 2 }, handle: 'upright' };
const legPress: Lift3D = {
  ...sled(PRESS),
  // (the feet low enough for the hips to stay down on the seat at the bottom, as the number says; too low, and the heels lift)
  hold: (P, { mode }) => tilted(P, PRESS, mode === 'heels' ? -2 : 3),
  grip: { bar: [0, 1, 0] },
  open: { yaw: 16, pitch: 8 },
  travel: ball,
  arcs: [kneeOf, hipOpen],
  marks: [atHead, atKnee, atHip, (P, _l, _h, s) => P.legs[s].toe],
  faults: {
    butt: { at: (P) => [lowBack(P)], r: 13, arc: 'hip', view: SIDE },
    half: { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'knee', view: SIDE },
    lockout: { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'knee', view: SIDE },
    heels: { at: (P) => both((s) => P.legs[s].heel), r: 8, view: SIDE },
  },
};

/* ---------- single-leg press, and the calf raise on the same sled ---------- */

const LOW = { slope: 35, wide: 37, under: -27, rails: [24, 132], load: { r: 19, count: 1 }, handle: 'across' } satisfies Partial<Sled>;
const ONE: Sled = { ...LOW, tilt: 22, plate: [18, 26] };
const sides = holding(OVER);
const singleLeg: Lift3D = {
  ...sled(ONE, true),
  hold: (P) => sides.palms(tilted(P, ONE, 14, ['R'])),
  grip: sides.grip,
  one: 'R',
  lit: 'R',
  open: { yaw: 16, pitch: 8 },
  travel: ball,
  arcs: [kneeOf],
  marks: [(P) => P.legs.L.ankle, atKnee, atHip],
  faults: {
    short: { at: (P) => [P.legs.R.knee], r: 10, arc: 'knee', view: SIDE },
    lock: { at: (P) => [P.legs.R.knee], r: 10, arc: 'knee', view: SIDE },
  },
};

const EDGE: Sled = { ...LOW, tilt: 0, plate: [3, 38] };
const calfRaise: Lift3D = {
  ...sled(EDGE),
  hold: (P) => sides.palms(toesOn(P, rot([0, 1, 0], Z, EDGE.slope))),
  grip: sides.grip,
  open: { yaw: 16, pitch: 8 },
  travel: (P, s) => P.legs[s].heel,
  arcs: [
    { id: 'ankle', label: 'Ankle', at: (P, s) => [P.legs[s].knee, P.legs[s].ankle, P.legs[s].ball], r: 11, tag: (P, s) => madd(P.legs[s].ankle, P.legs[s].ant, 18) },
    kneeOf,
  ],
  marks: [(P, _l, _h, s) => madd(P.legs[s].toe, rot([0, 1, 0], Z, EDGE.slope), 10), atKnee, (P, _l, _h, s) => madd(P.legs[s].heel, P.legs[s].up, -5)],
  faults: {
    short: { at: (P) => both((s) => P.legs[s].heel), r: 8, arc: 'ankle', view: SIDE },
    knees: { at: (P) => both((s) => P.legs[s].knee), r: 10, arc: 'knee', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'leg-press': legPress,
  'single-leg-press': singleLeg,
  'leg-press-calf-raise': calfRaise,
};
