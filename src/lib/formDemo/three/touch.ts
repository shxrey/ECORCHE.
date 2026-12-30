import { Box3, Group, Matrix4, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Pose, Side } from '../body';
import type { Demo } from '../demo';
import { SIDES } from '../body';
import { add, angleBetween, mix3, sub, type V3 } from '../math';
import { Kit, NAMES, type Stuff } from './gear';
import type { Lift3D } from './lift';
import type { Figure } from './mannequin';
import { BONE_COUNT, heldLine, sideBone, skinMatrices, TRUNK_BONES } from './skeleton';

/**
 * Measures how a lift's equipment and the mannequin's skin meet, for the tests
 * (lifts.test.ts): what each hand is round, and how deep anything goes into
 * the body. Only the tests load it.
 */

/** Equipment left in its separate pieces, so each can be measured. */
class LooseKit extends Kit {
  override weld() {}
  /** (a bending strand as a row of straight bars) */
  override strands(parent: Object3D, count: number, r: number, of: Stuff) {
    const bars: ReturnType<Kit['cableLine']>[][] = Array.from({ length: count }, () => []);
    return (paths: V3[][]) => paths.forEach((path, k) => path.slice(1).forEach((p, i) => (bars[k][i] ??= this.cableLine(parent, r, of))(path[i], p)));
  }
}

/** One piece, in its own axes: a round bar or plate along `along`, or a box. */
interface Piece {
  what: string;
  mesh: Mesh;
  round: boolean;
  /** (a ball big enough to rest on; a small one is a knob on a handle) */
  ball: boolean;
  along: 0 | 1 | 2;
  lo: V3;
  hi: V3;
  /** from the world into its axes, for the current pose */
  into: Matrix4;
}

export interface Meeting {
  /** the closed hands that aren't round anything: how far the nearest bar is from the middle of the fist (cm), and from its line (degrees) */
  empty: { side: Side; off: number; turned: number }[];
  /** open hands meant to be on something, or under the plate of what they carry: the gap at the palm, cm (below 0, it's sunk in) */
  under: { side: Side; gap: number }[];
  /** how far each fist goes into the rest of the body, cm (below 0, it's clear of it), and where */
  fists: { side: Side; by: number; at: V3 }[];
  /** the deepest anything goes into the body, by what it's made of: cm, and where (a pad: how far the trunk, head or hips sink in from its top, even right through it) */
  deep: Record<string, { by: number; at: V3 }>;
  /** how far the body and the equipment go through the floor, cm */
  floor: { body: number; gear: number };
}

const v = new Vector3();
const box = new Box3();
const turn = new Matrix4();
/** A bar is measured from its own middle line, in stretches this long (cm): a thin one right inside a leg is only its own radius from any skin. */
const STRETCH = 2;
/** the thickest round thing measured as a bar (a pad isn't: it gives, and a cuff goes round the ankle) */
const BAR = 6;
/** From the middle of a fist to its skin, on its thinner sides, cm. */
const FIST = 3.6;

export class Workshop {
  private readonly kit = new LooseKit();
  private readonly set = new Group();
  private readonly pieces: Piece[] = [];
  private readonly update: (P: Pose) => void;
  private readonly M = new Float32Array(16 * BONE_COUNT);
  private readonly hand: Uint8Array;
  /** whose arm each point belongs to, from the shoulder down: 1 right, 2 left */
  private readonly arm: Uint8Array;
  /** points of the head, trunk and hips: what lies or sits on a pad */
  private readonly trunk: Uint8Array;

  constructor(
    demo: Demo,
    private readonly lift: Lift3D,
    private readonly figure: Figure,
  ) {
    const gear = lift.build(this.kit, this.set, demo.pose(0, 'right', 'pause'));
    this.update = gear.update;
    this.set.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const g = o.geometry as BufferGeometry;
      const make = g.getAttribute('make');
      if (!make || /Torus|Capsule/.test(g.type)) return; // seams, rims and rings
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      const size = [max.x - min.x, max.y - min.y, max.z - min.z];
      const round = /Cylinder|Lathe|Sphere/.test(g.type);
      this.pieces.push({ what: NAMES[make.getX(0)], mesh: o, round, ball: /Sphere/.test(g.type) && size[0] > 12, along: round || size[1] > Math.max(size[0], size[2]) ? 1 : size[0] > size[2] ? 0 : 2, lo: [min.x, min.y, min.z], hi: [max.x, max.y, max.z], into: new Matrix4() });
    });
    // whose hand each point of the skin belongs to: 1 right, 2 left, with the wrist
    const bones = figure.geometry.getAttribute('skinIndex').array;
    const shares = figure.geometry.getAttribute('skinWeight').array;
    const whose = (...names: Parameters<typeof sideBone>[0][]) =>
      Uint8Array.from({ length: figure.side.length }, (_, i) => {
        for (const [k, s] of SIDES.entries()) for (let q = 0; q < 4; q++) if (shares[4 * i + q] > 25 && names.some((b) => sideBone(b, s) === bones[4 * i + q])) return k + 1;
        return 0;
      });
    this.hand = whose('hand', 'finger1', 'finger2', 'wrist');
    this.arm = whose('hand', 'finger1', 'finger2', 'wrist', 'upper1', 'upper2', 'elbow', 'fore1', 'fore2');
    const core = new Set([...TRUNK_BONES.map((_, i) => i), ...SIDES.flatMap((s) => [sideBone('clav', s), sideBone('hip1', s)])]);
    this.trunk = Uint8Array.from({ length: figure.side.length }, (_, i) => [0, 1, 2, 3].reduce((n, q) => n + (core.has(bones[4 * i + q]) ? shares[4 * i + q] : 0), 0) > 200 ? 1 : 0);
  }

  /** How things meet in one pose. */
  meet(P: Pose): Meeting {
    this.update(P);
    this.set.updateMatrixWorld(true);
    for (const p of this.pieces) p.into.copy(p.mesh.matrixWorld).invert();
    return { empty: SIDES.filter((s) => !this.lift.grip.open?.[s]).flatMap((s) => this.held(P, s)), ...this.skin(P) };
  }

  /** The middle of each piece of equipment that touches the floor in a pose, null for one that's off it: always the same pieces in the same order. */
  grounded(P: Pose): (V3 | null)[] {
    this.update(P);
    this.set.updateMatrixWorld(true);
    return this.pieces.map(({ mesh }) => {
      const { min, max } = box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
      return min.y < 0.8 ? [(min.x + max.x) / 2, 0, (min.z + max.z) / 2] : null;
    });
  }

  /** What turns as it goes: how far along the floor it is, how high its middle is, and how far it has turned (radians). */
  turning(P: Pose): { x: number; y: number; turn: number }[] {
    this.update(P);
    return this.set.children.filter((o) => o instanceof Group && o.rotation.z).map(({ position: { x, y }, rotation }) => ({ x, y, turn: rotation.z }));
  }

  /** Whether a closed hand is round something. */
  private held(P: Pose, side: Side): Meeting['empty'] {
    const h = P.arms[side].h;
    const line = heldLine(P, side, this.lift.grip);
    let best = { side, off: Infinity, turned: 0 };
    for (const p of this.pieces) {
      if (!p.round) continue;
      const a = v.set(...h).applyMatrix4(p.into).toArray() as unknown as V3;
      const b = v.set(...add(h, line)).applyMatrix4(p.into).toArray() as unknown as V3;
      const thick = (p.hi[0] - p.lo[0]) / 2;
      // a bar a fist can close round, that goes right through it
      if (thick < 0.9 || thick > 2.4 || a[1] < p.lo[1] + 2 || a[1] > p.hi[1] - 2) continue;
      const lean = angleBetween(sub(b, a), [0, 1, 0]);
      const off = Math.hypot(a[0], a[2]);
      if (off < best.off) best = { side, off, turned: Math.min(lean, 180 - lean) };
    }
    return best.off < 1.5 && best.turned < 12 ? [] : [best];
  }

  private skin(P: Pose): Omit<Meeting, 'empty'> {
    const { M, figure, hand } = this;
    skinMatrices(P, this.lift.grip, M);
    const at = figure.geometry.getAttribute('position').array;
    const bones = figure.geometry.getAttribute('skinIndex').array;
    const shares = figure.geometry.getAttribute('skinWeight').array;
    const facing = figure.geometry.getAttribute('normal').array;
    const deep: Meeting['deep'] = {};
    const floor = { body: 0, gear: 0 };
    /** for each bar, the nearest skin to each stretch of its middle line: how far, and whether the line is inside it */
    const lines = this.pieces.map((p) => {
      const r = (p.hi[0] - p.lo[0]) / 2;
      if (!p.round || p.what === 'pad' || r > BAR || p.hi[1] - p.lo[1] < STRETCH) return null;
      return { r, near: new Float64Array(Math.ceil((p.hi[1] - p.lo[1]) / STRETCH)).fill(1e3), skin: [] as { inside: boolean; at: V3 | null }[] };
    });
    const { open } = this.lift.grip;
    const under = SIDES.filter((s) => typeof open?.[s] === 'object' || open?.[s] === 'flat').map((side) => ({ side, plate: open?.[side] === 'flat', gap: Infinity }));
    const middle = SIDES.map((s) => P.arms[s].h);
    const fists = SIDES.map((side, k) => ({ side, k, near: Infinity, by: -Infinity, at: middle[k] })).filter(({ side }) => !this.lift.grip.open?.[side]);
    for (let i = 0; i < hand.length; i++) {
      const mine = hand[i] ? under.find((u) => u.side === SIDES[hand[i] - 1]) : null;
      // a hand is meant to touch what it holds; anything else is measured at every other point
      if (!hand[i] && i & 1) continue;
      let [x, y, z] = [0, 0, 0];
      const [a, b, c] = [at[3 * i], at[3 * i + 1], at[3 * i + 2]];
      for (let q = 0; q < 4; q++) {
        const w = shares[4 * i + q] / 255;
        if (!w) continue;
        const m = 16 * bones[4 * i + q];
        x += w * (M[m] * a + M[m + 4] * b + M[m + 8] * c + M[m + 12]);
        y += w * (M[m + 1] * a + M[m + 5] * b + M[m + 9] * c + M[m + 13]);
        z += w * (M[m + 2] * a + M[m + 6] * b + M[m + 10] * c + M[m + 14]);
      }
      if (mine) mine.gap = mine.plate ? mine.gap : Math.min(mine.gap, y);
      else floor.body = Math.max(floor.body, -y);
      for (const f of fists) {
        if (this.arm[i] === f.k + 1) continue;
        const to: V3 = [middle[f.k][0] - x, middle[f.k][1] - y, middle[f.k][2] - z];
        const far = Math.hypot(...to);
        if (far >= f.near) continue;
        const out = new Vector3();
        for (let q = 0; q < 4; q++) out.addScaledVector(v.fromArray(facing, 3 * i).transformDirection(turn.fromArray(M, 16 * bones[4 * i + q])), shares[4 * i + q]);
        Object.assign(f, { near: far, by: FIST + (out.x * to[0] + out.y * to[1] + out.z * to[2] < 0 ? far : -far), at: [x, y, z] });
      }
      const holds = !!hand[i] || SIDES.some((_, k) => Math.hypot(x - middle[k][0], y - middle[k][1], z - middle[k][2]) < 8);
      for (const [j, p] of this.pieces.entries()) {
        const line = mine && !mine.plate ? null : lines[j];
        if (holds && !mine && !line) continue;
        const l = v.set(x, y, z).applyMatrix4(p.into).toArray();
        if (line) {
          if (Math.hypot(l[0], l[2]) > 14) continue;
          const own = Math.floor((l[1] - p.lo[1]) / STRETCH);
          for (let n = Math.max(0, own - 1); n <= Math.min(line.near.length - 1, own + 1); n++) {
            const up = l[1] - p.lo[1] - (n + 0.5) * STRETCH;
            const far = Math.hypot(l[0], up, l[2]);
            if (far >= line.near[n]) continue;
            line.near[n] = far;
            // (a stretch with a hand round it is held, not run into)
            line.skin[n] = { inside: false, at: null };
            if (holds) continue;
            // which way the skin faces there, turned as its bones turn it
            const out = new Vector3();
            for (let q = 0; q < 4; q++) out.addScaledVector(v.fromArray(facing, 3 * i).transformDirection(turn.fromArray(M, 16 * bones[4 * i + q])), shares[4 * i + q]);
            out.transformDirection(p.into);
            line.skin[n] = { inside: out.x * l[0] + out.y * up + out.z * l[2] > 0, at: [x, y, z] };
          }
          continue;
        }
        // how far in from the nearest face; for something round, from its curved side
        const ends = Math.min(l[1] - p.lo[1], p.hi[1] - l[1]);
        const inside = Math.min(l[0] - p.lo[0], p.hi[0] - l[0], l[2] - p.lo[2], p.hi[2] - l[2]);
        const by = p.ball
          ? p.hi[0] - Math.hypot(...l)
          : p.round
          ? Math.min(ends, (p.hi[0] - p.lo[0]) / 2 - Math.hypot(l[0], l[2]))
          : p.what === 'pad' && this.trunk[i] && inside > 1 && l[1] > p.lo[1] - 8
            ? p.hi[1] - l[1]
            : Math.min(ends, inside);
        if (mine?.plate) {
          // off the face of a weight's plate
          if (p.round && p.what === 'iron' && Math.hypot(l[0], l[2]) < p.hi[0]) mine.gap = Math.min(mine.gap, -ends);
        } else if (mine) {
          // over the top of a pad: how high
          if (!p.round && l[0] > p.lo[0] && l[0] < p.hi[0] && l[2] > p.lo[2] && l[2] < p.hi[2] && l[1] > p.hi[1] - 3) mine.gap = Math.min(mine.gap, l[1] - p.hi[1]);
        } else if (by > (deep[p.what]?.by ?? 0)) deep[p.what] = { by, at: [x, y, z] };
      }
    }
    for (const [j, p] of this.pieces.entries()) {
      const line = lines[j];
      line?.skin.forEach(({ inside, at }, n) => {
        const by = line.r + (inside ? line.near[n] : -line.near[n]);
        if (at && by > (deep[p.what]?.by ?? 0)) deep[p.what] = { by, at };
      });
      // the lowest of its corners or, for something round, of its two rims
      const e = p.mesh.matrixWorld.elements;
      const r = (p.hi[0] - p.lo[0]) / 2;
      for (const y of p.ball ? [0] : [p.lo[1], p.hi[1]]) floor.gear = Math.max(floor.gear, -(e[13] + e[5] * y - (p.ball ? r : p.round ? r * Math.hypot(e[1], e[9]) : Math.abs(e[1]) * p.hi[0] + Math.abs(e[9]) * p.hi[2])));
    }
    return { under, fists, deep, floor };
  }

  /** The part of the lifter nearest a point, to say where something is. */
  static near(P: Pose, p: V3): string {
    const spots: [string, V3][] = [['head', P.head], ['neck', P.neck], ['chest', mix3(P.waist, P.neck, 0.5)], ['waist', P.waist], ['hips', P.hip]];
    for (const s of SIDES) {
      const [A, L] = [P.arms[s], P.legs[s]];
      spots.push([`${s} shoulder`, A.s], [`${s} upper arm`, mix3(A.s, A.e, 0.5)], [`${s} elbow`, A.e], [`${s} forearm`, mix3(A.e, A.w, 0.6)]);
      spots.push([`${s} hip`, L.hip], [`${s} thigh`, mix3(L.hip, L.knee, 0.35)], [`${s} thigh`, mix3(L.hip, L.knee, 0.7)], [`${s} knee`, L.knee], [`${s} shin`, mix3(L.knee, L.ankle, 0.5)], [`${s} ankle`, L.ankle], [`${s} foot`, L.ball]);
    }
    return spots.sort((a, b) => Math.hypot(...sub(a[1], p)) - Math.hypot(...sub(b[1], p)))[0][0];
  }

  dispose() {
    this.kit.dispose();
  }
}