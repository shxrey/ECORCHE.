import { Group, Vector3 } from 'three';
import { sign, SIDES, type Pose, type Side } from '../../body';
import { across, add, cross, DEG, dot, madd, mix3, norm, rot, sub, type V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { nudge } from '../settle';
import { holding } from './cables';
import { at, base, pad, padFrom } from './machines';
import { elbow, elbowTag } from './parts';

/**
 * What the upper-body machines share: arms that swing about an axle at any
 * slant, one for each hand and the two mirror images, and the seat in the
 * middle. An arm is a stiff thing on a fixed axle, so its handle can only go
 * round a circle; the hands, which the flat drawings move more freely, stay
 * on it.
 */

/** Its right-hand side: a point the axle goes through, and the way it lies. */
export interface Axle {
  hub: V3;
  along: V3;
}

/** The axle nearest `near` that carries a handle from `a` to `b`: slanted, where the handles come together as they go. */
export function axleFor(near: V3, a: V3, b: V3): Axle {
  const way = norm(sub(b, a));
  // (as far from one as from the other)
  const hub = madd(near, way, -dot(sub(near, mix3(a, b, 0.5)), way));
  return { hub, along: norm(cross(sub(a, hub), sub(b, hub))) };
}

export const mirrored = ([x, y, z]: V3, s: Side): V3 => [x, y, sign(s) * z];

/** How far round the axle `to` is from `from`, degrees. */
const turnOf = ({ hub, along }: Axle, from: V3, to: V3) => {
  const [a, b] = [from, to].map((p) => across(sub(p, hub), along));
  return Math.atan2(dot(cross(a, b), along), dot(a, b)) / DEG;
};

/**
 * Hands on the handles of a pair of arms: `from` is where the right one starts,
 * and `thumb` which way it points along its handle there (the left ones are
 * their mirror images). `rest` is a hand that only holds on: its arm stays.
 */
export function swung(axle: Axle, from: V3, thumb: V3, { rest }: { rest?: Side } = {}) {
  /** how far an arm has swung, degrees */
  const turned = (P: Pose, s: Side = 'R') => (s === rest ? 0 : turnOf(axle, from, mirrored(P.arms[s].h, s)));
  const { grip, palms } = holding((P, s) => mirrored(rot(thumb, axle.along, turned(P, s)), s));
  return {
    grip,
    turned,
    hold(P: Pose): Pose {
      let Q = P;
      for (const s of SIDES) {
        const to = add(axle.hub, rot(sub(from, axle.hub), axle.along, turned(P, s)));
        Q = nudge(Q, sub(to, mirrored(P.arms[s].h, s)), [s]);
      }
      return palms(Q);
    },
    /** Makes both arms, each by `make` where it stands in the stretch (`k`: 1 on the right, -1 on the left); gives what moves them. */
    arms(kit: Kit, set: Group, make: (g: Group, k: 1 | -1, near: ReturnType<Kit['screen']>) => void) {
      const both = SIDES.map((s) => {
        const g = new Group();
        const k = s === 'R' ? 1 : -1;
        make(g, k, kit.screen([0, 0, k]));
        set.add(g);
        kit.weld(g);
        return turning(g, axle, s);
      });
      return (P: Pose) => SIDES.forEach((s, i) => both[i](turned(P, s)));
    },
  } satisfies Partial<Lift3D> & Record<string, unknown>;
}

/** A thing made where it starts, turned so many degrees about an axle (the left one about its mirror image). */
function turning(g: Group, { hub, along: [x, y, z] }: Axle, s: Side): (deg: number) => void {
  const k = sign(s);
  const line = new Vector3(k * x, k * y, z);
  const from = new Vector3(...mirrored(hub, s));
  return (deg) => {
    g.quaternion.setFromAxisAngle(line, deg * DEG);
    g.position.copy(from).applyQuaternion(g.quaternion).negate().add(from);
  };
}

/** A rubber grip, its middle at `h`: `before` and `after` cm along `lie`, with a stop on the end that's free. */
export function grip(kit: Kit, g: Group, h: V3, lie: V3, before = 8, after = 8) {
  const way = norm(lie);
  kit.rod(madd(h, way, -before), madd(h, way, after), 1.6, kit.rubber, g);
  kit.ball(madd(h, way, after), 1.95, kit.rubber, g);
}

/** The housing an arm turns in: `z` cm out, on the end of what holds it. */
export const housing = (kit: Kit, g: Group, hub: V3, z: number, of = kit.iron, r = 4.6) => kit.rod(at(hub, z - 2.6), at(hub, z + 2.6), r, of, g, 28);

/** A seat under hips so high, its post, and the base it stands on: `from` to `to` along the floor. */
export function stool(kit: Kit, g: Group, hip: number, from: number, to: number, wide: [number, number] = [60, 52], long = 23) {
  padFrom(kit, g, [-17, hip - 11.6, 0], [long, hip - 10.4, 0], 36);
  kit.beam([0, 3, 0], [0, hip - 19, 0], 8, 8, kit.frame, g);
  base(kit, g, from, to, wide);
}

/** The lifter a little further into the back pad: with the shoulder blades pulled back, they stick out more. */
export const settled = (P: Pose): Pose => ({ ...P, hip: add(P.hip, [-0.8, 0, 0]) });

/** A pad for the back of the head, over a back pad: `on` is that one's own, and `behind` how far back from its face the head reaches. */
export function headrest(kit: Kit, g: Group, on: (up: number, behind: number) => V3, up: number, behind: number) {
  const out = sub(on(up, 0), on(up, 1));
  pad(kit, g, on(up, behind), out, 13, 20, 5);
  kit.beam(on(up - 24, 10.4), on(up - 1, behind + 7), 5, 4, kit.frame, g);
}

export const elbows: Lift3D['arcs'] = [{ id: 'elbow', label: 'Elbow', at: elbow, r: 10, tag: elbowTag }];
