import { MathUtils, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import type { V3 } from '../math';

/**
 * The camera: it circles the lifter (yaw 0 is their right side, 90 their
 * front, as `orbit` in draw.ts), always far enough back to fit the whole rep,
 * and closer by `zoom`. It glides to where it's asked to go.
 */

export interface View {
  yaw: number;
  pitch: number;
  zoom: number;
}

const FOV = 24;
export const PITCH = [-3, 89] as const;
export const ZOOM = [0.8, 3.2] as const;
/** Nearer the camera than this nothing is ever drawn (see `near` in `aim`), cm. */
const CLOSE = 1;

/** The points that can ever be at the picture's edge: the farthest ones out in each of a few hundred directions. */
function outermost(all: Vector3[]): Vector3[] {
  const keep = new Set<Vector3>();
  const n = 240;
  const d = new Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * i + 1) / n;
    const r = Math.sqrt(1 - y * y);
    d.set(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r);
    let best = all[0];
    for (const p of all) if (p.dot(d) > best.dot(d)) best = p;
    keep.add(best);
  }
  return [...keep];
}

export class Rig {
  readonly camera = new PerspectiveCamera(FOV, 1, 20, 2400);
  readonly now: View;
  readonly want: View;
  /** from the lifter to the viewer */
  readonly toViewer = new Vector3();
  private readonly mid = new Vector3();
  private points: Vector3[];
  private readonly core: Vector3[];
  private readonly all: Vector3[];
  private w = 1;
  private h = 1;
  /** room kept clear at each edge for the overlay's labels, px */
  private edge = { x: 26, top: 30, bottom: 26 };
  private readonly R = new Vector3();
  private readonly U = new Vector3();
  private readonly at = new Vector3();

  constructor(
    /** what has to fit in the picture */
    core: V3[],
    /** what's left out on a narrow one */
    wide: V3[],
    readonly home: View,
  ) {
    this.now = { ...home };
    this.want = { ...home };
    this.core = outermost(core.map((p) => new Vector3(...p)));
    this.points = this.all = outermost([...this.core, ...wide.map((p) => new Vector3(...p))]);
    const lo = new Vector3(Infinity, Infinity, Infinity);
    const hi = lo.clone().negate();
    for (const p of this.points) {
      lo.min(p);
      hi.max(p);
    }
    this.mid.copy(lo).add(hi).multiplyScalar(0.5);
    this.radius = hi.sub(lo).length() / 2;
  }
  readonly radius: number;
  get middle() {
    return this.mid;
  }

  size(width: number, height: number) {
    const w = (this.w = Math.max(1, width));
    const h = (this.h = Math.max(1, height));
    this.edge = w < 460 ? { x: 14, top: 22, bottom: 20 } : { x: 26, top: 28, bottom: 26 };
    this.points = w / h > 1.15 ? this.all : this.core;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  turn(dx: number, dy: number) {
    this.want.yaw -= dx;
    this.want.pitch = MathUtils.clamp(this.want.pitch + dy, ...PITCH);
  }
  zoomBy(k: number) {
    this.want.zoom = MathUtils.clamp(this.want.zoom * k, ...ZOOM);
  }
  /** Goes to a set angle, the short way round. */
  go(to: Partial<View>, jump = false) {
    if (to.yaw !== undefined) this.want.yaw = this.now.yaw + ((((to.yaw - this.now.yaw) % 360) + 540) % 360) - 180;
    if (to.pitch !== undefined) this.want.pitch = MathUtils.clamp(to.pitch, ...PITCH);
    if (to.zoom !== undefined) this.want.zoom = MathUtils.clamp(to.zoom, ...ZOOM);
    if (jump) Object.assign(this.now, this.want);
  }

  /** Glides toward where it's wanted; true while still moving. */
  step(dt: number): boolean {
    const k = 1 - Math.exp(-dt * 11);
    let moving = false;
    for (const f of ['yaw', 'pitch', 'zoom'] as const) {
      const d = this.want[f] - this.now[f];
      if (Math.abs(d) < (f === 'zoom' ? 0.001 : 0.02)) this.now[f] = this.want[f];
      else {
        this.now[f] += d * k;
        moving = true;
      }
    }
    return moving;
  }

  /** counts the camera's moves, so what depends only on it is worked out once per move */
  moves = 0;
  private aimed = '';

  /** Puts the camera in its place for the current view. */
  aim() {
    const key = `${this.now.yaw}|${this.now.pitch}|${this.now.zoom}|${this.w}|${this.h}`;
    if (key === this.aimed) return;
    this.aimed = key;
    this.moves++;
    const y = this.now.yaw * MathUtils.DEG2RAD;
    const p = this.now.pitch * MathUtils.DEG2RAD;
    const D = this.toViewer.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
    this.R.set(Math.cos(y), 0, -Math.sin(y));
    this.U.crossVectors(D, this.R);
    const ty = Math.tan((FOV / 2) * MathUtils.DEG2RAD);
    const tx = ty * (this.w / this.h);
    // the edges the picture has to stay inside, as slopes from the middle (in a tiny picture they give way, or they'd meet and cross over)
    const inset = (px: number, of: number) => 1 - 2 * Math.min(px / of, 0.25);
    const l = -tx * inset(this.edge.x, this.w);
    const r = -l;
    const t = ty * inset(this.edge.top, this.h);
    const b = -ty * inset(this.edge.bottom, this.h);
    this.at.copy(this.mid);
    let far = 0;
    const v = new Vector3();
    for (let pass = 0; pass < 4; pass++) {
      // how far back every point asks the camera to be, then the picture is centred and asked again
      far = 60;
      for (const q of this.points) {
        v.copy(q).sub(this.at);
        const x = v.dot(this.R);
        const u = v.dot(this.U);
        const z = v.dot(D);
        far = Math.max(far, z + x / r, z + x / l, z + u / t, z + u / b);
      }
      let [x0, x1, u0, u1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const q of this.points) {
        v.copy(q).sub(this.at);
        const d = far - v.dot(D);
        x0 = Math.min(x0, v.dot(this.R) / d);
        x1 = Math.max(x1, v.dot(this.R) / d);
        u0 = Math.min(u0, v.dot(this.U) / d);
        u1 = Math.max(u1, v.dot(this.U) / d);
      }
      this.at.addScaledVector(this.R, ((x0 + x1) / 2) * far * 0.9).addScaledVector(this.U, ((u0 + u1) / 2 - (t + b) / 2) * far * 0.9);
    }
    far /= this.now.zoom;
    this.camera.position.copy(this.at).addScaledVector(D, far);
    this.camera.up.copy(this.U);
    this.camera.lookAt(this.at);
    this.camera.near = Math.max(5, far - this.radius * 3);
    this.camera.far = far + this.radius * 6 + 400;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.toClip.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
  }
  private readonly toClip = new Matrix4();

  /** Where a point shows in the picture, px. Zoomed right in, some are beside the camera or behind it: those go far off the picture on their own side, not mirrored back into it. */
  see(p: V3): [number, number] {
    const e = this.toClip.elements;
    const w = Math.max(CLOSE, e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15]);
    const x = (e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]) / w;
    const y = (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]) / w;
    return [((x + 1) / 2) * this.w, ((1 - y) / 2) * this.h];
  }

  /** How many pixels a centimetre is at a point. */
  scaleAt(p: V3): number {
    const c = this.camera.position;
    const d = Math.max(CLOSE, Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]));
    return this.h / (2 * Math.tan((FOV / 2) * MathUtils.DEG2RAD) * d);
  }
}

/**
 * Turning and zooming the stage by hand.
 *
 * On a touch screen the page keeps its scroll: until the stage is picked up,
 * only a sideways drag turns it, and an up-or-down swipe scrolls the page as
 * ever. Once it's been turned or tapped, it takes every direction and a pinch,
 * until a touch lands somewhere else or it's been left alone a while. With a
 * mouse, the wheel zooms only after a click or drag on the stage, until the
 * pointer leaves.
 */
export function handle(stage: HTMLElement, rig: Rig, o: { moved: () => void; held: (on: boolean) => void }): () => void {
  /** the fingers (or the mouse) that are down: where each is and came down, whether it's turning the stage, and whether it came down on a step's badge */
  const down = new Map<number, { x: number; y: number; x0: number; y0: number; turns: boolean; badge: boolean }>();
  let held = false;
  let timer = 0;
  let pinch = 0;
  const hold = (on: boolean) => {
    window.clearTimeout(timer);
    if (on) timer = window.setTimeout(() => hold(false), 9000);
    if (held === on) return;
    held = on;
    stage.style.touchAction = on ? 'none' : 'pan-y';
    o.held(on);
  };
  stage.style.touchAction = 'pan-y';
  const spread = () => {
    const [a, b] = [...down.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const lift = (id: number) => {
    pinch = 0;
    down.delete(id);
  };
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    // (a drag may start on a step's badge too: it's a press only if it stays put)
    const badge = !!(e.target as Element).closest('button');
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, turns: false, badge });
    if (held || (e.pointerType === 'mouse' && !badge)) hold(true);
    if (down.size === 2) pinch = spread();
  };
  const onMove = (e: PointerEvent) => {
    const was = down.get(e.pointerId);
    if (!was) return;
    if (!e.buttons) {
      // a mouse that let go where the page couldn't hear it, outside the window
      lift(e.pointerId);
      hold(false);
      return;
    }
    const dx = e.clientX - was.x;
    const dy = e.clientY - was.y;
    was.x = e.clientX;
    was.y = e.clientY;
    if (down.size === 2) {
      const d = spread();
      if (pinch > 0 && d > 0) rig.zoomBy(d / pinch);
      pinch = d;
      was.turns = true;
      hold(true);
      o.moved();
      return;
    }
    if (down.size > 2) return;
    if (!was.turns) {
      const [far, up] = [Math.abs(was.x - was.x0), Math.abs(was.y - was.y0)];
      if (far + up < 4) return; // not a drag yet
      // until it's picked up, a finger going more up or down than sideways is scrolling the page
      if (!held && e.pointerType !== 'mouse' && far <= up) return;
      was.turns = true;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {} // the pointer may already be gone
    }
    const k = 210 / Math.max(260, stage.clientWidth);
    rig.turn(dx * k, held ? dy * k * 0.75 : 0);
    hold(true);
    o.moved();
  };
  const onUp = (e: PointerEvent) => {
    const was = down.get(e.pointerId);
    if (!was) return;
    lift(e.pointerId);
    if (e.type === 'pointercancel') {
      // the browser took it, for the page's scroll or something of the phone's own
      if (!down.size) hold(false);
    } else if (!stage.contains(e.target as Node)) hold(false);
    // a tap picks it up, but not one on a badge, nor a swipe the page had nowhere left to scroll to
    else if (was.turns || (!was.badge && Math.hypot(e.clientX - was.x0, e.clientY - was.y0) < 10)) hold(true);
  };
  /** Something else has the pointer now, and its end won't be heard here. (What the finger came down on loses it to the stage at the start of every drag.) */
  const onLost = (e: PointerEvent) => {
    if (e.target === stage) lift(e.pointerId);
  };
  const onBlur = () => {
    down.clear();
    pinch = 0;
  };
  const onWheel = (e: WheelEvent) => {
    if (!held && !e.ctrlKey) return; // the page scrolls
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1);
    rig.zoomBy(Math.exp(-MathUtils.clamp(px, -120, 120) * (e.ctrlKey ? 0.01 : 0.0016)));
    if (held) hold(true);
    o.moved();
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !down.size) hold(false);
  };
  const outside = (e: PointerEvent) => {
    if (held && !stage.contains(e.target as Node)) hold(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== stage || e.ctrlKey || e.metaKey || e.altKey) return; // (Ctrl and + is the browser's own zoom)
    const by: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
    if (by[e.key]) rig.turn(...by[e.key]);
    else if (e.key === '+' || e.key === '=') rig.zoomBy(1.15);
    else if (e.key === '-') rig.zoomBy(1 / 1.15);
    else return;
    e.preventDefault();
    o.moved();
  };
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('lostpointercapture', onLost);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('keydown', onKey);
  // (a mouse may let go off the stage before it has gone far enough to be captured)
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  window.addEventListener('blur', onBlur);
  document.addEventListener('pointerdown', outside, true);
  return () => {
    window.clearTimeout(timer);
    stage.style.touchAction = '';
    stage.removeEventListener('pointerdown', onDown);
    stage.removeEventListener('pointermove', onMove);
    stage.removeEventListener('lostpointercapture', onLost);
    stage.removeEventListener('pointerleave', onLeave);
    stage.removeEventListener('wheel', onWheel);
    stage.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
    window.removeEventListener('blur', onBlur);
    document.removeEventListener('pointerdown', outside, true);
  };
}
