import { BODY, SIDES, sign, type Frame, type Pose, type Side } from './body';
import { MUSCLE_TONE, type MuscleId, type MuscleUse } from './muscles';
import { add, clamp, cross, DEG, dist, dot, len, madd, mix, mix3, mul, neg, norm, sub, type V2, type V3 } from './math';

/**
 * Drawing the form demos as SVG: a camera, smooth body outlines seen from
 * any side, the muscles that work lit in their colours, and the equipment.
 * Every frame is a string of <path>s (cheap enough at 60 fps on a phone);
 * classes are styled in src/styles/form-demo.css.
 *
 * The "Écorché Lab" finish (Dec 2026): one studio light, up and to the left
 * of the viewer, shades everything through gradients laid across each limb,
 * bar and pad as it turns. Demos don't ask for it: a shape remembers what it
 * is (a rod, a disc, a box) as its outline is made, and `Canvas.push` dresses
 * it. The finish never calls `grow`, so a view's measured box stays the plain
 * outline's. No filters and no masks: those are what stutter on a phone.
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

/** A number to one decimal, as text, put together from whole numbers: a frame writes a thousand of these, and writing out fractions was its slowest part. */
function t1(n: number): string {
  const k = Math.round(n * 10);
  const a = k < 0 ? -k : k;
  const f = a % 10;
  return (k < 0 ? '-' : '') + (a - f) / 10 + (f ? '.' + f : '');
}
const pt = (p: V2) => t1(p[0]) + ' ' + t1(p[1]);

/** The studio light, in screen terms: right, up, toward the viewer. */
const LIGHT = norm([-0.5, 0.7, 0.62]);

/** What an outline is a picture of, so its finish can follow its surface. */
type Solid =
  /** a limb, a bar: its middle, the way across it, half its width, and its two edges */
  | { k: 'rod'; c: V2; n: V2; r: number; left: V2[]; right: V2[] }
  /** a ball, or a rod pointing at the viewer */
  | { k: 'ball'; c: V2; r: number }
  | { k: 'disc'; c: V3; a: V3; r: number; t: number }
  | { k: 'box'; c: V3; ax: readonly [V3, V3, V3]; s: readonly [number, number, number] };

const stop = (at: number, cls: string) => `<stop offset="${at}" class="${cls}"/>`;

/** The gradients a drawing can use. Colours and strengths are the stops' classes (form-demo.css), so both themes follow. */
const PAINTS = {
  /** the body, light to shadow, then a little light back from the floor */
  body: ['linear', stop(0, 'fd-s-b0') + stop(0.42, 'fd-s-b1') + stop(0.88, 'fd-s-b2') + stop(1, 'fd-s-b3')],
  /** the limbs on the far side, in shadow: light from the corner of each one's own box, shared by them all */
  far: ['box', stop(0, 'fd-s-f0') + stop(0.5, 'fd-s-f1') + stop(1, 'fd-s-f2')],
  head: ['radial', stop(0, 'fd-s-b0') + stop(0.45, 'fd-s-b1') + stop(1, 'fd-s-b2')],
  /** a colour (its class's --fd-tone) lit and shaded: equipment, duller than the lifter, who should read first */
  gear: ['linear', stop(0, 'fd-s-c0') + stop(0.42, 'fd-s-c1') + stop(1, 'fd-s-c2')],
  dome: ['radial', stop(0, 'fd-s-c0') + stop(0.45, 'fd-s-c1') + stop(1, 'fd-s-c2')],
  /** a muscle, fitted to its own box, so every one of a colour shares it */
  belly: ['box', stop(0, 'fd-s-u0') + stop(0.5, 'fd-s-c1') + stop(1, 'fd-s-u2')],
  /** brushed steel: a tight highlight, a dark band, a second glint */
  steel: ['linear', stop(0, 'fd-s-m0') + stop(0.22, 'fd-s-m1') + stop(0.7, 'fd-s-m2') + stop(1, 'fd-s-m1')],
  shadow: ['box', stop(0, 'fd-s-g0') + stop(0.55, 'fd-s-g1') + stop(1, 'fd-s-no')],
  /** the glow round a working muscle, in its own colour */
  glow: ['box', stop(0.4, 'fd-s-t0') + stop(1, 'fd-s-t2')],
  /** a joint catching the light */
  spark: ['box', stop(0, 'fd-s-hi') + stop(1, 'fd-s-ho')],
  fade: ['linear', stop(0, 'fd-s-l0') + stop(0.16, 'fd-s-l1') + stop(0.84, 'fd-s-l1') + stop(1, 'fd-s-l0')],
} as const;
type Paint = keyof typeof PAINTS;

/** Drawings share a page (two views, a review sheet, a page Next.js keeps hidden), so each names its gradients apart. */
let drawings = 0;
const drawingId = () => `fd${(drawings = (drawings + 1) % 1e6)}`;

/**
 * The gradients' colours, kept on the page between frames: a player gives each
 * of its views one and writes it into that view's <defs>, so a frame carries
 * only where its gradients lie (making the colours again 60 times a second
 * was half its cost). Without one, a drawing carries its own colours and can
 * be put anywhere (the review sheet).
 */
export class Palette {
  readonly id = drawingId();
  readonly defs = new Map<string, string>();
  /** Runs a drawing with these colours, adding the ones it needs. */
  draw<T>(drawing: () => T): T {
    drawWith(this);
    try {
      return drawing();
    } finally {
      drawWith(null);
    }
  }
  /** Brings a <defs> up to date with the colours used so far (nearly always there's nothing to do). */
  fill(el: SVGDefsElement | null | undefined) {
    if (el && el.childElementCount !== this.defs.size) el.innerHTML = [...this.defs.values()].join('');
  }
}
let current: Palette | null = null;
function drawWith(palette: Palette | null) {
  current = palette;
}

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
  /** what the last few outlines drawn are pictures of, newest last */
  readonly solids: { d: string; s: Solid }[] = [];
  /** where things stand on the floor: a middle and a half-width on the screen */
  readonly contacts: [number, number][] = [];
  /** the floor's height on the screen, once there is one */
  ground: number | null = null;
  private readonly id = drawingId();
  private readonly palette = current;
  private readonly defs = new Map<string, string>();
  private readonly laid = new Map<string, string>();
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
  /** The same without counting toward the view's box: for the finish, which stays inside its outline. */
  at(p: V3): V2 {
    return [dot(p, this.cam.R), -dot(p, this.cam.U)];
  }
  /** An offset (not a point) on the screen. */
  V(v: V3): V2 {
    return [dot(v, this.cam.R), -dot(v, this.cam.U)];
  }
  depth(p: V3) {
    return dot(p, this.cam.D);
  }
  push(z: number, svg: string) {
    this.items.push({ z, i: this.items.length, svg: dress(this, svg) });
  }
  /** Remembers what an outline is a picture of, and hands it back. */
  keep(d: string, s: Solid): string {
    this.solids.push({ d, s });
    return d;
  }
  /** One of the gradients, as a fill or stroke; with geometry, laid from one screen point to another (radial: a centre and a radius; unit: from one point of a shape's own box to another, shared by every shape that faces that way). */
  paint(name: Paint, geo?: { from: V2; to: V2; unit?: boolean } | { c: V2; r: number }, cls = ''): string {
    const [kind, stops] = PAINTS[name];
    const base = `${this.palette?.id ?? this.id}${name}${cls}`;
    const colours = this.palette?.defs ?? this.defs;
    const tag = kind === 'linear' || name === 'far' ? 'linearGradient' : 'radialGradient';
    if (!colours.has(base)) {
      const how = kind === 'box' ? '' : ` gradientUnits="userSpaceOnUse"${kind === 'linear' && name !== 'fade' ? ' spreadMethod="reflect"' : ''}`;
      colours.set(base, `<${tag} id="${base}"${cls && ` class="${cls}"`}${how}${name === 'belly' ? ' cx=".36" cy=".3" r=".8"' : name === 'far' ? ' y2="1"' : ''}>${stops}</${tag}>`);
    }
    if (!geo) return `url(#${base})`;
    const h = (n: number) => Math.round(n * 100) / 100;
    const where =
      'r' in geo
        ? `cx="${t1(geo.c[0])}" cy="${t1(geo.c[1])}" r="${t1(geo.r)}"`
        : geo.unit
          ? `gradientUnits="objectBoundingBox" x1="${h(geo.from[0])}" y1="${h(geo.from[1])}" x2="${h(geo.to[0])}" y2="${h(geo.to[1])}"`
          : `x1="${t1(geo.from[0])}" y1="${t1(geo.from[1])}" x2="${t1(geo.to[0])}" y2="${t1(geo.to[1])}"`;
    const key = base + where;
    let own = this.laid.get(key);
    if (!own) {
      own = `${this.id}-${this.laid.size}`;
      this.laid.set(key, own);
      this.defs.set(own, `<${tag} id="${own}" href="#${base}" ${where}/>`);
    }
    return `url(#${own})`;
  }
  svg(): string {
    const items = this.items.slice();
    if (this.ground !== null) items.push({ z: -98.9, i: items.length, svg: standing(this, this.ground) });
    const body = items
      .sort((a, b) => a.z - b.z || a.i - b.i)
      .map((it) => it.svg)
      .join('');
    return `<defs>${[...this.defs.values()].join('')}</defs>${body}${this.over.join('')}`;
  }
}

export const path = (cls: string, d: string, style?: string) => `<path class="${cls}"${style ? ` style="${style}"` : ''} d="${d}"/>`;

/* ---------- the finish ---------- */

/**
 * A gradient across something round, brightest where its surface faces the
 * light. The bright band slides from edge to edge as the thing turns (the
 * gradient reflects about it), so nothing flips halfway through a rep.
 * `whole` says the shape fills its own box (a post, a level bar).
 */
function acrossRod(cv: Canvas, name: Paint, c: V2, n: V2, r: number, cls = '', whole = false): string {
  const a = n[0] * LIGHT[0] - n[1] * LIGHT[1];
  const u = a / Math.hypot(a, LIGHT[2]);
  if (whole && Math.min(Math.abs(n[0]), Math.abs(n[1])) < 0.02) {
    // from the light's side of the box to the other, whichever way n points
    const [i, dir] = Math.abs(n[0]) > 0.5 ? [0, Math.sign(n[0])] : [1, Math.sign(n[1])];
    const at = 0.5 + (u * dir) / 2;
    const to = at + ((1 + Math.abs(u)) / 2) * (u * dir > 0 ? -1 : 1);
    return cv.paint(name, i ? { from: [0, at], to: [0, to], unit: true } : { from: [at, 0], to: [to, 0], unit: true }, cls);
  }
  const from: V2 = [c[0] + n[0] * r * u, c[1] + n[1] * r * u];
  const h = r * (1 + Math.abs(u)) * (u > 0 ? -1 : 1);
  return cv.paint(name, { from, to: [from[0] + n[0] * h, from[1] + n[1] * h] }, cls);
}

const onBall = (cv: Canvas, name: Paint, c: V2, r: number, cls = '') => cv.paint(name, { c: [c[0] + r * 0.62 * LIGHT[0], c[1] - r * 0.62 * LIGHT[1]], r: r * 1.6 }, cls);

/** The gradient that follows a rod's or a ball's surface. */
const shading = (cv: Canvas, s: Solid & { k: 'rod' | 'ball' }, rod: Paint, ballPaint: Paint, cls = '') =>
  s.k === 'rod' ? acrossRod(cv, rod, s.c, s.n, s.r, cls, rod === 'steel' || rod === 'gear') : onBall(cv, ballPaint, s.c, s.r, cls);

/** A polygon with its corners rounded off. */
function roundedD(pts: V2[], r: number): string {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const toward = (q: V2): V2 => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const k = Math.min(r, l / 2) / l;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    d += `${i ? 'L' : 'M'}${pt(toward(pts[(i + n - 1) % n]))}Q${pt(p)} ${pt(toward(pts[(i + 1) % n]))}`;
  }
  return d + 'Z';
}

/** A weight plate or a dumbbell's head: face on, a rim, a lip and a hub over the see-through plate; edge on, a solid iron edge. */
function plateFinish(cv: Canvas, cls: string, d: string, s: Solid & { k: 'disc' }): string {
  const facing = dot(s.a, cv.cam.D);
  const flat = Math.abs(facing);
  if (s.c[1] - s.r < 1.5) cv.contacts.push([cv.at(s.c)[0], s.r * mix(0.25, 0.4, flat)]);
  const v = cv.V(s.a);
  const l = Math.hypot(v[0], v[1]);
  if (flat < 0.25) {
    const n: V2 = l > 1e-6 ? [-v[1] / l, v[0] / l] : [0, 1];
    return path(`${cls} fd-edge`, d, `fill:${acrossRod(cv, 'gear', cv.at(s.c), n, s.r, 'fd-iron', true)}`);
  }
  const c = cv.at(madd(s.c, s.a, (Math.sign(facing) * s.t) / 2));
  const turn = flat > 0.995 ? '' : ` transform="rotate(${t1(Math.atan2(v[1], v[0]) / DEG)} ${pt(c)})"`;
  const oval = (name: string, r: number, style = '') =>
    `<ellipse class="${name}"${style} cx="${t1(c[0])}" cy="${t1(c[1])}" rx="${t1(r * flat)}" ry="${t1(r)}"${turn}/>`;
  // the rim catches the light on the side toward it
  const l2 = Math.hypot(LIGHT[0], LIGHT[1]);
  const rim = acrossRod(cv, 'gear', c, [LIGHT[0] / l2, -LIGHT[1] / l2], s.r, 'fd-iron');
  return (
    (flat > 0.995 ? oval(cls, s.r) : path(cls, d)) +
    oval('fd-rim', s.r * 0.915, ` style="stroke:${rim};stroke-width:${t1(s.r * 0.15)}"`) +
    oval('fd-lip', s.r * 0.83) +
    oval('fd-lip', Math.max(2.6, s.r * 0.2))
  );
}

/** A pad, a post or a step: rounded off when it's padded, shaded across, its lit edge catching the light. */
function boxFinish(cv: Canvas, cls: string, d: string, s: Solid & { k: 'box' }): string {
  const pad = cls === 'fd-pad';
  const facing = s.ax.map((a) => dot(a, cv.cam.D));
  const order = [0, 1, 2].sort((a, b) => Math.abs(facing[b]) - Math.abs(facing[a]));
  const [i, j, k] = order;
  const mid = madd(s.c, s.ax[i], (Math.sign(facing[i]) * s.s[i]) / 2);
  const J = mul(s.ax[j], s.s[j] / 2);
  const K = mul(s.ax[k], s.s[k] / 2);
  /** a point on the face toward the viewer (−1…1 each way), held `off` centimetres in from its edges */
  const on = (a: number, b: number, off = 0): V2 =>
    cv.at(madd(madd(mid, J, a * Math.max(0, 1 - (2 * off) / s.s[j])), K, b * Math.max(0, 1 - (2 * off) / s.s[k])));
  if (s.c[1] < 60) {
    // what stands on the floor
    const lows: number[] = [];
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        for (const e of [-1, 1]) {
          const q = madd(madd(madd(s.c, s.ax[0], (a * s.s[0]) / 2), s.ax[1], (b * s.s[1]) / 2), s.ax[2], (e * s.s[2]) / 2);
          if (q[1] < 2.5) lows.push(cv.at(q)[0]);
        }
    if (lows.length) {
      const [x0, x1] = [Math.min(...lows), Math.max(...lows)];
      cv.contacts.push([(x0 + x1) / 2, (x1 - x0) / 2 + 2]);
    }
  }
  const one = Math.abs(facing[j]) < 0.06;
  const face: V2[] = [on(-1, -1), on(1, -1), on(1, 1), on(-1, 1)];
  const shape = pad && one ? roundedD(face, Math.min(2.6, 0.38 * Math.min(s.s[j], s.s[k]))) : d;
  // across the face's short side, like the round of its padding
  const [thin, long, half] = s.s[j] < s.s[k] ? [cv.V(s.ax[j]), k, s.s[j] / 2] : [cv.V(s.ax[k]), j, s.s[k] / 2];
  const tl = Math.hypot(thin[0], thin[1]) || 1;
  const n: V2 = [thin[0] / tl, thin[1] / tl];
  let svg = path(cls, shape, `fill:${acrossRod(cv, 'gear', cv.at(mid), n, half * tl, cls, one)}`);
  // the edge the light reaches first
  const up = n[0] * LIGHT[0] - n[1] * LIGHT[1] > 0 ? 1 : -1;
  const edge = (t: number, off: number) => (long === k ? on(up, t, off) : on(t, up, off));
  const inset = pad ? 1.1 : 0.7;
  if (half * tl > 1.5) svg += path('fd-glint', `M${pt(edge(-1, inset))}L${pt(edge(1, inset))}`);
  if (pad && half > 7) svg += path('fd-stitch', roundedD([on(-1, -1, 2.6), on(1, -1, 2.6), on(1, 1, 2.6), on(-1, 1, 2.6)], 2));
  else if (pad && half > 2.4) svg += path('fd-stitch', long === k ? `M${pt(on(-0.25 * up, -1, 2))}L${pt(on(-0.25 * up, 1, 2))}` : `M${pt(on(-1, -0.25 * up, 2))}L${pt(on(1, -0.25 * up, 2))}`);
  return svg;
}

const EQUIPMENT = /^<path class="(fd-(?:metal|plate|pad|eq2?|rope)(?: fd-db)?)" d="/;

/** Gives a plain piece of equipment its finish (anything else, and see-through posts, goes through as it is). */
function dress(cv: Canvas, svg: string): string {
  const m = EQUIPMENT.exec(svg);
  if (!m) return svg;
  const cls = m[1];
  // its outline was almost always the last one made
  const d = svg.slice(m[0].length, -3);
  let i = cv.solids.length - 1;
  while (i >= 0 && cv.solids[i].d !== d) i--;
  if (i < 0) return svg;
  const { s } = cv.solids[i];
  if (s.k === 'disc') return plateFinish(cv, cls, d, s);
  if (s.k === 'box') return boxFinish(cv, cls, d, s);
  if (cls === 'fd-metal') return path(cls, d, `fill:${shading(cv, s, 'steel', 'dome', s.k === 'ball' ? cls : '')}`);
  const lit = path(cls, d, `fill:${shading(cv, s, 'gear', 'dome', cls)}`);
  // a pulley: its groove and its axle
  if (s.k === 'ball' && cls === 'fd-eq')
    return lit + `<circle class="fd-lip" cx="${t1(s.c[0])}" cy="${t1(s.c[1])}" r="${t1(s.r * 0.66)}"/><circle class="fd-axle" cx="${t1(s.c[0])}" cy="${t1(s.c[1])}" r="${t1(s.r * 0.28)}"/>`;
  return lit;
}

/** Soft shadows where the lifter and the equipment stand on the floor. */
function standing(cv: Canvas, y: number): string {
  const fill = cv.contacts.length ? cv.paint('shadow') : '';
  return cv.contacts
    .map(([x, half]) => `<ellipse style="fill:${fill}" cx="${t1(x)}" cy="${t1(y + 0.7)}" rx="${t1(half * 1.25 + 2)}" ry="2.5"/>`)
    .join('');
}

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

/**
 * The outline of a shape made of cross-sections along a line (a limb, the
 * trunk), seen by the canvas's camera. `box` are the plainer cross-sections
 * the view's box is measured by, when the ones drawn have more shape.
 */
export function loft(cv: Canvas, rings: Ring[], capStart = 1, capEnd = 1, box?: Ring[]): string {
  if (box) edges(cv, box, true);
  const { P, L, Rt, tangents, end } = edges(cv, rings, !box);
  // a bar seen end-on is a circle; anything else is the hull of its cross-sections
  if (end) return cv.keep(end.round ? circleD(end.c, end.r) : polyD(hullOf(end.pts)), { k: 'ball', c: end.c, r: end.r });
  const n = rings.length;
  const tEnd = tangents[n - 1];
  const tStart = tangents[0];
  const d =
    `M${pt(L[0])}` +
    through(L) +
    cap(L[n - 1], Rt[n - 1], tEnd, capEnd) +
    through(Rt.slice().reverse()) +
    cap(Rt[0], L[0], [-tStart[0], -tStart[1]], capStart) +
    'Z';
  let [cx, cy, r] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    cx += (L[i][0] + Rt[i][0]) / (2 * n);
    cy += (L[i][1] + Rt[i][1]) / (2 * n);
    r += Math.hypot(L[i][0] - Rt[i][0], L[i][1] - Rt[i][1]) / (2 * n);
  }
  const ax: V2 = [P[n - 1][0] - P[0][0], P[n - 1][1] - P[0][1]];
  const al = Math.hypot(ax[0], ax[1]) || 1;
  return cv.keep(d, { k: 'rod', c: [cx, cy], n: [-ax[1] / al, ax[0] / al], r, left: L, right: Rt });
}

interface Edges {
  P: V2[];
  L: V2[];
  Rt: V2[];
  tangents: V2[];
  /** pointing at the viewer: points round every cross-section instead of two edges */
  end?: { pts: V2[]; c: V2; r: number; round: boolean };
}

/** The two edges of a line of cross-sections on the screen, counted toward the view's box or not. */
function edges(cv: Canvas, rings: Ring[], grow: boolean): Edges {
  const on = (p: V3) => (grow ? cv.P(p) : cv.at(p));
  const n = rings.length;
  const P = rings.map((rg) => on(rg.c));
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
        pts.push(on(add(rg.c, support(rg, dir))));
      }
    }
    const c = pts.reduce<V2>((m, q) => [m[0] + q[0] / pts.length, m[1] + q[1] / pts.length], [0, 0]);
    const round = span < 0.02 * big && rings.every((rg) => rg.f === big && rg.b === big && rg.w === big);
    return { P, L: [], Rt: [], tangents: [], end: { pts, c, r: big, round } };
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
  if (grow) for (const q of L.concat(Rt)) cv.grow(q[0], q[1]);
  return { P, L, Rt, tangents };
}

/** A rounded rod from a (radius ra) to b (radius rb). */
export function capsule(cv: Canvas, a: V3, ra: number, b: V3, rb: number): string {
  const ax = norm(sub(b, a));
  const e1 = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const e2 = cross(ax, e1);
  return loft(cv, [ring(a, e1, e2, ra), ring(b, e1, e2, rb)]);
}

const circleD = (p: V2, r: number) => `M${t1(p[0] - r)} ${t1(p[1])}a${r} ${r} 0 1 0 ${t1(2 * r)} 0a${r} ${r} 0 1 0 ${t1(-2 * r)} 0Z`;

/** A ball (it looks the same from every side). */
export function ball(cv: Canvas, c: V3, r: number): string {
  const p = cv.P(c);
  cv.grow(p[0] - r, p[1] - r);
  cv.grow(p[0] + r, p[1] + r);
  return cv.keep(circleD(p, r), { k: 'ball', c: p, r });
}

/** A box: centre, its own axes (unit vectors), and full sizes along them. */
export function box(cv: Canvas, c: V3, ax: V3, ay: V3, az: V3, sx: number, sy: number, sz: number): string {
  const pts: V2[] = [];
  for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) for (const k of [-0.5, 0.5]) pts.push(cv.P(madd(madd(madd(c, ax, i * sx), ay, j * sy), az, k * sz)));
  const d = polyD(hullOf(pts));
  return cv.keep(d, { k: 'box', c, ax: [ax, ay, az], s: [sx, sy, sz] });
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
  const out = polyD(hullOf(pts));
  return cv.keep(out, { k: 'disc', c, a, r, t: thick });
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
  const a = cv.P(madd([c[0], 0, c[2]], n, -half));
  const b = cv.P(madd([c[0], 0, c[2]], n, half));
  cv.ground = a[1];
  const fade = cv.paint('fade', { from: a, to: b });
  // a strip of the lab's floor coming toward the viewer, under the line
  const mid = (a[0] + b[0]) / 2;
  let grid = `M${pt([a[0], a[1] + 1.4])}L${pt([b[0], b[1] + 1.4])}M${pt([a[0], a[1] + 3.4])}L${pt([b[0], b[1] + 3.4])}`;
  for (let x = -Math.floor(half / 12) * 12; x <= half; x += 12) grid += `M${pt([mid + x, a[1]])}L${pt([mid + x * 1.07, a[1] + 3.4])}`;
  return path('fd-floor', `M${pt(a)}L${pt(b)}`, `stroke:${fade}`) + path('fd-grid', grid, `stroke:${fade}`);
}

/** A cable: a thin steel line between two points, on a dark edge that keeps it clean over the body. */
export function cable(cv: Canvas, a: V3, b: V3): string {
  const d = line(cv, a, b);
  return path('fd-cable-edge', d) + path('fd-cable', d);
}

/* ---------- the body ---------- */

export { MUSCLE_TONE, type MuscleId, type MuscleUse } from './muscles';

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

/** A point on the trunk's skin at a height and an angle round it (0 = front middle, 180 = the spine; k picks the side), and the way it faces. */
function onTrunk(P: Pose, sv: number, deg: number, k: number): { p: V3; dir: V3 } {
  const { c, F } = trunkAt(P, sv);
  // the trunk's cross-section here
  let j = 0;
  while (j < TORSO.length - 2 && TORSO[j + 1][0] < sv) j++;
  const [s0, f0, b0, w0] = TORSO[j];
  const [s1, f1, b1, w1] = TORSO[j + 1];
  const u = clamp((sv - s0) / (s1 - s0), 0, 1);
  const body = ring(c, F.f, F.r, mix(f0, f1, u), mix(b0, b1, u), mix(w0, w1, u));
  const dir = norm(add(mul(F.f, Math.cos(deg * DEG)), mul(F.r, k * Math.sin(deg * DEG))));
  return { p: add(c, support(body, dir)), dir };
}

/** The grooves between the trunk's muscles: [height, angle] points along each (one side; the other mirrors it). */
const GROOVES: (readonly [number, number])[][] = [
  // the middle of the chest and belly, the spine
  [[-2, 0], [12, 0], [26, 0], [41, 0]],
  [[-8, 180], [6, 180], [22, 180], [43, 180]],
  // under the chest, the edge of the ribs, the line down to the groin
  [[29.5, 5], [28.5, 26], [31, 46], [36, 62]],
  [[27, 10], [20, 30], [9, 40]],
  [[4, 52], [-4, 36], [-12, 20]],
  // the shoulder blade, the edge of the lats
  [[43, 160], [36, 146], [29, 154]],
  [[27, 118], [15, 138], [4, 158]],
];

function grooves(cv: Canvas, P: Pose): string {
  let d = '';
  for (const g of GROOVES) {
    const middle = g[0][1] % 180 === 0;
    for (const k of middle ? [1] : [1, -1]) {
      const pts = g.map(([sv, deg]) => onTrunk(P, sv, deg, k));
      if (pts.some((q) => dot(q.dir, cv.cam.D) < 0.12)) continue;
      const at = pts.map((q) => cv.at(q.p));
      d += `M${pt(at[0])}${through(at)}`;
    }
  }
  return d && path('fd-groove', d);
}

/** A body part's cross-sections. */
interface Seg {
  id: string;
  side?: Side;
  rings: Ring[];
  /** the plainer cross-sections its view's box is measured by (none: the same) */
  box?: Ring[];
  caps: [number, number];
  /** joints that place it (to tell whether it moved, for the right-form outline) */
  joints: V3[];
}

/** A limb's cross-sections: how far along it, how thick, and how far its middle sits toward its front. */
type Profile = readonly (readonly [t: number, r: number, off?: number])[];

function limbRings(a: V3, b: V3, ant: V3, prof: Profile): Ring[] {
  const ax = norm(sub(b, a));
  const e1 = norm(sub(ant, mul(ax, dot(ant, ax))));
  const e2 = cross(ax, e1);
  const l = dist(a, b);
  return prof.map(([t, r, off = 0]) => ring(madd(madd(a, ax, t * l), e1, off), e1, e2, r));
}

/**
 * Each limb twice: the plain tube its view's box is measured by (boxes.ts;
 * leave it be), and the shape drawn, which swells and tapers where the
 * muscles do: a capped shoulder, a forearm that narrows to the wrist, the
 * thigh's sweep, a calf high on the shin.
 */
const LIMB: Record<'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin', { box: Profile; shape: Profile }> = {
  upperArm: {
    box: [[-0.15, 4.3], [-0.01, 5.9], [0.2, 5.2], [0.5, 4.5, 0.35], [0.82, 4.05], [1, 3.8]],
    shape: [[-0.15, 4.3], [0, 6], [0.16, 5.6], [0.33, 4.6, 0.1], [0.55, 4.75, 0.35], [0.78, 4, 0.15], [0.92, 3.6], [1, 3.75]],
  },
  forearm: {
    box: [[-0.04, 3.8], [0.2, 4.2, 0.35], [0.56, 3.5], [1, 2.6]],
    shape: [[-0.04, 3.7], [0.15, 4.4, 0.3], [0.34, 4.15, 0.3], [0.62, 3.05, 0.1], [0.86, 2.45], [1, 2.45]],
  },
  hand: {
    box: [[0, 2.6], [0.62, 3.5], [1, 2.9]],
    shape: [[0, 2.45], [0.32, 3.1], [0.66, 3.55], [1, 2.9]],
  },
  thigh: {
    box: [[-0.07, 7.6], [0.12, 8.2, 0.6], [0.45, 7.3, 0.8], [0.8, 6, 0.3], [1, 5.2]],
    shape: [[-0.07, 7.6], [0.12, 8.3, 0.6], [0.36, 7.8, 0.95], [0.6, 6.7, 0.8], [0.82, 5.4, 0.3], [0.94, 5], [1, 5.1]],
  },
  shin: {
    box: [[-0.02, 5], [0.22, 5.4, -1], [0.55, 4.3, -0.4], [0.9, 3.4], [1.02, 3.3]],
    shape: [[-0.02, 5], [0.1, 4.9, -0.4], [0.27, 5.5, -1.1], [0.46, 4.8, -0.9], [0.68, 3.5, -0.2], [0.88, 2.95], [1.02, 3.2]],
  },
};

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
    const upperArm = (prof: Profile) => limbRings(A.s, A.e, A.ant, prof).map((rg) => ({ ...rg, c: madd(rg.c, latU, 0.5) }));
    out.push({
      id: 'upperArm' + s,
      side: s,
      rings: upperArm(LIMB.upperArm.shape),
      box: upperArm(LIMB.upperArm.box),
      caps: [1, 1],
      joints: [A.s, A.e],
    });
    out.push({
      id: 'forearm' + s,
      side: s,
      rings: limbRings(A.e, A.w, A.palm, LIMB.forearm.shape),
      box: limbRings(A.e, A.w, A.palm, LIMB.forearm.box),
      caps: [1, 1],
      joints: [A.e, A.w],
    });
    const hd = norm(sub(A.h, A.w));
    out.push({
      id: 'hand' + s,
      side: s,
      rings: limbRings(A.w, madd(A.h, hd, 2.6), A.palm, LIMB.hand.shape),
      box: limbRings(A.w, madd(A.h, hd, 2.6), A.palm, LIMB.hand.box),
      caps: [1, 1],
      joints: [A.w, A.h],
    });
    const L = P.legs[s];
    out.push({
      id: 'thigh' + s,
      side: s,
      rings: limbRings(L.hip, L.knee, L.ant, LIMB.thigh.shape),
      box: limbRings(L.hip, L.knee, L.ant, LIMB.thigh.box),
      caps: [1, 1],
      joints: [L.hip, L.knee],
    });
    out.push({
      id: 'shin' + s,
      side: s,
      rings: limbRings(L.knee, L.ankle, L.ant, LIMB.shin.shape),
      box: limbRings(L.knee, L.ankle, L.ant, LIMB.shin.box),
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

/** A part's depth, by its plain cross-sections, so what covers what doesn't hang on how it's shaped. */
const segZ = (cv: Canvas, sg: Seg) => {
  const rings = sg.box ?? sg.rings;
  let z = 0;
  for (const rg of rings) z += cv.depth(madd(rg.c, rg.a1, (rg.f - rg.b) / 2));
  return z / rings.length;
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
      const { p, dir } = onTrunk(P, sv, deg, k);
      cs.push(madd(p, dir, -r * 0.55));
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

/** The glow of a working muscle: one soft ellipse along it, reaching past its edge. */
function glowOf(cv: Canvas, s: Solid, tone: string, strength: number): string {
  if (s.k !== 'rod' && s.k !== 'ball') return '';
  let long = s.r;
  let turn = '';
  if (s.k === 'rod') {
    const [a, b] = [s.left[0], s.left[s.left.length - 1]];
    long = Math.max(s.r, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 1.5);
    turn = ` transform="rotate(${t1(Math.atan2(-s.n[0], s.n[1]) / DEG)} ${pt(s.c)})"`;
  }
  return `<ellipse style="fill:${cv.paint('glow', undefined, tone)};opacity:${strength.toFixed(2)}" cx="${t1(s.c[0])}" cy="${t1(s.c[1])}" rx="${t1(long + 8)}" ry="${t1(s.r + 8)}"${turn}/>`;
}

/** The fibres of a lit muscle: a few lines along it, drawn in toward its tendons. */
function fibres(s: Solid): string {
  if (s.k !== 'rod' || s.r < 1.7) return '';
  const n = s.left.length - 1;
  let d = '';
  for (const u of s.r > 3 ? [0.25, 0.5, 0.75] : [0.34, 0.66]) {
    const pts = s.left.map((a, i): V2 => {
      const v = i === 0 || i === n ? mix(u, 0.5, 0.45) : u;
      return [mix(a[0], s.right[i][0], v), mix(a[1], s.right[i][1], v)];
    });
    d += `M${pt(pts[0])}${through(pts)}`;
  }
  return d;
}

/** Joints that catch the light where a limb bends: how big, and on which part they're drawn. */
const JOINT: Partial<Record<string, number>> = { forearm: 3, shin: 4.2, upperArm: 4.6 };

/** Draws the lifter into the canvas (sorted with the equipment by depth). */
export function drawFigure(cv: Canvas, P: Pose, look: FigureLook) {
  const segs = segments(P);
  const D = cv.cam.D;
  for (const sg of segs) {
    const far = sg.side ? dot(mul(P.pelvis.r, sign(sg.side)), D) < -0.3 : false;
    const kind = sg.id.replace(/[RL]$/, '');
    const d = loft(cv, sg.rings, sg.caps[0], sg.caps[1], sg.box);
    const own = cv.solids[cv.solids.length - 1].s as Solid & { k: 'rod' | 'ball' };
    const skin = kind === 'head' ? onBall(cv, 'head', cv.at(P.head), 11) : far ? cv.paint('far') : shading(cv, own, 'body', 'head');
    let svg = path(far ? 'fd-b fd-far' : 'fd-b', d, `fill:${skin}`);
    if (kind === 'torso') svg += grooves(cv, P);
    const jr = JOINT[kind];
    if (jr && !far) {
      const j = cv.at(sg.joints[0]);
      svg += `<circle style="fill:${cv.paint('spark')}" cx="${t1(j[0] + LIGHT[0] * jr * 0.5)}" cy="${t1(j[1] - LIGHT[1] * jr * 0.5)}" r="${jr}"/>`;
    }
    // what rests on the floor: a foot, a hand, a back
    let [x0, x1] = [Infinity, -Infinity];
    for (const rg of sg.rings) {
      if (rg.c[1] - Math.max(rg.f, rg.b) > 1.5) continue;
      const x = cv.at(rg.c)[0];
      x0 = Math.min(x0, x - rg.w);
      x1 = Math.max(x1, x + rg.w);
    }
    if (x1 > x0) cv.contacts.push([(x0 + x1) / 2, (x1 - x0) / 2]);
    // the glow round every working muscle first, so it never dulls the one beside it
    let glows = '';
    let lit = '';
    let lines = '';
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
        const tone = `fd-t-${mu.tone ?? MUSCLE_TONE[mu.m]}`;
        const m = loft(cv, rings);
        const push = mu.act * look.glow * (far ? 0.5 : 1) * clamp(facing + 0.2, 0, 1);
        const { s: belly } = cv.solids[cv.solids.length - 1];
        if (push > 0.2) glows += glowOf(cv, belly, tone, push);
        lit += path('fd-m', m, `fill:${cv.paint('belly', undefined, tone)};opacity:${a.toFixed(2)}`);
        if (!far) lines += fibres(belly);
      }
    }
    svg += glows + lit + (lines && path('fd-fibre', lines));
    if (sg.id === 'head') svg += nose(cv, P, skin);
    let z = segZ(cv, sg);
    if (/^(upperArm|forearm|hand)/.test(sg.id)) z += 5;
    z += look.bias?.[sg.id] ?? look.bias?.[kind] ?? 0;
    cv.push(z, svg);
  }
}

function nose(cv: Canvas, P: Pose, skin: string): string {
  const hf = P.headF;
  const across = dot(hf.f, cv.cam.D);
  if (Math.abs(across) > 0.75) return '';
  const tip = madd(madd(P.head, hf.f, 10.4), hf.u, -1.6);
  const top = madd(madd(P.head, hf.f, 8.4), hf.u, 1.6);
  const bot = madd(madd(P.head, hf.f, 8.6), hf.u, -3.4);
  return path('fd-b fd-nose', poly(cv, [top, tip, bot]), `fill:${skin}`);
}

/** The right form's outline over a mistake: dashed, only where the two differ. */
export function drawGhost(cv: Canvas, right: Pose, wrong: Pose) {
  const a = segments(right);
  const b = segments(wrong);
  let svg = '';
  for (let i = 0; i < a.length; i++) {
    let moved = 0;
    a[i].joints.forEach((j, n) => (moved = Math.max(moved, dist(j, b[i].joints[n]))));
    if (moved > 1.8) svg += loft(cv, a[i].rings, a[i].caps[0], a[i].caps[1], a[i].box);
  }
  // the dashes on a dark edge of their own, so they stand out over a lit body too
  if (svg) cv.over.push(path('fd-ghost-edge', svg) + path('fd-ghost', svg));
}

/* ---------- guides and labels ---------- */

/** A label's font size in a close-up (none needed at the normal size). */
const fs = (cv: Canvas) => (cv.ui !== 1 ? ` style="font-size:${t1(7 * cv.ui)}px;stroke-width:${t1(2.4 * cv.ui)}px"` : '');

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
    `<text class="fd-lbl${bad ? ' bad' : ''}" x="${t1(lx)}" y="${t1(ly)}"${fs(cv)} text-anchor="middle" dominant-baseline="central">${Math.round(value)}°</text>`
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
  return `<text class="fd-lbl${opts.bad ? ' bad' : ''}" x="${t1(x)}" y="${t1(y)}"${fs(cv)} text-anchor="${anchor}">${text}</text>`;
}

/** A dashed guide line (a depth level, a vertical over the mid-foot). */
export const guide = (cv: Canvas, a: V3, b: V3, bad = false) =>
  `<path class="fd-guide${bad ? ' bad' : ''}" d="${line(cv, a, b)}"${cv.ui !== 1 ? ` style="stroke-width:${t1(0.9 * cv.ui)}"` : ''}/>`;

/** A red ring around something going wrong. */
export function warn(cv: Canvas, p: V3, r = 7): string {
  const q = cv.P(p);
  return `<circle class="fd-warn" cx="${t1(q[0])}" cy="${t1(q[1])}" r="${t1(r * cv.ui)}"${cv.ui !== 1 ? ` style="stroke-width:${t1(1.6 * cv.ui)}"` : ''}/>`;
}

/** A dotted path (the line a bar or hand travels). */
export const track = (cv: Canvas, pts: V3[]) => `<path class="fd-track" d="${polyline(cv, pts)}"/>`;

/** A numbered checkpoint marker on the screen. */
export function marker(x: number, y: number, n: number, on: boolean, ui = 1): string {
  const style = ui !== 1 ? ` style="font-size:${t1(7 * ui)}px"` : '';
  return `<g class="fd-mk${on ? ' on' : ''}"${style}><circle cx="${t1(x)}" cy="${t1(y)}" r="${t1(6.2 * ui)}"/><text x="${t1(x)}" y="${t1(y + 0.3 * ui)}">${n}</text></g>`;
}
