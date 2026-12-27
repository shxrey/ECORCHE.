import { PCFShadowMap } from 'three';
import type { Pose } from '../body';
import { phaseAt, progressOf, repLength, tempoOf, type Demo, type PhaseKind } from '../demo';
import { DEG, dist, type V3 } from '../math';
import type { Cam } from '../draw';
import { Kit } from './gear';
import { Hud, type HudInfo } from './hud';
import { Lifter } from './lifter';
import { arcAngle, LIFTS, type Equipment } from './lifts';
import { loadFigure, type Figure } from './mannequin';
import { readPalette } from './palette';
import { handle, Rig } from './rig';
import { Studio } from './studio';

/**
 * One form demo in live 3D: the lifter, the equipment, the camera and the
 * overlay, drawn from the demo's own poses. The player (FormDemo.tsx) keeps
 * the time and says what to show; this draws it, only when something changed,
 * and never while it's off the screen.
 */

export interface Preset {
  id: string;
  label: string;
}

export interface StageState {
  /** seconds into the rep */
  t: number;
  mode: string;
  /** the lit step, -1 for none */
  lit: number;
  playing: boolean;
}

export interface StageEvents {
  onStep: (i: number) => void;
  /** the set angle now showing, or null after a turn by hand */
  onView: (id: string | null) => void;
  /** it's being turned by hand (the page stops scrolling under the finger) */
  onHeld: (on: boolean) => void;
  /** the 3D stopped working: draw it flat instead */
  onLost: () => void;
}

const GLOW: Record<PhaseKind, number> = { conc: 1, ecc: 0.8, pause: 0.7, top: 0.55 };
const HOME = 'reset';

/** How hard the muscles push at a moment, easing from one phase's level to the next. */
function effortAt(t: number, demo: Demo, mode: string): number {
  const tempo = tempoOf(demo, mode);
  const ph = phaseAt(t, tempo);
  let before = ph.i;
  do before = (before + tempo.length - 1) % tempo.length;
  while (tempo[before][1] === 0 && before !== ph.i);
  const u = Math.min(1, (ph.u * ph.d) / 0.22);
  return GLOW[tempo[before][0]] + (GLOW[ph.k] - GLOW[tempo[before][0]]) * u * u * (3 - 2 * u);
}

/** The camera angle of one of the demo's own views. */
function angleOf(cam: Cam): { yaw: number; pitch: number } {
  const pitch = Math.asin(Math.max(-1, Math.min(1, cam.D[1]))) / DEG;
  // straight down has no bearing of its own: the bottom of the picture is where the viewer stands
  const from = Math.abs(cam.D[1]) > 0.95 ? [-cam.U[0], -cam.U[2]] : [cam.D[0], cam.D[2]];
  return { yaw: Math.atan2(from[0], from[1]) / DEG, pitch: Math.min(pitch, 86) };
}

/** Points round the lifter's joints through the rep: what the camera keeps in the picture. */
function outline(poses: Pose[]): V3[] {
  const at: V3[] = [];
  const round = (p: V3, by: number) => {
    for (const k of [-by, by]) at.push([p[0] + k, p[1], p[2]], [p[0], Math.max(0, p[1] + k), p[2]], [p[0], p[1], p[2] + k]);
  };
  for (const P of poses) {
    round(P.head, 13);
    round(P.hip, 14);
    for (const s of ['R', 'L'] as const) {
      round(P.arms[s].h, 6);
      round(P.arms[s].e, 6);
      round(P.legs[s].knee, 8);
      round(P.legs[s].ball, 9);
      round(P.legs[s].heel, 5);
    }
  }
  return at;
}

const SHORT: Record<string, string> = { 'From above': 'Top' };

export class Stage {
  readonly presets: (Preset & { yaw: number; pitch: number })[];
  private readonly canvas: HTMLCanvasElement;
  private readonly studio: Studio;
  private readonly kit = new Kit();
  private readonly lifter: Lifter;
  private readonly rig: Rig;
  private readonly hud: Hud;
  private readonly gear: Equipment;
  private readonly ghost;
  private readonly lift;
  private readonly undo: (() => void)[] = [];
  private state: StageState = { t: 0, mode: 'right', lit: -1, playing: false };
  private raf = 0;
  private last = 0;
  private ready = false;
  private seen = true;
  private gone = false;
  private dpr = 1;
  private readonly slow = { n: 0, ms: 0, busy: 0 };
  /** a message to itself, which arrives once the browser is done with the frame */
  private readonly after = new MessageChannel();
  private began = 0;
  private worded = 0;
  private readonly still: boolean;
  private viewId: string | null = HOME;
  /** frames drawn, for tests and measuring */
  frames = 0;

  /** Sets one up, unless it's no longer wanted by the time the mannequin is ready. Fails when the browser can't draw it (no WebGL 2, or only a slow software one). */
  static async open(host: HTMLElement, demo: Demo, on: StageEvents, wanted: () => boolean): Promise<Stage | null> {
    const figure = await loadFigure();
    return wanted() ? new Stage(host, demo, on, figure) : null;
  }

  private constructor(
    private readonly host: HTMLElement,
    private readonly demo: Demo,
    private readonly on: StageEvents,
    figure: Figure,
  ) {
    const lift = LIFTS[demo.id];
    if (!lift) throw new Error(`no 3D set for ${demo.id}`);
    this.lift = lift;
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fd3-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    // asked for here, not by three.js, which would log an error when there's none
    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) throw new Error('no WebGL 2');

    this.studio = new Studio(this.canvas, gl);
    this.studio.renderer.shadowMap.type = PCFShadowMap;
    this.lifter = new Lifter(this.studio.set, figure, demo.muscles);
    const low = demo.pose(0, 'right', 'pause');
    const high = demo.pose(1, 'right', 'top');
    this.gear = lift.build(this.kit, this.studio.set, low);
    this.ghost = lift.ghost?.(this.kit, this.studio.set, this.lifter.glass);
    if (this.ghost) {
      this.ghost.group.visible = false;
      this.ghost.group.traverse((o) => {
        o.castShadow = o.receiveShadow = false;
        o.renderOrder = 7;
      });
    }

    this.presets = [
      ...demo.views.map((v) => ({ id: v.id, label: SHORT[v.label] ?? v.label, ...angleOf(v.cam) })),
      ...(lift.more ?? []),
      { id: HOME, label: 'Reset', ...lift.open },
    ];
    this.rig = new Rig([...outline([low, demo.pose(0.5, 'right', 'ecc'), high]), ...(lift.frame ?? [])], lift.wide ?? [], { ...lift.open, zoom: 1 });
    this.studio.cover(this.rig.middle, this.rig.radius * 1.12);
    this.hud = new Hud(host, lift, this.overlayInfo(low, high), on.onStep);

    host.prepend(this.canvas);
    this.paint();
    this.undo.push(
      handle(host, this.rig, {
        moved: () => {
          this.faced = false;
          this.setView(null);
          this.redraw();
        },
        held: on.onHeld,
      }),
    );
    this.listen();
    this.resize();
    this.pose();
    this.rig.aim();
    // shaders compile in the background; the first frame waits for them
    const start = () => {
      if (this.gone) return;
      this.ready = true;
      this.frame(0);
      host.dataset.ready = 'true';
      this.redraw();
    };
    this.studio.renderer.compileAsync(this.studio.scene, this.rig.camera).then(start, start);
  }

  private overlayInfo(low: Pose, high: Pose): HudInfo {
    const { demo, lift } = this;
    const N = 10;
    const way = (mode: string): V3[][] =>
      (['ecc', 'conc'] as const).map((k) => Array.from({ length: N + 1 }, (_, i) => lift.travel(demo.pose(k === 'ecc' ? 1 - i / N : i / N, mode, k), 'R')));
    const same = (a: V3[], b: V3[], by: number) => a.every((p) => b.some((q) => dist(p, q) < by));
    const down = way('right');
    // most bars come back the way they went: one line then, two when they don't
    const path = same(down[1], down[0], 2) ? [down[0]] : down;
    return {
      steps: demo.steps,
      ranges: lift.arcs.map((a) => [arcAngle(a, low, 'R'), arcAngle(a, high, 'R')]),
      path,
      mistakes: Object.fromEntries(
        demo.mistakes.map((m) => {
          const w = way(m.id).slice(0, path.length);
          return [m.id, { label: m.label, path: w.every((l, i) => same(l, path[i], 2.2)) && w.every((l, i) => same(path[i], l, 2.2)) ? null : w }];
        }),
      ),
      low,
      high,
    };
  }

  private listen() {
    const { host } = this;
    const sized = new ResizeObserver(() => {
      this.resize();
      this.redraw();
    });
    sized.observe(host);
    const looked = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      if (this.seen) this.redraw();
    });
    looked.observe(host);
    const themed = new MutationObserver(() => {
      this.paint();
      this.redraw();
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const lost = (e: Event) => {
      e.preventDefault();
      if (!this.gone) this.on.onLost();
    };
    this.canvas.addEventListener('webglcontextlost', lost);
    this.undo.push(
      () => sized.disconnect(),
      () => looked.disconnect(),
      () => themed.disconnect(),
      () => this.canvas.removeEventListener('webglcontextlost', lost),
    );
    this.after.port1.onmessage = () => {
      this.slow.busy += performance.now() - this.began;
    };
    this.undo.push(() => this.after.port1.close());
    void document.fonts?.ready.then(() => {
      if (this.gone) return;
      this.hud.remeasure();
      this.redraw();
    });
  }

  private paint() {
    const p = readPalette(this.host);
    this.studio.paint(p);
    this.lifter.paint(p);
    this.kit.paint(p);
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.dpr = Math.min(this.dpr === 1 ? 2 : this.dpr, window.devicePixelRatio || 1, 2);
    this.studio.renderer.setPixelRatio(this.dpr);
    this.studio.renderer.setSize(w, h, false);
    this.rig.size(w, h);
    this.hud.size(w, h);
  }

  /** What the player wants shown; drawn on the next frame. */
  show(s: StageState) {
    if (s.mode !== this.state.mode) this.face(s.mode);
    this.state = s;
    this.fresh = true;
    this.redraw();
  }
  private fresh = true;

  /** Turns to where a mistake shows best, and back after it; never once the lifter has been turned by hand. */
  private face(mode: string) {
    if (this.viewId !== HOME && !this.faced) return;
    const best = this.lift.faults[mode]?.view;
    if (!best && !this.faced) return;
    this.rig.go(best ?? this.lift.open, this.still);
    this.faced = !!best;
  }
  private faced = false;

  /** Turns to one of the set angles. */
  look(id: string) {
    this.faced = false;
    const p = this.presets.find((x) => x.id === id);
    if (!p) return;
    this.rig.go({ yaw: p.yaw, pitch: p.pitch, zoom: 1 }, this.still);
    this.setView(id);
    this.redraw();
  }

  private setView(id: string | null) {
    if (this.viewId === id) return;
    this.viewId = id;
    this.on.onView(id);
  }

  private redraw() {
    if (this.raf || !this.ready || this.gone || !this.seen) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.raf = 0;
    if (this.gone || !this.seen) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    if (this.last) this.pace(now - this.last);
    this.began = performance.now();
    this.after.port2.postMessage(0);
    const moving = this.frame(dt);
    // keep going while the camera glides or the rep plays; otherwise rest until something changes
    if (moving || this.state.playing) {
      this.last = now;
      this.raf = requestAnimationFrame(this.tick);
    } else this.last = 0;
  };

  /** A graphics chip that can't keep up gets fewer pixels, a step at a time. */
  private pace(ms: number) {
    const s = this.slow;
    if (ms > 250) return; // the tab was away
    s.ms += ms;
    if (++s.n < 45) return;
    const mean = s.ms / s.n;
    const busy = s.busy / s.n;
    s.n = s.ms = s.busy = 0;
    // (when it's the processor that's behind, fewer pixels would only blur the picture)
    if (mean < 21.5 || busy > 10 || this.dpr <= 1) return;
    this.dpr = Math.max(1, this.dpr * 0.8);
    this.studio.renderer.setPixelRatio(this.dpr);
  }

  private now!: { pose: Pose; right: Pose; wrong: string };

  private pose() {
    const { demo, state } = this;
    const ph = phaseAt(state.t, tempoOf(demo, state.mode));
    const pose = demo.pose(progressOf(ph), state.mode, ph.k);
    const bad = state.mode !== 'right';
    const rph = phaseAt(state.t, tempoOf(demo, 'right'));
    const right = bad ? demo.pose(progressOf(rph), 'right', rph.k) : pose;
    this.lifter.pose(pose, this.lift.grip, this.still ? 0.85 : effortAt(state.t, demo, state.mode));
    this.gear.update(pose);
    this.lifter.shadow(bad ? right : null, this.lift.grip);
    if (this.ghost) {
      this.ghost.group.visible = bad && dist(this.lift.travel(pose, 'R'), this.lift.travel(right, 'R')) > 1.6;
      if (this.ghost.group.visible) this.ghost.update(right);
    }
    let wrong = '';
    for (const r of bad ? (demo.readouts ?? []) : []) {
      const v = r.value(pose);
      const h = r.hint?.(v, state.mode);
      if (!h || typeof h === 'string' || !h.bad) continue;
      wrong = `${r.show ? r.show(v) : `${Math.round(v)}°`} · ${h.text}`;
      break;
    }
    this.now = { pose, right, wrong };
  }

  /** Draws one frame; true while the camera is still on its way. */
  private frame(dt: number): boolean {
    const moving = this.rig.step(dt);
    if (this.fresh) this.pose();
    this.fresh = false;
    this.rig.aim();
    this.studio.light((this.rig.now.yaw * Math.PI) / 180);
    this.lifter.rimFrom(this.studio.rimView);
    this.kit.see(this.rig.toViewer);
    this.studio.renderer.render(this.studio.scene, this.rig.camera);
    // labels glide while things move and are simply there when they don't
    const live = this.state.playing || moving;
    const glide = live ? 1 - Math.exp(-dt * 16) : 1;
    const t = performance.now();
    const words = !live || t - this.worded > 85;
    if (words) this.worded = t;
    this.hud.draw(this.rig, { ...this.now, mode: this.state.mode, lit: this.state.lit }, this.still ? 1 : glide, words);
    this.frames++;
    return moving;
  }

  /** One rep's length, for whoever wants to loop it. */
  get seconds() {
    return repLength(tempoOf(this.demo, this.state.mode));
  }

  /** What the graphics card is holding, for the tests. */
  get held() {
    const { geometries, textures } = this.studio.renderer.info.memory;
    return { geometries, textures, calls: this.studio.renderer.info.render.calls, triangles: this.studio.renderer.info.render.triangles, dpr: this.dpr };
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    cancelAnimationFrame(this.raf);
    for (const f of this.undo) f();
    this.hud.dispose();
    this.lifter.dispose();
    this.kit.dispose();
    this.studio.dispose();
    this.canvas.remove();
    delete this.host.dataset.ready;
  }
}
