import * as THREE from 'three';
import type { PixelStylePrefs, SplatVfxDensityId } from '../types/pet';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

export const MAX_VOLUMETRIC_FOLIAGE_SPLATS = 6400;
export const MAX_AMBIENT_WORLD_MOTES = 140;

const FOLIAGE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 1800,
  medium: 3800,
  high: 6400,
};

const MOTE_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 36,
  medium: 78,
  high: 130,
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
  // Reversible hiding hook so the 2D paper cutout hides ONLY while replaced by a 3D volumetric crown!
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
  { dark: number; mid: number; light: number; rim: number; trunk: number }
> = {
  emerald: {
    dark: 0x1e5c45,
    mid: 0x34a853,
    light: 0x70cf55,
    rim: 0xc5f26d,
    trunk: 0x6b452d,
  },
  pine: {
    dark: 0x1a4745,
    mid: 0x2b7a64,
    light: 0x4ca67e,
    rim: 0x8ad69f,
    trunk: 0x5c3c2c,
  },
  autumn: {
    dark: 0x8f3a24,
    mid: 0xde6f2c,
    light: 0xf7a93b,
    rim: 0xffe478,
    trunk: 0x633f2b,
  },
  sakura: {
    dark: 0x994a75,
    mid: 0xe67eb0,
    light: 0xffb3d4,
    rim: 0xffe8f3,
    trunk: 0x66433b,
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

export interface PixelSplatWorld3D {
  foliageMesh: THREE.InstancedMesh;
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

/**
 * Single-Draw-Call 3D Volumetric Point-Cloud Tree Canopies & Ambient Floating World Splat Motes.
 *
 * When Ink-Style + volumetricSplatWorld is active:
 * 1. Replaces nearby 2D paper-billboard trees (both wilderness & city park/boulevard trees)
 *    with lush multi-layered 3D Gaussian-Splat-inspired volumetric pixel leaf crowns + voxel trunks
 *    that catch true 3D sunlight, depth-reconstructed edges, and gentle GPU wind sway!
 * 2. Surrounds the player with drifting 3D sunlit dust motes / blossom petals / nocturnal lantern fireflies.
 * 3. Reversibly restores every 2D tree billboard instantaneously when toggled OFF.
 */
export function createPixelSplatWorld3D(scene: THREE.Scene): PixelSplatWorld3D {
  // 1. Volumetric 3D Point-Cloud Foliage InstancedMesh (lush overlapping sculpted cubes with GPU wind sway!)
  const foliageGeo = new THREE.BoxGeometry(0.56, 0.56, 0.56);
  const windTimeUniform = { value: 0 };
  const foliageMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
  });
  foliageMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float swayAmt = clamp((instPos.y - 1.2) * 0.04, 0.0, 0.14);
          transformed.x += sin(uWindTime * 2.1 + instPos.x * 0.7 + instPos.z * 0.5) * swayAmt;
          transformed.z += cos(uWindTime * 1.7 + instPos.z * 0.65 - instPos.x * 0.4) * swayAmt;
        #endif`,
      );
  };

  const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, MAX_VOLUMETRIC_FOLIAGE_SPLATS);
  foliageMesh.count = 0;
  foliageMesh.visible = false;
  foliageMesh.frustumCulled = false;
  foliageMesh.castShadow = false;
  foliageMesh.receiveShadow = true;
  foliageMesh.name = 'pixelSplatVolumetricFoliage';
  tagSceneCategory3D(foliageMesh, 'flora');
  scene.add(foliageMesh);

  // 2. Subtle Ambient World 3D Point-Cloud Motes (soft golden pollen / sunset embers / night fireflies)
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

  // Pre-seeded deterministic ambient mote orbits around player
  const moteSeeds = Array.from({ length: MAX_AMBIENT_WORLD_MOTES }, (_, i) => {
    const rnd = seededRand(9001 + i * 73);
    return {
      ox: (rnd() - 0.5) * 48,
      oy: 0.7 + rnd() * 9.5,
      oz: (rnd() - 0.5) * 48,
      phase: rnd() * Math.PI * 2,
      speed: 0.45 + rnd() * 0.95,
      scale: 0.65 + rnd() * 0.95,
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
  let lastSolarPhase: string = '';
  let foliageSplatCount = 0;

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
      foliageMesh.count = 0;
      foliageMesh.visible = false;
      return;
    }

    const MAX_RADIUS = 56;
    const MAX_RADIUS_SQ = MAX_RADIUS * MAX_RADIUS;
    const candidates: ResolvedTreeCandidate[] = [];

    // 1. Collect wilderness trees from floraGroup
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

    // 2. Collect town park & boulevard trees from townsGroup Instanced_town_greenery meshes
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
      // Close trees get lush, dense, cohesive 54-splat crowns; mid-distance trees get crisp 32-splat crowns
      const isNear = tree.distSq < 32 * 32;
      const leafSplats = isNear ? 54 : 32;
      const trunkBlocks = 4;
      if (writeIdx + leafSplats + trunkBlocks > budget) break;

      const pal = TREE_PALETTES[tree.paletteKind];
      const rnd = seededRand(tree.seed + 777);

      // Hide replaced 2D paper billboard cleanly!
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

      // (A) Sculpted Voxel Trunk
      const trunkH = tree.h * 0.42;
      const trunkW = Math.max(0.32, Math.min(0.68, tree.w * 0.14));
      for (let ti = 0; ti < trunkBlocks; ti++) {
        const frac = (ti + 0.5) / trunkBlocks;
        const taper = 1.15 - frac * 0.35;
        dummy.position.set(
          tree.wx + (rnd() - 0.5) * 0.08,
          tree.wy + frac * trunkH,
          tree.wz + (rnd() - 0.5) * 0.08,
        );
        dummy.rotation.set(0, ti * 0.4, 0);
        dummy.scale.set(
          (trunkW / 0.46) * taper,
          (trunkH / trunkBlocks / 0.46) * 1.12,
          (trunkW / 0.46) * taper,
        );
        dummy.updateMatrix();
        foliageMesh.setMatrixAt(writeIdx, dummy.matrix);
        tmpColor.setHex(pal.trunk).multiplyScalar(0.84 + frac * 0.28);
        foliageMesh.setColorAt(writeIdx, tmpColor);
        writeIdx++;
      }

      // (B) Sculpted Cohesive Multi-Lobe 3D Volumetric Point-Cloud Foliage Crown (ZERO floating gaps!)
      const crownBaseY = tree.wy + tree.h * 0.34;
      const crownH = tree.h * 0.66;
      const crownR = Math.max(1.12, tree.w * 0.42);
      const isPine = tree.paletteKind === 'pine';

      // Overlapping core + 3 tight sculpted foliage lobes so canopy reads as a lush, full 3D Ink-Studio silhouette!
      const lobes = [
        { ox: 0, oy: 0.46, oz: 0, r: 0.92 },
        { ox: -0.28, oy: 0.30, oz: 0.22, r: 0.68 },
        { ox: 0.28, oy: 0.34, oz: -0.20, r: 0.66 },
        { ox: 0.04, oy: 0.72, oz: 0.05, r: 0.64 },
      ];

      for (let li = 0; li < leafSplats; li++) {
        const lobe = lobes[li % lobes.length];
        const u = rnd();
        const v = rnd();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        // Tight cohesive distribution (inner core blocks + sculpted outer foliage bumps, zero detached chunks!)
        const isCoreFill = li < 12;
        const radial = isCoreFill
          ? rnd() * 0.42 * crownR * lobe.r
          : (0.36 + 0.46 * Math.pow(rnd(), 0.65)) * crownR * lobe.r;
        const hNorm = Math.max(0.02, Math.min(0.98, lobe.oy + Math.cos(phi) * 0.34));
        const pineTaper = isPine ? Math.max(0.24, 1.15 - hNorm * 0.9) : 1.0;

        const sx = tree.wx + lobe.ox * crownR + Math.sin(phi) * Math.cos(theta) * radial * pineTaper;
        const sy = crownBaseY + hNorm * crownH;
        const sz = tree.wz + lobe.oz * crownR + Math.sin(phi) * Math.sin(theta) * radial * pineTaper;

        const splatSize = isCoreFill
          ? (1.35 + rnd() * 0.45) * Math.min(1.5, crownR * 0.56)
          : (0.95 + rnd() * 0.62) * Math.min(1.45, crownR * 0.54);

        dummy.position.set(sx, sy, sz);
        dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
        dummy.scale.set(
          splatSize * (0.9 + rnd() * 0.25),
          splatSize * (0.8 + rnd() * 0.28),
          splatSize * (0.9 + rnd() * 0.25),
        );
        dummy.updateMatrix();
        foliageMesh.setMatrixAt(writeIdx, dummy.matrix);

        // Directional painterly color ramp: lush cool forest underside -> sunlit golden-lime crown highlights!
        const sunBias = hNorm * 0.68 + (Math.cos(theta - 0.7) * 0.5 + 0.5) * 0.32;
        if (sunBias < 0.28) {
          tmpColor.setHex(pal.dark);
        } else if (sunBias < 0.58) {
          tmpColor.setHex(pal.mid);
        } else if (sunBias < 0.82) {
          tmpColor.setHex(pal.light);
        } else {
          tmpColor.setHex(pal.rim);
        }
        tmpColor.multiplyScalar(0.94 + rnd() * 0.12);
        foliageMesh.setColorAt(writeIdx, tmpColor);
        writeIdx++;
      }
    }

    touchedTownMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });

    foliageSplatCount = writeIdx;
    foliageMesh.count = writeIdx;
    foliageMesh.visible = writeIdx > 0;
    if (writeIdx > 0) {
      foliageMesh.instanceMatrix.needsUpdate = true;
      if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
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
    windTimeUniform.value = timeSec;

    const enableWorldSplats =
      config.preset !== 'off' && config.volumetricSplatWorld !== false;

    // 1. 3D Volumetric Point-Cloud Foliage Canopies (only active when flora category is ON!)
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

    // 2. 3D Ambient Floating World Splat Motes (active when vfx category is ON & volumetricSplatWorld is ON!)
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
      // Seamless toroidal wrap around player so motes stay evenly distributed as you walk!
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
    foliageGeo.dispose();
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
