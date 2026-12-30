import type { Pose, Side } from '../body';
import { add, angleAt, cross, dist, dot, madd, mix3, mul, norm, sstep, sub, type V3 } from '../math';
import type { Lift3D } from './lift';
import type { Rig } from './rig';

/**
 * The coaching overlay: joint angles, step badges, the bar's path and a
 * mistake's rings, drawn as ordinary page elements over the 3D picture and
 * pinned to the lifter's joints every frame. Being SVG and HTML in the page's
 * own pixels, it stays sharp at any zoom, uses the site's type and colours
 * (form-demo.css), and its badges are real buttons.
 *
 * Its elements are made once and only moved, so a tap or a screen reader
 * never loses the one it's on.
 *
 * It runs every frame beside the 3D, on phones that have little to spare, so
 * it asks the browser for as little as it can: the lines are polylines, whose
 * points (unlike a path's `d`) aren't a style, and nothing is written twice.
 */

const NS = 'http://www.w3.org/2000/svg';
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, cls: string, parent: Element): SVGElementTagNameMap[K] => {
  const el = document.createElementNS(NS, tag);
  el.setAttribute('class', cls);
  parent.append(el);
  return el;
};
const html = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: Element): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  parent.append(el);
  return el;
};
/** Writes only what changed: the same words written again would still make the browser lay the page out again. */
const say = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
/** The same for an attribute. */
const set = (el: Element, name: string, value: string) => {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};
const n1 = (n: number) => Math.round(n * 10) / 10;
type XY = [number, number];
const points = (at: XY[]) => at.map(([x, y]) => `${n1(x)},${n1(y)}`).join(' ');

export interface HudInfo {
  steps: { title: string }[];
  /** each angle's range over the right rep, stretch to top */
  ranges: [number, number][];
  /** the bar's path in the right form */
  path: V3[][];
  mistakes: Record<string, { label: string; path: V3[][] | null }>;
  /** the left hand's own path, in the right form and in each mistake, where it isn't the right one's mirrored (`across`) */
  left?: { path: V3[][]; wrong: Record<string, V3[][] | null> };
  low: Pose;
  high: Pose;
}

export interface HudFrame {
  pose: Pose;
  right: Pose;
  mode: string;
  /** the lit step, -1 for none */
  lit: number;
  /** what the readouts say is wrong right now ("78°, too wide") */
  wrong: string;
}

interface Tag {
  el: HTMLElement;
  /** what's moved about: a bare box round it, so that moving it doesn't work out its own styles again */
  box: HTMLElement;
  w: number;
  h: number;
  /** where it wants to be, and what it points at */
  x: number;
  y: number;
  ax: number;
  ay: number;
  /** the heavier, the less it gives way */
  weight: number;
  on: boolean;
  /** what its element was last told */
  shown: boolean;
  led: boolean;
  /** drawn at, gliding there while the lifter moves */
  px: number;
  py: number;
  seen: boolean;
  /** its transform as written */
  to?: string;
  line?: SVGLineElement;
  /** how far a badge's touch area reaches past it, as its element was last told, and whether it's shrunk to a dot */
  touch?: string;
  dot?: boolean;
  /** a label that looks for room round its point: how far off it starts, which way it leans, and what's in its way besides the lifter */
  seek?: { off: number; dx: number; dy: number; pick: number; round?: Disc[] };
}

/** A round thing in the picture that labels keep off: where, how big (px), and how much it matters. */
type Disc = [x: number, y: number, r: number, weight: number];

/** The lifter as discs (a joint or a point along a limb, its size in cm, and how much it matters), so labels can keep off them: off the head and trunk first. */
function body(P: Pose): [V3, number, number][] {
  const out: [V3, number, number][] = [
    [P.head, 12, 2],
    [mix3(P.neck, P.head, 0.35), 8, 2],
    [mix3(P.neck, P.waist, 0.25), 17, 2],
    [mix3(P.neck, P.waist, 0.75), 15, 2],
    [mix3(P.waist, P.hip, 0.4), 14, 2],
    [P.hip, 15, 1.5],
  ];
  const along = (a: V3, b: V3, ra: number, rb: number, n: number) => {
    for (let i = 0; i <= n; i++) out.push([mix3(a, b, i / n), ra + ((rb - ra) * i) / n, 1]);
  };
  // the bar between the hands
  along(P.arms.R.h, P.arms.L.h, 6, 6, 5);
  for (const s of ['R', 'L'] as const) {
    along(P.arms[s].s, P.arms[s].e, 8, 5, 2);
    along(P.arms[s].e, P.arms[s].h, 5, 5, 2);
    along(P.legs[s].hip, P.legs[s].knee, 10, 7, 2);
    along(P.legs[s].knee, P.legs[s].ankle, 6, 5, 2);
    along(P.legs[s].ankle, P.legs[s].ball, 5, 5, 1);
  }
  return out;
}

/** How far past a badge a finger may land, px, where there's room; and how close is crowded. */
const TOUCH = 9;
const CROWD = 14;

const WAYS = 16;
const RINGS = 4;

export class Hud {
  private readonly root: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly paths: { off: boolean; g: SVGGElement; right: SVGPolylineElement[][]; wrong: SVGPolylineElement[][]; dot: SVGPolylineElement[] };
  private readonly plumb: SVGPolylineElement[];
  private readonly plumbTag: SVGTextElement;
  private readonly arcs: { g: SVGGElement; wedge: SVGPolygonElement; arc: SVGPolylineElement; arms: SVGPolylineElement; tag: Tag; num: HTMLElement; on: boolean; deg: number; side: Side | null }[];
  private readonly badges: Tag[];
  private readonly rings: { g: SVGGElement; c: SVGCircleElement[]; on: boolean }[];
  private readonly callout: Tag & { title: HTMLElement; note: HTMLElement };
  private readonly tags: Tag[];
  private near: Side = 'R';
  private w = 1;
  private h = 1;
  /** the lifter in the picture: x, y, size, and how near the viewer */
  private discs: number[][] = [];
  /** the machine, and the bar at each end of its travel */
  private gear: Disc[] = [];
  private ends: Disc[] = [];
  private ring = 0;
  private turn = 0;
  private drawn = '';
  /** the bar's path in the picture, top of the rep to its bottom */
  private way: XY[] = [];

  constructor(
    host: HTMLElement,
    private readonly lift: Lift3D,
    private readonly info: HudInfo,
    onStep: (i: number) => void,
  ) {
    this.root = html('div', 'fd3-hud', host);
    this.svg = svg('svg', 'fd3-lines', this.root);
    this.svg.setAttribute('aria-hidden', 'true');
    this.plumb = [0, 1].map(() => svg('polyline', 'fd3-plumb', this.svg));
    this.plumbTag = svg('text', 'fd3-plumb-t', this.svg);
    this.plumbTag.textContent = 'MID-FOOT';
    set(this.plumbTag, 'visibility', 'hidden'); // until it's put under a line, which most lifts don't have
    const g = svg('g', 'fd3-path', this.svg);
    this.paths = {
      off: false,
      g,
      // (two pieces each: what's above the lifter's face and what's below it)
      right: info.path.map(() => [svg('polyline', 'fd3-way', g), svg('polyline', 'fd3-way', g)]),
      wrong: info.path.map(() => [svg('polyline', 'fd3-way bad', g), svg('polyline', 'fd3-way bad', g)]),
      // a dot is a line of no length with round ends
      dot: ['fd3-way-dot edge', 'fd3-way-dot'].map((c) => svg('polyline', c, g)),
    };

    const tag = (el: HTMLElement, weight: number, line?: SVGLineElement): Tag => ({ el, box: el.parentElement!, w: 0, h: 0, x: 0, y: 0, ax: 0, ay: 0, weight, on: false, shown: true, led: true, px: 0, py: 0, seen: false, line });

    this.arcs = lift.arcs.map((a, i) => {
      const g2 = svg('g', 'fd3-arc', this.svg);
      const el = html('div', 'fd3-angle', html('div', '', this.root));
      el.setAttribute('aria-hidden', 'true'); // the readouts under the stage say it in words
      const row = html('div', 'fd3-angle-now', el);
      html('span', '', row).textContent = a.label;
      const num = html('b', '', row);
      const [lo, hi] = info.ranges[i];
      html('div', 'fd3-angle-range', el).textContent = `${Math.round(lo)}° → ${Math.round(hi)}°`;
      return {
        g: g2,
        wedge: svg('polygon', 'fd3-wedge', g2),
        arms: svg('polyline', 'fd3-arms', g2),
        arc: svg('polyline', 'fd3-sweep', g2),
        tag: tag(el, 1, svg('line', 'fd3-lead', g2)),
        num,
        on: true,
        deg: -1,
        side: null,
      };
    });

    this.badges = info.steps.map((s, i) => {
      const line = svg('line', 'fd3-lead', this.svg);
      const el = html('button', 'fd3-badge', html('div', '', this.root));
      el.type = 'button';
      el.setAttribute('aria-label', `Step ${i + 1}: ${s.title}`);
      html('span', 'fd3-badge-n', el).textContent = String(i + 1);
      const word = html('span', 'fd3-badge-t', el);
      word.textContent = s.title;
      word.setAttribute('aria-hidden', 'true');
      el.addEventListener('click', () => onStep(i));
      return tag(el, 2, line);
    });

    this.rings = [0, 1].map(() => {
      const r = svg('g', 'fd3-ring', this.svg);
      return { g: r, c: [svg('circle', 'fd3-ring-wave', r), svg('circle', 'fd3-ring-line', r)], on: true };
    });
    const el = html('div', 'fd3-callout', html('div', '', this.root));
    el.setAttribute('aria-hidden', 'true');
    const title = html('b', '', el);
    const note = html('span', '', el);
    this.callout = Object.assign(tag(el, 3, svg('line', 'fd3-lead bad', this.svg)), { title, note });
    this.tags = [this.callout, ...this.badges, ...this.arcs.map((a) => a.tag)];
  }

  size(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.root.dataset.small = String(w < 460);
    for (const t of this.tags) t.seen = false;
    this.measured = '';
    this.drawn = '';
  }

  /** Measures the labels again (their fonts or words changed). */
  remeasure() {
    this.measured = '';
  }

  private measured = '';
  private measure(key: string) {
    if (this.measured === key) return;
    this.measured = key;
    for (const t of this.tags) {
      if (!t.on) continue;
      t.w = t.el.offsetWidth;
      t.h = t.el.offsetHeight;
    }
  }

  private at(rig: Rig, p: V3): XY {
    return rig.see(p);
  }

  /** Whether a spot in the picture is over the lifter. */
  private over(x: number, y: number): boolean {
    return this.discs.some(([bx, by, br]) => Math.hypot(bx - x, by - y) < br);
  }

  /** Whether the lifter's own body stands between the viewer and this point. */
  private hidden(rig: Rig, p: V3): boolean {
    const [x, y] = this.at(rig, p);
    const depth = p[0] * rig.toViewer.x + p[1] * rig.toViewer.y + p[2] * rig.toViewer.z;
    return this.discs.some(([bx, by, br, near]) => near > depth + 12 && Math.hypot(bx - x, by - y) < br * 0.85);
  }

  /** A line in two: up to the lifter's head and on from it, so it never runs down the face. */
  private offFace(l: XY[]): [XY[], XY[]] {
    const [hx, hy, hr] = this.discs[0];
    const out: [XY[], XY[]] = [[], []];
    let met = 0;
    for (let i = 0; i < l.length - 1; i++)
      for (let k = 0; k < 4 + (i === l.length - 2 ? 1 : 0); k++) {
        const p: XY = [l[i][0] + ((l[i + 1][0] - l[i][0]) * k) / 4, l[i][1] + ((l[i + 1][1] - l[i][1]) * k) / 4];
        if (Math.hypot(p[0] - hx, p[1] - hy) < hr * 1.12) met = 1;
        else out[met].push(p);
      }
    return out;
  }

  private line(rig: Rig, pts: V3[]): string {
    return points(pts.map((p) => rig.see(p)));
  }

  /**
   * Puts everything where the camera now sees it. `glide` (0–1) is how far
   * labels move toward their new places this frame; `words` is whether the
   * numbers may change on it (a few times a second is all anyone can read).
   */
  draw(rig: Rig, f: HudFrame, glide: number, words = true) {
    const { lift, info } = this;
    const bad = f.mode !== 'right';
    // the side of the lifter that's nearer, with some give so it doesn't flicker when they face you
    const z = rig.toViewer.z;
    if (lift.one) this.near = lift.one;
    else if (Math.abs(z) > 0.1) this.near = z > 0 ? 'R' : 'L';
    const s = this.near;
    const [cx, cy] = this.at(rig, mix3(f.pose.hip, f.pose.neck, 0.5));

    const eye = rig.toViewer;
    this.discs = body(f.pose).map(([p, r, w]) => [...this.at(rig, p), r * rig.scaleAt(p), p[0] * eye.x + p[1] * eye.y + p[2] * eye.z, w]);

    /* the bar's path, and the line over the middle of the foot: only the camera moves them */
    // it's drawn out past the near hand, clear of the body; seen from the front or behind, it comes in over the middle of the foot
    const ahead = lift.plumb ? sstep(0.5, 0.86, Math.abs(eye.x)) : 0;
    const side = (s === 'R' ? 1 : -1) * (1 - ahead);
    const flip = (p: V3): V3 => (lift.across ? p : [p[0], p[1], Math.abs(p[2]) * side]);
    const drawn = `${rig.moves}|${s}|${f.mode}`;
    if (drawn !== this.drawn || ahead > 0.4) {
      this.drawn = drawn;
      const left = s === 'L' ? info.left : undefined;
      const way = (left?.path ?? info.path).map((l) => l.map((p) => this.at(rig, flip(p))));
      const wrong = bad ? (left ? left.wrong[f.mode] : info.mistakes[f.mode]?.path) : null;
      const put = (els: SVGPolylineElement[], l: XY[]) => {
        const [a, b] = ahead > 0.4 ? this.offFace(l) : [l, []];
        set(els[0], 'points', points(a));
        set(els[1], 'points', points(b));
      };
      this.paths.right.forEach((els, i) => put(els, way[i]));
      this.paths.wrong.forEach((els, i) => put(els, wrong ? wrong[i].map((p) => this.at(rig, flip(p))) : []));
      if (this.paths.off !== !!wrong) this.paths.g.classList.toggle('off', (this.paths.off = !!wrong));
      this.way = way[0];
      // what labels keep off: the machine, and the bar where the rep starts and ends
      const disc = (p: V3, r: number, w: number): Disc => [...this.at(rig, p), r * rig.scaleAt(p), w];
      this.gear = (lift.solid ?? []).map(([p, r, w]) => disc(p, r, w));
      this.ends = [info.path[0][0], info.path[0][info.path[0].length - 1]].flatMap((p) => [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((k) => disc([p[0], p[1], k * 9], 3.2, 1.6)));
    }
    if (lift.plumb) {
      const foot = this.at(rig, [lift.plumb.x, 0, 0]);
      const top = this.at(rig, [lift.plumb.x, lift.plumb.top, 0]);
      const show = rig.now.pitch < 55;
      let lines: XY[][] = show ? [[top, foot]] : [];
      if (show && ahead > 0.4) {
        // face on it would run down the middle of the face and chest: it shows above the lifter and between their feet
        const n = 28;
        const spot = (i: number): XY => [top[0] + ((foot[0] - top[0]) * i) / n, top[1] + ((foot[1] - top[1]) * i) / n];
        const on = Array.from({ length: n + 1 }, (_, i) => this.over(...spot(i)));
        const first = on.indexOf(true);
        const last = on.lastIndexOf(true);
        if (first >= 0) lines = [first > 1 ? [top, spot(first - 1)] : [], last < n - 1 ? [spot(last + 1), foot] : []];
      }
      this.plumb.forEach((el, i) => set(el, 'points', lines[i] ? points(lines[i]) : ''));
      set(this.plumbTag, 'x', String(n1(foot[0])));
      set(this.plumbTag, 'y', String(n1(foot[1] + 17)));
      set(this.plumbTag, 'visibility', show ? 'visible' : 'hidden');
    }
    const [nx, ny] = this.at(rig, flip(lift.travel(f.pose, s)));
    for (const el of this.paths.dot) set(el, 'points', points([[nx, ny], [nx + 0.1, ny]]));

    /* joint angles */
    this.arcs.forEach((a, i) => {
      const spec = lift.arcs[i];
      const t = a.tag;
      t.on = !bad || lift.faults[f.mode]?.arc === spec.id;
      if (a.on !== t.on) a.g.style.display = (a.on = t.on) ? '' : 'none';
      if (!t.on) return;
      // beside a machine, the arm on the open side is the one to measure (with some give, as above)
      let s = this.near;
      if (spec.away && Math.abs(eye.x) > (a.side ? 0.3 : 0.4)) a.side = s = eye.x * eye.z > 0 ? 'R' : 'L';
      else a.side = null;
      const [p, j, q] = spec.at(f.pose, s);
      const u = norm(sub(p, j));
      const w = norm(sub(q, j));
      const deg = angleAt(p, j, q);
      // the plane the joint bends in; a straight joint has none, so take one square to the limb
      let k = cross(u, w);
      if (Math.hypot(...k) < 0.02) k = cross(u, norm(add(rig.toViewer.toArray() as unknown as V3, [0, 0.01, 0])));
      const v = norm(cross(norm(k), u));
      const pts: V3[] = [];
      const steps = 12;
      for (let n = 0; n <= steps; n++) {
        const t = ((deg * Math.PI) / 180) * (n / steps);
        pts.push(add(j, add(mul(u, Math.cos(t) * spec.r), mul(v, Math.sin(t) * spec.r))));
      }
      const seen = pts.map((x) => this.at(rig, x));
      const [jx, jy] = this.at(rig, j);
      const curve = points(seen);
      set(a.arc, 'points', curve);
      set(a.wedge, 'points', `${n1(jx)},${n1(jy)} ${curve}`);
      set(a.arms, 'points', this.line(rig, [madd(j, u, spec.r * 1.35), j, madd(j, w, spec.r * 1.35)]));
      const whole = Math.round(deg);
      if (whole !== a.deg && (words || a.deg < 0)) a.num.textContent = `${(a.deg = whole)}°`;
      // its label starts from the arc's middle and leans to the open side of the joint
      const [mx, my] = seen[steps / 2];
      const [ox, oy] = this.at(rig, spec.tag(f.pose, s));
      const l = Math.hypot(ox - jx, oy - jy) || 1;
      t.ax = mx;
      t.ay = my;
      t.seek = { off: 12, dx: (ox - jx) / l, dy: (oy - jy) / l, pick: t.seek?.pick ?? -1, round: this.gear };
    });

    /* steps */
    this.badges.forEach((b, i) => {
      b.on = !bad;
      const lit = i === f.lit;
      if (lit !== b.el.hasAttribute('aria-current')) {
        b.el.classList.toggle('on', lit);
        if (lit) b.el.setAttribute('aria-current', 'step');
        else b.el.removeAttribute('aria-current');
      }
      const mark = lift.marks[i];
      if (typeof mark === 'string') {
        // a moment at one end of the bar's travel: its badge caps that end of the path, clear of the bar when it gets there
        const [end, start] = mark === 'high' ? [this.way[0], this.way[this.way.length - 1]] : [this.way[this.way.length - 1], this.way[0]];
        [b.ax, b.ay] = end;
        const l = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
        b.seek = { off: 9, dx: (end[0] - start[0]) / l, dy: (end[1] - start[1]) / l, pick: b.seek?.pick ?? -1, round: [...this.gear, ...this.ends] };
        return;
      }
      const [ax, ay] = this.at(rig, mark(f.pose, info.low, info.high, s));
      b.ax = ax;
      b.ay = ay;
      // just off its landmark, away from the middle of the lifter
      const l = Math.hypot(ax - cx, ay - cy) || 1;
      b.x = ax + ((ax - cx) / l) * 15;
      b.y = ay + ((ay - cy) / l) * 15;
    });

    /* a mistake's rings and its callout */
    const fault = bad ? lift.faults[f.mode] : null;
    const at = fault ? fault.at(f.pose, s) : [];
    const good = fault ? fault.at(f.right, s) : [];
    let best = -1;
    const spots = at.map((p) => this.at(rig, p));
    // the far elbow or knee isn't ringed through the body in front of it
    const shown = at.map((p) => !(at.length > 1 && this.hidden(rig, p)));
    // two joints close together (knees caving in) get rings that stop short of each other
    const apart = shown[0] && shown[1] ? Math.hypot(spots[0][0] - spots[1][0], spots[0][1] - spots[1][1]) : Infinity;
    const size = (i: number) => Math.max(7, Math.min(apart / 2 - 3, Math.max(11, (fault!.r ?? 9) * rig.scaleAt(at[i]))));
    this.rings.forEach((r, i) => {
      const on = !!shown[i];
      if (r.on !== on) r.g.style.display = (r.on = on) ? '' : 'none';
      if (!on) return;
      const k = fault!.always ? 1 : Math.min(1, Math.max(0, (dist(at[i], good[i]) - 0.6) / 3));
      const [x, y] = spots[i];
      const px = size(i);
      for (const c of r.c) {
        set(c, 'cx', String(n1(x)));
        set(c, 'cy', String(n1(y)));
        set(c, 'r', String(n1(px)));
      }
      set(r.g, 'opacity', String(n1(0.3 + 0.7 * k)));
      r.g.classList.toggle('live', k > 0.35);
      r.g.classList.toggle('tight', apart / 2 < px * 1.6);
      // the callout points at the nearer one
      const toward = dot(at[i], rig.toViewer.toArray() as unknown as V3);
      if (best < 0 || toward > dot(at[best], rig.toViewer.toArray() as unknown as V3) + 0.5) best = i;
    });
    const co = this.callout;
    co.on = !!fault;
    if (fault && best >= 0) {
      say(co.title, info.mistakes[f.mode].label);
      if (words || !f.wrong !== !co.note.textContent) say(co.note, f.wrong);
      const none = f.wrong ? '' : 'none';
      if (co.note.style.display !== none) co.note.style.display = none;
      const [x, y] = this.at(rig, at[best]);
      const px = size(best);
      const l = Math.hypot(x - cx, y - cy) || 1;
      co.ax = x;
      co.ay = y;
      co.seek = { off: px + 10, dx: (x - cx) / l, dy: Math.min(0, (y - cy) / l) - 0.3, pick: co.seek?.pick ?? -1, round: this.gear };
      this.ring = px;
    }

    this.place(glide, `${f.mode}|${f.lit}|${f.wrong.length}`);
    if (words && !bad) this.space(f.lit);
  }

  /**
   * Keeps badges that end up close together apart to the eye and the finger.
   * Each one's touch area stops half-way to its neighbours'. Where three or
   * more crowd one spot, only the lit one keeps its number and the others
   * shrink to dots (they keep their places, so nothing jumps).
   */
  private space(lit: number) {
    const b = this.badges;
    /** the clear space between two, along each axis (below 0 where they overlap) */
    const gap = (a: Tag, c: Tag): XY => [Math.abs(a.px - c.px) - (a.w + c.w) / 2, Math.abs(a.py - c.py) - (a.h + c.h) / 2];
    const crowds = b.map((_, i) => i);
    b.forEach((a, i) => {
      const reach = [TOUCH, TOUCH, TOUCH, TOUCH]; // top, right, bottom, left
      b.forEach((c, j) => {
        if (i === j) return;
        const [x, y] = gap(a, c);
        const [k, by] = x > y ? [c.px > a.px ? 1 : 3, x] : [c.py > a.py ? 2 : 0, y];
        reach[k] = Math.min(reach[k], Math.max(0, Math.floor(by / 2)));
        // (once they're dots they stay so until there's clearly room again)
        if (j < i || Math.hypot(Math.max(0, x), Math.max(0, y)) >= CROWD + (a.dot || c.dot ? 6 : 0)) return;
        const [from, to] = [crowds[j], crowds[i]];
        crowds.forEach((g, n) => g === from && (crowds[n] = to));
      });
      const touch = reach.map((r) => `${-r}px`).join(' ');
      if (touch !== a.touch) a.el.style.setProperty('--touch', (a.touch = touch));
    });
    b.forEach((a, i) => {
      const dot = i !== lit && crowds.filter((g) => g === crowds[i]).length > 2;
      if (dot !== !!a.dot) a.el.classList.toggle('dot', (a.dot = dot));
    });
  }

  /** Tries places round a label's point and takes the clearest: off the body, off the other labels, in the picture, and near. */
  private findRoom(t: Tag, placed: Tag[], look: boolean) {
    const k = t.seek!;
    let best = 1e9;
    let pick = 0;
    let stay = 1e9;
    const spot = (i: number): [number, number] => {
      const a = ((i % WAYS) / WAYS) * 2 * Math.PI;
      const c = Math.cos(a);
      const q = Math.sin(a);
      // the box's near edge at `off`, whichever way it lies
      const reach = Math.min(t.w / 2 / Math.max(0.001, Math.abs(c)), t.h / 2 / Math.max(0.001, Math.abs(q)));
      const d = k.off + Math.floor(i / WAYS) * 24 + reach;
      return [t.ax + c * d, t.ay + q * d];
    };
    if (!look) {
      [t.x, t.y] = spot(k.pick);
      return;
    }
    for (let i = 0; i < WAYS * RINGS; i++) {
      const [x, y] = spot(i);
      const a = ((i % WAYS) / WAYS) * 2 * Math.PI;
      let cost = Math.floor(i / WAYS) * 14 - 9 * (Math.cos(a) * k.dx + Math.sin(a) * k.dy);
      cost += 5 * (Math.max(0, 8 - (x - t.w / 2)) + Math.max(0, x + t.w / 2 - this.w + 8) + Math.max(0, 8 - (y - t.h / 2)) + Math.max(0, y + t.h / 2 - this.h + 8));
      for (const [bx, by, br, , weight] of this.discs) {
        const gx = Math.max(0, Math.abs(bx - x) - t.w / 2);
        const gy = Math.max(0, Math.abs(by - y) - t.h / 2);
        const g2 = gx * gx + gy * gy;
        if (g2 < br * br) cost += 15 * weight * (1 - Math.sqrt(g2) / br);
      }
      for (const [bx, by, br, weight] of k.round ?? []) {
        const gx = Math.max(0, Math.abs(bx - x) - t.w / 2);
        const gy = Math.max(0, Math.abs(by - y) - t.h / 2);
        const g2 = gx * gx + gy * gy;
        if (g2 < br * br) cost += 15 * weight * (1 - Math.sqrt(g2) / br);
      }
      for (const o of placed) {
        const ox = (o.w + t.w) / 2 + 5 - Math.abs(o.x - x);
        const oy = (o.h + t.h) / 2 + 5 - Math.abs(o.y - y);
        if (ox > 0 && oy > 0) cost += 25 + Math.min(ox, oy) * 2;
      }
      if (i === k.pick) stay = cost;
      if (cost < best) {
        best = cost;
        pick = i;
      }
    }
    // stays put unless somewhere else is clearly better, so labels don't hop about as the lifter moves
    if (t.seen && stay < best + 16) pick = k.pick;
    k.pick = pick;
    [t.x, t.y] = spot(pick);
  }

  /** Finds room for the labels: near what they point at, clear of each other, inside the stage. */
  private place(glide: number, key: string) {
    for (const t of this.tags) if (t.shown !== t.on) t.box.style.display = (t.shown = t.on) ? '' : 'none';
    this.measure(key);
    const on = this.tags.filter((t) => t.on);
    const placed = on.filter((t) => !t.seek);
    // looking for room is the slow part: while things move, each label does it ten times a second, in turn
    this.turn++;
    on.forEach((t, i) => {
      if (!t.seek) return;
      this.findRoom(t, placed, glide === 1 || !t.seen || (this.turn + i) % 6 === 0);
      placed.push(t);
    });
    const pos = on.map((t) => ({ x: t.x, y: t.y }));
    const gap = 5;
    const inside = (i: number) => {
      const t = on[i];
      pos[i].x = Math.min(this.w - t.w / 2 - 8, Math.max(t.w / 2 + 8, pos[i].x));
      pos[i].y = Math.min(this.h - t.h / 2 - 8, Math.max(t.h / 2 + 8, pos[i].y));
    };
    for (let i = 0; i < on.length; i++) inside(i);
    for (let pass = 0; pass < 24; pass++) {
      let clear = true;
      for (let i = 0; i < on.length; i++)
        for (let j = i + 1; j < on.length; j++) {
          const ox = (on[i].w + on[j].w) / 2 + gap - Math.abs(pos[i].x - pos[j].x);
          const oy = (on[i].h + on[j].h) / 2 + gap - Math.abs(pos[i].y - pos[j].y);
          if (ox <= 0.1 || oy <= 0.1) continue;
          clear = false;
          const share = on[i].weight / (on[i].weight + on[j].weight);
          if (ox < oy) {
            const d = pos[i].x <= pos[j].x ? 1 : -1;
            pos[i].x -= d * ox * (1 - share);
            pos[j].x += d * ox * share;
          } else {
            const d = pos[i].y <= pos[j].y ? 1 : -1;
            pos[i].y -= d * oy * (1 - share);
            pos[j].y += d * oy * share;
          }
          inside(i);
          inside(j);
        }
      if (clear) break;
    }
    on.forEach((t, i) => {
      const k = t.seen ? glide : 1;
      t.px += (pos[i].x - t.px) * k;
      t.py += (pos[i].y - t.py) * k;
      t.seen = true;
      // whole pixels keep the type sharp
      const to = `translate(${Math.round(t.px - t.w / 2)}px, ${Math.round(t.py - t.h / 2)}px)`;
      if (to !== t.to) t.box.style.transform = t.to = to;
    });
    for (const t of this.tags) {
      if (!t.on) t.seen = false;
      if (!t.line) continue;
      // a leader, once a label has had to move away from what it marks
      const bx = Math.min(t.px + t.w / 2, Math.max(t.px - t.w / 2, t.ax));
      const by = Math.min(t.py + t.h / 2, Math.max(t.py - t.h / 2, t.ay));
      const l = Math.hypot(bx - t.ax, by - t.ay);
      // (a mistake's starts at its ring)
      const from = t === this.callout ? this.ring : 0;
      const far = t.on && l > from + 7;
      if (t.led !== far) t.line.style.display = (t.led = far) ? '' : 'none';
      if (!far) continue;
      set(t.line, 'x1', String(n1(t.ax + ((bx - t.ax) / l) * from)));
      set(t.line, 'y1', String(n1(t.ay + ((by - t.ay) / l) * from)));
      set(t.line, 'x2', String(n1(bx)));
      set(t.line, 'y2', String(n1(by)));
    }
  }

  dispose() {
    this.root.remove();
  }
}
