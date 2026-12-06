import type { ArenaSharedCtx } from './arenaTypesAndProps';
import * as THREE from 'three';
import { getBiomeTextures, getSeamlessBiomeAt3D } from '../../data/worldTextures3D';
import {
  createVoxelBoulder3D,
  createVoxelRoadSupply3D,
  createVoxelSignpost3D,
} from '../../world3d/voxelNatureAndCivic3D';
import {
  TERRACE_CELL,
  WATER_LEVEL_3D,
  WORLD_SECTOR_SIZE,
  getTerrainHeight3D,
  getWalkableSurfaceHeight3D,
  isNearAnyRoadOrRailForFlora3D,
  urbanGroundWeight3D,
  isUrbanWildTreeExcluded3D,
} from '../../data/survivorsTactics';
import { HIGHWAY_ROAD_WIDTH_3D, getNearestGeoHighwayProjection3D } from '../../utils/interCityHighwayGraph';
import { BILLBOARD_PITCH_TILT, UPRIGHT_QUAD_GEO, createLushTreeSprite3D } from './arenaTypesAndProps';
import {
  GLOBAL_FLORA_WEATHER_UNIFORMS,
  createWeatherFloraMaterial3D,
  syncGlobalBillboardOrientation3D,
} from '../../world3d/weatherFloraMaterial3D';
import {
  getActiveRogueWorldMap3D,
  sampleRogueGeography3D,
  type RoguePhysicalBiomeId,
} from '../../world3d/rogueWorldGen3D';
import {
  computeWildBoulderScale3D,
  computeWildPropScale3D,
  computeWildTreeScale3D,
} from '../../world3d/floraSizing3D';
import {
  pickEcologicalTreeSpriteIdx3D,
  resolveFloraEcologyAt3D,
} from '../../world3d/floraEcology3D';
import {
  alignFloraShadowToSlope3D,
  createFloraSilhouetteShadowMesh3D,
} from '../../world3d/dynamicSpriteShadow3D';
import {
  getActiveWorldDestructionManager3D,
  resolveRockMaterialForBiome,
  type DestructibleMaterialKind,
  type PropDestructionKind,
} from '../../world3d/worldDestructionState3D';
import type { BiomeId } from '../../data/worldTextures3D';

export interface DestructibleWorldPropRef {
  id: string;
  kind: PropDestructionKind;
  material: DestructibleMaterialKind;
  biome: BiomeId;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  scale: number;
  /** Physical ground collision radius (solid trunk for trees, boulder footprint for rocks; 0 for passable bushes) */
  colliderRadius: number;
  paletteKind?: 'emerald' | 'pine' | 'autumn' | 'sakura';
  rootObj: THREE.Object3D;
  shadowObj?: THREE.Object3D;
  billboardObj?: THREE.Mesh;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
}

/**
 * Pure circle-slide collision resolver against solid intact trees (trunk) and voxel boulders.
 * Skips destroyed props, tiny regrowing saplings, bushes, and obstacles cleanly below jumping/flying entities!
 */
export function resolveFloraPropCollisions3D(
  pos: { x: number; z: number },
  entityRadius: number,
  entityY: number,
  candidates: Iterable<DestructibleWorldPropRef>,
  ignoreAirClearance = false,
): boolean {
  let hit = false;
  for (const prop of candidates) {
    if (prop.colliderRadius <= 0) continue;
    if (!prop.rootObj.visible || prop.rootObj.userData?.destroyed) continue;
    const regrow = typeof prop.rootObj.userData?.regrowScale === 'number' ? prop.rootObj.userData.regrowScale : 1;
    if (regrow < 0.48) continue;
    // Allow jumping cleanly over low boulders or flying cleanly over tree canopies!
    const effHeight = prop.height * regrow;
    if (!ignoreAirClearance && entityY > prop.y + effHeight * (prop.kind === 'rock' ? 0.72 : 0.92)) {
      continue;
    }
    const minDist = entityRadius + prop.colliderRadius * regrow;
    const dx = pos.x - prop.x;
    const dz = pos.z - prop.z;
    const dSq = dx * dx + dz * dz;
    if (dSq >= minDist * minDist) continue;
    hit = true;
    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      const push = minDist - d;
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    } else {
      pos.x += minDist;
    }
  }
  return hit;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function createArenaFloraStreamer3D(rawCtx: Record<string, any>) {
  const {
    chunkState,
    cattailMat,
    farTerrainGeo,
    farTerrainMesh,
    farWaterPlaneMesh,
    floatingLilyPads,
    floraGroup,
    isInsideAnyTownPlaza,
    lilyGeo,
    lilyMat,
    lotusMat,
    midTerrainGeo,
    midTerrainMesh,
    prefsRef,
    selectedBiome,
    terrainGeo,
    terrainMesh,
    terrainPosAttr,
    waterPlaneMesh,
  } = rawCtx as ArenaSharedCtx;

  const getSharedFloraMat = (t: THREE.Texture, alphaTest = 0.15) =>
    createWeatherFloraMaterial3D(t, alphaTest);
  const floraBillboards = new Set<THREE.Mesh>();
  let lastBbYaw = 999;
  let lastBbPitch = 999;
  const windClock = 0;
  const syncFloraBillboards = (yaw: number, pitch: number, windT = windClock) => {
    lastBbYaw = yaw;
    lastBbPitch = pitch;
    const tiltX = -pitch * BILLBOARD_PITCH_TILT;
    syncGlobalBillboardOrientation3D(yaw, tiltX);
    const windMult = GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway.value;
    const windLean = Math.max(0, windMult - 1.2) * 0.036;
    const windFreqScale = 1 + Math.max(0, windMult - 1.0) * 0.42;
    for (const bb of floraBillboards) {
      const amp = bb.userData.swayAmp as number | undefined;
      let swayZ = 0;
      if (amp) {
        const freq = ((bb.userData.swayFreq as number | undefined) ?? 2.1) * windFreqScale;
        const phase = (bb.userData.swayPhase as number | undefined) ?? 0;
        const shake = (bb.userData.shakeTimer as number | undefined) ?? 0;
        const shakeOffset = shake > 0 ? Math.sin(windT * 42) * 0.16 * shake : 0;
        swayZ = Math.sin(windT * freq + phase) * amp * Math.min(3.4, windMult) - windLean + shakeOffset;
      }
      bb.rotation.set(tiltX, yaw, swayZ, 'YXZ');
    }
    for (const lp of floatingLilyPads) {
      lp.mesh.position.y = lp.baseY + Math.sin(windT * 1.9 + lp.phase) * (0.022 * Math.min(2.2, windMult));
    }
  };
  const makeUprightProp = (
    t: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    alphaTest = 0.15,
    swayAmp = 0,
    swayFreq = 2.2,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(UPRIGHT_QUAD_GEO, getSharedFloraMat(t, alphaTest));
    m.rotation.order = 'YXZ';
    m.rotation.set(
      lastBbPitch < 100 ? -lastBbPitch * BILLBOARD_PITCH_TILT : -0.24 * BILLBOARD_PITCH_TILT,
      lastBbYaw < 100 ? lastBbYaw : 0,
      0,
    );
    m.scale.set(w, h, 1);
    m.position.set(x, y - 0.04, z);
    if (swayAmp > 0) {
      m.userData.swayAmp = swayAmp;
      m.userData.swayFreq = swayFreq;
      m.userData.swayPhase = x * 0.24 + z * 0.16;
    }
    floraGroup.add(m);
    floraBillboards.add(m);
    return m;
  };

  interface WorldInteractNode {
    id: string;
    kind: 'mushroom' | 'berry_tree' | 'ore_rock' | 'signpost' | 'road_supply';
    x: number;
    y: number;
    z: number;
    mesh: THREE.Mesh;
    extraMesh?: THREE.Mesh;
    baseScaleX: number;
    baseScaleY: number;
    baseScaleZ?: number;
    hp: number;
    maxHp: number;
    cooldown: number;
    label: string;
    icon: string;
  }
  const worldInteractNodes = new Map<string, WorldInteractNode>();
  const destructibleProps = new Map<string, DestructibleWorldPropRef>();
  // Fast 12m spatial hash buckets for O(1) smooth tree-trunk & voxel-boulder collision queries
  const COLLIDER_CELL = 12;
  const colliderBuckets = new Map<string, Set<DestructibleWorldPropRef>>();
  const colliderKeyOf = (x: number, z: number) =>
    `${Math.floor(x / COLLIDER_CELL)},${Math.floor(z / COLLIDER_CELL)}`;
  const registerPropCollider = (prop: DestructibleWorldPropRef) => {
    if (prop.colliderRadius <= 0) return;
    const k = colliderKeyOf(prop.x, prop.z);
    let set = colliderBuckets.get(k);
    if (!set) {
      set = new Set();
      colliderBuckets.set(k, set);
    }
    set.add(prop);
  };
  const unregisterPropCollider = (prop: DestructibleWorldPropRef | undefined) => {
    if (!prop || prop.colliderRadius <= 0) return;
    const k = colliderKeyOf(prop.x, prop.z);
    const set = colliderBuckets.get(k);
    if (set) {
      set.delete(prop);
      if (set.size === 0) colliderBuckets.delete(k);
    }
  };
  const resolveWorldFloraCollisions = (
    pos: { x: number; z: number },
    entityRadius: number,
    entityY: number,
  ): boolean => {
    const cx = Math.floor(pos.x / COLLIDER_CELL);
    const cz = Math.floor(pos.z / COLLIDER_CELL);
    let collided = false;
    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        const bucket = colliderBuckets.get(`${cx + ox},${cz + oz}`);
        if (bucket && bucket.size > 0) {
          if (resolveFloraPropCollisions3D(pos, entityRadius, entityY, bucket)) {
            collided = true;
          }
        }
      }
    }
    return collided;
  };
  const placedFloraCells = new Map<
    string,
    {
      gx: number;
      gz: number;
      tier: 'far' | 'full';
      objs: THREE.Object3D[];
      bbs: THREE.Mesh[];
      nodeIds: string[];
      destructIds?: string[];
      lilies?: { mesh: THREE.Mesh; baseY: number; phase: number }[];
    }
  >();

  const applyDestructiblePropVisual = (prop: DestructibleWorldPropRef) => {
    const rec = getActiveWorldDestructionManager3D()?.getPropRecord(prop.id);
    if (!rec) {
      prop.rootObj.visible = true;
      prop.rootObj.userData.destroyed = false;
      prop.rootObj.userData.stump = false;
      prop.rootObj.userData.burning = false;
      prop.rootObj.userData.leafRatio = 1;
      prop.rootObj.userData.regrowScale = 1;
      prop.rootObj.scale.set(prop.baseScaleX, prop.baseScaleY, prop.baseScaleZ);
      if (prop.shadowObj) prop.shadowObj.visible = true;
      return;
    }
    if (rec.status === 'destroyed') {
      if (rec.regrowProgress < 0.24) {
        prop.rootObj.visible = false;
        prop.rootObj.userData.destroyed = true;
        prop.rootObj.userData.stump = prop.kind === 'tree';
        prop.rootObj.userData.burning = false;
        prop.rootObj.userData.leafRatio = 0;
        prop.rootObj.userData.regrowScale = 0;
        if (prop.shadowObj) prop.shadowObj.visible = false;
      } else {
        // Naturally regrowing sapling / weathered boulder smoothly scales back in!
        const s = 0.28 + rec.regrowProgress * 0.72;
        prop.rootObj.visible = true;
        prop.rootObj.userData.destroyed = false;
        prop.rootObj.userData.stump = false;
        prop.rootObj.userData.burning = false;
        prop.rootObj.userData.leafRatio = Math.min(1, rec.regrowProgress * 1.15);
        prop.rootObj.userData.regrowScale = s;
        prop.rootObj.scale.set(prop.baseScaleX * s, prop.baseScaleY * s, prop.baseScaleZ * s);
        if (prop.shadowObj) prop.shadowObj.visible = true;
      }
      return;
    }
    prop.rootObj.visible = true;
    prop.rootObj.userData.destroyed = false;
    prop.rootObj.userData.stump = false;
    prop.rootObj.userData.burning = rec.status === 'burning';
    prop.rootObj.userData.leafRatio = prop.kind === 'tree' ? (rec.leafIntegrity ?? 1) : 1;
    prop.rootObj.userData.regrowScale = 1;
    const dmgShrink = rec.hp < rec.maxHp ? 0.93 + 0.07 * (rec.hp / Math.max(1, rec.maxHp)) : 1;
    prop.rootObj.scale.set(prop.baseScaleX * dmgShrink, prop.baseScaleY * dmgShrink, prop.baseScaleZ * dmgShrink);
    if (prop.shadowObj) prop.shadowObj.visible = true;
  };

  const syncDestructiblePropVisual = (id: string) => {
    const prop = destructibleProps.get(id);
    if (prop) applyDestructiblePropVisual(prop);
  };

  const syncAllDestructibleProps = () => {
    for (const prop of destructibleProps.values()) {
      applyDestructiblePropVisual(prop);
    }
  };

  const refreshTerrainVerticesLocal = (bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }) => {
    const snapX = chunkState.x;
    const snapZ = chunkState.z;
    if (!Number.isFinite(snapX) || snapX === 999999) return;
    const posArr = terrainPosAttr.array as Float32Array;
    const count = terrainPosAttr.count;

    if (!bounds || gridSide * gridSide !== count) {
      for (let i = 0, p = 0; i < count; i++, p += 3) {
        posArr[p + 1] = getTerrainHeight3D(posArr[p] + snapX, posArr[p + 2] + snapZ);
      }
    } else {
      const pad = cellSpacing * 1.5;
      const minX = bounds.minX - pad;
      const maxX = bounds.maxX + pad;
      const minZ = bounds.minZ - pad;
      const maxZ = bounds.maxZ + pad;
      for (let i = 0, p = 0; i < count; i++, p += 3) {
        const wx = posArr[p] + snapX;
        const wz = posArr[p + 2] + snapZ;
        if (wx >= minX && wx <= maxX && wz >= minZ && wz <= maxZ) {
          posArr[p + 1] = getTerrainHeight3D(wx, wz);
        }
      }
    }
    terrainPosAttr.needsUpdate = true;

    if (terrainNormAttr && gridSide * gridSide === count) {
      const normArr = terrainNormAttr.array as Float32Array;
      for (let rz = 0; rz < gridSide; rz++) {
        const rPrev = Math.max(0, rz - 1) * gridSide;
        const rCur = rz * gridSide;
        const rNext = Math.min(gridSide - 1, rz + 1) * gridSide;
        for (let rx = 0; rx < gridSide; rx++) {
          const i = rCur + rx;
          const p = i * 3;
          const hL = posArr[(rCur + Math.max(0, rx - 1)) * 3 + 1];
          const hR = posArr[(rCur + Math.min(gridSide - 1, rx + 1)) * 3 + 1];
          const hU = posArr[(rPrev + rx) * 3 + 1];
          const hD = posArr[(rNext + rx) * 3 + 1];
          const nx = hL - hR;
          const nz = hU - hD;
          const invLen = 1 / Math.hypot(nx, twoSpacing, nz);
          normArr[p] = nx * invLen;
          normArr[p + 1] = twoSpacing * invLen;
          normArr[p + 2] = nz * invLen;
        }
      }
      terrainNormAttr.needsUpdate = true;
    } else {
      terrainGeo.computeVertexNormals();
    }
  };

  let floraSnapGx = 999999;
  let floraSnapGz = 999999;
  let floraPendingPass = true;
  let midSnapX = 99999999;
  let midSnapZ = 99999999;
  let farSnapX = 99999999;
  let farSnapZ = 99999999;
  const terrainNormAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const gridSide = Math.round(Math.sqrt(terrainPosAttr.count));
  const cellSpacing = gridSide > 1 ? Math.abs(terrainPosAttr.getX(1) - terrainPosAttr.getX(0)) : 2.5;
  const zCellSpacing = gridSide > 1 ? Math.abs(terrainPosAttr.getZ(gridSide) - terrainPosAttr.getZ(0)) : cellSpacing;
  const twoSpacing = cellSpacing * 2;

  const updateLodRingHeightfield = (
    geo: THREE.BufferGeometry | undefined,
    mesh: THREE.Mesh | undefined,
    snapCenterX: number,
    snapCenterZ: number,
    innerHoleHalfSize: number,
    holeDropY: number,
  ) => {
    if (!geo || !mesh) return;
    mesh.position.set(snapCenterX, 0, snapCenterZ);
    const pAttr = geo.attributes.position as THREE.BufferAttribute;
    const nAttr = geo.attributes.normal as THREE.BufferAttribute;
    const pArr = pAttr.array as Float32Array;
    const cnt = pAttr.count;
    const side = Math.round(Math.sqrt(cnt));
    const sp2 = (side > 1 ? Math.abs(pAttr.getX(1) - pAttr.getX(0)) : 50) * 2;

    for (let i = 0, p = 0; i < cnt; i++, p += 3) {
      const lx = pArr[p];
      const lz = pArr[p + 2];
      let h = getTerrainHeight3D(lx + snapCenterX, lz + snapCenterZ);
      if (Math.abs(lx) < innerHoleHalfSize && Math.abs(lz) < innerHoleHalfSize) {
        h -= holeDropY;
      }
      pArr[p + 1] = h;
    }
    pAttr.needsUpdate = true;

    if (nAttr && side * side === cnt) {
      const nArr = nAttr.array as Float32Array;
      for (let rz = 0; rz < side; rz++) {
        const rPrev = Math.max(0, rz - 1) * side;
        const rCur = rz * side;
        const rNext = Math.min(side - 1, rz + 1) * side;
        for (let rx = 0; rx < side; rx++) {
          const p = (rCur + rx) * 3;
          const hL = pArr[(rCur + Math.max(0, rx - 1)) * 3 + 1];
          const hR = pArr[(rCur + Math.min(side - 1, rx + 1)) * 3 + 1];
          const hU = pArr[(rPrev + rx) * 3 + 1];
          const hD = pArr[(rNext + rx) * 3 + 1];
          const nx = hL - hR;
          const nz = hU - hD;
          const inv = 1 / Math.hypot(nx, sp2, nz);
          nArr[p] = nx * inv;
          nArr[p + 1] = sp2 * inv;
          nArr[p + 2] = nz * inv;
        }
      }
      nAttr.needsUpdate = true;
    } else {
      geo.computeVertexNormals();
    }
  };

  const updateWorldAround = (cx: number, cz: number) => {
    if (chunkState.x === 999999) {
      midSnapX = 99999999;
      farSnapX = 99999999;
    }
    // Snap by whole terrain cells: overlapping meshes retain identical world
    // vertices, so roads sampled from this grid cannot float after a snap.
    const snapStepX=cellSpacing*3,snapStepZ=zCellSpacing*3;
    const snapX = Math.round(cx / snapStepX) * snapStepX;
    const snapZ = Math.round(cz / snapStepZ) * snapStepZ;
    if (snapX !== chunkState.x || snapZ !== chunkState.z) {
      chunkState.x = snapX;
      chunkState.z = snapZ;
      terrainMesh.position.set(snapX, 0, snapZ);
      waterPlaneMesh.position.set(snapX, WATER_LEVEL_3D, snapZ);

      const posArr = terrainPosAttr.array as Float32Array;
      const count = terrainPosAttr.count;
      for (let i = 0, p = 0; i < count; i++, p += 3) {
        posArr[p + 1] = getTerrainHeight3D(posArr[p] + snapX, posArr[p + 2] + snapZ);
      }
      terrainPosAttr.needsUpdate = true;

      // Derive per-vertex river flowmap (flowDirX, flowDirZ, flowSpeed, shoreMask) directly from the heightfield grid in O(1)!
      const wFlowAttr = waterPlaneMesh?.geometry?.attributes?.aWaterFlow as THREE.BufferAttribute | undefined;
      const wPosAttr = waterPlaneMesh?.geometry?.attributes?.position as THREE.BufferAttribute | undefined;
      if (wFlowAttr && wPosAttr && gridSide * gridSide === count) {
        const wFlowArr = wFlowAttr.array as Float32Array;
        const wPosArr = wPosAttr.array as Float32Array;
        const wCount = wPosAttr.count;
        const halfSpan = ((gridSide - 1) * cellSpacing) * 0.5;
        const invCell = 1 / Math.max(0.01, cellSpacing);
        const sampleGridH = (lx: number, lz: number) => {
          const gx = Math.max(0, Math.min(gridSide - 1, Math.round((lx + halfSpan) * invCell)));
          const gz = Math.max(0, Math.min(gridSide - 1, Math.round((lz + halfSpan) * invCell)));
          return posArr[(gz * gridSide + gx) * 3 + 1];
        };
        for (let wi = 0; wi < wCount; wi++) {
          const lx = wPosArr[wi * 3];
          const lz = wPosArr[wi * 3 + 2];
          const hC = sampleGridH(lx, lz);
          const depth = WATER_LEVEL_3D - hC;
          const shoreMask = Math.max(0, Math.min(1, 1 - depth / 1.45));

          // Sample opposing bank pairs across N-S, E-W, NE-SW, NW-SE at 14m to detect narrow river channels vs open lakes/oceans!
          const r = 14;
          const rD = 10;
          const hE = sampleGridH(lx + r, lz);
          const hW = sampleGridH(lx - r, lz);
          const hS = sampleGridH(lx, lz + r);
          const hN = sampleGridH(lx, lz - r);
          const hNE = sampleGridH(lx + rD, lz - rD);
          const hSW = sampleGridH(lx - rD, lz + rD);
          const hSE = sampleGridH(lx + rD, lz + rD);
          const hNW = sampleGridH(lx - rD, lz - rD);

          // Channel score along each of 4 candidate flow axes (high when opposite banks are dry & perpendicular axis is wet!)
          const dry = (h: number) => (h > WATER_LEVEL_3D - 0.05 ? 1 : 0);
          const nsChannel = dry(hE) + dry(hW) - (dry(hN) + dry(hS)) * 0.65;
          const ewChannel = dry(hN) + dry(hS) - (dry(hE) + dry(hW)) * 0.65;
          const diag1Channel = dry(hNW) + dry(hSE) - (dry(hNE) + dry(hSW)) * 0.65; // NE-SW river
          const diag2Channel = dry(hNE) + dry(hSW) - (dry(hNW) + dry(hSE)) * 0.65; // NW-SE river

          let fx = 0.82;
          let fz = 0.57;
          let fSpd = 0.52;
          const bestChan = Math.max(nsChannel, ewChannel, diag1Channel, diag2Channel);
          if (bestChan >= 0.9) {
            if (nsChannel === bestChan) {
              // River runs North-South: flow toward deeper/lower end (default South +Z)
              const dir = hS <= hN + 0.08 ? 1 : -1;
              fx = 0;
              fz = dir;
            } else if (ewChannel === bestChan) {
              // River runs East-West: flow toward deeper/lower end (default East +X)
              const dir = hE <= hW + 0.08 ? 1 : -1;
              fx = dir;
              fz = 0;
            } else if (diag1Channel === bestChan) {
              const dir = hSW <= hNE + 0.08 ? 1 : -1;
              fx = -0.707 * dir;
              fz = 0.707 * dir;
            } else {
              const dir = hSE <= hNW + 0.08 ? 1 : -1;
              fx = 0.707 * dir;
              fz = 0.707 * dir;
            }
            // Add smooth valley-slope blend so river bends flow organically instead of snapping 45°!
            const gx = hW - hE;
            const gz = hN - hS;
            fx += gx * 0.14;
            fz += gz * 0.14;
            const fLen = Math.hypot(fx, fz) || 1;
            fx /= fLen;
            fz /= fLen;
            fSpd = 1.55 + Math.min(0.75, Math.max(0, bestChan - 0.9) * 0.65);
          } else {
            // Lake / Open Ocean: gentle directional current following local shoreline tangent or steady wind
            const gx = hE - hW;
            const gz = hS - hN;
            const gLen = Math.hypot(gx, gz);
            if (gLen > 0.35 && shoreMask > 0.15) {
              // Longshore drift parallel to coastline
              fx = -gz / gLen;
              fz = gx / gLen;
              if (fx * 0.82 + fz * 0.57 < 0) {
                fx = -fx;
                fz = -fz;
              }
              fSpd = 0.78;
            }
          }
          wFlowArr[wi * 4] = fx;
          wFlowArr[wi * 4 + 1] = fz;
          wFlowArr[wi * 4 + 2] = fSpd;
          wFlowArr[wi * 4 + 3] = shoreMask;
        }
        // Smooth per-vertex flow vectors across the water grid (2 box passes) so currents bend seamlessly without triangle seams!
        const wSide = Math.round(Math.sqrt(wCount));
        if (wSide * wSide === wCount && wSide >= 3) {
          const tmpFlow = new Float32Array(wFlowArr.length);
          for (let pass = 0; pass < 2; pass++) {
            tmpFlow.set(wFlowArr);
            for (let wz = 0; wz < wSide; wz++) {
              const z0 = Math.max(0, wz - 1);
              const z1 = Math.min(wSide - 1, wz + 1);
              for (let wx = 0; wx < wSide; wx++) {
                const x0 = Math.max(0, wx - 1);
                const x1 = Math.min(wSide - 1, wx + 1);
                let sx = 0;
                let sz = 0;
                let ss = 0;
                let sw = 0;
                let wtSum = 0;
                for (let nz = z0; nz <= z1; nz++) {
                  for (let nx = x0; nx <= x1; nx++) {
                    const wt = nx === wx && nz === wz ? 2.0 : 1.0;
                    const o = (nz * wSide + nx) * 4;
                    sx += tmpFlow[o] * wt;
                    sz += tmpFlow[o + 1] * wt;
                    ss += tmpFlow[o + 2] * wt;
                    sw += tmpFlow[o + 3] * wt;
                    wtSum += wt;
                  }
                }
                const outO = (wz * wSide + wx) * 4;
                const dLen = Math.hypot(sx, sz);
                wFlowArr[outO] = dLen > 0.001 ? sx / dLen : 0.82;
                wFlowArr[outO + 1] = dLen > 0.001 ? sz / dLen : 0.57;
                wFlowArr[outO + 2] = ss / wtSum;
                wFlowArr[outO + 3] = sw / wtSum;
              }
            }
          }
        }
        wFlowAttr.needsUpdate = true;
      }

      if (terrainNormAttr && gridSide * gridSide === count) {
        const normArr = terrainNormAttr.array as Float32Array;
        for (let rz = 0; rz < gridSide; rz++) {
          const rPrev = Math.max(0, rz - 1) * gridSide;
          const rCur = rz * gridSide;
          const rNext = Math.min(gridSide - 1, rz + 1) * gridSide;
          for (let rx = 0; rx < gridSide; rx++) {
            const i = rCur + rx;
            const p = i * 3;
            const hL = posArr[(rCur + Math.max(0, rx - 1)) * 3 + 1];
            const hR = posArr[(rCur + Math.min(gridSide - 1, rx + 1)) * 3 + 1];
            const hU = posArr[(rPrev + rx) * 3 + 1];
            const hD = posArr[(rNext + rx) * 3 + 1];
            const nx = hL - hR;
            const nz = hU - hD;
            const invLen = 1 / Math.hypot(nx, twoSpacing, nz);
            normArr[p] = nx * invLen;
            normArr[p + 1] = twoSpacing * invLen;
            normArr[p + 2] = nz * invLen;
          }
        }
        terrainNormAttr.needsUpdate = true;
      } else {
        terrainGeo.computeVertexNormals();
      }
    }

    // 1B. Ring 1: Mid-Horizon 4,400 × 4,400u (`44km × 44km`!) terrain mesh (snaps every 128u)
    const mSnapX = Math.round(cx / 128) * 128;
    const mSnapZ = Math.round(cz / 128) * 128;
    if (mSnapX !== midSnapX || mSnapZ !== midSnapZ) {
      midSnapX = mSnapX;
      midSnapZ = mSnapZ;
      updateLodRingHeightfield(midTerrainGeo, midTerrainMesh, mSnapX, mSnapZ, 236, 18);
    }

    // 1C. Ring 2: Far Alpine Horizon 18,000 × 18,000u (`180km × 180km`!) mountain & ocean mesh (snaps every 640u)
    const fSnapX = Math.round(cx / 640) * 640;
    const fSnapZ = Math.round(cz / 640) * 640;
    if (fSnapX !== farSnapX || fSnapZ !== farSnapZ) {
      farSnapX = fSnapX;
      farSnapZ = fSnapZ;
      updateLodRingHeightfield(farTerrainGeo, farTerrainMesh, fSnapX, fSnapZ, 2020, 48);
      if (farWaterPlaneMesh) {
        farWaterPlaneMesh.position.set(fSnapX, WATER_LEVEL_3D - 0.12, fSnapZ);
      }
    }

    // 2. Time-sliced 2-Tier Flora LOD Streaming (50%+ lighter density, natural grove clustering, zero wild props on roads!)
    const gx0 = Math.round(cx / TERRACE_CELL);
    const gz0 = Math.round(cz / TERRACE_CELL);
    if (Math.abs(gx0 - floraSnapGx) < 2 && Math.abs(gz0 - floraSnapGz) < 2 && !floraPendingPass) {
      return;
    }
    const isInitialBurst =
      !Number.isFinite(floraSnapGx) || Math.abs(gx0 - floraSnapGx) > 12 || Math.abs(gz0 - floraSnapGz) > 12;
    floraSnapGx = gx0;
    floraSnapGz = gz0;
    floraPendingPass = false;
    // Outward radial order populates screen-visible NEAR_R flora immediately on Frame 1 (~3ms) and streams distant rings smoothly!
    const cellBudget = isInitialBurst ? 260 : 36;
    let spawnedThisFrame = 0;

    const NEAR_R = prefsRef.current.graphicsQuality === 'low' ? 9 : 12;
    const FAR_R = prefsRef.current.graphicsQuality === 'low' ? 18 : 23;
    const CULL_R = FAR_R + 3;

    for (const [key, entry] of placedFloraCells) {
      if (Math.abs(entry.gx - gx0) > CULL_R || Math.abs(entry.gz - gz0) > CULL_R) {
        for (const obj of entry.objs) floraGroup.remove(obj);
        for (const bb of entry.bbs) floraBillboards.delete(bb);
        for (const nid of entry.nodeIds) worldInteractNodes.delete(nid);
        if (entry.destructIds) {
          for (const did of entry.destructIds) {
            unregisterPropCollider(destructibleProps.get(did));
            destructibleProps.delete(did);
          }
        }
        if (entry.lilies) {
          for (const lp of entry.lilies) floatingLilyPads.delete(lp);
        }
        placedFloraCells.delete(key);
      }
    }

    const hwyHalfW = HIGHWAY_ROAD_WIDTH_3D * 0.5;
    let cellChecksThisFrame = 0;
    const maxCellChecks = isInitialBurst ? 680 : 180;

    for (let ring = 0; ring <= FAR_R; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        const dxStep = Math.abs(dz) === ring ? 1 : Math.max(1, ring * 2);
        for (let dx = -ring; dx <= ring; dx += dxStep) {
          const distCell = ring;
          const wantTier: 'far' | 'full' = distCell <= NEAR_R ? 'full' : 'far';
          const gx = gx0 + dx;
          const gz = gz0 + dz;
          const key = `${gx},${gz}`;
          const existing = placedFloraCells.get(key);
          if (existing && (existing.tier === 'full' || wantTier === 'far')) continue;
          if (spawnedThisFrame >= cellBudget || cellChecksThisFrame >= maxCellChecks) {
            floraPendingPass = true;
            return;
          }
          cellChecksThisFrame += 1;

        const wx = gx * TERRACE_CELL;
        const wz = gz * TERRACE_CELL;
        const h = Math.abs(Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663)) % 100;
        const h2 = Math.abs(Math.imul(gx + 37, 2654435761) ^ Math.imul(gz - 19, 2246822519)) % 100;

        // Inside downtown or urban city zones (non-park areas): keep ALL wild trees, bushes, grass & flowers out!
        if (Math.hypot(wx, wz) < 6.0 || isInsideAnyTownPlaza(wx, wz, 3.0) || isUrbanWildTreeExcluded3D(wx, wz)) {
          if (!existing) placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          else existing.tier = wantTier;
          continue;
        }

        // Strict Road, Highway, Bridge & Rail Exclusion!
        // Wild trees, rocks, bushes & mushrooms NEVER spawn on or right beside roads;
        // ONLY road-exclusive special items (`公路补给箱` / `路边指路木牌`) may appear neatly along outer highway shoulders!
        if (isNearAnyRoadOrRailForFlora3D(wx, wz, 0.5)) {
          if (!existing && wantTier === 'full') {
            const objsRoad: THREE.Object3D[] = [];
            const nodeIdsRoad: string[] = [];
            const hwyProj = getNearestGeoHighwayProjection3D(wx, wz);

            // Sparse roadside-only props every ~160-200m along dry inter-city highway shoulders (NEVER in driving lanes!)
            if (
              hwyProj &&
              hwyProj.dist >= hwyHalfW - 1.2 &&
              hwyProj.dist <= hwyHalfW + 3.2 &&
              gx % 9 === 0 &&
              gz % 7 === 0 &&
              h < 34
            ) {
              const cGround = getTerrainHeight3D(hwyProj.qx, hwyProj.qz);
              if (cGround > WATER_LEVEL_3D + 0.42) {
                const perpX = -hwyProj.dirZ;
                const perpZ = hwyProj.dirX;
                const side = (wx - hwyProj.qx) * perpX + (wz - hwyProj.qz) * perpZ >= 0 ? 1 : -1;

                if (h < 22) {
                  // Road-exclusive Poké-Supply Crate neatly tucked on the outer emergency shoulder!
                  const sx = hwyProj.qx + perpX * side * (hwyHalfW - 0.95);
                  const sz = hwyProj.qz + perpZ * side * (hwyHalfW - 0.95);
                  const sy = getWalkableSurfaceHeight3D(sx, sz);
                  const variant = h2 % 2;
                  const crate = createVoxelRoadSupply3D(variant, 1.05);
                  crate.position.set(sx, sy - 0.02, sz);
                  crate.rotation.y = Math.atan2(-perpX * side, -perpZ * side);
                  floraGroup.add(crate);
                  objsRoad.push(crate);

                  const nid = `road_supply_${gx}_${gz}`;
                  worldInteractNodes.set(nid, {
                    id: nid,
                    kind: 'road_supply',
                    x: sx,
                    y: sy,
                    z: sz,
                    mesh: crate,
                    baseScaleX: crate.scale.x,
                    baseScaleY: crate.scale.y,
                    hp: 1,
                    maxHp: 1,
                    cooldown: 0,
                    label: variant === 0 ? '开启公路训练家补给箱' : '拾取遗失的超级补给箱',
                    icon: variant === 0 ? '/sprites/items/poke-ball.png' : '/sprites/items/great-ball.png',
                  });
                  nodeIdsRoad.push(nid);
                  spawnedThisFrame += 1;
                } else {
                  // Trail signpost standing OUTSIDE the asphalt shoulder (`halfW + 2.4m`) facing the road!
                  const sx = hwyProj.qx + perpX * side * (hwyHalfW + 2.4);
                  const sz = hwyProj.qz + perpZ * side * (hwyHalfW + 2.4);
                  const sy = getTerrainHeight3D(sx, sz);
                  if (sy > WATER_LEVEL_3D + 0.35) {
                    const sg = createVoxelSignpost3D(1.05);
                    sg.position.set(sx, sy - 0.04, sz);
                    sg.rotation.y = Math.atan2(-perpX * side, -perpZ * side);
                    floraGroup.add(sg);
                    objsRoad.push(sg);
                    const nid = `sign_${gx}_${gz}`;
                    worldInteractNodes.set(nid, {
                      id: nid,
                      kind: 'signpost',
                      x: sx,
                      y: sy,
                      z: sz,
                      mesh: sg,
                      baseScaleX: sg.scale.x,
                      baseScaleY: sg.scale.y,
                      hp: 1,
                      maxHp: 1,
                      cooldown: 0,
                      label: '阅读公路里程木牌',
                      icon: '/sprites/items/poke-radar.png',
                    });
                    nodeIdsRoad.push(nid);
                    spawnedThisFrame += 1;
                  }
                }
              }
            }
            placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: objsRoad, bbs: [], nodeIds: nodeIdsRoad });
          } else if (!existing) {
            placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          } else {
            existing.tier = wantTier;
          }
          continue;
        }

        // Untended wilderness flora belongs outside paved city blocks; parks
        // retain their own green surfaces and vegetation.
        if(h/100<urbanGroundWeight3D(wx,wz)){
          if(!existing)placedFloraCells.set(key,{gx,gz,tier:wantTier,objs:[],bbs:[],nodeIds:[]});
          else existing.tier=wantTier;
          continue;
        }

        const modX = ((wx % WORLD_SECTOR_SIZE) + WORLD_SECTOR_SIZE) % WORLD_SECTOR_SIZE;
        const modZ = ((wz % WORLD_SECTOR_SIZE) + WORLD_SECTOR_SIZE) % WORLD_SECTOR_SIZE;
        if (modX < 4.5 || modX > WORLD_SECTOR_SIZE - 4.5 || modZ < 4.5 || modZ > WORLD_SECTOR_SIZE - 4.5) {
          if (!existing) placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          else existing.tier = wantTier;
          continue;
        }

        const gy = getTerrainHeight3D(wx, wz);
        const activeRogue = getActiveRogueWorldMap3D();
        const rogueSample = activeRogue ? sampleRogueGeography3D(activeRogue, wx, wz) : null;
        const roguePhysicalBiome: RoguePhysicalBiomeId | null = rogueSample ? rogueSample.physicalBiome : null;
        const localBiomeCell = getSeamlessBiomeAt3D(wx, wz, gy, selectedBiome);
        const localTexCell = getBiomeTextures(localBiomeCell);

        // Shallow organic lake/river shoreline: ecologically gated floating lily pads, lotus & swaying cattail reeds
        if (gy < WATER_LEVEL_3D + 0.16) {
          if (!existing && wantTier === 'full') {
            const objsW: THREE.Object3D[] = [];
            const bbsW: THREE.Mesh[] = [];
            const liliesW: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
            const waterEco = resolveFloraEcologyAt3D({
              gy,
              slope: 0,
              biome: localBiomeCell,
              physicalBiome: roguePhysicalBiome,
              isRogueWorld: activeRogue !== null,
              moisture: rogueSample?.moist,
              temperature: rogueSample?.temp,
            });
            const lilyCut = Math.round(18 * waterEco.aquatic);
            const reedCut = lilyCut + Math.round(15 * waterEco.aquatic);
            const nearShore =
              waterEco.aquatic > 0.02 &&
              (getTerrainHeight3D(wx + 4.0, wz) > WATER_LEVEL_3D + 0.04 ||
                getTerrainHeight3D(wx - 4.0, wz) > WATER_LEVEL_3D + 0.04 ||
                getTerrainHeight3D(wx, wz + 4.0) > WATER_LEVEL_3D + 0.04 ||
                getTerrainHeight3D(wx, wz - 4.0) > WATER_LEVEL_3D + 0.04);
            if (nearShore && gy < WATER_LEVEL_3D - 0.05 && h < lilyCut) {
              const isLotus = h % 3 === 0;
              const padMesh = new THREE.Mesh(lilyGeo, isLotus ? lotusMat : lilyMat);
              const padSize = computeWildPropScale3D('lily_pad', gx, gz);
              const sz = padSize.width * (isLotus ? 1.08 : 0.96);
              padMesh.scale.set(sz, 1, sz);
              padMesh.rotation.y = (h * 1.37) % (Math.PI * 2);
              const baseY = WATER_LEVEL_3D + 0.045;
              padMesh.position.set(wx + ((h % 3) - 1) * 0.55, baseY, wz + (((h >> 2) % 3) - 1) * 0.55);
              floraGroup.add(padMesh);
              objsW.push(padMesh);
              const lpObj = { mesh: padMesh, baseY, phase: wx * 0.32 + wz * 0.24 };
              floatingLilyPads.add(lpObj);
              liliesW.push(lpObj);
            } else if (nearShore && gy >= WATER_LEVEL_3D - 0.16 && h >= lilyCut && h < reedCut) {
              const reedMesh = new THREE.Mesh(UPRIGHT_QUAD_GEO, cattailMat);
              reedMesh.rotation.order = 'YXZ';
              const reedSize = computeWildPropScale3D('reed', gx, gz);
              reedMesh.scale.set((h & 1) === 1 ? -reedSize.width : reedSize.width, reedSize.height, 1);
              reedMesh.position.set(wx, Math.max(WATER_LEVEL_3D - 0.1, gy) - 0.04, wz);
              reedMesh.userData.swayAmp = 0.075;
              reedMesh.userData.swayFreq = 2.4;
              reedMesh.userData.swayPhase = wx * 0.25 + wz * 0.18;
              floraGroup.add(reedMesh);
              floraBillboards.add(reedMesh);
              objsW.push(reedMesh);
              bbsW.push(reedMesh);
            }
            placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: objsW, bbs: bbsW, nodeIds: [], lilies: liliesW });
          } else if (!existing) {
            placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          } else {
            existing.tier = wantTier;
          }
          continue;
        }

        const hSampleX = getTerrainHeight3D(wx + 1.2, wz);
        const hSampleZ = getTerrainHeight3D(wx, wz + 1.2);
        const gradX = (hSampleX - gy) / 1.2;
        const gradZ = (hSampleZ - gy) / 1.2;
        const slope = Math.max(Math.abs(hSampleX - gy), Math.abs(hSampleZ - gy));
        if (slope > 0.62) {
          if (!existing) placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          else existing.tier = wantTier;
          continue;
        }

        // Smooth macro-habitat noise fields (creates natural woods, open grassy glades, rocky hillsides & wildflower meadows)
        const groveNoise = Math.sin(wx * 0.048 + wz * 0.036) + Math.cos(wx * 0.029 - wz * 0.052);
        const speciesPatch =
          Math.sin(wx * 0.019 - wz * 0.014 + 1.3) * 0.65 + Math.cos(wx * 0.012 + wz * 0.021 - 0.7) * 0.35;
        const rockPatch = Math.sin(wx * 0.041 - wz * 0.047 + 4.2) + Math.cos(wx * 0.033 + wz * 0.028);
        const flowerMeadow = Math.sin(wx * 0.065 - wz * 0.055 + 2.1);

        const objs = existing ? existing.objs : [];
        const bbs = existing ? existing.bbs : [];
        const nodeIds = existing ? existing.nodeIds : [];
        const destructIds = existing?.destructIds ?? [];
        const isUpgradeFromFar = Boolean(existing);

        // Full multi-layer ecological plant community profile (17 physical biomes + altitude zonation + moisture + slope!)
        const eco = resolveFloraEcologyAt3D({
          gy,
          slope,
          biome: localBiomeCell,
          physicalBiome: roguePhysicalBiome,
          isRogueWorld: activeRogue !== null,
          moisture: rogueSample?.moist,
          temperature: rogueSample?.temp,
        });

        // 1. NATURAL WOODLAND GROVES (Alpine meadows, tundra, grasslands & deserts have ultra-sparse isolated trees; nival peaks have 0!)
        const treeHiThresh = eco.tree <= 0.005 ? 0 : Math.min(24, Math.round(16 * eco.tree));
        const treeLoThresh = eco.tree <= 0.005 ? 0 : Math.min(10, Math.round(5 * eco.tree));
        // For ultra-sparse habitats (e.g. alpine_meadow 0.06x or desert 0.09x), allow rare isolated solitary trees via h2 sub-roll
        const solitaryTreeHit =
          treeHiThresh === 0 &&
          eco.tree > 0.01 &&
          groveNoise > 0.55 &&
          h === 0 &&
          h2 < Math.round(eco.tree * 380);
        const isTreeCell =
          eco.tree > 0.01 &&
          (((groveNoise > 0.45 && h < treeHiThresh) || (groveNoise > -0.15 && h < treeLoThresh)) || solitaryTreeHit) &&
          (gy > 0.42 || Math.hypot(wx, wz) > 10.5);

        // Ecological probability thresholds for rocks & understory plant layers (each independently gated by biome & altitude!)
        const rockSpan = eco.rock <= 0.02 ? 0 : Math.min(9, Math.round(4 * eco.rock));
        const shrubSpan = eco.shrub <= 0.02 ? 0 : Math.min(7, Math.round(4 * eco.shrub));
        const tallGrassSpan = eco.tallGrass <= 0.02 ? 0 : Math.min(11, Math.round(5.5 * eco.tallGrass));
        const flowerSpan = eco.flower <= 0.02 ? 0 : Math.min(14, Math.round(8.5 * eco.flower));
        const mushroomSpan = eco.mushroom <= 0.05 ? 0 : Math.min(4, Math.round(2 * eco.mushroom));
        const grassTuftSpan = eco.grassTuft <= 0.02 ? 0 : Math.min(8, Math.round(3.5 * eco.grassTuft));
        const allowStump = eco.stump >= 0.25 && groveNoise > 0.35 && h === 29 && h2 < Math.min(100, Math.round(100 * eco.stump));

        if (isTreeCell) {
          const tx = wx + ((h % 3) - 1) * 0.55;
          const tz = wz + (((h >> 2) % 3) - 1) * 0.55;
          if (!isUrbanWildTreeExcluded3D(tx,tz) && !isNearAnyRoadOrRailForFlora3D(tx, tz, 1.5)) {
            if (!isUpgradeFromFar) {
              const spriteCount = localTexCell.treeSprites.length;
              const vIdx = pickEcologicalTreeSpriteIdx3D(
                localBiomeCell,
                eco.treeGuild,
                spriteCount,
                speciesPatch,
                h2,
              );
              const { group: tree, billboard: treeBb, shadow: treeShadow, baseH } = createLushTreeSprite3D(
                getSharedFloraMat(localTexCell.treeSprites[vIdx], 0.12),
                vIdx,
                (h2 & 1) === 1,
                localBiomeCell,
              );
              const treeSizing = computeWildTreeScale3D({
                gx,
                gz,
                gy,
                biome: localBiomeCell,
                physicalBiome: roguePhysicalBiome,
                isRogueWorld: activeRogue !== null,
                groveNoise,
              });
              treeBb.rotation.set(
                lastBbPitch < 100 ? -lastBbPitch * BILLBOARD_PITCH_TILT : -0.24 * BILLBOARD_PITCH_TILT,
                lastBbYaw < 100 ? lastBbYaw : 0,
                0,
              );
              treeBb.userData.swayAmp = treeSizing.swayAmp;
              treeBb.userData.swayFreq = treeSizing.swayFreq;
              treeBb.userData.swayPhase = tx * 0.22 + tz * 0.16;
              tree.position.set(tx, gy - 0.04, tz);
              tree.userData.isWildGroveTree = true;
              tree.userData.treeSizeTier = treeSizing.tier;
              tree.userData.splatTreeAnchor = {
                w: baseH * 0.85 * treeSizing.scaleX,
                h: baseH * treeSizing.scaleY,
                guild: eco.treeGuild,
                billboard: treeBb,
              };
              tree.scale.set(treeSizing.scaleX, treeSizing.scaleY, treeSizing.scaleX);
              alignFloraShadowToSlope3D(treeShadow, gradX, gradZ, treeSizing.scaleX, treeSizing.scaleY);
              floraGroup.add(tree);
              floraBillboards.add(treeBb);
              objs.push(tree);
              bbs.push(treeBb);

              const treeDestructId = `tree_${gx}_${gz}`;
              const treePaletteKind: 'emerald' | 'pine' | 'autumn' | 'sakura' =
                eco.treeGuild === 'conifer_hardy' || eco.treeGuild === 'volcanic_spire'
                  ? 'pine'
                  : (Math.abs(gx * 31 + gz * 97) % 100) < 10
                    ? 'autumn'
                    : (Math.abs(gx * 31 + gz * 97) % 100) < 14
                      ? 'sakura'
                      : 'emerald';
              const treePropRef: DestructibleWorldPropRef = {
                id: treeDestructId,
                kind: 'tree',
                material: 'tree_wood',
                biome: localBiomeCell,
                x: tx,
                y: gy,
                z: tz,
                width: baseH * 0.85 * treeSizing.scaleX,
                height: baseH * treeSizing.scaleY,
                scale: treeSizing.scaleY,
                colliderRadius: Math.max(0.42, Math.min(0.95, baseH * 0.85 * treeSizing.scaleX * 0.14)),
                paletteKind: treePaletteKind,
                rootObj: tree,
                shadowObj: treeShadow,
                billboardObj: treeBb,
                baseScaleX: treeSizing.scaleX,
                baseScaleY: treeSizing.scaleY,
                baseScaleZ: treeSizing.scaleX,
              };
              destructibleProps.set(treeDestructId, treePropRef);
              registerPropCollider(treePropRef);
              destructIds.push(treeDestructId);
              applyDestructiblePropVisual(treePropRef);

              if (eco.allowBerryTree && h2 % 4 === 0) {
                const berryY = gy + baseH * treeSizing.scaleY * treeSizing.berryYRatio;
                const berryMesh = makeUprightProp(
                  localTexCell.berryCluster,
                  treeSizing.berryScale,
                  treeSizing.berryScale,
                  tx + 0.15,
                  berryY,
                  tz + 0.28,
                  0.12,
                  0.045,
                  1.9,
                );
                objs.push(berryMesh);
                bbs.push(berryMesh);
                const nid = `berry_${gx}_${gz}`;
                worldInteractNodes.set(nid, {
                  id: nid,
                  kind: 'berry_tree',
                  x: tx,
                  y: gy,
                  z: tz,
                  mesh: treeBb,
                  extraMesh: berryMesh,
                  baseScaleX: treeBb.scale.x,
                  baseScaleY: treeBb.scale.y,
                  hp: 1,
                  maxHp: 1,
                  cooldown: 0,
                  label: '摇树摘取树果',
                  icon: '/sprites/items/oran-berry.png',
                });
                nodeIds.push(nid);
              }
            }
            // Ecologically gated understory mushroom (abundant in damp forests/taiga, 0 in deserts/alpine/volcano!)
            if (wantTier === 'full' && eco.mushroom >= 0.35 && h2 % 5 === 1) {
              const ma = h2 * 0.7;
              const mx = tx + Math.cos(ma) * 1.5;
              const mz = tz + Math.sin(ma) * 1.5;
              if (!isNearAnyRoadOrRailForFlora3D(mx, mz, 1.0)) {
                const my = getTerrainHeight3D(mx, mz);
                const mTex = localTexCell.mushrooms[h2 % localTexCell.mushrooms.length];
                const mSize = computeWildPropScale3D('mushroom', gx, gz, 1);
                const ms = makeUprightProp(
                  mTex,
                  (h2 & 1) === 1 ? -mSize.width : mSize.width,
                  mSize.height,
                  mx,
                  my,
                  mz,
                  0.15,
                  0.022,
                  2.3,
                );
                objs.push(ms);
                bbs.push(ms);
                const nid = `mush_${gx}_${gz}`;
                worldInteractNodes.set(nid, {
                  id: nid,
                  kind: 'mushroom',
                  x: mx,
                  y: my,
                  z: mz,
                  mesh: ms,
                  baseScaleX: ms.scale.x,
                  baseScaleY: ms.scale.y,
                  hp: 1,
                  maxHp: 1,
                  cooldown: 0,
                  label: '采摘野生蘑菇',
                  icon: '/sprites/items/oran-berry.png',
                });
                nodeIds.push(nid);
              }
            }
          }
        } else if (rockSpan > 0 && (rockPatch > 0.55 || slope > 0.22 || eco.rock >= 1.35) && h >= 20 && h < 20 + rockSpan) {
          // 2. ROCKY OUTCROP CLUSTERS (Abundant on alpine ridges, desert/caldera crags & slopes; sparse on flat meadows)
          if (!isUpgradeFromFar) {
            const bIdx = h2 % 4;
            const isMineable = bIdx === 2 || h2 % 3 === 0;
            const rockSize = computeWildBoulderScale3D({ gx, gz, gy, slope, isMineable });
            const rx = wx + 0.25;
            const rz = wz - 0.2;
            const rk = createVoxelBoulder3D(bIdx, isMineable, 1.0);
            rk.scale.set(rockSize.scaleX, rockSize.scaleY, rockSize.scaleZ);
            rk.position.set(rx, gy - 0.06, rz);
            rk.rotation.y = ((h2 % 4) * Math.PI) / 2;
            floraGroup.add(rk);
            objs.push(rk);

            const rockDestructId = `rock_${gx}_${gz}`;
            const rockAvgScale = (rockSize.scaleX + rockSize.scaleY + rockSize.scaleZ) / 3;
            const rockPropRef: DestructibleWorldPropRef = {
              id: rockDestructId,
              kind: 'rock',
              material: resolveRockMaterialForBiome(localBiomeCell),
              biome: localBiomeCell,
              x: rx,
              y: gy,
              z: rz,
              width: 1.6 * rockSize.scaleX,
              height: 1.4 * rockSize.scaleY,
              scale: rockAvgScale,
              colliderRadius: Math.max(0.85, Math.min(2.4, Math.max(rockSize.scaleX, rockSize.scaleZ) * 1.04)),
              rootObj: rk,
              baseScaleX: rockSize.scaleX,
              baseScaleY: rockSize.scaleY,
              baseScaleZ: rockSize.scaleZ,
            };
            destructibleProps.set(rockDestructId, rockPropRef);
            registerPropCollider(rockPropRef);
            destructIds.push(rockDestructId);
            applyDestructiblePropVisual(rockPropRef);
            if (isMineable) {
              const nid = `ore_${gx}_${gz}`;
              worldInteractNodes.set(nid, {
                id: nid,
                kind: 'ore_rock',
                x: rx,
                y: gy,
                z: rz,
                mesh: rk,
                baseScaleX: rk.scale.x,
                baseScaleY: rk.scale.y,
                baseScaleZ: rk.scale.z,
                hp: 3,
                maxHp: 3,
                cooldown: 0,
                label: bIdx === 2 ? '敲碎体素晶簇矿石' : '凿碎苔藓体素矿岩',
                icon: '/sprites/items/bright-powder.png',
              });
              nodeIds.push(nid);
            }
          }
        } else if (shrubSpan > 0 && (groveNoise > 0.05 || eco.shrub >= 1.2) && h >= 30 && h < 30 + shrubSpan) {
          // 3. SHRUBS & FERNS (Lush in rainforests & woodland edges, absent on snow peaks & lava slopes!)
          if (!isUpgradeFromFar) {
            const bushTex = localTexCell.bushes[h2 % localTexCell.bushes.length];
            const bSize = computeWildPropScale3D('bush', gx, gz);
            const bushFlip = (h2 & 1) === 1;
            const bs = makeUprightProp(
              bushTex,
              bushFlip ? -bSize.width : bSize.width,
              bSize.height,
              wx,
              gy,
              wz,
              0.15,
              0.048,
              2.2,
            );
            const bushShadow = createFloraSilhouetteShadowMesh3D(
              bushTex,
              bSize.width,
              bSize.height,
              bushFlip,
              gradX,
              gradZ,
            );
            bushShadow.position.set(wx, gy, wz);
            floraGroup.add(bushShadow);
            objs.push(bs, bushShadow);
            bbs.push(bs);

            const bushDestructId = `bush_${gx}_${gz}`;
            const bushPropRef: DestructibleWorldPropRef = {
              id: bushDestructId,
              kind: 'bush',
              material: 'shrub',
              biome: localBiomeCell,
              x: wx,
              y: gy,
              z: wz,
              width: bSize.width,
              height: bSize.height,
              scale: bSize.height,
              colliderRadius: 0, // Soft shrubs remain wadeable!
              rootObj: bs,
              shadowObj: bushShadow,
              billboardObj: bs,
              baseScaleX: bs.scale.x,
              baseScaleY: bs.scale.y,
              baseScaleZ: bs.scale.z,
            };
            destructibleProps.set(bushDestructId, bushPropRef);
            destructIds.push(bushDestructId);
            applyDestructiblePropVisual(bushPropRef);
          }
        } else if (wantTier === 'full') {
          // 4. ECOLOGICAL UNDERSTORY & MEADOW LAYERS (Steppes/alpine meadows rich in grass & wildflowers; ice/desert/volcano clean!)
          if (allowStump) {
            const stSize = computeWildPropScale3D('stump', gx, gz);
            const st = makeUprightProp(localTexCell.stump, stSize.width, stSize.height, wx - 0.2, gy, wz + 0.2, 0.14);
            const stShadow = createFloraSilhouetteShadowMesh3D(
              localTexCell.stump,
              stSize.width,
              stSize.height,
              false,
              gradX,
              gradZ,
            );
            stShadow.position.set(wx - 0.2, gy, wz + 0.2);
            floraGroup.add(stShadow);
            objs.push(st, stShadow);
            bbs.push(st);
          } else if (tallGrassSpan > 0 && h >= 38 && h < 38 + tallGrassSpan) {
            const gCount = 1 + (h2 % 2);
            for (let gi = 0; gi < gCount; gi++) {
              const gxOff = (gi - 0.3) * 0.85;
              const gzOff = ((gi % 2) - 0.3) * 0.65;
              if (isNearAnyRoadOrRailForFlora3D(wx + gxOff, wz + gzOff, 0.5)) continue;
              const tgSize = computeWildPropScale3D('tall_grass', gx, gz, gi);
              const tg = makeUprightProp(
                localTexCell.tallGrass,
                ((h2 + gi) & 1) === 1 ? -tgSize.width : tgSize.width,
                tgSize.height,
                wx + gxOff,
                getTerrainHeight3D(wx + gxOff, wz + gzOff),
                wz + gzOff,
                0.14,
                0.072,
                2.7 + (gi % 2) * 0.35,
              );
              objs.push(tg);
              bbs.push(tg);
            }
          } else if (flowerSpan > 0 && (flowerMeadow > 0.36 || eco.flower >= 1.35) && h >= 50 && h < 50 + flowerSpan) {
            const flCount = 1 + (h2 % 2);
            for (let fi = 0; fi < flCount; fi++) {
              const fa = (fi * Math.PI * 2) / flCount + h2;
              const fx = wx + Math.cos(fa) * 0.68;
              const fz = wz + Math.sin(fa) * 0.68;
              if (isNearAnyRoadOrRailForFlora3D(fx, fz, 0.5)) continue;
              const fTex = localTexCell.flowers[(h2 + fi) % localTexCell.flowers.length];
              const flSize = computeWildPropScale3D('flower', gx, gz, fi);
              const fl = makeUprightProp(
                fTex,
                ((h2 + fi) & 1) === 1 ? -flSize.width : flSize.width,
                flSize.height,
                fx,
                getTerrainHeight3D(fx, fz),
                fz,
                0.15,
                0.056,
                2.5,
              );
              objs.push(fl);
              bbs.push(fl);
            }
          } else if (mushroomSpan > 0 && groveNoise > 0.25 && h >= 66 && h < 66 + mushroomSpan) {
            const mSize = computeWildPropScale3D('mushroom', gx, gz, 2);
            const mx = wx + 0.2;
            const mz = wz + 0.2;
            const ms = makeUprightProp(
              localTexCell.mushrooms[h2 % localTexCell.mushrooms.length],
              (h2 & 1) === 1 ? -mSize.width : mSize.width,
              mSize.height,
              mx,
              gy,
              mz,
              0.15,
              0.025,
              2.3,
            );
            objs.push(ms);
            bbs.push(ms);
            const nid = `mush_open_${gx}_${gz}`;
            worldInteractNodes.set(nid, {
              id: nid,
              kind: 'mushroom',
              x: mx,
              y: gy,
              z: mz,
              mesh: ms,
              baseScaleX: ms.scale.x,
              baseScaleY: ms.scale.y,
              hp: 1,
              maxHp: 1,
              cooldown: 0,
              label: '采摘野生蘑菇',
              icon: '/sprites/items/oran-berry.png',
            });
            nodeIds.push(nid);
          } else if (grassTuftSpan > 0 && h >= 72 && h < 72 + grassTuftSpan) {
            const gtSize = computeWildPropScale3D('grass_tuft', gx, gz);
            const gt = makeUprightProp(
              localTexCell.grassTuft,
              (h2 & 1) === 1 ? -gtSize.width : gtSize.width,
              gtSize.height,
              wx + 0.2,
              gy,
              wz + 0.2,
              0.15,
              0.068,
              2.8,
            );
            objs.push(gt);
            bbs.push(gt);
          }
        }

        if (existing) {
          existing.tier = wantTier;
          existing.destructIds = destructIds;
        } else {
          placedFloraCells.set(key, { gx, gz, tier: wantTier, objs, bbs, nodeIds, destructIds });
        }
        if (objs.length > 0) spawnedThisFrame += 1;
        }
      }
    }
  };

  const refreshUrbanFlora=()=>{
    for(const [key,entry] of placedFloraCells){
      if(!entry.objs.some(obj=>isUrbanWildTreeExcluded3D(obj.position.x,obj.position.z)))continue;
      for(const obj of entry.objs)floraGroup.remove(obj);
      for(const bb of entry.bbs)floraBillboards.delete(bb);
      for(const id of entry.nodeIds)worldInteractNodes.delete(id);
      if(entry.destructIds)for(const did of entry.destructIds){unregisterPropCollider(destructibleProps.get(did));destructibleProps.delete(did);}
      if(entry.lilies)for(const lily of entry.lilies)floatingLilyPads.delete(lily);
      placedFloraCells.delete(key);
    }
    floraPendingPass=true;
  };
  return { floraBillboards, syncFloraBillboards, worldInteractNodes, destructibleProps, resolveWorldFloraCollisions, syncDestructiblePropVisual, syncAllDestructibleProps, refreshTerrainVerticesLocal, placedFloraCells, updateWorldAround, refreshUrbanFlora };
}
