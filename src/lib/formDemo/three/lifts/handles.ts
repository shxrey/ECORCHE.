import { Group, type Material } from 'three';
import { SIDES, type Pose, type Side } from '../../body';
import { across, add, angleBetween, clamp, cross, DEG, dist, dot, madd, mul, neg, norm, rot, sub, type V3 } from '../../math';
import { lay, type Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { column, leaves, pull, singleHandle, standing, type Column, type Handle } from './cables';
import { hands } from './parts';

/** Single handles on cables: one in one hand, one in each, or one that both hands hold. */

/** How a handle lies: along its line (toward the thumb), its strap going off square to that. */
interface Lies {
  line: V3;
  strap: V3;
}
interface Hung {
  column: Column;
  what: Handle;
  at: (P: Pose) => V3;
  lies: (P: Pose) => Lies;
}
type On = (kit: Kit, g: Group, start: Pose) => void;

/** Handles on columns' cables: the equipment of a whole lift. */
function hung(all: Hung[], on?: On) {
  const move = (made: Group[]) => (P: Pose) =>
    all.forEach(({ at, lies }, i) => {
      const { line, strap } = lies(P);
      lay(made[i], at(P), line, strap);
    });
  return {
    build(kit, set, start) {
      const g = new Group();
      on?.(kit, g, start);
      const made = all.map(({ what }) => what.make(kit));
      set.add(g, ...made);
      const cables = all.map(({ column: c, what, at, lies }) => {
        const raise = column(kit, g, c);
        const run = kit.cableLine(set);
        /** where the cable clips on */
        const clip = (P: Pose): V3 => madd(at(P), lies(P).strap, what.reach - 0.8);
        const long = (P: Pose) => dist(clip(P), leaves(c, clip(P)));
        const rest = long(start);
        return (P: Pose) => {
          const to = clip(P);
          run(to, leaves(c, to));
          raise(Math.max(0, long(P) - rest), to);
        };
      });
      kit.weld(g, false);
      const place = move(made);
      return {
        update(P) {
          place(P);
          for (const f of cables) f(P);
        },
      };
    },
    ghost(kit: Kit, set: Group, glass: Material) {
      const group = new Group();
      const made = all.map(({ what }) => what.make(kit, glass));
      group.add(...made);
      set.add(group);
      return { group, update: move(made) };
    },
    solid: all.flatMap(({ column: c }) => standing(c)),
  } satisfies Partial<Lift3D>;
}

/* ---------- one in one hand, or one in each ---------- */

/** How far a wrist gives to line its fist up with a handle, and with the cable's own end, degrees. */
const GIVE = 20;
const GIVE_MORE = 35;
/** How far a forearm turns from thumb up to palm down, degrees. */
const PALM_DOWN = 80;
/** The nearest a strap comes to the forearm, degrees: where the cable runs back along the arm, the strap goes over the wrist, not through it. */
const OVER_WRIST = 27;

interface Held {
  /** the right hand's column; the left hand's is its mirror image */
  column: Column;
  /** which hands hold one */
  sides?: readonly Side[];
  /** which way the right thumb points along the handle (the left's is its mirror image) */
  thumb?: (P: Pose, s: Side) => V3;
  what?: Handle;
  on?: On;
}
/** The left hand's column, or direction, from the right hand's. */
const columnOf = (c: Column, s: Side): Column => (s === 'R' ? c : { ...c, z: -(c.z ?? 0), yaw: -(c.yaw ?? 0) });
const mirrored = ([x, y, z]: V3, s: Side): V3 => [x, y, s === 'R' ? z : -z];

const tipped = (line: V3, back: V3, by: number): V3 => add(mul(line, Math.cos(by * DEG)), mul(back, Math.sin(by * DEG)));
const backOf = (P: Pose, s: Side): V3 => norm(sub(P.arms[s].w, P.arms[s].h));

/** Each hand's own handle: the grip, the palms that go with it (a flat drawing doesn't have to say which way one faces) and the equipment. */
export function handles({ column: spec, sides = SIDES, thumb, what = singleHandle, on }: Held) {
  const lies = (P: Pose, s: Side): Lies => {
    const back = backOf(P, s);
    const to = pull(columnOf(spec, s), P.arms[s].h);
    if (!thumb) {
      // (the stop on the end of the cable itself: the cable comes out of the fist by the thumb, and
      // bends round it once the forearm can't turn any further to follow)
      const up = norm(across(sub(P.arms[s].s, P.arms[s].e), back));
      const inward = mul(cross(back, up), s === 'R' ? 1 : -1);
      const turn = clamp(Math.atan2(dot(to, inward), dot(to, up)) / DEG, -PALM_DOWN, PALM_DOWN);
      const flat = add(mul(up, Math.cos(turn * DEG)), mul(inward, Math.sin(turn * DEG)));
      const line = tipped(flat, back, clamp(Math.asin(dot(to, back)) / DEG, -GIVE_MORE, GIVE_MORE));
      return { line, strap: line };
    }
    const near = angleBetween(to, back);
    const strap = near < OVER_WRIST ? rot(to, norm(cross(back, to)), OVER_WRIST - near) : to;
    // across the fist as the thumb goes, tipped as far as the wrist gives to be square to the strap; the strap gives the rest
    const flat = norm(across(mirrored(thumb(P, s), s), back));
    const b = dot(back, strap);
    const line = tipped(flat, back, clamp(-Math.atan((dot(flat, strap) * b) / (b * b + 0.1)) / DEG, -GIVE, GIVE));
    return { line, strap: norm(across(strap, line)) };
  };
  return {
    ...hung(
      sides.map((s) => ({ column: columnOf(spec, s), what, at: (P) => P.arms[s].h, lies: (P) => lies(P, s) })),
      on,
    ),
    grip: { bar: (P: Pose, s: Side) => lies(P, s).line, ...(sides.length < 2 && { open: { L: 'loose' } }) } as Lift3D['grip'],
    hold(P: Pose): Pose {
      const arms = { ...P.arms };
      for (const s of sides) arms[s] = { ...P.arms[s], palm: norm(cross(backOf(P, s), mul(lies(P, s).line, s === 'R' ? 1 : -1))) };
      return { ...P, arms };
    },
  };
}

/* ---------- one in both hands ---------- */

/** Between the middles of two fists, one on top of the other, cm. */
const STACKED = 8.8;
const LONG: Handle = { reach: 17.5, make: (kit, ghost) => kit.dHandle({ half: 10.4, reach: 17, ghost }) };

/** Both hands round one long handle, the right one on top. `thumbs`: which way it lies (default: upright). */
export function sharedHandle(c: Column, thumbs: (P: Pose) => V3 = () => [0, 1, 0]) {
  const lies = (P: Pose): Lies => {
    const strap = pull(c, hands(P));
    return { line: norm(across(thumbs(P), strap)), strap };
  };
  return {
    ...hung([{ column: c, what: LONG, at: hands, lies }]),
    grip: { bar: (P: Pose) => lies(P).line } as Lift3D['grip'],
    hold(P: Pose): Pose {
      const [m, { line }] = [hands(P), lies(P)];
      const to = (s: Side) => mirrored(sub(madd(m, line, (s === 'R' ? 1 : -1) * (STACKED / 2)), P.arms[s].h), s);
      const Q = nudge(nudge(P, to('R'), ['R']), to('L'), ['L']);
      const palm = (s: Side) => ({ ...Q.arms[s], palm: norm(cross(backOf(Q, s), s === 'R' ? line : neg(line))) });
      return { ...Q, arms: { R: palm('R'), L: palm('L') } };
    },
  };
}
