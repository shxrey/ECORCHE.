import { deflateSync } from 'node:zlib';
import type { V3 } from '../../src/lib/formDemo/math';
import { EDGES, guess, POINTS, STEP } from '../../src/lib/formDemo/three/mesh';

/**
 * Packs the mannequin small (src/lib/formDemo/three/mesh.ts unpacks it).
 *
 * The skin is walked triangle by triangle, each one stepping over an edge of a
 * recent one, so most triangles are a small number: which edge, and whether
 * the third corner is new. Everything about a new corner is then stored as how
 * far it is from what the corners beside it suggest, which is mostly next to
 * nothing, and next to nothing is what deflate squeezes best.
 */

export interface Skin {
  /** cm */
  at: readonly V3[];
  /** facing, unit length */
  normal: readonly V3[];
  /** 0–255 each */
  crease: Uint8Array;
  bones: Uint8Array;
  /** four a point, 255 in all */
  shares: Uint8Array;
  index: ArrayLike<number>;
  /** by muscle, how far inside it each point is */
  muscles: Record<string, Uint8Array>;
}

const zig = (d: number) => (d < 0 ? -2 * d - 1 : 2 * d);
const wrap = (d: number) => zig(((d + 128) & 255) - 128);

/** The triangles in an order that keeps stepping to a neighbour, and the numbers that say how. */
function walk(index: ArrayLike<number>, count: number) {
  const T = index.length / 3;
  const over = new Map<number, number[]>();
  const key = (a: number, b: number) => a * count + b;
  for (let t = 0; t < T; t++)
    for (let k = 0; k < 3; k++) {
      const e = key(index[3 * t + k], index[3 * t + ((k + 1) % 3)]);
      over.set(e, [...(over.get(e) ?? []), t]);
    }
  const used = new Uint8Array(T);
  const name = new Int32Array(count).fill(-1);
  /** new number → old */
  const order: number[] = [];
  const beside: [number, number, number][] = [];
  const codes: number[] = [];
  const far: number[] = [];
  const edges: [number, number, number][] = [];
  const points: number[] = [];
  const remember = (v: number) => {
    const i = points.indexOf(v);
    if (i >= 0) points.splice(i, 1);
    points.unshift(v);
    points.length = Math.min(points.length, POINTS);
  };
  const fresh = (v: number, by: [number, number, number]) => {
    name[v] = order.length;
    order.push(v);
    beside.push(by);
  };
  let seed = 0;
  for (let done = 0; done < T; done++) {
    // the neighbour that costs least: one whose third corner was just used, then one with a new corner, then the rest
    let best = { cost: 1e9, e: -1, t: -1, apex: -1 };
    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e];
      for (const t of over.get(key(b, a)) ?? []) {
        if (used[t]) continue;
        const apex = [0, 1, 2].map((k) => index[3 * t + k]).find((v) => v !== a && v !== b)!;
        const p = points.indexOf(apex);
        const cost = (name[apex] < 0 ? 6 : p >= 0 ? p * 0.5 : 24) + e * 0.6;
        if (cost < best.cost) best = { cost, e, t, apex };
      }
    }
    if (best.t < 0) {
      // nowhere to step: start again somewhere
      while (used[seed]) seed++;
      used[seed] = 1;
      codes.push(EDGES);
      const c = [0, 1, 2].map((k) => index[3 * seed + k]);
      for (const v of c) {
        if (name[v] < 0) {
          far.push(0);
          const last = order.length ? order[order.length - 1] : v;
          fresh(v, [last, last, last]);
        } else far.push(order.length - name[v]);
        remember(v);
      }
      for (let k = 0; k < 3; k++) edges.unshift([c[k], c[(k + 1) % 3], c[(k + 2) % 3]]);
      edges.length = Math.min(edges.length, EDGES);
      continue;
    }
    const [a, b, c] = edges[best.e];
    const v = best.apex;
    used[best.t] = 1;
    const p = points.indexOf(v);
    let how: number;
    if (name[v] < 0) {
      how = 0;
      fresh(v, [a, b, c]);
    } else if (p >= 0) how = 1 + p;
    else {
      how = 1 + POINTS;
      far.push(order.length - name[v]);
    }
    codes.push(best.e + how * (EDGES + 1));
    edges.splice(best.e, 1);
    // the triangle is b, a, v: its two other edges are the ones to step over next
    edges.unshift([v, b, a], [a, v, b]);
    edges.length = Math.min(edges.length, EDGES);
    remember(v);
  }
  return { codes, far, order, beside };
}

/** Every number the page needs, one kind after another, deflated. */
export function pack(s: Skin, text: (bytes: Uint8Array) => string) {
  const count = s.at.length;
  const { codes, far, order, beside } = walk(s.index, count);
  if (order.length !== count) throw new Error('some points belong to no triangle');
  if (Math.max(...codes) > 255) throw new Error('the walk needs bigger codes');
  const streams: number[][] = [];
  const add = (a: number[]) => void streams.push(a);
  const wide = (a: number[]) => {
    add(a.map((v) => v & 255));
    add(a.map((v) => v >> 8));
  };
  add(codes);
  wide(far);

  const min = [0, 1, 2].map((x) => Math.min(...s.at.map((p) => p[x])));
  const grid = s.at.map((p) => p.map((v, x) => Math.round((v - min[x]) / STEP)));
  for (let x = 0; x < 3; x++) {
    const d = order.map((v, i) => zig(grid[v][x] - (grid[beside[i][0]][x] + grid[beside[i][1]][x] - grid[beside[i][2]][x])));
    // (the first point of all has nothing beside it)
    d[0] = zig(grid[order[0]][x]);
    wide(d);
  }
  const fold = s.normal.map((n) => {
    const l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]);
    let [a, b] = [n[0] / l, n[1] / l];
    if (n[2] < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
    return [a, b].map((v) => Math.round((v * 0.5 + 0.5) * 255));
  });
  const near = (of: (v: number) => number) => add(order.map((v, i) => wrap(of(v) - (i ? guess(of(beside[i][0]), of(beside[i][1])) : 0))));
  near((v) => fold[v][0]);
  near((v) => fold[v][1]);
  near((v) => s.crease[v]);

  /* the bones: put each point's four in the same places as its neighbour's, so most don't change */
  const bones = s.bones.slice();
  const shares = s.shares.slice();
  order.forEach((v, i) => {
    const from = beside[i][0];
    if (!i || from === v) return;
    const mine = [0, 1, 2, 3].map((k) => [bones[4 * v + k], shares[4 * v + k]]).filter(([, w]) => w);
    const put: (number[] | null)[] = [null, null, null, null];
    for (let k = 0; k < 4; k++) {
      const at = mine.findIndex(([b]) => b === bones[4 * from + k]);
      if (at >= 0) [put[k]] = mine.splice(at, 1);
    }
    for (let k = 0; k < 4; k++) {
      // an empty place keeps its neighbour's bone, carrying nothing
      const [b, w] = put[k] ?? mine.shift() ?? [bones[4 * from + k], 0];
      bones[4 * v + k] = b;
      shares[4 * v + k] = w;
    }
    if (mine.length) throw new Error('a bone lost its place');
  });
  for (let k = 0; k < 4; k++) add(order.map((v, i) => (i && beside[i][0] !== v ? bones[4 * v + k] ^ bones[4 * beside[i][0] + k] : bones[4 * v + k])));
  // (the fourth share is what's left)
  for (let k = 0; k < 3; k++) near((v) => shares[4 * v + k]);

  const muscles: Record<string, number> = {};
  for (const [m, depth] of Object.entries(s.muscles)) {
    /* runs of nothing, then runs of something */
    const out: number[] = [];
    let i = 0;
    while (i < count) {
      let z = 0;
      while (i + z < count && !depth[order[i + z]]) z++;
      i += z;
      let n = 0;
      while (i + n < count && depth[order[i + n]]) n++;
      out.push(z & 255, z >> 8, n & 255, n >> 8);
      for (let q = 0; q < n; q++) out.push(depth[order[i + q]]);
      i += n;
    }
    muscles[m] = out.length;
    add(out);
  }
  const all = Uint8Array.from(streams.flat());
  const small = deflateSync(all, { level: 9, memLevel: 9 });
  const sizes = streams.map((a) => deflateSync(Uint8Array.from(a), { level: 9 }).length);
  return {
    figure: { points: count, triangles: codes.length, far: far.length, min: min.map((v) => +v.toFixed(4)), muscles, size: all.length, bytes: text(small) },
    order,
    sizes: { walk: sizes[0] + sizes[1] + sizes[2], positions: sizes.slice(3, 9).reduce((a, b) => a + b), normals: sizes[9] + sizes[10], crease: sizes[11], bones: sizes.slice(12, 16).reduce((a, b) => a + b), shares: sizes[16] + sizes[17] + sizes[18], muscles: sizes.slice(19).reduce((a, b) => a + b, 0), all: small.length },
  };
}
