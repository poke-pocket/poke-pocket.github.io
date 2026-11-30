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
    tex,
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
  const placedFloraCells = new Map<
    string,
    {
      gx: number;
      gz: number;
      tier: 'far' | 'full';
      objs: THREE.Object3D[];
      bbs: THREE.Mesh[];
      nodeIds: string[];
      lilies?: { mesh: THREE.Mesh; baseY: number; phase: number }[];
    }
  >();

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
        // Shallow organic lake/river shoreline: gentle floating lily pads, lotus & swaying cattail reeds (50% lighter density!)
        if (gy < WATER_LEVEL_3D + 0.16) {
          if (!existing && wantTier === 'full') {
            const objsW: THREE.Object3D[] = [];
            const bbsW: THREE.Mesh[] = [];
            const liliesW: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
            const nearShore =
              getTerrainHeight3D(wx + 4.0, wz) > WATER_LEVEL_3D + 0.04 ||
              getTerrainHeight3D(wx - 4.0, wz) > WATER_LEVEL_3D + 0.04 ||
              getTerrainHeight3D(wx, wz + 4.0) > WATER_LEVEL_3D + 0.04 ||
              getTerrainHeight3D(wx, wz - 4.0) > WATER_LEVEL_3D + 0.04;
            if (nearShore && gy < WATER_LEVEL_3D - 0.05 && h < 20) {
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
            } else if (nearShore && gy >= WATER_LEVEL_3D - 0.16 && h >= 20 && h < 36) {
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

        const slope = Math.max(
          Math.abs(getTerrainHeight3D(wx + 1.2, wz) - gy),
          Math.abs(getTerrainHeight3D(wx, wz + 1.2) - gy),
        );
        if (slope > 0.62) {
          if (!existing) placedFloraCells.set(key, { gx, gz, tier: wantTier, objs: [], bbs: [], nodeIds: [] });
          else existing.tier = wantTier;
          continue;
        }

        // Smooth macro-habitat noise fields (creates natural woods, open grassy glades, rocky hillsides & wildflower meadows
        // at ~45% of the previous overall density so landscapes look authentic & breathable!)
        const groveNoise = Math.sin(wx * 0.048 + wz * 0.036) + Math.cos(wx * 0.029 - wz * 0.052);
        const speciesPatch =
          Math.sin(wx * 0.019 - wz * 0.014 + 1.3) * 0.65 + Math.cos(wx * 0.012 + wz * 0.021 - 0.7) * 0.35;
        const rockPatch = Math.sin(wx * 0.041 - wz * 0.047 + 4.2) + Math.cos(wx * 0.033 + wz * 0.028);
        const flowerMeadow = Math.sin(wx * 0.065 - wz * 0.055 + 2.1);

        const objs = existing ? existing.objs : [];
        const bbs = existing ? existing.bbs : [];
        const nodeIds = existing ? existing.nodeIds : [];
        const isUpgradeFromFar = Boolean(existing);

        const localBiomeCell = getSeamlessBiomeAt3D(wx, wz, gy, selectedBiome);
        const localTexCell = getBiomeTextures(localBiomeCell);

        // 1. NATURAL WOODLAND GROVES (Respects alpine treeline, polar ice, desert aridity & lush rainforests!)
        const activeRogue = getActiveRogueWorldMap3D();
        let rogueTreeDensityMult = 1.0;
        let rogueAboveTreeline = false;
        let roguePhysicalBiome: RoguePhysicalBiomeId | null = null;
        if (activeRogue) {
          const rg = sampleRogueGeography3D(activeRogue, wx, wz);
          const pb = rg.physicalBiome;
          roguePhysicalBiome = pb;
          if (pb === 'polar_ice' || pb === 'alpine_snow' || pb === 'alpine_rock' || gy > 36.0) {
            rogueAboveTreeline = true;
          } else if (pb === 'desert' || pb === 'cold_desert' || pb === 'beach' || pb === 'volcanic_caldera') {
            rogueTreeDensityMult = 0.14;
          } else if (pb === 'tundra' || pb === 'temperate_grassland' || pb === 'savanna') {
            rogueTreeDensityMult = 0.42;
          } else if (pb === 'tropical_rainforest' || pb === 'temperate_forest' || pb === 'taiga') {
            rogueTreeDensityMult = 1.35;
          }
        }
        const treeHiThresh = Math.round(16 * rogueTreeDensityMult);
        const treeLoThresh = Math.round(5 * rogueTreeDensityMult);
        const isTreeCell =
          !rogueAboveTreeline &&
          gy < 355.0 &&
          ((groveNoise > 0.45 && h < treeHiThresh) || (groveNoise > -0.15 && h < treeLoThresh)) &&
          (gy > 0.42 || Math.hypot(wx, wz) > 10.5);

        if (isTreeCell) {
          const tx = wx + ((h % 3) - 1) * 0.55;
          const tz = wz + (((h >> 2) % 3) - 1) * 0.55;
          if (!isUrbanWildTreeExcluded3D(tx,tz) && !isNearAnyRoadOrRailForFlora3D(tx, tz, 1.5)) {
            if (!isUpgradeFromFar) {
              const spriteCount = localTexCell.treeSprites.length;
              const domIdx =
                Math.floor(((speciesPatch + 1.0) * 0.5) * spriteCount * 1.99) % Math.max(1, spriteCount);
              // 85% cohesive grove species, 15% natural neighbor variation!
              const vIdx = h2 < 85 ? domIdx : (domIdx + 1) % Math.max(1, spriteCount);
              const { group: tree, billboard: treeBb, baseH } = createLushTreeSprite3D(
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
              tree.scale.set(treeSizing.scaleX, treeSizing.scaleY, treeSizing.scaleX);
              floraGroup.add(tree);
              floraBillboards.add(treeBb);
              objs.push(tree);
              bbs.push(treeBb);

              if (h2 % 4 === 0) {
                const berryY = gy + baseH * treeSizing.scaleY * treeSizing.berryYRatio;
                const berryMesh = makeUprightProp(
                  tex.berryCluster,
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
            // Subtle understory mushroom (only ~20% of trees instead of 50% × 2!)
            if (wantTier === 'full' && h2 % 5 === 1) {
              const ma = h2 * 0.7;
              const mx = tx + Math.cos(ma) * 1.5;
              const mz = tz + Math.sin(ma) * 1.5;
              if (!isNearAnyRoadOrRailForFlora3D(mx, mz, 1.0)) {
                const my = getTerrainHeight3D(mx, mz);
                const mTex = tex.mushrooms[h2 % tex.mushrooms.length];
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
        } else if ((rockPatch > 0.68 || slope > 0.24) && h >= 20 && h < 24) {
          // 2. ROCKY OUTCROP CLUSTERS (~1.6% overall, strictly on slopes & rocky ridges instead of random flat grass!)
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
        } else if (groveNoise > 0.15 && h >= 24 && h < 28) {
          // 3. SHRUBS ALONG WOODLAND EDGES (~2.5% vs 8% previously)
          if (!isUpgradeFromFar) {
            const bushTex = tex.bushes[h2 % tex.bushes.length];
            const bSize = computeWildPropScale3D('bush', gx, gz);
            const bs = makeUprightProp(
              bushTex,
              (h2 & 1) === 1 ? -bSize.width : bSize.width,
              bSize.height,
              wx,
              gy,
              wz,
              0.15,
              0.048,
              2.2,
            );
            objs.push(bs);
            bbs.push(bs);
          }
        } else if (wantTier === 'full') {
          // 4. BREATHABLE MEADOW DETAILS (Cut by >50% so ~64% of cells remain clean natural grass/earth!)
          if (groveNoise > 0.35 && h === 29) {
            const stSize = computeWildPropScale3D('stump', gx, gz);
            const st = makeUprightProp(tex.stump, stSize.width, stSize.height, wx - 0.2, gy, wz + 0.2, 0.14);
            objs.push(st);
            bbs.push(st);
          } else if (h >= 31 && h < 36) {
            const gCount = 1 + (h2 % 2);
            for (let gi = 0; gi < gCount; gi++) {
              const gxOff = (gi - 0.3) * 0.85;
              const gzOff = ((gi % 2) - 0.3) * 0.65;
              if (isNearAnyRoadOrRailForFlora3D(wx + gxOff, wz + gzOff, 0.5)) continue;
              const tgSize = computeWildPropScale3D('tall_grass', gx, gz, gi);
              const tg = makeUprightProp(
                tex.tallGrass,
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
          } else if (flowerMeadow > 0.42 && h >= 36 && h < 45) {
            const flCount = 1 + (h2 % 2);
            for (let fi = 0; fi < flCount; fi++) {
              const fa = (fi * Math.PI * 2) / flCount + h2;
              const fx = wx + Math.cos(fa) * 0.68;
              const fz = wz + Math.sin(fa) * 0.68;
              if (isNearAnyRoadOrRailForFlora3D(fx, fz, 0.5)) continue;
              const fTex = tex.flowers[(h2 + fi) % tex.flowers.length];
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
          } else if (groveNoise > 0.25 && h >= 45 && h < 47) {
            const mSize = computeWildPropScale3D('mushroom', gx, gz, 2);
            const mx = wx + 0.2;
            const mz = wz + 0.2;
            const ms = makeUprightProp(
              tex.mushrooms[h2 % tex.mushrooms.length],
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
          } else if (h >= 47 && h < 50) {
            const gtSize = computeWildPropScale3D('grass_tuft', gx, gz);
            const gt = makeUprightProp(
              tex.grassTuft,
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
        } else {
          placedFloraCells.set(key, { gx, gz, tier: wantTier, objs, bbs, nodeIds });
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
      if(entry.lilies)for(const lily of entry.lilies)floatingLilyPads.delete(lily);
      placedFloraCells.delete(key);
    }
    floraPendingPass=true;
  };
  return { floraBillboards, syncFloraBillboards, worldInteractNodes, placedFloraCells, updateWorldAround, refreshUrbanFlora };
}
