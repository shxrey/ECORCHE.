/**
 * Sculpts the form demos' 3D mannequin and writes it to
 * src/lib/formDemo/three/mannequin.data.ts, so phones only unpack it:
 *
 *   npx tsx scripts/mannequin.ts [--fast]
 *
 * scripts/mannequin/anatomy.ts describes the figure as bone, muscle and
 * tendon; here that becomes one seamless skin (surface nets, then simplified
 * by meshoptimizer), with what each point needs to move and light up: which
 * bones carry it, how shaded its creases are, and how far inside each muscle
 * it is. Only the right half is stored; the page mirrors it.
 *
 * Rerun it after changing the anatomy or the bones (three/skeleton.ts).
 */
import { writeFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { BODY } from '../src/lib/formDemo/body';
import { clamp, dist, dot, norm, sstep, sub, type V3 } from '../src/lib/formDemo/math';
import { BONE_COUNT, sideBone, trunkBone, type SideBone } from '../src/lib/formDemo/three/skeleton';
import { figure, MUSCLE_PARTS, REST } from './mannequin/anatomy';
import { field, type Prim } from './mannequin/sdf';

const FAST = process.argv.includes('--fast');
const STEP = FAST ? 0.8 : 0.5;
/** triangles kept in the half figure */
const KEEP = FAST ? 26000 : 25000;
const BLOCK = 4;

const prims = figure();
const lo: V3 = [-22, -0.6, 0];
const hi: V3 = [40, 179, 72];
// the first layer of cells straddles the middle, so its points land exactly on z = 0
const n = [Math.ceil((hi[0] - lo[0]) / STEP), Math.ceil((hi[1] - lo[1]) / STEP), Math.ceil((hi[2] - lo[2]) / STEP) + 1];
const at = (i: number, j: number, k: number): V3 => [lo[0] + i * STEP, lo[1] + j * STEP, (k - 0.5) * STEP];
const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);

/* ---------- the distance at every grid point near the skin ---------- */
console.time('field');
const val = new Float32Array(n[0] * n[1] * n[2]).fill(9);
const near = new Map<number, Prim[]>();
const blockOf = (x: number, y: number, z: number) => {
  const q = (v: number, l: number) => Math.floor((v - l) / (STEP * BLOCK));
  return q(x, lo[0]) + 1000 * (q(y, lo[1]) + 1000 * Math.max(0, q(z, -0.5 * STEP)));
};
const reach = (BLOCK * STEP * Math.sqrt(3)) / 2;
const relevant = (c: V3, r: number, among: Prim[] = prims): Prim[] => {
  const ds = among.map((p) => Math.max(p.d(c[0], c[1], c[2]), dist(c, p.c) - p.r));
  const m = Math.min(...ds.filter((_, i) => !among[i].cut));
  // flattened shapes read short from far off, so leave room
  return among.filter((p, i) => ds[i] < m + 2.4 * r + 2.5);
};
// coarse blocks first, then fine ones inside them, so each point only measures the few shapes beside it
const COARSE = BLOCK * 4;
const each = (from: number[], size: number, max: number[], step: number, run: (b: number[]) => void) => {
  for (let k = from[2]; k < Math.min(max[2], from[2] + size); k += step)
    for (let j = from[1]; j < Math.min(max[1], from[1] + size); j += step) for (let i = from[0]; i < Math.min(max[0], from[0] + size); i += step) run([i, j, k]);
};
each([0, 0, 0], 1e6, n, COARSE, (C) => {
  const cc = at(C[0] + COARSE / 2, C[1] + COARSE / 2, C[2] + COARSE / 2);
  const wide = (COARSE * STEP * Math.sqrt(3)) / 2;
  if (!prims.some((p) => dist(cc, p.c) < p.r + wide + 2)) return;
  const some = relevant(cc, wide);
  each(C, COARSE, n, BLOCK, (B) => {
    const c = at(B[0] + BLOCK / 2, B[1] + BLOCK / 2, B[2] + BLOCK / 2);
    const set = relevant(c, reach, some);
    const d = field(set, c[0], c[1], Math.abs(c[2]));
    near.set(blockOf(c[0], c[1], c[2]), set);
    const far = Math.abs(d) > reach * 2.2 + 1.5;
    each(B, BLOCK, n, 1, ([i, j, k]) => {
      const p = at(i, j, k);
      val[id(i, j, k)] = far ? d : field(set, p[0], p[1], Math.abs(p[2]));
    });
  });
});
console.timeEnd('field');
const setAt = (p: V3) => near.get(blockOf(p[0], p[1], Math.abs(p[2]))) ?? relevant([p[0], p[1], Math.abs(p[2])], 1);
const f = (p: V3) => field(setAt(p), p[0], p[1], Math.abs(p[2]));
const grad = (p: V3, e: number): V3 => {
  const set = setAt(p);
  const g = (x: number, y: number, z: number) => field(set, x, y, Math.abs(z));
  return norm([g(p[0] + e, p[1], p[2]) - g(p[0] - e, p[1], p[2]), g(p[0], p[1] + e, p[2]) - g(p[0], p[1] - e, p[2]), g(p[0], p[1], p[2] + e) - g(p[0], p[1], p[2] - e)]);
};

/* ---------- the skin ---------- */
console.time('surface');
const cell = new Int32Array(val.length).fill(-1);
let pos: number[] = [];
const EDGES = [
  [0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1],
  [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1],
  [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1],
];
for (let k = 0; k < n[2] - 1; k++)
  for (let j = 0; j < n[1] - 1; j++)
    for (let i = 0; i < n[0] - 1; i++) {
      const s: V3 = [0, 0, 0];
      const sum = s as unknown as number[];
      let c = 0;
      for (const [a, b, d, e, g, h] of EDGES) {
        const v0 = val[id(i + a, j + b, k + d)];
        const v1 = val[id(i + e, j + g, k + h)];
        if (v0 < 0 === v1 < 0) continue;
        const t = v0 / (v0 - v1);
        sum[0] += i + a + (e - a) * t;
        sum[1] += j + b + (g - b) * t;
        sum[2] += k + d + (h - d) * t;
        c++;
      }
      if (!c) continue;
      let p = at(sum[0] / c, sum[1] / c, sum[2] / c);
      if (k === 0) p = [p[0], p[1], 0];
      for (let r = 0; r < 2; r++) {
        const d = f(p);
        const g = grad(p, 0.12);
        const m = clamp(d, -0.3 * STEP, 0.3 * STEP);
        p = [p[0] - g[0] * m, p[1] - g[1] * m, k === 0 ? 0 : Math.max(0.02, p[2] - g[2] * m)];
      }
      cell[id(i, j, k)] = pos.length / 3;
      pos.push(...p);
    }
let tri: number[] = [];
const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
  if (a < 0 || b < 0 || c < 0 || d < 0) return;
  const P = (q: number): V3 => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]];
  const short = dist(P(a), P(c)) <= dist(P(b), P(d));
  const t = short ? [a, b, c, a, c, d] : [b, c, d, b, d, a];
  if (flip) t.reverse();
  tri.push(...t);
};
for (let k = 1; k < n[2] - 1; k++)
  for (let j = 1; j < n[1] - 1; j++)
    for (let i = 1; i < n[0] - 1; i++) {
      const v = val[id(i, j, k)] < 0;
      if (v !== val[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !v);
      if (v !== val[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !v);
      if (v !== val[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !v);
    }
console.timeEnd('surface');

/** Keeps only the biggest connected piece (nothing should float loose). */
function largest(ix: number[], count: number): number[] {
  const root = Int32Array.from({ length: count }, (_, i) => i);
  const find = (a: number): number => {
    while (root[a] !== a) a = root[a] = root[root[a]];
    return a;
  };
  for (let i = 0; i < ix.length; i += 3) {
    root[find(ix[i])] = find(ix[i + 1]);
    root[find(ix[i + 1])] = find(ix[i + 2]);
  }
  const size = new Map<number, number>();
  for (const q of ix) size.set(find(q), (size.get(find(q)) ?? 0) + 1);
  const best = [...size.entries()].sort((a, b) => b[1] - a[1]);
  if (best.length > 1) console.log('  dropped loose pieces:', best.slice(1, 8).map(([, s]) => s / 3 | 0).join(', '), 'triangles');
  const out: number[] = [];
  for (let i = 0; i < ix.length; i += 3) if (find(ix[i]) === best[0][0]) out.push(ix[i], ix[i + 1], ix[i + 2]);
  return out;
}
tri = largest(tri, pos.length / 3);
console.log(`skin: ${pos.length / 3} points, ${tri.length / 3} triangles`);

async function main() {
  await MeshoptSimplifier.ready;
  await MeshoptEncoder.ready;
  console.time('simplify');
  const V = Float32Array.from(pos);
  const count = pos.length / 3;
  const N = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) N.set(grad([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], 0.3), i * 3);
  const lock = Uint8Array.from({ length: count }, (_, i) => (pos[3 * i + 2] === 0 ? 1 : 0));
  // the face and hands keep more of their detail than the thighs and back
  const [ix, err] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(tri), V, 3, N, 3, [0.55, 0.55, 0.55], lock, KEEP * 3, 0.02, []);
  console.log(`simplified to ${ix.length / 3} triangles (error ${err.toFixed(5)})`);
  const [remap, used] = MeshoptEncoder.reorderMesh(ix, true, true);
  const P: V3[] = new Array(used);
  remap.forEach((to, from) => {
    if (to !== 0xffffffff) P[to] = [pos[3 * from], pos[3 * from + 1], pos[3 * from + 2]];
  });
  pos = [];
  console.timeEnd('simplify');

  /* ---------- normals and creases ---------- */
  console.time('shade');
  const nrm = P.map((p) => {
    const a = grad(p, 0.18);
    const b = grad(p, 0.55);
    const m = norm([a[0] * 0.55 + b[0] * 0.45, a[1] * 0.55 + b[1] * 0.45, a[2] * 0.55 + b[2] * 0.45]);
    return p[2] === 0 ? norm([m[0], m[1], 0]) : m;
  });
  const ao = P.map((p, i) => {
    let shut = 0;
    let all = 0;
    for (const [h, w] of [[0.5, 1], [1.1, 0.8], [2.2, 0.55], [4, 0.35], [7, 0.2]] as const) {
      const q: V3 = [p[0] + nrm[i][0] * h, p[1] + nrm[i][1] * h, p[2] + nrm[i][2] * h];
      const set = setAt(q);
      shut += w * clamp(1 - field(set, q[0], q[1], Math.abs(q[2])) / h, 0, 1);
      all += w;
    }
    return clamp(1 - 1.55 * (shut / all), 0, 1);
  });
  console.timeEnd('shade');

  /* ---------- which bones carry each point ---------- */
  console.time('skin');
  const link: Set<number>[] = P.map(() => new Set());
  for (let i = 0; i < ix.length; i += 3)
    for (let a = 0; a < 3; a++) {
      link[ix[i + a]].add(ix[i + ((a + 1) % 3)]);
      link[ix[i + a]].add(ix[i + ((a + 2) % 3)]);
    }
  const GROUPS = ['t', 'h', 'a', 'l'] as const;
  let part = P.map((p) => {
    const w = [0, 0, 0, 0];
    for (const q of setAt(p)) {
      if (q.cut) continue;
      const d = q.d(p[0], p[1], p[2]);
      const e = Math.exp(-Math.max(0, d + 0.4) / 0.8);
      if (e < 1e-4) continue;
      const t = q.g[0] === q.g[1] ? 0 : sstep(0.25, 0.85, q.t(p[0], p[1], p[2]));
      w[GROUPS.indexOf(q.g[0])] += e * (1 - t);
      w[GROUPS.indexOf(q.g[1])] += e * t;
    }
    const s = w[0] + w[1] + w[2] + w[3] || 1;
    return w.map((v) => v / s);
  });
  for (let r = 0; r < 14; r++)
    part = part.map((w, i) => {
      const o = w.slice();
      let c = 1;
      for (const j of link[i]) {
        for (let g = 0; g < 4; g++) o[g] += part[j][g];
        c++;
      }
      return o.map((v) => v / c);
    });
  const RA = REST.arms.R;
  const RL = REST.legs.R;
  const along = (p: V3, a: V3, b: V3) => dot(sub(p, a), norm(sub(b, a)));
  /** Shares out a point between bones set along a line at the given places. */
  const spread = (c: number, knots: [number, number][]): [number, number][] => {
    if (c <= knots[0][0]) return [[knots[0][1], 1]];
    for (let i = 0; i < knots.length - 1; i++) {
      const [a, ba] = knots[i];
      const [b, bb] = knots[i + 1];
      if (c <= b) {
        const t = sstep(a, b, c);
        return [[ba, 1 - t], [bb, t]];
      }
    }
    return [[knots[knots.length - 1][1], 1]];
  };
  /** How far along a bent limb a point is, counted through the joint at the plane that halves its angle. */
  const chain = (p: V3, a: V3, b: V3, c: V3, l1: number): number => {
    const u = norm(sub(b, a));
    const v = norm(sub(c, b));
    const half = norm([u[0] + v[0], u[1] + v[1], u[2] + v[2]]);
    const s = dot(sub(p, b), half);
    return s < 0 ? l1 + Math.min(s, dot(sub(p, b), u) * 0.5 + s * 0.5) : l1 + Math.max(s, dot(sub(p, b), v) * 0.5 + s * 0.5);
  };
  const B = (b: SideBone) => sideBone(b, 'R');
  const armBones = (p: V3): [number, number][] => {
    const c = chain(p, RA.s, RA.e, RA.w, BODY.upperArm);
    const w = along(p, RA.e, RA.w);
    if (c > BODY.upperArm + 9)
      return spread(w, [[7, B('fore1')], [15.5, B('fore2')], [22.5, B('wrist')], [24.6, B('wrist')], [27.6, B('hand')]]);
    return spread(c, [[-3, B('delt1')], [3.5, B('delt2')], [10, B('upper1')], [18, B('upper2')], [25, B('upper2')], [30, B('elbow')], [35.5, B('fore1')]]);
  };
  const legBones = (p: V3): [number, number][] => {
    const c = chain(p, RL.hip, RL.knee, RL.ankle, BODY.thigh);
    if (c > BODY.thigh + 18) {
      const s = along(p, RL.knee, RL.ankle);
      const ahead = dot(sub(p, RL.ball), RL.dir);
      if (s > BODY.shin - 6) {
        const ankle = spread(s, [[BODY.shin - 5, B('shin')], [BODY.shin + 1.5, B('foot')]]);
        if (ahead < -2) return ankle;
        return spread(ahead, [[-2, B('foot')], [1.8, B('toe')]]);
      }
      return [[B('shin'), 1]];
    }
    return spread(c, [[-4, B('hip1')], [4.5, B('hip2')], [14, B('thigh')], [36, B('thigh')], [43, B('knee')], [50.5, B('shin')]]);
  };
  const base = REST.base;
  const trunkBones = (p: V3): [number, number][] => {
    const s = p[1] - base[1];
    const x = p[0] - base[0];
    const spine = spread(s, [[-5, trunkBone('pelvis')], [6, trunkBone('lumbar')], [12, trunkBone('lumbar')], [23, trunkBone('thorax')], [44, trunkBone('thorax')], [50, trunkBone('neck')]]);
    const girdle = sstep(4, 14, Math.abs(p[2])) * sstep(29, 40, s) * 0.85;
    const nod = sstep(51.5, 56.5, s + 0.3 * (x - 1.5));
    const out: [number, number][] = [];
    for (const [b, w] of spine) out.push([b, w * (1 - girdle) * (1 - nod)]);
    if (girdle > 0) out.push([B('clav'), girdle * (1 - nod)]);
    if (nod > 0) out.push([trunkBone('head'), nod]);
    return out;
  };
  const headBones = (p: V3): [number, number][] => {
    const nod = sstep(50.5, 56, p[1] - base[1] + 0.3 * (p[0] - base[0] - 1.5));
    return [[trunkBone('neck'), 1 - nod], [trunkBone('head'), nod]];
  };
  let weights = P.map((p, i) => {
    const w = new Float64Array(BONE_COUNT);
    const [t, h, a, l] = part[i];
    if (t > 0.004) for (const [b, v] of trunkBones(p)) w[b] += v * t;
    if (h > 0.004) for (const [b, v] of headBones(p)) w[b] += v * h;
    if (a > 0.004) for (const [b, v] of armBones(p)) w[b] += v * a;
    if (l > 0.004) for (const [b, v] of legBones(p)) w[b] += v * l;
    return w;
  });
  for (let r = 0; r < 4; r++)
    weights = weights.map((w, i) => {
      const o = Float64Array.from(w);
      for (const j of link[i]) for (let b = 0; b < BONE_COUNT; b++) o[b] += weights[j][b] * 0.7;
      const s = o.reduce((x, y) => x + y, 0);
      return o.map((v) => v / s);
    });
  const bones = new Uint8Array(P.length * 4);
  const share = new Uint8Array(P.length * 4);
  weights.forEach((w, i) => {
    const top = Array.from(w, (v, b) => [v, b]).sort((x, y) => y[0] - x[0]).slice(0, 4);
    const s = top.reduce((x, [v]) => x + v, 0);
    let left = 255;
    top.forEach(([v, b], j) => {
      const q = j === 3 ? 0 : Math.round((v / s) * 255);
      bones[4 * i + j] = q || j === 3 ? b : 0;
      share[4 * i + j] = q;
      left -= q;
    });
    // the fourth takes what's left, so the shares always make a whole
    if (left < 0) share[4 * i] += left;
    else share[4 * i + 3] = left;
    if (!share[4 * i + 3]) bones[4 * i + 3] = 0;
  });
  console.timeEnd('skin');

  /* ---------- how far inside each muscle each point is ---------- */
  console.time('muscles');
  const depth: Record<string, Uint8Array> = {};
  for (const m of Object.keys(MUSCLE_PARTS)) depth[m] = new Uint8Array(P.length);
  P.forEach((p, i) => {
    const set = relevant(p, 1.6).filter((q) => !q.cut);
    const ds = set.map((q) => q.d(p[0], p[1], p[2]));
    for (const [m, tags] of Object.entries(MUSCLE_PARTS)) {
      let own = 9;
      let other = 9;
      set.forEach((q, j) => {
        if (q.tag && tags.includes(q.tag)) own = Math.min(own, ds[j]);
        else other = Math.min(other, ds[j]);
      });
      if (own > 2.2) continue;
      // 128 is the muscle's edge; 0 is well outside, 255 well inside
      depth[m][i] = Math.round(clamp(128 + ((other - own) / 1.6) * 127, 0, 255));
    }
  });
  for (const m of Object.keys(depth)) if (!depth[m].some((v) => v > 150)) throw new Error(`${m} doesn't show anywhere on the skin`);
  console.timeEnd('muscles');

  /* ---------- packing ---------- */
  const b64 = (a: Uint8Array) => Buffer.from(a).toString('base64');
  const min = [0, 1, 2].map((x) => Math.min(...P.map((p) => p[x])));
  const max = [0, 1, 2].map((x) => Math.max(...P.map((p) => p[x])));
  const Q = 16383;
  /** differences from the point before, low bytes then high */
  const deltas = (a: number[]) => {
    const out = new Uint8Array(a.length * 2);
    let prev = 0;
    a.forEach((v, i) => {
      const d = v - prev;
      prev = v;
      const z = d < 0 ? -2 * d - 1 : 2 * d;
      out[i] = z & 255;
      out[a.length + i] = z >> 8;
    });
    return out;
  };
  const span = max.map((v, x) => v - min[x]);
  const planes = [0, 1, 2].map((x) => deltas(P.map((p) => Math.round(((p[x] - min[x]) / span[x]) * Q))));
  const oct = new Uint8Array(P.length * 2);
  nrm.forEach((v, i) => {
    const s = Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]);
    let [a, b] = [v[0] / s, v[1] / s];
    if (v[2] < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
    oct[i] = Math.round((a * 0.5 + 0.5) * 255);
    oct[P.length + i] = Math.round((b * 0.5 + 0.5) * 255);
  });
  /** runs of nothing, then runs of something */
  const sparse = (a: Uint8Array) => {
    const out: number[] = [];
    let i = 0;
    while (i < a.length) {
      let z = 0;
      while (i + z < a.length && !a[i + z]) z++;
      i += z;
      let v = 0;
      while (i + v < a.length && a[i + v] && v < 65535) v++;
      out.push(z & 255, z >> 8, v & 255, v >> 8, ...a.subarray(i, i + v));
      i += v;
    }
    return Uint8Array.from(out);
  };
  // each point the first time it's used is one more than the last new one
  const index: number[] = [];
  let next = 0;
  for (const v of ix) {
    index.push(next - v);
    if (v === next) next++;
  }
  const wide = new Uint8Array(index.length * 2);
  index.forEach((v, i) => {
    wide[i] = v & 255;
    wide[index.length + i] = v >> 8;
  });
  const plane4 = (a: Uint8Array) => {
    const o = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i++) o[(i & 3) * (a.length / 4) + (i >> 2)] = a[i];
    return o;
  };
  const data = {
    points: P.length,
    triangles: ix.length / 3,
    min: min.map((v) => +v.toFixed(4)),
    span: span.map((v) => +v.toFixed(4)),
    x: b64(planes[0]),
    y: b64(planes[1]),
    z: b64(planes[2]),
    normals: b64(oct),
    crease: b64(Uint8Array.from(ao, (v) => Math.round(v * 255))),
    bones: b64(plane4(bones)),
    shares: b64(plane4(share)),
    index: b64(wide),
    muscles: Object.fromEntries(Object.entries(depth).map(([m, a]) => [m, b64(sparse(a))])),
  };
  const text = `/* Made by scripts/mannequin.ts from scripts/mannequin/anatomy.ts. Don't edit: change the anatomy and run it again. */
import type { PackedFigure } from './mannequin';

export const FIGURE: PackedFigure = ${JSON.stringify(data)};
`;
  writeFileSync('src/lib/formDemo/three/mannequin.data.ts', text);
  console.log(`${data.points} points, ${data.triangles} triangles in the half; file ${(text.length / 1024).toFixed(0)} KB, gzip ${(gzipSync(text).length / 1024).toFixed(0)} KB, brotli ${(brotliCompressSync(text).length / 1024).toFixed(0)} KB`);
}
main();
