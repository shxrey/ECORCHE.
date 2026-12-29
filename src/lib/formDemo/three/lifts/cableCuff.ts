import { Group } from 'three';
import type { Leg, Pose, Side } from '../../body';
import { across, add, dist, madd, norm, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { column, leaves, pull, standing, type Column } from './cables';
import { shift } from './clear';
import { atHip, hipTag, knee, kneeTag } from './parts';

/** One leg on a cable, a cuff round its ankle, the hands holding the machine. The other leg stands. */

/** the cuff's radius, and how far up the shin from the ankle its middle is, cm */
const CUFF = 5.4;
const CUFF_UP = 6;
/** A cuff on the right ankle, on a column's cable. */
function onCuff({ column: spec, on }: { column: Column; on?: (kit: Kit, g: Group, start: Pose) => void }) {
  /** the middle of the cuff, up the shin, and which way that is */
  const round = (P: Pose): { at: V3; shin: V3 } => {
    const { knee, ankle } = P.legs.R;
    const shin = norm(sub(knee, ankle));
    return { at: madd(ankle, shin, CUFF_UP), shin };
  };
  return {
    build(kit, set, start) {
      const g = new Group();
      on?.(kit, g, start);
      const raise = column(kit, g, spec);
      set.add(g);
      kit.weld(g, false);
      const cuff = kit.cuff(CUFF);
      set.add(cuff);
      const run = kit.cableLine(set);
      /** the ring's own middle: on the side of the shin the cable pulls from */
      const ring = (P: Pose): V3 => {
        const { at, shin } = round(P);
        return madd(at, norm(across(pull(spec, at), shin)), CUFF + 1.2);
      };
      const long = (P: Pose) => dist(ring(P), leaves(spec, ring(P)));
      const rest = long(start);
      return {
        update(P) {
          const { at, shin } = round(P);
          lay(cuff, at, shin, sub(at, ring(P)));
          run(madd(ring(P), pull(spec, ring(P)), 1.2), leaves(spec, ring(P)));
          raise(Math.max(0, long(P) - rest));
        },
      };
    },
    solid: standing(spec),
  } satisfies Partial<Lift3D>;
}

const SIDE = { yaw: 8, pitch: 5 };
const ankle = (P: Pose): V3 => P.legs.R.ankle;
const beyond = (P: Pose): V3 => add(ankle(P), [0, 0, 11]);
const UPRIGHT: Lift3D['grip'] = { bar: [0, 1, 0] };

/** Grips to hold, upright in the hands, on arms that reach out from the machine at `x`. */
const grips = (kit: Kit, g: Group, P: Pose, x: number) => {
  for (const s of ['R', 'L'] as Side[]) {
    const [hx, hy, hz] = P.arms[s].h;
    kit.rod([hx, hy - 9, hz], [hx, hy + 9, hz], 1.6, kit.rubber, g);
    for (const k of [-1, 1]) {
      kit.ball([hx, hy + 9 * k, hz], 1.9, kit.steel, g);
      kit.rod([hx, hy + 9 * k, hz], [x, hy + 9 * k, hz], 1.3, kit.steel, g, 12);
    }
  }
  const [, y, z] = P.arms.R.h;
  for (const k of [-1, 1]) kit.beam([x, y + 9 * k, -z - 3], [x, y + 9 * k, z + 3], 4, 4, kit.frame, g);
};
/** A low step for the standing foot. */
const step = (kit: Kit, g: Group, [x, y, z]: V3, long: number, wide: number) => {
  kit.box([x, y / 2, z], [long, y, wide], 1.2, kit.frame, g);
  kit.box([x, y - 0.3, z], [long - 3, 0.8, wide - 3], 0.3, kit.rubber, g);
};

const STEP = 8;
/** The whole lifter higher up, feet too. */
const lifted = (P: Pose, by: number): Pose => {
  const Q = shift(P, [0, by, 0]);
  const pt = (p: V3) => add(p, [0, by, 0]);
  const leg = ({ hip, knee, ankle, heel, ball, toe, ...rest }: Leg): Leg => ({ ...rest, hip: pt(hip), knee: pt(knee), ankle: pt(ankle), heel: pt(heel), ball: pt(ball), toe: pt(toe) });
  return { ...Q, legs: { R: leg(P.legs.R), L: leg(P.legs.L) } };
};

const abduction: Lift3D = {
  ...onCuff({
    column: { x: 24, z: -76, y: 24, reach: 22, top: 200, yaw: 90 },
    on(kit, g, start) {
      step(kit, g, [6, 6, -14], 40, 26);
      // an upright to hold, on the machine
      const [x, y, z] = start.arms.L.h;
      kit.rod([x, y - 9, z], [x, y + 9, z], 1.6, kit.rubber, g);
      for (const k of [-1, 1]) {
        kit.ball([x, y + 9 * k, z], 1.9, kit.steel, g);
        kit.rod([x, y + 9 * k, z], [24, y + 9 * k, -65], 1.3, kit.steel, g, 12);
      }
    },
  }),
  open: { yaw: 62, pitch: 8 },
  more: [{ id: 'front', label: 'Front', yaw: 90, pitch: 4 }],
  one: 'R',
  grip: { ...UPRIGHT, open: { R: 'loose' } },
  travel: (P) => add(ankle(P), [9, 0, 0]),
  arcs: [{ id: 'leg', label: 'Leg', at: (P) => [madd(P.legs.R.hip, [0, -1, 0], 60), P.legs.R.hip, ankle(P)], r: 52, tag: (P) => add(P.legs.R.hip, [0, -20, 24]) }],
  marks: ['low', 'high', atHip],
  faults: {
    lean: { at: (P) => [P.neck], r: 11, view: { yaw: 84, pitch: 5 } },
    short: { at: (P) => [ankle(P)], r: 9, arc: 'leg', view: { yaw: 84, pitch: 5 } },
  },
};

const kickback: Lift3D = {
  ...onCuff({
    // (in front, so it pulls against the kick: the flat drawing has it behind)
    column: { x: 84, y: 11, reach: 22, top: 200 },
    on(kit, g, start) {
      step(kit, g, [10, STEP, -13], 42, 15);
      grips(kit, g, start, 73);
    },
  }),
  // (up on a step, so the leg swings through over the floor: the drawing's foot goes 6 cm under it)
  hold: (P) => lifted(P, STEP),
  open: { yaw: 24, pitch: 8 },
  one: 'R',
  grip: UPRIGHT,
  travel: beyond,
  // (straight from the neck to a thigh that kicks out a little, as the number under the picture measures it)
  arcs: [{ id: 'hip', label: 'Hip', at: (P) => [P.neck, P.hip, P.legs.R.knee], r: 14, tag: hipTag }],
  marks: ['low', 'high', atHip],
  faults: {
    arch: { at: (P) => [P.waist], r: 12, view: SIDE },
  },
  // (a back that arches brings the head up)
  frame: [[8, 180, 0]],
};

const legCurl: Lift3D = {
  ...onCuff({
    column: { x: 88, y: 12, reach: 20, top: 200 },
    on(kit, g, start) {
      step(kit, g, [7, STEP, -13], 40, 15);
      grips(kit, g, start, 77);
    },
  }),
  open: { yaw: 22, pitch: 8 },
  more: [{ id: 'side', label: 'Side', yaw: 0, pitch: 4 }],
  one: 'R',
  grip: UPRIGHT,
  travel: beyond,
  arcs: [{ id: 'knee', label: 'Knee', at: knee, r: 11, tag: kneeTag }],
  marks: [(P) => P.arms.R.h, 'high', (P) => madd(P.legs.R.knee, P.legs.R.ant, 7)],
  faults: {
    swing: { at: (P) => [P.legs.R.knee], r: 10, view: SIDE },
    short: { at: (P) => [ankle(P)], r: 9, arc: 'knee', view: SIDE },
  },
};

export const LIFTS: Record<string, Lift3D> = {
  'cable-hip-abduction': abduction,
  'cable-glute-kickback': kickback,
  'cable-leg-curl': legCurl,
};
