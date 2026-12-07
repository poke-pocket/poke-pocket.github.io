import * as THREE from 'three';
import type { PixelStylePrefs, SplatVfxDensityId } from '../types/pet';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Inkwell-Rebirth Inspired 3D Gaussian-Splat Foliage & Ambient World Motes Engine:
 * - Solid continuous tapered trunks + forked boughs (guaranteed 70%+ disc overlap -> zero dotted trunk gaps!)
 * - 3-Layer Zero-Hole Sculpted Canopies (Solid Shaded Inner Core + Forked Bough Domes + Fine Sunlit Leaf Tufts)
 *   scaled proportionally to EVERY tree size (3m park saplings up to 12m wild pines -> dense & lush even 2m close!)
 * - Single GPU draw call via InstancedBufferGeometry + custom GLSL3 Gaussian disc shader with spherical dome shading.
 */
export const MAX_VOLUMETRIC_FOLIAGE_SPLATS = 36000;
export const MAX_AMBIENT_WORLD_MOTES = 140;

const FOLIAGE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 10000,
  medium: 22000,
  high: 36000,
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
  /** 1 = full lush crown, 0 = bare stripped woody trunk & branches (progressive destruction!) */
  leafRatio: number;
  /** True when the trunk itself was broken and sits as a short low stump before sapling regrowth */
  stump?: boolean;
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

/**
 * Rich Inkwell-Rebirth inspired painterly foliage ramps:
 * Deep cool-teal/indigo undersides -> saturated botanical midtones -> luminous sunlit olive/gold/cream highlights!
 */
const TREE_PALETTES: Record<
  ResolvedTreeCandidate['paletteKind'],
  { deep: number; dark: number; mid: number; light: number; rim: number; trunkDark: number; trunkLight: number }
> = {
  emerald: {
    deep: 0x205240,
    dark: 0x2d7849,
    mid: 0x49a64c,
    light: 0x82cf55,
    rim: 0xd4f279,
    trunkDark: 0x5c3928,
    trunkLight: 0x8f5d3e,
  },
  pine: {
    deep: 0x1d4746,
    dark: 0x296b59,
    mid: 0x3e9168,
    light: 0x6bbd7a,
    rim: 0xb2e38f,
    trunkDark: 0x543426,
    trunkLight: 0x85553a,
  },
  // Directly inspired by Inkwell Rebirth's sunlit golden-umber -> amber -> pale cream garden tree!
  autumn: {
    deep: 0x6b321d,
    dark: 0xa64e21,
    mid: 0xde842a,
    light: 0xf7be45,
    rim: 0xfff3b8,
    trunkDark: 0x593424,
    trunkLight: 0x8c5938,
  },
  sakura: {
    deep: 0x70385e,
    dark: 0xb05486,
    mid: 0xe37fb0,
    light: 0xffb3d4,
    rim: 0xfff0f6,
    trunkDark: 0x5e3d3a,
    trunkLight: 0x8f6258,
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
  const r = Math.abs(Math.floor(seed)) % 14;
  if (r === 0) return 'sakura';
  if (r === 1 || r === 2) return 'autumn';
  if (r === 3 || r === 4) return 'pine';
  return 'emerald';
}

const GAUSSIAN_SPLAT_VERT_GLSL3 = /* glsl */ `
precision highp float;

in vec3 aCenter;
in vec3 aColor;
// x = worldDiameter, y = windSwayWeight (0 = rooted trunk, 1 = outer leaf tips),
// z = shapeSeed (< 0 = furrowed bark, >= 0 = scalloped botanical leaf cluster), w = treePhase
in vec4 aMeta;

uniform float uWindTime;
uniform float uWindStrength;

out vec2 vQuad;
out vec3 vColor;
out float vShapeSeed;
out float vShimmer;

void main() {
  vec3 worldPos = aCenter;
  float swayW = aMeta.y;
  float shimmer = 1.0;
  if (swayW > 0.005) {
    float ws = clamp(uWindStrength, 0.35, 4.0);
    // Layer 1: Coherent traveling breeze wave sweeping across canopies
    float gustField = 0.60 + 0.40 * sin(uWindTime * 0.62 - worldPos.x * 0.055 - worldPos.z * 0.048);
    float treePh = aMeta.w;
    float slowSpeed = 1.45 + ws * 0.45;
    float canopyAmp = (0.16 + 0.14 * ws) * swayW * gustField;
    worldPos.x += sin(uWindTime * slowSpeed + treePh) * canopyAmp;
    worldPos.z += cos(uWindTime * (slowSpeed * 0.84) + treePh * 0.73) * canopyAmp * 0.74;
    worldPos.y += sin(uWindTime * (slowSpeed * 1.32) + treePh * 1.15) * canopyAmp * 0.24;

    // Layer 2: Crisp individual outer leaf-cluster flutter & sunlit shimmer (strongest on outer foliage!)
    float outer = swayW * swayW;
    float leafPh = aMeta.z * 2.3 + worldPos.x * 1.35 + worldPos.y * 1.7 + worldPos.z * 1.25;
    float flutterSpeed = 3.4 + ws * 1.15;
    float flutterAmp = (0.075 + 0.055 * ws) * outer * gustField;
    worldPos.x += sin(uWindTime * flutterSpeed + leafPh) * flutterAmp;
    worldPos.y += cos(uWindTime * (flutterSpeed * 1.18) + leafPh * 1.17) * flutterAmp * 0.68;
    worldPos.z += cos(uWindTime * (flutterSpeed * 0.91) + leafPh * 0.83) * flutterAmp * 0.82;

    shimmer = 1.0 + sin(uWindTime * (flutterSpeed * 0.95) + leafPh) * 0.075 * outer;
  }

  vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
  float diameter = aMeta.x;
  mvCenter.xy += position.xy * diameter;
  gl_Position = projectionMatrix * mvCenter;

  vQuad = position.xy * 2.0; // -1..+1
  vColor = aColor;
  vShapeSeed = aMeta.z;
  vShimmer = shimmer;
}
`;

const GAUSSIAN_SPLAT_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vQuad;
in vec3 vColor;
in float vShapeSeed;
in float vShimmer;

uniform vec3 uLightGain;

out vec4 fragColor;

void main() {
  float r = length(vQuad);
  if (r > 1.0) discard;

  float shade = 1.0;
  if (vShapeSeed < 0.0) {
    // Furrowed woody bark & gnarled boughs (subtle irregular contour + vertical bark ridges)
    float barkSeed = -vShapeSeed;
    float ang = atan(vQuad.y, vQuad.x);
    float barkEdge = 0.88 + 0.08 * sin(ang * 3.0 + barkSeed) + 0.04 * cos(ang * 6.0 - barkSeed * 1.3);
    if (r > barkEdge) discard;
    float rNorm = r / max(0.2, barkEdge);
    float grain = sin(vQuad.x * 10.5 + barkSeed * 2.1) * 0.09 + cos(vQuad.y * 5.0 - barkSeed) * 0.05;
    vec3 domeN = vec3(vQuad.x, vQuad.y * 0.55, sqrt(max(0.0, 1.0 - min(0.99, rNorm * rNorm))));
    float ndl = dot(normalize(domeN), normalize(vec3(-0.42, 0.58, 0.70)));
    shade = mix(0.72, 1.22, smoothstep(-0.35, 0.82, ndl)) + grain;
  } else {
    // Organic 5-lobe scalloped botanical leaf tuft + dappled painterly foliage grain (never smooth plastic balls!)
    float ang = atan(vQuad.y, vQuad.x);
    float lobeEdge = 0.81 + 0.12 * sin(ang * 5.0 + vShapeSeed) + 0.07 * cos(ang * 3.0 - vShapeSeed * 1.6);
    if (r > lobeEdge) discard;
    float rNorm = r / max(0.2, lobeEdge);
    vec3 domeN = vec3(vQuad.x, vQuad.y, sqrt(max(0.0, 1.0 - min(0.99, rNorm * rNorm))));
    float ndl = dot(normalize(domeN), normalize(vec3(-0.36, 0.74, 0.56)));
    float dapple = sin(vQuad.x * 7.5 + vShapeSeed) * cos(vQuad.y * 7.5 - vShapeSeed * 1.3) * 0.075;
    shade = mix(0.74, 1.30, smoothstep(-0.32, 0.86, ndl)) + dapple;
  }

  vec3 linCol = max(vColor, vec3(0.0)) * shade * vShimmer * uLightGain;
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
    cameraX?: number;
    cameraZ?: number;
    windSway?: number;
    floraGroup: THREE.Object3D;
    townsGroup: THREE.Object3D;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
  }) => void;
  invalidateCache: () => void;
  getFoliageSplatCount: () => number;
  /** Diagnostic helper: returns mean splat diameter across currently baked foliage instances */
  getAverageSplatDiameter: () => number;
  dispose: () => void;
}

export function createPixelSplatWorld3D(scene: THREE.Scene): PixelSplatWorld3D {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const splatGeo = new THREE.InstancedBufferGeometry();
  splatGeo.index = baseQuad.index;
  splatGeo.attributes.position = baseQuad.attributes.position;

  const centersArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 3);
  const colorsArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 3);
  const metaArr = new Float32Array(MAX_VOLUMETRIC_FOLIAGE_SPLATS * 4);

  const centersAttr = new THREE.InstancedBufferAttribute(centersArr, 3);
  const colorsAttr = new THREE.InstancedBufferAttribute(colorsArr, 3);
  const metaAttr = new THREE.InstancedBufferAttribute(metaArr, 4);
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
      uWindStrength: { value: 1.0 },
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
  let lastBakeCamX = Number.NaN;
  let lastBakeCamZ = Number.NaN;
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
    shapeSeed = 1.0,
    treePhase = 0.0,
  ) => {
    const i3 = idx * 3;
    const i4 = idx * 4;
    centersArr[i3] = x;
    centersArr[i3 + 1] = y;
    centersArr[i3 + 2] = z;
    tmpColor.setHex(hex).multiplyScalar(brightMul);
    colorsArr[i3] = Math.min(1, tmpColor.r);
    colorsArr[i3 + 1] = Math.min(1, tmpColor.g);
    colorsArr[i3 + 2] = Math.min(1, tmpColor.b);
    metaArr[i4] = diameter;
    metaArr[i4 + 1] = swayWeight;
    metaArr[i4 + 2] = shapeSeed;
    metaArr[i4 + 3] = treePhase;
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
    camX: number,
    camZ: number,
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

    const MAX_RADIUS = 118;
    const MAX_RADIUS_SQ = MAX_RADIUS * MAX_RADIUS;
    const candidates: ResolvedTreeCandidate[] = [];
    const evalFocusDistSq = (wx: number, wz: number) => {
      const dpSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
      const dcSq = (wx - camX) * (wx - camX) + (wz - camZ) * (wz - camZ);
      return Math.min(dpSq, dcSq);
    };

    const floraChildren = floraGroup.children;
    for (let i = 0; i < floraChildren.length; i++) {
      const ch = floraChildren[i];
      const isStump = Boolean(ch.userData?.stump);
      if ((!ch.visible || ch.userData?.destroyed) && !isStump) continue;
      const anchor = ch.userData?.splatTreeAnchor as WildSplatTreeAnchor | undefined;
      if (!anchor || anchor.h < 2.2) continue;
      const regrowScale = typeof ch.userData?.regrowScale === 'number' ? Math.max(0.25, Math.min(1, ch.userData.regrowScale)) : 1;
      const leafRatio = isStump
        ? 0
        : typeof ch.userData?.leafRatio === 'number'
          ? Math.max(0, Math.min(1, ch.userData.leafRatio))
          : 1;
      const wx = ch.position.x;
      const wz = ch.position.z;
      const distSq = evalFocusDistSq(wx, wz);
      if (distSq > MAX_RADIUS_SQ) continue;
      const seed = Math.round(wx * 31 + wz * 97);
      candidates.push({
        wx,
        wy: ch.position.y,
        wz,
        w: anchor.w * regrowScale,
        h: anchor.h * regrowScale,
        distSq,
        paletteKind: ch.userData?.burning ? 'autumn' : pickPaletteKind(anchor.guild, seed),
        seed,
        leafRatio,
        stump: isStump,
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
        const distSq = evalFocusDistSq(wx, wz);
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
          leafRatio: 1,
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
      // 6-Tier Continuous Camera+Player Distance-Driven Botanical Detail LOD:
      // The closer the player OR camera gets to a tree, the FINER & DENSER its leaf clusters, bark strands,
      // gnarled roots, forked boughs & shimmering outer leaf tips become — NEVER coarse giant balls up close!
      const dist = Math.sqrt(tree.distSq);
      let lodTier: 0 | 1 | 2 | 3 | 4 | 5;
      let trunkCount: number;
      let coreCount: number;
      let lobeCount: number;
      let tuftCount: number;
      let microRimCount: number;
      let radiusScale: number;
      let trunkDetailScale: number;

      if (dist < 10) {
        // Tier 0 · Ultra Close-Up (< 10m): delicate fine-grain leaf sprays & multi-strand furrowed bark (~510 splats!)
        const t = dist / 10;
        lodTier = 0;
        trunkCount = 52;
        coreCount = 46;
        lobeCount = 185;
        tuftCount = 158;
        microRimCount = 70;
        radiusScale = 0.44 + t * 0.12; // 0.44..0.56 (less than HALF the old giant ball diameter!)
        trunkDetailScale = 0.56 + t * 0.1;
      } else if (dist < 20) {
        // Tier 1 · Close (10m–20m): rich sculpted botanical leaf clusters & forked boughs (~305 splats)
        const t = (dist - 10) / 10;
        lodTier = 1;
        trunkCount = 34;
        coreCount = 32;
        lobeCount = 114;
        tuftCount = 96;
        microRimCount = 30;
        radiusScale = 0.56 + t * 0.16; // 0.56..0.72
        trunkDetailScale = 0.66 + t * 0.12;
      } else if (dist < 34) {
        // Tier 2 · Near-Mid (20m–34m): crisp scalloped mid-range foliage (~166 splats)
        const t = (dist - 20) / 14;
        lodTier = 2;
        trunkCount = 20;
        coreCount = 22;
        lobeCount = 66;
        tuftCount = 50;
        microRimCount = 8;
        radiusScale = 0.72 + t * 0.16; // 0.72..0.88
        trunkDetailScale = 0.78 + t * 0.12;
      } else if (dist < 56) {
        // Tier 3 · Mid (34m–56m): balanced medium silhouette (~78 splats)
        const t = (dist - 34) / 22;
        lodTier = 3;
        trunkCount = 12;
        coreCount = 14;
        lobeCount = 32;
        tuftCount = 20;
        microRimCount = 0;
        radiusScale = 0.88 + t * 0.2; // 0.88..1.08
        trunkDetailScale = 0.9 + t * 0.12;
      } else if (dist < 84) {
        // Tier 4 · Far (56m–84m): compact broad silhouette (~32 splats)
        const t = (dist - 56) / 28;
        lodTier = 4;
        trunkCount = 6;
        coreCount = 8;
        lobeCount = 12;
        tuftCount = 6;
        microRimCount = 0;
        radiusScale = 1.08 + t * 0.24; // 1.08..1.32
        trunkDetailScale = 1.05;
      } else {
        // Tier 5 · Horizon (84m–118m): ultra-light distant canopy proxy (~14 splats)
        lodTier = 5;
        trunkCount = 3;
        coreCount = 4;
        lobeCount = 5;
        tuftCount = 2;
        microRimCount = 0;
        radiusScale = 1.48;
        trunkDetailScale = 1.15;
      }

      // Progressive tree destruction: strip leaves FIRST leaving bare branching trunk, then short stump!
      if (tree.stump) {
        trunkCount = Math.min(trunkCount, 6);
        coreCount = 0;
        lobeCount = 0;
        tuftCount = 0;
        microRimCount = 0;
      } else if (tree.leafRatio <= 0.04) {
        trunkCount = Math.min(34, Math.round(trunkCount * 1.15));
        coreCount = 0;
        lobeCount = 0;
        tuftCount = 0;
        microRimCount = 0;
      } else if (tree.leafRatio < 0.96) {
        const lf = Math.max(0.18, tree.leafRatio);
        coreCount = Math.round(coreCount * lf);
        lobeCount = Math.round(lobeCount * lf);
        tuftCount = Math.round(tuftCount * lf);
        microRimCount = Math.round(microRimCount * lf);
      }

      const totalNeeded = trunkCount + coreCount + lobeCount + tuftCount + microRimCount;
      if (writeIdx + totalNeeded > budget) break;

      const pal = TREE_PALETTES[tree.paletteKind];
      const rnd = seededRand(tree.seed + 777);
      const treePhase = (tree.wx * 0.19 + tree.wz * 0.17 + (tree.seed % 31) * 0.21) % (Math.PI * 2);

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

      // Proportional tree geometry (scales cleanly for BOTH 3.5m park trees AND 11m tall wild pines!)
      const crownBaseY = tree.wy + tree.h * 0.30;
      const crownH = tree.h * 0.72;
      const crownR = Math.max(1.15, tree.w * 0.44);
      const isPine = tree.paletteKind === 'pine';

      if (tree.stump) {
        const stumpDiam = Math.max(0.36, Math.min(0.95, tree.w * 0.19)) * trunkDetailScale;
        for (let si = 0; si < trunkCount; si++) {
          const f = si / Math.max(1, trunkCount - 1);
          writeSplat(
            writeIdx++,
            tree.wx + (rnd() - 0.5) * 0.08,
            tree.wy + 0.14 + f * 0.58,
            tree.wz + (rnd() - 0.5) * 0.08,
            stumpDiam * (1.15 - f * 0.24),
            0.0,
            si % 2 === 0 ? pal.trunkDark : pal.trunkLight,
            0.88,
            -(1.0 + rnd() * 6.0),
            treePhase,
          );
        }
        continue;
      }

      // (A) SOLID TAPERED BARK TRUNK (multi-strand fine bark strips up close!) + ROOT FLARES + FORKED BOUGHS
      const isBareTree = tree.leafRatio <= 0.04;
      const trunkH = tree.h * (isBareTree ? 0.58 : 0.48);
      const trunkDiamBase = Math.max(0.42, Math.min(1.12, tree.w * 0.2));
      const rootFlareCount = lodTier === 0 ? 6 : lodTier === 1 ? 4 : 0;
      const boughSplats =
        lodTier === 0
          ? Math.max(isBareTree ? 18 : 14, Math.floor((trunkCount - rootFlareCount) * (isBareTree ? 0.5 : 0.38)))
          : lodTier === 1
            ? Math.max(isBareTree ? 10 : 8, Math.floor((trunkCount - rootFlareCount) * (isBareTree ? 0.46 : 0.34)))
            : lodTier === 2
              ? isBareTree
                ? 5
                : 3
              : 0;
      const mainTrunkSteps = Math.max(3, trunkCount - rootFlareCount - boughSplats);
      const leanX = (rnd() - 0.5) * 0.14 * crownR;
      const leanZ = (rnd() - 0.5) * 0.14 * crownR;
      // Up close (Tier 0 & 1), braid 2 fine bark ridges around the core trunk instead of stacking 1 fat sphere!
      const barkStrands = lodTier === 0 ? 2 : 1;
      const trunkHeightRows = Math.max(3, Math.ceil(mainTrunkSteps / barkStrands));

      for (let ti = 0; ti < mainTrunkSteps; ti++) {
        const row = Math.floor(ti / barkStrands);
        const strand = ti % barkStrands;
        const frac = row / Math.max(1, trunkHeightRows - 1);
        const flare = frac < 0.18 ? 1.32 - frac * 1.65 : 1.0 - frac * 0.36;
        const minOverlapDiam = (trunkH / trunkHeightRows) * (lodTier <= 1 ? 1.85 : 2.1);
        const diam = Math.max(minOverlapDiam, trunkDiamBase * flare * trunkDetailScale);
        const strandAng = strand * Math.PI + frac * 2.2 + tree.seed * 0.5;
        const strandOff = barkStrands > 1 ? trunkDiamBase * 0.22 * (1 - frac * 0.35) : 0;
        const tx = tree.wx + leanX * frac * frac + Math.cos(strandAng) * strandOff;
        const ty = tree.wy + 0.15 + frac * trunkH;
        const tz = tree.wz + leanZ * frac * frac + Math.sin(strandAng) * strandOff;
        const barkHex = (ti + strand) % 3 === 0 ? pal.trunkLight : pal.trunkDark;
        writeSplat(writeIdx++, tx, ty, tz, diam, frac * 0.03, barkHex, 0.9 + rnd() * 0.16, -(1.0 + rnd() * 8.0), treePhase);
      }

      // Close-Up gnarled buttress root flares anchoring the trunk organically into the grass!
      for (let ri = 0; ri < rootFlareCount; ri++) {
        const ra = (ri / rootFlareCount) * Math.PI * 2 + rnd() * 0.45;
        const rOff = trunkDiamBase * (0.42 + rnd() * 0.24);
        writeSplat(
          writeIdx++,
          tree.wx + Math.cos(ra) * rOff,
          tree.wy + 0.12 + rnd() * 0.1,
          tree.wz + Math.sin(ra) * rOff,
          trunkDiamBase * 0.42 * trunkDetailScale,
          0.0,
          pal.trunkDark,
          0.86 + rnd() * 0.12,
          -(1.0 + rnd() * 8.0),
          treePhase,
        );
      }

      // Forked upper boughs & secondary limbs branching cleanly into the canopy
      const forkBaseX = tree.wx + leanX;
      const forkBaseY = tree.wy + trunkH * 0.82;
      const forkBaseZ = tree.wz + leanZ;
      const forkArms = lodTier === 0 ? 4 : lodTier === 1 ? 3 : 2;
      for (let bi = 0; bi < boughSplats; bi++) {
        const arm = bi % forkArms;
        const armAngle = (arm / forkArms) * Math.PI * 2 + tree.seed * 0.37 + Math.sin(bi * 1.3) * 0.16;
        const step = Math.floor(bi / forkArms) / Math.max(1, Math.ceil(boughSplats / forkArms));
        const reach = (0.18 + step * 0.5) * crownR;
        const bx = forkBaseX + Math.cos(armAngle) * reach;
        const by = forkBaseY + (0.06 + step * 0.32) * crownH;
        const bz = forkBaseZ + Math.sin(armAngle) * reach;
        const bDiam = trunkDiamBase * (0.52 - step * 0.22) * trunkDetailScale;
        writeSplat(
          writeIdx++,
          bx,
          by,
          bz,
          bDiam,
          0.06 + step * 0.12,
          bi % 2 === 0 ? pal.trunkDark : pal.trunkLight,
          0.94,
          -(1.0 + rnd() * 8.0),
          treePhase,
        );
      }

      // 5 nested organic canopy lobes (tightly overlapping so there are ZERO sky holes even 2m away!)
      const lobes = isPine
        ? [
            { ox: 0, oy: 0.20, oz: 0, r: 0.94 },
            { ox: 0, oy: 0.42, oz: 0, r: 0.78 },
            { ox: 0, oy: 0.64, oz: 0, r: 0.60 },
            { ox: 0, oy: 0.84, oz: 0, r: 0.38 },
            { ox: 0.08, oy: 0.32, oz: -0.08, r: 0.74 },
          ]
        : [
            { ox: 0, oy: 0.48, oz: 0, r: 0.92 },
            { ox: -0.32, oy: 0.32, oz: 0.20, r: 0.72 },
            { ox: 0.32, oy: 0.35, oz: -0.18, r: 0.70 },
            { ox: -0.12, oy: 0.70, oz: -0.18, r: 0.68 },
            { ox: 0.18, oy: 0.66, oz: 0.22, r: 0.66 },
          ];

      // (B) LAYER 1: COMPACT SHADED INNER CORE (seals interior sky gaps without bloating the outer silhouette!)
      for (let i = 0; i < coreCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = rnd() * 0.46 * crownR * lobe.r;
        const hNorm = Math.max(0.08, Math.min(0.90, lobe.oy + Math.cos(phi) * 0.24));
        const sx = tree.wx + leanX + lobe.ox * crownR * 0.78 + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR * 0.78 + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.40 + rnd() * 0.16) * crownR * lobe.r * Math.min(1.55, radiusScale * 1.12);
        const hex = hNorm < 0.30 ? pal.deep : hNorm < 0.62 ? pal.dark : pal.mid;
        writeSplat(writeIdx++, sx, sy, sz, diam, 0.32 + hNorm * 0.22, hex, 0.98, rnd() * 6.28, treePhase);
      }

      // (C) LAYER 2: FINE SCULPTED MID-BODY LEAF CLUSTERS (shrinks finely & multiplies dramatically up close!)
      for (let i = 0; i < lobeCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = (0.34 + 0.50 * Math.pow(rnd(), 0.62)) * crownR * lobe.r;
        const hNorm = Math.max(0.05, Math.min(0.96, lobe.oy + Math.cos(phi) * 0.31));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.24 + rnd() * 0.13) * crownR * Math.max(0.62, lobe.r) * radiusScale;
        const swayW = Math.min(1.0, 0.42 + hNorm * 0.55);

        const sunBias = hNorm * 0.60 + (Math.cos(theta + 0.85) * 0.5 + 0.5) * 0.40;
        let hex: number;
        if (sunBias < 0.20) hex = pal.deep;
        else if (sunBias < 0.44) hex = pal.dark;
        else if (sunBias < 0.72) hex = pal.mid;
        else hex = pal.light;

        writeSplat(writeIdx++, sx, sy, sz, diam, swayW, hex, 0.96 + rnd() * 0.12, rnd() * 6.28, treePhase);
      }

      // (D) LAYER 3: CRISP SUNLIT OUTER LEAF SPRAYS (scalloped fine leaf tufts that visibly rustle in the wind!)
      for (let i = 0; i < tuftCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = (0.64 + 0.34 * rnd()) * crownR * lobe.r;
        const hNorm = Math.max(0.05, Math.min(0.99, lobe.oy + Math.cos(phi) * 0.34));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.16 + rnd() * 0.10) * crownR * Math.max(0.65, lobe.r) * radiusScale;
        const swayW = Math.min(1.12, 0.58 + hNorm * 0.54);

        const sunBias = hNorm * 0.62 + (Math.cos(theta + 0.85) * 0.5 + 0.5) * 0.38;
        let hex: number;
        if (sunBias < 0.25) hex = pal.dark;
        else if (sunBias < 0.52) hex = pal.mid;
        else if (sunBias < 0.78) hex = pal.light;
        else hex = pal.rim;

        writeSplat(writeIdx++, sx, sy, sz, diam, swayW, hex, 0.98 + rnd() * 0.12, rnd() * 6.28, treePhase);
      }

      // (E) LAYER 4 (CLOSE-UP Tiers 0–2): DELICATE SHIMMERING MICRO-LEAF & BLOSSOM TIPS!
      for (let i = 0; i < microRimCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(0.05 + 0.95 * rnd());
        const rad = (0.76 + 0.30 * rnd()) * crownR * lobe.r;
        const hNorm = Math.max(0.24, Math.min(1.04, lobe.oy + Math.cos(phi) * 0.38));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.11 + rnd() * 0.06) * crownR * Math.max(0.72, lobe.r) * Math.min(1.0, radiusScale * 1.25);
        const hex = rnd() < 0.68 ? pal.rim : pal.light;
        writeSplat(writeIdx++, sx, sy, sz, diam, 1.12, hex, 1.04 + rnd() * 0.10, rnd() * 6.28, treePhase);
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
          : [0xfff0ab, 0xdea032, 0xc2db67];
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
    cameraX?: number;
    cameraZ?: number;
    windSway?: number;
    floraGroup: THREE.Object3D;
    townsGroup: THREE.Object3D;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
  }): void => {
    const {
      timeSec,
      playerX,
      playerY,
      playerZ,
      cameraX = playerX,
      cameraZ = playerZ,
      windSway = 1.0,
      floraGroup,
      townsGroup,
      config,
      solarPhase,
    } = params;
    foliageMat.uniforms.uWindTime.value = timeSec;
    foliageMat.uniforms.uWindStrength.value = Math.max(0.35, Math.min(4.0, windSway));

    const gain = foliageMat.uniforms.uLightGain.value as THREE.Vector3;
    if (solarPhase === 'night') {
      gain.set(0.42, 0.46, 0.68);
    } else if (solarPhase === 'dusk' || solarPhase === 'dawn') {
      gain.set(1.04, 0.80, 0.66);
    } else {
      gain.set(1.0, 1.0, 0.96);
    }

    const enableWorldSplats =
      config.preset !== 'off' && config.volumetricSplatWorld !== false;

    const targetFoliageBudget =
      enableWorldSplats && config.targets.flora
        ? FOLIAGE_BUDGET_BY_DENSITY[config.splatVfxDensity] ?? 0
        : 0;

    const movedSq =
      Number.isFinite(lastBakeX) && Number.isFinite(lastBakeZ)
        ? (playerX - lastBakeX) ** 2 + (playerZ - lastBakeZ) ** 2
        : Infinity;
    const camMovedSq =
      Number.isFinite(lastBakeCamX) && Number.isFinite(lastBakeCamZ)
        ? (cameraX - lastBakeCamX) ** 2 + (cameraZ - lastBakeCamZ) ** 2
        : Infinity;
    const floraCountNow = floraGroup.children.length;
    const townCountNow = townsGroup.children.length;

    if (
      targetFoliageBudget !== lastBakeBudget ||
      (targetFoliageBudget > 0 &&
        (movedSq > 4.84 || camMovedSq > 6.76 || floraCountNow !== lastFloraChildCount || townCountNow !== lastTownChildCount))
    ) {
      lastBakeX = playerX;
      lastBakeZ = playerZ;
      lastBakeCamX = cameraX;
      lastBakeCamZ = cameraZ;
      lastBakeBudget = targetFoliageBudget;
      lastFloraChildCount = floraCountNow;
      lastTownChildCount = townCountNow;
      bakeNearbyVolumetricTrees(playerX, playerZ, cameraX, cameraZ, floraGroup, townsGroup, targetFoliageBudget);
    }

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

  const invalidateCache = (): void => {
    lastBakeX = Number.NaN;
    lastBakeZ = Number.NaN;
    lastBakeCamX = Number.NaN;
    lastBakeCamZ = Number.NaN;
    lastFloraChildCount = -1;
  };

  const getAverageSplatDiameter = (): number => {
    if (foliageSplatCount <= 0) return 0;
    let sum = 0;
    for (let i = 0; i < foliageSplatCount; i++) {
      sum += metaArr[i * 4];
    }
    return sum / foliageSplatCount;
  };

  return {
    foliageMesh,
    motesMesh,
    update,
    invalidateCache,
    getFoliageSplatCount: () => foliageSplatCount,
    getAverageSplatDiameter,
    dispose,
  };
}
