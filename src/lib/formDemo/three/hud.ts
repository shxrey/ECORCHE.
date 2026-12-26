import type { Pose, Side } from '../body';
import { add, angleAt, cross, dist, dot, madd, mix3, mul, norm, sub, type V3 } from '../math';
import type { Lift3D } from './lifts';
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
  el.className = cls;
  parent.append(el);
  return el;
};
/** Writes only what changed: the same words written again would still make the browser lay the page out again. */
const say = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
const n1 = (n: number) => Math.round(n * 10) / 10;

export interface HudInfo {
  steps: { title: string }[];
  /** each angle's range over the right rep, stretch to top */
  ranges: [number, number][];
  /** the bar's path in the right form */
  path: V3[][];
  mistakes: Record<string, { label: string; path: V3[][] | null }>;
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
  /** drawn at, gliding there while the lifter moves */
  px: number;
  py: number;
  seen: boolean;
  /** its transform as written */
  to?: string;
  line?: SVGLineElement;
  /** a label that looks for room round its point: how far off it starts, and which way it leans */
  seek?: { off: number; dx: number; dy: number; pick: number };
}

/** The lifter as discs (a joint or a point along a limb, and its size in cm), so labels can keep off them. */
function body(P: Pose): [V3, number][] {
  const out: [V3, number][] = [
    [P.head, 12],
    [mix3(P.neck, P.head, 0.35), 8],
    [mix3(P.neck, P.waist, 0.25), 17],
    [mix3(P.neck, P.waist, 0.75), 15],
    [mix3(P.waist, P.hip, 0.4), 14],
    [P.hip, 15],
  ];
  const along = (a: V3, b: V3, ra: number, rb: number, n: number) => {
    for (let i = 0; i <= n; i++) out.push([mix3(a, b, i / n), ra + ((rb - ra) * i) / n]);
  };
  for (const s of ['R', 'L'] as const) {
    along(P.arms[s].s, P.arms[s].e, 8, 5, 2);
    along(P.arms[s].e, P.arms[s].h, 5, 5, 2);
    along(P.legs[s].hip, P.legs[s].knee, 10, 7, 2);
    along(P.legs[s].knee, P.legs[s].ankle, 6, 5, 2);
    along(P.legs[s].ankle, P.legs[s].ball, 5, 5, 1);
  }
  return out;
}

const WAYS = 16;
const RINGS = 4;

export class Hud {
  private readonly root: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly paths: { g: SVGGElement; right: SVGPathElement[]; wrong: SVGPathElement[]; dot: SVGCircleElement };
  private readonly plumb: SVGPathElement;
  private readonly plumbTag: SVGTextElement;
  private readonly arcs: { g: SVGGElement; wedge: SVGPathElement; arc: SVGPathElement; arms: SVGPathElement; tag: Tag; num: HTMLElement }[];
  private readonly badges: Tag[];
  private readonly rings: { g: SVGGElement; c: SVGCircleElement[] }[];
  private readonly callout: Tag & { title: HTMLElement; note: HTMLElement };
  private readonly tags: Tag[];
  private near: Side = 'R';
  private w = 1;
  private h = 1;
  private discs: number[][] = [];
  private ring = 0;
  private turn = 0;
  private drawn = '';

  constructor(
    host: HTMLElement,
    private readonly lift: Lift3D,
    private readonly info: HudInfo,
    onStep: (i: number) => void,
  ) {
    this.root = html('div', 'fd3-hud', host);
    this.svg = svg('svg', 'fd3-lines', this.root);
    this.svg.setAttribute('aria-hidden', 'true');
    this.plumb = svg('path', 'fd3-plumb', this.svg);
    this.plumbTag = svg('text', 'fd3-plumb-t', this.svg);
    this.plumbTag.textContent = 'MID-FOOT';
    const g = svg('g', 'fd3-path', this.svg);
    this.paths = {
      g,
      right: info.path.map(() => svg('path', 'fd3-way', g)),
      wrong: info.path.map(() => svg('path', 'fd3-way bad', g)),
      dot: svg('circle', 'fd3-way-dot', g),
    };
    this.paths.dot.setAttribute('r', '3.2');

    const tag = (el: HTMLElement, weight: number, line?: SVGLineElement): Tag => ({ el, w: 0, h: 0, x: 0, y: 0, ax: 0, ay: 0, weight, on: false, px: 0, py: 0, seen: false, line });

    this.arcs = lift.arcs.map((a, i) => {
      const g2 = svg('g', 'fd3-arc', this.svg);
      const el = html('div', 'fd3-angle', this.root);
      el.setAttribute('aria-hidden', 'true'); // the readouts under the stage say it in words
      const row = html('div', 'fd3-angle-now', el);
      html('span', '', row).textContent = a.label;
      const num = html('b', '', row);
      const [lo, hi] = info.ranges[i];
      html('div', 'fd3-angle-range', el).textContent = `${Math.round(lo)}° → ${Math.round(hi)}°`;
      return { g: g2, wedge: svg('path', 'fd3-wedge', g2), arms: svg('path', 'fd3-arms', g2), arc: svg('path', 'fd3-sweep', g2), tag: tag(el, 1, svg('line', 'fd3-lead', g2)), num };
    });

    this.badges = info.steps.map((s, i) => {
      const line = svg('line', 'fd3-lead', this.svg);
      const el = html('button', 'fd3-badge', this.root);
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
      return { g: r, c: [svg('circle', 'fd3-ring-wave', r), svg('circle', 'fd3-ring-line', r)] };
    });
    const el = html('div', 'fd3-callout', this.root);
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

  private at(rig: Rig, p: V3): [number, number] {
    return rig.see(p);
  }

  /** Whether the lifter's own body stands between the viewer and this point. */
  private hidden(rig: Rig, p: V3): boolean {
    const [x, y] = this.at(rig, p);
    const depth = p[0] * rig.toViewer.x + p[1] * rig.toViewer.y + p[2] * rig.toViewer.z;
    return this.discs.some(([bx, by, br, near]) => near > depth + 12 && Math.hypot(bx - x, by - y) < br * 0.85);
  }

  private line(rig: Rig, pts: V3[], close = false): string {
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = rig.see(pts[i]);
      d += `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`;
    }
    return close ? d + 'Z' : d;
  }

  /** Puts everything where the camera now sees it. `glide` (0–1) is how far labels move toward their new places this frame. */
  draw(rig: Rig, f: HudFrame, glide: number) {
    const { lift, info } = this;
    const bad = f.mode !== 'right';
    // the side of the lifter that's nearer, with some give so it doesn't flicker when they face you
    const z = rig.toViewer.z;
    if (Math.abs(z) > 0.1) this.near = z > 0 ? 'R' : 'L';
    const s = this.near;
    const [cx, cy] = this.at(rig, mix3(f.pose.hip, f.pose.neck, 0.5));

    const eye = rig.toViewer;
    this.discs = body(f.pose).map(([p, r]) => [...this.at(rig, p), r * rig.scaleAt(p), p[0] * eye.x + p[1] * eye.y + p[2] * eye.z]);

    /* the bar's path, and the line over the middle of the foot: only the camera moves them */
    const drawn = `${rig.moves}|${s}|${f.mode}`;
    if (drawn !== this.drawn) {
      this.drawn = drawn;
      const side = s === 'R' ? 1 : -1;
      const flip = (p: V3): V3 => [p[0], p[1], Math.abs(p[2]) * side];
      this.paths.right.forEach((el, i) => el.setAttribute('d', this.line(rig, info.path[i].map(flip))));
      const wrong = bad ? info.mistakes[f.mode]?.path : null;
      this.paths.wrong.forEach((el, i) => el.setAttribute('d', wrong ? this.line(rig, wrong[i].map(flip)) : ''));
      this.paths.g.classList.toggle('off', !!wrong);
      if (lift.plumb) {
        const top = this.at(rig, [lift.plumb.x, lift.plumb.top, 0]);
        const foot = this.at(rig, [lift.plumb.x, 0, 0]);
        const show = rig.now.pitch < 55;
        this.plumb.setAttribute('d', show ? `M${top.map(n1).join(' ')}L${foot.map(n1).join(' ')}` : '');
        this.plumbTag.setAttribute('x', String(n1(foot[0])));
        this.plumbTag.setAttribute('y', String(n1(foot[1] + 17)));
        this.plumbTag.style.display = show ? '' : 'none';
      }
    }
    const now = this.at(rig, lift.travel(f.pose, s));
    this.paths.dot.setAttribute('cx', String(n1(now[0])));
    this.paths.dot.setAttribute('cy', String(n1(now[1])));

    /* joint angles */
    this.arcs.forEach((a, i) => {
      const spec = lift.arcs[i];
      const t = a.tag;
      t.on = !bad || lift.faults[f.mode]?.arc === spec.id;
      a.g.style.display = t.on ? '' : 'none';
      if (!t.on) return;
      const [p, j, q] = spec.at(f.pose, s);
      const u = norm(sub(p, j));
      const w = norm(sub(q, j));
      const deg = angleAt(p, j, q);
      // the plane the joint bends in; a straight joint has none, so take one square to the limb
      let k = cross(u, w);
      if (Math.hypot(...k) < 0.02) k = cross(u, norm(add(rig.toViewer.toArray() as unknown as V3, [0, 0.01, 0])));
      const v = norm(cross(norm(k), u));
      const pts: V3[] = [];
      const steps = 16;
      for (let n = 0; n <= steps; n++) {
        const t = ((deg * Math.PI) / 180) * (n / steps);
        pts.push(add(j, add(mul(u, Math.cos(t) * spec.r), mul(v, Math.sin(t) * spec.r))));
      }
      a.arc.setAttribute('d', this.line(rig, pts));
      a.wedge.setAttribute('d', this.line(rig, [j, ...pts], true));
      a.arms.setAttribute('d', this.line(rig, [madd(j, u, spec.r * 1.35), j, madd(j, w, spec.r * 1.35)]));
      say(a.num, `${Math.round(deg)}°`);
      // its label starts from the arc's middle and leans to the open side of the joint
      const [mx, my] = this.at(rig, pts[steps / 2]);
      const [jx, jy] = this.at(rig, j);
      const [ox, oy] = this.at(rig, spec.tag(f.pose, s));
      const l = Math.hypot(ox - jx, oy - jy) || 1;
      t.ax = mx;
      t.ay = my;
      t.seek = { off: 12, dx: (ox - jx) / l, dy: (oy - jy) / l, pick: t.seek?.pick ?? -1 };
    });

    /* steps */
    this.badges.forEach((b, i) => {
      b.on = !bad;
      const [ax, ay] = this.at(rig, lift.marks[i](f.pose, info.low, info.high, s));
      b.ax = ax;
      b.ay = ay;
      // just off its landmark, away from the middle of the lifter
      const l = Math.hypot(ax - cx, ay - cy) || 1;
      b.x = ax + ((ax - cx) / l) * 15;
      b.y = ay + ((ay - cy) / l) * 15;
      const lit = i === f.lit;
      b.el.classList.toggle('on', lit);
      if (lit) b.el.setAttribute('aria-current', 'step');
      else b.el.removeAttribute('aria-current');
    });

    /* a mistake's rings and its callout */
    const fault = bad ? lift.faults[f.mode] : null;
    const at = fault ? fault.at(f.pose, s) : [];
    const good = fault ? fault.at(f.right, s) : [];
    let best = -1;
    let strong = 0;
    this.rings.forEach((r, i) => {
      // the far elbow or knee isn't ringed through the body in front of it
      const on = i < at.length && !(at.length > 1 && this.hidden(rig, at[i]));
      r.g.style.display = on ? '' : 'none';
      if (!on) return;
      const k = fault!.always ? 1 : Math.min(1, Math.max(0, (dist(at[i], good[i]) - 0.6) / 3));
      const [x, y] = this.at(rig, at[i]);
      const px = Math.max(11, (fault!.r ?? 9) * rig.scaleAt(at[i]));
      for (const c of r.c) {
        c.setAttribute('cx', String(n1(x)));
        c.setAttribute('cy', String(n1(y)));
        c.setAttribute('r', String(n1(px)));
      }
      r.g.style.opacity = String(n1(0.3 + 0.7 * k));
      r.g.classList.toggle('live', k > 0.35);
      strong = Math.max(strong, k);
      // the callout points at the nearer one
      const toward = dot(at[i], rig.toViewer.toArray() as unknown as V3);
      if (best < 0 || toward > dot(at[best], rig.toViewer.toArray() as unknown as V3) + 0.5) best = i;
    });
    const co = this.callout;
    co.on = !!fault;
    if (fault && best >= 0) {
      say(co.title, info.mistakes[f.mode].label);
      say(co.note, f.wrong);
      const none = f.wrong ? '' : 'none';
      if (co.note.style.display !== none) co.note.style.display = none;
      const [x, y] = this.at(rig, at[best]);
      const px = Math.max(11, (fault.r ?? 9) * rig.scaleAt(at[best]));
      const l = Math.hypot(x - cx, y - cy) || 1;
      co.ax = x;
      co.ay = y;
      co.seek = { off: px + 10, dx: (x - cx) / l, dy: Math.min(0, (y - cy) / l) - 0.3, pick: co.seek?.pick ?? -1 };
      this.ring = px;
    }

    this.place(glide, `${f.mode}|${f.lit}|${f.wrong.length}`);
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
      for (const [bx, by, br] of this.discs) {
        const gx = Math.max(0, Math.abs(bx - x) - t.w / 2);
        const gy = Math.max(0, Math.abs(by - y) - t.h / 2);
        const g2 = gx * gx + gy * gy;
        if (g2 < br * br) cost += 15 * (1 - Math.sqrt(g2) / br);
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
    for (const t of this.tags) if ((t.el.style.display === 'none') === t.on) t.el.style.display = t.on ? '' : 'none';
    this.measure(key);
    const on = this.tags.filter((t) => t.on);
    const placed = on.filter((t) => !t.seek);
    // looking for room is the slow part: while things move, ten times a second is plenty
    const look = glide === 1 || this.turn++ % 6 === 0;
    for (const t of on)
      if (t.seek) {
        this.findRoom(t, placed, look || !t.seen);
        placed.push(t);
      }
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
      if (to !== t.to) t.el.style.transform = t.to = to;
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
      t.line.style.display = far ? '' : 'none';
      if (!far) continue;
      t.line.setAttribute('x1', String(n1(t.ax + ((bx - t.ax) / l) * from)));
      t.line.setAttribute('y1', String(n1(t.ay + ((by - t.ay) / l) * from)));
      t.line.setAttribute('x2', String(n1(bx)));
      t.line.setAttribute('y2', String(n1(by)));
    }
  }

  dispose() {
    this.root.remove();
  }
}
