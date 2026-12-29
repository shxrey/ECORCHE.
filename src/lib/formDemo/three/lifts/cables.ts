import { Group, type Material, type Object3D } from 'three';
import { leg, SIDES, type Pose, type Side } from '../../body';
import { add, cross, DEG, dist, madd, mul, neg, norm, rot, sub, type V3 } from '../../math';
import { lay, type Kit, type Stuff } from '../gear';
import type { Lift3D } from '../lift';
import type { Grip } from '../skeleton';
import { hands } from './parts';

/** What the cable lifts share: weight stacks and columns, what's on the end of the cable (a rope is in ropes.ts), how hands hold it, and foot plates. */

/* ---------- the weight stack, and a column with a pulley at any height ---------- */

const UP: V3 = [0, 1, 0];
const STACK = 12;
const PIN = 5;
const EACH = 4.3;
const FULL = 10 + STACK * EACH + 3;

/** A weight stack between two posts, all of it turned to glass when it's in the way. */
export function tower(kit: Kit, g: Object3D, { x, z = 0, top, wide = 20, from = [x, 0, z] }: { x: number; z?: number; top: number; wide?: number; from?: V3 }) {
  const behind = kit.screen(norm(from));
  const [frame, steel, iron] = [kit.frame, kit.steel, kit.iron].map((m) => behind(m, 0.14)) as [Stuff, Stuff, Stuff];
  for (const k of [-1, 1]) {
    kit.beam([x, 0, z + k * wide], [x, top, z + k * wide], 7, 6, frame, g);
    kit.rod([x, 8, z + k * (wide - 11)], [x, top - 3, z + k * (wide - 11)], 1, steel, g, 12);
  }
  kit.beam([x, top, z - wide - 3], [x, top, z + wide + 3], 7, 6, frame, g);
  kit.beam([x, 3, z - wide - 16], [x, 3, z + wide + 16], 8, 6, frame, g);
  // the plates above the pin ride with the handle
  const lifted = new Group();
  lifted.userData.moves = true;
  for (let i = 0; i < STACK; i++) kit.box([x, 10 + i * EACH, z], [13, 3.9, 2 * wide - 10], 0.5, iron, i >= STACK - PIN ? lifted : g);
  kit.rod([x, 10, z], [x, FULL, z], 1.1, steel, lifted, 12);
  g.add(lifted);
  return {
    frame,
    steel,
    /** lifts the plates so many cm; gives where the cable meets them */
    raise(by: number): V3 {
      lifted.position.y = by;
      return [x, FULL + by, z];
    },
  };
}
/** The tower's bulk, for labels to keep off: the stack, then the posts and rods above it. */
export const bulk = (x: number, top: number, z = 0, wide = 20, yaw = 0): NonNullable<Lift3D['solid']> => {
  const at = (y: number, k: number): V3 => add([x, 0, z], rot([0, y, k], UP, yaw));
  return [
    ...[14, 26, 38, 50, 62].flatMap((y) => [-10, 10].map((k): [V3, number, number] => [at(y, k), 12, 1.4])),
    ...Array.from({ length: Math.ceil((top - 79) / 20) }, (_, i) => 80 + 20 * i).flatMap((y) => [-1, 0, 1].map((k): [V3, number, number] => [at(y, k * (wide - 2)), 11, 0.8])),
  ];
};

export interface Column {
  /** where the tower stands */
  x: number;
  z?: number;
  top?: number;
  /** the pulley's height, and how far it stands out from the tower */
  y: number;
  reach?: number;
  /** which side of the lifter it stands: 0 in front, 180 behind, 90 on their left */
  yaw?: number;
  /** its pulley turns to face whatever its cable runs to, about the upright through the wheel's middle */
  swivel?: boolean;
}
const WHEEL = 4;
/** How far out from the pulley's middle the cable runs in its groove. */
const GROOVE = 3.4;

/** Which way a column's pulley faces, as a column's yaw. */
const facing = ({ x, z = 0, reach = 20, yaw = 0, swivel }: Column, to: V3): number => {
  if (!swivel) return yaw;
  const [dx, , dz] = sub(to, add([x, 0, z], rot([-reach, 0, 0], UP, yaw)));
  return Math.atan2(dz, -dx) / DEG;
};
/** Where the cable leaves the pulley for a point: off the top of one above it, from under one below it. (Worked out as if the pulley's arm pointed back at the lifter.) */
export function leaves(c: Column, to: V3): V3 {
  const { x, z = 0, y, reach = 20, yaw = 0 } = c;
  const hub = add([x, 0, z], rot([-reach, y, 0], UP, yaw));
  const face = facing(c, to);
  const [dx, dy] = rot(sub(to, hub), UP, -face);
  const far = Math.max(GROOVE + 0.1, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx) + (dy < 0 ? -1 : 1) * Math.acos(GROOVE / far);
  return add(hub, rot([GROOVE * Math.cos(a), GROOVE * Math.sin(a), 0], UP, face));
}

/** A free-standing column: its stack, and a pulley on an arm that slides up and down a rail. */
export function column(kit: Kit, parent: Object3D, spec: Column) {
  const { x, z = 0, y, top = 214, reach = 20, yaw = 0 } = spec;
  // made as if it stood in front (its arm toward -x), then turned to its side of the lifter
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw * DEG;
  parent.add(g);
  const { frame, steel, raise } = tower(kit, g, { x: 0, top, wide: 17, from: [x, 0, z] });
  const rail = -11;
  kit.beam([rail, 3, 0], [rail, top, 0], 5, 5, frame, g);
  kit.beam([rail - 2, 3, 0], [0, 3, 0], 6, 6, frame, g);
  kit.beam([rail - 2, top, 0], [0, top, 0], 6, 6, frame, g);
  kit.box([rail, y, 0], [8, 12, 8], 1, frame, g);
  kit.beam([rail, y, 0], [1 - reach, y, 0], 4, 3, frame, g);
  const wheel = kit.pulley([-reach, y, 0], WHEEL, g, steel, frame);
  if (spec.swivel) wheel.userData.moves = true;
  // the cable's way in behind the rail, and up it to the wheel over the stack
  const over = y > FULL ? 1 : -1;
  kit.rod([-reach, y + over * GROOVE, 0], [rail + 4, y + over * GROOVE, 0], 0.42, kit.cable, g, 8);
  kit.rod([rail + 3.4, y + over * GROOVE, 0], [rail + 3.4, top - 4, 0], 0.42, kit.cable, g, 8);
  const up = kit.cableLine(g);
  /** lifts the plates so many cm, and turns the pulley to where its cable goes */
  return (by: number, to?: V3) => {
    up(raise(by), [0, top - 3, 0]);
    if (to && spec.swivel) wheel.rotation.y = (facing(spec, to) - yaw) * DEG;
  };
}

/* ---------- what's on the end of the cable ---------- */

/** A thing to hold, made lying along z with the cable coming off its y, `reach` cm from the hands. */
export interface Handle {
  make: (kit: Kit, glass?: Material) => Group;
  reach: number;
}
export const steelOr = (kit: Kit, glass?: Material) => glass ?? kit.steel;
export const rubberOr = (kit: Kit, glass?: Material) => glass ?? kit.rubber;

/** the ring a cable clips on to, at `y` */
export function eye(kit: Kit, g: Group, y: number, glass?: Material) {
  kit.hoop([0, y - 1.3, 0], 1.4, 0.42, steelOr(kit, glass), g);
}

/** A straight bar, rubber where the hands go (`grips`: how far out each stretch starts and ends). */
export const straightBar = (half: number, grips: [number, number]): Handle => ({
  reach: 6,
  make(kit, glass) {
    const g = new Group();
    kit.rod([0, 0, -half], [0, 0, half], 1.4, steelOr(kit, glass), g);
    for (const k of [-1, 1]) {
      kit.rod([0, 0, k * grips[0]], [0, 0, k * grips[1]], 1.58, rubberOr(kit, glass), g);
      kit.ball([0, 0, k * half], 1.75, rubberOr(kit, glass), g);
    }
    kit.rod([0, 0, -1.7], [0, 0, 1.7], 2.1, steelOr(kit, glass), g);
    kit.rod([0, 0, 0], [0, 3.6, 0], 1, steelOr(kit, glass), g, 12);
    eye(kit, g, 6, glass);
    kit.weld(g);
    return g;
  },
});

/** A close handle: two grips side by side, square to the cable, `z` cm either side of it. */
export const closeHandle = (z: number): Handle => ({
  reach: 13,
  make(kit, glass) {
    const g = new Group();
    for (const k of [-1, 1]) {
      kit.rod([-6, 0, k * z], [6, 0, k * z], 1.55, rubberOr(kit, glass), g);
      for (const x of [-1, 1]) {
        kit.ball([x * 6.6, 0, k * z], 1.7, steelOr(kit, glass), g);
        kit.rod([x * 6.6, 0, k * z], [x * 1.2, 10.4, k * 0.6], 0.75, steelOr(kit, glass), g, 12);
      }
    }
    kit.box([0, 10.4, 0], [4.4, 2.2, 2.6], 0.6, steelOr(kit, glass), g);
    eye(kit, g, 13, glass);
    kit.weld(g);
    return g;
  },
});

/** How steeply a V-bar's arms slope away from the cable. */
const SLOPE = 27 * DEG;
/** A V-bar for pushdowns: held `z` cm either side of the cable, on arms that slope down from it. */
export const vBar = (z: number): Handle => {
  const apex = z * Math.tan(SLOPE);
  const on = (u: number, k: number): V3 => [0, apex - u * Math.sin(SLOPE), k * u * Math.cos(SLOPE)];
  const mid = z / Math.cos(SLOPE);
  return {
    reach: apex + 5,
    make(kit, glass) {
      const g = new Group();
      for (const k of [-1, 1]) {
        kit.rod(on(0, k), on(mid + 8, k), 1.35, steelOr(kit, glass), g);
        kit.rod(on(mid - 5.6, k), on(mid + 7, k), 1.58, rubberOr(kit, glass), g);
        kit.ball(on(mid + 8, k), 2.1, rubberOr(kit, glass), g);
      }
      kit.ball(on(0, 1), 1.9, steelOr(kit, glass), g);
      kit.rod(on(0, 1), [0, apex + 2.6, 0], 1, steelOr(kit, glass), g, 12);
      eye(kit, g, apex + 5, glass);
      kit.weld(g);
      return g;
    },
  };
};
/** the line up a V-bar's arm, toward the cable, when the cable pulls it along `up` */
const upTheV = (up: V3, s: Side): V3 => norm(add(mul(up, Math.sin(SLOPE)), [0, 0, (s === 'R' ? -1 : 1) * Math.cos(SLOPE)]));

/** A single handle in one hand. */
export const singleHandle: Handle = { reach: 13.5, make: (kit, ghost) => kit.dHandle({ ghost }) };

/* ---------- how hands hold it ---------- */

/** Which way each thumb points along what its hand holds. */
type Thumb = (P: Pose, s: Side) => V3;
export const OVER: Thumb = (_P, s) => [0, 0, s === 'R' ? -1 : 1];
export const UNDER: Thumb = (_P, s) => [0, 0, s === 'R' ? 1 : -1];

/**
 * A grip by where the thumbs point, and the palms that go with it. (A flat
 * drawing doesn't have to say which way a palm faces; here a hand that hangs
 * and then swings up would turn over on the way.)
 */
export const holding = (thumb: Thumb, sides: readonly Side[] = SIDES) => ({
  grip: { bar: thumb } satisfies Grip,
  palms(P: Pose): Pose {
    const arms = { ...P.arms };
    for (const s of sides) {
      const A = P.arms[s];
      const t = thumb(P, s);
      arms[s] = { ...A, palm: norm(cross(norm(sub(A.w, A.h)), s === 'R' ? t : neg(t))) };
    }
    return { ...P, arms };
  },
});

interface Setup {
  column: Column;
  handle: Handle;
  /** the middle of the handle, and the line it lies along (default: between the hands, straight across) */
  at?: (P: Pose) => V3;
  along?: (P: Pose) => V3;
  /** what the lifter sits on or braces against */
  on?: (kit: Kit, g: Group, start: Pose) => void;
}
/** Which way the cable pulls from the middle of the handle. */
export const pull = (c: Column, h: V3): V3 => norm(sub(leaves(c, h), h));

/** A handle on a column's cable: the equipment of a whole cable lift. */
export function onCable({ column: spec, handle, at = hands, along = () => [0, 0, 1], on }: Setup) {
  const move = (b: Group) => (P: Pose) => lay(b, at(P), along(P), pull(spec, at(P)));
  return {
    build(kit, set, start) {
      const g = new Group();
      on?.(kit, g, start);
      const raise = column(kit, g, spec);
      set.add(g);
      kit.weld(g, false);
      const b = handle.make(kit);
      set.add(b);
      const run = kit.cableLine(set);
      const place = move(b);
      const long = (P: Pose) => dist(at(P), leaves(spec, at(P)));
      const rest = long(start);
      return {
        update(P) {
          place(P);
          run(madd(at(P), pull(spec, at(P)), handle.reach - 0.8), leaves(spec, at(P)));
          raise(Math.max(0, long(P) - rest));
        },
      };
    },
    ghost(kit, set, glass) {
      const b = handle.make(kit, glass);
      set.add(b);
      return { group: b, update: move(b) };
    },
    solid: standing(spec),
  } satisfies Partial<Lift3D>;
}
export const standing = ({ x, z, top = 214, yaw }: Column) => bulk(x, top, z, 17, yaw);

/** Palms facing each other round handles square to the cable: thumbs up when it's pulled in, back when it's overhead. */
export const neutral =
  (c: Column, at: (P: Pose) => V3 = hands): Thumb =>
  (P) => {
    const [x, y] = pull(c, at(P));
    return norm([-y, x, 0]);
  };
export const onV =
  (c: Column): Thumb =>
  (P, s) =>
    upTheV(pull(c, hands(P)), s);

/* ---------- feet braced on a plate ---------- */

/**
 * The feet on a sloping plate, as they brace on a real row: the legs swing up
 * about the hips by `swing` degrees, bent as they were, and the soles tip back
 * to `tilt` degrees off the floor.
 */
export function braced(P: Pose, { swing = 0, tilt }: { swing?: number; tilt: number }): Pose {
  const [c, s] = [Math.cos(tilt * DEG), Math.sin(tilt * DEG)];
  const foot = (k: Side) => {
    const L = P.legs[k];
    const up = (v: V3) => rot(v, [0, 0, 1], swing);
    return leg(P, k, { ankle: add(L.hip, up(sub(L.ankle, L.hip))), dir: [c, s, 0], up: [-s, c, 0], knee: up(sub(L.knee, L.hip)) });
  };
  return { ...P, legs: { R: foot('R'), L: foot('L') } };
}

/** A plate under each braced foot, on a frame back to `x` along the floor. */
export function footPlates(kit: Kit, g: Object3D, P: Pose, x: number) {
  for (const s of SIDES) {
    const L = P.legs[s];
    const sole = madd(add(L.heel, mul(sub(L.toe, L.heel), 0.5)), L.up, -2);
    // (its lower edge on the floor, where the heels are)
    const mid = madd(sole, L.dir, Math.max(1, (2 - sole[1]) / L.dir[1] + 15.5));
    const plate = new Group();
    kit.box([0, 0, 0], [31, 2.6, 17], 0.8, kit.frame, plate);
    kit.box([0, 1.4, 0], [28, 0.8, 14.5], 0.3, kit.rubber, plate);
    lay(plate, mid, [0, 0, 1], L.up);
    g.add(plate);
    kit.beam(madd(mid, L.up, -1), [x, 4, 0], 4, 4, kit.frame, g);
  }
}
