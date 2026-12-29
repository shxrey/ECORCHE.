/**
 * Sculpts the form demos' 3D mannequin and writes it to
 * src/lib/formDemo/three/mannequin.data.ts, so phones only unpack it:
 *
 *   npx tsx scripts/mannequin.ts [--fast]
 *   npx tsx scripts/mannequin.ts --hand     the open right hand (three/hand.data.ts) for lifts that let go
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
import { BONE_COUNT, KNUCKLES, sideBone, trunkBone, type SideBone } from '../src/lib/formDemo/three/skeleton';
import { figure, Hd, MUSCLE_PARTS, openHand, REST } from './mannequin/anatomy';
import { WRIST_CUT } from '../src/lib/formDemo/three/mannequin';
import { inflate, unpackMesh } from '../src/lib/formDemo/three/mesh';
import { pack } from './mannequin/pack';
import { field, type Prim } from './mannequin/sdf';

const FAST = process.argv.includes('--fast');
const HAND = process.argv.includes('--hand');
const STEP = HAND ? 0.3 : FAST ? 0.8 : 0.5;
/** triangles kept in the half figure */
const KEEP = HAND ? 2700 : 17000;
const BLOCK = 4;

const prims = HAND ? openHand() : figure();
const middle = REST.arms.R.h;
const lo: V3 = HAND ? [middle[0] - 16, middle[1] - 18, 0] : [-22, -0.6, 0];
const hi: V3 = HAND ? [middle[0] + 16, middle[1] + 14, middle[2] + 18] : [40, 179, 72];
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
const alongArm = (q: number) => dot(sub([pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], REST.arms.R.e), norm(sub(REST.arms.R.w, REST.arms.R.e)));
/** the hand's open end, where it goes into the forearm's skin */
const rim = new Set<number>();
if (HAND) {
  tri = tri.filter((_, i) => [0, 1, 2].every((k) => alongArm(tri[i - (i % 3) + k]) > WRIST_CUT - 0.8));
  const sides = new Set<string>();
  for (let i = 0; i < tri.length; i++) sides.add(`${tri[i]},${tri[i - (i % 3) + ((i + 1) % 3)]}`);
  for (const e of sides) {
    const [a, b] = e.split(',');
    if (!sides.has(`${b},${a}`)) rim.add(+a).add(+b);
  }
}
console.log(`skin: ${pos.length / 3} points, ${tri.length / 3} triangles`);

/** How far p is down the line from a toward b. */
const along = (p: V3, a: V3, b: V3) => dot(sub(p, a), norm(sub(b, a)));

/** The nearest place on the figure's skin round the forearm (from the last time the figure was made), and the bones that carry it. */
async function sleeve() {
  const { FIGURE } = await import('../src/lib/formDemo/three/mannequin.data');
  const F = unpackMesh(FIGURE, await inflate(FIGURE));
  const spot = (v: number): V3 => [F.at[3 * v], F.at[3 * v + 1], F.at[3 * v + 2]];
  const near: number[] = [];
  for (let t = 0; t < F.index.length; t += 3) {
    const l = along(spot(F.index[t]), REST.arms.R.e, REST.arms.R.w);
    if (l > WRIST_CUT - 6 && l < WRIST_CUT + 9 && dist(spot(F.index[t]), REST.arms.R.h) < 26) near.push(t);
  }
  return (p: V3) => {
    let best = 1e9;
    let at = p;
    let from: [number, number][] = [];
    for (const t of near) {
      const v = [0, 1, 2].map((k) => F.index[t + k]);
      const [a, b, c] = v.map(spot);
      // walk to the nearest point of the triangle by halving toward its corners' pull
      let u: V3 = [1 / 3, 1 / 3, 1 / 3];
      const point = (w: V3): V3 => [0, 1, 2].map((k) => a[k] * w[0] + b[k] * w[1] + c[k] * w[2]) as unknown as V3;
      if (dist(point(u), p) > best + 3) continue;
      for (let step = 0.5; step > 0.004; step /= 2)
        for (let again = 0; again < 3; again++)
          for (const k of [0, 1, 2]) {
            const w = u.map((x, j) => x * (1 - step) + (j === k ? step : 0)) as unknown as V3;
            if (dist(point(w), p) < dist(point(u), p)) u = w;
          }
      const d = dist(point(u), p);
      if (d < best) [best, at, from] = [d, point(u), v.map((x, k) => [x, u[k]])];
    }
    const weights = new Float64Array(BONE_COUNT);
    for (const [v, share] of from) for (let k = 0; k < 4; k++) weights[F.bones[4 * v + k]] += (share * F.shares[4 * v + k]) / 255;
    return { at, weights };
  };
}

async function main() {
  await MeshoptSimplifier.ready;
  await MeshoptEncoder.ready;
  console.time('simplify');
  const V = Float32Array.from(pos);
  const count = pos.length / 3;
  const N = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) N.set(grad([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], 0.3), i * 3);
  const lock = Uint8Array.from({ length: count }, (_, i) => (pos[3 * i + 2] === 0 || rim.has(i) ? 1 : 0));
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
  const top = REST.neckTop[1];
  const ao = P.map((p, i) => {
    let shut = 0;
    let all = 0;
    for (const [h, w] of [[0.5, 1], [1.1, 0.8], [2.2, 0.55], [4, 0.35], [7, 0.2]] as const) {
      const q: V3 = [p[0] + nrm[i][0] * h, p[1] + nrm[i][1] * h, p[2] + nrm[i][2] * h];
      const set = setAt(q);
      shut += w * clamp(1 - field(set, q[0], q[1], Math.abs(q[2])) / h, 0, 1);
      all += w;
    }
    // (the face's few hollows stay soft)
    return clamp(1 - 1.55 * (shut / all) * (1 - 0.6 * sstep(top - 2, top + 3, p[1])), 0, 1);
  });
  console.timeEnd('shade');

  const fitted = new Map<number, { own: number; w: Float64Array }>();
  if (HAND) {
    // its cut end lies just under the figure's own skin, and moves with it
    const skinAt = await sleeve();
    P.forEach((p, i) => {
      const own = 1 - sstep(WRIST_CUT + 1.5, WRIST_CUT + 4.5, along(p, REST.arms.R.e, REST.arms.R.w));
      if (own <= 0) return;
      const { at: q, weights: w } = skinAt(p);
      fitted.set(i, { own, w });
      P[i] = [0, 1, 2].map((k) => p[k] + (q[k] - nrm[i][k] * 0.05 - p[k]) * own) as unknown as V3;
    });
  }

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
  /** The open hand: the wrist, then the fingers from their knuckles (the thumb goes with the palm). */
  const handBones = (p: V3): [number, number][] => {
    const o = Hd(0, 0, 0);
    const d = dot(sub(p, o), sub(Hd(1, 0, 0), o));
    const t = dot(sub(p, o), sub(Hd(0, 0, 1), o));
    const palm = spread(along(p, RA.e, RA.w), [[7, B('fore1')], [15.5, B('fore2')], [21.6, B('wrist')], [22, B('wrist')], [29, B('hand')]]);
    if (d < 0 || (t > 4.9 && d < 3.6)) return palm;
    return spread(d, [[KNUCKLES[0][0] - 1.1, B('hand')], [KNUCKLES[0][0] + 0.9, B('finger1')], [KNUCKLES[1][0] - 0.8, B('finger1')], [KNUCKLES[1][0] + 0.8, B('finger2')]]);
  };
  const armBones = (p: V3): [number, number][] => {
    if (HAND) return handBones(p);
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
  for (let r = 0; r < (HAND ? 1 : 4); r++)
    weights = weights.map((w, i) => {
      const o = Float64Array.from(w);
      for (const j of link[i]) for (let b = 0; b < BONE_COUNT; b++) o[b] += weights[j][b] * 0.7;
      const s = o.reduce((x, y) => x + y, 0);
      return o.map((v) => v / s);
    });
  for (const [i, { own, w }] of fitted) weights[i] = weights[i].map((v, b) => v + (w[b] - v) * own);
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
  for (const m of HAND ? [] : Object.keys(MUSCLE_PARTS)) depth[m] = new Uint8Array(P.length);
  P.forEach((p, i) => {
    const set = relevant(p, 1.6).filter((q) => !q.cut);
    const ds = set.map((q) => q.d(p[0], p[1], p[2]));
    for (const [m, tags] of Object.entries(HAND ? {} : MUSCLE_PARTS)) {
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
  const { figure: data, sizes } = pack({ at: P, normal: nrm, crease: Uint8Array.from(ao, (v) => Math.round(v * 255)), bones, shares: share, index: ix, muscles: depth }, (b) => Buffer.from(b).toString('base64'));
  console.log('packed, bytes:', sizes);
  const text = `/* Made by scripts/mannequin.ts from scripts/mannequin/anatomy.ts. Don't edit: change the anatomy and run it again. */
import type { PackedMesh } from './mesh';

export const ${HAND ? 'HAND' : 'FIGURE'}: PackedMesh = ${JSON.stringify(data)};
`;
  writeFileSync(`src/lib/formDemo/three/${HAND ? 'hand' : 'mannequin'}.data.ts`, text);
  console.log(`${data.points} points, ${data.triangles} triangles in the half; file ${(text.length / 1024).toFixed(0)} KB, gzip ${(gzipSync(text).length / 1024).toFixed(0)} KB, brotli ${(brotliCompressSync(text).length / 1024).toFixed(0)} KB`);
}
main();
