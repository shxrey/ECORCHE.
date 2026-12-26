import { across, add, clamp, cross, dot, len, madd, mix3, mul, norm, sub, type V3 } from '../../src/lib/formDemo/math';

/**
 * Signed-distance shapes for sculpting the mannequin (scripts/mannequin.ts).
 * Everything is a loft: elliptical cross-sections along a smooth line, the way
 * a muscle runs from its origin to its insertion.
 */

export interface Station {
  p: V3;
  /** half-width, across the muscle */
  w: number;
  /** half-thickness, out from the bone */
  h: number;
  /** which way is out, when it turns along the muscle */
  n?: V3;
}

export type Group = 't' | 'h' | 'a' | 'l';

export interface Prim {
  /** the muscle it is, or null for bone, fat and tendon */
  tag: string | null;
  /** the body part at its start and end */
  g: [Group, Group];
  /** how softly it melts into what's under it, cm */
  k: number;
  /** carved out instead of added */
  cut?: boolean;
  c: V3;
  r: number;
  d: (x: number, y: number, z: number) => number;
  /** how far along it a point is, 0 to 1 */
  t: (x: number, y: number, z: number) => number;
}

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Elliptical cross-sections along a smooth line, rounded off at both ends (`cap`: how far the ends reach, × the thickness). */
export function loft(tag: string | null, st: Station[], n: V3, o: { k?: number; g?: [Group, Group]; cap?: number; cut?: boolean; div?: number } = {}): Prim {
  const D = o.div ?? (st.length > 2 ? 6 : 4);
  const P: V3[] = [];
  const W: number[] = [];
  const H: number[] = [];
  const N: V3[] = [];
  const at = <T,>(a: T[], i: number) => a[clamp(i, 0, a.length - 1)];
  for (let i = 0; i < st.length - 1; i++) {
    for (let j = 0; j < D + (i === st.length - 2 ? 1 : 0); j++) {
      const t = j / D;
      const [a, b, c, d] = [at(st, i - 1), st[i], st[i + 1], at(st, i + 2)];
      P.push([0, 1, 2].map((x) => cr(a.p[x], b.p[x], c.p[x], d.p[x], t)) as unknown as V3);
      const e = t * t * (3 - 2 * t);
      W.push(Math.max(0.05, (cr(a.w, b.w, c.w, d.w, t) + (b.w + (c.w - b.w) * e)) / 2));
      H.push(Math.max(0.05, (cr(a.h, b.h, c.h, d.h, t) + (b.h + (c.h - b.h) * e)) / 2));
      N.push(norm(mix3(b.n ?? n, c.n ?? n, t)));
    }
  }
  const m = P.length;
  const seg: { a: V3; T: V3; L: number }[] = [];
  let total = 0;
  const from: number[] = [];
  for (let i = 0; i < m - 1; i++) {
    const v = sub(P[i + 1], P[i]);
    const L = Math.max(1e-6, len(v));
    from.push(total);
    total += L;
    seg.push({ a: P[i], T: mul(v, 1 / L), L });
  }
  let c: V3 = [0, 0, 0];
  for (const p of P) c = add(c, mul(p, 1 / m));
  let r = 0;
  P.forEach((p, i) => (r = Math.max(r, len(sub(p, c)) + Math.max(W[i], H[i]) * 1.05)));
  const capK = o.cap ?? 1;
  const look = (x: number, y: number, z: number, wantT: boolean) => {
    let best = Infinity;
    let bestT = 0;
    for (let i = 0; i < m - 1; i++) {
      const s = seg[i];
      const rx = x - s.a[0];
      const ry = y - s.a[1];
      const rz = z - s.a[2];
      const along = rx * s.T[0] + ry * s.T[1] + rz * s.T[2];
      const u = clamp(along / s.L, 0, 1);
      const w = W[i] + (W[i + 1] - W[i]) * u;
      const h = H[i] + (H[i + 1] - H[i]) * u;
      let nx = N[i][0] + (N[i + 1][0] - N[i][0]) * u;
      let ny = N[i][1] + (N[i + 1][1] - N[i][1]) * u;
      let nz = N[i][2] + (N[i + 1][2] - N[i][2]) * u;
      const nt = nx * s.T[0] + ny * s.T[1] + nz * s.T[2];
      nx -= nt * s.T[0];
      ny -= nt * s.T[1];
      nz -= nt * s.T[2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const bx = s.T[1] * nz - s.T[2] * ny;
      const by = s.T[2] * nx - s.T[0] * nz;
      const bz = s.T[0] * ny - s.T[1] * nx;
      const over = along - u * s.L;
      const cx = rx - s.T[0] * u * s.L;
      const cy = ry - s.T[1] * u * s.L;
      const cz = rz - s.T[2] * u * s.L;
      const e = (cx * nx + cy * ny + cz * nz) / h;
      const f = (cx * bx + cy * by + cz * bz) / w;
      const cap = Math.max(0.05, Math.min(w, h) * capK);
      const g = over / cap;
      const k0 = Math.sqrt(e * e + f * f + g * g);
      let d: number;
      if (k0 < 1e-4) d = -Math.min(w, h);
      else {
        const k1 = Math.sqrt((e * e) / (h * h) + (f * f) / (w * w) + (g * g) / (cap * cap));
        d = (k0 * (k0 - 1)) / k1;
      }
      if (d < best) {
        best = d;
        if (wantT) bestT = (from[i] + u * s.L) / total;
      }
    }
    return wantT ? bestT : best;
  };
  return {
    tag,
    g: o.g ?? ['t', 't'],
    k: o.k ?? 1,
    cut: o.cut,
    c,
    r,
    d: (x, y, z) => look(x, y, z, false),
    t: (x, y, z) => look(x, y, z, true),
  };
}

/** An ellipsoid: centre, three directions (unit, square to each other) and the reach along each. */
export function ellipsoid(tag: string | null, c: V3, ax: [V3, V3, V3], r: V3, o: { k?: number; g?: [Group, Group]; cut?: boolean; box?: number } = {}): Prim {
  const pw = o.box ?? 2;
  const d = (x: number, y: number, z: number) => {
    const q: V3 = [x - c[0], y - c[1], z - c[2]];
    const e = dot(q, ax[0]) / r[0];
    const f = dot(q, ax[1]) / r[1];
    const g = dot(q, ax[2]) / r[2];
    const k0 = pw === 2 ? Math.sqrt(e * e + f * f + g * g) : Math.pow(Math.abs(e) ** pw + Math.abs(f) ** pw + Math.abs(g) ** pw, 1 / pw);
    if (k0 < 1e-4) return -Math.min(...r);
    const k1 = Math.sqrt((e / r[0]) ** 2 + (f / r[1]) ** 2 + (g / r[2]) ** 2) / (Math.sqrt(e * e + f * f + g * g) / k0);
    return (k0 * (k0 - 1)) / k1;
  };
  return { tag, g: o.g ?? ['t', 't'], k: o.k ?? 1, cut: o.cut, c, r: Math.max(...r) * (pw === 2 ? 1.02 : 1.3), d, t: () => 0.5 };
}

/** Square directions from a main one and a hint for the second. */
export function axes(x: V3, y: V3): [V3, V3, V3] {
  const X = norm(x);
  const Y = norm(across(y, X));
  return [X, Y, cross(X, Y)];
}

/** The same shape on the lifter's other side. */
export function mirrored(p: Prim): Prim {
  return { ...p, c: [p.c[0], p.c[1], -p.c[2]], d: (x, y, z) => p.d(x, y, -z), t: (x, y, z) => p.t(x, y, -z) };
}

/** Joins two distances, melted together over k. */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** The whole figure's distance at a point, from the shapes that matter there. */
export function field(prims: Prim[], x: number, y: number, z: number): number {
  let d = 1e3;
  for (const p of prims) {
    // too far off to touch what's here already
    const away = Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.r;
    if (p.cut ? away > p.k - d && away > 0 : away > d + p.k) continue;
    const v = p.d(x, y, z);
    if (p.cut) d = -smin(-d, v, p.k);
    else d = smin(d, v, p.k);
  }
  return d;
}

export { madd };
