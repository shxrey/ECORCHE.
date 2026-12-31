import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  Material,
  type IUniform,
  type Object3D,
} from 'three';
import { across, add, cross, DEG, madd, mul, norm, sub, type V3 } from '../math';
import type { Palette } from './palette';

/**
 * Gym equipment in 3D, to body.ts's measurements: brushed steel bars, bevelled
 * iron plates, stitched pads, cables that run. Anything that can come between
 * the viewer and the lifter (a near plate, a machine's tower) goes behind a
 * `Screen`, which turns to glass when it does.
 *
 * Everything shares one material that reads what it's made of point by point,
 * so a machine of sixty parts welds into a handful of draws.
 */

const Y = new Vector3(0, 1, 0);
/** sides to a soft strand */
const ROUND = 10;

/** Something that turns see-through when it stands between the viewer and the lifter. */
interface Screen {
  /** the direction it stands from the lifter */
  from: Vector3;
  material: MeshStandardMaterial;
  /** 1 when it's out of the way, 0 when it's right in front */
  solid: IUniform<number>;
}

/** What a piece is made of, and the screen it's behind, if any. */
export interface Stuff {
  /** its row in the shop's list of materials */
  id: number;
  screen: Screen | null;
  /** how much of it is left when it's right in front */
  least: number;
}

/** metalness, roughness, and whether it's brushed */
const MADE = {
  steel: [1, 0.42, 1],
  iron: [0.62, 0.5, 0],
  ironEdge: [0.9, 0.34, 0],
  pad: [0, 0.62, 0],
  stitch: [0, 0.8, 0],
  frame: [0.35, 0.48, 0],
  rubber: [0, 0.85, 0],
  cable: [0.8, 0.45, 0],
} as const;
export const NAMES = Object.keys(MADE) as (keyof typeof MADE)[];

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

const X = new Vector3();
const U = new Vector3();
const Z = new Vector3();
const turned = new Matrix4();
/**
 * Sets a thing down at a point with its own z along a line, and its y as near
 * `up` as that allows: a bar along the line through the hands, a handle along
 * a fist's own.
 */
export function lay(o: Object3D, at: V3, along: V3, up: V3 = [0, 1, 0]): void {
  const z = norm(along);
  let y = across(up, z);
  if (Math.hypot(...y) < 0.05) y = across([1, 0, 0], z);
  y = norm(y);
  o.position.set(...at);
  o.quaternion.setFromRotationMatrix(turned.makeBasis(X.set(...cross(y, z)), U.set(...y), Z.set(...z)));
}

const stuff = (name: keyof typeof MADE): Stuff => ({ id: NAMES.indexOf(name), screen: null, least: 1 });

/** The shop: what things are made of, their shapes, and everything to throw away at the end. */
export class Kit {
  readonly steel = stuff('steel');
  readonly iron = stuff('iron');
  readonly ironEdge = stuff('ironEdge');
  readonly pad = stuff('pad');
  readonly stitch = stuff('stitch');
  readonly frame = stuff('frame');
  readonly rubber = stuff('rubber');
  readonly cable = stuff('cable');
  private readonly screens: Screen[] = [];
  private readonly shapes = new Set<BufferGeometry>();
  private readonly all: MeshStandardMaterial[] = [];
  private readonly streaks = brushed();
  private readonly tint: IUniform<Color[]> = { value: NAMES.map(() => new Color()) };
  private readonly made = { value: NAMES.map((n) => new Vector3(...MADE[n])) };
  private readonly shop = this.mix({ value: 1 });

  /** The one material, with its own say in how solid it is. */
  private mix(solid: IUniform<number>): MeshStandardMaterial {
    const m = new MeshStandardMaterial();
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTint: this.tint, uMade: this.made, uStreaks: { value: this.streaks }, uSolid: solid });
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 make;
          uniform vec3 uTint[${NAMES.length}];
          uniform vec3 uMade[${NAMES.length}];
          uniform float uSolid;
          varying vec4 vTint;
          varying vec3 vMade;
          varying vec2 vRun;`,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = vec4(uTint[int(make.x)], mix(make.y / 255.0, 1.0, uSolid)); vMade = uMade[int(make.x)]; vRun = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uStreaks;\nvarying vec4 vTint;\nvarying vec3 vMade;\nvarying vec2 vRun;')
        .replace('#include <color_fragment>', 'diffuseColor = vTint;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMade.y * mix(1.0, texture2D(uStreaks, vRun).g, vMade.z);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMade.x;');
    };
    this.all.push(m);
    return m;
  }
  keep<T extends BufferGeometry>(g: T): T {
    this.shapes.add(g);
    return g;
  }
  mesh(g: BufferGeometry, of: Stuff | Material, parent: Object3D, shadow = true): Mesh {
    if (!(of instanceof Material)) {
      const n = g.getAttribute('position').count;
      const make = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) make.set([of.id, Math.round(of.least * 255)], i * 4);
      g.setAttribute('make', new BufferAttribute(make, 4));
    }
    const o = new Mesh(g, of instanceof Material ? of : (of.screen?.material ?? this.shop));
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }

  /** A place for things that turn to glass together, standing this way from the lifter: gives what's behind it its material and how much of it stays. */
  screen(from: V3): (of: Stuff, least: number) => Stuff {
    const solid = { value: 1 };
    const material = this.mix(solid);
    material.transparent = true; // always, so turning to glass never compiles a new shader mid-drag
    const screen = { from: new Vector3(...from).normalize(), material, solid };
    this.screens.push(screen);
    return (of, least) => ({ id: of.id, screen, least });
  }

  /** Turns what's in the way to glass, given the direction from the lifter to the viewer. */
  see(toViewer: Vector3) {
    for (const s of this.screens) {
      const t = Math.min(1, Math.max(0, (s.from.dot(toViewer) - 0.42) / 0.38));
      s.solid.value = 1 - t * t * (3 - 2 * t);
      s.material.depthWrite = s.solid.value > 0.985;
    }
  }

  paint(p: Palette) {
    const is: Record<keyof typeof MADE, string> = {
      steel: p.steel,
      iron: p.iron,
      ironEdge: p.ironEdge,
      pad: p.pad,
      stitch: p.stitch,
      frame: p.frame,
      rubber: p.light ? '#1E211B' : '#0E100C',
      cable: p.light ? '#4B5148' : '#9AA196',
    };
    NAMES.forEach((n, i) => this.tint.value[i].set(is[n]));
  }

  dispose() {
    for (const g of this.shapes) g.dispose();
    for (const m of this.all) m.dispose();
    this.streaks.dispose();
  }

  /**
   * Joins what's in a group into one mesh per material: a machine of sixty
   * parts then costs the phone two or three draws, not sixty. A group inside
   * marked `moves` is left whole (and joined by itself).
   */
  weld(root: Object3D, moving = true): void {
    root.updateMatrixWorld(true);
    const home = new Matrix4().copy(root.matrixWorld).invert();
    const lots = new Map<Material, Mesh[]>();
    const inner: Object3D[] = [];
    const walk = (o: Object3D) => {
      for (const c of o.children) {
        if (c.userData.moves) inner.push(c);
        else if (c instanceof Mesh) {
          const m = c.material as Material;
          if (!lots.has(m)) lots.set(m, []);
          lots.get(m)!.push(c);
        } else walk(c);
      }
    };
    walk(root);
    const v = new Vector3();
    const m = new Matrix4();
    const turn = new Matrix3();
    for (const [material, lot] of lots) {
      const count = lot.reduce((n, o) => n + o.geometry.getAttribute('position').count, 0);
      const size = lot.reduce((n, o) => n + o.geometry.getIndex()!.count, 0);
      const pos = new Float32Array(count * 3);
      const nrm = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const make = new Uint8Array(count * 4);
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
        const what = g.getAttribute('make');
        if (what) make.set(what.array, at * 4);
        const ix = g.getIndex()!;
        for (let i = 0; i < ix.count; i++) index[to++] = ix.getX(i) + at;
        at += p.count;
      }
      const g = this.keep(new BufferGeometry());
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('normal', new BufferAttribute(nrm, 3));
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      if (!(material instanceof ShaderMaterial)) g.setAttribute('make', new BufferAttribute(make, 4));
      g.setIndex(new BufferAttribute(index, 1));
      const one = new Mesh(g, material);
      one.castShadow = lot.some((o) => o.castShadow);
      one.receiveShadow = true;
      for (const o of lot) {
        o.removeFromParent();
        this.shapes.delete(o.geometry); // never drawn, and a big machine's come to 2 MB
      }
      root.add(one);
    }
    root.matrixAutoUpdate = moving;
    for (const c of inner) this.weld(c);
  }

  /* ---------- pieces ---------- */

  /** A round rod from a to b. */
  rod(a: V3, b: V3, r: number, m: Stuff | Material, parent: Object3D, sides = 20): Mesh {
    const A = new Vector3(...a);
    const B = new Vector3(...b);
    const l = A.distanceTo(B);
    const o = this.mesh(this.keep(new CylinderGeometry(r, r, l, sides, 1)), m, parent);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(Y, B.sub(A).normalize());
    return o;
  }

  /** A square steel tube from a to b. */
  beam(a: V3, b: V3, w: number, d: number, m: Stuff | Material, parent: Object3D): Mesh {
    const A = new Vector3(...a);
    const B = new Vector3(...b);
    const l = A.distanceTo(B);
    const o = this.mesh(this.keep(roundedBox(w, l, d, 0.7, 2)), m, parent);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(Y, B.sub(A).normalize());
    return o;
  }

  /** A stitched pad: the middle of its top at `top`, l long (x), w wide (z), t thick; tipped so many degrees, its far end (+x) up. */
  padAt(top: V3, l: number, w: number, t: number, parent: Object3D, tip = 0): Group {
    const g = new Group();
    this.mesh(this.keep(roundedBox(l, t, w, Math.min(2.6, t * 0.42), 4)), this.pad, g);
    // the base board
    const board = this.mesh(this.keep(roundedBox(l - 2.4, 1.6, w - 2.4, 0.6, 2)), this.frame, g);
    board.position.y = -t / 2 - 0.5;
    // a seam round the top, stitch by stitch
    const inX = l / 2 - 3.2;
    const inZ = w / 2 - 3.2;
    const every = 1.9;
    const thread = this.keep(new CapsuleGeometry(0.17, 0.95, 2, 6).rotateZ(Math.PI / 2));
    const run = (long: number, f: (u: number) => [number, number, number]) => {
      const n = Math.round((long * 2) / every);
      for (let i = 0; i < n; i++) {
        const [x, z, turn] = f((i + 0.5) / n);
        const o = this.mesh(thread, this.stitch, g, false);
        o.position.set(x, t / 2 - 0.02, z);
        o.rotation.y = turn;
        o.scale.y = 0.7;
      }
    };
    for (const s of [-1, 1]) {
      run(inX, (u) => [-inX + 2 * inX * u, s * inZ, 0]);
      run(inZ, (u) => [s * inX, -inZ + 2 * inZ * u, Math.PI / 2]);
    }
    // the welt the seam pulls in
    for (const s of [-1, 1]) {
      const a = this.mesh(this.keep(new CapsuleGeometry(0.26, inX * 2 + 1.6, 2, 6)), this.rubber, g, false);
      a.rotation.z = Math.PI / 2;
      a.position.set(0, t / 2 - 0.16, s * (inZ + 0.62));
      const b = this.mesh(this.keep(new CapsuleGeometry(0.26, inZ * 2 + 1.6, 2, 6)), this.rubber, g, false);
      b.rotation.x = Math.PI / 2;
      b.position.set(s * (inX + 0.62), t / 2 - 0.16, 0);
    }
    const a = tip * DEG;
    g.rotation.z = a;
    g.position.set(top[0] + (Math.sin(a) * t) / 2, top[1] - (Math.cos(a) * t) / 2, top[2]);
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
    return this.turnedShape(half, 72);
  }

  /** Something turned on a lathe, the same both ways up: half its cross-section (from the hole out), from its middle. */
  private turnedShape(half: [number, number][], round: number): BufferGeometry {
    const pts = [...half.map(([x, y]) => new Vector2(x, -y)), ...[...half].reverse().map(([x, y]) => new Vector2(x, y))];
    // every corner twice, so the bevels stay crisp
    const crisp = pts.flatMap((p, i) => (i && i < pts.length - 1 ? [p, p.clone()] : [p]));
    const g = new LatheGeometry(crisp, round);
    g.computeVertexNormals();
    return this.keep(g);
  }

  /**
   * A loaded barbell lying along z about its own middle. Each end's plates
   * are a screen: seen from that side they turn to glass. A bar that isn't
   * straight has `bends`: how far out each is, and how high (cm), from the
   * middle to where it runs level into the plates.
   */
  barbell(o: { half: number; sleeve: number; plates: [number, number, number][]; bends?: [number, number][]; ghost?: Material }): Group {
    const g = new Group();
    const steel = o.ghost ?? this.steel;
    const bends = o.bends ?? [];
    const [mid, up] = bends[0] ?? [o.sleeve, 0];
    const level = bends[bends.length - 1]?.[1] ?? 0;
    this.rod([0, up, -mid], [0, up, mid], 1.4, steel, g, 24).castShadow = !o.ghost;
    for (const k of [-1, 1])
      bends.forEach(([z, y], i) => {
        const [z1, y1] = bends[i + 1] ?? [o.sleeve, level];
        this.ball([0, y, k * z], 1.4, steel, g);
        this.rod([0, y, k * z], [0, y1, k * z1], 1.4, steel, g, 24);
      });
    const shapes = new Map<string, BufferGeometry>();
    for (const k of [-1, 1] as const) {
      const side = new Group();
      const near = o.ghost ? null : this.screen([0, 0, k]);
      const [iron, edge, sleeve] = near ? [near(this.iron, 0.1), near(this.ironEdge, 0.1), near(this.steel, 0.35)] : [o.ghost!, o.ghost!, o.ghost!];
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
      if (near) {
        const last = o.plates[o.plates.length - 1];
        const hoop = this.mesh(this.keep(new TorusGeometry(last[1] * 0.985, 0.3, 8, 96)), near(this.ironEdge, 0.5), side, false);
        hoop.position.z = k * (last[0] + last[2] / 2 - 0.35);
        // the spring collar that holds them on
        const clip = this.rod([0, 0, k * (last[0] + last[2] / 2 + 0.3)], [0, 0, k * (last[0] + last[2] / 2 + 2.6)], 3.3, edge, side, 28);
        clip.castShadow = false;
      }
      side.position.y = level;
      g.add(side);
    }
    this.weld(g);
    return g;
  }

  /** A dumbbell lying along z about the middle of its handle: bevelled round heads, half the length `half`. */
  dumbbell(o: { half?: number; r?: number; ghost?: Material } = {}): Group {
    const { half = 14, r = 7.5, ghost } = o;
    const g = new Group();
    const thick = Math.min(7, half - 6.2);
    this.rod([0, 0, 2 - half], [0, 0, half - 2], 1.45, ghost ?? this.steel, g, 20);
    if (!ghost) {
      // the grip swells in the middle, and the collars stop the hand short of the heads
      for (const k of [-1, 1]) this.rod([0, 0, k * (half - thick - 0.9)], [0, 0, k * (half - thick + 0.2)], 2.3, this.steel, g, 20);
      const swell = this.ball([0, 0, 0], 1.75, this.steel, g);
      swell.scale.z = 2.6;
    }
    const h = thick / 2;
    const lip = Math.min(1.5, h * 0.5);
    const head = ghost
      ? this.keep(new CylinderGeometry(r, r, thick, 28, 1, true))
      : this.turnedShape(
          [
            [0.4, h * 0.86],
            [r * 0.52, h * 0.86],
            [r * 0.6, h],
            [r - lip, h],
            [r - lip * 0.25, h - lip * 0.35],
            [r, h - lip],
          ],
          40,
        );
    for (const k of [-1, 1]) {
      const p = this.mesh(head, ghost ?? this.iron, g);
      p.rotation.x = Math.PI / 2;
      p.position.z = k * (half - h);
      if (ghost) continue;
      const ring = this.mesh(this.keep(new TorusGeometry(r * 0.57, 0.14, 6, 40)), this.ironEdge, g, false);
      ring.position.z = k * (half - 0.05);
    }
    this.weld(g);
    return g;
  }

  /** A D-handle: its grip along z where the hand is, its strap meeting the cable `reach` up its y. */
  dHandle(o: { half?: number; reach?: number; ghost?: Material } = {}): Group {
    const { half = 6.4, reach = 13, ghost } = o;
    const g = new Group();
    const steel = ghost ?? this.steel;
    this.rod([0, 0, -half], [0, 0, half], 1.55, ghost ?? this.rubber, g, 20);
    for (const k of [-1, 1]) {
      this.rod([0, 0, k * half], [0, 0, k * (half + 1.1)], 1.9, steel, g, 20);
      this.rod([0, 0.4, k * (half + 0.6)], [0, reach - 2, k * 1.1], 0.55, steel, g, 10);
    }
    const eye = this.mesh(this.keep(new TorusGeometry(1.5, 0.42, 8, 24)), steel, g, false);
    eye.position.y = reach - 0.9;
    this.weld(g);
    return g;
  }

  /** The end of a triceps rope in one hand: a strand along z with its knob past the little finger (−z). */
  ropeEnd(ghost?: Material): Group {
    const g = new Group();
    this.rod([0, 0, -5.4], [0, 0, 6], 1.5, ghost ?? this.rubber, g, 16);
    this.ball([0, 0, -6.4], 2.35, ghost ?? this.rubber, g).scale.z = 1.15;
    this.weld(g);
    return g;
  }

  /** A strap round a limb that lies along z. */
  cuff(r: number, w = 6): Group {
    const g = new Group();
    const band = this.mesh(this.keep(new CylinderGeometry(r, r, w, 28, 1, true)), this.pad, g);
    band.rotation.x = Math.PI / 2;
    for (const k of [-1, 1]) {
      const hem = this.mesh(this.keep(new TorusGeometry(r, 0.32, 6, 28)), this.stitch, g, false);
      hem.position.z = (k * w) / 2;
    }
    const ring = this.mesh(this.keep(new TorusGeometry(1.5, 0.36, 8, 20)), this.steel, g, false);
    ring.position.y = -r - 1.2;
    ring.rotation.y = Math.PI / 2;
    this.weld(g);
    return g;
  }

  /** A ring lying round the z axis. */
  hoop(at: V3, r: number, thick: number, of: Stuff | Material, parent: Object3D): Mesh {
    const o = this.mesh(this.keep(new TorusGeometry(r, thick, 10, 72)), of, parent, false);
    o.position.set(...at);
    return o;
  }

  /** One weight plate, its hole along z. */
  plate(r = 22.5, t = 4.6, iron: Stuff = this.iron, edge: Stuff = this.ironEdge): Group {
    const g = new Group();
    this.mesh(this.plateShape(r, t), iron, g).rotation.x = Math.PI / 2;
    for (const k of [-1, 1]) this.mesh(this.keep(new TorusGeometry(r * 0.9, 0.16, 6, 72)), edge, g, false).position.z = k * (t / 2 + 0.02);
    this.weld(g);
    return g;
  }

  /** A cable (or a rope's strand, or a chain) that can be re-strung every frame. */
  cableLine(parent: Object3D, r = 0.42, of: Stuff = this.cable): (a: V3, b: V3) => void {
    const o = this.mesh(this.keep(new CylinderGeometry(r, r, 1, r > 1 ? 14 : 8, 1)), of, parent);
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

  /** Soft strands (a rope's) that bend through points which move every frame, all drawn as one piece: gives each strand's points, the same number every time. */
  strands(parent: Object3D, count: number, r: number, of: Stuff | Material): (paths: V3[][]) => void {
    let mesh: Mesh | null = null;
    const start = (points: number) => {
      const g = this.keep(new BufferGeometry());
      const n = count * points * ROUND;
      g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage));
      g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
      const index: number[] = [];
      for (let k = 0; k < count; k++)
        for (let i = 0; i < points - 1; i++)
          for (let j = 0; j < ROUND; j++) {
            const at = (a: number, b: number) => (k * points + a) * ROUND + (b % ROUND);
            index.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
          }
      g.setIndex(index);
      const o = this.mesh(g, of, parent);
      o.userData.moves = true;
      o.frustumCulled = false; // its shape moves, not its place
      return o;
    };
    return (paths) => {
      mesh ??= start(paths[0].length);
      const [pos, nrm] = ['position', 'normal'].map((a) => mesh!.geometry.getAttribute(a) as BufferAttribute);
      let v = 0;
      for (const path of paths) {
        // a direction square to the strand, carried along it so it never twists
        let side: V3 = [0, 0, 1];
        path.forEach((p, i) => {
          const along = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
          side = across(side, along);
          side = norm(Math.hypot(...side) < 0.05 ? across([1, 0, 0], along) : side);
          const other = cross(along, side);
          for (let j = 0; j < ROUND; j++, v++) {
            const a = (2 * Math.PI * j) / ROUND;
            const out = add(mul(side, Math.cos(a)), mul(other, Math.sin(a)));
            nrm.setXYZ(v, ...out);
            pos.setXYZ(v, ...madd(p, out, r));
          }
        });
      }
      pos.needsUpdate = nrm.needsUpdate = true;
    };
  }

  /** A pulley wheel in its bracket, turning in the x–y plane. */
  pulley(at: V3, r: number, parent: Object3D, wheel: Stuff = this.steel, cheeks: Stuff = this.frame): Group {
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

  ball(at: V3, r: number, m: Stuff | Material, parent: Object3D): Mesh {
    const o = this.mesh(this.keep(new SphereGeometry(r, 20, 14)), m, parent);
    o.position.set(...at);
    return o;
  }

  box(at: V3, size: V3, r: number, m: Stuff | Material, parent: Object3D): Mesh {
    const o = this.mesh(this.keep(roundedBox(size[0], size[1], size[2], r, 2)), m, parent);
    o.position.set(...at);
    return o;
  }
}
