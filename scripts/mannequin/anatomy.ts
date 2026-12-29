import type { Side } from '../../src/lib/formDemo/body';
import { across, add, cross, dist, madd, mix3, mul, neg, norm, rot, sub, type V3 } from '../../src/lib/formDemo/math';
import { restPose } from '../../src/lib/formDemo/three/skeleton';
import { axes, ellipsoid, loft, mirrored, type Prim, type Station } from './sdf';

/**
 * The mannequin's anatomy: bone, muscle and tendon as lofted shapes, placed
 * in the rest pose from body.ts's own joints. Only the right side is written;
 * the left is its mirror image. Lengths are in centimetres.
 *
 * Trunk points are (forward of the spine's line, up from its base, out to the
 * side): 0 is the top of the pelvis, 18 the waist joint, 46 the base of the
 * neck. Limb points are (along the bone from its top joint, toward its front,
 * outward).
 */

export const REST = restPose();
const R: Side = 'R';
const A = REST.arms[R];
const L = REST.legs[R];

const T = (x: number, s: number, z: number): V3 => add(REST.base, [x, s, z]);

interface Limb {
  o: V3;
  ax: V3;
  a: V3;
  l: V3;
}
const limb = (o: V3, to: V3, ant: V3): Limb => {
  const ax = norm(sub(to, o));
  const a = norm(across(ant, ax));
  return { o, ax, a, l: cross(ax, a) };
};
const UA = limb(A.s, A.e, A.ant);
const FA = limb(A.e, A.w, cross(neg(norm(sub(A.w, A.e))), across(UA.l, norm(sub(A.w, A.e)))));
const TH = limb(L.hip, L.knee, L.ant);
const SH = limb(L.knee, L.ankle, L.ant);
const at = (m: Limb, t: number, a: number, l: number): V3 => madd(madd(madd(m.o, m.ax, t), m.a, a), m.l, l);
const dirOf = (m: Limb, a: number, l: number): V3 => norm(add(mul(m.a, a), mul(m.l, l)));
export const U = (t: number, a: number, l: number) => at(UA, t, a, l);
/** the forearm rolls from the elbow's hinge to the palm */
const palmRoll = (() => {
  const n = norm(across(A.palm, FA.ax));
  return Math.atan2(n[0] * FA.l[0] + n[1] * FA.l[1] + n[2] * FA.l[2], n[0] * FA.a[0] + n[1] * FA.a[1] + n[2] * FA.a[2]);
})();
const FL = dist(A.e, A.w);
const foreFrame = (t: number): Limb => {
  const deg = ((palmRoll * 180) / Math.PI) * Math.min(1, Math.max(0, (t - 3) / (FL - 5)));
  return { o: FA.o, ax: FA.ax, a: rot(FA.a, FA.ax, deg), l: rot(FA.l, FA.ax, deg) };
};
export const F = (t: number, a: number, l: number) => at(foreFrame(t), t, a, l);
const fDir = (t: number, a: number, l: number) => dirOf(foreFrame(t), a, l);
export const Th = (t: number, a: number, l: number) => at(TH, t, a, l);
export const Sh = (t: number, a: number, l: number) => at(SH, t, a, l);
const FT = { d: L.dir, u: L.up, l: norm(cross(L.dir, L.up)) };
/** the foot: ahead of the ankle, up from it, outward */
export const Ft = (d: number, u: number, l: number): V3 => madd(madd(madd(L.ankle, FT.d, d), FT.u, u), FT.l, l);
/** the hand: from the middle of the fist toward the knuckles, out of the palm, toward the thumb */
const HD = norm(sub(A.h, A.w));
const HN = norm(across(A.palm, HD));
const HT = cross(HD, HN);
export const Hd = (d: number, n: number, t: number): V3 => madd(madd(madd(A.h, HD, d), HN, n), HT, t);
/** the head: forward, up and out from its middle */
const Hh = (f: number, u: number, r: number): V3 => add(REST.head, [f, u, r]);

/** on the arm from end to end */
const AA: { g: ['a', 'a'] } = { g: ['a', 'a'] };
const st = (p: V3, w: number, h: number, n?: V3): Station => ({ p, w, h, n });
const X: V3 = [1, 0, 0];
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];
const xz = (deg: number): V3 => [Math.cos((deg * Math.PI) / 180), 0, Math.sin((deg * Math.PI) / 180)];

/**
 * How much fuller each muscle is than its bare drawing (cm, all round), and
 * how softly it melts into its neighbours: an athlete's skin over the anatomy,
 * not a flayed one.
 */
const FULL: Record<string, [number, number]> = {
  scm: [0.25, 2],
  erector: [0.3, 2],
  infra: [0.9, 3],
  teres: [0.9, 3],
  lat: [0.55, 2.4],
  trapM: [0.35, 2],
  trapU: [0.6, 2.4],
  serratus: [0.05, 2.2],
  oblique: [0.3, 3.4],
  absU: [0.12, 1],
  absL: [0.1, 2.6],
  pecU: [0.6, 4.4],
  pecM: [0.85, 4.6],
  pecL: [0.7, 2.6],
  gluteMed: [0.4, 2.6],
  gluteMax: [0.3, 1.6],
  hipFlexor: [0.3, 2.4],
  adductor: [0.5, 2.4],
  vastusL: [0.75, 2],
  vastusM: [0.5, 1.5],
  rectusF: [0.6, 1.9],
  sartorius: [0, 2.2],
  bicepsF: [0.5, 1.7],
  semiT: [0.5, 1.7],
  patella: [0.1, 1.4],
  tibialis: [0.35, 1.6],
  peroneus: [0.3, 1.8],
  soleus: [0.35, 1.6],
  gastroc: [0.45, 1.4],
  tricepsLong: [1.1, 1.8],
  tricepsLat: [1.15, 1.6],
  tricepsMed: [0.35, 1.8],
  brachialis: [0.6, 1.7],
  biceps: [1.1, 1.8],
  deltF: [1.1, 2],
  deltS: [1.35, 2],
  deltR: [1.1, 2.2],
  brachioradialis: [0.65, 1.7],
  flexors: [0.65, 1.9],
  extensors: [0.6, 1.9],
  thenar: [0.1, 1.2],
};

const fuller = (q: Prim): Prim => {
  const [grow, soft] = (q.tag && FULL[q.tag]) || [0, 1];
  if (!grow) return { ...q, k: q.k * soft };
  return { ...q, k: q.k * soft, r: q.r + grow, d: (x, y, z) => q.d(x, y, z) - grow };
};

/** Everything on the right, and down the middle. */
function right(): Prim[] {
  const p: Prim[] = [];
  const put = (...q: Prim[]) => p.push(...q.map(fuller));

  /* ---------- the trunk under the muscles ---------- */
  put(
    // rib cage, tapering to the waist
    loft(null, [st(T(4.6, 3, 0), 11.6, 8.4), st(T(5.2, 11, 0), 11.7, 8.4), st(T(6.2, 19, 0), 13, 9.4), st(T(7.2, 28, 0), 14, 10.6), st(T(6.4, 36, 0), 13.4, 10), st(T(4.4, 42.5, 0), 9.5, 7.2)], X, { k: 2, cap: 0.5 }),
    // pelvis
    ellipsoid(null, T(4.1, -5.6, 0), [X, Y, Z], [8.6, 9.6, 14.4], { k: 5 }),
    // shoulder girdle
    loft(null, [st(T(5.5, 42.6, 2), 2.6, 2.6), st(T(4.5, 43, 10), 2.8, 3.2), st(T(3, 42, 17), 4, 4.2)], X, { k: 4, g: ['t', 'a'] }),
  );

  /* ---------- neck and head ---------- */
  put(
    loft(null, [st(T(0.6, 43, 0), 7, 6), st(T(1.3, 49, 0), 6.1, 6.1), st(T(2.5, 56, 0), 5.9, 6.2), st(T(3, 60, 0), 5.6, 6)], X, { k: 3, g: ['t', 'h'] }),
    // sternocleidomastoid: behind the ear to the notch
    loft('scm', [st(Hh(-2.2, -3.4, 5.6), 1.4, 1.2), st(T(4.4, 51.6, 4.6), 1.5, 1.2), st(T(8.6, 45, 1.7), 0.9, 0.8)], norm([0.5, 0, 0.85]), { k: 1, g: ['h', 't'] }),
    // throat
    loft(null, [st(T(6.4, 53.5, 0), 2, 1.8), st(T(7.4, 46.5, 0), 1.5, 1.1)], X, { k: 2.4, g: ['h', 't'] }),
    // skull
    ellipsoid(null, Hh(-0.6, 2.4, 0), [X, Y, Z], [9.1, 8.3, 7.2], { k: 1.5, g: ['h', 'h'] }),
    ellipsoid(null, Hh(3.2, 1.2, 0), [X, Y, Z], [5.9, 7, 6.4], { k: 3, g: ['h', 'h'] }),
    // the face, down to the jaw
    loft(null, [st(Hh(3.6, 0.5, 0), 6.4, 5.4), st(Hh(3.9, -4.2, 0), 6.1, 5.6), st(Hh(4.6, -7.4, 0), 4.7, 4.2), st(Hh(5.4, -9.3, 0), 3.3, 3.2)], X, { k: 2.2, g: ['h', 'h'], cap: 0.55 }),
    // the jaw's corner and edge
    loft(null, [st(Hh(-0.6, -2.6, 5.9), 1.5, 1.2), st(Hh(0.2, -6.4, 5.7), 1.6, 1.3), st(Hh(4.4, -8.9, 3.6), 1.4, 1.3), st(Hh(7.7, -9.5, 0.6), 1.5, 1.4)], Z, { k: 2, g: ['h', 'h'] }),
    // chin
    ellipsoid(null, Hh(8.1, -8.9, 0), [X, Y, Z], [1.6, 1.6, 2.4], { k: 2.2, g: ['h', 'h'] }),
    // brow and cheekbone: a hint of each, or the brow shades the whole face like a visor
    loft(null, [st(Hh(8.05, 2.5, 0.4), 1.1, 0.8), st(Hh(7.35, 2.7, 3), 1.1, 0.75), st(Hh(4.9, 1.9, 5.4), 1, 0.7)], X, { k: 3.4, g: ['h', 'h'] }),
    loft(null, [st(Hh(6.8, -2.7, 3.2), 1.3, 0.9), st(Hh(4.7, -1.9, 5), 1.3, 0.9), st(Hh(1, -0.7, 6.1), 0.8, 0.5)], norm([0.7, 0, 0.7]), { k: 3.2, g: ['h', 'h'] }),
    // the eyes' hollow under the brow, and the cheek's
    ellipsoid(null, Hh(10.75, 0.1, 3.2), [X, Y, Z], [1.6, 1.15, 1.9], { k: 2.8, g: ['h', 'h'], cut: true }),
    ellipsoid(null, Hh(7.7, -5.2, 7.7), [X, Y, Z], [2.2, 2, 1], { k: 3.4, g: ['h', 'h'], cut: true }),
    // nose
    loft(null, [st(Hh(8.2, 1.8, 0), 0.65, 0.85), st(Hh(9.55, -1.4, 0), 0.7, 0.95), st(Hh(10.35, -3.3, 0), 1, 0.9)], X, { k: 1.8, g: ['h', 'h'] }),
    // the mouth, only a swell
    ellipsoid(null, Hh(7.9, -6.2, 0), [X, Y, Z], [1.5, 1.7, 2.7], { k: 2.6, g: ['h', 'h'] }),
    // ear
    loft(null, [st(Hh(-0.9, 1.5, 7.2), 1.5, 0.6), st(Hh(-0.7, -1, 7.1), 1.3, 0.6), st(Hh(-0.1, -3, 6.6), 0.8, 0.5)], norm([-0.35, 0, 1]), { k: 0.7, g: ['h', 'h'] }),
  );

  /* ---------- the back ---------- */
  put(
    loft('erector', [st(T(-0.6, -5, 2.6), 1.9, 2), st(T(-0.5, 4, 3.1), 2.5, 2.6), st(T(-0.8, 13, 3.4), 2.6, 2.8), st(T(-1.8, 22, 3.3), 2.3, 2.4), st(T(-2.6, 31, 2.9), 1.9, 1.8)], neg(X), { k: 1.2 }),
    // shoulder blade and what covers it
    loft('infra', [st(T(-2.6, 40.5, 7.4), 2.2, 2), st(T(-3, 37, 11.4), 3.1, 2.3), st(T(-1.2, 38.4, 16.4), 1.8, 2)], xz(155), { k: 0.9, g: ['t', 'a'] }),
    loft('teres', [st(T(-2.6, 30, 11), 1.8, 1.8), st(T(-1.8, 33.4, 14.8), 2.1, 2.1), st(U(5, -1.6, -2), 1.3, 1.3)], xz(140), { k: 0.8, g: ['t', 'a'] }),
    // latissimus: a fan from the spine and pelvis to the armpit
    loft('lat', [st(T(-2.6, 27.5, 3.4), 3, 1), st(T(-2, 28.6, 10), 3.6, 2), st(T(1.4, 32.4, 16.4), 2.9, 2.6), st(U(5.5, 0, -3), 1.2, 1.3)], xz(150), { k: 0.8, g: ['t', 'a'] }),
    loft('lat', [st(T(-1.8, 18.5, 3.6), 3.2, 0.9), st(T(-0.4, 22.6, 11.2), 4.2, 2.3), st(T(3, 29.6, 16.2), 3.2, 2.8), st(U(5.5, 0.2, -3), 1.2, 1.3)], xz(135), { k: 0.8, g: ['t', 'a'] }),
    loft('lat', [st(T(-0.8, 8.5, 5.4), 2.4, 0.7), st(T(1.6, 15, 11), 3.4, 1.5), st(T(4, 24.8, 15), 3.2, 2.5), st(U(5.5, 0.4, -3), 1.1, 1.2)], xz(118), { k: 1, g: ['t', 'a'] }),
    // trapezius: lower, middle, upper
    loft('trapM', [st(T(-3.2, 23, 0.9), 0.7, 0.8), st(T(-3.9, 31, 2.8), 2.4, 1.3), st(T(-3.8, 38.6, 5), 4.2, 1.7), st(T(-3, 42, 9.6), 3, 1.5), st(T(-1.2, 43.4, 14), 1.4, 1.1)], xz(172), { k: 0.8 }),
    loft('trapU', [st(T(-1.6, 57, 2), 1.8, 1.5), st(T(-1.9, 50.4, 4), 2.6, 1.9), st(T(-0.6, 46.6, 9), 2.5, 1.7), st(T(1.6, 44.8, 15.4), 1.3, 1.1)], norm([-0.45, 0.75, 0.35]), { k: 1, g: ['h', 't'] }),
    loft(null, [st(T(-0.6, 35, 12), 3.4, 3), st(U(4, -1.4, 0), 3, 3)], xz(150), { k: 3, g: ['t', 'a'] }),
    // the muscle wall behind the ribs, so no pit opens beside the shoulder blade
    loft(null, [st(T(0.6, 20, 6), 6.5, 3), st(T(0.2, 29, 7), 7.5, 3.6), st(T(0, 36, 8), 8, 3.7), st(T(0.4, 41, 8), 6.5, 3)], neg(X), { k: 3 }),
    // spine of the shoulder blade
    loft(null, [st(T(-3.6, 41, 7), 0.6, 0.8), st(T(-2, 43.4, 14), 0.7, 0.9), st(T(1.8, 44.8, 18.4), 1.1, 1)], neg(X), { k: 1, g: ['t', 'a'] }),
  );

  /* ---------- the front of the trunk ---------- */
  put(
    loft(null, [st(T(12.2, 25, 0), 6.6, 3.4), st(T(11.4, 16, 0), 6.8, 3.4), st(T(10, 7, 0), 7, 3.4), st(T(8.6, -4, 0), 7, 3.2)], X, { k: 3 }),
    // collar bone
    loft(null, [st(T(11.4, 43.2, 1.5), 0.8, 0.85), st(T(10.6, 44.2, 7), 0.65, 0.75), st(T(6.4, 45.3, 13.4), 0.7, 0.8), st(T(3.8, 45.3, 17.4), 1, 0.9)], X, { k: 0.9 }),
    // serratus: the fingers along the ribs
    ...[0, 1, 2, 3].map((i) =>
      loft('serratus', [st(T(7.6 - i * 0.3, 26.8 - i * 3.4, 13.8 - i * 0.25), 1.2, 0.8), st(T(12.2 - i * 0.5, 24.6 - i * 3.3, 11.6 - i * 0.15), 1.15, 0.8)], xz(58), { k: 0.6 }),
    ),
    // external oblique
    loft('oblique', [st(T(9.8, 19.6, 11.4), 2.6, 1), st(T(8.6, 11.6, 11.2), 4.1, 1.5), st(T(7.8, 3.6, 12.2), 4, 1.8), st(T(9.4, -1.6, 11.6), 2.2, 1.2)], xz(62), { k: 0.9 }),
    // rectus abdominis, in its blocks
    loft('absU', [st(T(16.4, 25.2, 3.1), 2.8, 0.9), st(T(16, 21.4, 3.2), 3, 1.1)], xz(12), { k: 1.5, cap: 0.9 }),
    loft('absU', [st(T(15.1, 17.6, 3.2), 3, 1.1), st(T(14.5, 14.6, 3.2), 3, 1.15)], xz(12), { k: 1.5, cap: 0.9 }),
    loft('absU', [st(T(13.8, 10.8, 3.1), 2.9, 1.15), st(T(13.4, 8, 3.1), 2.8, 1.2)], xz(12), { k: 1.5, cap: 0.9 }),
    // the line down the middle, from the breastbone to the navel's foot
    loft(null, [st(T(17, 40, 0), 0.5, 0.5), st(T(18.5, 34, 0), 0.6, 0.75), st(T(18.4, 28.5, 0), 0.55, 0.8), st(T(17.9, 24, 0), 0.45, 0.85), st(T(16.5, 17, 0), 0.42, 0.85), st(T(15.2, 9, 0), 0.4, 0.8), st(T(14.4, 2, 0), 0.3, 0.5)], X, { k: 1.7, cut: true }),
    loft('absL', [st(T(12.9, 4.2, 2.9), 2.6, 1.4), st(T(12, -2.2, 2.5), 2.1, 1.4), st(T(10.9, -8.6, 1.5), 1.1, 1.1)], X, { k: 0.6, cap: 0.7 }),
    // pectoralis major: collar bone, breastbone, lower ribs, all to the arm bone
    loft('pecU', [st(T(12.6, 41, 2.6), 2.3, 1.7), st(T(12.6, 40.8, 8), 2.9, 2.5), st(T(8.6, 40.8, 14.4), 2.5, 2.3), st(U(7.5, 3, 1.2), 1.2, 1.3)], norm([0.9, 0.35, 0.2]), { k: 0.6, g: ['t', 'a'] }),
    loft('pecM', [st(T(15, 35.6, 1.9), 2.9, 1.9), st(T(15, 35.2, 8.4), 3.7, 3), st(T(10.4, 37, 14.6), 2.7, 2.7), st(U(8, 2.6, 0.8), 1.2, 1.3)], norm([0.95, 0, 0.3]), { k: 0.5, g: ['t', 'a'] }),
    loft('pecL', [st(T(15.4, 30.8, 2.6), 2, 1.7), st(T(14.9, 30, 8.4), 2.7, 2.8), st(T(10.8, 33.4, 14.4), 2.3, 2.5), st(U(8.5, 2.2, 0.4), 1.1, 1.2)], norm([0.93, -0.3, 0.3]), { k: 0.5, g: ['t', 'a'] }),
  );

  /* ---------- hips ---------- */
  put(
    loft('gluteMed', [st(T(3.4, 2, 12), 3.2, 1.5), st(T(1.6, -4, 13), 4.4, 2.6), st(Th(3, -0.6, 6.6), 2.4, 1.8)], xz(105), { k: 1.2, g: ['t', 'l'] }),
    loft('gluteMax', [st(T(-1.4, -0.6, 3.6), 3, 2), st(T(-2.6, -6.8, 7.6), 6, 5), st(T(-1.6, -13, 9.6), 5.6, 4.9), st(Th(12, -3.6, 5), 2.2, 2)], norm([-0.95, 0, 0.3]), { k: 1, g: ['t', 'l'] }),
    loft('hipFlexor', [st(T(9.8, -1.4, 9.6), 1.9, 1.2), st(T(10.6, -7.4, 8), 2.2, 1.7), st(Th(8, 5, -2), 1.6, 1.5)], X, { k: 1.4, g: ['t', 'l'] }),
    // greater trochanter
    ellipsoid(null, Th(3, -0.4, 6.4), axes(TH.ax, TH.l), [4, 2.2, 3], { k: 2.4, g: ['l', 'l'] }),
  );

  /* ---------- thigh ---------- */
  const LL: { g: ['l', 'l'] } = { g: ['l', 'l'] };
  put(
    loft(null, [st(Th(-3, 0.2, -0.4), 7, 7.2), st(Th(10, 0.3, -0.4), 7.4, 7.5), st(Th(24, 0.3, -0.1), 6.2, 6.4), st(Th(35, 0, 0), 4.7, 4.8), st(Th(43, 0, 0), 4.7, 4.5)], TH.a, { ...LL, k: 2.5, cap: 0.6 }),
    loft('adductor', [st(Th(0, 0.4, -4.4), 3.6, 2.4), st(Th(9, 0.2, -5.2), 4.3, 3), st(Th(20, -0.2, -4.4), 3.3, 2.5), st(Th(32, -0.8, -3.6), 1.3, 1.3)], neg(TH.l), { ...LL, k: 1.2 }),
    loft('vastusL', [st(Th(5, 1.8, 5), 2.6, 2), st(Th(16, 2.8, 5.7), 4, 3), st(Th(28, 2.8, 4.5), 3.4, 2.5), st(Th(37, 2.8, 3.2), 1.5, 1.3)], dirOf(TH, 0.45, 0.9), { ...LL, k: 0.7 }),
    loft('vastusM', [st(Th(17, 3, -3.2), 1.9, 1.8), st(Th(28, 3.2, -3.9), 2.7, 2.4), st(Th(34.5, 2.9, -4), 2.6, 2.4), st(Th(40, 2.2, -3), 1.3, 1.2)], dirOf(TH, 0.6, -0.8), { ...LL, k: 0.65 }),
    loft('rectusF', [st(Th(-1, 5.6, 1.2), 1.5, 1.2), st(Th(10, 6.3, 0.9), 2.6, 2.2), st(Th(20, 5.9, 0.5), 2.8, 2.4), st(Th(30, 4.6, 0.2), 2, 1.7), st(Th(38, 3.9, 0), 1.2, 0.9)], TH.a, { ...LL, k: 0.6 }),
    loft('sartorius', [st(T(10, -3.4, 11.4), 1, 0.9), st(Th(6, 5.8, -1.6), 1.2, 0.9), st(Th(18, 4, -5), 1.1, 0.9), st(Th(32, 0.2, -5), 1, 0.9), st(Sh(1, -0.4, -4.4), 0.8, 0.7)], dirOf(TH, 0.6, -0.8), { k: 1, g: ['t', 'l'] }),
    loft('bicepsF', [st(Th(6, -4.4, 1.4), 2, 1.8), st(Th(17, -4.7, 2.6), 3, 2.9), st(Th(28, -4, 3.2), 2.6, 2.5), st(Th(37, -3, 3.8), 1.3, 1.4), st(Sh(1.5, -1.8, 4.2), 0.8, 0.8)], dirOf(TH, -0.95, 0.3), { ...LL, k: 0.6 }),
    loft('semiT', [st(Th(6, -4.4, -0.8), 2, 1.9), st(Th(17, -5, -1.8), 2.7, 2.8), st(Th(28, -4.2, -2.5), 2.3, 2.4), st(Th(37, -3.2, -3.4), 1.2, 1.3), st(Sh(1.5, -1.6, -4), 0.8, 0.8)], dirOf(TH, -0.95, -0.3), { ...LL, k: 0.6 }),
    // iliotibial band
    loft(null, [st(Th(8, 0, 6.6), 1.6, 0.7), st(Th(28, 0.2, 5.4), 1.4, 0.7), st(Sh(0, 0.8, 4.4), 1.1, 0.7)], TH.l, { ...LL, k: 3.2 }),
  );

  /* ---------- knee and shin ---------- */
  put(
    ellipsoid(null, Sh(0, 0.2, 0), axes(SH.ax, SH.a), [4.6, 4.6, 4.9], { ...LL, k: 1.5 }),
    ellipsoid('patella', Sh(-1.4, 4.3, 0), axes(SH.ax, SH.a), [2.5, 1.4, 2.2], { ...LL, k: 0.8 }),
    loft(null, [st(Sh(1, 4.4, 0), 1.2, 0.8), st(Sh(6, 4, 0), 1.1, 0.9)], SH.a, { ...LL, k: 1 }),
    loft(null, [st(Sh(1, 0.4, 0), 4.8, 4.4), st(Sh(9, 0.2, 0), 4.4, 4.4), st(Sh(22, 0.1, 0), 3.7, 3.8), st(Sh(34, -0.2, 0), 2.8, 3.2), st(Sh(43, -0.2, 0), 2.9, 3.3)], SH.a, { ...LL, k: 1.6, cap: 0.6 }),
    // the shin's edge
    loft(null, [st(Sh(5, 3.6, -0.6), 0.9, 1), st(Sh(18, 3.4, -0.8), 0.8, 0.9), st(Sh(36, 2, -0.8), 0.9, 0.9)], SH.a, { ...LL, k: 1.2 }),
    loft('tibialis', [st(Sh(4, 2.6, 2.2), 1.2, 1.1), st(Sh(13, 2.6, 1.9), 1.7, 1.6), st(Sh(24, 2.1, 1.2), 1.2, 1.2), st(Sh(38, 1.9, -0.4), 0.7, 0.7)], dirOf(SH, 0.7, 0.7), { ...LL, k: 0.7 }),
    loft('peroneus', [st(Sh(4, 0, 4), 1, 1), st(Sh(14, -0.2, 3.6), 1.4, 1.3), st(Sh(26, -0.6, 2.7), 1, 1), st(Sh(40, -1.8, 2.7), 0.6, 0.6)], SH.l, { ...LL, k: 0.7 }),
    loft('soleus', [st(Sh(11, -1.6, 2.9), 1.7, 1.5), st(Sh(20, -2, 2.8), 2.1, 1.7), st(Sh(29, -2.3, 1.4), 1.4, 1.3), st(Sh(35, -2.6, 0.2), 0.9, 1)], dirOf(SH, -0.6, 0.8), { ...LL, k: 0.7 }),
    loft('soleus', [st(Sh(12, -1.4, -2.9), 1.6, 1.4), st(Sh(21, -1.8, -2.6), 1.9, 1.6), st(Sh(29, -2.2, -1.4), 1.4, 1.3), st(Sh(35, -2.6, -0.2), 0.9, 1)], dirOf(SH, -0.6, -0.8), { ...LL, k: 0.7 }),
    loft('gastroc', [st(Sh(-2, -2.8, -2.1), 1.5, 1.3), st(Sh(6, -3.5, -2.5), 2.6, 2.5), st(Sh(13, -3.7, -2.6), 2.9, 2.7), st(Sh(20, -2.9, -1.8), 1.8, 1.7), st(Sh(26, -2.8, -0.5), 0.8, 0.9)], dirOf(SH, -0.92, -0.4), { ...LL, k: 0.6 }),
    loft('gastroc', [st(Sh(-2, -2.7, 2), 1.4, 1.3), st(Sh(6, -3.4, 2.1), 2.4, 2.3), st(Sh(11.5, -3.5, 2.2), 2.6, 2.4), st(Sh(18, -2.9, 1.5), 1.6, 1.5), st(Sh(25, -2.8, 0.5), 0.8, 0.9)], dirOf(SH, -0.92, 0.4), { ...LL, k: 0.6 }),
    loft(null, [st(Sh(24, -2.8, 0), 1.5, 0.9), st(Sh(34, -3.3, 0), 0.95, 0.9), st(Sh(42, -3.8, 0), 1.1, 1)], neg(SH.a), { ...LL, k: 1 }),
  );

  /* ---------- foot ---------- */
  put(
    ellipsoid(null, Ft(0.2, 0.9, -2.9), axes(FT.d, FT.u), [1.6, 1.7, 1.1], { ...LL, k: 1.1 }),
    ellipsoid(null, Ft(-0.6, 0.1, 3), axes(FT.d, FT.u), [1.4, 1.8, 1], { ...LL, k: 1.1 }),
    loft(null, [st(Ft(-4.4, -2.4, 0), 2.3, 3.2), st(Ft(-3.4, -5.4, 0), 2.9, 2.6)], FT.d, { ...LL, k: 2 }),
    // instep
    loft(null, [st(Ft(-1.6, -2.6, 0), 3.2, 3.6), st(Ft(4.4, -3.4, -0.4), 3.4, 3.2), st(Ft(10, -5, -0.2), 4, 2.4), st(Ft(14.4, -6.2, 0), 4.3, 1.8)], FT.u, { ...LL, k: 2 }),
    // outer edge
    loft(null, [st(Ft(-2, -6.2, 1.4), 1.8, 1.6), st(Ft(6, -6.4, 2.8), 1.8, 1.5), st(Ft(12.5, -6.6, 3.4), 1.6, 1.3)], FT.u, { ...LL, k: 1.5 }),
    // toes
    loft(null, [st(Ft(14.6, -6.3, -2.7), 1.5, 1.35), st(Ft(18.2, -6.6, -2.8), 1.35, 1.15), st(Ft(20.6, -6.7, -2.6), 1.25, 1.05)], FT.u, { ...LL, k: 0.7 }),
    ...[
      [-0.55, 20.9, 0.98],
      [1.05, 20, 0.92],
      [2.5, 18.8, 0.88],
      [3.8, 17.3, 0.85],
    ].map(([l, end, r]) => loft(null, [st(Ft(14, -6.2, l * 0.92), r, r), st(Ft((14 + end) / 2, -6, l), r, r), st(Ft(end - 0.6, -6.9, l), r, r * 0.95)], FT.u, { ...LL, k: 0.5 })),
  );

  /* ---------- upper arm ---------- */
  put(
    loft(null, [st(U(-1, 0, 0), 4.4, 4.6), st(U(6, 0, 0), 4, 4.3), st(U(16, 0, 0), 3.7, 4), st(U(25, -0.1, 0), 3.6, 3.5), st(U(30, -0.2, 0), 3.8, 3.1)], UA.a, { ...AA, k: 2.5, cap: 0.7 }),
    loft('tricepsLong', [st(U(1.5, -2.4, -1.9), 1.4, 1.4), st(U(9, -2.9, -1.6), 2.2, 2.3), st(U(16, -2.7, -1.3), 2.1, 2), st(U(24, -2.2, -0.6), 1.2, 1)], dirOf(UA, -0.85, -0.5), { k: 0.6, g: ['a', 'a'] }),
    loft('tricepsLat', [st(U(4, -2, 1.9), 1.4, 1.4), st(U(11, -2.6, 2.1), 2.1, 2.1), st(U(17, -2.5, 1.7), 1.7, 1.6), st(U(24, -2.3, 0.7), 1, 0.8)], dirOf(UA, -0.75, 0.65), { ...AA, k: 0.6 }),
    loft('tricepsMed', [st(U(16, -1.8, -1.9), 1.4, 1.3), st(U(23, -1.6, -1.8), 1.5, 1.3), st(U(28, -1.4, -1.6), 0.9, 0.8)], dirOf(UA, -0.6, -0.8), { ...AA, k: 0.8 }),
    loft(null, [st(U(19, -3, 0.2), 1.5, 0.7), st(U(29, -2.5, 0.1), 1.2, 0.8)], neg(UA.a), { ...AA, k: 0.9 }),
    ellipsoid(null, U(30, -2.1, 0.1), axes(UA.ax, UA.a), [1.9, 1.5, 1.6], { ...AA, k: 1.1 }),
    loft('brachialis', [st(U(13, 0.6, 2), 1.2, 1.2), st(U(20, 0.8, 2.3), 1.6, 1.5), st(U(27, 1, 1.9), 1.2, 1.1)], dirOf(UA, 0.3, 1), { ...AA, k: 0.6 }),
    loft('brachialis', [st(U(17, 0.8, -1.9), 1.1, 1), st(U(25, 1.1, -1.7), 1.2, 1.1)], dirOf(UA, 0.3, -1), { ...AA, k: 0.8 }),
    loft('biceps', [st(U(4.5, 2, 0.6), 1.2, 1.1), st(U(12, 2.5, 1), 1.9, 2), st(U(19, 2.7, 0.9), 2.1, 2.2), st(U(25, 2.3, 0.4), 1.3, 1.3), st(U(30, 1.8, 0), 0.7, 0.7)], dirOf(UA, 1, 0.25), { ...AA, k: 0.5 }),
    loft('biceps', [st(U(5, 1.8, -1), 1.1, 1), st(U(12, 2.4, -1.2), 1.8, 1.9), st(U(19, 2.6, -1.1), 2, 2.1), st(U(25, 2.2, -0.6), 1.3, 1.3), st(U(30, 1.8, -0.1), 0.7, 0.7)], dirOf(UA, 1, -0.25), { ...AA, k: 0.5 }),
  );
  /* ---------- deltoid, over the top of the arm and the chest ---------- */
  put(
    loft('deltF', [st(T(8.4, 44.2, 13), 1.6, 1.2), st(U(1.2, 4, 1.8), 2.6, 2.2), st(U(7, 2.7, 2.6), 2.1, 1.9), st(U(14, 0.9, 2.6), 0.9, 0.9)], dirOf(UA, 0.85, 0.5), { k: 0.6, g: ['t', 'a'] }),
    loft('deltS', [st(T(2.8, 45.4, 18.6), 2, 1.2), st(U(1.6, 0.2, 4.5), 3.1, 2.4), st(U(7.5, 0.1, 4), 2.5, 2.1), st(U(15, 0.3, 2.8), 0.9, 0.9)], UA.l, { k: 0.6, g: ['t', 'a'] }),
    loft('deltR', [st(T(-2.6, 43, 13.4), 1.6, 1.2), st(U(1.6, -3.8, 1.6), 2.6, 2.1), st(U(7, -2.6, 2.7), 2, 1.8), st(U(14, -0.4, 2.7), 0.9, 0.9)], dirOf(UA, -0.85, 0.5), { k: 0.6, g: ['t', 'a'] }),
  );

  /* ---------- forearm ---------- */
  put(...forearm());

  /* ---------- the hand, closed round a bar 3 cm thick ---------- */
  put(
    loft(null, [st(Hd(-7.4, 0, 0), 2.7, 1.8), st(Hd(-4.6, -1.4, 0), 3.4, 1.7), st(Hd(-1.6, -2.7, 0), 3.9, 1.35), st(Hd(0.9, -2.9, 0), 3.9, 1.1)], HN, { ...AA, k: 1, cap: 0.7 }),
    // heel of the hand and the thumb's base
    loft('thenar', [st(Hd(-6.2, 0.4, 1.5), 1.5, 1.3), st(Hd(-3.4, 0, 3), 1.5, 1.4)], HN, { ...AA, k: 0.9 }),
    loft(null, [st(Hd(-6, 0.3, -1.9), 1.4, 1.2), st(Hd(-2.8, -0.9, -3), 1.2, 1.1)], HN, { ...AA, k: 0.9 }),
  );
  // four fingers round the bar: angle about it (0 = out past the knuckles, 90 = the palm side)
  const round = (deg: number, r: number, t: number): V3 => Hd(r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180), t);
  for (const [t, r, reach] of [
    [2.95, 0.96, 198],
    [1.0, 1.0, 204],
    [-0.95, 0.97, 202],
    [-2.8, 0.86, 192],
  ] as const) {
    const angles = [-74, -34, 8, 52, 100, 150, reach];
    const pts = angles.map((d, i) => st(round(d, 2.55 - (i > 4 ? 0.05 : 0), t * (i > 3 ? 0.97 : 1)), r * (i > 4 ? 0.9 : 1), r * (i > 4 ? 0.88 : 1), norm(sub(round(d, 2, t), round(d, 1, t)))));
    put(loft(null, pts, HD, { ...AA, k: 0.22, div: 3 }));
    // knuckle
    put(ellipsoid(null, round(-62, 2.75, t), axes(HD, HN), [1.05, 1, 0.95], { ...AA, k: 0.5 }));
  }
  // the thumb
  put(loft(null, [st(Hd(-3.2, 0.1, 3.6), 1.25, 1.2), st(Hd(-1.6, 2.2, 4.1), 1.05, 1.05), st(Hd(0.9, 3.5, 3.4), 0.95, 0.9), st(Hd(3, 3.5, 2), 0.85, 0.75)], HT, { ...AA, k: 0.4 }));
  return p;
}

/** The forearm and the wrist's bone. */
function forearm(): Prim[] {
  return [
    loft(null, [st(F(-1, 0, 0), 3.8, 3.1), st(F(6, 0, 0), 3.8, 3.2), st(F(14, 0, 0), 3.1, 2.6), st(F(21, 0, 0), 2.7, 2), st(F(FL, 0, 0), 2.8, 1.9)], FA.a, { ...AA, k: 1.6, cap: 0.7 }),
    loft('brachioradialis', [st(U(25, 0.6, 2.7), 1.1, 1), st(F(2, 1, 3), 1.7, 1.6), st(F(8, 0.8, 2.7), 1.7, 1.6), st(F(16, 0.4, 2.3), 0.9, 0.9), st(F(22, 0.2, 2.2), 0.5, 0.5)], FA.l, { ...AA, k: 0.6 }),
    loft('flexors', [st(F(0.5, 0.2, -2.7), 1.3, 1.2), st(F(6, 1.4, -1.6), 2.4, 1.9), st(F(12, 1.4, -0.8), 1.9, 1.4), st(F(20, 1.1, -0.2), 1, 0.7)], fDir(6, 0.8, -0.5), { ...AA, k: 0.6 }),
    loft('flexors', [st(F(1, -0.6, -2.9), 1.1, 1), st(F(8, -0.2, -2.6), 1.6, 1.3), st(F(17, 0, -2), 0.8, 0.7)], fDir(8, 0, -1), { ...AA, k: 0.6 }),
    loft('extensors', [st(F(0.5, -0.8, 2.7), 1.2, 1.1), st(F(6, -1.5, 1.4), 2.2, 1.7), st(F(12, -1.4, 0.6), 1.7, 1.2), st(F(20, -1.1, 0.2), 1, 0.6)], fDir(6, -0.85, 0.5), { ...AA, k: 0.6 }),
    // the wrist's bone
    ellipsoid(null, F(FL - 1.4, -1.3, -1.9), axes(FA.ax, FA.a), [1.1, 0.8, 0.8], { ...AA, k: 0.8 }),
  ];
}

/**
 * The right hand open, flat enough to stand on: its palm and fingers lie in
 * one plane, 3.1 cm out from the wrist's own line. Fitted to the same wrist as
 * the fist it takes the place of.
 */
export function openHand(): Prim[] {
  const p: Prim[] = [
    ...forearm(),
    // the palm, and its two heels
    loft(null, [st(Hd(-7.4, 0, 0), 2.7, 1.8), st(Hd(-4.6, 1, 0), 3.3, 1.6), st(Hd(-1.4, 1.65, 0), 3.9, 1.35), st(Hd(1.9, 1.95, 0), 4.05, 1.05)], HN, { ...AA, k: 1, cap: 0.7 }),
    loft(null, [st(Hd(-6, 1.1, 1.5), 1.4, 1.2), st(Hd(-4, 1.8, 2.7), 1.5, 1.3), st(Hd(-1.9, 2, 3.4), 1.1, 1)], HN, { ...AA, k: 0.9 }),
    loft(null, [st(Hd(-6, 1.2, -1.7), 1.3, 1.2), st(Hd(-3.4, 1.8, -2.7), 1.3, 1.25), st(Hd(-0.6, 2, -3.2), 1, 1)], HN, { ...AA, k: 0.9 }),
  ];
  // four fingers: where each leaves the hand (toward the tip, toward the thumb), how long, how far it fans out, how thick
  for (const [d, t, l, fan, r] of [
    [2.1, 3, 7.4, 6, 0.88],
    [2.5, 1, 8.2, 1.5, 0.91],
    [2.1, -1, 7.5, -3, 0.88],
    [1.2, -2.85, 6, -9, 0.78],
  ] as const) {
    const a = (fan * Math.PI) / 180;
    const on = (x: number, n: number): V3 => Hd(d + x * Math.cos(a), n, t + x * Math.sin(a));
    p.push(
      loft(null, [st(on(-1.6, 1.75), r * 1.04, r), st(on(l * 0.24, 2.1), r, r * 0.95), st(on(l * 0.47, 2.15), r * 1.02, r * 0.95), st(on(l * 0.74, 2.24), r * 0.9, r * 0.84), st(on(l - 0.7, 2.34), r * 0.8, r * 0.7)], HN, { ...AA, k: 0.35 }),
      // knuckle
      ellipsoid(null, on(-0.5, 1.35), axes(HD, HN), [1.05, 0.8, 0.85], { ...AA, k: 0.5 }),
    );
  }
  p.push(loft(null, [st(Hd(-4.6, 1.5, 2.9), 1.35, 1.2), st(Hd(-2.1, 1.95, 4.6), 1.18, 1.08), st(Hd(0.3, 2.1, 5.6), 0.98, 0.92), st(Hd(2.6, 2.2, 5.9), 0.82, 0.72)], HN, { ...AA, k: 0.5 }));
  return p;
}

/** The whole figure: the right side as written and the left as its mirror image (only what reaches the middle). */
export function figure(): Prim[] {
  const r = right();
  const out: Prim[] = [];
  for (const p of r) {
    out.push(p);
    const middle = Math.abs(p.c[2]) < 1e-6;
    // a mirrored shape matters only where it comes near the middle, which is all that's meshed
    if (!middle && p.c[2] - p.r < 3) out.push(mirrored(p));
  }
  return out;
}

/** Which shapes make up each muscle a demo can light (src/lib/formDemo/muscles.ts). */
export const MUSCLE_PARTS: Record<string, string[]> = {
  chest: ['pecU', 'pecM', 'pecL'],
  upperChest: ['pecU'],
  lowerChest: ['pecL'],
  frontDelt: ['deltF'],
  sideDelt: ['deltS'],
  rearDelt: ['deltR'],
  triceps: ['tricepsLong', 'tricepsLat', 'tricepsMed'],
  tricepsLong: ['tricepsLong'],
  tricepsLateral: ['tricepsLat'],
  biceps: ['biceps'],
  brachialis: ['brachialis'],
  brachioradialis: ['brachioradialis'],
  forearmFlexors: ['flexors'],
  forearmExtensors: ['extensors'],
  lats: ['lat'],
  midBack: ['trapM', 'infra'],
  upperTraps: ['trapU'],
  lowerBack: ['erector'],
  abs: ['absU', 'absL'],
  lowerAbs: ['absL'],
  obliques: ['oblique'],
  hipFlexors: ['hipFlexor'],
  glutes: ['gluteMax', 'gluteMed'],
  quads: ['rectusF', 'vastusL', 'vastusM'],
  rectusFemoris: ['rectusF'],
  hamstrings: ['bicepsF', 'semiT'],
  adductors: ['adductor'],
  gastrocnemius: ['gastroc'],
  soleus: ['soleus'],
};

export { mix3 };
