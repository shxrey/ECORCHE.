import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { MuscleId } from '../muscles';
import { FIGURE } from './mannequin.data';
import { inflate, STEP, unpackMesh, type Mesh } from './mesh';
import { mirrorBone } from './skeleton';

/**
 * The mannequin's skin, unpacked from mannequin.data.ts (which
 * scripts/mannequin.ts sculpts): the stored right half and its mirror image,
 * welded down the middle.
 */

export interface Figure {
  geometry: BufferGeometry;
  /** how far inside a muscle every point is (0–255, 128 its edge) */
  muscle: (id: MuscleId) => Uint8Array;
  /** which side each point is on: 1 right, -1 left, 0 the middle */
  side: Int8Array;
}

let half: Promise<Mesh> | null = null;
/** The stored half; kept, so only the first demo opened has to unpack it. */
const stored = () =>
  (half ??= inflate(FIGURE).then(
    (data) => unpackMesh(FIGURE, data),
    (e) => {
      half = null;
      throw e;
    },
  ));

export async function loadFigure(): Promise<Figure> {
  const F = await stored();
  const { crease, bones, shares } = F;
  const n = crease.length;
  // the left half: every point off the middle again, mirrored
  const twin = new Uint32Array(n);
  let total = n;
  for (let i = 0; i < n; i++) twin[i] = F.at[3 * i + 2] < STEP / 2 ? i : total++;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const ao = new Uint8Array(total);
  const skinIndex = new Uint8Array(total * 4);
  const skinWeight = new Uint8Array(total * 4);
  const side = new Int8Array(total);
  for (let i = 0; i < n; i++) {
    let a = F.facing[2 * i] / 127.5 - 1;
    let b = F.facing[2 * i + 1] / 127.5 - 1;
    const c = 1 - Math.abs(a) - Math.abs(b);
    if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
    const mid = twin[i] === i;
    const l = Math.hypot(a, b, mid ? 0 : c) || 1;
    const put = (j: number, k: 1 | -1) => {
      pos[3 * j] = F.at[3 * i];
      pos[3 * j + 1] = F.at[3 * i + 1];
      pos[3 * j + 2] = mid ? 0 : k * F.at[3 * i + 2];
      nrm[3 * j] = a / l;
      nrm[3 * j + 1] = b / l;
      nrm[3 * j + 2] = mid ? 0 : (k * c) / l;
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
  const m = F.index.length;
  const index = new Uint16Array(m * 2);
  index.set(F.index);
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
    const b = F.muscles[id];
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
