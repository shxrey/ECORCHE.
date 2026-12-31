import { PCFShadowMap } from 'three';
import type { Pose } from '../body';
import { phaseAt, progressOf, repLength, tempoOf, type Demo, type PhaseKind } from '../demo';
import { dist } from '../math';
import { Kit } from './gear';
import { Hud } from './hud';
import { Lifter } from './lifter';
import type { Equipment, Lift3D } from './lift';
import { loadLift } from './lifts';
import { loadFigure, warmFigure, type Figure } from './mannequin';
import { readPalette } from './palette';
import { HOME, overlayOf, presetsOf, rigOf, type Preset } from './plan';
import { handle, type Rig } from './rig';
import { inTheRound } from './settle';
import { Sharpness } from './sharpness';
import { openHands } from './skeleton';
import { Studio } from './studio';

/**
 * One form demo in live 3D: the lifter, the equipment, the camera and the
 * overlay, drawn from the demo's own poses. The player (FormDemo.tsx) keeps
 * the time and says what to show; this draws it, only when something changed,
 * and never while it's off the screen.
 */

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

export class Stage {
  readonly presets: Preset[];
  private readonly canvas: HTMLCanvasElement;
  private readonly studio: Studio;
  private readonly kit = new Kit();
  private readonly lifter: Lifter;
  private readonly rig: Rig;
  private readonly hud: Hud;
  private readonly gear: Equipment;
  private readonly ghost;
  /** how to take down each thing it has made, in the order it made them */
  private readonly undo: (() => void)[] = [];
  private state: StageState = { t: 0, mode: 'right', lit: -1, playing: false };
  private raf = 0;
  private last = 0;
  private ready = false;
  private seen = true;
  private gone = false;
  private readonly sharp = new Sharpness();
  /** a message to itself, which arrives once the browser is done with the frame */
  private readonly after = new MessageChannel();
  private began = 0;
  private worded = 0;
  private readonly still: boolean;
  private viewId: string | null = HOME;
  /** frames drawn, for tests and measuring */
  frames = 0;

  /** Sets one up, unless it's no longer wanted by the time the mannequin is ready. Fails when the browser can't draw it (no WebGL 2, or only a slow software one). */
  static async open(host: HTMLElement, demo: Demo, on: StageEvents, wanted: () => boolean, lift?: Lift3D): Promise<Stage | null> {
    if (!wanted()) return null;
    warmFigure();
    lift ??= await loadLift(demo.id);
    if (!wanted()) return null;
    const figure = await loadFigure(openHands(lift.grip));
    return wanted() ? new Stage(host, inTheRound(demo, lift), on, figure, lift) : null;
  }

  private constructor(
    private readonly host: HTMLElement,
    /** the demo as it plays here: its poses settled for 3D, which the player's readouts go by too */
    readonly demo: Demo,
    private readonly on: StageEvents,
    figure: Figure,
    private readonly lift: Lift3D,
  ) {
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

    // what's made from here on is taken down by `dispose`, also when something fails half-way
    this.undo.push(() => {
      // give the browser its WebGL slot back now, not when the page is collected
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
    try {
      const studio = (this.studio = new Studio(this.canvas, gl));
      this.undo.push(() => studio.dispose());
      studio.renderer.shadowMap.type = PCFShadowMap;
      this.undo.push(() => this.kit.dispose());
      const lifter = (this.lifter = new Lifter(studio.set, figure, lift.lit ? demo.muscles.map((m) => ({ ...m, side: lift.lit })) : demo.muscles));
      this.undo.push(() => lifter.dispose());
      const low = demo.pose(0, 'right', 'pause');
      this.gear = lift.build(this.kit, studio.set, low);
      this.ghost = lift.ghost?.(this.kit, studio.set, lifter.glass);
      if (this.ghost) {
        this.ghost.group.visible = false;
        this.ghost.group.traverse((o) => {
          o.castShadow = o.receiveShadow = false;
          o.renderOrder = 7;
        });
      }

      this.presets = presetsOf(demo, lift);
      this.rig = rigOf(demo, lift);
      studio.cover(this.rig.middle, this.rig.radius * 1.12);
      const hud = (this.hud = new Hud(host, lift, overlayOf(demo, lift), on.onStep));
      this.undo.push(() => hud.dispose());

      host.prepend(this.canvas);
      this.undo.push(() => this.canvas.remove());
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
      studio.renderer
        .compileAsync(studio.scene, this.rig.camera)
        .then(start, start)
        .catch(() => this.fail());
    } catch (e) {
      this.dispose();
      throw e;
    }
  }

  /** It can't go on: takes itself down, and the player draws it flat. */
  private fail() {
    if (this.gone) return;
    this.dispose();
    this.on.onLost();
  }

  private listen() {
    const { host } = this;
    const sized = new ResizeObserver(() => {
      this.resize();
      this.redraw();
    });
    sized.observe(host);
    const looked = new IntersectionObserver((all) => {
      this.seen = all[all.length - 1].isIntersecting; // (a busy page hears of several changes at once, oldest first)
      if (this.seen) this.redraw();
    });
    looked.observe(host);
    const themed = new MutationObserver(() => {
      this.paint();
      this.redraw();
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // Lost is lost: the flat drawing takes over, and opening the demo again starts afresh. So this comes before
    // three.js's own listener (and takes it down), which would ask the browser to bring the context back for nobody.
    const lost = () => this.fail();
    this.canvas.addEventListener('webglcontextlost', lost, true);
    this.undo.push(
      () => sized.disconnect(),
      () => looked.disconnect(),
      () => themed.disconnect(),
      () => this.canvas.removeEventListener('webglcontextlost', lost, true),
    );
    this.after.port1.onmessage = () => {
      this.sharp.worked(performance.now() - this.began);
    };
    this.undo.push(() => {
      this.after.port1.close();
      this.after.port2.close();
    });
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
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return; // hidden: it keeps its size for when it's back
    this.studio.renderer.setPixelRatio(this.sharp.fit(window.devicePixelRatio));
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
    if (this.last && this.sharp.frame(now - this.last)) this.studio.renderer.setPixelRatio(this.sharp.now);
    this.began = performance.now();
    this.after.port2.postMessage(0);
    const moving = this.frame(dt);
    // keep going while the camera glides or the rep plays; otherwise rest until something changes
    if (moving || this.state.playing) {
      this.last = now;
      this.raf = requestAnimationFrame(this.tick);
    } else this.last = 0;
  };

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
    return { geometries, textures, calls: this.studio.renderer.info.render.calls, triangles: this.studio.renderer.info.render.triangles, dpr: this.sharp.now };
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    cancelAnimationFrame(this.raf);
    while (this.undo.length) this.undo.pop()!();
    delete this.host.dataset.ready;
  }
}
