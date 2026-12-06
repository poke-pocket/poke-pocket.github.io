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
export const MAX_VOLUMETRIC_FOLIAGE_SPLATS = 26000;
export const MAX_AMBIENT_WORLD_MOTES = 140;

const FOLIAGE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 8000,
  medium: 16500,
  high: 26000,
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
in vec2 aMeta; // x = worldDiameter, y = windSwayWeight (0 = trunk, 1 = outer leaves)

uniform float uWindTime;

out vec2 vQuad;
out vec3 vColor;

void main() {
  vec3 worldPos = aCenter;
  float swayW = aMeta.y;
  if (swayW > 0.01) {
    float ph = worldPos.x * 0.55 + worldPos.z * 0.45;
    worldPos.x += sin(uWindTime * 1.9 + ph) * 0.075 * swayW;
    worldPos.z += cos(uWindTime * 1.6 + ph * 0.85) * 0.055 * swayW;
    worldPos.y += sin(uWindTime * 2.3 + ph * 1.2) * 0.025 * swayW;
  }

  vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
  float diameter = aMeta.x;
  mvCenter.xy += position.xy * diameter;
  gl_Position = projectionMatrix * mvCenter;

  vQuad = position.xy * 2.0; // -1..+1
  vColor = aColor;
}
`;

const GAUSSIAN_SPLAT_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vQuad;
in vec3 vColor;

uniform vec3 uLightGain;

out vec4 fragColor;

void main() {
  // Crisp round Gaussian splat footprint (slightly fuller cutoff 0.34 so overlapping canopy blobs seal seamlessly!)
  float r2 = dot(vQuad, vQuad);
  if (r2 > 1.0) discard;
  float g = exp(-1.55 * r2);
  if (g < 0.34) discard;

  // Soft sunlit dome lighting (NOTE: vColor is ALREADY linear from THREE.Color.setHex() — NEVER double-pow!)
  vec3 domeN = vec3(vQuad.x, vQuad.y, sqrt(max(0.0, 1.0 - r2)));
  float ndl = dot(domeN, normalize(vec3(-0.36, 0.74, 0.56)));
  float shade = mix(0.74, 1.32, smoothstep(-0.35, 0.85, ndl));

  vec3 linCol = max(vColor, vec3(0.0)) * shade * uLightGain;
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
  invalidateCache: () => void;
  getFoliageSplatCount: () => number;
  dispose: () => void;
}

export function createPixelSplatWorld3D(scene: THREE.Scene): PixelSplatWorld3D {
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

    const MAX_RADIUS = 116;
    const MAX_RADIUS_SQ = MAX_RADIUS * MAX_RADIUS;
    const candidates: ResolvedTreeCandidate[] = [];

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
      const dx = wx - px;
      const dz = wz - pz;
      const distSq = dx * dx + dz * dz;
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
      // 5-Tier Distance-Driven Gaussian-Splat Detail LOD:
      // Closer trees receive MUCH denser, smaller sculpted spheres + root flares + forked boughs + sunlit micro-leaf clusters;
      // Farther trees smoothly drop sphere count while enlarging disc radii to keep one seamless unified silhouette to 116m!
      const dSq = tree.distSq;
      let lodTier: 0 | 1 | 2 | 3 | 4;
      let trunkCount: number;
      let coreCount: number;
      let lobeCount: number;
      let tuftCount: number;
      let microRimCount: number;
      let radiusCompensation: number;

      if (dSq < 16 * 16) {
        // Tier 0 · Hero Close-Up (< 16m): ultra-rich Inkwell Rebirth detail (~284 splats/tree!)
        lodTier = 0;
        trunkCount = 30;
        coreCount = 34;
        lobeCount = 108;
        tuftCount = 84;
        microRimCount = 28;
        radiusCompensation = 0.92;
      } else if (dSq < 32 * 32) {
        // Tier 1 · Near (16m–32m): lush sculpted 3-layer detail (~164 splats/tree)
        lodTier = 1;
        trunkCount = 20;
        coreCount = 24;
        lobeCount = 66;
        tuftCount = 46;
        microRimCount = 8;
        radiusCompensation = 1.0;
      } else if (dSq < 54 * 54) {
        // Tier 2 · Mid (32m–54m): balanced medium splats (~84 splats/tree)
        lodTier = 2;
        trunkCount = 12;
        coreCount = 14;
        lobeCount = 36;
        tuftCount = 22;
        microRimCount = 0;
        radiusCompensation = 1.15;
      } else if (dSq < 84 * 84) {
        // Tier 3 · Far (54m–84m): compact broad silhouette (~34 splats/tree)
        lodTier = 3;
        trunkCount = 6;
        coreCount = 8;
        lobeCount = 14;
        tuftCount = 6;
        microRimCount = 0;
        radiusCompensation = 1.38;
      } else {
        // Tier 4 · Horizon (84m–116m): ultra-light mist proxy (~14 splats/tree)
        lodTier = 4;
        trunkCount = 3;
        coreCount = 4;
        lobeCount = 5;
        tuftCount = 2;
        microRimCount = 0;
        radiusCompensation = 1.68;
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
        const stumpDiam = Math.max(0.42, Math.min(1.15, tree.w * 0.22));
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
          );
        }
        continue;
      }

      // (A) SOLID CONTINUOUS TAPERED TRUNK + ROOT FLARES (Tier 0) + FORKED UPPER BOUGHS
      const isBareTree = tree.leafRatio <= 0.04;
      const trunkH = tree.h * (isBareTree ? 0.58 : 0.46);
      const trunkDiamBase = Math.max(0.46, Math.min(1.25, tree.w * 0.22));
      const rootFlareCount = lodTier === 0 ? 4 : 0;
      const boughSplats =
        lodTier <= 1
          ? Math.max(isBareTree ? 8 : 4, Math.floor((trunkCount - rootFlareCount) * (isBareTree ? 0.46 : 0.32)))
          : lodTier === 2
            ? isBareTree
              ? 4
              : 2
            : 0;
      const mainTrunkSteps = Math.max(3, trunkCount - rootFlareCount - boughSplats);
      const leanX = (rnd() - 0.5) * 0.14 * crownR;
      const leanZ = (rnd() - 0.5) * 0.14 * crownR;

      for (let ti = 0; ti < mainTrunkSteps; ti++) {
        const frac = ti / Math.max(1, mainTrunkSteps - 1);
        const flare = frac < 0.18 ? 1.38 - frac * 1.9 : 1.0 - frac * 0.34;
        // Guarantee overlap >= 70% even on tall 11m trunks across ALL 5 LOD tiers!
        const minOverlapDiam = (trunkH / mainTrunkSteps) * 2.15;
        const diam = Math.max(minOverlapDiam, trunkDiamBase * flare);
        const tx = tree.wx + leanX * frac * frac;
        const ty = tree.wy + 0.15 + frac * trunkH;
        const tz = tree.wz + leanZ * frac * frac;
        const barkHex = ti % 3 === 0 ? pal.trunkLight : pal.trunkDark;
        writeSplat(writeIdx++, tx, ty, tz, diam, 0.0, barkHex, 0.92 + rnd() * 0.14);
      }

      // Hero Close-Up gnarled buttress root flares anchoring the trunk into the grass!
      for (let ri = 0; ri < rootFlareCount; ri++) {
        const ra = (ri / rootFlareCount) * Math.PI * 2 + rnd() * 0.5;
        const rOff = trunkDiamBase * (0.46 + rnd() * 0.18);
        writeSplat(
          writeIdx++,
          tree.wx + Math.cos(ra) * rOff,
          tree.wy + 0.16,
          tree.wz + Math.sin(ra) * rOff,
          trunkDiamBase * 0.58,
          0.0,
          pal.trunkDark,
          0.88 + rnd() * 0.10,
        );
      }

      // Forked upper boughs branching cleanly into the canopy (like Inkwell Rebirth's G.branch!)
      const forkBaseX = tree.wx + leanX;
      const forkBaseY = tree.wy + trunkH * 0.84;
      const forkBaseZ = tree.wz + leanZ;
      const forkArms = lodTier === 0 ? 3 : 2;
      for (let bi = 0; bi < boughSplats; bi++) {
        const arm = bi % forkArms;
        const armAngle = (arm / forkArms) * Math.PI * 2 + tree.seed * 0.37;
        const step = Math.floor(bi / forkArms) / Math.max(1, Math.ceil(boughSplats / forkArms));
        const reach = (0.20 + step * 0.42) * crownR;
        const bx = forkBaseX + Math.cos(armAngle) * reach;
        const by = forkBaseY + (0.08 + step * 0.28) * crownH;
        const bz = forkBaseZ + Math.sin(armAngle) * reach;
        const bDiam = trunkDiamBase * (0.64 - step * 0.22);
        writeSplat(writeIdx++, bx, by, bz, bDiam, 0.05, bi % 2 === 0 ? pal.trunkDark : pal.trunkLight, 0.94);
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

      // (B) LAYER 1: SOLID OPAQUE INNER CORE (seals interior gaps tightly across all 5 LOD tiers!)
      for (let i = 0; i < coreCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = rnd() * 0.44 * crownR * lobe.r;
        const hNorm = Math.max(0.08, Math.min(0.90, lobe.oy + Math.cos(phi) * 0.24));
        const sx = tree.wx + leanX + lobe.ox * crownR * 0.80 + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR * 0.80 + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.48 + rnd() * 0.20) * crownR * lobe.r * radiusCompensation;
        const hex = hNorm < 0.30 ? pal.deep : hNorm < 0.62 ? pal.dark : pal.mid;
        writeSplat(writeIdx++, sx, sy, sz, diam, 0.22, hex, 1.0);
      }

      // (C) LAYER 2: LUSH SCULPTED MID-BODY FOLIAGE DOMES (volumetric Inkwell Rebirth mass!)
      for (let i = 0; i < lobeCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = (0.32 + 0.48 * Math.pow(rnd(), 0.65)) * crownR * lobe.r;
        const hNorm = Math.max(0.05, Math.min(0.96, lobe.oy + Math.cos(phi) * 0.30));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.29 + rnd() * 0.15) * crownR * Math.max(0.65, lobe.r) * radiusCompensation;
        const swayW = Math.min(1.0, 0.28 + hNorm * 0.65);

        const sunBias = hNorm * 0.60 + (Math.cos(theta + 0.85) * 0.5 + 0.5) * 0.40;
        let hex: number;
        if (sunBias < 0.20) hex = pal.deep;
        else if (sunBias < 0.44) hex = pal.dark;
        else if (sunBias < 0.72) hex = pal.mid;
        else hex = pal.light;

        writeSplat(writeIdx++, sx, sy, sz, diam, swayW, hex, 0.96 + rnd() * 0.12);
      }

      // (D) LAYER 3: FINE CRISP SUNLIT OUTER LEAF TUFTS (painterly Inkwell Rebirth pixel detail!)
      for (let i = 0; i < tuftCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(2 * rnd() - 1);
        const rad = (0.60 + 0.34 * rnd()) * crownR * lobe.r;
        const hNorm = Math.max(0.05, Math.min(0.99, lobe.oy + Math.cos(phi) * 0.33));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.18 + rnd() * 0.12) * crownR * Math.max(0.68, lobe.r) * radiusCompensation;
        const swayW = Math.min(1.0, 0.42 + hNorm * 0.55);

        const sunBias = hNorm * 0.62 + (Math.cos(theta + 0.85) * 0.5 + 0.5) * 0.38;
        let hex: number;
        if (sunBias < 0.25) hex = pal.dark;
        else if (sunBias < 0.52) hex = pal.mid;
        else if (sunBias < 0.78) hex = pal.light;
        else hex = pal.rim;

        writeSplat(writeIdx++, sx, sy, sz, diam, swayW, hex, 0.98 + rnd() * 0.12);
      }

      // (E) LAYER 4 (HERO CLOSE-UP ONLY · Tier 0 & Tier 1): DELICATE SUNLIT MICRO-LEAF & BLOSSOM FLECKS!
      for (let i = 0; i < microRimCount; i++) {
        const lobe = lobes[i % lobes.length];
        const theta = rnd() * Math.PI * 2;
        const phi = Math.acos(0.15 + 0.85 * rnd()); // upper sunlit hemisphere!
        const rad = (0.76 + 0.28 * rnd()) * crownR * lobe.r;
        const hNorm = Math.max(0.32, Math.min(1.02, lobe.oy + Math.cos(phi) * 0.36));
        const sx = tree.wx + leanX + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * rad;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + leanZ + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * rad;
        const diam = (0.11 + rnd() * 0.06) * crownR * Math.max(0.75, lobe.r);
        const hex = rnd() < 0.68 ? pal.rim : pal.light;
        writeSplat(writeIdx++, sx, sy, sz, diam, 0.95, hex, 1.04 + rnd() * 0.10);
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
    floraGroup: THREE.Object3D;
    townsGroup: THREE.Object3D;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
  }): void => {
    const { timeSec, playerX, playerY, playerZ, floraGroup, townsGroup, config, solarPhase } = params;
    foliageMat.uniforms.uWindTime.value = timeSec;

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
    const floraCountNow = floraGroup.children.length;
    const townCountNow = townsGroup.children.length;

    if (
      targetFoliageBudget !== lastBakeBudget ||
      (targetFoliageBudget > 0 &&
        (movedSq > 20.25 || floraCountNow !== lastFloraChildCount || townCountNow !== lastTownChildCount))
    ) {
      lastBakeX = playerX;
      lastBakeZ = playerZ;
      lastBakeBudget = targetFoliageBudget;
      lastFloraChildCount = floraCountNow;
      lastTownChildCount = townCountNow;
      bakeNearbyVolumetricTrees(playerX, playerZ, floraGroup, townsGroup, targetFoliageBudget);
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
    lastFloraChildCount = -1;
  };

  return {
    foliageMesh,
    motesMesh,
    update,
    invalidateCache,
    getFoliageSplatCount: () => foliageSplatCount,
    dispose,
  };
}
