import * as THREE from 'three';
import type { PixelStylePrefs, SplatVfxDensityId } from '../types/pet';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * True Ink-Studio Gaussian-Splat Circular Disc 3D Point-Cloud Foliage & Ambient World Motes!
 *
 * Replaces giant flat low-poly boxes with thousands of tiny, camera-facing spherical Gaussian splats
 * (`exp(-1.9 * r^2) > 0.42` crisp pixel-art cutoff, per-disc spherical dome shading, GPU wind sway,
 * and organic round silhouettes) rendered in ONE single GPU draw call!
 */
export const MAX_VOLUMETRIC_FOLIAGE_SPLATS = 16000;
export const MAX_AMBIENT_WORLD_MOTES = 140;

const FOLIAGE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 4800,
  medium: 9800,
  high: 16000,
};

const MOTE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 32,
  medium: 72,
  high: 120,
};

export interface TownSplatTreeAnchor {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  instanceIndex: number;
  isConifer?: boolean;
  isBlossom?: boolean;
}

export interface WildSplatTreeAnchor {
  w: number;
  h: number;
  guild?: string;
  billboard: THREE.Object3D;
}

interface ResolvedTreeCandidate {
  wx: number;
  wy: number;
  wz: number;
  w: number;
  h: number;
  distSq: number;
  paletteKind: 'emerald' | 'pine' | 'autumn' | 'sakura';
  seed: number;
  wildBillboard?: THREE.Object3D;
  townInstancedMesh?: THREE.InstancedMesh;
  townInstanceIndex?: number;
  townOrigPos?: { x: number; y: number; z: number; w: number; h: number };
}

interface HiddenTownSlot {
  mesh: THREE.InstancedMesh;
  index: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}

const TREE_PALETTES: Record<
  ResolvedTreeCandidate['paletteKind'],
  { dark: number; mid: number; light: number; rim: number; trunkDark: number; trunkLight: number }
> = {
  emerald: {
    dark: 0x1c5742,
    mid: 0x339e50,
    light: 0x6ecc52,
    rim: 0xc5f073,
    trunkDark: 0x4f3023,
    trunkLight: 0x7d5136,
  },
  pine: {
    dark: 0x164240,
    mid: 0x26755e,
    light: 0x4aa37b,
    rim: 0x8ad69f,
    trunkDark: 0x452b22,
    trunkLight: 0x6e4733,
  },
  autumn: {
    dark: 0x873222,
    mid: 0xdb682a,
    light: 0xf7a93b,
    rim: 0xffe478,
    trunkDark: 0x4d2e22,
    trunkLight: 0x784d35,
  },
  sakura: {
    dark: 0x8f436e,
    mid: 0xe37aad,
    light: 0xffb3d4,
    rim: 0xffebf4,
    trunkDark: 0x4f3430,
    trunkLight: 0x7a544a,
  },
};

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) | 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickPaletteKind(guild: string | undefined, seed: number): ResolvedTreeCandidate['paletteKind'] {
  const g = (guild || '').toLowerCase();
  if (g.includes('pine') || g.includes('conifer') || g.includes('boreal') || g.includes('alpine')) return 'pine';
  if (g.includes('autumn') || g.includes('maple') || g.includes('birch') || g.includes('savanna')) return 'autumn';
  if (g.includes('sakura') || g.includes('blossom') || g.includes('cherry')) return 'sakura';
  const r = Math.abs(Math.floor(seed)) % 17;
  if (r === 0) return 'sakura';
  if (r === 1 || r === 2) return 'autumn';
  if (r === 3 || r === 4) return 'pine';
  return 'emerald';
}

const GAUSSIAN_SPLAT_VERT_GLSL3 = /* glsl */ `
precision highp float;

in vec3 aCenter;
in vec3 aColor;
in vec2 aMeta; // x = worldDiameter, y = windSwayWeight (0 = trunk, 1 = upper leaves)

uniform float uWindTime;

out vec2 vQuad;
out vec3 vColor;
out float vSway;

void main() {
  vec3 worldPos = aCenter;
  float swayW = aMeta.y;
  if (swayW > 0.01) {
    float ph = worldPos.x * 0.65 + worldPos.z * 0.52;
    worldPos.x += sin(uWindTime * 2.2 + ph) * 0.09 * swayW;
    worldPos.z += cos(uWindTime * 1.8 + ph * 0.85) * 0.07 * swayW;
    worldPos.y += sin(uWindTime * 2.7 + ph * 1.3) * 0.03 * swayW;
  }

  // Camera-facing billboard expansion in view space (true 3D Gaussian Splat disc!)
  vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
  float diameter = aMeta.x;
  mvCenter.xy += position.xy * diameter;
  gl_Position = projectionMatrix * mvCenter;

  vQuad = position.xy * 2.0; // -1..+1
  vColor = aColor;
  vSway = swayW;
}
`;

const GAUSSIAN_SPLAT_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vQuad;
in vec3 vColor;
in float vSway;

uniform vec3 uLightGain;

out vec4 fragColor;

void main() {
  // Exact Ink-Studio Gaussian splat kernel: crisp solid round pixel-disc cutoff (exp(-1.9 * r^2) > 0.42)!
  float r2 = dot(vQuad, vQuad);
  if (r2 > 1.0) discard;
  float g = exp(-1.9 * r2);
  if (g < 0.42) discard;

  // Per-splat spherical dome shading so every single tiny leaf cluster catches top-left sunlight & shades underneath!
  vec3 domeN = vec3(vQuad.x, vQuad.y, sqrt(max(0.0, 1.0 - r2)));
  float ndl = dot(domeN, normalize(vec3(-0.36, 0.72, 0.59)));
  float shade = mix(0.76, 1.18, smoothstep(-0.35, 0.85, ndl));

  // Convert sRGB authored color -> linear working space for Three.js RT pipeline!
  vec3 linCol = pow(max(vColor, vec3(0.0)), vec3(2.2)) * shade * uLightGain;
  fragColor = vec4(linCol, 1.0);
}
`;

export interface PixelSplatWorld3D {
  foliageMesh: THREE.Mesh;
  motesMesh: THREE.InstancedMesh;
  update: (params: {
    dt: number;
    timeSec: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    floraGroup: THREE.Object3D;
    townsGroup: THREE.Object3D;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
  }) => void;
  getFoliageSplatCount: () => number;
  dispose: () => void;
}

export function createPixelSplatWorld3D(scene: THREE.Scene): PixelSplatWorld3D {
  // 1. True Single-Draw-Call Gaussian-Splat Circular Disc Foliage InstancedMesh!
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const splatGeo = new THREE.InstancedBufferGeometry();
  splatGeo.index = baseQuad.index;
  splatGeo.attributes.position = baseQuad.attributes.position;

  const centersArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 3);
  const colorsArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 3);
  const metaArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 2);

  const centersAttr = new THREE.InstancedBufferAttribute(centersArr, 3);
  const colorsAttr = new THREE.InstancedBufferAttribute(colorsArr, 3);
  const metaAttr = new THREE.InstancedBufferAttribute(metaArr, 2);
  centersAttr.setUsage(THREE.DynamicDrawUsage);
  colorsAttr.setUsage(THREE.DynamicDrawUsage);
  metaAttr.setUsage(THREE.DynamicDrawUsage);

  splatGeo.setAttribute('aCenter', centersAttr);
  splatGeo.setAttribute('aColor', colorsAttr);
  splatGeo.setAttribute('aMeta', metaAttr);
  splatGeo.instanceCount = 0;

  const foliageMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: GAUSSIAN_SPLAT_VERT_GLSL3,
    fragmentShader: GAUSSIAN_SPLAT_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    uniforms: {
      uWindTime: { value: 0 },
      uLightGain: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    },
  });

  const foliageMesh = new THREE.Mesh(splatGeo, foliageMat);
  foliageMesh.visible = false;
  foliageMesh.frustumCulled = false;
  foliageMesh.castShadow = false;
  foliageMesh.receiveShadow = false;
  foliageMesh.name = 'pixelSplatVolumetricFoliage';
  tagSceneCategory3D(foliageMesh, 'flora');
  scene.add(foliageMesh);
  baseQuad.dispose();

  // 2. Subtle Ambient World 3D Point-Cloud Motes (golden pollen / sunset embers / night fireflies)
  const moteGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthWrite: true,
    depthTest: true,
  });
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, MAX_AMBIENT_WORLD_MOTES);
  motesMesh.count = 0;
  motesMesh.visible = false;
  motesMesh.frustumCulled = false;
  motesMesh.name = 'pixelSplatAmbientMotes';
  tagSceneCategory3D(motesMesh, 'vfx');
  scene.add(motesMesh);

  const moteSeeds = Array.from({ length: MAX_AMBIENT_WORLD_MOTES }, (_, i) => {
    const rnd = seededRand(9001 + i * 73);
    return {
      ox: (rnd() - 0.5) * 48,
      oy: 1.0 + rnd() * 9.0,
      oz: (rnd() - 0.5) * 48,
      phase: rnd() * Math.PI * 2,
      speed: 0.45 + rnd() * 0.95,
      scale: 0.65 + rnd() * 0.85,
      hueSlot: i % 3,
    };
  });

  const hiddenWildBillboards = new Set<THREE.Object3D>();
  const hiddenTownSlots: HiddenTownSlot[] = [];

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const tmpWorldPos = new THREE.Vector3();

  let lastBakeX = Number.NaN;
  let lastBakeZ = Number.NaN;
  let lastBakeBudget = -1;
  let lastFloraChildCount = -1;
  let lastTownChildCount = -1;
  let lastSolarPhase = '';
  let foliageSplatCount = 0;

  const writeSplat = (
    idx: number,
    x: number,
    y: number,
    z: number,
    diameter: number,
    swayWeight: number,
    hex: number,
    brightMul = 1.0,
  ) => {
    const i3 = idx * 3;
    const i2 = idx * 2;
    centersArr[i3] = x;
    centersArr[i3 + 1] = y;
    centersArr[i3 + 2] = z;
    tmpColor.setHex(hex).multiplyScalar(brightMul);
    colorsArr[i3] = Math.min(1, tmpColor.r);
    colorsArr[i3 + 1] = Math.min(1, tmpColor.g);
    colorsArr[i3 + 2] = Math.min(1, tmpColor.b);
    metaArr[i2] = diameter;
    metaArr[i2 + 1] = swayWeight;
  };

  const restoreHidden2DTrees = () => {
    if (hiddenWildBillboards.size > 0) {
      hiddenWildBillboards.forEach((bb) => {
        bb.visible = true;
      });
      hiddenWildBillboards.clear();
    }
    if (hiddenTownSlots.length > 0) {
      const touched = new Set<THREE.InstancedMesh>();
      for (let i = 0; i < hiddenTownSlots.length; i++) {
        const s = hiddenTownSlots[i];
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.w, s.h, 1);
        dummy.updateMatrix();
        s.mesh.setMatrixAt(s.index, dummy.matrix);
        touched.add(s.mesh);
      }
      touched.forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
      });
      hiddenTownSlots.length = 0;
    }
  };

  const bakeNearbyVolumetricTrees = (
    px: number,
    pz: number,
    floraGroup: THREE.Object3D,
    townsGroup: THREE.Object3D,
    budget: number,
  ) => {
    restoreHidden2DTrees();
    if (budget <= 0) {
      foliageSplatCount = 0;
      splatGeo.instanceCount = 0;
      foliageMesh.visible = false;
      return;
    }

    const MAX_RADIUS = 56;
    const MAX_RADIUS_SQ = MAX_RADIUS * MAX_RADIUS;
    const candidates: ResolvedTreeCandidate[] = [];

    const floraChildren = floraGroup.children;
    for (let i = 0; i < floraChildren.length; i++) {
      const ch = floraChildren[i];
      const anchor = ch.userData?.splatTreeAnchor as WildSplatTreeAnchor | undefined;
      if (!anchor || anchor.h < 2.2) continue;
      const wx = ch.position.x;
      const wz = ch.position.z;
      const dx = wx - px;
      const dz = wz - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > MAX_RADIUS_SQ) continue;
      const seed = Math.round(wx * 31 + wz * 97);
      candidates.push({
        wx,
        wy: ch.position.y,
        wz,
        w: anchor.w,
        h: anchor.h,
        distSq,
        paletteKind: pickPaletteKind(anchor.guild, seed),
        seed,
        wildBillboard: anchor.billboard,
      });
    }

    townsGroup.traverse((obj) => {
      const anchors = obj.userData?.splatTreeAnchors as TownSplatTreeAnchor[] | undefined;
      if (!anchors || !(obj instanceof THREE.InstancedMesh)) return;
      obj.getWorldPosition(tmpWorldPos);
      const ox = tmpWorldPos.x;
      const oy = tmpWorldPos.y;
      const oz = tmpWorldPos.z;
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        if (a.h < 2.2) continue;
        const wx = ox + a.x;
        const wz = oz + a.z;
        const dx = wx - px;
        const dz = wz - pz;
        const distSq = dx * dx + dz * dz;
        if (distSq > MAX_RADIUS_SQ) continue;
        const seed = Math.round(wx * 47 + wz * 113);
        candidates.push({
          wx,
          wy: oy + a.y,
          wz,
          w: a.w,
          h: a.h,
          distSq,
          paletteKind: a.isBlossom
            ? 'sakura'
            : a.isConifer
              ? 'pine'
              : pickPaletteKind(undefined, seed),
          seed,
          townInstancedMesh: obj,
          townInstanceIndex: a.instanceIndex,
          townOrigPos: { x: a.x, y: a.y, z: a.z, w: a.w, h: a.h },
        });
      }
    });

    candidates.sort((a, b) => a.distSq - b.distSq);

    const touchedTownMeshes = new Set<THREE.InstancedMesh>();
    let writeIdx = 0;

    for (let ci = 0; ci < candidates.length; ci++) {
      const tree = candidates[ci];
      // Dense fine-grained Gaussian-Splat dot clouds (220 tiny round discs on near trees, 120 on mid trees!)
      const isNear = tree.distSq < 30 * 30;
      const leafSplats = isNear ? 220 : 115;
      const trunkSplats = isNear ? 26 : 14;
      if (writeIdx + leafSplats + trunkSplats > budget) break;

      const pal = TREE_PALETTES[tree.paletteKind];
      const rnd = seededRand(tree.seed + 777);

      if (tree.wildBillboard) {
        tree.wildBillboard.visible = false;
        hiddenWildBillboards.add(tree.wildBillboard);
      } else if (tree.townInstancedMesh && tree.townInstanceIndex !== undefined && tree.townOrigPos) {
        dummy.position.set(tree.townOrigPos.x, tree.townOrigPos.y - 20, tree.townOrigPos.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        tree.townInstancedMesh.setMatrixAt(tree.townInstanceIndex, dummy.matrix);
        touchedTownMeshes.add(tree.townInstancedMesh);
        hiddenTownSlots.push({
          mesh: tree.townInstancedMesh,
          index: tree.townInstanceIndex,
          ...tree.townOrigPos,
        });
      }

      // (A) Organic Gaussian-Splat Trunk (overlapping small circular bark splats with flared root base!)
      const trunkH = tree.h * 0.44;
      const trunkR = Math.max(0.22, Math.min(0.42, tree.w * 0.095));
      for (let ti = 0; ti < trunkSplats; ti++) {
        const frac = ti / Math.max(1, trunkSplats - 1);
        const ang = ti * 2.39996;
        const flare = frac < 0.2 ? 1.35 - frac * 1.5 : 1.0 - frac * 0.25;
        const jitterR = trunkR * 0.42 * flare;
        const tx = tree.wx + Math.cos(ang) * jitterR;
        const ty = tree.wy + 0.14 + frac * trunkH;
        const tz = tree.wz + Math.sin(ang) * jitterR;
        const diam = (0.36 + rnd() * 0.14) * flare * Math.min(1.3, tree.w * 0.28);
        const litBark = Math.cos(ang + 0.7) > 0.1 ? pal.trunkLight : pal.trunkDark;
        writeSplat(writeIdx++, tx, ty, tz, diam, 0.0, litBark, 0.9 + rnd() * 0.18);
      }

      // (B) Sculpted Multi-Lobe 3D Gaussian-Splat Foliage Cloud (hundreds of tiny round leaf discs!)
      const crownBaseY = tree.wy + tree.h * 0.34;
      const crownH = tree.h * 0.68;
      const crownR = Math.max(1.15, tree.w * 0.44);
      const isPine = tree.paletteKind === 'pine';

      // 5 tightly nested SDF-like spherical foliage lobes for lush organic tree silhouette
      const lobes = isPine
        ? [
            { ox: 0, oy: 0.22, oz: 0, r: 0.95 },
            { ox: 0, oy: 0.46, oz: 0, r: 0.76 },
            { ox: 0, oy: 0.68, oz: 0, r: 0.56 },
            { ox: 0, oy: 0.88, oz: 0, r: 0.35 },
            { ox: 0.12, oy: 0.34, oz: -0.1, r: 0.65 },
          ]
        : [
            { ox: 0, oy: 0.48, oz: 0, r: 0.88 },
            { ox: -0.34, oy: 0.32, oz: 0.24, r: 0.66 },
            { ox: 0.34, oy: 0.36, oz: -0.22, r: 0.65 },
            { ox: -0.14, oy: 0.72, oz: -0.22, r: 0.62 },
            { ox: 0.20, oy: 0.68, oz: 0.26, r: 0.60 },
          ];

      for (let li = 0; li < leafSplats; li++) {
        const lobe = lobes[li % lobes.length];
        // Fibonacci-jittered sphere sampling for ultra-even organic coverage (zero holes, zero clunky boxes!)
        const u = rnd();
        const v = rnd();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const radial = (0.28 + 0.72 * Math.pow(rnd(), 0.55)) * crownR * lobe.r;
        const hNorm = Math.max(0.02, Math.min(0.99, lobe.oy + Math.cos(phi) * 0.34));

        const sx = tree.wx + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * radial;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * radial;

        // Fine Gaussian splat diameters (0.32m - 0.62m round soft-edged discs -> looks like real leaf dots even 1m close!)
        const baseScale = Math.min(1.25, Math.max(0.75, crownR * 0.52));
        const diam = (isNear ? 0.36 + rnd() * 0.26 : 0.48 + rnd() * 0.30) * baseScale;
        const swayW = Math.min(1.0, 0.25 + hNorm * 0.75);

        // Directional Ink-Studio 4-band foliage ramp (deep cool underside -> sunlit golden-lime crown highlights)
        const sunBias = hNorm * 0.64 + (Math.cos(theta + 0.8) * 0.5 + 0.5) * 0.36;
        let hex: number;
        if (sunBias < 0.30) hex = pal.dark;
        else if (sunBias < 0.58) hex = pal.mid;
        else if (sunBias < 0.82) hex = pal.light;
        else hex = pal.rim;

        writeSplat(writeIdx++, sx, sy, sz, diam, swayW, hex, 0.93 + rnd() * 0.14);
      }
    }

    touchedTownMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    foliageSplatCount = writeIdx;
    splatGeo.instanceCount = writeIdx;
    foliageMesh.visible = writeIdx > 0;
    if (writeIdx > 0) {
      centersAttr.needsUpdate = true;
      colorsAttr.needsUpdate = true;
      metaAttr.needsUpdate = true;
    }
  };

  const updateMotePalette = (phase: 'day' | 'dusk' | 'night' | 'dawn', count: number) => {
    const palette =
      phase === 'night'
        ? [0xffe066, 0x74f0ed, 0xffa94d]
        : phase === 'dusk' || phase === 'dawn'
          ? [0xffc078, 0xff9ec7, 0xffe899]
          : [0xffe066, 0xa9e34b, 0xffd43b];
    for (let i = 0; i < count; i++) {
      tmpColor.setHex(palette[moteSeeds[i].hueSlot]);
      motesMesh.setColorAt(i, tmpColor);
    }
    if (motesMesh.instanceColor) motesMesh.instanceColor.needsUpdate = true;
  };

  const update = (params: {
    dt: number;
    timeSec: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    floraGroup: THREE.Object3D;
    townsGroup: THREE.Object3D;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
  }): void => {
    const { timeSec, playerX, playerY, playerZ, floraGroup, townsGroup, config, solarPhase } = params;
    foliageMat.uniforms.uWindTime.value = timeSec;

    // Adapt Gaussian-Splat foliage illumination smoothly to live day/dusk/night atmosphere!
    const gain = foliageMat.uniforms.uLightGain.value as THREE.Vector3;
    if (solarPhase === 'night') {
      gain.set(0.38, 0.44, 0.64);
    } else if (solarPhase === 'dusk' || solarPhase === 'dawn') {
      gain.set(1.02, 0.78, 0.66);
    } else {
      gain.set(1.0, 1.0, 0.96);
    }

    const enableWorldSplats =
      config.preset !== 'off' && config.volumetricSplatWorld !== false;

    // 1. True Gaussian-Splat Circular Disc 3D Tree Canopies
    const targetFoliageBudget =
      enableWorldSplats && config.targets.flora
        ? FOLIAGE_BUDGET_BY_DENSITY[config.splatVfxDensity] ?? 0
        : 0;

    const movedSq =
      Number.isFinite(lastBakeX) && Number.isFinite(lastBakeZ)
        ? (playerX - lastBakeX) ** 2 + (playerZ - lastBakeZ) ** 2
        : Infinity;
    const floraCountNow = floraGroup.children.length;
    const townCountNow = townsGroup.children.length;

    if (
      targetFoliageBudget !== lastBakeBudget ||
      (targetFoliageBudget > 0 &&
        (movedSq > 81 || floraCountNow !== lastFloraChildCount || townCountNow !== lastTownChildCount))
    ) {
      lastBakeX = playerX;
      lastBakeZ = playerZ;
      lastBakeBudget = targetFoliageBudget;
      lastFloraChildCount = floraCountNow;
      lastTownChildCount = townCountNow;
      bakeNearbyVolumetricTrees(playerX, playerZ, floraGroup, townsGroup, targetFoliageBudget);
    }

    // 2. Subtle Ambient World Splat Motes
    const targetMotes =
      enableWorldSplats && config.targets.vfx
        ? MOTE_BUDGET_BY_DENSITY[config.splatVfxDensity] ?? 0
        : 0;

    if (targetMotes <= 0) {
      if (motesMesh.visible) {
        motesMesh.visible = false;
        motesMesh.count = 0;
      }
      return;
    }

    if (motesMesh.count !== targetMotes || solarPhase !== lastSolarPhase) {
      lastSolarPhase = solarPhase;
      updateMotePalette(solarPhase, targetMotes);
    }

    const wrapSpan = 48;
    const halfSpan = wrapSpan * 0.5;
    for (let i = 0; i < targetMotes; i++) {
      const m = moteSeeds[i];
      const driftX = m.ox + Math.sin(timeSec * m.speed * 0.5 + m.phase) * 2.2 + timeSec * 0.42;
      const driftZ = m.oz + Math.cos(timeSec * m.speed * 0.45 + m.phase) * 2.2;
      const relX = ((((driftX - playerX) % wrapSpan) + wrapSpan + halfSpan) % wrapSpan) - halfSpan;
      const relZ = ((((driftZ - playerZ) % wrapSpan) + wrapSpan + halfSpan) % wrapSpan) - halfSpan;
      const bobY = Math.sin(timeSec * m.speed * 1.4 + m.phase) * 0.65;
      const pulse = 0.6 + 0.4 * Math.sin(timeSec * 2.6 + m.phase * 2.0);

      dummy.position.set(playerX + relX, playerY + m.oy + bobY, playerZ + relZ);
      dummy.rotation.set(timeSec * 0.8 + m.phase, timeSec * 1.1 + m.phase, 0);
      dummy.scale.setScalar(m.scale * pulse);
      dummy.updateMatrix();
      motesMesh.setMatrixAt(i, dummy.matrix);
    }
    motesMesh.count = targetMotes;
    motesMesh.visible = true;
    motesMesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = (): void => {
    restoreHidden2DTrees();
    scene.remove(foliageMesh);
    scene.remove(motesMesh);
    splatGeo.dispose();
    foliageMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
  };

  return {
    foliageMesh,
    motesMesh,
    update,
    getFoliageSplatCount: () => foliageSplatCount,
    dispose,
  };
}
