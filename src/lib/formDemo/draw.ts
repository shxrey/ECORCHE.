import { BODY, SIDES, sign, type Frame, type Pose, type Side } from './body';
import { add, clamp, cross, DEG, dist, dot, len, madd, mix, mix3, mul, neg, norm, sub, type V2, type V3 } from './math';

/**
 * Drawing the form demos as SVG: a camera, smooth body outlines seen from
 * any side, the muscles that work lit in their colours, and simple
 * equipment. Every frame is a string of <path>s (cheap enough at 60 fps on a
 * phone); classes are styled in src/styles/form-demo.css.
 */

/* ---------- camera ---------- */

/** Screen right, screen up, and toward the viewer (unit vectors). */
export interface Cam {
  R: V3;
  U: V3;
  D: V3;
}

/** A camera looking from `toward` (a direction from the lifter to the viewer). */
export function camera(toward: V3, up: V3 = [0, 1, 0]): Cam {
  const D = norm(toward);
  const R = norm(cross(up, D));
  return { R, U: cross(D, R), D };
}

/** Circling the lifter from their right side (0) to their front (90) and on round; elev looks down from above. */
export const orbit = (deg: number, elev = 0) =>
  camera([Math.sin(deg * DEG) * Math.cos(elev * DEG), Math.sin(elev * DEG), Math.cos(deg * DEG) * Math.cos(elev * DEG)]);

export const CAMS = {
  /** from the lifter's right: they face to the right of the screen */
  side: camera([0, 0, 1]),
  /** from the lifter's left: they face to the left */
  sideLeft: camera([0, 0, -1]),
  front: camera([1, 0, 0]),
  back: camera([-1, 0, 0]),
  /** from above, with the lifter's front (+x) at the top */
  top: camera([0, 1, 0], [1, 0, 0]),
  /** from above, with +x at the bottom (a lifter lying head toward -x reads head-up) */
  topHeadUp: camera([0, 1, 0], [-1, 0, 0]),
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const pt = (p: V2) => `${r1(p[0])} ${r1(p[1])}`;

interface Item {
  z: number;
  i: number;
  svg: string;
}

/** One view's drawing: things go in with a depth and come out painted far to near. */
export class Canvas {
  readonly items: Item[] = [];
  /** drawn on top of everything, in order (guides, labels, the right-form outline) */
  readonly over: string[] = [];
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;
  /** the size of guides, labels and markers (smaller in a close-up, which is drawn bigger) */
  ui = 1;
  constructor(readonly cam: Cam) {}

  grow(x: number, y: number) {
    if (x < this.minX) this.minX = x;
    if (x > this.maxX) this.maxX = x;
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
  }
  /** A point on the screen (SVG y runs down). */
  P(p: V3): V2 {
    const x = dot(p, this.cam.R);
    const y = -dot(p, this.cam.U);
    this.grow(x, y);
    return [x, y];
  }
  /** An offset (not a point) on the screen. */
  V(v: V3): V2 {
    return [dot(v, this.cam.R), -dot(v, this.cam.U)];
  }
  depth(p: V3) {
    return dot(p, this.cam.D);
  }
  push(z: number, svg: string) {
    this.items.push({ z, i: this.items.length, svg });
  }
  svg(): string {
    return (
      this.items
        .slice()
        .sort((a, b) => a.z - b.z || a.i - b.i)
        .map((it) => it.svg)
        .join('') + this.over.join('')
    );
  }
}

export const path = (cls: string, d: string, style?: string) => `<path class="${cls}"${style ? ` style="${style}"` : ''} d="${d}"/>`;

/* ---------- smooth outlines ---------- */

/** Catmull-Rom through the points, as cubic segments (after an M at pts[0]). */
function through(pts: V2[]): string {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += `C${pt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${pt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${pt(p2)}`;
  }
  return d;
}

/** Half an ellipse from a to b, bulging along the unit vector n by `bulge` of the half-width. */
function cap(a: V2, b: V2, n: V2, bulge: number): string {
  const c: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
  if (half < 0.05) return `L${pt(b)}`;
  const e: V2 = [(b[0] - a[0]) / (2 * half), (b[1] - a[1]) / (2 * half)];
  const h = half * bulge;
  const k = 0.5523;
  const at = (x: number, y: number): V2 => [c[0] + e[0] * x + n[0] * y, c[1] + e[1] * x + n[1] * y];
  return `C${pt(at(-half, h * k))} ${pt(at(-half * k, h))} ${pt(at(0, h))}C${pt(at(half * k, h))} ${pt(at(half, h * k))} ${pt(b)}`;
}

/** A cross-section: centre, its front and side directions, and how far it reaches front, back and to each side. */
export interface Ring {
  c: V3;
  a1: V3;
  a2: V3;
  f: number;
  b: number;
  w: number;
}

export const ring = (c: V3, a1: V3, a2: V3, f: number, b = f, w = f): Ring => ({ c, a1, a2, f, b, w });

/** The point of a cross-section furthest along n (an offset from its centre). */
function support(rg: Ring, n: V3): V3 {
  const k1 = dot(n, rg.a1);
  const k2 = dot(n, rg.a2);
  const a = k1 >= 0 ? rg.f : rg.b;
  const h = Math.hypot(a * k1, rg.w * k2);
  if (h < 1e-9) return [0, 0, 0];
  return add(mul(rg.a1, (a * a * k1) / h), mul(rg.a2, (rg.w * rg.w * k2) / h));
}

function hullOf(pts: V2[]): V2[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const crossZ = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && crossZ(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: V2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && crossZ(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** A closed polygon through screen points. */
export const polyD = (pts: V2[]) => (pts.length ? `M${pts.map(pt).join('L')}Z` : '');

/** The outline of a shape made of cross-sections along a line (a limb, the trunk), seen by the canvas's camera. */
export function loft(cv: Canvas, rings: Ring[], capStart = 1, capEnd = 1): string {
  const n = rings.length;
  const P = rings.map((rg) => cv.P(rg.c));
  let span = 0;
  let big = 0;
  for (let i = 0; i < n; i++) {
    if (i) span += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    big = Math.max(big, rings[i].f, rings[i].b, rings[i].w);
  }
  if (span < 0.4 * big) {
    // Pointing at the viewer: the outline is the cross-sections themselves.
    const pts: V2[] = [];
    for (const rg of rings) {
      for (let a = 0; a < 360; a += 30) {
        const dir = add(mul(rg.a1, Math.cos(a * DEG)), mul(rg.a2, Math.sin(a * DEG)));
        pts.push(cv.P(add(rg.c, support(rg, dir))));
      }
    }
    return polyD(hullOf(pts));
  }
  const L: V2[] = [];
  const Rt: V2[] = [];
  let T2: V2 = [1, 0];
  const tangents: V2[] = [];
  for (let i = 0; i < n; i++) {
    const t3 = sub(rings[Math.min(i + 1, n - 1)].c, rings[Math.max(i - 1, 0)].c);
    const t = cv.V(t3);
    const tl = Math.hypot(t[0], t[1]);
    if (tl > 1e-6) T2 = [t[0] / tl, t[1] / tl];
    tangents.push(T2);
    const N2: V2 = [-T2[1], T2[0]];
    const n3 = add(mul(cv.cam.R, N2[0]), mul(cv.cam.U, -N2[1]));
    const sp = cv.V(support(rings[i], n3));
    const sm = cv.V(support(rings[i], neg(n3)));
    L.push([P[i][0] + sp[0], P[i][1] + sp[1]]);
    Rt.push([P[i][0] + sm[0], P[i][1] + sm[1]]);
  }
  for (const q of L) cv.grow(q[0], q[1]);
  for (const q of Rt) cv.grow(q[0], q[1]);
  const tEnd = tangents[n - 1];
  const tStart = tangents[0];
  return (
    `M${pt(L[0])}` +
    through(L) +
    cap(L[n - 1], Rt[n - 1], tEnd, capEnd) +
    through(Rt.slice().reverse()) +
    cap(Rt[0], L[0], [-tStart[0], -tStart[1]], capStart) +
    'Z'
  );
}

/** A rounded rod from a (radius ra) to b (radius rb). */
export function capsule(cv: Canvas, a: V3, ra: number, b: V3, rb: number): string {
  const ax = norm(sub(b, a));
  const e1 = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const e2 = cross(ax, e1);
  return loft(cv, [ring(a, e1, e2, ra), ring(b, e1, e2, rb)]);
}

/** A ball (it looks the same from every side). */
export function ball(cv: Canvas, c: V3, r: number): string {
  const p = cv.P(c);
  cv.grow(p[0] - r, p[1] - r);
  cv.grow(p[0] + r, p[1] + r);
  return `M${r1(p[0] - r)} ${r1(p[1])}a${r} ${r} 0 1 0 ${r1(2 * r)} 0a${r} ${r} 0 1 0 ${r1(-2 * r)} 0Z`;
}

/** A box: centre, its own axes (unit vectors), and full sizes along them. */
export function box(cv: Canvas, c: V3, ax: V3, ay: V3, az: V3, sx: number, sy: number, sz: number): string {
  const pts: V2[] = [];
  for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) for (const k of [-0.5, 0.5]) pts.push(cv.P(madd(madd(madd(c, ax, i * sx), ay, j * sy), az, k * sz)));
  return polyD(hullOf(pts));
}

/** An upright box with the world's axes. */
export const wbox = (cv: Canvas, c: V3, sx: number, sy: number, sz: number) => box(cv, c, [1, 0, 0], [0, 1, 0], [0, 0, 1], sx, sy, sz);

/** A disc (a weight plate): centre, the axle direction, radius and thickness. */
export function disc(cv: Canvas, c: V3, axle: V3, r: number, thick: number): string {
  const a = norm(axle);
  const e1 = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const e2 = cross(a, e1);
  const pts: V2[] = [];
  for (const s of [-0.5, 0.5]) {
    const cc = madd(c, a, s * thick);
    for (let d = 0; d < 360; d += 15) pts.push(cv.P(madd(madd(cc, e1, r * Math.cos(d * DEG)), e2, r * Math.sin(d * DEG))));
  }
  return polyD(hullOf(pts));
}

/** A flat shape through 3D points. */
export const poly = (cv: Canvas, pts: V3[]) => polyD(pts.map((p) => cv.P(p)));

/** A straight line. */
export const line = (cv: Canvas, a: V3, b: V3) => `M${pt(cv.P(a))}L${pt(cv.P(b))}`;

/** An open line through 3D points. */
export const polyline = (cv: Canvas, pts: V3[]) => (pts.length ? `M${pts.map((p) => pt(cv.P(p))).join('L')}` : '');

/** The floor: a line at y = 0 through c, across the screen (none when seen from above). */
export function floor(cv: Canvas, c: V3, half: number): string {
  const g: V3 = [cv.cam.R[0], 0, cv.cam.R[2]];
  if (len(g) < 0.5 || Math.abs(cv.cam.D[1]) > 0.7) return '';
  const n = norm(g);
  return `<path class="fd-floor" d="${line(cv, madd([c[0], 0, c[2]], n, -half), madd([c[0], 0, c[2]], n, half))}"/>`;
}

/** A cable: a thin line between two points. */
export const cable = (cv: Canvas, a: V3, b: V3) => `<path class="fd-cable" d="${line(cv, a, b)}"/>`;

/* ---------- the body ---------- */

/** The muscles a demo can light, and the colour family (the site's muscle tones) each takes by default. */
export const MUSCLE_TONE = {
  chest: 'chest',
  upperChest: 'chest',
  lowerChest: 'chest',
  frontDelt: 'delt',
  sideDelt: 'delt',
  rearDelt: 'reardelt',
  triceps: 'tri',
  tricepsLong: 'tri',
  tricepsLateral: 'tri',
  biceps: 'bicep',
  brachialis: 'bicep',
  brachioradialis: 'forearm',
  forearmFlexors: 'forearm',
  forearmExtensors: 'forearm',
  lats: 'lat',
  midBack: 'midback',
  upperTraps: 'trap',
  lowerBack: 'midback',
  abs: 'core',
  lowerAbs: 'core',
  obliques: 'core',
  hipFlexors: 'core',
  glutes: 'glute',
  quads: 'quad',
  rectusFemoris: 'quad',
  hamstrings: 'ham',
  adductors: 'glute',
  gastrocnemius: 'calf',
  soleus: 'calf',
} as const;

export type MuscleId = keyof typeof MUSCLE_TONE;

export interface MuscleUse {
  m: MuscleId;
  /** how hard it works, 0–1 (the share of a maximal effort) */
  act: number;
  /** only one side works (one-arm lifts) */
  side?: Side;
  tone?: string;
}

type SegKind = 'upperArm' | 'forearm' | 'thigh' | 'shin';
interface LimbPatch {
  seg: SegKind;
  /** where along the bone it runs, 0 (top) to 1 */
  t: [number, number];
  /** direction around the bone: front (the biceps / kneecap side) and outward */
  dir: [number, number];
  /** radius at its start, middle and end */
  r: [number, number, number];
}
interface TrunkPatch {
  seg: 'torso';
  /** points along it: height (cm from the base of the spine; negative is the pelvis), angle round the trunk (0 = front middle, 90 = the side, 180 = the spine) and thickness */
  pts: [number, number, number][];
}
type Patch = LimbPatch | TrunkPatch | { seg: 'traps' };

const PATCH: Record<MuscleId, Patch> = {
  chest: { seg: 'torso', pts: [[40, 11, 3.2], [36.5, 28, 5.4], [35, 46, 5], [38.5, 63, 3.2]] },
  upperChest: { seg: 'torso', pts: [[42.6, 11, 3], [41.6, 29, 4.3], [41.4, 48, 3.7], [42.2, 64, 2.6]] },
  lowerChest: { seg: 'torso', pts: [[33.5, 11, 3], [31.5, 29, 4.4], [32, 47, 3.9], [35, 62, 2.6]] },
  frontDelt: { seg: 'upperArm', t: [-0.1, 0.38], dir: [0.92, 0.42], r: [3.8, 4.5, 2.2] },
  sideDelt: { seg: 'upperArm', t: [-0.14, 0.36], dir: [0.05, 1], r: [4, 4.7, 2.2] },
  rearDelt: { seg: 'upperArm', t: [-0.1, 0.36], dir: [-0.92, 0.42], r: [3.6, 4.3, 2] },
  triceps: { seg: 'upperArm', t: [0.16, 0.9], dir: [-1, 0.12], r: [2.6, 3.9, 2.3] },
  tricepsLong: { seg: 'upperArm', t: [0.1, 0.84], dir: [-0.85, -0.55], r: [2.4, 3.5, 2.1] },
  tricepsLateral: { seg: 'upperArm', t: [0.16, 0.72], dir: [-0.62, 0.8], r: [2.2, 3.2, 2] },
  biceps: { seg: 'upperArm', t: [0.24, 0.86], dir: [1, 0], r: [2.4, 3.7, 2.2] },
  brachialis: { seg: 'upperArm', t: [0.5, 0.97], dir: [0.42, 0.9], r: [1.9, 2.7, 1.7] },
  brachioradialis: { seg: 'forearm', t: [-0.06, 0.55], dir: [0.2, 1], r: [2.4, 2.8, 1.4] },
  forearmFlexors: { seg: 'forearm', t: [0.05, 0.66], dir: [1, -0.15], r: [2.6, 3.1, 1.5] },
  forearmExtensors: { seg: 'forearm', t: [0.05, 0.66], dir: [-1, 0.15], r: [2.5, 3, 1.5] },
  lats: { seg: 'torso', pts: [[40.5, 98, 2.8], [34, 111, 5], [25, 127, 4.6], [15, 145, 2.6]] },
  midBack: { seg: 'torso', pts: [[44, 160, 3], [39, 160, 4.4], [33, 164, 3.8], [28, 170, 2.4]] },
  upperTraps: { seg: 'traps' },
  lowerBack: { seg: 'torso', pts: [[24, 171, 2.6], [12, 168, 3.2], [1, 168, 3], [-4, 170, 2.4]] },
  abs: { seg: 'torso', pts: [[29, 7, 3], [20, 7, 3.5], [10, 7, 3.5], [1, 7, 3]] },
  lowerAbs: { seg: 'torso', pts: [[13, 7, 3], [5, 7, 3.4], [-4, 9, 2.8]] },
  obliques: { seg: 'torso', pts: [[24, 60, 2.6], [16, 64, 3.6], [7, 60, 3.2], [0, 48, 2.2]] },
  hipFlexors: { seg: 'thigh', t: [-0.1, 0.32], dir: [0.82, -0.5], r: [2.3, 3, 1.9] },
  glutes: { seg: 'torso', pts: [[-1.5, 150, 3.8], [-8.5, 140, 6.2], [-14.5, 131, 4.2]] },
  quads: { seg: 'thigh', t: [0.1, 0.9], dir: [1, 0.18], r: [4.2, 5.9, 3.6] },
  rectusFemoris: { seg: 'thigh', t: [0.02, 0.84], dir: [1, 0], r: [2.4, 3.5, 2.3] },
  hamstrings: { seg: 'thigh', t: [0.1, 0.9], dir: [-1, 0], r: [3.8, 5.1, 3] },
  adductors: { seg: 'thigh', t: [0.04, 0.6], dir: [0.15, -1], r: [3, 4.1, 2.4] },
  gastrocnemius: { seg: 'shin', t: [0.05, 0.55], dir: [-1, 0], r: [3.4, 4.7, 2.5] },
  soleus: { seg: 'shin', t: [0.32, 0.82], dir: [-0.86, 0.5], r: [2.5, 3.5, 1.9] },
};

/** The trunk's frame at a height s (cm from the base of the spine), blended across the joints so bends stay smooth. */
function trunkAt(P: Pose, s: number): { c: V3; F: Frame } {
  const blend = (A: Frame, B: Frame, t: number): Frame => {
    const f = norm(mix3(A.f, B.f, t));
    const u = norm(mix3(A.u, B.u, t));
    return { f, u, r: norm(cross(f, u)) };
  };
  let c: V3;
  if (s <= 0) c = madd(P.base, P.pelvis.u, s);
  else if (s <= BODY.lumbar) c = madd(P.base, P.lumbar.u, s);
  else c = madd(P.waist, P.thorax.u, s - BODY.lumbar);
  const F =
    s < -4 ? P.pelvis : s < 4 ? blend(P.pelvis, P.lumbar, (s + 4) / 8) : s < BODY.lumbar - 4 ? P.lumbar : s < BODY.lumbar + 4 ? blend(P.lumbar, P.thorax, (s - BODY.lumbar + 4) / 8) : P.thorax;
  return { c, F };
}

/** The trunk's shape: height (cm from the base of the spine), front, back, half-width. Relative to the spine, so the front is deep. */
const TORSO: [number, number, number, number][] = [
  [-17, 12, 4.4, 12.6],
  [-9, 12.6, 7.4, 16.4],
  [0, 14, 3.6, 15.4],
  [9, 15, 2.6, 13.6],
  [18, 16.6, 3, 14.2],
  [27, 20, 4, 15.6],
  [35, 21, 5, 16.6],
  [41, 18.6, 5.6, 17.4],
  [45, 12.4, 5, 13],
  [47.5, 8, 3.6, 7.2],
];

/** A body part's cross-sections. */
interface Seg {
  id: string;
  side?: Side;
  rings: Ring[];
  caps: [number, number];
  /** joints that place it (to tell whether it moved, for the right-form outline) */
  joints: V3[];
}

function limbRings(a: V3, b: V3, ant: V3, prof: [number, number, number?, number?][], ellipse = 1): Ring[] {
  const ax = norm(sub(b, a));
  const e1 = norm(sub(ant, mul(ax, dot(ant, ax))));
  const e2 = cross(ax, e1);
  return prof.map(([t, r, off = 0, side = 0]) => ring(madd(madd(madd(a, ax, t * dist(a, b)), e1, off), e2, side), e1, e2, r, r, r * ellipse));
}

/** Every part of the lifter, near or far, with its cross-sections. */
function segments(P: Pose): Seg[] {
  const out: Seg[] = [];
  out.push({
    id: 'torso',
    rings: TORSO.map(([s, f, b, w]) => {
      const { c, F } = trunkAt(P, s);
      return ring(c, F.f, F.r, f, b, w);
    }),
    caps: [0.45, 0.3],
    joints: [P.hip, P.base, P.waist, P.neck],
  });
  const hf = P.headF;
  out.push({
    id: 'neck',
    rings: limbRings(madd(P.neck, P.thorax.f, 2), P.neckTop, hf.f, [
      [-0.1, 5.4],
      [1, 5],
    ]),
    caps: [1, 1],
    joints: [P.neck, P.neckTop],
  });
  const H = P.head;
  out.push({
    id: 'head',
    rings: [
      ring(madd(madd(H, hf.u, -10.8), hf.f, 3.2), hf.f, hf.r, 3.6, 3.6, 4.2),
      ring(madd(madd(H, hf.u, -6.5), hf.f, 1.4), hf.f, hf.r, 7.6, 6.2, 6.6),
      ring(madd(H, hf.u, -0.5), hf.f, hf.r, 9.4, 9, 7.9),
      ring(madd(madd(H, hf.u, 5.2), hf.f, -0.6), hf.f, hf.r, 8.6, 8.6, 7.6),
      ring(madd(madd(H, hf.u, 9.6), hf.f, -1.2), hf.f, hf.r, 4.6, 4.6, 4.4),
    ],
    caps: [0.6, 1],
    joints: [P.head, madd(P.head, hf.f, 5)],
  });
  for (const s of SIDES) {
    const A = P.arms[s];
    const k = sign(s);
    const latU = norm(mul(cross(norm(sub(A.e, A.s)), A.ant), k));
    out.push({
      id: 'upperArm' + s,
      side: s,
      rings: limbRings(A.s, A.e, A.ant, [
        [-0.15, 4.3, 0, 0.6 * 0],
        [-0.01, 5.9],
        [0.2, 5.2],
        [0.5, 4.5, 0.35],
        [0.82, 4.05],
        [1, 3.8],
      ]).map((rg) => ({ ...rg, c: madd(rg.c, latU, 0.5) })),
      caps: [1, 1],
      joints: [A.s, A.e],
    });
    out.push({
      id: 'forearm' + s,
      side: s,
      rings: limbRings(A.e, A.w, A.palm, [
        [-0.04, 3.8],
        [0.2, 4.2, 0.35],
        [0.56, 3.5],
        [1, 2.6],
      ]),
      caps: [1, 1],
      joints: [A.e, A.w],
    });
    const hd = norm(sub(A.h, A.w));
    out.push({
      id: 'hand' + s,
      side: s,
      rings: limbRings(A.w, madd(A.h, hd, 2.6), A.palm, [
        [0, 2.6],
        [0.62, 3.5],
        [1, 2.9],
      ]),
      caps: [1, 1],
      joints: [A.w, A.h],
    });
    const L = P.legs[s];
    out.push({
      id: 'thigh' + s,
      side: s,
      rings: limbRings(L.hip, L.knee, L.ant, [
        [-0.07, 7.6],
        [0.12, 8.2, 0.6],
        [0.45, 7.3, 0.8],
        [0.8, 6, 0.3],
        [1, 5.2],
      ]),
      caps: [1, 1],
      joints: [L.hip, L.knee],
    });
    out.push({
      id: 'shin' + s,
      side: s,
      rings: limbRings(L.knee, L.ankle, L.ant, [
        [-0.02, 5],
        [0.22, 5.4, -1],
        [0.55, 4.3, -0.4],
        [0.9, 3.4],
        [1.02, 3.3],
      ]),
      caps: [1, 1],
      joints: [L.knee, L.ankle],
    });
    const lat = norm(cross(L.dir, L.up));
    out.push({
      id: 'foot' + s,
      side: s,
      rings: [
        ring(madd(madd(L.heel, L.up, 3.2), L.dir, 1.2), L.up, lat, 3.4, 3.2, 3.2),
        ring(madd(L.ankle, L.up, -2.4), L.up, lat, 4.2, 3.6, 3.7),
        ring(madd(L.ball, L.up, 2.4), L.up, lat, 2.6, 2.3, 4.6),
        ring(madd(L.toe, L.up, 1.6), L.up, lat, 1.8, 1.6, 3.6),
      ],
      caps: [1, 0.8],
      joints: [L.heel, L.toe],
    });
  }
  return out;
}

const segZ = (cv: Canvas, sg: Seg) => {
  let z = 0;
  for (const rg of sg.rings) z += cv.depth(madd(rg.c, rg.a1, (rg.f - rg.b) / 2));
  return z / sg.rings.length;
};

/** A round tube through centres cs (radii rs), its front facing the normals ns (to tell which way it faces). */
function tube(cs: V3[], rs: number[], ns: V3[]): Ring[] {
  const n = cs.length;
  return cs.map((c, i) => {
    const t = norm(sub(cs[Math.min(i + 1, n - 1)], cs[Math.max(i - 1, 0)]));
    let a1 = sub(ns[i], mul(t, dot(ns[i], t)));
    a1 = len(a1) > 1e-6 ? norm(a1) : ns[i];
    return ring(c, a1, cross(t, a1), rs[i]);
  });
}

/** A muscle's cross-sections on the body (one side). */
function patchRings(P: Pose, id: MuscleId, s: Side): Ring[] | null {
  const pd = PATCH[id];
  const k = sign(s);
  if (pd.seg === 'traps') {
    const T = P.thorax;
    const a = madd(madd(P.neck, T.r, k * 3.2), T.u, 0.5);
    const b = madd(madd(P.arms[s].s, T.u, 4.4 + 0.2 * P.elev[s]), T.f, -1.5);
    const ax = norm(sub(b, a));
    const e1 = norm(sub(T.u, mul(ax, dot(T.u, ax))));
    const e2 = cross(ax, e1);
    return [ring(madd(a, e1, -1), e1, e2, 2.8), ring(madd(mix3(a, b, 0.5), e1, -0.6), e1, e2, 3.4), ring(madd(b, e1, -1.2), e1, e2, 2.4)];
  }
  if (pd.seg === 'torso') {
    const cs: V3[] = [];
    const ns: V3[] = [];
    const rs: number[] = [];
    for (const [sv, deg, r] of pd.pts) {
      const { c, F } = trunkAt(P, sv);
      // the trunk's cross-section here
      let j = 0;
      while (j < TORSO.length - 2 && TORSO[j + 1][0] < sv) j++;
      const [s0, f0, b0, w0] = TORSO[j];
      const [s1, f1, b1, w1] = TORSO[j + 1];
      const u = clamp((sv - s0) / (s1 - s0), 0, 1);
      const body = ring(c, F.f, F.r, mix(f0, f1, u), mix(b0, b1, u), mix(w0, w1, u));
      const dir = norm(add(mul(F.f, Math.cos(deg * DEG)), mul(F.r, k * Math.sin(deg * DEG))));
      cs.push(madd(add(c, support(body, dir)), dir, -r * 0.55));
      ns.push(dir);
      rs.push(r);
    }
    return tube(cs, rs, ns);
  }
  const rs = pd.r;
  const A = P.arms[s];
  const L = P.legs[s];
  const [a, b, ant, rad0, rad1] =
    pd.seg === 'upperArm'
      ? [A.s, A.e, A.ant, 5.2, 4.1]
      : pd.seg === 'forearm'
        ? [A.e, A.w, A.palm, 4, 2.8]
        : pd.seg === 'thigh'
          ? [L.hip, L.knee, L.ant, 8, 5.6]
          : [L.knee, L.ankle, L.ant, 5.2, 3.4];
  const ax = norm(sub(b, a));
  const e1 = norm(sub(ant, mul(ax, dot(ant, ax))));
  const lat = mul(cross(ax, e1), k);
  const dir = norm(add(mul(e1, pd.dir[0]), mul(lat, pd.dir[1])));
  const e2 = cross(ax, dir);
  const out: Ring[] = [];
  const l = dist(a, b);
  for (let i = 0; i < 3; i++) {
    const t = mix(pd.t[0], pd.t[1], i / 2);
    const rad = mix(rad0, rad1, clamp(t, 0, 1));
    out.push(ring(madd(madd(a, ax, t * l), dir, rad - rs[i] * 0.55), dir, e2, rs[i], rs[i], rs[i]));
  }
  return out;
}

/** Which muscles sit on which part. */
const PART_OF = (id: MuscleId): string => {
  const sg = PATCH[id].seg;
  return sg === 'traps' ? 'torso' : sg;
};

export interface FigureLook {
  muscles: readonly MuscleUse[];
  /** how hard the muscles are working right now (0–1): they glow brighter as they push */
  glow: number;
  /** depth nudges for parts that should sit in front (e.g. a hand around a bar) */
  bias?: Partial<Record<string, number>>;
}

/** Draws the lifter into the canvas (sorted with the equipment by depth). */
export function drawFigure(cv: Canvas, P: Pose, look: FigureLook) {
  const segs = segments(P);
  const D = cv.cam.D;
  for (const sg of segs) {
    const far = sg.side ? dot(mul(P.pelvis.r, sign(sg.side)), D) < -0.3 : false;
    let svg = path(far ? 'fd-b fd-far' : 'fd-b', loft(cv, sg.rings, sg.caps[0], sg.caps[1]));
    const kind = sg.id.replace(/[RL]$/, '');
    for (const mu of look.muscles) {
      if (PART_OF(mu.m) !== kind) continue;
      const sides: Side[] = kind === 'torso' ? (mu.side ? [mu.side] : ['R', 'L']) : sg.side && (!mu.side || mu.side === sg.side) ? [sg.side] : [];
      for (const s of sides) {
        const rings = patchRings(P, mu.m, s);
        if (!rings) continue;
        const facing = dot(rings[1].a1, D);
        if (facing < -0.2) continue;
        const a = (0.24 + 0.76 * mu.act * look.glow) * clamp((facing + 0.2) / 0.45, 0, 1) * (far ? 0.7 : 1);
        if (a < 0.03) continue;
        svg += path(`fd-m fd-t-${mu.tone ?? MUSCLE_TONE[mu.m]}`, loft(cv, rings), `opacity:${a.toFixed(2)}`);
      }
    }
    if (sg.id === 'head') svg += nose(cv, P);
    let z = segZ(cv, sg);
    if (/^(upperArm|forearm|hand)/.test(sg.id)) z += 5;
    z += look.bias?.[sg.id] ?? look.bias?.[kind] ?? 0;
    cv.push(z, svg);
  }
}

function nose(cv: Canvas, P: Pose): string {
  const hf = P.headF;
  const across = dot(hf.f, cv.cam.D);
  if (Math.abs(across) > 0.75) return '';
  const tip = madd(madd(P.head, hf.f, 10.4), hf.u, -1.6);
  const top = madd(madd(P.head, hf.f, 8.4), hf.u, 1.6);
  const bot = madd(madd(P.head, hf.f, 8.6), hf.u, -3.4);
  return path('fd-b fd-nose', poly(cv, [top, tip, bot]));
}

/** The right form's outline over a mistake: dashed, only where the two differ. */
export function drawGhost(cv: Canvas, right: Pose, wrong: Pose) {
  const a = segments(right);
  const b = segments(wrong);
  let svg = '';
  for (let i = 0; i < a.length; i++) {
    let moved = 0;
    a[i].joints.forEach((j, n) => (moved = Math.max(moved, dist(j, b[i].joints[n]))));
    if (moved > 1.8) svg += path('fd-ghost', loft(cv, a[i].rings, a[i].caps[0], a[i].caps[1]));
  }
  cv.over.push(svg);
}

/* ---------- guides and labels ---------- */

/** A label's font size in a close-up (none needed at the normal size). */
const fs = (cv: Canvas) => (cv.ui !== 1 ? ` style="font-size:${r1(7 * cv.ui)}px;stroke-width:${r1(2.4 * cv.ui)}px"` : '');

/** An angle's arc at joint b (between a and c), with its value in degrees. */
export function angleArc(cv: Canvas, a: V3, b: V3, c: V3, value: number, bad = false, radius = 9, labelSide = 1): string {
  const r = radius * cv.ui;
  const B = cv.P(b);
  const A = cv.P(a);
  const C = cv.P(c);
  const a1 = Math.atan2(A[1] - B[1], A[0] - B[0]);
  let da = Math.atan2(C[1] - B[1], C[0] - B[0]) - a1;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const p1: V2 = [B[0] + r * Math.cos(a1), B[1] + r * Math.sin(a1)];
  const p2: V2 = [B[0] + r * Math.cos(a1 + da), B[1] + r * Math.sin(a1 + da)];
  const mid = a1 + da / 2;
  const lx = B[0] + (r + 7.5 * cv.ui) * Math.cos(mid) * labelSide;
  const ly = B[1] + (r + 7.5 * cv.ui) * Math.sin(mid) * labelSide;
  cv.grow(lx - 9 * cv.ui, ly - 5 * cv.ui);
  cv.grow(lx + 9 * cv.ui, ly + 5 * cv.ui);
  return (
    `<path class="fd-arc${bad ? ' bad' : ''}" d="M${pt(p1)}A${r} ${r} 0 0 ${da > 0 ? 1 : 0} ${pt(p2)}"/>` +
    `<text class="fd-lbl${bad ? ' bad' : ''}" x="${r1(lx)}" y="${r1(ly)}"${fs(cv)} text-anchor="middle" dominant-baseline="central">${Math.round(value)}°</text>`
  );
}

/** A small text label at a point (dx, dy nudge it on the screen). */
export function label(cv: Canvas, p: V3, text: string, opts: { dx?: number; dy?: number; anchor?: 'start' | 'middle' | 'end'; bad?: boolean } = {}): string {
  const q = cv.P(p);
  const x = q[0] + (opts.dx ?? 0) * cv.ui;
  const y = q[1] + (opts.dy ?? 0) * cv.ui;
  const anchor = opts.anchor ?? 'start';
  const w = text.length * 4.3 * cv.ui;
  const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  cv.grow(x0 - 1, y - 6 * cv.ui);
  cv.grow(x0 + w + 1, y + 3 * cv.ui);
  return `<text class="fd-lbl${opts.bad ? ' bad' : ''}" x="${r1(x)}" y="${r1(y)}"${fs(cv)} text-anchor="${anchor}">${text}</text>`;
}

/** A dashed guide line (a depth level, a vertical over the mid-foot). */
export const guide = (cv: Canvas, a: V3, b: V3, bad = false) =>
  `<path class="fd-guide${bad ? ' bad' : ''}" d="${line(cv, a, b)}"${cv.ui !== 1 ? ` style="stroke-width:${r1(0.9 * cv.ui)}"` : ''}/>`;

/** A red ring around something going wrong. */
export function warn(cv: Canvas, p: V3, r = 7): string {
  const q = cv.P(p);
  return `<circle class="fd-warn" cx="${r1(q[0])}" cy="${r1(q[1])}" r="${r1(r * cv.ui)}"${cv.ui !== 1 ? ` style="stroke-width:${r1(1.6 * cv.ui)}"` : ''}/>`;
}

/** A dotted path (the line a bar or hand travels). */
export const track = (cv: Canvas, pts: V3[]) => `<path class="fd-track" d="${polyline(cv, pts)}"/>`;

/** A numbered checkpoint marker on the screen. */
export function marker(x: number, y: number, n: number, on: boolean, ui = 1): string {
  const style = ui !== 1 ? ` style="font-size:${r1(7 * ui)}px"` : '';
  return `<g class="fd-mk${on ? ' on' : ''}"${style}><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(6.2 * ui)}"/><text x="${r1(x)}" y="${r1(y + 0.3 * ui)}">${n}</text></g>`;
}
