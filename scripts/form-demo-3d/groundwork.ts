import { Group } from 'three';
import { ALL_DEMOS } from '../../src/content/formDemos/all';
import type { Pose, Side } from '../../src/lib/formDemo/body';
import type { Demo } from '../../src/lib/formDemo/demo';
import { DEG, madd, mix3, norm, sub, type V3 } from '../../src/lib/formDemo/math';
import { lay, type Kit } from '../../src/lib/formDemo/three/gear';
import type { Equipment, Lift3D } from '../../src/lib/formDemo/three/lift';
import { bar, clip, hands, inHands } from '../../src/lib/formDemo/three/lifts/parts';
import { nudge, plant } from '../../src/lib/formDemo/three/settle';
import type { Grip } from '../../src/lib/formDemo/three/skeleton';

/**
 * Trying out what later batches need, on the movements of lifts that aren't in
 * 3D yet: how hands hold, loads that aren't between them, and the mannequin in
 * positions the first four lifts never took. These are test set-ups for the
 * review page, not finished lifts: nothing here is on the site.
 */

export interface Trial {
  demo: Demo;
  name: string;
  /** what it's here to show */
  shows: string;
  group: 'hands' | 'loads' | 'positions';
  lift: Lift3D;
}

const demo = (id: string): Demo => ({ ...ALL_DEMOS.find((d) => d.id === id)!, steps: [], readouts: [], mistakes: [] });
const rest = { arcs: [], marks: [], faults: {}, travel: hands } satisfies Partial<Lift3D>;
type Build = Lift3D['build'];

/** Several pieces of equipment as one. */
const all =
  (...builds: Build[]): Build =>
  (kit, set, start) => {
    const made = builds.map((b) => b(kit, set, start));
    return { update: (P) => made.forEach((m) => m.update(P)) };
  };
/** Something that stays where it is. */
const fixed =
  (make: (kit: Kit, g: Group) => void): Build =>
  (kit, set): Equipment => {
    const g = new Group();
    make(kit, g);
    set.add(g);
    kit.weld(g, false);
    return { update: () => {} };
  };
const flatBench = (x: number, z: number, top: number, l = 112, w = 28) =>
  fixed((kit, g) => {
    kit.padAt([x, top, z], l, w, 7, g);
    kit.beam([x - l / 2 + 10, top - 11, z], [x + l / 2 - 10, top - 11, z], 6, 6, kit.frame, g);
    for (const k of [-1, 1]) {
      kit.beam([x + k * (l / 2 - 14), 2, z], [x + k * (l / 2 - 14), top - 9, z], 6, 6, kit.frame, g);
      kit.beam([x + k * (l / 2 - 14), 3, z - 20], [x + k * (l / 2 - 14), 3, z + 20], 6, 5, kit.frame, g);
    }
  });
/** A post with a pulley on it, turned to glass when it's in the way. */
const column = (x: number, z: number, y: number, top = 210) =>
  fixed((kit, g) => {
    const behind = kit.screen(norm([x, 0, z]));
    const [frame, steel] = [behind(kit.frame, 0.14), behind(kit.steel, 0.3)];
    kit.beam([x, 0, z], [x, top, z], 7, 7, frame, g);
    kit.beam([x, 3, z - 24], [x, 3, z + 24], 7, 6, frame, g);
    kit.pulley([x - Math.sign(x) * 7, y, z], 4, g, steel, frame);
  });

const FIST: Grip = {};
const both = (s: Side) => (s === 'R' ? 1 : -1);

const ROW_PULLEY: V3 = [100, 130, 25];
const ROPE_PULLEY: V3 = [-38, 14, 0];
const KICK_PULLEY: V3 = [57, 6, 11];
const PIVOT: V3 = [-104, 4, 0];
const DIP = 122;

/** a bar in the crook of both elbows */
const inElbows = (P: Pose): V3 => {
  const { e, h, s } = P.arms.R;
  const crook = norm(sub(mix3(h, s, 0.5), e));
  return madd(mix3(e, P.arms.L.e, 0.5), [crook[0], crook[1], 0], 6.6);
};

export const TRIALS: Trial[] = [
  {
    demo: demo('hammer-curl'),
    name: 'Dumbbells',
    shows: 'A dumbbell in each hand, each at its own angle, with the elbows bent tight.',
    group: 'hands',
    lift: { ...rest, open: { yaw: 40, pitch: 8 }, grip: FIST, hold: (P) => nudge(P, [0, 0, 2]), build: inHands((k, g) => k.dumbbell({ ghost: g, half: 13, r: 6.5 })).build },
  },
  {
    demo: demo('single-arm-cable-row'),
    name: 'D-handle',
    shows: 'A handle that turns with the hand, its strap following the cable. The other hand rests open.',
    group: 'hands',
    lift: {
      ...rest,
      open: { yaw: 24, pitch: 8 },
      grip: { open: { L: 'loose' } },
      build: all(column(107, 25, 130, 160), inHands((k, g) => k.dHandle({ ghost: g }), { sides: ['R'], up: (P) => sub(ROW_PULLEY, P.arms.R.h) }).build, (kit, set) => {
        const run = kit.cableLine(set);
        return { update: (P) => run(madd(P.arms.R.h, norm(sub(ROW_PULLEY, P.arms.R.h)), 13.5), ROW_PULLEY) };
      }),
      frame: [[104, 60, 25]],
    },
  },
  {
    demo: demo('overhead-rope-extension'),
    name: 'Rope, arms overhead',
    shows: 'A rope’s two ends in the fists, the strands meeting at the cable. Arms overhead, elbows tight.',
    group: 'hands',
    lift: {
      ...rest,
      open: { yaw: 32, pitch: 6 },
      grip: FIST,
      build: all(column(-45, 0, 14, 90), inHands((k, g) => k.ropeEnd(g)).build, (kit, set) => {
        const strands = [kit.cableLine(set, 1.35, kit.rubber), kit.cableLine(set, 1.35, kit.rubber)];
        const run = kit.cableLine(set);
        return {
          update: (P) => {
            const c = clip(P, ROPE_PULLEY, 20);
            strands[0](P.arms.R.h, c);
            strands[1](P.arms.L.h, c);
            run(c, ROPE_PULLEY);
          },
        };
      }),
    },
  },
  {
    demo: demo('push-up'),
    name: 'Hands on the floor',
    shows: 'Open hands flat on the floor and the wrists bent back, with the body face down.',
    group: 'hands',
    lift: {
      ...rest,
      open: { yaw: 34, pitch: 12 },
      grip: { open: { R: { fingers: [1, 0, 0.12] }, L: { fingers: [1, 0, -0.12] } } },
      hold: (P) => plant(P, { surface: 0, fingers: [1, 0, 0], tip: [-96, 0, 0] }),
      build: fixed(() => {}),
    },
  },
  {
    demo: demo('dumbbell-row'),
    name: 'One hand on a bench',
    shows: 'One hand and one knee on a bench, a dumbbell in the other hand.',
    group: 'hands',
    lift: {
      ...rest,
      open: { yaw: 30, pitch: 12 },
      grip: { open: { L: { fingers: [1, 0, 0] } } },
      hold: (P) => nudge(plant(P, { sides: ['L'], surface: 43.5, fingers: [1, 0, 0] }), [-6, -4, 3], ['R']),
      build: all(flatBench(0, -12, 43.5), inHands((k, g) => k.dumbbell({ ghost: g, half: 13, r: 6.5 }), { sides: ['R'] }).build),
    },
  },
  {
    demo: demo('zercher-squat'),
    name: 'Bar in the elbows',
    shows: 'A barbell in the crook of the elbows, away from the hands.',
    group: 'loads',
    lift: {
      ...rest,
      open: { yaw: 36, pitch: 8 },
      grip: { open: { R: 'fist', L: 'fist' } },
      travel: inElbows,
      build: bar({ half: 96, sleeve: 70, plates: [[75, 22.5, 4.6]] }, { at: inElbows }).build,
    },
  },
  {
    demo: demo('barbell-hip-thrust'),
    name: 'Bar on the hips',
    shows: 'A barbell across the hips, with the hands only steadying it.',
    group: 'loads',
    lift: {
      ...rest,
      open: { yaw: 28, pitch: 12 },
      grip: { bar: [0, 0, 1] },
      build: all(bar({ half: 100, sleeve: 72, plates: [[77, 22.5, 4.6]] }).build, fixed((kit, g) => {
        kit.padAt([-70, 45, 0], 34, 90, 9, g);
        kit.box([-70, 18, 0], [26, 36, 78], 1.5, kit.frame, g);
      })),
    },
  },
  {
    demo: demo('landmine-t-bar-row'),
    name: 'Tilting bar',
    shows: 'A bar that tilts about one end on the floor, held by two handles.',
    group: 'loads',
    lift: {
      ...rest,
      open: { yaw: 24, pitch: 10 },
      grip: { bar: (P) => norm(sub(hands(P), PIVOT)) },
      // (the plates come up to the chest and no farther)
      hold: (P) => nudge(P, [0, Math.min(0, 70 - hands(P)[1]), 0]),
      build: (kit, set) => {
        const g = new Group();
        kit.rod([0, 0, -125], [0, 0, 40], 1.4, kit.steel, g, 20);
        const loads = [23, 28].map((z) => {
          const p = kit.plate(16, 4.4);
          p.position.z = z;
          return p;
        });
        for (const k of [-1, 1]) kit.rod([k * 6, 0, -7], [k * 6, 0, 7], 1.55, kit.rubber, g, 16);
        for (const z of [-6.4, 6.4]) kit.rod([-6, 0, z], [6, 0, z], 1.1, kit.steel, g, 12);
        g.add(...loads);
        const foot = new Group();
        kit.box([PIVOT[0], 1.6, 0], [26, 3.2, 26], 1, kit.frame, foot);
        kit.ball(PIVOT, 3.4, kit.steel, foot);
        set.add(g, foot);
        kit.weld(g);
        return { update: (P) => lay(g, hands(P), sub(hands(P), PIVOT)) };
      },
    },
  },
  {
    demo: demo('weighted-chest-dip'),
    name: 'Plate from the hips',
    shows: 'A plate hanging from a belt at the hips.',
    group: 'loads',
    lift: {
      ...rest,
      open: { yaw: 36, pitch: 6 },
      grip: { bar: [1, 0, 0] },
      build: all(
        fixed((kit, g) => {
          for (const k of [-1, 1]) {
            kit.rod([-34, DIP, k * 26], [36, DIP, k * 26], 1.9, kit.steel, g);
            kit.beam([36, 0, k * 26], [36, DIP, k * 26], 6, 6, kit.frame, g);
            kit.beam([-20, 3, k * 26], [50, 3, k * 26], 6, 6, kit.frame, g);
          }
        }),
        (kit, set) => {
          const p = kit.plate(13, 3);
          set.add(p);
          const chains = [kit.cableLine(set, 0.5), kit.cableLine(set, 0.5)];
          return {
            update: (P) => {
              const at = madd(madd(P.hip, P.pelvis.f, 17), [0, -1, 0], 36);
              p.position.set(...at);
              (['R', 'L'] as const).forEach((s, i) => chains[i](madd(madd(P.hip, P.pelvis.r, both(s) * 11), P.pelvis.f, 12), madd(at, [0, 1, 0], 4)));
            },
          };
        },
      ),
    },
  },
  {
    demo: demo('cable-glute-kickback'),
    name: 'Cable from the ankle',
    shows: 'A strap round the ankle with the cable following it, and the foot pointed.',
    group: 'loads',
    lift: {
      ...rest,
      open: { yaw: 22, pitch: 8 },
      grip: FIST,
      build: all(column(64, 11, 6, 150), fixed((kit, g) => {
        for (const k of [-1, 1]) {
          kit.beam([64, 108, k * 22], [38, 108, k * 22], 4, 4, kit.frame, g);
          kit.rod([36, 98, k * 22], [36, 118, k * 22], 1.6, kit.rubber, g);
        }
        kit.beam([64, 108, -26], [64, 108, 26], 5, 5, kit.frame, g);
      }), (kit, set) => {
        const cuff = kit.cuff(5.4);
        set.add(cuff);
        const run = kit.cableLine(set);
        return {
          update: (P) => {
            const { knee, ankle } = P.legs.R;
            const shin = norm(sub(knee, ankle));
            const at = madd(ankle, shin, 6);
            const pull = norm(sub(KICK_PULLEY, at));
            lay(cuff, at, shin, [-pull[0], -pull[1], -pull[2]]);
            run(madd(at, pull, 8), KICK_PULLEY);
          },
        };
      }),
    },
  },
  {
    demo: demo('seal-row'),
    name: 'Face down on a pad',
    shows: 'Lying face down on a high bench.',
    group: 'positions',
    lift: {
      ...rest,
      open: { yaw: 28, pitch: 14 },
      grip: { bar: [0, 0, 1] },
      build: all(flatBench(-42, 0, 80, 156, 26), bar({ half: 100, sleeve: 72, plates: [[77, 18, 4.6]] }).build),
    },
  },
  {
    demo: demo('chest-supported-dumbbell-row'),
    name: 'Tilted pad',
    shows: 'Chest on a pad tipped to an incline.',
    group: 'positions',
    lift: { ...rest, open: { yaw: 28, pitch: 10 }, grip: FIST, build: all(inHands((k, g) => k.dumbbell({ ghost: g })).build, (kit, set, start) => {
      const { u, f } = start.thorax;
      const top = madd(madd(start.hip, u, 22), f, 11.75);
      const g = new Group();
      kit.padAt(top, 78, 30, 6.5, g, Math.atan2(u[1], u[0]) / DEG);
      const under = madd(top, f, 8);
      kit.beam([under[0], 2, 0], under, 6, 6, kit.frame, g);
      kit.beam([under[0] - 34, 3, 0], [under[0] + 30, 3, 0], 6, 6, kit.frame, g);
      for (const x of [-34, 30]) kit.beam([under[0] + x, 3, -20], [under[0] + x, 3, 20], 6, 6, kit.frame, g);
      set.add(g);
      kit.weld(g, false);
      return { update: () => {} };
    }) },
  },
  {
    demo: demo('nordic-curl'),
    name: 'Kneeling',
    shows: 'Kneeling with the feet the right way up, hands open.',
    group: 'positions',
    lift: { ...rest, open: { yaw: 30, pitch: 10 }, grip: { open: { R: 'loose', L: 'loose' } }, build: fixed((kit, g) => {
      kit.padAt([-14, 4, 0], 70, 44, 4, g);
      kit.rod([-43, 17.5, -22], [-43, 17.5, 22], 3.4, kit.pad, g);
      for (const k of [-1, 1]) kit.beam([-43, 0, k * 24], [-43, 19, k * 24], 4, 4, kit.frame, g);
    }) },
  },
  {
    demo: demo('toes-to-bar'),
    name: 'Rounded back',
    shows: 'The spine curled as far as any lift takes it, the toes pointed.',
    group: 'positions',
    lift: { ...rest, open: { yaw: 30, pitch: 4 }, grip: { bar: [0, 0, 1] }, build: fixed((kit, g) => {
      kit.rod([0, 224, -60], [0, 224, 60], 1.5, kit.steel, g);
    }), frame: [[0, 236, 0]] },
  },
  {
    demo: demo('dumbbell-side-bend'),
    name: 'Side bend',
    shows: 'The trunk bent sideways, one hand behind the head.',
    group: 'positions',
    lift: { ...rest, open: { yaw: 78, pitch: 6 }, grip: { open: { L: 'loose' } }, build: inHands((k, g) => k.dumbbell({ ghost: g, half: 15, r: 8.5 }), { sides: ['R'] }).build },
  },
  {
    demo: demo('dumbbell-overhead-extension'),
    name: 'Elbows by the ears',
    shows: 'Arms straight overhead, then the elbows bent tight.',
    group: 'positions',
    lift: {
      ...rest,
      open: { yaw: 38, pitch: 6 },
      grip: { open: { R: 'loose', L: 'loose' } },
      build: all(
        fixed((kit, g) => {
          kit.padAt([4, 46, 0], 40, 30, 6.5, g);
          kit.beam([-4, 0, 0], [-4, 40, 0], 6, 6, kit.frame, g);
        }),
        (kit, set) => {
          const d = kit.dumbbell({ half: 15, r: 8.5 });
          set.add(d);
          return { update: (P) => lay(d, madd(hands(P), [0, 1, 0], -9), [0, 1, 0]) };
        },
      ),
    },
  },
];
