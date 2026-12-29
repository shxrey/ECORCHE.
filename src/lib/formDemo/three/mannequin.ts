import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import type { Side } from '../body';
import { dist, dot, norm, sub, type V3 } from '../math';
import type { MuscleId } from '../muscles';
import { FIGURE } from './mannequin.data';
import { inflate, STEP, unpackMesh, type Mesh, type PackedMesh } from './mesh';
import { mirrorBone, restPose } from './skeleton';

/**
 * The mannequin's skin, unpacked from mannequin.data.ts (which
 * scripts/mannequin.ts sculpts): the stored right half and its mirror image,
 * welded down the middle. Its hands are fists; a lift that lets go swaps in
 * open ones (hand.data.ts), which load only then.
 */

export interface Figure {
  geometry: BufferGeometry;
  /** how far inside a muscle every point is (0–255, 128 its edge) */
  muscle: (id: MuscleId) => Uint8Array;
  /** which side each point is on: 1 right, -1 left, 0 the middle */
  side: Int8Array;
}

/** How far down the forearm an open hand starts, cm from the elbow: well short of the wrist, so the wrist bends in one piece of skin. */
export const WRIST_CUT = 17;

/** A stored mesh, unpacked once however many demos open. */
function kept(load: () => Promise<PackedMesh>): () => Promise<Mesh> {
  let mesh: Promise<Mesh> | null = null;
  const unpack = async () => {
    const packed = await load();
    return unpackMesh(packed, await inflate(packed));
  };
  return () =>
    (mesh ??= unpack().catch((e) => {
      mesh = null;
      throw e;
    }));
}
const storedHalf = kept(async () => FIGURE);
const storedHand = kept(() => import('./hand.data').then((m) => m.HAND));

/** Starts unpacking the mannequin, for a demo that has something else to wait for too. */
export const warmFigure = () => void storedHalf().catch(() => {});

/** The mannequin, with an open hand on the sides asked for. */
export async function loadFigure(open: readonly Side[] = []): Promise<Figure> {
  const [F, hand] = await Promise.all([storedHalf(), open.length ? storedHand() : null]);
  const n = F.crease.length;
  // the left half: every point off the middle again, mirrored
  const twin = new Uint32Array(n);
  let total = n;
  for (let i = 0; i < n; i++) twin[i] = F.at[3 * i + 2] < STEP / 2 ? i : total++;
  const own = total;
  if (hand) total += hand.crease.length * open.length;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const ao = new Uint8Array(total);
  const skinIndex = new Uint8Array(total * 4);
  const skinWeight = new Uint8Array(total * 4);
  const side = new Int8Array(total);
  /** Writes a stored point as point j, on the right (1) or mirrored (-1). */
  const put = (M: Mesh, i: number, j: number, k: 1 | -1, mid = false) => {
    let a = M.facing[2 * i] / 127.5 - 1;
    let b = M.facing[2 * i + 1] / 127.5 - 1;
    const c = 1 - Math.abs(a) - Math.abs(b);
    if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
    const l = Math.hypot(a, b, mid ? 0 : c) || 1;
    pos[3 * j] = M.at[3 * i];
    pos[3 * j + 1] = M.at[3 * i + 1];
    pos[3 * j + 2] = mid ? 0 : k * M.at[3 * i + 2];
    nrm[3 * j] = a / l;
    nrm[3 * j + 1] = b / l;
    nrm[3 * j + 2] = mid ? 0 : (k * c) / l;
    ao[j] = M.crease[i];
    side[j] = mid ? 0 : k;
    for (let q = 0; q < 4; q++) {
      const bone = M.bones[4 * i + q];
      skinIndex[4 * j + q] = k > 0 ? bone : mirrorBone(bone);
      skinWeight[4 * j + q] = M.shares[4 * i + q];
    }
  };
  for (let i = 0; i < n; i++) {
    const mid = twin[i] === i;
    put(F, i, i, 1, mid);
    if (!mid) put(F, i, twin[i], -1);
  }
  const index: number[] = [];
  /** Adds a stored mesh's triangles, its points numbered by `to`; mirrored ones wind the other way. */
  const join = (ix: ArrayLike<number>, to: (v: number) => number, k: 1 | -1, keep?: (v: number) => boolean) => {
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
      if (keep && !keep(a) && !keep(b) && !keep(c)) continue;
      index.push(to(a), to(k > 0 ? b : c), to(k > 0 ? c : b));
    }
  };
  const { e, w, h } = restPose().arms.R;
  const down = norm(sub(w, e));
  /** not part of the fist (measured on the right, whose points come first) */
  const arm = (v: number) => {
    const p = [F.at[3 * v], F.at[3 * v + 1], F.at[3 * v + 2]] as unknown as V3;
    return dist(p, h) > 24 || dot(sub(p, e), down) < WRIST_CUT;
  };
  join(F.index, (v) => v, 1, open.includes('R') ? arm : undefined);
  join(F.index, (v) => twin[v], -1, open.includes('L') ? arm : undefined);
  open.forEach((s, o) => {
    const k = s === 'R' ? 1 : -1;
    const from = own + o * hand!.crease.length;
    for (let i = 0; i < hand!.crease.length; i++) put(hand!, i, from + i, k);
    join(hand!.index, (v) => from + v, k);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new BufferAttribute(nrm, 3));
  geometry.setAttribute('crease', new BufferAttribute(ao, 1, true));
  geometry.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4, true));
  geometry.setIndex(new BufferAttribute(Uint16Array.from(index), 1));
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
