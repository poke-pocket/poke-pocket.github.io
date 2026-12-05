import * as THREE from 'three';
import {
  WATER_LEVEL_3D,
  WORLD_TOWNS_3D,
  type WalkableStairAndFloorZone3D,
} from '../data/survivorsTactics';
import { getBiomeTextures, getNpcWalkSpriteFrames } from '../data/worldTextures3D';
import { buildStreetCitizenProfile, isStandingOnlyArchetype } from '../data/npcDialogues3D';
import { buildVilla3D } from '../world3d/villa3D';
import { getActiveGeoTerrainOrigin } from '../data/geoTerrain3D';
import { createWeatherFloraMaterial3D } from '../world3d/weatherFloraMaterial3D';
import { computeParkGreenerySize3D } from '../world3d/floraSizing3D';
import {
  getModernCbdTowerInstanceSpec,
  getSharedCbdCanopyMaterial,
  getUrbanApartmentInstanceSpec,
} from '../world3d/cbdCurtainWall3D';
import { getSharedVoxelArchMaterial } from '../world3d/voxelMesher3D';
import {
  buildInterTownRoadNetwork3D,
  buildModernCityBridge3D,
  buildSuburbanHsrStation3D,
  type CollectedStreetLamp3D,
} from '../world3d/interTownNetwork3D';
import {
  BUILDING_ENTRANCE_POOL_MAT,
  clearNightReactiveHooks,
  createNpcBillboard,
  getSharedInstancedLampConeMaterial,
  getSharedInstancedLampHaloMaterial,
  setBuildingExteriorOpacity,
  setGlobalNightLampGlow3D,
  STREET_LAMP_POOL_MAT,
} from '../world3d/townAssetLoader';
import { getGroundTex } from '../world3d/townGroundTextures';
import { tagSceneCategory3D } from '../world3d/pixelStylePipeline3D';
import {
  createRoadKitJunctionStreamer,
  getRoadKitStreetlightParts,
  getRoadKitTexture,
  planRoadKitJunctions,
  roadLaneCount,
  STREETLIGHT_ARM_REACH,
  STREETLIGHT_LENS_Y,
  STREETLIGHT_LIGHT_Y,
  STREETLIGHT_POOL_DIAMETER,
  type RoadKitCut,
} from '../world3d/roadModelStyle3D';
import { buildRoadContinuity } from '../world3d/roadKitContinuity';
import { buildRoadKitDrains } from '../world3d/roadKitDrains3D';
import { createRoadKitNetworkStreamer } from '../world3d/roadKitNetwork3D';
import { getSharedFoundationConcreteMaterial } from '../world3d/buildingFoundationVisual3D';
import {
  FLORA_SHADOW_QUAD_GEO,
  createDynamicSpriteShadowMesh,
  createFloraSilhouetteShadowMaterial3D,
} from '../world3d/dynamicSpriteShadow3D';
import { attachVehicleCabinGroundSpill3D } from '../world3d/vehicleInteriorLights3D';
import { mergeStaticMeshesInGroup3D } from '../world3d/mergeStaticMeshes3D';
import { createRoadRiverMask } from '../world3d/roadWaterCrossing3D';
import { CITY_BUS_LENGTH, createCityBusCollider } from '../world3d/roadKitBusDimensions';
import { createPreviewBusShelter, mountPreviewCityBus } from '../world3d/roadKitBusStop3D';
import { roadSurfaceY } from '../world3d/roadKitSurface';
import {
  computeCameraWallClipT,
  isInsideBuildingInterior,
  makeObbCollider,
  resolveTownWallCollisions,
  type EnterableBuildingInterior,
  type NpcSocialProfile,
  type ProceduralTownInstance,
  type ProximityAutoDoor3D,
  type TownCollider,
  type TownInteractKind,
  type TownInteractPoint,
  type TownMovingVehicle,
  type TownStrollingCitizen,
  type ViaductOverheadSpan,
} from '../world3d/townTypes';
import {
  createVoxelParkPond3D,
  createVoxelVendingMachine3D,
  spawnVoxStreetPropCluster,
} from '../world3d/voxelNatureAndCivic3D';
import { mountVoxModel } from '../world3d/voxLoader3D';
import {
  buildWorldLandmark3D,
  createPlazaFountain,
  createPokeballBeacon,
} from '../world3d/worldLandmarks3D';
import { buildUnifiedWalkInBuilding3D } from './architecturalBuildings3D';
import { generateTownLayout, type TownStreetSeg } from './townStreetGen';

export {
  buildInterTownRoadNetwork3D,
  buildWorldLandmark3D,
  clearNightReactiveHooks,
  computeCameraWallClipT,
  createPokeballBeacon,
  isInsideBuildingInterior,
  resolveTownWallCollisions,
  setBuildingExteriorOpacity,
  setGlobalNightLampGlow3D,
  type EnterableBuildingInterior,
  type ProceduralTownInstance,
  type TownCollider,
  type TownInteractKind,
  type TownInteractPoint,
  type TownMovingVehicle,
  type TownStrollingCitizen,
  type ViaductOverheadSpan,
};

/**
 * Assembles a Real-World Metropolitan / Organic MagicaVoxel 3D City:
 * - Multi-lane boulevards, sleek low-parapet bridges (zero overlapping or clunky overhead cages), and lush parks
 * - MagicaVoxel Modern All-Glass Curtain-Wall CBD Office Towers (with discrete lit office floors & rooftop/corner LED strips)
 * - MagicaVoxel Urban Residential Apartments (with 3D recessed windows, balconies, rooftop water tanks & warm household windows)
 * - Walk-In RSE Voxel Pokémon Center, Poké Mart, Enclosed-Kitchen Restaurant, Grand Hotel & Duplex Villa
 * - Suburban High-Speed Rail Hub Station (`城郊高铁站枢纽`) outside downtown connected via Metro!
 */
export function buildProceduralTown3D(
  id: string,
  centerX: number,
  centerZ: number,
  seed: number,
  getGroundHeight: (x: number, z: number) => number,
  customName?: string,
  plazaRadius = 54,
  landmarkCityId?: string,
): ProceduralTownInstance {
  const tex = getGroundTex();
  const group = new THREE.Group();
  const baseY = getGroundHeight(centerX, centerZ);
  group.position.set(centerX, baseY, centerZ);

  const anchor = WORLD_TOWNS_3D.find((t) => t.id === id) ?? {
    id,
    name: customName ?? '上海市',
    x: centerX,
    z: centerZ,
    seed,
    plazaRadius,
    plateauY: baseY,
    landmarkCityId,
  };
  const layout = generateTownLayout(anchor);
  const townName = layout.townName;
  const styleIdx = Math.abs(seed) % 4;

  const spinners: THREE.Object3D[] = [];
  const fountains: THREE.Object3D[] = [];
  const billboards: THREE.Mesh[] = [];
  const vehicles: TownMovingVehicle[] = [];
  const walkers: TownStrollingCitizen[] = [];
  const interiors: EnterableBuildingInterior[] = [];
  const autoDoors: ProximityAutoDoor3D[] = [];
  const upperFloorZones: WalkableStairAndFloorZone3D[] = [];
  const viaductSpans: ViaductOverheadSpan[] = [];
  const interactPoints: TownInteractPoint[] = [];
  const colliders: TownCollider[] = [];

  const localGroundY = (wx: number, wz: number) => getGroundHeight(wx, wz) - baseY;
  const floraTex = getBiomeTextures('verdant_forest');

  // Collect all roadside & park pixel trees/shrubs grouped by texture into GPU-billboarded InstancedMeshes (~8 draw calls instead of 746!)
  const greeneryBuckets = new Map<THREE.Texture, { x: number; y: number; z: number; w: number; h: number }[]>();
  const spawnPixelGreenery = (
    texMap: THREE.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) => {
    let arr = greeneryBuckets.get(texMap);
    if (!arr) {
      arr = [];
      greeneryBuckets.set(texMap, arr);
    }
    arr.push({ x, y, z, w, h });
  };
  const collectedStreetLamps: CollectedStreetLamp3D[] = [];

  const distToSeg2D = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number) => {
    const vx = x2 - x1;
    const vz = z2 - z1;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.001) return Math.hypot(px - x1, pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
    return Math.hypot(px - (x1 + t * vx), pz - (z1 + t * vz));
  };

  // ==================== 1. STREETS & SLEEK MODERN BRIDGES (Non-park street greenery disabled pending redesign) ====================
  const roadJoins=buildRoadContinuity(layout.streets);
  const roadJunctions=planRoadKitJunctions({streets:layout.streets,junctions:layout.junctions,centerX,centerZ,water:WATER_LEVEL_3D,ground:getGroundHeight});
  const junctionCuts=new Map<TownStreetSeg,RoadKitCut[]>();
  for(const p of roadJunctions)for(const seg of p.nearby){const cuts=junctionCuts.get(seg)??[];cuts.push({x:p.node.x,z:p.node.z,radius:p.radius,step:p.step});junctionCuts.set(seg,cuts)}
  for (let segIdx = 0; segIdx < layout.streets.length; segIdx++) {
    const seg = layout.streets[segIdx];
    if (seg.isBridge) {
      buildModernCityBridge3D({
        seg,
        centerX,
        centerZ,
        baseY,
        group,
        colliders,
        deckRoadTex: getRoadKitTexture(roadLaneCount(seg),seg.width),
        getGroundHeight,
        lampCollector: collectedStreetLamps,
      });
    }
  }

  // Ground roads use one world-aligned network mask, following the preview's
  // road/sidewalk union and rounding rules. Bridges keep their original decks.
  const hubAsphaltMat = new THREE.MeshLambertMaterial({ color: 0x718891, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const roadCity=(landmarkCityId??anchor.landmarkCityId??id).toLowerCase();
  const coverStyle=roadCity.includes('shanghai')?'shanghai':roadCity.includes('shenzhen')?'shenzhen':'plain';
  const riverMask=getActiveGeoTerrainOrigin()?createRoadRiverMask(layout.rivers):undefined;
  const networkStreamer=createRoadKitNetworkStreamer({streets:layout.streets,centerX,centerZ,baseY,water:WATER_LEVEL_3D,ground:getGroundHeight,plans:roadJunctions,joins:roadJoins,radius:180,manholeStyle:coverStyle,isWater:riverMask});
  tagSceneCategory3D(networkStreamer.group, 'terrain');
  networkStreamer.update(centerX,centerZ);group.add(networkStreamer.group);
  const junctionStreamer=createRoadKitJunctionStreamer({streets:layout.streets,junctions:layout.junctions,centerX,centerZ,baseY,water:WATER_LEVEL_3D,ground:getGroundHeight,plans:roadJunctions,paintOnly:true});
  tagSceneCategory3D(junctionStreamer.group, 'terrain');
  junctionStreamer.update(centerX,centerZ);group.add(junctionStreamer.group);
  const makeDrains=(localBaseY:number)=>{const dg=buildRoadKitDrains({streets:layout.streets,joins:roadJoins,cuts:junctionCuts,centerX,centerZ,baseY:localBaseY,water:WATER_LEVEL_3D,ground:getGroundHeight});tagSceneCategory3D(dg,'terrain');return dg;};
  let drainGroup=makeDrains(baseY);group.add(drainGroup);
  const releaseDrains=()=>{group.remove(drainGroup);drainGroup.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}})};

  // ==================== 1C. URBAN PARKS, STEPPED VOXEL FOUNTAINS, PONDS & .VOX BENCHES/TRASHCANS ====================
  const parkBorderMat = new THREE.MeshLambertMaterial({ map: tex.cobblePlaza });
  const parkLawnMat = new THREE.MeshLambertMaterial({ color: 0x51b748 });
  const parkWalkMat = new THREE.MeshLambertMaterial({
    map: tex.cobblePlaza,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  for (let parkIdx = 0; parkIdx < layout.parks.length; parkIdx++) {
    const pk = layout.parks[parkIdx];
    const px = pk.x - centerX;
    const pz = pk.z - centerZ;
    const py = localGroundY(pk.x, pk.z);

    const border = new THREE.Mesh(new THREE.PlaneGeometry(pk.w + 1.6, pk.d + 1.6), parkBorderMat);
    border.rotation.x = -Math.PI / 2;
    border.position.set(px, py + 0.05, pz);
    border.receiveShadow = true;
    border.renderOrder = 1;

    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(pk.w, pk.d), parkLawnMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(px, py + 0.085, pz);
    lawn.receiveShadow = true;
    lawn.renderOrder = 2;

    const pathEW = new THREE.Mesh(new THREE.PlaneGeometry(pk.w - 0.4, 5.0), parkWalkMat);
    pathEW.rotation.x = -Math.PI / 2;
    pathEW.position.set(px, py + 0.125, pz);
    pathEW.receiveShadow = true;
    pathEW.renderOrder = 3;

    const pathNS = new THREE.Mesh(new THREE.PlaneGeometry(5.0, pk.d - 0.4), parkWalkMat);
    pathNS.rotation.x = -Math.PI / 2;
    pathNS.position.set(px, py + 0.13, pz);
    pathNS.receiveShadow = true;
    pathNS.renderOrder = 4;
    tagSceneCategory3D(border, 'terrain');
    tagSceneCategory3D(lawn, 'terrain');
    tagSceneCategory3D(pathEW, 'terrain');
    tagSceneCategory3D(pathNS, 'terrain');
    group.add(border, lawn, pathEW, pathNS);

    if (pk.hasFountain) {
      const plazaPad = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 14.5), parkWalkMat);
      plazaPad.rotation.x = -Math.PI / 2;
      plazaPad.position.set(px, py + 0.14, pz);
      plazaPad.receiveShadow = true;
      plazaPad.renderOrder = 5;
      tagSceneCategory3D(plazaPad, 'terrain');
      group.add(plazaPad);
      const fountain = createPlazaFountain(fountains);
      fountain.position.set(px, py + 0.145, pz);
      group.add(fountain);
      colliders.push(makeObbCollider(pk.x, pk.z, 5.2, 5.2, 0, 6.5));
    } else if (pk.hasPond) {
      const pond = createVoxelParkPond3D(21);
      pond.position.set(px, py + 0.13, pz);
      group.add(pond);
    }

    for (let qi = 0; qi < 4; qi++) {
      const sx = qi % 2 === 0 ? -1 : 1;
      const sz = qi < 2 ? -1 : 1;
      const bx = px + sx * (pk.w * 0.24);
      const bz = pz + sz * (pk.d * 0.24);
      const bRot = Math.atan2(-sx, -sz);
      spawnVoxStreetPropCluster(group, 'bench', bx, py + 0.14, bz, bRot, qi + styleIdx);
      spawnVoxStreetPropCluster(
        group,
        qi % 2 === 0 ? 'trashcan' : 'planter',
        bx + sx * 2.1,
        py + 0.14,
        bz,
        bRot,
        qi + seed,
      );

      const tx = px + sx * (pk.w * 0.36);
      const tz = pz + sz * (pk.d * 0.34);
      const parkSizes = computeParkGreenerySize3D({
        parkIndex: parkIdx,
        cornerIndex: qi,
        styleIdx,
        parkWidth: pk.w,
        parkDepth: pk.d,
      });
      const pTreeTex = floraTex.treeSprites[(qi + parkIdx * 3 + styleIdx) % floraTex.treeSprites.length] ?? floraTex.treeSprite;
      spawnPixelGreenery(pTreeTex, tx, py + 0.14, tz, parkSizes.treeW, parkSizes.treeH);
      const flTex = floraTex.flowers[(qi + parkIdx) % floraTex.flowers.length] ?? floraTex.flower;
      spawnPixelGreenery(flTex, tx - sx * 2.2, py + 0.14, tz - sz * 1.4, parkSizes.flowerW, parkSizes.flowerH);
      if (parkSizes.showCompanionBush && floraTex.bushes.length > 0) {
        const bushTex = floraTex.bushes[(qi + parkIdx + styleIdx) % floraTex.bushes.length];
        spawnPixelGreenery(bushTex, tx - sx * 1.4, py + 0.14, tz + sz * 1.35, parkSizes.bushW, parkSizes.bushH);
      }
    }
  }

  // ==================== 2. MAGICAVOXEL WALK-IN SHOPS, CBD GLASS TOWERS & URBAN APARTMENTS ====================
  const registerWalkIn = (
    lot: (typeof layout.lots)[number],
    kind: EnterableBuildingInterior['kind'],
    name: string,
    floorTex: THREE.CanvasTexture,
    signTex?: THREE.CanvasTexture,
    withSpinner?: boolean,
  ) => {
    const lx = lot.x - centerX;
    const lz = lot.z - centerZ;
    const ly = localGroundY(lot.x, lot.z);
    const intId = `${lot.id}_int`;
    const built = buildUnifiedWalkInBuilding3D({
      kind,
      interiorId: intId,
      townName,
      lotX: lot.x,
      lotZ: lot.z,
      localX: lx,
      localY: ly,
      localZ: lz,
      baseWorldY: baseY + ly,
      width: lot.width,
      depth: lot.depth,
      rotY: lot.rotY,
      signTex,
      floorTex,
      woodFloorTex: tex.woodFloor,
      onRegisterSpinner: withSpinner ? (obj) => spinners.push(obj) : undefined,
    });
    group.add(built.shellGroup);
    colliders.push(...built.colliders);
    autoDoors.push(...built.autoDoors);
    interactPoints.push(...built.interactPoints);
    if (built.stairZone) upperFloorZones.push(built.stairZone);
    interiors.push({
      id: intId,
      name,
      kind,
      cx: lot.x,
      cz: lot.z,
      halfW: lot.width * 0.48,
      halfD: lot.depth * 0.48,
      rotY: lot.rotY,
      baseY: baseY + ly,
      stories: built.stories,
      floor1CeilingY: built.floor1CeilingY,
      floor2CeilingY: built.floor2CeilingY,
      dualDoors: built.dualDoors,
      bounds: {
        minX: lot.x - lot.width * 0.54,
        maxX: lot.x + lot.width * 0.54,
        minZ: lot.z - lot.depth * 0.54,
        maxZ: lot.z + lot.depth * 0.54,
      },
      exteriorGroup: built.shellGroup,
      interiorGroup: built.shellGroup,
      npcSprites: built.npcs,
      cutawayAlpha: 1,
    });
  };

  // Batched InstancedMesh collectors (256m spatial chunks so Three.js frustum-culls 85%+ off-screen & shadow buildings!)
  const instancedBuildings = new Map<string, { geo: THREE.BufferGeometry; matrices: THREE.Matrix4[] }>();
  const canopyBoxMatrices: THREE.Matrix4[] = [];
  const entPoolMatrices: THREE.Matrix4[] = [];
  const rectFoundationMatrices: THREE.Matrix4[] = [];
  const cylFoundationMatrices: THREE.Matrix4[] = [];
  const triFoundationMatrices: THREE.Matrix4[] = [];
  const tmpObj = new THREE.Object3D();
  const tmpChildObj = new THREE.Object3D();
  const tmpParentMat = new THREE.Matrix4();

  for (const lot of layout.lots) {
    const lx = lot.x - centerX;
    const lz = lot.z - centerZ;
    const ly = localGroundY(lot.x, lot.z);

    if (lot.kind === 'pokemon_center') {
      registerWalkIn(lot, 'pokemon_center', `${townName}·宝可梦中心`, tex.clinicFloor, tex.pcSign, true);
    } else if (lot.kind === 'poke_mart') {
      registerWalkIn(lot, 'poke_mart', `${townName}·友好百货商店`, tex.martFloor, tex.martSign);
    } else if (lot.kind === 'hotel') {
      registerWalkIn(lot, 'hotel', `${townName}·驿站大酒店`, tex.woodFloor, tex.hotelSign);
    } else if (lot.kind === 'restaurant') {
      registerWalkIn(lot, 'restaurant', `${townName}·树果料理餐厅`, tex.woodFloor, tex.cafeSign);
    } else if (lot.kind === 'landmark' && anchor.landmarkCityId) {
      const lm = buildWorldLandmark3D(anchor.landmarkCityId);
      if (lm) {
        lm.position.set(lx, ly, lz);
        lm.scale.setScalar(1.42);
        group.add(lm);
        colliders.push(makeObbCollider(lot.x, lot.z, 10.5, 10.5, 0, 44));
      }
    } else if (lot.kind === 'house' && lot.walkable) {
      const aptIndex = interiors.filter((b) => b.kind === 'house').length + 1;
      registerWalkIn(lot, 'house', `${townName}·训练家复式公寓 ${aptIndex}号`, tex.woodFloor);
    } else {
      const hHash = Math.abs(anchor.seed * 19 + lot.houseVariant * 37 + Math.round(lot.x) * 7 + Math.round(lot.z) * 13);
      const distCenter = Math.hypot(lx, lz);
      const isCbdOffice =
        lot.kind === 'skyscraper' ||
        (lot.shape && lot.shape !== 'rect') ||
        (distCenter < 220 ? hHash % 10 < 6 : hHash % 10 < 4);

      tmpObj.rotation.order = 'YXZ';
      tmpObj.rotation.set(-Math.PI / 2, lot.rotY, 0, 'YXZ');
      tmpObj.position.set(lx, ly + 0.055, lz);
      if (lot.shape === 'cylinder') {
        tmpObj.scale.set(lot.width * 0.465, lot.depth * 0.465, 1);
        tmpObj.updateMatrix();
        cylFoundationMatrices.push(tmpObj.matrix.clone());
      } else if (lot.shape === 'triangle') {
        tmpObj.scale.set(lot.width * 0.465, lot.depth * 0.465, 1);
        tmpObj.updateMatrix();
        triFoundationMatrices.push(tmpObj.matrix.clone());
      } else {
        tmpObj.scale.set(lot.width * 0.93, lot.depth * 0.93, 1);
        tmpObj.updateMatrix();
        rectFoundationMatrices.push(tmpObj.matrix.clone());
      }

      tmpObj.rotation.order = 'XYZ';
      tmpObj.rotation.set(-Math.PI / 2, 0, 0);
      const entOffX = Math.sin(lot.rotY) * (lot.depth * 0.48 + 1.4);
      const entOffZ = Math.cos(lot.rotY) * (lot.depth * 0.48 + 1.4);
      const entWx = lot.x + entOffX;
      const entWz = lot.z + entOffZ;
      const entLocalY = Math.max(
        ly + 0.19,
        roadSurfaceY(entWx, entWz, getGroundHeight, WATER_LEVEL_3D) - baseY + 0.04,
      );
      tmpObj.position.set(lx + entOffX, entLocalY, lz + entOffZ);
      tmpObj.scale.set(9.5, 6.8, 1);
      tmpObj.updateMatrix();
      entPoolMatrices.push(tmpObj.matrix.clone());

      if (lot.kind === 'house' && distCenter > 220 && lot.shape === 'rect' && hHash % 7 === 0) {
        const villa = buildVilla3D(lot.width, lot.depth, hHash);
        mergeStaticMeshesInGroup3D(villa.group);
        villa.group.position.set(lx, ly, lz);
        villa.group.rotation.y = lot.rotY;
        group.add(villa.group);
        colliders.push(makeObbCollider(lot.x, lot.z, lot.width * 0.42, lot.depth * 0.41, lot.rotY, villa.totalHeight));
      } else if (isCbdOffice) {
        const spec = getModernCbdTowerInstanceSpec({
          width: lot.width,
          depth: lot.depth,
          shape: lot.shape ?? 'rect',
          isSupertall: lot.kind === 'skyscraper',
          variant: hHash,
        });
        tmpObj.rotation.order = 'XYZ';
        tmpObj.position.set(lx, ly, lz);
        tmpObj.rotation.set(0, lot.rotY, 0);
        tmpObj.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
        tmpObj.updateMatrix();
        const chunkKey = `${spec.cacheKey}_${Math.floor(lx / 256)}_${Math.floor(lz / 256)}`;
        let bBucket = instancedBuildings.get(chunkKey);
        if (!bBucket) {
          bBucket = { geo: spec.geo, matrices: [] };
          instancedBuildings.set(chunkKey, bBucket);
        }
        bBucket.matrices.push(tmpObj.matrix.clone());

        if (spec.canopy) {
          const { targetW, targetD, canopyDepth } = spec.canopy;
          tmpObj.scale.set(1, 1, 1);
          tmpObj.updateMatrix();
          tmpParentMat.copy(tmpObj.matrix);

          tmpChildObj.rotation.set(0, 0, 0);
          tmpChildObj.position.set(0, 4.8, targetD * 0.5 + canopyDepth * 0.5 - 0.4);
          tmpChildObj.scale.set(targetW * 0.35, 0.35, canopyDepth);
          tmpChildObj.updateMatrix();
          canopyBoxMatrices.push(tmpParentMat.clone().multiply(tmpChildObj.matrix));

          for (const side of [-1, 1]) {
            tmpChildObj.position.set(side * targetW * 0.16, 2.4, targetD * 0.5 + canopyDepth - 0.58);
            tmpChildObj.scale.set(0.24, 4.8, 0.24);
            tmpChildObj.updateMatrix();
            canopyBoxMatrices.push(tmpParentMat.clone().multiply(tmpChildObj.matrix));
          }
        }
        colliders.push(
          makeObbCollider(lot.x, lot.z, lot.width * 0.44, lot.depth * 0.43, lot.rotY, spec.totalHeight),
        );
      } else {
        const spec = getUrbanApartmentInstanceSpec({
          width: lot.width,
          depth: lot.depth,
          variant: hHash,
        });
        tmpObj.rotation.order = 'XYZ';
        tmpObj.position.set(lx, ly, lz);
        tmpObj.rotation.set(0, lot.rotY, 0);
        tmpObj.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
        tmpObj.updateMatrix();
        const chunkKey = `${spec.cacheKey}_${Math.floor(lx / 256)}_${Math.floor(lz / 256)}`;
        let bBucket = instancedBuildings.get(chunkKey);
        if (!bBucket) {
          bBucket = { geo: spec.geo, matrices: [] };
          instancedBuildings.set(chunkKey, bBucket);
        }
        bBucket.matrices.push(tmpObj.matrix.clone());

        if (hHash % 3 === 0) {
          const signTex = tex.extraSigns[hHash % tex.extraSigns.length];
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(8.2, 2.2, 0.45),
            new THREE.MeshBasicMaterial({ map: signTex }),
          );
          const offZ = lot.depth * 0.44;
          sign.position.set(lx + Math.sin(lot.rotY) * offZ, ly + 4.2, lz + Math.cos(lot.rotY) * offZ);
          sign.rotation.y = lot.rotY;
          group.add(sign);
        }
        colliders.push(
          makeObbCollider(lot.x, lot.z, lot.width * 0.43, lot.depth * 0.42, lot.rotY, spec.totalHeight),
        );
      }
    }
  }

  // Emit spatially-chunked frustum-culled InstancedMeshes for all urban buildings, canopies, entrance pools & foundations!
  const sharedArchMat = getSharedVoxelArchMaterial();
  for (const [bKey, bucket] of instancedBuildings) {
    const im = new THREE.InstancedMesh(bucket.geo, sharedArchMat, bucket.matrices.length);
    im.name = `Instanced_${bKey}`;
    for (let i = 0; i < bucket.matrices.length; i++) im.setMatrixAt(i, bucket.matrices[i]);
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = true;
    group.add(im);
  }
  if (canopyBoxMatrices.length > 0) {
    const canopyGeo = new THREE.BoxGeometry(1, 1, 1);
    const canopyIm = new THREE.InstancedMesh(canopyGeo, getSharedCbdCanopyMaterial(), canopyBoxMatrices.length);
    canopyIm.name = 'Instanced_cbd_canopies';
    for (let i = 0; i < canopyBoxMatrices.length; i++) canopyIm.setMatrixAt(i, canopyBoxMatrices[i]);
    canopyIm.instanceMatrix.needsUpdate = true;
    canopyIm.computeBoundingSphere();
    canopyIm.receiveShadow = true;
    group.add(canopyIm);
  }
  if (entPoolMatrices.length > 0) {
    const unitPlane = new THREE.PlaneGeometry(1, 1);
    const entPoolIm = new THREE.InstancedMesh(unitPlane, BUILDING_ENTRANCE_POOL_MAT, entPoolMatrices.length);
    entPoolIm.name = 'Instanced_entrance_pools';
    for (let i = 0; i < entPoolMatrices.length; i++) entPoolIm.setMatrixAt(i, entPoolMatrices[i]);
    entPoolIm.instanceMatrix.needsUpdate = true;
    entPoolIm.computeBoundingSphere();
    entPoolIm.renderOrder = 5;
    group.add(entPoolIm);
  }
  const sharedFoundMat = getSharedFoundationConcreteMaterial();
  const emitFoundInstanced = (geo: THREE.BufferGeometry, mats: THREE.Matrix4[]) => {
    if (mats.length === 0) return;
    const foundIm = new THREE.InstancedMesh(geo, sharedFoundMat, mats.length);
    foundIm.name = 'Building_foundation_floor';
    for (let i = 0; i < mats.length; i++) foundIm.setMatrixAt(i, mats[i]);
    foundIm.instanceMatrix.needsUpdate = true;
    foundIm.computeBoundingSphere();
    foundIm.receiveShadow = true;
    group.add(foundIm);
  };
  emitFoundInstanced(new THREE.PlaneGeometry(1, 1), rectFoundationMatrices);
  if (cylFoundationMatrices.length > 0) {
    emitFoundInstanced(new THREE.CircleGeometry(1, 20), cylFoundationMatrices);
  }
  if (triFoundationMatrices.length > 0) {
    const triShape = new THREE.Shape();
    triShape.moveTo(-1, 1);
    triShape.lineTo(1, 1);
    triShape.lineTo(0.32, -1);
    triShape.lineTo(-0.32, -1);
    triShape.closePath();
    emitFoundInstanced(new THREE.ShapeGeometry(triShape), triFoundationMatrices);
  }

  // Emit batched GPU-billboarded InstancedMeshes for ALL roadside & park pixel trees/shrubs + matching sun-projected silhouette shadows!
  if (greeneryBuckets.size > 0) {
    const unitBillboardGeo = new THREE.PlaneGeometry(1, 1);
    unitBillboardGeo.translate(0, 0.5, 0);
    for (const [gTex, list] of greeneryBuckets) {
      const mat = createWeatherFloraMaterial3D(gTex, 0.2);
      const im = new THREE.InstancedMesh(unitBillboardGeo, mat, list.length);
      im.name = 'Instanced_town_greenery';
      tagSceneCategory3D(im, 'flora');
      const shadowItems = list.filter((it) => it.h >= 1.2);
      const shadowIm =
        shadowItems.length > 0
          ? new THREE.InstancedMesh(
              FLORA_SHADOW_QUAD_GEO,
              createFloraSilhouetteShadowMaterial3D(gTex),
              shadowItems.length,
            )
          : null;
      if (shadowIm) {
        shadowIm.name = 'Instanced_town_greenery_shadows';
        tagSceneCategory3D(shadowIm, 'flora');
        shadowIm.renderOrder = 4;
        shadowIm.frustumCulled = false;
      }
      tmpObj.rotation.set(0, 0, 0);
      let sIdx = 0;
      const townTreeAnchors: { x: number; y: number; z: number; w: number; h: number; instanceIndex: number }[] = [];
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        tmpObj.position.set(it.x, it.y, it.z);
        tmpObj.scale.set(it.w, it.h, 1);
        tmpObj.updateMatrix();
        im.setMatrixAt(i, tmpObj.matrix);
        if (it.h >= 2.2) {
          townTreeAnchors.push({ x: it.x, y: it.y, z: it.z, w: it.w, h: it.h, instanceIndex: i });
        }
        if (shadowIm && it.h >= 1.2) {
          shadowIm.setMatrixAt(sIdx++, tmpObj.matrix);
        }
      }
      if (townTreeAnchors.length > 0) {
        im.userData.splatTreeAnchors = townTreeAnchors;
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      group.add(im);
      if (shadowIm) {
        shadowIm.instanceMatrix.needsUpdate = true;
        group.add(shadowIm);
      }
    }
  }

  // ==================== 3. SUBURBAN HIGH-SPEED RAIL HUB TERMINAL & BULLET TRAIN ====================
  const trainGroup = buildSuburbanHsrStation3D({
    group,
    rail: layout.rail,
    stationX: layout.stationX,
    stationZ: layout.stationZ,
    stationRotY: layout.stationRotY,
    centerX,
    centerZ,
    townName,
    localGroundY,
  });

  // ==================== 4. FULL-CITY 3D BUS STOP NETWORK (EVERY DESTINATION HAS A REAL 3D SHELTER & SIGN!) ====================
  layout.busStops.forEach((bs, bsIdx) => {
    const bFwdX = Math.sin(bs.rotY);
    const bFwdZ = Math.cos(bs.rotY);
    const shelterY = localGroundY(bs.shelterX, bs.shelterZ) + 0.16;

    const shelter=createPreviewBusShelter();
    shelter.position.set(bs.shelterX-centerX,shelterY,bs.shelterZ-centerZ);
    shelter.rotation.y=Math.atan2(bs.busX-bs.shelterX,bs.busZ-bs.shelterZ);
    group.add(shelter);
    spawnVoxStreetPropCluster(
      group,
      'trashcan',
      bs.shelterX - centerX + bFwdX * 6.3,
      shelterY,
      bs.shelterZ - centerZ + bFwdZ * 6.3,
      bs.rotY,
      seed + 3 + bsIdx,
    );

    if (bs.hasParkedBus) {
      const busGroundY = bs.id==='bus_hsr' ? localGroundY(bs.busX,bs.busZ)+.16 : roadSurfaceY(bs.busX,bs.busZ,getGroundHeight,WATER_LEVEL_3D)-baseY+.06;
      if (bs.id === 'bus_hsr') {
        // Paved forecourt shuttle-bus bay right outside the Suburban HSR Terminal!
        const forecourtRoad = new THREE.Mesh(
          new THREE.PlaneGeometry(9.6, 27),
          hubAsphaltMat,
        );
        forecourtRoad.rotation.x = -Math.PI / 2;
        forecourtRoad.rotation.z = -bs.rotY;
        forecourtRoad.position.set(bs.busX - centerX, busGroundY - 0.05, bs.busZ - centerZ);
        forecourtRoad.receiveShadow = true;
        tagSceneCategory3D(forecourtRoad, 'terrain');
        group.add(forecourtRoad);
      }
      void mountPreviewCityBus(group,bs.busX-centerX,busGroundY,bs.busZ-centerZ,bs.rotY);
      colliders.push(createCityBusCollider(bs.busX,bs.busZ,bs.rotY,baseY+busGroundY));
    }
  });

  const streetLampPositions: { x: number; y: number; z: number }[] = [];
  const bridgeLampCount = collectedStreetLamps.length;
  // Include bridge streetlight heads so dynamic night PointLights illuminate bridge decks too!
  for (let bi = 0; bi < bridgeLampCount; bi++) {
    const blm = collectedStreetLamps[bi];
    streetLampPositions.push({
      x: centerX + blm.x + Math.sin(blm.rotY) * STREETLIGHT_ARM_REACH,
      y: baseY + blm.y + STREETLIGHT_LIGHT_Y,
      z: centerZ + blm.z + Math.cos(blm.rotY) * STREETLIGHT_ARM_REACH,
    });
  }
  for (let li = 0; li < layout.streetLamps.length; li++) {
    const lamp = layout.streetLamps[li];
    const lampBaseLocalY = localGroundY(lamp.x, lamp.z);
    const headOffX = Math.sin(lamp.rotY) * STREETLIGHT_ARM_REACH;
    const headOffZ = Math.cos(lamp.rotY) * STREETLIGHT_ARM_REACH;
    const poolWx = lamp.x + headOffX;
    const poolWz = lamp.z + headOffZ;
    // Place streetlight ground pool directly beneath the 3-story lamp head and cleanly ABOVE RoadKit asphalt/sidewalk (+0.145m)!
    const poolLocalY = Math.max(
      lampBaseLocalY + 0.195,
      roadSurfaceY(poolWx, poolWz, getGroundHeight, WATER_LEVEL_3D) - baseY + 0.048,
    );
    streetLampPositions.push({
      x: poolWx,
      y: baseY + lampBaseLocalY + STREETLIGHT_LIGHT_Y,
      z: poolWz,
    });

    collectedStreetLamps.push({
      x: lamp.x - centerX,
      y: lampBaseLocalY + 0.12,
      z: lamp.z - centerZ,
      rotY: lamp.rotY,
      haloScale: 2.4,
      haloYOff: STREETLIGHT_LENS_Y,
      poolX: poolWx - centerX,
      poolY: poolLocalY,
      poolZ: poolWz - centerZ,
    });

    // Pair every 8th streetlamp with a curbside MagicaVoxel trash can or fire hydrant!
    if (li % 8 === 1) {
      spawnVoxStreetPropCluster(
        group,
        li % 16 === 1 ? 'trashcan' : 'hydrant',
        lamp.x - centerX - Math.cos(lamp.rotY) * 1.3,
        lampBaseLocalY + 0.12,
        lamp.z - centerZ + Math.sin(lamp.rotY) * 1.3,
        lamp.rotY,
        li + seed,
      );
    }
  }

  // Emit ALL town + bridge streetlights in 5 single InstancedMesh draw calls (metal, lens, ground pool, volumetric cone, halo)!
  if (collectedStreetLamps.length > 0) {
    const parts = getRoadKitStreetlightParts();
    const count = collectedStreetLamps.length;
    const metalIm = new THREE.InstancedMesh(parts.metalGeo, parts.metal, count);
    metalIm.name = 'Instanced_streetlights_metal';
    metalIm.frustumCulled = false;

    const lensIm = new THREE.InstancedMesh(parts.lensGeo, parts.lens, count);
    lensIm.name = 'Instanced_streetlights_lens';
    lensIm.frustumCulled = false;

    const lampPoolGeo = new THREE.PlaneGeometry(STREETLIGHT_POOL_DIAMETER, STREETLIGHT_POOL_DIAMETER);
    lampPoolGeo.rotateX(-Math.PI / 2);
    const poolIm = new THREE.InstancedMesh(lampPoolGeo, STREET_LAMP_POOL_MAT, count);
    poolIm.name = 'Instanced_streetlights_pool';
    poolIm.frustumCulled = false;
    poolIm.renderOrder = 6;

    const CONE_REF_H = 11.75;
    const coneGeo = new THREE.CylinderGeometry(0.36, 8.2, CONE_REF_H, 14, 1, true);
    const coneIm = new THREE.InstancedMesh(coneGeo, getSharedInstancedLampConeMaterial(), count);
    coneIm.name = 'Instanced_streetlights_cone';
    coneIm.frustumCulled = false;
    coneIm.renderOrder = 8;

    const haloGeo = new THREE.PlaneGeometry(1, 1);
    const haloIm = new THREE.InstancedMesh(haloGeo, getSharedInstancedLampHaloMaterial(), count);
    haloIm.name = 'Instanced_streetlights_halo';
    haloIm.frustumCulled = false;
    haloIm.renderOrder = 9;

    const poolUp = new THREE.Vector3(0, 1, 0);
    const poolSlopeNorm = new THREE.Vector3();
    tmpObj.rotation.order = 'XYZ';
    for (let i = 0; i < count; i++) {
      const lm = collectedStreetLamps[i];
      const headX = lm.x + Math.sin(lm.rotY) * STREETLIGHT_ARM_REACH;
      const headZ = lm.z + Math.cos(lm.rotY) * STREETLIGHT_ARM_REACH;
      tmpObj.position.set(lm.x, lm.y, lm.z);
      tmpObj.rotation.set(0, lm.rotY, 0);
      tmpObj.scale.set(1, 1, 1);
      tmpObj.updateMatrix();
      metalIm.setMatrixAt(i, tmpObj.matrix);
      lensIm.setMatrixAt(i, tmpObj.matrix);

      tmpObj.position.set(lm.poolX, lm.poolY, lm.poolZ);
      if (i >= bridgeLampCount) {
        // Align wide 32m ground pool to local road slope so hillside streets stay cleanly illuminated without clipping!
        const pWx = centerX + lm.poolX;
        const pWz = centerZ + lm.poolZ;
        const hPx = roadSurfaceY(pWx + 6, pWz, getGroundHeight, WATER_LEVEL_3D);
        const hMx = roadSurfaceY(pWx - 6, pWz, getGroundHeight, WATER_LEVEL_3D);
        const hPz = roadSurfaceY(pWx, pWz + 6, getGroundHeight, WATER_LEVEL_3D);
        const hMz = roadSurfaceY(pWx, pWz - 6, getGroundHeight, WATER_LEVEL_3D);
        const sx = Math.max(-0.25, Math.min(0.25, (hPx - hMx) / 12));
        const sz = Math.max(-0.25, Math.min(0.25, (hPz - hMz) / 12));
        poolSlopeNorm.set(-sx, 1, -sz).normalize();
        tmpObj.quaternion.setFromUnitVectors(poolUp, poolSlopeNorm);
      } else {
        tmpObj.rotation.set(0, 0, 0);
      }
      tmpObj.scale.set(1, 1, 1);
      tmpObj.updateMatrix();
      poolIm.setMatrixAt(i, tmpObj.matrix);

      const topY = lm.y + lm.haloYOff;
      const coneH = Math.max(2.0, topY - lm.poolY);
      tmpObj.position.set(headX, lm.poolY + coneH * 0.5, headZ);
      tmpObj.rotation.set(0, 0, 0);
      tmpObj.scale.set(1, coneH / CONE_REF_H, 1);
      tmpObj.updateMatrix();
      coneIm.setMatrixAt(i, tmpObj.matrix);

      tmpObj.position.set(headX, topY, headZ);
      tmpObj.rotation.set(0, 0, 0);
      tmpObj.scale.set(lm.haloScale, lm.haloScale, 1);
      tmpObj.updateMatrix();
      haloIm.setMatrixAt(i, tmpObj.matrix);
    }
    metalIm.instanceMatrix.needsUpdate = true;
    lensIm.instanceMatrix.needsUpdate = true;
    poolIm.instanceMatrix.needsUpdate = true;
    coneIm.instanceMatrix.needsUpdate = true;
    haloIm.instanceMatrix.needsUpdate = true;
    group.add(metalIm, lensIm, poolIm, coneIm, haloIm);
  }

  // ==================== 5. LIVE TRAFFIC TAXIS & UPRIGHT GBA CITIZENS ====================
  const carColors = [0x3bc9db, 0xffd43b, 0xfa5252, 0xf8f9fa, 0x339af0, 0x51cf66];
  const carConfigs: { axis: 'x' | 'z'; laneOffset: number; dir: 1 | -1; minC: number; maxC: number; start: number; spd: number }[] = [];
  const isRouteDryLand = (axis: 'x' | 'z', laneOff: number, minC: number, maxC: number) => {
    for (let k = 0; k <= 4; k++) {
      const c = minC + ((maxC - minC) * k) / 4;
      const wx = axis === 'x' ? centerX + c : centerX + laneOff;
      const wz = axis === 'z' ? centerZ + c : centerZ + laneOff;
      if (getGroundHeight(wx, wz) < WATER_LEVEL_3D + 0.55) return false;
    }
    return true;
  };
  for (const seg of layout.streets) {
    if (carConfigs.length >= 6) break;
    if (seg.isBridge) continue;
    const dxS = seg.x2 - seg.x1;
    const dzS = seg.z2 - seg.z1;
    const lenS = Math.hypot(dxS, dzS);
    if (lenS < 44) continue;
    const isMainNS = Math.abs(dzS) > Math.abs(dxS) * 2.2;
    const isMainEW = Math.abs(dxS) > Math.abs(dzS) * 2.2;
    if (!isMainNS && !isMainEW) continue;
    const dir: 1 | -1 = carConfigs.length % 2 === 0 ? 1 : -1;
    if (isMainNS) {
      const avgX = (seg.x1 + seg.x2) * 0.5 - centerX + dir * 3.8;
      const minZ = Math.min(seg.z1, seg.z2) - centerZ + 6;
      const maxZ = Math.max(seg.z1, seg.z2) - centerZ - 6;
      if (maxZ - minZ > 32 && isRouteDryLand('z', avgX, minZ, maxZ)) {
        carConfigs.push({
          axis: 'z',
          laneOffset: avgX,
          dir,
          minC: minZ,
          maxC: maxZ,
          start: minZ + ((carConfigs.length * 0.29 + 0.2) % 0.75) * (maxZ - minZ),
          spd: 10.4 + (carConfigs.length % 3) * 1.1,
        });
      }
    } else {
      const avgZ = (seg.z1 + seg.z2) * 0.5 - centerZ + dir * 3.6;
      const minX = Math.min(seg.x1, seg.x2) - centerX + 6;
      const maxX = Math.max(seg.x1, seg.x2) - centerX - 6;
      if (maxX - minX > 32 && isRouteDryLand('x', avgZ, minX, maxX)) {
        carConfigs.push({
          axis: 'x',
          laneOffset: avgZ,
          dir,
          minC: minX,
          maxC: maxX,
          start: minX + ((carConfigs.length * 0.31 + 0.15) % 0.75) * (maxX - minX),
          spd: 10.2 + (carConfigs.length % 3) * 1.0,
        });
      }
    }
  }
  const voxVehicleUrls = [
    '/models/vox/veh_cab1.vox',
    '/models/vox/veh_car1.vox',
    '/models/vox/veh_suv1.vox',
    '/models/vox/veh_car2.vox',
    '/models/vox/veh_lunch1.vox',
    '/models/vox/veh_cab1.vox',
  ];

  carConfigs.forEach((cc, idx) => {
    const carGrp = new THREE.Group();
    const wx = cc.axis === 'x' ? centerX + cc.start : centerX + cc.laneOffset;
    const wz = cc.axis === 'z' ? centerZ + cc.start : centerZ + cc.laneOffset;
    const baseCarY = localGroundY(wx, wz) + 0.16;
    carGrp.position.set(wx - centerX, baseCarY, wz - centerZ);
    carGrp.rotation.y = cc.axis === 'z' ? (cc.dir > 0 ? 0 : Math.PI) : cc.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const vUrl = voxVehicleUrls[idx % voxVehicleUrls.length];
    const targetSpan = vUrl.includes('lunch') ? 5.2 : 4.6;
    void mountVoxModel(carGrp, vUrl, {
      x: 0,
      y: 0,
      z: 0,
      rotY: 0,
      targetSpan,
      tintHex: vUrl.includes('car1') ? carColors[(idx + styleIdx) % carColors.length] : undefined,
      emitMode: 'vehicle',
    });
    attachVehicleCabinGroundSpill3D(carGrp, targetSpan);
    group.add(carGrp);
    vehicles.push({
      group: carGrp,
      axis: cc.axis,
      laneOffset: cc.laneOffset,
      dir: cc.dir,
      minCoord: cc.minC,
      maxCoord: cc.maxC,
      coord: cc.start,
      speed: cc.spd,
      baseY: baseCarY,
    });
  });

  let walkCitizenSeq = 0;
  let standCitizenSeq = 0;
  const makeCitizenProfile = (keySuffix: string, pool: 'all' | 'walking' | 'standing' = 'all'): NpcSocialProfile => {
    const seq = pool === 'standing' ? standCitizenSeq++ : walkCitizenSeq++;
    return buildStreetCitizenProfile(id, townName, seq, styleIdx, keySuffix, { pool });
  };

  const spawnOrbitWalker = (
    cxLocal: number,
    czLocal: number,
    orbitR: number,
    initAng: number,
    speed: number,
    keySuffix: string,
    pool: 'all' | 'walking' | 'standing' = 'all',
  ): boolean => {
    const wxCheck = centerX + cxLocal + Math.cos(initAng) * orbitR;
    const wzCheck = centerZ + czLocal + Math.sin(initAng) * orbitR;
    if (getGroundHeight(wxCheck, wzCheck) < WATER_LEVEL_3D + 0.35) return false;
    const prof = makeCitizenProfile(keySuffix, pool);
    const spriteUrl = prof.sprite;
    const px = cxLocal + Math.cos(initAng) * orbitR;
    const pz = czLocal + Math.sin(initAng) * orbitR;
    const py = localGroundY(centerX + px, centerZ + pz) + 0.16;
    const citizenMesh = createNpcBillboard(spriteUrl, px, py, pz, 2.45);
    const cShadow = createDynamicSpriteShadowMesh(citizenMesh.material as THREE.MeshBasicMaterial);
    cShadow.position.set(px, py + 0.055, pz);
    tagSceneCategory3D(citizenMesh, 'characters');
    tagSceneCategory3D(cShadow, 'characters');
    group.add(citizenMesh, cShadow);
    // Keep 3/4-column FireRed sprites naturally standing in place (never ice-skating without native walk frames!)
    const effectiveSpeed = isStandingOnlyArchetype(prof.archetypeId) ? 0 : speed;
    walkers.push({
      id: prof.id,
      npcProfile: prof,
      mesh: citizenMesh,
      shadow: cShadow,
      walkFrames: getNpcWalkSpriteFrames(spriteUrl),
      mode: 'plaza_orbit',
      cx: cxLocal,
      cz: czLocal,
      radius: orbitR,
      angle: initAng,
      speed: effectiveSpeed,
      phase: (walkCitizenSeq + standCitizenSeq) * 1.13,
      baseY: py,
      worldX: centerX + px,
      worldZ: centerZ + pz,
    });
    return true;
  };

  // 1. Central Plaza citizens (6 strolling native-walk citizens + 4 scenic standing guests/Gym Leaders!)
  const pkCx = layout.plazaX - centerX;
  const pkCz = layout.plazaZ - centerZ;
  for (let wi = 0; wi < 10; wi++) {
    const orbitR = 8.4 + (wi % 4) * 3.1;
    const initAng = (wi / 10) * Math.PI * 2;
    const isStandSpot = wi % 5 === 2 || wi % 5 === 4;
    const speed = isStandSpot ? 0 : (wi % 2 === 0 ? 1 : -1) * (0.16 + (wi % 3) * 0.045);
    spawnOrbitWalker(pkCx, pkCz, orbitR, initAng, speed, `plaza_${wi}`, isStandSpot ? 'standing' : 'walking');
  }

  // 2. Secondary Parks visitors (1 strolling + 1 scenic standing visitor per park!)
  layout.parks.slice(0, 6).forEach((pk, pi) => {
    const lx = pk.x - centerX;
    const lz = pk.z - centerZ;
    const maxR = Math.max(3.6, Math.min(pk.w, pk.d) * 0.28);
    for (let k = 0; k < 2; k++) {
      const r = Math.min(maxR, 3.6 + k * 2.2);
      const ang = (pi * 1.1 + k * Math.PI) % (Math.PI * 2);
      const isStandSpot = k === 1;
      const spd = isStandSpot ? 0 : (pi % 2 === 0 ? 1 : -1) * (0.20 + (pi % 3) * 0.04);
      spawnOrbitWalker(lx, lz, r, ang, spd, `park_${pi}_${k}`, isStandSpot ? 'standing' : 'walking');
    }
  });

  // 3. Bus Stop waiting commuters (standing naturally at the shelter!) & HSR Station forecourt travelers!
  layout.busStops.slice(0, 6).forEach((bs, bi) => {
    const lx = bs.shelterX - centerX + Math.cos(bs.rotY) * 2.2;
    const lz = bs.shelterZ - centerZ - Math.sin(bs.rotY) * 2.2;
    spawnOrbitWalker(lx, lz, 1.35, bi * 1.4, 0, `buswait_${bi}`, 'standing');
  });
  for (let hi = 0; hi < 4; hi++) {
    const hLx = layout.stationX - centerX + (hi - 1.5) * 3.8;
    const hLz = layout.stationZ - centerZ + 8.5 + (hi % 2) * 2.4;
    const isStand = hi % 2 === 1;
    spawnOrbitWalker(hLx, hLz, 2.2, hi * 1.5, isStand ? 0 : 0.18, `hsr_${hi}`, isStand ? 'standing' : 'walking');
  }

  // 4. Bustling Sidewalk Pedestrians (up to 52 native 9-frame walking citizens across BOTH sides of wide avenues!)
  const patrolStreets = layout.streets
    .filter(
      (st) =>
        !st.isBridge &&
        st.kind !== 'alley' &&
        Math.hypot((st.x1 + st.x2) * 0.5 - centerX, (st.z1 + st.z2) * 0.5 - centerZ) < 380 &&
        Math.hypot(st.x2 - st.x1, st.z2 - st.z1) >= 24,
    )
    .sort(
      (a, b) =>
        Math.hypot((a.x1 + a.x2) * 0.5 - centerX, (a.z1 + a.z2) * 0.5 - centerZ) -
        Math.hypot((b.x1 + b.x2) * 0.5 - centerX, (b.z1 + b.z2) * 0.5 - centerZ),
    );
  let sidewalkCount = 0;
  for (let si = 0; si < patrolStreets.length && sidewalkCount < 52; si++) {
    const st = patrolStreets[si];
    const sdx = st.x2 - st.x1;
    const sdz = st.z2 - st.z1;
    const slen = Math.hypot(sdx, sdz);
    const ux = sdx / slen;
    const uz = sdz / slen;
    const nx = -uz;
    const nz = ux;
    const sides: (1 | -1)[] = st.width >= 12 && slen >= 44 ? [1, -1] : [si % 2 === 0 ? 1 : -1];
    for (const sideSign of sides) {
      if (sidewalkCount >= 52) break;
      const swOff = st.width * 0.43 * sideSign;
      const trim = Math.min(8, slen * 0.2);
      const wx1 = st.x1 + ux * trim + nx * swOff;
      const wz1 = st.z1 + uz * trim + nz * swOff;
      const wx2 = st.x2 - ux * trim + nx * swOff;
      const wz2 = st.z2 - uz * trim + nz * swOff;
      if (
        getGroundHeight(wx1, wz1) < WATER_LEVEL_3D + 0.4 ||
        getGroundHeight(wx2, wz2) < WATER_LEVEL_3D + 0.4 ||
        getGroundHeight((wx1 + wx2) * 0.5, (wz1 + wz2) * 0.5) < WATER_LEVEL_3D + 0.4
      ) {
        continue;
      }
      const prof = makeCitizenProfile(`sw_${sidewalkCount}`, 'walking');
      const spriteUrl = prof.sprite;
      const lx1 = wx1 - centerX;
      const lz1 = wz1 - centerZ;
      const lx2 = wx2 - centerX;
      const lz2 = wz2 - centerZ;
      const initAng = (sidewalkCount * 0.77 + (sideSign < 0 ? 2.1 : 0)) % (Math.PI * 2);
      const t0 = 0.5 + 0.5 * Math.sin(initAng);
      const px = lx1 + (lx2 - lx1) * t0;
      const pz = lz1 + (lz2 - lz1) * t0;
      const py = localGroundY(centerX + px, centerZ + pz) + 0.16;
      const citizenMesh = createNpcBillboard(spriteUrl, px, py, pz, 2.45);
      const cShadow = createDynamicSpriteShadowMesh(citizenMesh.material as THREE.MeshBasicMaterial);
      cShadow.position.set(px, py + 0.055, pz);
      tagSceneCategory3D(citizenMesh, 'characters');
      tagSceneCategory3D(cShadow, 'characters');
      group.add(citizenMesh, cShadow);
      const segSpan = Math.max(16, Math.hypot(lx2 - lx1, lz2 - lz1));
      walkers.push({
        id: prof.id,
        npcProfile: prof,
        mesh: citizenMesh,
        shadow: cShadow,
        walkFrames: getNpcWalkSpriteFrames(spriteUrl),
        mode: 'sidewalk_patrol',
        cx: (lx1 + lx2) * 0.5,
        cz: (lz1 + lz2) * 0.5,
        x1: lx1,
        z1: lz1,
        x2: lx2,
        z2: lz2,
        radius: segSpan * 0.5,
        angle: initAng,
        speed: (sidewalkCount % 2 === 0 ? 1 : -1) * (3.1 / (segSpan * 0.5)),
        phase: sidewalkCount * 0.9,
        baseY: py,
        worldX: centerX + px,
        worldZ: centerZ + pz,
      });
      sidewalkCount += 1;
    }
  }

  // Sidewalk Pure MagicaVoxel Vending Machines, `.vox` Postboxes & `.vox` Newsboxes!
  const placedProps: { x: number; z: number }[] = [];
  for (const pk of layout.parks) {
    const candidates: [number, number, number][] = [
      [pk.x - pk.w * 0.5 - 2.6, pk.z - 5, -Math.PI / 2],
      [pk.x + pk.w * 0.5 + 2.6, pk.z + 5, Math.PI / 2],
      [pk.x - 6, pk.z + pk.d * 0.5 + 2.6, 0],
    ];
    for (const [wx, wz, ry] of candidates) {
      if (getGroundHeight(wx, wz) < WATER_LEVEL_3D + 0.45) continue;
      if (layout.streets.some((s) => distToSeg2D(wx, wz, s.x1, s.z1, s.x2, s.z2) < s.width * 0.44)) continue;
      if (placedProps.some((p) => Math.hypot(p.x - wx, p.z - wz) < 8)) continue;
      placedProps.push({ x: wx, z: wz });
      const pyProp = localGroundY(wx, wz) + 0.16;
      if (placedProps.length % 3 === 1) {
        const vm = createVoxelVendingMachine3D(placedProps.length);
        vm.position.set(wx - centerX, pyProp, wz - centerZ);
        vm.rotation.y = ry;
        group.add(vm);
      } else if (placedProps.length % 3 === 2) {
        spawnVoxStreetPropCluster(group, 'mailbox', wx - centerX, pyProp, wz - centerZ, ry, placedProps.length);
      } else {
        spawnVoxStreetPropCluster(group, 'newsbox', wx - centerX, pyProp, wz - centerZ, ry, placedProps.length);
      }
    }
  }

  interactPoints.push({
    id: `${id}_station`,
    townName,
    kind: 'transit_station',
    label: `🚄 ${townName}·城郊虹桥高铁站`,
    hint: '乘坐高铁或航班前往全国/世界其他城市',
    x: layout.stationX,
    z: layout.stationZ + 4.5,
    radius: 6.5,
  });
  for (const bs of layout.busStops) {
    interactPoints.push({
      id: `${id}_${bs.id}`,
      townName,
      kind: 'city_bus_stop',
      label: `🚏 ${bs.name}`,
      hint: bs.servesLabel,
      x: bs.dropoffX,
      z: bs.dropoffZ,
      radius: 5.6,
    });
  }

  return {
    id,
    name: townName,
    centerX,
    centerZ,
    safeRadius: Math.max(layout.boundingRadius + 30, 340),
    collisionRadius: Math.max(layout.boundingRadius+90,740,...layout.busStops.filter(b=>b.hasParkedBus).map(b=>Math.hypot(b.busX-centerX,b.busZ-centerZ)+CITY_BUS_LENGTH)),
    group,
    interactPoints,
    colliders,
    interiors,
    autoDoors,
    upperFloorZones,
    streetLampPositions,
    viaductSpans,
    updateRoadKit: (x,z,maxChunks=3,budgetMs=5.5)=>{networkStreamer.update(x,z,maxChunks,budgetMs);junctionStreamer.update(x,z)},
    refreshRoadKit: (localBaseY,x,z)=>{
      networkStreamer.refreshTerrain(localBaseY);junctionStreamer.refreshTerrain(localBaseY);
      releaseDrains();
      drainGroup=makeDrains(localBaseY);group.add(drainGroup);
      networkStreamer.update(x,z,28,50);junctionStreamer.update(x,z);
    },
    disposeRoadKit: ()=>{networkStreamer.refreshTerrain(group.position.y);junctionStreamer.refreshTerrain(group.position.y);releaseDrains();group.traverse(o=>{if(o instanceof THREE.Mesh&&o.name==='Building_foundation_floor')o.geometry.dispose()})},
    trainGroup,
    trainBaseX: trainGroup.position.x,
    animatedParts: {
      spinners,
      fountains,
      billboards,
      vehicles,
      walkers,
    },
  };
}
