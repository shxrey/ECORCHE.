/**
 * Just enough SVG path handling for scripts/muscle-map.ts: read a path's
 * data into absolute commands, move and scale it, measure it, turn it into
 * points, and cut a shape along a line (to split one drawn muscle into the
 * parts the program names, e.g. the upper and lower chest).
 */

export type Pt = [number, number];
/** One absolute command: M L C Q A Z (H, V, S and T are rewritten as L, C and Q). */
export interface Seg {
  c: 'M' | 'L' | 'C' | 'Q' | 'A' | 'Z';
  a: number[];
}

const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Path data → absolute segments. */
export function parsePath(d: string): Seg[] {
  const tokens = d.match(/[MLHVCSQTAZmlhvcsqtaz]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? [];
  const out: Seg[] = [];
  let i = 0;
  let cmd = '';
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastCtrl: Pt | null = null;
  let lastKind = '';
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    if (up === 'Z') {
      out.push({ c: 'Z', a: [] });
      cur = [...start];
      lastCtrl = null;
      lastKind = 'Z';
      continue;
    }
    // flags in arcs can be packed ("a1 1 0 011 1"): read them one digit at a time
    if (up === 'A') {
      const rx = num();
      const ry = num();
      const rot = num();
      // a flag is one character, so "011" is two flags and the start of a number
      const flag = () => {
        const t = tokens[i];
        if (t.length > 1) tokens[i] = t.slice(1);
        else i++;
        return Number(t[0]);
      };
      const flags = [flag(), flag()];
      let x = num();
      let y = num();
      if (rel) {
        x += cur[0];
        y += cur[1];
      }
      out.push({ c: 'A', a: [rx, ry, rot, flags[0], flags[1], x, y] });
      cur = [x, y];
      lastCtrl = null;
      lastKind = 'A';
      continue;
    }
    const n = ARITY[up];
    const v: number[] = [];
    for (let k = 0; k < n; k++) v.push(num());
    const ox = rel ? cur[0] : 0;
    const oy = rel ? cur[1] : 0;
    switch (up) {
      case 'M':
        cur = [v[0] + ox, v[1] + oy];
        start = [...cur];
        out.push({ c: 'M', a: [...cur] });
        cmd = rel ? 'l' : 'L'; // later pairs are lines
        lastCtrl = null;
        break;
      case 'L':
        cur = [v[0] + ox, v[1] + oy];
        out.push({ c: 'L', a: [...cur] });
        lastCtrl = null;
        break;
      case 'H':
        cur = [v[0] + (rel ? cur[0] : 0), cur[1]];
        out.push({ c: 'L', a: [...cur] });
        lastCtrl = null;
        break;
      case 'V':
        cur = [cur[0], v[0] + (rel ? cur[1] : 0)];
        out.push({ c: 'L', a: [...cur] });
        lastCtrl = null;
        break;
      case 'C': {
        const c1: Pt = [v[0] + ox, v[1] + oy];
        const c2: Pt = [v[2] + ox, v[3] + oy];
        cur = [v[4] + ox, v[5] + oy];
        out.push({ c: 'C', a: [...c1, ...c2, ...cur] });
        lastCtrl = c2;
        break;
      }
      case 'S': {
        const c1: Pt = lastCtrl && (lastKind === 'C' || lastKind === 'S') ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : [...cur];
        const c2: Pt = [v[0] + ox, v[1] + oy];
        cur = [v[2] + ox, v[3] + oy];
        out.push({ c: 'C', a: [...c1, ...c2, ...cur] });
        lastCtrl = c2;
        break;
      }
      case 'Q': {
        const c1: Pt = [v[0] + ox, v[1] + oy];
        cur = [v[2] + ox, v[3] + oy];
        out.push({ c: 'Q', a: [...c1, ...cur] });
        lastCtrl = c1;
        break;
      }
      case 'T': {
        const c1: Pt = lastCtrl && (lastKind === 'Q' || lastKind === 'T') ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : [...cur];
        cur = [v[0] + ox, v[1] + oy];
        out.push({ c: 'Q', a: [...c1, ...cur] });
        lastCtrl = c1;
        break;
      }
    }
    lastKind = up;
  }
  return out;
}

/** Scales by `s` and then moves by (dx, dy); optionally mirrors x about 0 first (mirror: true). */
export function transform(segs: Seg[], s: number, dx: number, dy: number): Seg[] {
  return segs.map(({ c, a }) => {
    if (c === 'A') return { c, a: [a[0] * s, a[1] * s, a[2], a[3], a[4], a[5] * s + dx, a[6] * s + dy] };
    return { c, a: a.map((v, k) => (k % 2 === 0 ? v * s + dx : v * s + dy)) };
  });
}

const fmt = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return (Object.is(r, -0) ? 0 : r).toString();
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const nums = (vs: number[]) => vs.map(fmt).join(' ').replace(/ -/g, '-');

/**
 * Segments → compact path data, one decimal place: relative moves (shorter
 * numbers), each measured from the rounded point before it, so rounding
 * never adds up along the outline.
 */
export function toD(segs: Seg[]): string {
  let out = '';
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let last = '';
  const rel = (x: number, y: number): [number, number] => [r1(x - cur[0]), r1(y - cur[1])];
  for (const { c, a } of segs) {
    if (c === 'Z') {
      out += 'z';
      cur = start;
      last = '';
      continue;
    }
    if (c === 'M') {
      // the first move is absolute; later ones relative to where the last subpath ended
      if (!out) {
        cur = [r1(a[0]), r1(a[1])];
        out += 'M' + nums(cur);
      } else {
        const d = rel(a[0], a[1]);
        out += 'm' + nums(d);
        cur = [r1(cur[0] + d[0]), r1(cur[1] + d[1])];
      }
      start = cur;
      last = '';
      continue;
    }
    if (c === 'A') {
      const e = rel(a[5], a[6]);
      out += 'a' + nums([a[0], a[1], a[2]]) + ' ' + a[3] + ' ' + a[4] + ' ' + nums(e);
      cur = [r1(cur[0] + e[0]), r1(cur[1] + e[1])];
      last = '';
      continue;
    }
    // every point of a relative curve is measured from the segment's start
    const ps: number[] = [];
    for (let k = 0; k < a.length; k += 2) ps.push(...rel(a[k], a[k + 1]));
    const text = nums(ps);
    // the same command again needs no letter, only a separator
    out += last === c ? (text.startsWith('-') ? '' : ' ') + text : c.toLowerCase() + text;
    last = c;
    cur = [r1(cur[0] + ps[ps.length - 2]), r1(cur[1] + ps[ps.length - 1])];
  }
  return out;
}

/** Splits at each M. */
export function subpaths(segs: Seg[]): Seg[][] {
  const out: Seg[][] = [];
  for (const s of segs) {
    if (s.c === 'M' || !out.length) out.push([]);
    out[out.length - 1].push(s);
  }
  return out;
}

/** The points of an arc (endpoint form, SVG spec F.6). */
function arcPoints(p0: Pt, a: number[], steps: number): Pt[] {
  let [rx, ry] = [Math.abs(a[0]), Math.abs(a[1])];
  const phi = (a[2] * Math.PI) / 180;
  const [fa, fs, x, y] = [a[3], a[4], a[5], a[6]];
  if (!rx || !ry) return [[x, y]];
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (p0[0] - x) / 2;
  const dy = (p0[1] - y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (k * rx * y1) / ry;
  const cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (p0[0] + x) / 2;
  const cy = sin * cx1 + cos * cy1 + (p0[1] + y) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  if (fs && dt < 0) dt += 2 * Math.PI;
  const pts: Pt[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = t1 + (dt * i) / steps;
    pts.push([cos * rx * Math.cos(t) - sin * ry * Math.sin(t) + cx, sin * rx * Math.cos(t) + cos * ry * Math.sin(t) + cy]);
  }
  return pts;
}

/** One subpath → its outline as points (curves sampled). */
export function flatten(sub: Seg[], steps = 10): Pt[] {
  const pts: Pt[] = [];
  let cur: Pt = [0, 0];
  for (const { c, a } of sub) {
    if (c === 'M' || c === 'L') {
      cur = [a[0], a[1]];
      pts.push(cur);
    } else if (c === 'C') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        pts.push([
          u * u * u * cur[0] + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t * t * t * a[4],
          u * u * u * cur[1] + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t * t * t * a[5],
        ]);
      }
      cur = [a[4], a[5]];
    } else if (c === 'Q') {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        pts.push([u * u * cur[0] + 2 * u * t * a[0] + t * t * a[2], u * u * cur[1] + 2 * u * t * a[1] + t * t * a[3]]);
      }
      cur = [a[2], a[3]];
    } else if (c === 'A') {
      pts.push(...arcPoints(cur, a, steps));
      cur = [a[5], a[6]];
    }
  }
  return pts;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function bbox(pts: Pt[]): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of pts) {
    b.x0 = Math.min(b.x0, x);
    b.y0 = Math.min(b.y0, y);
    b.x1 = Math.max(b.x1, x);
    b.y1 = Math.max(b.y1, y);
  }
  return b;
}

export const centroid = (pts: Pt[]): Pt => {
  const b = bbox(pts);
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
};

/**
 * The part of a shape on one side of a line: the points p with
 * n·p ≥ k (Sutherland–Hodgman against one half-plane; fine for the
 * concave outlines here, as they're only filled).
 */
export function clip(poly: Pt[], n: Pt, k: number): Pt[] {
  const inside = (p: Pt) => n[0] * p[0] + n[1] * p[1] >= k;
  const cross = (p: Pt, q: Pt): Pt => {
    const dp = n[0] * p[0] + n[1] * p[1] - k;
    const dq = n[0] * q[0] + n[1] * q[1] - k;
    const t = dp / (dp - dq);
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    if (inside(p)) {
      out.push(p);
      if (!inside(q)) out.push(cross(p, q));
    } else if (inside(q)) out.push(cross(p, q));
  }
  return out;
}

/** Drops points closer than `tol` to the line through their neighbours, keeping the outline within `tol`. */
export function simplify(poly: Pt[], tol: number): Pt[] {
  if (poly.length < 4) return poly;
  const keep: Pt[] = [poly[0]];
  for (let i = 1; i < poly.length - 1; i++) {
    const a = keep[keep.length - 1];
    const b = poly[i + 1];
    const p = poly[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dist = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (dist > tol) keep.push(p);
  }
  keep.push(poly[poly.length - 1]);
  return keep;
}

/** Points → a closed polygon's path data. */
export function polyD(poly: Pt[]): string {
  if (poly.length < 3) return '';
  return toD([{ c: 'M', a: poly[0] }, ...poly.slice(1).map((p): Seg => ({ c: 'L', a: p })), { c: 'Z', a: [] }]);
}
