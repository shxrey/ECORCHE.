import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import type { V3 } from '../math';
import type { Palette } from './palette';

/**
 * Gym equipment in 3D, to body.ts's measurements: brushed steel bars, bevelled
 * iron plates, stitched pads, cables that run. Anything that can come between
 * the viewer and the lifter (a near plate, a machine's tower) goes in a
 * `Screen`, which turns to glass when it does.
 */

const Y = new Vector3(0, 1, 0);

/** Something that turns see-through when it stands between the viewer and the lifter. */
export interface Screen {
  /** the direction it stands from the lifter */
  from: Vector3;
  materials: MeshStandardMaterial[];
  /** how much of it is left when it's right in front */
  least: number;
}

/** A box with rounded edges. */
function roundedBox(w: number, h: number, d: number, r: number, seg = 3): BufferGeometry {
  const n = seg * 2 + 1;
  const g = new BoxGeometry(1, 1, 1, n, n, n);
  const p = g.getAttribute('position');
  const q = g.getAttribute('normal');
  const v = new Vector3();
  const c = new Vector3();
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // the outer rings of the grid make the corners; the middle stays flat
    const at = (x: number, k: number) => {
      const s = Math.round((x + 0.5) * n);
      const side = s <= seg ? -1 : 1;
      const t = s <= seg ? 1 - s / seg : (s - seg - 1) / seg;
      return { core: side * half[k], lean: side * Math.tan((t * Math.PI) / 4) };
    };
    const [a, b, e] = [at(v.x, 0), at(v.y, 1), at(v.z, 2)];
    const m = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
    c.set(a.core, b.core, e.core);
    v.set(m[0] > 0.499 ? Math.sign(v.x) : a.lean, m[1] > 0.499 ? Math.sign(v.y) : b.lean, m[2] > 0.499 ? Math.sign(v.z) : e.lean).normalize();
    q.setXYZ(i, v.x, v.y, v.z);
    c.addScaledVector(v, r);
    p.setXYZ(i, c.x, c.y, c.z);
  }
  g.computeBoundingSphere();
  return g;
}

/** Fine streaks along one direction, for brushed steel. */
function brushed(): DataTexture {
  const w = 8;
  const h = 256;
  const d = new Uint8Array(w * h * 4);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) & 1023) / 1023;
  let v = 0.5;
  for (let y = 0; y < h; y++) {
    v = v * 0.45 + rnd() * 0.55;
    for (let x = 0; x < w; x++) {
      const k = Math.round(150 + 105 * (v * 0.86 + rnd() * 0.14));
      d.set([k, k, k, 255], (y * w + x) * 4);
    }
  }
  const t = new DataTexture(d, w, h);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** The shop: shared materials and shapes, and everything to throw away at the end. */
export class Kit {
  readonly screens: Screen[] = [];
  private readonly shapes: BufferGeometry[] = [];
  private readonly all: MeshStandardMaterial[] = [];
  private readonly streaks = brushed();
  readonly steel = this.mat({ metalness: 1, roughness: 0.42, roughnessMap: this.streaks });
  readonly iron = this.mat({ metalness: 0.62, roughness: 0.5 });
  readonly ironEdge = this.mat({ metalness: 0.9, roughness: 0.34 });
  readonly pad = this.mat({ metalness: 0, roughness: 0.62 });
  readonly stitch = this.mat({ metalness: 0, roughness: 0.8 });
  readonly frame = this.mat({ metalness: 0.35, roughness: 0.48 });
  readonly rubber = this.mat({ metalness: 0, roughness: 0.85 });
  readonly cable = this.mat({ metalness: 0.8, roughness: 0.45 });
  private readonly clones: [MeshStandardMaterial, MeshStandardMaterial][] = [];

  mat(o: ConstructorParameters<typeof MeshStandardMaterial>[0]): MeshStandardMaterial {
    const m = new MeshStandardMaterial(o);
    this.all.push(m);
    return m;
  }
  keep<T extends BufferGeometry>(g: T): T {
    this.shapes.push(g);
    return g;
  }
  mesh(g: BufferGeometry, m: Material, parent: Object3D, shadow = true): Mesh {
    const o = new Mesh(g, m);
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }

  /** Copies of these materials that can turn to glass together. */
  screen(from: V3, least: number, ...of: MeshStandardMaterial[]): MeshStandardMaterial[] {
    const own = of.map((m) => {
      const c = m.clone();
      c.transparent = true; // always, so turning to glass never compiles a new shader mid-drag
      this.all.push(c);
      this.clones.push([m, c]);
      return c;
    });
    this.screens.push({ from: new Vector3(...from).normalize(), materials: own, least });
    return own;
  }

  /** Turns what's in the way to glass, given the direction from the lifter to the viewer. */
  see(toViewer: Vector3) {
    for (const s of this.screens) {
      const t = Math.min(1, Math.max(0, (s.from.dot(toViewer) - 0.42) / 0.38));
      const o = 1 - (1 - s.least) * t * t * (3 - 2 * t);
      for (const m of s.materials) {
        m.depthWrite = o > 0.985;
        m.opacity = o;
      }
    }
  }

  paint(p: Palette) {
    this.steel.color.set(p.steel);
    this.iron.color.set(p.iron);
    this.ironEdge.color.set(p.ironEdge);
    this.pad.color.set(p.pad);
    this.stitch.color.set(p.stitch);
    this.frame.color.set(p.frame);
    this.rubber.color.set(p.light ? '#1E211B' : '#0E100C');
    this.cable.color.set(p.light ? '#4B5148' : '#9AA196');
    for (const [from, to] of this.clones) to.color.copy(from.color);
  }

  dispose() {
    for (const g of this.shapes) g.dispose();
    for (const m of this.all) m.dispose();
    this.streaks.dispose();
  }

  /**
   * Joins what's in a group into one mesh per material: a machine of sixty
   * parts then costs the phone four or five draws, not sixty. A group inside
   * marked `moves` is left whole (and joined by itself).
   */
  weld(root: Object3D, moving = true): void {
    root.updateMatrixWorld(true);
    const home = new Matrix4().copy(root.matrixWorld).invert();
    const lots = new Map<string, Mesh[]>();
    const inner: Object3D[] = [];
    const walk = (o: Object3D) => {
      for (const c of o.children) {
        if (c.userData.moves) inner.push(c);
        else if (c instanceof Mesh && !(c instanceof InstancedMesh)) {
          const id = `${(c.material as Material).uuid}|${c.castShadow}|${c.receiveShadow}`;
          lots.set(id, [...(lots.get(id) ?? []), c]);
        } else walk(c);
      }
    };
    walk(root);
    const v = new Vector3();
    const m = new Matrix4();
    const turn = new Matrix3();
    for (const lot of lots.values()) {
      const count = lot.reduce((n, o) => n + o.geometry.getAttribute('position').count, 0);
      const size = lot.reduce((n, o) => n + o.geometry.getIndex()!.count, 0);
      const pos = new Float32Array(count * 3);
      const nrm = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const index = new Uint32Array(size);
      let at = 0;
      let to = 0;
      for (const o of lot) {
        const g = o.geometry;
        m.multiplyMatrices(home, o.matrixWorld);
        turn.getNormalMatrix(m);
        const [p, q, w] = ['position', 'normal', 'uv'].map((k) => g.getAttribute(k));
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (at + i) * 3);
          v.fromBufferAttribute(q, i).applyMatrix3(turn).normalize().toArray(nrm, (at + i) * 3);
          uv[(at + i) * 2] = w.getX(i);
          uv[(at + i) * 2 + 1] = w.getY(i);
        }
        const ix = g.getIndex()!;
        for (let i = 0; i < ix.count; i++) index[to++] = ix.getX(i) + at;
        at += p.count;
      }
      const g = this.keep(new BufferGeometry());
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('normal', new BufferAttribute(nrm, 3));
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      g.setIndex(new BufferAttribute(index, 1));
      const one = new Mesh(g, lot[0].material);
      one.castShadow = lot[0].castShadow;
      one.receiveShadow = lot[0].receiveShadow;
      for (const o of lot) {
        o.removeFromParent();
        o.geometry.dispose();
      }
      root.add(one);
    }
    root.matrixAutoUpdate = moving;
    for (const c of inner) this.weld(c);
  }

  /* ---------- pieces ---------- */

  /** A round rod from a to b. */
  rod(a: V3, b: V3, r: number, m: Material, parent: Object3D, sides = 20): Mesh {
    const A = new Vector3(...a);
    const B = new Vector3(...b);
    const l = A.distanceTo(B);
    const o = this.mesh(this.keep(new CylinderGeometry(r, r, l, sides, 1)), m, parent);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(Y, B.sub(A).normalize());
    return o;
  }

  /** A square steel tube from a to b. */
  beam(a: V3, b: V3, w: number, d: number, m: Material, parent: Object3D): Mesh {
    const A = new Vector3(...a);
    const B = new Vector3(...b);
    const l = A.distanceTo(B);
    const o = this.mesh(this.keep(roundedBox(w, l, d, 0.7, 2)), m, parent);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(Y, B.sub(A).normalize());
    return o;
  }

  /** A stitched pad: the middle of its top at `top`, l long (x), w wide (z), t thick. */
  padAt(top: V3, l: number, w: number, t: number, parent: Object3D): Group {
    const g = new Group();
    this.mesh(this.keep(roundedBox(l, t, w, Math.min(2.6, t * 0.42), 4)), this.pad, g);
    // the base board
    const board = this.mesh(this.keep(roundedBox(l - 2.4, 1.6, w - 2.4, 0.6, 2)), this.frame, g);
    board.position.y = -t / 2 - 0.5;
    // a seam round the top, stitch by stitch
    const inX = l / 2 - 3.2;
    const inZ = w / 2 - 3.2;
    const at: [number, number, number][] = [];
    const every = 1.9;
    const run = (n: number, f: (u: number) => [number, number, number]) => {
      for (let i = 0; i < n; i++) at.push(f((i + 0.5) / n));
    };
    const nx = Math.round((inX * 2) / every);
    const nz = Math.round((inZ * 2) / every);
    for (const s of [-1, 1]) {
      run(nx, (u) => [-inX + 2 * inX * u, s * inZ, 0]);
      run(nz, (u) => [s * inX, -inZ + 2 * inZ * u, Math.PI / 2]);
    }
    const thread = this.keep(new CapsuleGeometry(0.17, 0.95, 2, 6));
    thread.rotateZ(Math.PI / 2);
    const seam = new InstancedMesh(thread, this.stitch, at.length);
    const m = new Matrix4();
    const q = new Quaternion();
    at.forEach(([x, z, a], i) => seam.setMatrixAt(i, m.compose(new Vector3(x, t / 2 - 0.02, z), q.setFromAxisAngle(Y, a), new Vector3(1, 0.7, 1))));
    seam.receiveShadow = true;
    g.add(seam);
    // the welt the seam pulls in
    for (const s of [-1, 1]) {
      const a = this.mesh(this.keep(new CapsuleGeometry(0.26, inX * 2 + 1.6, 2, 6)), this.rubber, g, false);
      a.rotation.z = Math.PI / 2;
      a.position.set(0, t / 2 - 0.16, s * (inZ + 0.62));
      const b = this.mesh(this.keep(new CapsuleGeometry(0.26, inZ * 2 + 1.6, 2, 6)), this.rubber, g, false);
      b.rotation.x = Math.PI / 2;
      b.position.set(s * (inX + 0.62), t / 2 - 0.16, 0);
    }
    g.position.set(top[0], top[1] - t / 2, top[2]);
    parent.add(g);
    return g;
  }

  /** An iron plate's cross-section turned round its hole: a raised, bevelled rim, a dished web and a hub. */
  private plateShape(r: number, t: number): BufferGeometry {
    const h = t / 2;
    const half: [number, number][] = [
      [2.6, h * 0.98],
      [4.9, h * 0.98],
      [5.4, h * 0.8],
      [5.8, h * 0.42],
      [r * 0.72, h * 0.36],
      [r * 0.795, h * 0.42],
      [r * 0.83, h * 0.86],
      [r * 0.85, h],
      [r * 0.955, h],
      [r * 0.985, h * 0.82],
      [r, h * 0.56],
    ];
    const pts = [...half.map(([x, y]) => new Vector2(x, -y)), ...half.reverse().map(([x, y]) => new Vector2(x, y))];
    // every corner twice, so the bevels stay crisp
    const crisp = pts.flatMap((p, i) => (i && i < pts.length - 1 ? [p, p.clone()] : [p]));
    const g = new LatheGeometry(crisp, 72);
    g.computeVertexNormals();
    return this.keep(g);
  }

  /**
   * A loaded barbell lying along z about its own middle. Each end's plates
   * are a screen: seen from that side they turn to glass.
   */
  barbell(o: { half: number; sleeve: number; plates: [number, number, number][]; ghost?: Material }): Group {
    const g = new Group();
    const steel = o.ghost ?? this.steel;
    const shaft = this.rod([0, 0, -o.sleeve], [0, 0, o.sleeve], 1.4, steel, g, 24);
    shaft.castShadow = !o.ghost;
    const shapes = new Map<string, BufferGeometry>();
    for (const k of [-1, 1] as const) {
      const side = new Group();
      const [iron, edge] = o.ghost ? [o.ghost, o.ghost] : this.screen([0, 0, k], 0.1, this.iron, this.ironEdge);
      const [sleeve] = o.ghost ? [o.ghost] : this.screen([0, 0, k], 0.35, this.steel);
      this.rod([0, 0, k * (o.sleeve - 1)], [0, 0, k * o.half], 2.45, sleeve, side, 28);
      const collar = this.rod([0, 0, k * (o.sleeve - 2.4)], [0, 0, k * o.sleeve], 3.5, sleeve, side, 28);
      collar.castShadow = false;
      for (const [off, r, t] of o.plates) {
        const id = `${r}|${t}`;
        // a ghost plate is its rim alone: a second disc inside the real one would only muddle both
        const shape = shapes.get(id) ?? (o.ghost ? this.keep(new TorusGeometry(r * 0.96, 0.9, 10, 72).rotateX(Math.PI / 2)) : this.plateShape(r, t));
        shapes.set(id, shape);
        const p = this.mesh(shape, iron, side);
        p.rotation.x = Math.PI / 2;
        p.position.z = k * off;
        if (!o.ghost) {
          // a turned line just inside the rim, and the rim's own edge, which stays when the plate is glass
          const ring = this.mesh(this.keep(new TorusGeometry(r * 0.9, 0.16, 6, 72)), edge, side, false);
          ring.position.z = k * (off + t / 2 + 0.02);
        }
      }
      if (!o.ghost) {
        const [last] = [o.plates[o.plates.length - 1]];
        const [rim] = this.screen([0, 0, k], 0.5, this.ironEdge);
        const hoop = this.mesh(this.keep(new TorusGeometry(last[1] * 0.985, 0.3, 8, 96)), rim, side, false);
        hoop.position.z = k * (last[0] + last[2] / 2 - 0.35);
        // the spring collar that holds them on
        const clip = this.rod([0, 0, k * (last[0] + last[2] / 2 + 0.3)], [0, 0, k * (last[0] + last[2] / 2 + 2.6)], 3.3, edge, side, 28);
        clip.castShadow = false;
      }
      g.add(side);
    }
    this.weld(g);
    return g;
  }

  /** A cable that can be re-strung every frame. */
  cableLine(parent: Object3D, r = 0.42): (a: V3, b: V3) => void {
    const o = this.mesh(this.keep(new CylinderGeometry(r, r, 1, 8, 1)), this.cable, parent);
    o.userData.moves = true;
    const A = new Vector3();
    const B = new Vector3();
    return (a, b) => {
      A.set(...a);
      B.set(...b);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.scale.set(1, Math.max(0.01, A.distanceTo(B)), 1);
      o.quaternion.setFromUnitVectors(Y, B.sub(A).normalize());
    };
  }

  /** A pulley wheel in its bracket, turning in the x–y plane. */
  pulley(at: V3, r: number, parent: Object3D, wheel: Material = this.steel, cheeks: Material = this.frame): Group {
    const g = new Group();
    const rim = new LatheGeometry(
      [
        [1, -1.1],
        [r, -1.1],
        [r * 0.8, -0.2],
        [r * 0.8, 0.2],
        [r, 1.1],
        [1, 1.1],
      ].map(([x, y]) => new Vector2(x, y)),
      40,
    );
    const w = this.mesh(this.keep(rim), wheel, g);
    w.rotation.x = Math.PI / 2;
    this.rod([0, 0, -2.6], [0, 0, 2.6], 0.9, this.steel, g, 14);
    for (const k of [-1, 1]) {
      const c = this.mesh(this.keep(roundedBox(3.4, r * 2 + 2.6, 0.8, 0.35, 2)), cheeks, g);
      c.position.set(0, r * 0.45, k * 1.9);
    }
    g.position.set(...at);
    parent.add(g);
    return g;
  }

  ball(at: V3, r: number, m: Material, parent: Object3D): Mesh {
    const o = this.mesh(this.keep(new SphereGeometry(r, 20, 14)), m, parent);
    o.position.set(...at);
    return o;
  }

  box(at: V3, size: V3, r: number, m: Material, parent: Object3D): Mesh {
    const o = this.mesh(this.keep(roundedBox(size[0], size[1], size[2], r, 2)), m, parent);
    o.position.set(...at);
    return o;
  }
}
