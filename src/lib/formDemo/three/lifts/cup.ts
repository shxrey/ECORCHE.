import type { Group } from 'three';
import type { Pose } from '../../body';
import { madd, type V3 } from '../../math';
import { lay } from '../gear';
import type { Lift3D } from '../lift';
import { hands } from './parts';

/** One dumbbell on end, both palms flat under its top plate, either side of the handle. */

/** from the inner face of the top plate to the middle of a hand, and each hand out from the handle, cm */
const FLAT = 4.5;
export const APART = 5.4;
/** Which way the dumbbell stands: up through the plate that's in the hands. */
export type Stands = (P: Pose) => V3;

/** `behind`: how far the handle is behind the middle of the palms, for fingers that wrap round the plate's edge. */
export const cupped = ({ half, r, behind = 0 }: { half: number; r: number; behind?: number }, stands: Stands) => {
  // (the palm is thicker toward its heel)
  const flat = FLAT + 0.4 * behind;
  const place = (d: Group) => (P: Pose) => lay(d, madd(madd(hands(P), stands(P), flat - (half - 7)), P.thorax.f, -behind), stands(P));
  return {
    grip: { open: { R: 'flat', L: 'flat' } },
    build(kit, set) {
      const d = kit.dumbbell({ half, r });
      set.add(d);
      return { update: place(d) };
    },
    ghost(kit, set, ghost) {
      const group = kit.dumbbell({ half, r, ghost });
      set.add(group);
      return { group, update: place(group) };
    },
  } satisfies Pick<Lift3D, 'build' | 'ghost' | 'grip'>;
};
