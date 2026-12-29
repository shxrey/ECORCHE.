import {
  BackSide,
  Bone,
  BufferAttribute,
  Color,
  CustomBlending,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SkinnedMesh,
  Skeleton,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Group,
  type IUniform,
} from 'three';
import type { Pose, Side } from '../body';
import { angleBetween, neg, sstep, sub } from '../math';
import type { MuscleUse } from '../muscles';
import type { Figure } from './mannequin';
import { BONE_COUNT, restBones, restPose, skinMatrices, type Grip } from './skeleton';
import type { Palette } from './palette';

/**
 * The lifter: the mannequin's skin in matte obsidian, its working muscles lit
 * from within, and the ghost that shows the right form over a mistake.
 */

/** Muscles a demo can light at once (two vec4 attributes). */
const LIT = 8;

/** The bones' matrices, straight from the pose (three.js's own bone tree isn't used). */
class PoseSkeleton extends Skeleton {
  constructor() {
    super(Array.from({ length: BONE_COUNT }, () => new Bone()));
    this.computeBoneTexture();
  }
  pose3d(P: Pose, grip: Grip) {
    skinMatrices(P, grip, this.boneMatrices as Float32Array);
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
  update() {} // the pose is already in
}

const skinned = (g: BufferGeometry, m: MeshStandardMaterial | ShaderMaterial, sk: Skeleton) => {
  const mesh = new SkinnedMesh(g, m);
  mesh.bind(sk, mesh.matrixWorld);
  mesh.frustumCulled = false;
  return mesh;
};

/** A number as GLSL writes it. */
const n1 = (v: number) => v.toFixed(1);

const GLSL_LIT = /* glsl */ `
  uniform vec3 uTone[${LIT}];
  uniform float uWork[${LIT}];
  uniform vec3 uRim;
  uniform vec3 uRimDir;
  uniform float uRimPower;
  varying vec4 vLitA;
  varying vec4 vLitB;
  varying float vCrease;
  varying float vFace;
  varying float vCheek;
  varying float vFlank;
  uniform float uFace;
  // inside a muscle (0.5 is its edge): a clean edge at any zoom, brighter toward its belly
  float inside(float v) {
    float w = max(fwidth(v) * 1.1, 0.02);
    return smoothstep(0.53 - w, 0.53 + w, v) * mix(0.66, 1.0, smoothstep(0.5, 0.86, v));
  }
`;

/**
 * With an arm overhead the skin from the ribs to the upper arm is drawn out in
 * a broad, nearly flat sheet, which seen edge-on would catch the rim light all
 * over. This is how much of a point is in that sheet (in the resting body),
 * by how far its arm is up.
 */
const GLSL_FLANK = (() => {
  const { waist, shoulder } = restPose();
  const [low, high, out] = [waist[1], shoulder.R[1], shoulder.R[2]];
  return `vFlank = (position.z > 0.0 ? uUp.x : uUp.y) * smoothstep(${n1(low - 8)}, ${n1(low + 6)}, position.y) * (1.0 - smoothstep(${n1(high - 5)}, ${n1(high + 1)}, position.y)) * smoothstep(${n1(out - 11)}, ${n1(out - 6)}, abs(position.z)) * (1.0 - smoothstep(${n1(out + 8)}, ${n1(out + 15)}, abs(position.z))) * smoothstep(0.2, 0.6, abs(normal.z));`;
})();
/** Straight up is 180°: past this, the skin at the ribs starts to stretch out flat; by this, it has. */
const UP = [135, 165] as const;

export class Lifter {
  readonly solid: SkinnedMesh;
  /** the ghost's glass, for equipment that has a ghost too */
  readonly glass: ShaderMaterial;
  private readonly material: MeshStandardMaterial;
  private readonly bones = new PoseSkeleton();
  private readonly ghostBones = new PoseSkeleton();
  private readonly ghost: SkinnedMesh;
  private readonly ghostDepth: SkinnedMesh;
  private readonly geometry: BufferGeometry;
  private readonly uniforms: Record<string, IUniform>;
  private readonly ghostUniforms: Record<string, IUniform>;
  private readonly halo: SkinnedMesh;
  private readonly haloUniforms: Record<string, IUniform> = { uHalo: { value: 0.5 }, uCover: { value: 0 } };
  /** where each bone sits at rest, to tell which parts a mistake moves */
  private readonly restAt = restBones().bones.map((b) => b.p.clone());
  private readonly tips = restBones().bones.map((b) => b.p.clone().add(new Vector3(0, -16, 0).applyQuaternion(b.q)));

  constructor(
    scene: Group,
    figure: Figure,
    private readonly muscles: readonly MuscleUse[],
  ) {
    this.geometry = figure.geometry;
    const count = figure.side.length;
    const lit = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
    muscles.slice(0, LIT).forEach((mu, i) => {
      const depth = figure.muscle(mu.m);
      const only = mu.side ? (mu.side === 'R' ? 1 : -1) : 0;
      const into = lit[i >> 2];
      for (let v = 0; v < count; v++) if (!only || figure.side[v] !== -only) into[4 * v + (i & 3)] = depth[v];
    });
    this.geometry.setAttribute('litA', new BufferAttribute(lit[0], 4, true));
    this.geometry.setAttribute('litB', new BufferAttribute(lit[1], 4, true));

    this.uniforms = {
      uTone: { value: Array.from({ length: LIT }, () => new Color()) },
      uWork: { value: new Array(LIT).fill(0) },
      uRim: { value: new Color() },
      uRimDir: { value: new Vector3(0, 0, 1) },
      uRimPower: { value: 1 },
      uGlow: { value: 1 },
      uFace: { value: 0.02 },
      uUp: { value: new Vector2() },
    };
    const m = new MeshStandardMaterial({ color: '#141713', roughness: 0.5, metalness: 0.12 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 litA;
          attribute vec4 litB;
          attribute float crease;
          varying vec4 vLitA;
          varying vec4 vLitB;
          varying float vCrease;
          varying float vFace;
          varying float vCheek;
          varying float vFlank;
          uniform vec2 uUp;`,
        )
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLitA = litA; vLitB = litB; vCrease = crease; vFace = smoothstep(${n1(restPose().neckTop[1] - 3)}, ${n1(restPose().neckTop[1] + 4)}, position.y) * smoothstep(-0.5, 0.4, normal.x);
${GLSL_FLANK}`)
        // the parts of the face in front of its outline, while it looks your way
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vCheek = vFace * smoothstep(0.06, 0.26, normal.x) * smoothstep(0.35, 0.8, dot(normalize(normalMatrix * (skinMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), normalize(-mvPosition.xyz)));`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_LIT}\nuniform float uGlow;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 tone = vec3(0.0);
          float work = 0.0;
          {
            vec4 a = vLitA, b = vLitB;
            float k;
            ${Array.from({ length: LIT }, (_, i) => `k = inside(${i < 4 ? 'a' : 'b'}[${i & 3}]) * uWork[${i}]; tone = mix(tone, uTone[${i}], k > work ? 1.0 : 0.0); work = max(work, k);`).join('\n            ')}
          }
          float open = mix(0.28, 1.0, vCrease);
          diffuseColor.rgb = mix(diffuseColor.rgb, tone * tone * 0.62, work) * mix(0.4, 1.0, vCrease);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor + 0.16 * (1.0 - vCrease), 0.42, work);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 V = normalize(vViewPosition);
            float facing = saturate(dot(normal, V));
            // the light comes from inside the muscle: fullest where it faces you, held back in the creases
            vec3 hot = mix(tone * tone * 0.7, tone, facing * facing);
            totalEmissiveRadiance += hot * work * uGlow * open * mix(0.3, 1.0, facing);
          }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
            vec3 V = normalize(vViewPosition);
            float edge = 1.0 - saturate(dot(normal, V));
            // a crisp line along the silhouette, stronger on the side the rim lights stand
            float line = smoothstep(0.52, 0.94, edge);
            float from = 0.34 + 0.66 * smoothstep(-0.35, 0.75, dot(normal, uRimDir));
            // the face has a gentle light of its own from where you stand: under the brow's shadow it would read as a mask
            float down = smoothstep(0.05, -0.55, normal.y);
            from *= (1.0 - 0.7 * vFace * down) * (1.0 - 0.85 * vCheek);
            float soft = 1.0 - edge;
            outgoingLight += uFace * vFace * soft * sqrt(soft);
            outgoingLight += mix(uRim * (1.0 - 0.86 * vFlank), tone * 1.1 + uRim * 0.12, min(1.0, work * 1.3)) * line * line * from * uRimPower * open;
          }
          #include <opaque_fragment>`,
        );
    };
    this.material = m;
    this.solid = skinned(this.geometry, m, this.bones);
    this.solid.castShadow = true;
    this.solid.receiveShadow = true;
    // its own, or three.js would rebuild one shared between skinned and plain meshes twice a frame
    this.solid.customDepthMaterial = new MeshDepthMaterial();
    scene.add(this.solid);

    /* the light the working muscles throw on the air round them: the far side of a shell just off
       the skin, so it shows only past the lifter's outline, fading to nothing at its own edge */
    this.halo = skinned(
      this.geometry,
      new ShaderMaterial({
        uniforms: Object.assign(this.haloUniforms, { uTone: this.uniforms.uTone, uWork: this.uniforms.uWork }),
        vertexShader: /* glsl */ `
          #include <common>
          #include <skinning_pars_vertex>
          attribute vec4 litA;
          attribute vec4 litB;
          uniform vec3 uTone[${LIT}];
          uniform float uWork[${LIT}];
          varying vec3 vTone;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            #include <beginnormal_vertex>
            #include <skinbase_vertex>
            #include <skinnormal_vertex>
            vec3 sum = vec3(0.0);
            float most = 0.0;
            for (int i = 0; i < ${LIT}; i++) {
              float k = smoothstep(0.2, 0.85, i < 4 ? litA[i] : litB[i - 4]) * uWork[i];
              sum += uTone[i] * k;
              most = max(most, k);
            }
            vTone = sum;
            vec3 transformed = position + normal * 7.0 * most;
            #include <skinning_vertex>
            #include <project_vertex>
            vN = normalMatrix * objectNormal;
            vV = -mvPosition.xyz;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uHalo;
          uniform float uCover;
          varying vec3 vTone;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float in_ = clamp(-dot(normalize(vN), normalize(vV)), 0.0, 1.0);
            float a = in_ * in_ * in_ * in_ * uHalo;
            // light only adds: over the page's own backdrop it needs a little of its own cover
            gl_FragColor = vec4(vTone * a, a * uCover);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
      this.bones,
    );
    this.halo.renderOrder = 5;
    scene.add(this.halo);

    /* the right form over a mistake: only the parts that differ, as glass */
    this.ghostUniforms = { uMoved: { value: new Float32Array(BONE_COUNT) }, uInk: { value: new Color() }, uShow: { value: 1 } };
    const vertexShader = /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float uMoved[${BONE_COUNT}];
      varying float vMoved;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vMoved = 1.0;
        #ifdef USE_SKINNING
        vMoved = skinWeight.x * uMoved[int(skinIndex.x)] + skinWeight.y * uMoved[int(skinIndex.y)] + skinWeight.z * uMoved[int(skinIndex.z)] + skinWeight.w * uMoved[int(skinIndex.w)];
        #endif
        vN = normalMatrix * objectNormal;
        vV = -mvPosition.xyz;
      }`;
    const glass = {
      uniforms: this.ghostUniforms,
      vertexShader,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform vec3 uInk;
        uniform float uShow;
        varying float vMoved;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float a = (0.13 + 0.62 * smoothstep(0.35, 0.95, edge)) * smoothstep(0.12, 0.7, vMoved) * uShow;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uInk, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    };
    const skin = new ShaderMaterial(glass);
    this.glass = new ShaderMaterial(glass);
    const depth = new ShaderMaterial({
      uniforms: this.ghostUniforms,
      vertexShader,
      fragmentShader: /* glsl */ `
        varying float vMoved;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          if (vMoved < 0.12) discard;
          gl_FragColor = vec4(0.0);
        }`,
      colorWrite: false,
    });
    // its nearest skin first, so the far side of a limb doesn't show through the near one
    this.ghostDepth = skinned(this.geometry, depth, this.ghostBones);
    this.ghost = skinned(this.geometry, skin, this.ghostBones);
    this.ghostDepth.renderOrder = 8;
    this.ghost.renderOrder = 9;
    this.ghost.visible = this.ghostDepth.visible = false;
    scene.add(this.ghostDepth, this.ghost);
  }

  paint(p: Palette) {
    this.material.color.set(p.body);
    this.material.roughness = p.bodyRough;
    this.muscles.slice(0, LIT).forEach((mu, i) => (this.uniforms.uTone.value as Color[])[i].set(p.tone(mu)));
    (this.uniforms.uRim.value as Color).set(p.rim);
    this.uniforms.uRimPower.value = p.rimPower;
    this.uniforms.uGlow.value = p.glow;
    this.uniforms.uFace.value = p.face;
    this.haloUniforms.uHalo.value = p.halo;
    this.haloUniforms.uCover.value = p.light ? 1 : 0;
    (this.ghostUniforms.uInk.value as Color).set(p.ghost);
  }

  /** The rim lights' direction, in the camera's own axes. */
  rimFrom(v: Vector3) {
    (this.uniforms.uRimDir.value as Vector3).copy(v);
  }

  /** Poses the lifter; `effort` (0–1) is how hard the muscles push at this moment. */
  pose(P: Pose, grip: Grip, effort: number) {
    this.bones.pose3d(P, grip);
    const up = (s: Side) => sstep(...UP, angleBetween(sub(P.arms[s].e, P.arms[s].s), neg(P.thorax.u)));
    (this.uniforms.uUp.value as Vector2).set(up('R'), up('L'));
    const w = this.uniforms.uWork.value as number[];
    this.muscles.slice(0, LIT).forEach((mu, i) => (w[i] = Math.min(1, (0.3 + 0.7 * mu.act) * effort)));
  }

  /** Shows the right form where `wrong` strays from it (null: no ghost). */
  shadow(right: Pose | null, grip: Grip) {
    this.ghost.visible = this.ghostDepth.visible = !!right;
    if (!right) return;
    this.ghostBones.pose3d(right, grip);
    const a = this.bones.boneMatrices as Float32Array;
    const b = this.ghostBones.boneMatrices as Float32Array;
    const moved = this.ghostUniforms.uMoved.value as Float32Array;
    const gap = (i: number, v: Vector3) => {
      let s = 0;
      for (let r = 0; r < 3; r++) {
        const at = i * 16 + r;
        s += ((a[at] - b[at]) * v.x + (a[at + 4] - b[at + 4]) * v.y + (a[at + 8] - b[at + 8]) * v.z + (a[at + 12] - b[at + 12])) ** 2;
      }
      return Math.sqrt(s);
    };
    for (let i = 0; i < BONE_COUNT; i++) {
      const far = Math.max(gap(i, this.restAt[i]), gap(i, this.tips[i]));
      const t = Math.min(1, Math.max(0, (far - 1.2) / 2.2));
      moved[i] = t * t * (3 - 2 * t);
    }
  }

  dispose() {
    this.geometry.dispose();
    for (const m of [this.solid, this.halo, this.ghost, this.ghostDepth] as Mesh[]) (m.material as MeshStandardMaterial).dispose();
    this.solid.customDepthMaterial?.dispose();
    this.glass.dispose();
    this.bones.dispose();
    this.ghostBones.dispose();
  }
}
