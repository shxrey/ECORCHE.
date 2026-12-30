import { Group } from 'three';
import type { Pose, Sides } from '../../body';
import type { V3 } from '../../math';
import type { Kit } from '../gear';
import type { Lift3D } from '../lift';
import { bar, hands } from './parts';

/**
 * The Smith machine: a bar on two upright rails, with hooks to rack it and
 * stops to catch it. The rails never move. Where a flat drawing's mistake
 * brings the bar to the lifter, here the lifter (and the bench) is in the
 * wrong place, as the words say.
 */

/** the rails, cm to each side; the machine's height; and how far behind them its posts are, and its foot goes */
const RAIL = 60;
const TALL = 214;
const POST = 11;
const HEEL = 72;
const TOE = 40;
/** the bar's own middle to the bottom of what slides on the rail */
const SLIDE = 6;

interface Machine {
  /** which way from the rails its posts stand: behind the lifter (-1), or ahead, for someone who faces it (1) */
  posts?: 1 | -1;
  /** the lowest the bar gets, in the right form or a mistake: the stops are just under it */
  low: number;
  /** its plates' radius */
  r?: number;
  /** what else is on the bar, in its own directions from its middle */
  fit?: (kit: Kit, g: Group) => void;
  /** what stands on the floor under the lifter and moves with them: a bench */
  bench?: (kit: Kit, g: Group) => void;
}

/** The whole machine, its bar in the hands. */
export function smith({ posts = -1, low, r = 20, fit, bench }: Machine): Required<Pick<Lift3D, 'build' | 'ghost'>> {
  const load = { half: 92, sleeve: 66, plates: [[73, r, 4.6]] as [number, number, number][] };
  return {
    build(kit, set, start) {
      const [x] = hands(start);
      const still = new Group();
      const back = x + posts * POST;
      const sides = [-1, 1].map((k) => ({ z: k * RAIL, k, near: kit.screen([0, 0, k]) }));
      for (const { z, near } of sides) {
        const [frame, steel, iron] = [near(kit.frame, 0.12), near(kit.steel, 0.35), near(kit.iron, 0.3)];
        kit.beam([back, 1, z], [back, TALL, z], 7, 6, frame, still);
        kit.rod([x, 6, z], [x, TALL - 4, z], 1.5, steel, still);
        // what holds the rail, top and bottom
        for (const y of [8, TALL - 5]) kit.beam([back, y, z], [x - posts * 2.6, y, z], 4.4, 5, frame, still);
        kit.beam([x + posts * HEEL, 3, z], [x - posts * TOE, 3, z], 6, 6, frame, still);
        // the pegs the hooks catch on
        for (let y = 34; y < TALL - 12; y += 12) kit.rod([back - posts * 1.6, y, z * 0.99], [back - posts * 1.6, y, z * 0.87], 0.8, near(kit.steel, 0.12), still, 10);
        // a stop, with a rubber top
        const top = low - SLIDE - 1.2;
        kit.box([x, top - 2.8, z], [10, 3.6, 8], 0.8, iron, still);
        kit.rod([x, top - 1.2, z], [x, top, z], 3.2, near(kit.rubber, 0.3), still, 20);
        kit.rod([x - posts * 5, top - 2.8, z], [x - posts * 8, top - 2.8, z], 1.2, steel, still, 12);
      }
      // it's joined up over the top, and along the floor on the posts' side
      kit.beam([back, TALL - 3, -RAIL], [back, TALL - 3, RAIL], 6, 6, kit.frame, still);
      kit.beam([x + posts * HEEL, 3, -RAIL], [x + posts * HEEL, 3, RAIL], 6, 6, kit.frame, still);
      set.add(still);
      kit.weld(still, false);

      const under = new Group();
      bench?.(kit, under);
      set.add(under);
      kit.weld(under);

      const moving = bar(load, {
        fit(shop, g) {
          fit?.(shop, g);
          for (const { z, k, near } of sides) {
            const [iron, steel] = [near(kit.iron, 0.3), near(kit.steel, 0.35)];
            // what slides on the rail
            kit.box([0, 0, z], [6.4, 2 * SLIDE - 1.6, 6.6], 1, iron, g);
            for (const y of [-1, 1]) kit.rod([0, y * (SLIDE - 1), z], [0, y * SLIDE, z], 2.6, steel, g);
            // the hook, turned up off the pegs
            const at = k * (RAIL - 5.6);
            kit.beam([0, 0, at], [posts * 4.6, 7.4, at], 2.6, 1.6, iron, g);
            kit.beam([posts * 4.2, 7.4, at], [posts * 7, 5.4, at], 2, 1.6, iron, g);
          }
        },
      }).build(kit, set);
      return {
        update(P) {
          moving.update(P);
          // (the hips go to and fro in a rep; the feet only move with the lifter)
          under.position.x = P.legs.R.ball[0] - start.legs.R.ball[0];
        },
      };
    },
    ghost: bar(load).ghost,
  };
}

/** The lifter somewhere else along the floor, feet and all. */
export function moved(P: Pose, by: number): Pose {
  const to = (p: V3): V3 => [p[0] + by, p[1], p[2]];
  const points = <T extends object>(o: T, ...keys: (keyof T)[]): T => ({ ...o, ...Object.fromEntries(keys.map((k) => [k, to(o[k] as V3)])) });
  const sides = <T>(o: Sides<T>, f: (one: T) => T): Sides<T> => ({ R: f(o.R), L: f(o.L) });
  return {
    ...points(P, 'hip', 'base', 'waist', 'neck', 'neckTop', 'head'),
    shoulder: sides(P.shoulder, to),
    hipJoint: sides(P.hipJoint, to),
    arms: sides(P.arms, (A) => points(A, 's', 'e', 'w', 'h')),
    legs: sides(P.legs, (L) => points(L, 'hip', 'knee', 'ankle', 'heel', 'ball', 'toe')),
  };
}

/** The bar's ends at the heights it travels between, for a wide picture. */
export const ends = (x: number, ...ys: number[]): V3[] =>
  ys.flatMap((y) =>
    [-78, 78].flatMap((z): V3[] => [
      [x, y + 20, z],
      [x, y - 20, z],
      [x - 20, y, z],
      [x + 20, y, z],
    ]),
  );
