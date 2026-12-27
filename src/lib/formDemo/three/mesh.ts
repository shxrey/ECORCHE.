/**
 * Unpacks the mannequin's mesh as scripts/mannequin/pack.ts packed it: a walk
 * over the skin, triangle by triangle, where each new corner is stored as how
 * far it is from what the corners beside it suggest. The numbers come deflated;
 * the browser inflates them itself, off the main thread.
 */

/** Edges the walk can step over from, and corners it remembers. */
export const EDGES = 15;
export const POINTS = 14;
/** The grid positions are rounded to, cm: a tenth of a millimetre either way. */
export const STEP = 0.02;
/** What a new corner's normal, crease or share is likely to be, given two corners beside it. */
export const guess = (a: number, b: number) => (a + b) >> 1;

export interface PackedMesh {
  points: number;
  triangles: number;
  /** corners the walk had to look up */
  far: number;
  min: number[];
  /** each muscle's length in bytes, in order */
  muscles: Record<string, number>;
  /** bytes, once inflated */
  size: number;
  /** deflated, as text */
  bytes: string;
}

export interface Mesh {
  /** cm, three a point */
  at: Float32Array;
  /** folded onto a square, two a point */
  facing: Uint8Array;
  crease: Uint8Array;
  bones: Uint8Array;
  shares: Uint8Array;
  index: Uint16Array;
  /** a muscle's runs, as packed */
  muscles: Record<string, Uint8Array>;
}

/** The numbers, inflated. Throws where the browser can't (before 2023), and the demo then plays flat. */
export async function inflate(m: PackedMesh): Promise<Uint8Array> {
  const text = atob(m.bytes);
  const small = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) small[i] = text.charCodeAt(i);
  const out = new Uint8Array(await new Response(new Blob([small]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if (out.length !== m.size) throw new Error('the mannequin arrived incomplete');
  return out;
}

const unzig = (z: number) => (z & 1 ? -(z + 1) / 2 : z / 2);

export function unpackMesh(m: PackedMesh, data: Uint8Array): Mesh {
  const n = m.points;
  let at = 0;
  const take = (len: number) => data.subarray(at, (at += len));
  const codes = take(m.triangles);
  const farLow = take(m.far);
  const farHigh = take(m.far);
  const place = [0, 1, 2].map(() => [take(n), take(n)]);
  const near = Array.from({ length: 3 }, () => take(n)); // facing (two) and crease
  const bone = Array.from({ length: 4 }, () => take(n));
  const share = Array.from({ length: 3 }, () => take(n));

  const grid = new Int32Array(n * 3);
  const facing = new Uint8Array(n * 2);
  const crease = new Uint8Array(n);
  const bones = new Uint8Array(n * 4);
  const shares = new Uint8Array(n * 4);
  const index = new Uint16Array(m.triangles * 3);
  let next = 0;
  /** a new corner, across the edge a–b from c */
  const fresh = (a: number, b: number, c: number) => {
    const v = next++;
    const first = v === 0;
    for (let x = 0; x < 3; x++) grid[3 * v + x] = unzig(place[x][0][v] | (place[x][1][v] << 8)) + (first ? 0 : grid[3 * a + x] + grid[3 * b + x] - grid[3 * c + x]);
    const by = (d: number, p: number, q: number) => (unzig(d) + (first ? 0 : guess(p, q))) & 255;
    facing[2 * v] = by(near[0][v], facing[2 * a], facing[2 * b]);
    facing[2 * v + 1] = by(near[1][v], facing[2 * a + 1], facing[2 * b + 1]);
    crease[v] = by(near[2][v], crease[a], crease[b]);
    let left = 255;
    for (let k = 0; k < 4; k++) {
      bones[4 * v + k] = first ? bone[k][v] : bone[k][v] ^ bones[4 * a + k];
      if (k < 3) left -= shares[4 * v + k] = by(share[k][v], shares[4 * a + k], shares[4 * b + k]);
    }
    shares[4 * v + 3] = left;
    return v;
  };

  /* the walk (the same steps as pack.ts's) */
  const edges: number[][] = [];
  const recent: number[] = [];
  const remember = (v: number) => {
    const i = recent.indexOf(v);
    if (i >= 0) recent.splice(i, 1);
    recent.unshift(v);
    if (recent.length > POINTS) recent.pop();
  };
  const step = (a: number, b: number, c: number) => {
    edges.unshift([a, b, c]);
    if (edges.length > EDGES) edges.pop();
  };
  let f = 0;
  const look = () => {
    const back = farLow[f] | (farHigh[f] << 8);
    f++;
    return back;
  };
  for (let t = 0; t < m.triangles; t++) {
    const e = codes[t] % (EDGES + 1);
    if (e === EDGES) {
      const c = [0, 1, 2].map(() => {
        const back = look();
        const last = Math.max(0, next - 1);
        const v = back ? next - back : fresh(last, last, last);
        remember(v);
        return v;
      });
      index.set(c, 3 * t);
      for (let k = 0; k < 3; k++) step(c[k], c[(k + 1) % 3], c[(k + 2) % 3]);
      continue;
    }
    const how = (codes[t] - e) / (EDGES + 1);
    const [a, b, c] = edges[e];
    edges.splice(e, 1);
    const v = how === 0 ? fresh(a, b, c) : how <= POINTS ? recent[how - 1] : next - look();
    index[3 * t] = b;
    index[3 * t + 1] = a;
    index[3 * t + 2] = v;
    step(a, v, b);
    step(v, b, a);
    remember(v);
  }

  const pos = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = m.min[i % 3] + grid[i] * STEP;
  return { at: pos, facing, crease, bones, shares, index, muscles: Object.fromEntries(Object.entries(m.muscles).map(([k, len]) => [k, take(len)])) };
}
