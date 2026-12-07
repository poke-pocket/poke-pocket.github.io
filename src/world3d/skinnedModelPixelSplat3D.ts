import * as THREE from 'three';
import { tagSceneCategory3D } from './pixelStylePipeline3D';
import { VoxelGrid3D, linearizeVoxelPalette } from './voxelMesher3D';
import { GLOBAL_FLORA_WEATHER_UNIFORMS } from './weatherFloraMaterial3D';

/**
 * Reusable 3D Real-Model Pixelization, Skeletal Point-Cloud Splat & Live Voxelizer Engine:
 * Takes ANY real Three.js `.glb / .gltf` character, Pokémon, or NPC (`SkinnedMesh`, `MorphTarget`, or static `Mesh`)
 * and renders it through 3 distinct stylized algorithms:
 *  1. `applySteppedToonPixelStyle3D`: 3-band crisp cel-shading + Art-Pixel outline pass + discrete 8–12fps animation.
 *  2. `createDynamicModelPixelSplats3D`: Real-time deforming GPU-instanced organic fur/feather/armor point-cloud splats
 *     sampled directly from the animated mesh surface & UV textures, with continuous camera-distance LOD (finer up close!)
 *     and subtle live wind flutter!
 *  3. `voxelizeModel3D`: Samples any 3D `.glb` pose straight into our greedy `VoxelGrid3D` voxel mesh!
 */

export type ModelSplatSurfaceStyle = 'fur' | 'feather' | 'pixel_cube' | 'smooth_cel';

interface SampledSurfacePoint {
  meshIdx: number;
  i0: number;
  i1: number;
  i2: number;
  b0: number;
  b1: number;
  b2: number;
  r: number;
  g: number;
  b: number;
  baseDiam: number;
  swayWeight: number;
  shapeSeed: number;
}

interface CachedTexturePixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  flipY: boolean;
}

const texturePixelCache = new WeakMap<THREE.Texture, CachedTexturePixels | null>();

function getTexturePixels(tex: THREE.Texture | null | undefined): CachedTexturePixels | null {
  if (!tex || typeof document === 'undefined') return null;
  if (texturePixelCache.has(tex)) return texturePixelCache.get(tex) ?? null;
  const img = tex.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | { width?: number; height?: number }
    | undefined;
  if (!img || !img.width || !img.height) {
    texturePixelCache.set(tex, null);
    return null;
  }
  try {
    const w = Math.min(256, Math.max(1, img.width));
    const h = Math.min(256, Math.max(1, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      texturePixelCache.set(tex, null);
      return null;
    }
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const cached: CachedTexturePixels = {
      width: w,
      height: h,
      data: imgData.data,
      flipY: tex.flipY !== false,
    };
    texturePixelCache.set(tex, cached);
    return cached;
  } catch {
    texturePixelCache.set(tex, null);
    return null;
  }
}

function sampleTextureRGB(
  cached: CachedTexturePixels,
  u: number,
  v: number,
  out: THREE.Color,
): void {
  const wu = ((u % 1) + 1) % 1;
  const wv = ((v % 1) + 1) % 1;
  const px = Math.min(cached.width - 1, Math.floor(wu * cached.width));
  const py = Math.min(
    cached.height - 1,
    Math.floor((cached.flipY ? 1 - wv : wv) * cached.height),
  );
  const off = (py * cached.width + px) * 4;
  out.setRGB(
    cached.data[off] / 255,
    cached.data[off + 1] / 255,
    cached.data[off + 2] / 255,
    THREE.SRGBColorSpace,
  );
}

let cachedToonGradient3: THREE.DataTexture | null = null;
function getSteppedToonGradient3(): THREE.DataTexture {
  if (cachedToonGradient3) return cachedToonGradient3;
  // Crisp luminous 3-band anime/Nintendo cel-shading ramp (bright cool shadow -> vivid midtone -> sunlit highlight)
  const data = new Uint8Array([
    154, 154, 154, 255,
    214, 214, 214, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient3 = tex;
  return tex;
}

/**
 * Computes an accurate world-space bounding box from actual active-pose vertices
 * (`mesh.getVertexPosition`), avoiding over-inflated boxes from unweighted `morphAttributes`
 * (such as flying birds whose wing morph targets span 3-4× body height).
 */
export function computeActualWorldBounds3D(modelRoot: THREE.Object3D): THREE.Box3 {
  modelRoot.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  modelRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isCartoonOutline) return;
    const pos = obj.geometry?.attributes?.position;
    if (!pos || pos.count === 0) return;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      (obj as THREE.SkinnedMesh).skeleton.update();
    }
    for (let i = 0; i < pos.count; i++) {
      obj.getVertexPosition(i, v).applyMatrix4(obj.matrixWorld);
      if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
        box.expandByPoint(v);
      }
    }
  });
  return box.isEmpty() ? new THREE.Box3().setFromObject(modelRoot) : box;
}

export interface CartoonToonStyleOptions {
  /** 0 = standard 3-step toon, 1 = vibrant Nintendo/anime cel + Fresnel rim + crisp ink outline (default 1) */
  cartoonStrength?: number;
  /** World-space inverted-hull ink outline thickness in meters (0 disables outline; default 0.018) */
  outlineThickness?: number;
  /** Warm dark-plum ink color for inverted-hull anime outline (default 0x1e1529) */
  outlineColor?: number;
}

/**
 * Route 1 — Converts any loaded `.glb` or procedural 3D character/creature/NPC into a vibrant
 * anime/Nintendo cel-shaded 3D pixel mesh with Fresnel rim light, warm/cool cel ramp, and
 * optional bone/morph-locked inverted-hull dark-ink outline!
 */
export function applySteppedToonPixelStyle3D(
  root: THREE.Object3D,
  category: 'buildings' | 'flora' | 'characters' = 'buildings',
  opts?: CartoonToonStyleOptions,
): void {
  const gradMap = getSteppedToonGradient3();
  const cartoonStrength = opts?.cartoonStrength ?? 1.0;
  const outlineThickness = opts?.outlineThickness ?? (cartoonStrength > 0.05 ? 0.018 : 0);
  const outlineColorHex = opts?.outlineColor ?? 0x1e1529;

  const convertMat = (
    orig: THREE.Material,
    hasVertexColors: boolean,
  ): THREE.Material => {
    const src = orig as THREE.MeshStandardMaterial;
    const clonedMap = src.map ? src.map.clone() : null;
    if (clonedMap) {
      clonedMap.minFilter = THREE.NearestFilter;
      clonedMap.magFilter = THREE.NearestFilter;
      clonedMap.generateMipmaps = false;
      clonedMap.needsUpdate = true;
    }
    const baseColor = src.color ? src.color.clone() : new THREE.Color(0xffffff);
    if (cartoonStrength > 0.05 && !clonedMap) {
      const hsl = { h: 0, s: 0, l: 0 };
      baseColor.getHSL(hsl);
      if (hsl.s > 0.06 && hsl.l > 0.06 && hsl.l < 0.94) {
        baseColor.setHSL(
          hsl.h,
          Math.min(1, hsl.s * (1 + 0.22 * cartoonStrength)),
          Math.min(0.88, hsl.l + 0.035 * cartoonStrength),
        );
      }
    }
    const mat = new THREE.MeshToonMaterial({
      name: src.name,
      color: baseColor,
      map: clonedMap,
      vertexColors: Boolean(src.vertexColors || hasVertexColors),
      gradientMap: gradMap,
      transparent: Boolean(src.transparent),
      opacity: typeof src.opacity === 'number' ? src.opacity : 1,
      alphaTest: src.alphaTest ?? 0,
      side: src.side ?? THREE.FrontSide,
    });
    if (src.emissive && src.emissiveIntensity && src.emissiveIntensity > 0) {
      mat.emissive = src.emissive.clone();
      mat.emissiveIntensity = src.emissiveIntensity * 0.72;
    }
    if (cartoonStrength > 0.01) {
      mat.userData.uCartoonStrength = { value: cartoonStrength };
      mat.customProgramCacheKey = () => 'pixel-cartoon-toon-v1';
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uCartoonStrength = mat.userData.uCartoonStrength;
        shader.fragmentShader =
          'uniform float uCartoonStrength;\n' +
          shader.fragmentShader.replace(
            '#include <dithering_fragment>',
            `if (uCartoonStrength > 0.01) {
              vec3 cCol = gl_FragColor.rgb;
              float cLum = dot(cCol, vec3(0.299, 0.587, 0.114));
              cCol = mix(vec3(cLum), cCol, 1.0 + 0.24 * uCartoonStrength);
              vec3 celTint = mix(vec3(0.92, 0.90, 1.08), vec3(1.04, 1.02, 0.96), smoothstep(0.18, 0.68, cLum));
              cCol *= mix(vec3(1.0), celTint, uCartoonStrength);
              vec3 rimViewDir = normalize(vViewPosition);
              float rim = pow(clamp(1.0 - abs(dot(normalize(normal), rimViewDir)), 0.0, 1.0), 2.35);
              float rimStep = smoothstep(0.32, 0.56, rim) * smoothstep(-0.22, 0.55, normal.y + 0.35);
              cCol += vec3(1.0, 0.96, 0.85) * (0.28 * uCartoonStrength * rimStep);
              gl_FragColor.rgb = cCol;
            }
            #include <dithering_fragment>`,
          );
      };
    }
    return mat;
  };

  let sharedOutlineMat: THREE.MeshLambertMaterial | null = null;
  if (outlineThickness > 0.001) {
    sharedOutlineMat = new THREE.MeshLambertMaterial({
      color: 0x000000,
      emissive: new THREE.Color(outlineColorHex),
      emissiveIntensity: 1.0,
      side: THREE.BackSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    sharedOutlineMat.userData.uOutlineThickness = { value: outlineThickness };
    sharedOutlineMat.customProgramCacheKey = () => 'pixel-cartoon-outline-v1';
    sharedOutlineMat.onBeforeCompile = (shader) => {
      shader.uniforms.uOutlineThickness = sharedOutlineMat!.userData.uOutlineThickness;
      shader.vertexShader =
        'uniform float uOutlineThickness;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec3 outlineViewN = normalize(transformedNormal);
          mvPosition.xyz += outlineViewN * uOutlineThickness;
          gl_Position = projectionMatrix * mvPosition;`,
        );
    };
  }

  const meshesToProcess: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.isCartoonOutline) {
      meshesToProcess.push(obj);
    }
  });

  for (const obj of meshesToProcess) {
    obj.castShadow = true;
    obj.receiveShadow = true;
    const hadNormals = Boolean(obj.geometry?.attributes?.normal);
    const hasVertexColors = Boolean(obj.geometry?.attributes?.color);
    if (!hadNormals && obj.geometry) {
      // Clone shared geometry before computing vertex normals so native-3D siblings stay untouched
      obj.geometry = obj.geometry.clone();
      obj.geometry.computeVertexNormals();
    }
    const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const hasFacialOrAlphaMat = origMats.some((m) => {
      const std = m as THREE.MeshStandardMaterial | undefined;
      if (!std) return false;
      if (std.transparent || (std.alphaTest ?? 0) > 0.05) return true;
      return /eye|brow|lash|mouth|highlight|extra/i.test(`${std.name || ''} ${obj.name || ''}`);
    });
    const skipOutline =
      !sharedOutlineMat ||
      Boolean(obj.userData.noCartoonOutline) ||
      hasFacialOrAlphaMat;

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => convertMat(m, hasVertexColors));
    } else if (obj.material) {
      obj.material = convertMat(obj.material, hasVertexColors);
    }
    tagSceneCategory3D(obj, category);

    if (!skipOutline && sharedOutlineMat && obj.parent) {
      let outlineMesh: THREE.Mesh;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const skinnedSrc = obj as THREE.SkinnedMesh;
        const skinnedOutline = new THREE.SkinnedMesh(obj.geometry, sharedOutlineMat);
        skinnedOutline.bind(skinnedSrc.skeleton, skinnedSrc.bindMatrix);
        outlineMesh = skinnedOutline;
      } else {
        outlineMesh = new THREE.Mesh(obj.geometry, sharedOutlineMat);
      }
      if (obj.morphTargetInfluences) {
        // Share the exact same array reference so morph-target wing flaps animate outline in lockstep!
        outlineMesh.morphTargetInfluences = obj.morphTargetInfluences;
        outlineMesh.morphTargetDictionary = obj.morphTargetDictionary;
      }
      outlineMesh.position.copy(obj.position);
      outlineMesh.quaternion.copy(obj.quaternion);
      outlineMesh.scale.copy(obj.scale);
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      outlineMesh.frustumCulled = obj.frustumCulled;
      outlineMesh.name = `${obj.name || 'Mesh'}_CartoonOutline`;
      outlineMesh.userData.isCartoonOutline = true;
      tagSceneCategory3D(outlineMesh, category);
      obj.parent.add(outlineMesh);
    }
  }
  tagSceneCategory3D(root, category);
}

export interface ChibiRigController3D {
  headBoneCount: number;
  handBoneCount: number;
  legBoneCount: number;
  /** Call right after `mixer.update()` each tick (`0` = original proportions, `1` = cute Q-version big-head chibi!) */
  applyPostMixer: (chibiStrength: number) => void;
}

interface AxisBoneEntry {
  bone: THREE.Object3D;
  baseScale: THREE.Vector3;
  /** Dominant length axis index inferred from first child bone offset (0=x, 1=y, 2=z) */
  lengthAxis: 0 | 1 | 2;
}

function detectBoneLengthAxis(bone: THREE.Object3D): 0 | 1 | 2 {
  let bestAxis: 0 | 1 | 2 = 1;
  let bestLen = 0;
  for (const child of bone.children) {
    if (!((child as THREE.Bone).isBone || child.children.length > 0)) continue;
    const ax = Math.abs(child.position.x);
    const ay = Math.abs(child.position.y);
    const az = Math.abs(child.position.z);
    const maxC = Math.max(ax, ay, az);
    if (maxC > bestLen && maxC > 1e-4) {
      bestLen = maxC;
      bestAxis = ax >= ay && ax >= az ? 0 : az >= ay && az >= ax ? 2 : 1;
    }
  }
  return bestAxis;
}

function applyBoneAxisScale(
  entry: AxisBoneEntry,
  lenMul: number,
  thickMul: number,
): void {
  const bx = entry.baseScale.x;
  const by = entry.baseScale.y;
  const bz = entry.baseScale.z;
  if (entry.lengthAxis === 0) {
    entry.bone.scale.set(bx * lenMul, by * thickMul, bz * thickMul);
  } else if (entry.lengthAxis === 2) {
    entry.bone.scale.set(bx * thickMul, by * thickMul, bz * lenMul);
  } else {
    entry.bone.scale.set(bx * thickMul, by * lenMul, bz * thickMul);
  }
}

/**
 * Automatically locates Head, Leg, Arm, Foot & Hand bones/joints on ANY rigged `.glb` (`SkinnedMesh`)
 * — including Mixamo (`mixamorig:*`), Ready Player Me (`Wolf3D`), Microsoft Rocketbox (`Bip01_*`), and VRM —
 * so realistic or anime humans can transform into adorable ~3-head Q-version proportions in real time!
 */
export function createChibiRigController3D(
  modelRoot: THREE.Object3D,
  opts?: { isNativeChibi?: boolean },
): ChibiRigController3D {
  const isNativeChibi = Boolean(opts?.isNativeChibi);
  const headBones: THREE.Object3D[] = [];
  const handBones: THREE.Object3D[] = [];
  const footBones: THREE.Object3D[] = [];
  const legEntries: AxisBoneEntry[] = [];
  const armEntries: AxisBoneEntry[] = [];
  const seen = new Set<THREE.Object3D>();
  const baseRootScale = modelRoot.scale.clone();

  const tryRegister = (node: THREE.Object3D) => {
    if (seen.has(node)) return;
    const raw = (node.name || '').trim();
    if (!raw) return;
    const low = raw.toLowerCase();
    // Strip common rig prefixes/suffixes so Mixamo (`mixamorig:Head`), Rocketbox/Vivian (`Bip01`/`Bip001`),
    // VRM (`J_Bip_L_UpperLeg`), Blender Rigify (`thigh.L`), and Maya (`head_JNT`, `l_arm_JNT`) all match cleanly
    let clean = low
      .replace(/^mixamorig\d*[:_.\s-]?/, '')
      .replace(/^bip0*1[:_.\s-]?/, '')
      .replace(/^j_bip_c_/, '')
      .replace(/^j_bip_([lr])_/, '$1_')
      .replace(/^wolf3d_/, '')
      .replace(/([._\s-])(jnt|joint|bone|def)$/i, '')
      .trim();
    // Normalize Blender `.l` / `.r` / `_l` / `_r` side suffixes into leading `l_` / `r_`
    const sideSuffix = clean.match(/^(.+?)[._\s-]([lr])$/);
    if (sideSuffix) {
      clean = `${sideSuffix[2]}_${sideSuffix[1]}`;
    }
    if (/end|top|tip|nub|eye|hair|hat|cap|brow|cheek|mouth|visor|mesh|twist|roll|shake|fix|adv|robo/.test(clean)) return;

    if (/(^|[:_.\s-])head(joint)?(\s*\d+)?$/i.test(clean)) {
      headBones.push(node);
      seen.add(node);
      return;
    }
    if (
      !/thumb|index|middle|ring|pinky|finger|toe/.test(clean) &&
      /(^|[:_.\s-])(left|right|l|r)?[._\s-]?hand(_?\d+)?$/i.test(clean)
    ) {
      handBones.push(node);
      seen.add(node);
      return;
    }
    if (
      !/toe|ball|heel/.test(clean) &&
      /(^|[:_.\s-])(left|right|l|r)?[._\s-]?foot(_?\d+)?$/i.test(clean)
    ) {
      footBones.push(node);
      seen.add(node);
      return;
    }
    if (
      /(^|[:_.\s-])(left|right|l|r)[._\s-]?(up(per)?[._\s-]?leg|thigh|lower[._\s-]?leg|calf|shin|leg)(_?\d+)?$/i.test(clean)
    ) {
      legEntries.push({
        bone: node,
        baseScale: node.scale.clone(),
        lengthAxis: detectBoneLengthAxis(node),
      });
      seen.add(node);
      return;
    }
    if (
      /(^|[:_.\s-])(left|right|l|r)[._\s-]?(up(per)?[._\s-]?arm|fore[._\s-]?arm|lower[._\s-]?arm|arm)(_?\d+)?$/i.test(clean)
    ) {
      armEntries.push({
        bone: node,
        baseScale: node.scale.clone(),
        lengthAxis: detectBoneLengthAxis(node),
      });
      seen.add(node);
    }
  };

  modelRoot.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.userData.chibiHeadJoint) {
      if (obj.userData.chibiHeadJoint && !seen.has(obj)) {
        headBones.push(obj);
        seen.add(obj);
      } else {
        tryRegister(obj);
      }
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const skel = (obj as THREE.SkinnedMesh).skeleton;
      if (skel) {
        for (const b of skel.bones) tryRegister(b);
      }
    }
  });

  const headBaseScales = headBones.map((b) => b.scale.clone());
  const handBaseScales = handBones.map((b) => b.scale.clone());
  const footBaseScales = footBones.map((b) => b.scale.clone());

  const applyPostMixer = (chibiStrength: number) => {
    const s = Math.max(0, Math.min(1.4, chibiStrength));
    if (isNativeChibi) {
      const headMul = 0.86 + 0.18 * s;
      for (let i = 0; i < headBones.length; i++) {
        headBones[i].scale.copy(headBaseScales[i]).multiplyScalar(headMul);
      }
      modelRoot.scale.set(
        baseRootScale.x * (0.95 + 0.06 * s),
        baseRootScale.y * (1.08 - 0.08 * s),
        baseRootScale.z * (0.95 + 0.06 * s),
      );
      return;
    }

    // Authentic ~3-head Q-version realistic human proportions:
    // Big clear head + shorter sturdy legs + matching shorter arms + chunky cute shoes/hands!
    const headMul = 1.0 + 0.78 * s;
    const handMul = 1.0 + 0.18 * s;
    const footMul = 1.0 + 0.14 * s;
    const legLenMul = Math.max(0.58, 1.0 - 0.24 * s);
    const legThickMul = 1.0 + 0.05 * s;
    const armLenMul = Math.max(0.72, 1.0 - 0.14 * s);
    const armThickMul = 1.0 + 0.03 * s;

    for (let i = 0; i < headBones.length; i++) {
      headBones[i].scale.copy(headBaseScales[i]).multiplyScalar(headMul);
    }
    for (let i = 0; i < handBones.length; i++) {
      handBones[i].scale.copy(handBaseScales[i]).multiplyScalar(handMul);
    }
    for (let i = 0; i < footBones.length; i++) {
      footBones[i].scale.copy(footBaseScales[i]).multiplyScalar(footMul);
    }
    for (let i = 0; i < legEntries.length; i++) {
      applyBoneAxisScale(legEntries[i], legLenMul, legThickMul);
    }
    for (let i = 0; i < armEntries.length; i++) {
      applyBoneAxisScale(armEntries[i], armLenMul, armThickMul);
    }
    modelRoot.scale.set(
      baseRootScale.x * (1.0 + 0.06 * s),
      baseRootScale.y * (1.0 - 0.09 * s),
      baseRootScale.z * (1.0 + 0.06 * s),
    );
  };

  return {
    headBoneCount: headBones.length,
    handBoneCount: handBones.length,
    legBoneCount: legEntries.length,
    applyPostMixer,
  };
}

const MODEL_SPLAT_VERT_GLSL3 = /* glsl */ `
precision highp float;

in vec3 aCenter;
in vec3 aColor;
// x = baseDiameter, y = swayWeight (tail/ears/feathers/hair), z = shapeSeed, w = styleCode (0=fur,1=feather,2=voxel_dot)
in vec4 aMeta;

uniform float uWindTime;
uniform float uWindStrength;
uniform float uDiamScale;

out vec2 vQuad;
out vec3 vColor;
out float vShapeSeed;
out float vStyleCode;

void main() {
  vec3 worldPos = aCenter;
  float swayW = aMeta.y;
  if (swayW > 0.005) {
    float ws = clamp(uWindStrength, 0.35, 3.5);
    float ph = aMeta.z * 2.1 + worldPos.x * 2.4 + worldPos.y * 2.2 + worldPos.z * 2.0;
    float amp = (0.018 + 0.016 * ws) * swayW;
    worldPos.x += sin(uWindTime * (3.1 + ws * 0.9) + ph) * amp;
    worldPos.y += cos(uWindTime * (3.7 + ws * 0.8) + ph * 1.13) * amp * 0.65;
    worldPos.z += cos(uWindTime * (2.8 + ws * 0.7) + ph * 0.88) * amp * 0.85;
  }

  vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
  float diameter = aMeta.x * uDiamScale;
  mvCenter.xy += position.xy * diameter;
  gl_Position = projectionMatrix * mvCenter;

  vQuad = position.xy * 2.0;
  vColor = aColor;
  vShapeSeed = aMeta.z;
  vStyleCode = aMeta.w;
}
`;

const MODEL_SPLAT_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vQuad;
in vec3 vColor;
in float vShapeSeed;
in float vStyleCode;

uniform vec3 uLightGain;
uniform float uCartoonBoost;

out vec4 fragColor;

void main() {
  float r = length(vQuad);
  vec3 shadeRgb = vec3(1.0);

  if (vStyleCode > 1.5) {
    // Crisp square pixel-dot / voxel-cluster splat
    if (abs(vQuad.x) > 0.86 || abs(vQuad.y) > 0.86) discard;
    vec3 domeN = vec3(vQuad.x * 0.8, vQuad.y * 0.8, 0.6);
    float ndl = dot(normalize(domeN), normalize(vec3(-0.36, 0.72, 0.58)));
    shadeRgb = ndl > 0.42
      ? mix(vec3(1.18), vec3(1.24, 1.21, 1.13), uCartoonBoost)
      : ndl > -0.08
        ? vec3(1.0)
        : mix(vec3(0.74), vec3(0.74, 0.74, 0.90), uCartoonBoost);
  } else {
    if (r > 1.0) discard;
    float ang = atan(vQuad.y, vQuad.x);
    // Fur = soft 5-tuft organic wool/fur silhouette; Feather = sleek 3-barb elongated plume!
    float edge = vStyleCode > 0.5
      ? (0.78 + 0.16 * cos(ang * 2.0 + vShapeSeed) + 0.06 * sin(ang * 5.0 - vShapeSeed))
      : (0.82 + 0.11 * sin(ang * 5.0 + vShapeSeed) + 0.07 * cos(ang * 3.0 - vShapeSeed * 1.5));
    if (r > edge) discard;
    float rNorm = r / max(0.2, edge);
    vec3 domeN = vec3(vQuad.x, vQuad.y, sqrt(max(0.0, 1.0 - min(0.99, rNorm * rNorm))));
    float ndl = dot(normalize(domeN), normalize(vec3(-0.36, 0.74, 0.56)));
    // Crisp 3-step cartoon plush cel-lighting (warm sunlit top -> plush mid -> cool-lavender shadow)
    vec3 cel = ndl > 0.44
      ? mix(vec3(1.22), vec3(1.28, 1.24, 1.14), uCartoonBoost)
      : ndl > -0.08
        ? vec3(1.01)
        : mix(vec3(0.74), vec3(0.75, 0.74, 0.92), uCartoonBoost);
    float grain = sin(vQuad.x * 8.0 + vShapeSeed) * cos(vQuad.y * 8.0 - vShapeSeed * 1.2) * 0.045;
    // Soft plush edge darkening gives cartoon volume
    float plushBevel = mix(1.0, 0.86, smoothstep(0.78, 1.0, rNorm) * uCartoonBoost);
    shadeRgb = (cel + grain) * plushBevel;
  }

  vec3 baseCol = max(vColor, vec3(0.0));
  if (uCartoonBoost > 0.01) {
    float lum = dot(baseCol, vec3(0.299, 0.587, 0.114));
    baseCol = mix(vec3(lum), baseCol, 1.0 + 0.24 * uCartoonBoost);
  }
  vec3 linCol = baseCol * shadeRgb * uLightGain;
  fragColor = vec4(linCol, 1.0);
}
`;

export interface DynamicModelPixelSplats3D {
  splatMesh: THREE.Mesh;
  maxSplatCount: number;
  getActiveSplatCount: () => number;
  getCurrentDiamScale: () => number;
  setDensityScale: (scale: number) => void;
  setSplatSizeScale: (scale: number) => void;
  setCartoonBoost: (boost: number) => void;
  setSurfaceStyle: (style: ModelSplatSurfaceStyle) => void;
  syncFromModel: (params: {
    cameraPos: THREE.Vector3;
    timeSec: number;
    windSway?: number;
    forceDeform?: boolean;
  }) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) | 0) || 4242;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Route 2 — Converts ANY animated `.glb` (`SkinnedMesh` OR `MorphTarget` mesh) into a live-deforming
 * GPU-instanced organic fur/feather/pixel splat cloud with continuous camera-distance LOD!
 * Closer camera -> finer, denser splats; farther camera -> streamlined compact silhouette.
 */
export function createDynamicModelPixelSplats3D(
  modelRoot: THREE.Object3D,
  opts?: {
    maxSplats?: number;
    baseDiamRatio?: number;
    surfaceStyle?: ModelSplatSurfaceStyle;
    hideSourceMeshes?: boolean;
    seed?: number;
    category?: 'buildings' | 'flora' | 'characters';
  },
): DynamicModelPixelSplats3D {
  const maxSplats = Math.max(200, Math.min(6000, opts?.maxSplats ?? 2800));
  const baseDiamRatio = opts?.baseDiamRatio ?? 0.042;
  const rnd = seededRand(opts?.seed ?? 1337);
  const styleToCode = (st: ModelSplatSurfaceStyle) =>
    st === 'feather' ? 1 : st === 'pixel_cube' ? 2 : 0;
  let styleCode = styleToCode(opts?.surfaceStyle ?? 'fur');

  modelRoot.updateMatrixWorld(true);
  const modelBox = computeActualWorldBounds3D(modelRoot);
  const modelSize = new THREE.Vector3();
  modelBox.getSize(modelSize);
  const modelHeight = Math.max(0.5, modelSize.y);
  const modelMinY = Number.isFinite(modelBox.min.y) ? modelBox.min.y : 0;
  const charScaleRef = Math.max(0.6, Math.max(modelSize.x, modelSize.y, modelSize.z));

  const sourceMeshes: THREE.Mesh[] = [];
  interface TriRef {
    meshIdx: number;
    i0: number;
    i1: number;
    i2: number;
    cumArea: number;
  }
  const tris: TriRef[] = [];
  let totalArea = 0;

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  modelRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isCartoonOutline) return;
    const geom = obj.geometry;
    const pos = geom?.attributes?.position;
    if (!pos || pos.count < 3) return;
    const meshIdx = sourceMeshes.length;
    sourceMeshes.push(obj);
    const idxAttr = geom.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
      v0.fromBufferAttribute(pos, i0).applyMatrix4(obj.matrixWorld);
      v1.fromBufferAttribute(pos, i1).applyMatrix4(obj.matrixWorld);
      v2.fromBufferAttribute(pos, i2).applyMatrix4(obj.matrixWorld);
      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      const area = cross.crossVectors(e1, e2).length() * 0.5;
      if (area > 1e-8) {
        totalArea += area;
        tris.push({ meshIdx, i0, i1, i2, cumArea: totalArea });
      }
    }
    if (opts?.hideSourceMeshes !== false) {
      obj.visible = false;
    }
  });

  // Pre-extract texture pixel buffers for each source mesh
  const meshTexPixels = sourceMeshes.map((m) => {
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const std = mat as THREE.MeshStandardMaterial | undefined;
    return getTexturePixels(std?.map);
  });
  const meshBaseColor = sourceMeshes.map((m) => {
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const std = mat as THREE.MeshStandardMaterial | undefined;
    return std?.color ? std.color.clone() : new THREE.Color(0xffffff);
  });

  // Build uniform area-weighted surface sample table (randomly distributed so prefix slicing gives smooth LOD!)
  const samples: SampledSurfacePoint[] = [];
  const tmpColor = new THREE.Color();
  const c0 = new THREE.Color();
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();

  const findTri = (targetArea: number): TriRef => {
    let lo = 0;
    let hi = tris.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (tris[mid].cumArea < targetArea) lo = mid + 1;
      else hi = mid;
    }
    return tris[lo];
  };

  if (tris.length > 0 && totalArea > 0) {
    for (let s = 0; s < maxSplats; s++) {
      const tri = findTri(rnd() * totalArea);
      let r1 = Math.sqrt(rnd());
      let r2 = rnd();
      const b0 = 1 - r1;
      const b1 = r1 * (1 - r2);
      const b2 = r1 * r2;

      const mesh = sourceMeshes[tri.meshIdx];
      const geom = mesh.geometry;
      const posAttr = geom.attributes.position;
      const uvAttr = geom.attributes.uv;
      const colAttr = geom.attributes.color;
      const texPx = meshTexPixels[tri.meshIdx];

      tmpColor.copy(meshBaseColor[tri.meshIdx]);
      if (texPx && uvAttr) {
        const u = uvAttr.getX(tri.i0) * b0 + uvAttr.getX(tri.i1) * b1 + uvAttr.getX(tri.i2) * b2;
        const v = uvAttr.getY(tri.i0) * b0 + uvAttr.getY(tri.i1) * b1 + uvAttr.getY(tri.i2) * b2;
        sampleTextureRGB(texPx, u, v, tmpColor);
        tmpColor.multiply(meshBaseColor[tri.meshIdx]);
      } else if (colAttr) {
        c0.fromBufferAttribute(colAttr, tri.i0);
        c1.fromBufferAttribute(colAttr, tri.i1);
        c2.fromBufferAttribute(colAttr, tri.i2);
        tmpColor.setRGB(
          c0.r * b0 + c1.r * b1 + c2.r * b2,
          c0.g * b0 + c1.g * b1 + c2.g * b2,
          c0.b * b0 + c1.b * b1 + c2.b * b2,
        );
      }

      // Compute approximate initial height ratio so upper/outer body (ears, mane, tail, wings) gently catches breeze!
      v0.fromBufferAttribute(posAttr, tri.i0).applyMatrix4(mesh.matrixWorld);
      v1.fromBufferAttribute(posAttr, tri.i1).applyMatrix4(mesh.matrixWorld);
      v2.fromBufferAttribute(posAttr, tri.i2).applyMatrix4(mesh.matrixWorld);
      const wy = v0.y * b0 + v1.y * b1 + v2.y * b2;
      const hNorm = Math.max(0, Math.min(1, (wy - modelMinY) / modelHeight));
      const swayWeight = hNorm > 0.22 ? (hNorm - 0.22) * 0.85 : 0;
      const baseDiam = charScaleRef * baseDiamRatio * (0.76 + rnd() * 0.48);

      samples.push({
        meshIdx: tri.meshIdx,
        i0: tri.i0,
        i1: tri.i1,
        i2: tri.i2,
        b0,
        b1,
        b2,
        r: Math.min(1, tmpColor.r),
        g: Math.min(1, tmpColor.g),
        b: Math.min(1, tmpColor.b),
        baseDiam,
        swayWeight,
        shapeSeed: rnd() * 6.283,
      });
    }
  }

  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const splatGeo = new THREE.InstancedBufferGeometry();
  splatGeo.index = baseQuad.index;
  splatGeo.attributes.position = baseQuad.attributes.position;
  baseQuad.dispose();

  const centersArr = new Float32Array(samples.length * 3);
  const colorsArr = new Float32Array(samples.length * 3);
  const metaArr = new Float32Array(samples.length * 4);
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    colorsArr[i * 3] = sp.r;
    colorsArr[i * 3 + 1] = sp.g;
    colorsArr[i * 3 + 2] = sp.b;
    metaArr[i * 4] = sp.baseDiam;
    metaArr[i * 4 + 1] = sp.swayWeight;
    metaArr[i * 4 + 2] = sp.shapeSeed;
    metaArr[i * 4 + 3] = styleCode;
  }

  const centersAttr = new THREE.InstancedBufferAttribute(centersArr, 3);
  const colorsAttr = new THREE.InstancedBufferAttribute(colorsArr, 3);
  const metaAttr = new THREE.InstancedBufferAttribute(metaArr, 4);
  centersAttr.setUsage(THREE.DynamicDrawUsage);
  splatGeo.setAttribute('aCenter', centersAttr);
  splatGeo.setAttribute('aColor', colorsAttr);
  splatGeo.setAttribute('aMeta', metaAttr);
  splatGeo.instanceCount = samples.length;

  const splatMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: MODEL_SPLAT_VERT_GLSL3,
    fragmentShader: MODEL_SPLAT_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    uniforms: {
      uWindTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uDiamScale: { value: 1.0 },
      uLightGain: { value: new THREE.Vector3(1.0, 1.0, 0.97) },
      uCartoonBoost: { value: 1.0 },
    },
  });

  const splatMesh = new THREE.Mesh(splatGeo, splatMat);
  splatMesh.frustumCulled = false;
  splatMesh.name = 'DynamicModelPixelSplats';
  tagSceneCategory3D(splatMesh, opts?.category ?? 'buildings');

  // Per-mesh unique vertex caches so each deformed vertex is evaluated AT MOST ONCE per animation tick!
  const meshVertCache = sourceMeshes.map((m) => {
    const count = m.geometry.attributes.position.count;
    return {
      coords: new Float32Array(count * 3),
      stamp: new Int32Array(count),
    };
  });
  let deformStamp = 0;

  let densityScale = 1.0;
  let sizeScale = 1.0;
  let activeCount = samples.length;
  let currentDiamScale = 1.0;
  const tmpCenterWorld = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();

  const evalVert = (meshIdx: number, vertIdx: number, out: THREE.Vector3) => {
    const cache = meshVertCache[meshIdx];
    if (cache.stamp[vertIdx] === deformStamp) {
      const o = vertIdx * 3;
      out.set(cache.coords[o], cache.coords[o + 1], cache.coords[o + 2]);
      return;
    }
    const mesh = sourceMeshes[meshIdx];
    mesh.getVertexPosition(vertIdx, out);
    out.applyMatrix4(mesh.matrixWorld);
    const o = vertIdx * 3;
    cache.coords[o] = out.x;
    cache.coords[o + 1] = out.y;
    cache.coords[o + 2] = out.z;
    cache.stamp[vertIdx] = deformStamp;
  };

  const syncFromModel: DynamicModelPixelSplats3D['syncFromModel'] = ({
    cameraPos,
    timeSec,
    windSway = GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway.value ?? 1.0,
    forceDeform = true,
  }) => {
    splatMat.uniforms.uWindTime.value = timeSec;
    splatMat.uniforms.uWindStrength.value = Math.max(0.35, Math.min(3.5, windSway));

    if (samples.length === 0) return;
    modelRoot.updateMatrixWorld(true);
    modelRoot.getWorldPosition(tmpCenterWorld);
    tmpCenterWorld.y += modelHeight * 0.45;
    const dist = cameraPos.distanceTo(tmpCenterWorld);

    // Continuous Camera-Distance LOD: closer camera => MORE splats & SMALLER individual radius!
    const closeFactor = Math.max(0, Math.min(1, 1 - (dist - 4.2) / 21.8));
    const lodRatio = 0.34 + closeFactor * 0.66; // 34% far -> 100% close-up
    activeCount = Math.max(
      140,
      Math.min(samples.length, Math.round(samples.length * lodRatio * densityScale)),
    );
    // Compensate radius smoothly so silhouette stays watertight far away AND razor-fine up close!
    const lodDiamMul = (1.32 - closeFactor * 0.66) / Math.sqrt(Math.max(0.35, densityScale));
    currentDiamScale = lodDiamMul * sizeScale;
    splatMat.uniforms.uDiamScale.value = currentDiamScale;
    splatGeo.instanceCount = activeCount;

    if (!forceDeform) return;

    deformStamp += 1;
    // Update skinned skeletons before evaluating vertex positions
    for (let mi = 0; mi < sourceMeshes.length; mi++) {
      const m = sourceMeshes[mi];
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
        (m as THREE.SkinnedMesh).skeleton.update();
      }
    }

    // Transform world coords into splatMesh's local space if splatMesh has a parent transform
    splatMesh.updateMatrixWorld(true);
    tmpM.copy(splatMesh.matrixWorld).invert();
    const hasParentXform = splatMesh.parent !== null && !tmpM.equals(IDENTITY_MAT);

    for (let i = 0; i < activeCount; i++) {
      const sp = samples[i];
      evalVert(sp.meshIdx, sp.i0, v0);
      evalVert(sp.meshIdx, sp.i1, v1);
      evalVert(sp.meshIdx, sp.i2, v2);
      tmpV.set(
        v0.x * sp.b0 + v1.x * sp.b1 + v2.x * sp.b2,
        v0.y * sp.b0 + v1.y * sp.b1 + v2.y * sp.b2,
        v0.z * sp.b0 + v1.z * sp.b1 + v2.z * sp.b2,
      );
      if (hasParentXform) {
        tmpV.applyMatrix4(tmpM);
      }
      const o = i * 3;
      centersArr[o] = tmpV.x;
      centersArr[o + 1] = tmpV.y;
      centersArr[o + 2] = tmpV.z;
    }
    centersAttr.needsUpdate = true;
  };

  return {
    splatMesh,
    maxSplatCount: samples.length,
    getActiveSplatCount: () => activeCount,
    getCurrentDiamScale: () => currentDiamScale,
    setDensityScale: (scale: number) => {
      densityScale = Math.max(0.25, Math.min(1.0, scale));
    },
    setSplatSizeScale: (scale: number) => {
      sizeScale = Math.max(0.55, Math.min(1.8, scale));
    },
    setCartoonBoost: (boost: number) => {
      splatMat.uniforms.uCartoonBoost.value = Math.max(0, Math.min(1.3, boost));
    },
    setSurfaceStyle: (style: ModelSplatSurfaceStyle) => {
      styleCode = styleToCode(style);
      for (let i = 0; i < samples.length; i++) {
        metaArr[i * 4 + 3] = styleCode;
      }
      metaAttr.needsUpdate = true;
    },
    syncFromModel,
    dispose: () => {
      splatGeo.dispose();
      splatMat.dispose();
    },
  };
}

const IDENTITY_MAT = new THREE.Matrix4();

/**
 * Route 3 — Real-time surface voxelizer converting any loaded `.glb` character/creature
 * into a crisp greedy-meshed `VoxelGrid3D` statue/NPC mesh!
 */
export function voxelizeModel3D(
  modelRoot: THREE.Object3D,
  opts?: { resolution?: number; targetHeight?: number },
): THREE.Mesh {
  const res = Math.max(16, Math.min(44, opts?.resolution ?? 28));
  modelRoot.updateMatrixWorld(true);
  const box = computeActualWorldBounds3D(modelRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.01, size.x, size.y, size.z);
  const step = maxDim / (res - 2);
  const grid = new VoxelGrid3D(res, res, res);

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const tmpCol = new THREE.Color();

  modelRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isCartoonOutline) return;
    const geom = obj.geometry;
    const pos = geom?.attributes?.position;
    if (!pos || pos.count < 3) return;
    const uvAttr = geom.attributes.uv;
    const colAttr = geom.attributes.color;
    const mat = (Array.isArray(obj.material) ? obj.material[0] : obj.material) as
      | THREE.MeshStandardMaterial
      | undefined;
    const texPx = getTexturePixels(mat?.map);
    const baseCol = mat?.color ? mat.color.clone() : new THREE.Color(0xffffff);
    const idxAttr = geom.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);

    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
      obj.getVertexPosition(i0, v0);
      obj.getVertexPosition(i1, v1);
      obj.getVertexPosition(i2, v2);
      v0.applyMatrix4(obj.matrixWorld);
      v1.applyMatrix4(obj.matrixWorld);
      v2.applyMatrix4(obj.matrixWorld);

      const maxEdge = Math.max(v0.distanceTo(v1), v1.distanceTo(v2), v2.distanceTo(v0));
      const sub = Math.max(1, Math.min(8, Math.ceil(maxEdge / (step * 0.7))));
      for (let a = 0; a <= sub; a++) {
        for (let b = 0; b <= sub - a; b++) {
          const b0 = a / sub;
          const b1 = b / sub;
          const b2 = 1 - b0 - b1;
          pt.set(
            v0.x * b0 + v1.x * b1 + v2.x * b2,
            v0.y * b0 + v1.y * b1 + v2.y * b2,
            v0.z * b0 + v1.z * b1 + v2.z * b2,
          );
          const gx = Math.round((pt.x - center.x) / step + res * 0.5);
          const gy = Math.round((pt.y - box.min.y) / step);
          const gz = Math.round((pt.z - center.z) / step + res * 0.5);

          tmpCol.copy(baseCol);
          if (texPx && uvAttr) {
            const u = uvAttr.getX(i0) * b0 + uvAttr.getX(i1) * b1 + uvAttr.getX(i2) * b2;
            const v = uvAttr.getY(i0) * b0 + uvAttr.getY(i1) * b1 + uvAttr.getY(i2) * b2;
            sampleTextureRGB(texPx, u, v, tmpCol);
            tmpCol.multiply(baseCol);
          } else if (colAttr) {
            tmpCol.fromBufferAttribute(colAttr, i0);
          }
          grid.set(gx, gy, gz, tmpCol.getHex(THREE.SRGBColorSpace));
        }
      }
    }
  });

  const targetH = opts?.targetHeight ?? size.y;
  const voxelUnit = targetH / Math.max(1, size.y / step);
  const geom = grid.toGreedyGeometry(voxelUnit, voxelUnit, voxelUnit);
  linearizeVoxelPalette(geom);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'VoxelizedModel3D';
  tagSceneCategory3D(mesh, 'buildings');
  return mesh;
}
