import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { MuscleId } from '../muscles';
import { FIGURE } from './mannequin.data';
import { mirrorBone } from './skeleton';

/**
 * The mannequin's skin, unpacked from mannequin.data.ts (which
 * scripts/mannequin.ts sculpts): the stored right half and its mirror image,
 * welded down the middle.
 */

export interface PackedFigure {
  points: number;
  triangles: number;
  min: number[];
  span: number[];
  /** positions: 14 bits an axis, as differences from the point before */
  x: string;
  y: string;
  z: string;
  /** directions the skin faces, folded onto a square (octahedral) */
  normals: string;
  /** how open each point is, 0 (deep in a crease) to 255 */
  crease: string;
  bones: string;
  shares: string;
  index: string;
  /** per muscle, how far inside it each point is: 128 is its edge */
  muscles: Record<string, string>;
}

const bytes = (b64: string): Uint8Array => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

function axis(b64: string, min: number, span: number, n: number): Float32Array {
  const b = bytes(b64);
  const out = new Float32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) {
    const z = b[i] | (b[n + i] << 8);
    v += z & 1 ? -(z + 1) / 2 : z / 2;
    out[i] = min + (v / 16383) * span;
  }
  return out;
}

const planes4 = (b64: string, n: number): Uint8Array => {
  const b = bytes(b64);
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) out[4 * i + j] = b[j * n + i];
  return out;
};

export interface Figure {
  geometry: BufferGeometry;
  /** how far inside a muscle every point is (0–255, 128 its edge) */
  muscle: (id: MuscleId) => Uint8Array;
  /** which side each point is on: 1 right, -1 left, 0 the middle */
  side: Int8Array;
}

export function unpackFigure(): Figure {
  const F = FIGURE;
  const n = F.points;
  const x = axis(F.x, F.min[0], F.span[0], n);
  const y = axis(F.y, F.min[1], F.span[1], n);
  const z = axis(F.z, F.min[2], F.span[2], n);
  const nb = bytes(F.normals);
  const crease = bytes(F.crease);
  const bones = planes4(F.bones, n);
  const shares = planes4(F.shares, n);
  // the left half: every point off the middle again, mirrored
  const twin = new Uint32Array(n);
  let total = n;
  for (let i = 0; i < n; i++) twin[i] = z[i] < 0.012 ? i : total++;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const ao = new Uint8Array(total);
  const skinIndex = new Uint8Array(total * 4);
  const skinWeight = new Uint8Array(total * 4);
  const side = new Int8Array(total);
  for (let i = 0; i < n; i++) {
    let a = nb[i] / 127.5 - 1;
    let b = nb[n + i] / 127.5 - 1;
    const c = 1 - Math.abs(a) - Math.abs(b);
    if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
    const mid = twin[i] === i;
    const l = Math.hypot(a, b, mid ? 0 : c) || 1;
    const put = (j: number, k: 1 | -1) => {
      pos.set([x[i], y[i], mid ? 0 : k * z[i]], j * 3);
      nrm.set([a / l, b / l, mid ? 0 : (k * c) / l], j * 3);
      ao[j] = crease[i];
      side[j] = mid ? 0 : k;
      for (let q = 0; q < 4; q++) {
        const bone = bones[4 * i + q];
        skinIndex[4 * j + q] = k > 0 ? bone : mirrorBone(bone);
        skinWeight[4 * j + q] = shares[4 * i + q];
      }
    };
    put(i, 1);
    if (!mid) put(twin[i], -1);
  }
  const ib = bytes(F.index);
  const m = F.triangles * 3;
  const index = new Uint16Array(m * 2);
  let next = 0;
  for (let i = 0; i < m; i++) {
    const back = ib[i] | (ib[m + i] << 8);
    index[i] = next - back;
    if (!back) next++;
  }
  // mirrored triangles wind the other way
  for (let i = 0; i < m; i += 3) {
    index[m + i] = twin[index[i]];
    index[m + i + 1] = twin[index[i + 2]];
    index[m + i + 2] = twin[index[i + 1]];
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new BufferAttribute(nrm, 3));
  geometry.setAttribute('crease', new BufferAttribute(ao, 1, true));
  geometry.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.boundingSphere = new Sphere(new Vector3(0, 90, 0), 400);
  const muscle = (id: MuscleId): Uint8Array => {
    const b = bytes(F.muscles[id]);
    const out = new Uint8Array(total);
    let i = 0;
    let q = 0;
    while (q < b.length) {
      i += b[q] | (b[q + 1] << 8);
      const run = b[q + 2] | (b[q + 3] << 8);
      q += 4;
      for (let r = 0; r < run; r++, i++) out[i] = out[twin[i]] = b[q++];
    }
    return out;
  };
  return { geometry, muscle, side };
}
