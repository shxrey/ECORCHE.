import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Palette } from './palette';

/**
 * The studio: a renderer over a clear canvas (the stage's backdrop is the
 * page's), three lights that keep their places round the camera so the
 * sculpture reads from every side, softboxes for the metal to reflect, and a
 * floor that takes the shadow and a faint grid.
 */

const box = (scene: Scene, geometry: BoxGeometry, at: [number, number, number], size: [number, number, number], power: number) => {
  const m = new Mesh(geometry, new MeshBasicMaterial({ color: new Color(power, power, power * 0.98) }));
  m.position.set(...at);
  m.scale.set(...size);
  scene.add(m);
};

/** What the metal reflects: a dark room with a few long softboxes. */
function softboxes(renderer: WebGLRenderer, light: boolean): WebGLRenderTarget {
  const room = new Scene();
  const g = new BoxGeometry(1, 1, 1);
  const wall = light ? 0.62 : 0.05;
  const shell = new Mesh(g, new MeshBasicMaterial({ color: new Color(wall, wall, wall * 0.96), side: BackSide }));
  shell.scale.set(20, 12, 20);
  room.add(shell);
  box(room, g, [0, 5.8, 0], [7, 0.1, 3], light ? 7 : 6);
  box(room, g, [-9, 2.4, 3], [0.1, 5, 2.2], light ? 5 : 4.4);
  box(room, g, [9, 2.8, -3], [0.1, 6, 1.6], light ? 6 : 5.2);
  box(room, g, [2, 2, 9.5], [5, 3, 0.1], light ? 2.6 : 1.1);
  box(room, g, [-3, 2.4, -9.5], [2, 6, 0.1], light ? 4 : 3.6);
  box(room, g, [0, -5.9, 0], [14, 0.1, 14], light ? 0.7 : 0.08);
  const pm = new PMREMGenerator(renderer);
  const target = pm.fromScene(room, 0.035);
  pm.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) (o.material as MeshBasicMaterial).dispose();
  });
  g.dispose();
  return target;
}

export class Studio {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly set = new Group();
  private readonly key = new DirectionalLight('#FFFFFF', 3);
  private readonly rimA = new DirectionalLight('#DCE8E2', 2);
  private readonly rimB = new DirectionalLight('#F1E6D6', 1);
  private readonly fill = new HemisphereLight('#FFFFFF', '#222222', 1);
  /** the floor, all in one: the shadow it takes over its grid and pool of light */
  private readonly shade = new ShadowMaterial({ depthWrite: false });
  private readonly grid = { uInk: { value: new Color() }, uPower: { value: 0.2 }, uPool: { value: new Color() }, uPoolPower: { value: 0 }, uMid: { value: new Vector3() } };
  private readonly plane = new PlaneGeometry(1, 1);
  private env: WebGLRenderTarget | null = null;
  private envLight: boolean | null = null;
  /** the rim lights' direction in the camera's axes, for the skin's own rim */
  readonly rimView = new Vector3(0.75, 0.45, -0.5).normalize();
  private readonly mid = new Vector3();

  constructor(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.scene.add(this.set, this.fill);
    for (const l of [this.key, this.rimA, this.rimB]) this.scene.add(l, l.target);
    const sh = this.key.shadow;
    this.key.castShadow = true;
    sh.mapSize.set(1024, 1024);
    sh.bias = -0.0012;
    sh.normalBias = 1.1;
    sh.radius = 5;

    this.shade.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.grid);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uInk;
          uniform vec3 uPool;
          uniform vec3 uMid;
          uniform float uPower;
          uniform float uPoolPower;
          varying vec3 vAt;
          float lines(vec2 p, float every, float wide) {
            vec2 q = p / every;
            vec2 w = fwidth(q);
            vec2 d = abs(fract(q - 0.5) - 0.5);
            vec2 l = 1.0 - smoothstep(wide * w * 0.5, wide * w * 0.5 + w, d);
            // lines too close together to tell apart fade out instead of shimmering
            l *= 1.0 - smoothstep(0.25, 0.6, w);
            return max(l.x, l.y);
          }`,
        )
        .replace(
          '#include <tonemapping_fragment>',
          `{
            float far = length(vAt.xz - uMid.xz);
            float fade = 1.0 - smoothstep(40.0, 210.0, far);
            float g = max(lines(vAt.xz, 100.0, 1.1), lines(vAt.xz, 25.0, 0.7) * 0.42) * uPower * fade * fade;
            float pool = (1.0 - smoothstep(0.0, 165.0, far)) * uPoolPower;
            float under = g + pool * (1.0 - g);
            vec3 c = mix(uPool, uInk, g / max(under, 1e-4));
            // the shadow lies over them
            float dark = gl_FragColor.a;
            float a = dark + under * (1.0 - dark);
            gl_FragColor = vec4(c * under * (1.0 - dark) / max(a, 1e-4), a);
          }`,
        );
    };
    const floor = new Mesh(this.plane, this.shade);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.setScalar(560);
    floor.receiveShadow = true;
    floor.renderOrder = -1;
    this.scene.add(floor);
  }

  paint(p: Palette) {
    if (this.envLight !== p.light) {
      this.env?.dispose();
      this.env = softboxes(this.renderer, p.light);
      this.envLight = p.light;
      this.scene.environment = this.env.texture;
    }
    this.scene.environmentIntensity = p.env;
    this.key.intensity = p.key;
    this.rimA.intensity = p.back;
    this.rimB.intensity = p.back * 0.55;
    this.fill.intensity = p.fill;
    this.fill.color.set(p.sky);
    this.fill.groundColor.set(p.ground);
    this.grid.uInk.value.set(p.grid);
    this.grid.uPower.value = p.gridPower;
    this.grid.uPool.value.set(p.light ? '#FFFFFF' : '#5A6152');
    this.grid.uPoolPower.value = p.light ? 0.55 : 0.2;
    this.shade.opacity = p.shadow;
  }

  /** The part of the floor and air the shadow has to cover. */
  cover(mid: Vector3, radius: number) {
    this.mid.copy(mid);
    this.grid.uMid.value.copy(mid);
    const c = this.key.shadow.camera;
    c.left = c.bottom = -radius;
    c.right = c.top = radius;
    c.near = 20;
    c.far = 900;
    c.updateProjectionMatrix();
  }

  /** The lights go round with the camera, so the sculpture is lit the same from every side. */
  light(yaw: number) {
    const at = (deg: number, up: number, far: number, l: DirectionalLight) => {
      const a = yaw + (deg * Math.PI) / 180;
      l.position.set(Math.sin(a) * far, up, Math.cos(a) * far).add(this.mid);
      l.target.position.copy(this.mid);
    };
    at(-38, 330, 190, this.key);
    at(142, 170, 260, this.rimA);
    at(-128, 120, 260, this.rimB);
  }

  dispose() {
    this.env?.dispose();
    this.plane.dispose();
    this.shade.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
    // give the browser its WebGL slot back now, not when the page is collected
    this.renderer.forceContextLoss();
  }
}
