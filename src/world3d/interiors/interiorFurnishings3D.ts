import * as THREE from 'three';
import { registerNightReactiveHook } from '../townAssetLoader';
import { buildArchetypeProfileById } from '../../data/npcDialogues3D';
import type { TownCollider, ProximityAutoDoor3D, TownInteractPoint } from '../townTypes';
import {
  addVoxelBox,
  createVoxelBookshelf,
  createVoxelCushionStool,
  createVoxelDiningSet,
  createVoxelDoubleBed,
  createVoxelGlassFreezer,
  createVoxelHealingMachine,
  createVoxelKitchenRangeUnit,
  createVoxelLoungeSofa,
  createVoxelMartCheckoutCounter,
  createVoxelMartGondola,
  createVoxelNightstandWithLamp,
  createVoxelPottedPlant,
  createVoxelRegionMapPoster,
  createVoxelRsePcKiosk,
  createVoxelRseReceptionCounter,
  createVoxelStudyDeskSet,
  createVoxelTealGlassTable,
  createVoxelWallMonitor,
} from '../voxelProps3D';

export type WalkInBuildingKind = 'pokemon_center' | 'poke_mart' | 'hotel' | 'restaurant' | 'house';

export interface InteriorFurnishContext {
  kind: WalkInBuildingKind;
  interiorId: string;
  townName: string;
  shellGroup: THREE.Group;
  npcs: THREE.Mesh[];
  colliders: TownCollider[];
  autoDoors: ProximityAutoDoor3D[];
  interactPoints: TownInteractPoint[];
  lotX: number;
  lotZ: number;
  rotY: number;
  baseWorldY: number;
  w: number;
  d: number;
  doorW: number;
  floor1Y: number;
  floor2Y: number;
  H1: number;
  H2: number;
  localToWorldXZ: (lx: number, lz: number) => { wx: number; wz: number };
  spawnGbaNpc: (key: string, x: number, y: number, z: number, height?: number) => THREE.Mesh;
  makeLocalObb: (
    lx: number,
    lz: number,
    hw: number,
    hd: number,
    localRotY: number,
    height: number,
    minY: number,
    maxY: number,
  ) => TownCollider;
  addInteriorWallWithDoor: (
    floorIdx: 1 | 2,
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    doorCenter: number,
    doorWidth?: number,
    doorOpts?: {
      id?: string;
      mode?: 'manual' | 'hotel_keycard';
      label?: string;
      hotelId?: string;
      roomNumber?: string;
      inspectNote?: string;
    },
  ) => void;
  addSolidPartition: (floorIdx: 1 | 2, axis: 'x' | 'z', fixedCoord: number, s0: number, s1: number) => void;
}

let CACHED_RSE_POKECENTER_FLOOR_TEX: THREE.CanvasTexture | null = null;
function getRsePokecenterFloorTex(): THREE.CanvasTexture {
  if (CACHED_RSE_POKECENTER_FLOOR_TEX) return CACHED_RSE_POKECENTER_FLOOR_TEX;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // Warm cream/ivory RSE base floor (`#eae4c5`) + rounded peach-orange pixel tiles (`#df9b6e`)!
  ctx.fillStyle = '#ece6c8';
  ctx.fillRect(0, 0, 64, 64);
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const ox = tx * 32 + 4;
      const oy = ty * 32 + 4;
      ctx.fillStyle = '#e5a87e';
      ctx.fillRect(ox + 2, oy, 20, 24);
      ctx.fillRect(ox, oy + 2, 24, 20);
      ctx.fillStyle = '#f0be99';
      ctx.fillRect(ox + 3, oy + 2, 18, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  CACHED_RSE_POKECENTER_FLOOR_TEX = tex;
  return tex;
}

/**
 * Furnishes all 5 Walk-In Building Archetypes exclusively with Chibi-Ergonomic 3D Voxel-Pixel Models:
 * - Zero oversized CAD furniture; every chair, bed, table, and counter matches Red (`CHAR_H = 2.40`)!
 * - Pokémon Center directly channels Wesai's RSE Voxel Pokémon Center Diorama (waist-high U-counter, 6-Pokéball
 *   Healing Machine, GBA PC Kiosk, colorful 2-tier Bookshelf, Potted Plant, Teal Table & Cushioned Stools)!
 * - Restaurant separates its Back Kitchen behind a full-height solid partition wall + default-closed swinging door!
 */
export function furnishWalkInInterior3D(ctx: InteriorFurnishContext): void {
  const {
    kind,
    interiorId,
    townName,
    shellGroup,
    npcs,
    colliders,
    interactPoints,
    baseWorldY,
    w,
    d,
    doorW,
    floor1Y,
    floor2Y,
    H1,
    H2,
    localToWorldXZ,
    spawnGbaNpc,
    makeLocalObb,
    addInteriorWallWithDoor,
    addSolidPartition,
  } = ctx;

  const pushLocalInteract = (
    lx: number,
    ly: number,
    lz: number,
    pt: Omit<TownInteractPoint, 'x' | 'y' | 'z' | 'townName'>,
  ) => {
    const wp = localToWorldXZ(lx, lz);
    interactPoints.push({
      ...pt,
      townName,
      x: wp.wx,
      y: baseWorldY + ly,
      z: wp.wz,
    });
  };

  const placeVoxel = (
    obj: THREE.Object3D,
    opts: {
      x: number;
      y: number;
      z: number;
      rotY?: number;
      halfW?: number;
      halfD?: number;
      colH?: number;
      floor?: 1 | 2;
      solid?: boolean;
    },
  ) => {
    obj.position.set(opts.x, opts.y, opts.z);
    obj.rotation.y = opts.rotY ?? 0;
    shellGroup.add(obj);
    if (opts.solid !== false && opts.halfW && opts.halfD) {
      const fIdx = opts.floor ?? 1;
      const minY = baseWorldY + (fIdx === 2 ? floor2Y : floor1Y) - 0.2;
      const maxY = minY + (fIdx === 2 ? H2 : H1);
      colliders.push(
        makeLocalObb(opts.x, opts.z, opts.halfW, opts.halfD, opts.rotY ?? 0, opts.colH ?? 1.2, minY, maxY),
      );
    }
  };

  if (kind === 'pokemon_center') {
    // ==================== RSE VOXEL POKÉMON CENTER DIORAMA ====================
    // 1. Warmly Illuminated 24/7 RSE Cream-and-Peach Rounded-Tile Floor Carpet (bright & cozy day AND night!)
    const rseTex = getRsePokecenterFloorTex();
    const rseFloorMat = new THREE.MeshLambertMaterial({
      map: rseTex,
      emissive: 0xfff5e4,
      emissiveMap: rseTex,
      emissiveIntensity: 0.44,
    });
    registerNightReactiveHook((glow) => {
      rseFloorMat.emissiveIntensity = 0.36 + glow * 0.42;
    });
    const rseFloor = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, d - 0.8), rseFloorMat);
    rseFloor.rotation.x = -Math.PI / 2;
    rseFloor.position.set(0, floor1Y + 0.015, 0);
    rseFloor.receiveShadow = true;
    shellGroup.add(rseFloor);

    // Pixelated Golden-Orange Pokéball Floor Mosaic right in front of Nurse Joy's counter
    const emblemMat = new THREE.MeshLambertMaterial({ color: 0xe8985e });
    addVoxelBox(shellGroup, 4.6, 0.02, 1.4, emblemMat, 1.8, floor1Y + 0.016, 1.8, false);
    addVoxelBox(shellGroup, 1.4, 0.02, 4.6, emblemMat, 1.8, floor1Y + 0.016, 1.8, false);
    addVoxelBox(shellGroup, 1.5, 0.025, 1.5, new THREE.MeshLambertMaterial({ color: 0xf8f4df }), 1.8, floor1Y + 0.018, 1.8, false);

    // Recessed Orange-Brown RSE Entrance Doormat at Front Door (+Z)
    addVoxelBox(
      shellGroup,
      doorW * 0.86,
      0.04,
      2.2,
      new THREE.MeshLambertMaterial({ color: 0xd98245 }),
      0,
      floor1Y + 0.015,
      d * 0.41,
      false,
    );

    // 2. Waist-High U-Shaped RSE Reception Counter (`1.04u` tall!) + Nurse Joy clearly visible inside!
    const cX = 1.8;
    const cZ = -d * 0.16;
    const counterSpanW = 11.2;
    placeVoxel(createVoxelRseReceptionCounter(counterSpanW, 4.0), {
      x: cX,
      y: floor1Y,
      z: cZ,
      halfW: counterSpanW * 0.5,
      halfD: 0.72,
      colH: 1.05,
    });
    // Side wing colliders of the U-counter
    colliders.push(
      makeLocalObb(cX - counterSpanW * 0.5 + 0.65, cZ - 2.0, 0.68, 2.0, 0, 1.05, baseWorldY + floor1Y - 0.2, baseWorldY + floor1Y + H1),
      makeLocalObb(cX + counterSpanW * 0.5 - 0.65, cZ - 2.0, 0.68, 2.0, 0, 1.05, baseWorldY + floor1Y - 0.2, baseWorldY + floor1Y + H1),
    );

    // 3. 6-Pokéball Healing Machine & Wall Monitor behind Nurse Joy!
    placeVoxel(createVoxelHealingMachine(), {
      x: cX - 2.1,
      y: floor1Y,
      z: cZ - 2.6,
      halfW: 1.4,
      halfD: 0.9,
      colH: 1.4,
    });
    placeVoxel(createVoxelWallMonitor(3.0, 1.65), {
      x: cX + 2.4,
      y: floor1Y + 2.05,
      z: -d * 0.46,
      solid: false,
    });

    // 4. Right of Counter: Iconic GBA Pokémon Storage PC Kiosk + Framed Region Map on East Wall!
    placeVoxel(createVoxelRsePcKiosk(), {
      x: cX + counterSpanW * 0.5 + 1.35,
      y: floor1Y,
      z: -d * 0.38,
      halfW: 0.75,
      halfD: 0.75,
      colH: 2.05,
    });
    placeVoxel(createVoxelRegionMapPoster(2.8, 1.75), {
      x: w * 0.46,
      y: floor1Y + 1.95,
      z: 0.8,
      rotY: -Math.PI / 2,
      solid: false,
    });

    // 5. Left of Counter (clear of stairwell): 2-Tier Colorful Pixel Bookshelf + Voxel Potted Plant + 2 Cushioned Stools!
    placeVoxel(createVoxelBookshelf(3.4), {
      x: cX - counterSpanW * 0.5 - 2.3,
      y: floor1Y,
      z: -d * 0.41,
      halfW: 1.7,
      halfD: 0.6,
      colH: 1.95,
    });
    placeVoxel(createVoxelPottedPlant(), {
      x: cX - counterSpanW * 0.5 - 4.7,
      y: floor1Y,
      z: -d * 0.40,
      halfW: 0.6,
      halfD: 0.6,
      colH: 1.85,
    });
    placeVoxel(createVoxelCushionStool('coral'), {
      x: cX - counterSpanW * 0.5 - 3.6,
      y: floor1Y,
      z: -d * 0.16,
      halfW: 0.58,
      halfD: 0.58,
      colH: 0.64,
    });
    placeVoxel(createVoxelCushionStool('yellow'), {
      x: cX - counterSpanW * 0.5 - 1.9,
      y: floor1Y,
      z: -d * 0.14,
      halfW: 0.58,
      halfD: 0.58,
      colH: 0.64,
    });

    // 6. Front-Right Lounge: Teal Pixel-Shine Glass Table + 4 Coral/Yellow Rounded Voxel Stools!
    const loungeX = w * 0.27;
    const loungeZ = d * 0.20;
    placeVoxel(createVoxelTealGlassTable(3.2, 2.4), {
      x: loungeX,
      y: floor1Y,
      z: loungeZ,
      halfW: 1.6,
      halfD: 1.2,
      colH: 0.82,
    });
    placeVoxel(createVoxelCushionStool('yellow'), { x: loungeX - 2.2, y: floor1Y, z: loungeZ - 0.75, halfW: 0.58, halfD: 0.58, colH: 0.64 });
    placeVoxel(createVoxelCushionStool('coral'), { x: loungeX - 2.2, y: floor1Y, z: loungeZ + 0.75, halfW: 0.58, halfD: 0.58, colH: 0.64 });
    placeVoxel(createVoxelCushionStool('coral'), { x: loungeX, y: floor1Y, z: loungeZ + 1.85, halfW: 0.58, halfD: 0.58, colH: 0.64 });
    placeVoxel(createVoxelCushionStool('yellow'), { x: loungeX + 2.1, y: floor1Y, z: loungeZ, halfW: 0.58, halfD: 0.58, colH: 0.64 });

    // Nurse Joy stands right behind the 1.04u waist-high counter (`cZ - 1.15`) — ONLY triggers when Red walks up to the counter!
    const nurse = spawnGbaNpc('nurse', cX, floor1Y, cZ - 1.15, 2.52);
    const trainer1 = spawnGbaNpc('cooltrainer_m', w * 0.12, floor1Y, d * 0.18, 2.46);
    shellGroup.add(nurse, trainer1);
    npcs.push(nurse, trainer1);
    pushLocalInteract(cX, floor1Y, cZ + 0.9, {
      id: `${interiorId}_nurse`,
      kind: 'pokemon_center',
      label: '🏥 乔伊小姐 · 宝可梦中心柜台',
      hint: '全队免费治疗并补满伤药',
      radius: 3.5,
    });
    pushLocalInteract(w * 0.12, floor1Y, d * 0.18, {
      id: `${interiorId}_trainer1`,
      kind: 'npc_chat',
      label: '💬 精英训练家 阿凯',
      hint: '交谈 / 打听情报 / 切磋对战',
      radius: 2.9,
      npcProfile: {
        id: `${interiorId}_trainer1`,
        archetypeId: 'cooltrainer_m',
        name: '精英训练家 阿凯',
        role: '联盟旅行训练家',
        sprite: '/sprites/people/cooltrainer_m.png',
        greeting: '在宝可梦中心充好电了吗？二楼联机沙龙视野超棒，要不要先热热身？',
        greetings: [
          '在宝可梦中心充好电了吗？二楼联机沙龙视野超棒，要不要先热热身？',
          '嗨，同行者！我也刚找乔伊小姐恢复完体力，准备再去郊外历练！',
        ],
        chatLines: [
          '乔伊小姐的恢复装置是最新一代能量舱，连异常疲惫都能一秒扫空！',
          '听说城郊虹桥高铁站能直通各地名城道馆，出发前记得多备几颗高级球！',
          '二楼的沙发和观测窗特别安静，每次打完硬仗我都喜欢上去复盘配招。',
          '刚才坐陈师傅的环线公交过来，车里坐着好几位刚下火车的旅行训练家呢！',
          '遇到野外头目时别急着硬拼，灵活走位加技能轮转能省下好多伤药！',
        ],
        battleLines: [
          '刚充满电正手热呢！小火龙，在中心来一场友好热身赛吧！',
          '太好了！正好检验一下新磨合的连招节奏，请多指教！',
        ],
        battleSpecies: 'charmander',
        canBattle: true,
      },
    });

    // 2F Union Room & Trade Lounge (populated with Cable Club & Union Room receptionists + Bill!)
    placeVoxel(createVoxelRsePcKiosk(), { x: 0.5, y: floor2Y, z: -d * 0.38, halfW: 0.75, halfD: 0.75, colH: 2.05, floor: 2 });
    placeVoxel(createVoxelRsePcKiosk(), { x: 6.5, y: floor2Y, z: -d * 0.38, halfW: 0.75, halfD: 0.75, colH: 2.05, floor: 2 });
    placeVoxel(createVoxelLoungeSofa(4.6, '#3b5bdb'), { x: w * 0.26, y: floor2Y, z: -d * 0.26, halfW: 2.3, halfD: 0.9, colH: 1.18, floor: 2 });
    placeVoxel(createVoxelTealGlassTable(3.2, 2.2), { x: w * 0.26, y: floor2Y, z: 1.2, halfW: 1.6, halfD: 1.1, colH: 0.82, floor: 2 });
    placeVoxel(createVoxelCushionStool('blue'), { x: w * 0.26 - 2.2, y: floor2Y, z: 1.2, halfW: 0.58, halfD: 0.58, colH: 0.64, floor: 2 });
    placeVoxel(createVoxelCushionStool('mint'), { x: w * 0.26 + 2.2, y: floor2Y, z: 1.2, halfW: 0.58, halfD: 0.58, colH: 0.64, floor: 2 });
    placeVoxel(createVoxelPottedPlant(), { x: w * 0.40, y: floor2Y, z: d * 0.36, halfW: 0.6, halfD: 0.6, colH: 1.85, floor: 2 });

    const unionHost = spawnGbaNpc('union_room_receptionist', 2.6, floor2Y, -d * 0.30, 2.46);
    unionHost.userData.stationary = true;
    const cableHost = spawnGbaNpc('cable_club_receptionist', 4.6, floor2Y, -d * 0.30, 2.46);
    cableHost.userData.stationary = true;
    const loungeGuest = spawnGbaNpc('bill', w * 0.20, floor2Y, 3.8, 2.48);
    loungeGuest.userData.paceAmp = 0.85;
    shellGroup.add(unionHost, cableHost, loungeGuest);
    npcs.push(unionHost, cableHost, loungeGuest);

    const unionProf = buildArchetypeProfileById(interiorId, townName, 'union_room_receptionist', 'pc2f_union');
    const cableProf = buildArchetypeProfileById(interiorId, townName, 'cable_club_receptionist', 'pc2f_cable');
    const billProf = buildArchetypeProfileById(interiorId, townName, 'bill', 'pc2f_bill');
    pushLocalInteract(2.6, floor2Y, -d * 0.22, {
      id: unionProf.id,
      kind: 'npc_chat',
      label: `💬 ${unionProf.name}`,
      hint: '联机沙龙打卡 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: unionProf,
    });
    pushLocalInteract(4.6, floor2Y, -d * 0.22, {
      id: cableProf.id,
      kind: 'npc_chat',
      label: `💬 ${cableProf.name}`,
      hint: '联机沙龙打卡 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: cableProf,
    });
    pushLocalInteract(w * 0.20, floor2Y, 3.8, {
      id: billProf.id,
      kind: 'npc_chat',
      label: `💬 ${billProf.name}`,
      hint: '鉴定队伍生态 / 交谈 / 切磋',
      radius: 3.0,
      npcProfile: billProf,
    });
    return;
  }

  if (kind === 'poke_mart') {
    // ==================== RSE VOXEL POKÉ MART SUPERMARKET ====================
    placeVoxel(createVoxelMartCheckoutCounter(), {
      x: -w * 0.24,
      y: floor1Y,
      z: -d * 0.18,
      halfW: 1.88,
      halfD: 0.75,
      colH: 1.05,
    });
    placeVoxel(createVoxelRsePcKiosk(), {
      x: -w * 0.39,
      y: floor1Y,
      z: -d * 0.38,
      halfW: 0.72,
      halfD: 0.72,
      colH: 2.05,
    });
    // 4 Stocked Voxel Supermarket Gondolas with wide walkable aisles!
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 2; row++) {
        const gx = w * 0.08 + col * (w * 0.23);
        const gz = -d * 0.18 + row * (d * 0.34);
        placeVoxel(createVoxelMartGondola(4.8, col + row), {
          x: gx,
          y: floor1Y,
          z: gz,
          rotY: Math.PI / 2,
          halfW: 2.4,
          halfD: 0.78,
          colH: 1.94,
        });
      }
    }
    // Cold Beverage Voxel Freezers along East Wall
    for (let fi = 0; fi < 2; fi++) {
      placeVoxel(createVoxelGlassFreezer(3.8), {
        x: w * 0.43,
        y: floor1Y,
        z: -d * 0.22 + fi * 6.4,
        rotY: -Math.PI / 2,
        halfW: 1.9,
        halfD: 0.62,
        colH: 2.15,
      });
    }
    placeVoxel(createVoxelPottedPlant(), { x: -doorW * 0.72, y: floor1Y, z: d * 0.40, halfW: 0.6, halfD: 0.6, colH: 1.85 });
    placeVoxel(createVoxelPottedPlant(), { x: doorW * 0.72, y: floor1Y, z: d * 0.40, halfW: 0.6, halfD: 0.6, colH: 1.85 });

    const clerk = spawnGbaNpc('clerk', -w * 0.24, floor1Y, -d * 0.18 - 1.35, 2.50);
    const shopper = spawnGbaNpc('lass', -w * 0.06, floor1Y, d * 0.12, 2.44);
    const courier = spawnGbaNpc('mg_deliveryman', -w * 0.26, floor1Y, d * 0.26, 2.46);
    courier.userData.stationary = true;
    const grandma = spawnGbaNpc('old_woman', w * 0.20, floor1Y, d * 0.34, 2.38);
    grandma.userData.paceAmp = 0.7;
    shellGroup.add(clerk, shopper, courier, grandma);
    npcs.push(clerk, shopper, courier, grandma);
    const courierProf = buildArchetypeProfileById(interiorId, townName, 'mg_deliveryman', 'mart_courier');
    const grandmaProf = buildArchetypeProfileById(interiorId, townName, 'old_woman', 'mart_grandma');
    pushLocalInteract(-w * 0.26, floor1Y, d * 0.26, {
      id: courierProf.id,
      kind: 'npc_chat',
      label: `💬 ${courierProf.name}`,
      hint: '签收联盟神秘快递 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: courierProf,
    });
    pushLocalInteract(w * 0.20, floor1Y, d * 0.34, {
      id: grandmaProf.id,
      kind: 'npc_chat',
      label: `💬 ${grandmaProf.name}`,
      hint: '暖心疗愈 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: grandmaProf,
    });
    pushLocalInteract(-w * 0.24, floor1Y, -d * 0.18 + 0.85, {
      id: `${interiorId}_mart_clerk`,
      kind: 'poke_mart',
      label: '🏪 友好百货收银员',
      hint: '选购精灵球、树果补给与精品饰品',
      radius: 3.4,
    });
    pushLocalInteract(-w * 0.06, floor1Y, d * 0.12, {
      id: `${interiorId}_shopper`,
      kind: 'npc_chat',
      label: '💬 迷你裙少女 小葵',
      hint: '交谈 / 打听情报 / 切磋对战',
      radius: 2.9,
      npcProfile: {
        id: `${interiorId}_shopper`,
        archetypeId: 'lass',
        name: '迷你裙少女 小葵',
        role: '百货常客训练家',
        sprite: '/sprites/people/lass.png',
        greeting: '哇，货架上的超级球和树果礼盒好齐全呀！你也来采购远行补给吗？',
        greetings: [
          '哇，货架上的超级球和树果礼盒好齐全呀！你也来采购远行补给吗？',
          '呀，好巧！我正在纠结给胖丁买哪款树果零食呢～',
        ],
        chatLines: [
          '冰柜里的冰镇汽水和橙橙果最受水系宝可梦欢迎啦！',
          '想在城里快速去火车站，门口大马路边就有免费市内公交站哦！',
          '我每次出门抓新精灵都会先备一打超级球，关键时刻超安心！',
          '这里不光卖精灵球，还有超可爱的训练家饰品和宠物零食可以挑呢！',
          '傍晚逛完友好百货顺便去隔壁树果饭店吃碗拉面，简直完美路线～',
        ],
        battleLines: [
          '买完补给正好试一下手气！胖丁，展现我们的默契吧！',
          '来一场轻松愉快的百货店友谊赛吧，请多指教～',
        ],
        battleSpecies: 'jigglypuff',
        canBattle: true,
      },
    });
    return;
  }

  if (kind === 'restaurant') {
    // ==================== BERRY RESTAURANT WITH ENCLOSED NON-OPEN BACK KITCHEN ====================
    // Full-height solid interior partition wall separating Back Kitchen (`z < -d*0.14`) from Front Dining Hall (`z > -d*0.14`)
    // with a default-CLOSED manual kitchen service door on the East side (`x = w * 0.26`)!
    const partZ = -d * 0.14;
    addInteriorWallWithDoor(1, 'x', partZ, -w * 0.49, w * 0.49, w * 0.26, 3.2, {
      id: `${interiorId}_kitchen_door`,
      mode: 'manual',
      label: '🚪 后厨净厨木门',
      inspectNote: '门上挂着「净厨重地 · 请敲门后手动推门入内」木牌，门缝里飘出浓郁树果骨汤香气！',
    });

    // Inside Enclosed Back Kitchen (`z = -d*0.48 .. partZ`): Twin Voxel Stoves + Hoods + Beverage Cooler + Chef!
    placeVoxel(createVoxelKitchenRangeUnit(), { x: -4.2, y: floor1Y, z: -d * 0.39, halfW: 1.25, halfD: 0.78, colH: 2.1 });
    placeVoxel(createVoxelKitchenRangeUnit(), { x: 0.2, y: floor1Y, z: -d * 0.39, halfW: 1.25, halfD: 0.78, colH: 2.1 });
    placeVoxel(createVoxelGlassFreezer(3.2), { x: -w * 0.38, y: floor1Y, z: -d * 0.30, rotY: Math.PI / 2, halfW: 1.6, halfD: 0.6, colH: 2.15 });

    // Front Dining Hall (`z > partZ`): Waist-high Cashier Host Desk + 4 Voxel Dining Tables with Ramen/Sushi & Ergonomic Chairs!
    placeVoxel(createVoxelMartCheckoutCounter(), {
      x: -2.4,
      y: floor1Y,
      z: partZ + 1.55,
      halfW: 1.85,
      halfD: 0.75,
      colH: 1.05,
    });
    for (let r = 0; r < 2; r++) {
      for (const side of [-1, 1]) {
        const tx = side * (w * 0.27);
        const tz = 2.2 + r * 6.8;
        placeVoxel(createVoxelDiningSet(r + (side > 0 ? 1 : 0)), {
          x: tx,
          y: floor1Y,
          z: tz,
          halfW: 2.1,
          halfD: 1.15,
          colH: 0.96,
        });
      }
    }
    placeVoxel(createVoxelPottedPlant(), { x: -w * 0.41, y: floor1Y, z: d * 0.38, halfW: 0.6, halfD: 0.6, colH: 1.85 });
    placeVoxel(createVoxelPottedPlant(), { x: w * 0.41, y: floor1Y, z: d * 0.38, halfW: 0.6, halfD: 0.6, colH: 1.85 });

    const host = spawnGbaNpc('clerk', -2.4, floor1Y, partZ + 0.55, 2.48);
    const chef = spawnGbaNpc('chef', -1.8, floor1Y, -d * 0.28, 2.50);
    const diner = spawnGbaNpc('picnicker', w * 0.10, floor1Y, 4.8, 2.44);
    const foodie = spawnGbaNpc('fat_man', -w * 0.10, floor1Y, 5.2, 2.48);
    foodie.userData.paceAmp = 0.65;
    shellGroup.add(host, chef, diner, foodie);
    npcs.push(host, chef, diner, foodie);
    const foodieProf = buildArchetypeProfileById(interiorId, townName, 'fat_man', 'rest_foodie');
    pushLocalInteract(-w * 0.10, floor1Y, 5.2, {
      id: foodieProf.id,
      kind: 'npc_chat',
      label: `💬 ${foodieProf.name}`,
      hint: '品尝街头小吃 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: foodieProf,
    });
    pushLocalInteract(-2.4, floor1Y, partZ + 2.35, {
      id: `${interiorId}_rest_host`,
      kind: 'restaurant',
      label: '🍜 树果饭店点餐台',
      hint: '点一份招牌热汤拉面，恢复体力并提升斗志',
      radius: 3.4,
    });
    pushLocalInteract(-1.8, floor1Y, -d * 0.28, {
      id: `${interiorId}_rest_chef`,
      kind: 'npc_chat',
      label: '👨‍🍳 主厨 铁平（后厨重地）',
      hint: '与主厨交谈 / 讨教料理或切磋',
      radius: 3.0,
      npcProfile: {
        id: `${interiorId}_rest_chef`,
        archetypeId: 'chef',
        name: '主厨 铁平',
        role: '特级树果料理人',
        sprite: '/sprites/people/chef.png',
        greeting: '哈哈，居然推门进后厨啦！高汤正小火慢炖，小卡比兽闻香都走不动道！',
        greetings: [
          '哈哈，居然推门进后厨啦！高汤正小火慢炖，小卡比兽闻香都走不动道！',
          '火候正好！欢迎参观净厨，这锅秘制树果骨汤可是我的得意之作！',
        ],
        chatLines: [
          '本店坚持封闭式净厨现熬树果浓汤，前台点餐就能让全队干劲满满！',
          '街头美食餐车的阿明主厨是我小徒弟，他的烤树果松饼也很有一套！',
          '汤底讲究三小时文火慢熬，再放进现摘的甜橙橙果提鲜，绝不偷工减料！',
          '下雨和下雪天最忙了，大伙儿一进门就喊着来两碗滚烫叉烧拉面！',
          '我的搭档小卡比兽可是试菜冠军，要不要和它比划两招消消食？',
        ],
        battleLines: [
          '哈哈！颠勺练出的臂力可不是盖的，小卡比兽，上场消消食！',
          '料理人对战同样讲究火候与节奏！接招吧！',
        ],
        battleSpecies: 'munchlax',
        canBattle: true,
      },
    });
    pushLocalInteract(w * 0.10, floor1Y, 4.8, {
      id: `${interiorId}_rest_diner`,
      kind: 'npc_chat',
      label: '💬 野餐女孩 小满',
      hint: '交谈 / 打听情报 / 切磋对战',
      radius: 2.9,
      npcProfile: {
        id: `${interiorId}_rest_diner`,
        archetypeId: 'picnicker',
        name: '野餐女孩 小满',
        role: '美食巡礼训练家',
        sprite: '/sprites/people/picnicker.png',
        greeting: '这家的树果叉烧拉面在暖灯下吃起来太幸福啦！你也点一碗吧～',
        greetings: [
          '这家的树果叉烧拉面在暖灯下吃起来太幸福啦！你也点一碗吧～',
          '呜哇，刚喝完最后一口热汤，感觉整个人都元气满满！',
        ],
        chatLines: [
          '每次夜里逛完街看到饭店亮着暖黄灯光，总会忍不住进来喝碗热汤。',
          '我专门建了个美食巡礼笔记本，准备坐高铁吃遍每座城市的招牌店！',
          '伊布最喜欢闻着汤香趴在桌子旁边等我分它一块叉烧呢～',
          '悄悄告诉你，推开右边那扇木门还能见到正在熬汤的铁平主厨哦！',
          '吃饱喝足最有精神对战了，随时欢迎来一局饭后切磋！',
        ],
        battleLines: [
          '吃饱喝足力气满满！伊布，来一场元气十足的饭后切磋吧！',
          '热汤的斗志加成还没散呢，接好我的节奏哦！',
        ],
        battleSpecies: 'eevee',
        canBattle: true,
      },
    });
    return;
  }

  if (kind === 'hotel') {
    // ==================== 2-STORY GRAND HOTEL (1F Concierge & Lounge + 2F 3 Private Guest Suites) ====================
    placeVoxel(createVoxelRseReceptionCounter(9.2, 3.0), {
      x: 2.0,
      y: floor1Y,
      z: -d * 0.22,
      halfW: 4.6,
      halfD: 0.72,
      colH: 1.05,
    });
    placeVoxel(createVoxelLoungeSofa(4.8, '#ae3ec9'), {
      x: w * 0.28,
      y: floor1Y,
      z: 4.2,
      rotY: -Math.PI / 2,
      halfW: 2.4,
      halfD: 0.9,
      colH: 1.18,
    });
    placeVoxel(createVoxelTealGlassTable(3.0, 2.2), {
      x: w * 0.15,
      y: floor1Y,
      z: 4.2,
      halfW: 1.5,
      halfD: 1.1,
      colH: 0.82,
    });
    placeVoxel(createVoxelCushionStool('yellow'), { x: w * 0.15, y: floor1Y, z: 1.8, halfW: 0.58, halfD: 0.58, colH: 0.64 });
    placeVoxel(createVoxelCushionStool('coral'), { x: w * 0.15, y: floor1Y, z: 6.6, halfW: 0.58, halfD: 0.58, colH: 0.64 });
    placeVoxel(createVoxelBookshelf(3.4), { x: w * 0.34, y: floor1Y, z: -d * 0.41, halfW: 1.7, halfD: 0.6, colH: 1.95 });
    placeVoxel(createVoxelPottedPlant(), { x: -doorW * 0.72, y: floor1Y, z: d * 0.40, halfW: 0.6, halfD: 0.6, colH: 1.85 });
    placeVoxel(createVoxelPottedPlant(), { x: doorW * 0.72, y: floor1Y, z: d * 0.40, halfW: 0.6, halfD: 0.6, colH: 1.85 });

    const concierge = spawnGbaNpc('gentleman', 2.0, floor1Y, -d * 0.22 - 1.15, 2.50);
    const guest1F = spawnGbaNpc('beauty', 2.8, floor1Y, 4.2, 2.46);
    const vipHost = spawnGbaNpc('unused_male_receptionist', -1.6, floor1Y, 2.2, 2.48);
    vipHost.userData.stationary = true;
    const mayGuest = spawnGbaNpc('rs_may', -0.4, floor1Y, 6.2, 2.42);
    mayGuest.userData.paceAmp = 0.8;
    shellGroup.add(concierge, guest1F, vipHost, mayGuest);
    npcs.push(concierge, guest1F, vipHost, mayGuest);
    const vipHostProf = buildArchetypeProfileById(interiorId, townName, 'unused_male_receptionist', 'hotel_vip_host');
    const mayProf = buildArchetypeProfileById(interiorId, townName, 'rs_may', 'hotel_may');
    pushLocalInteract(-1.6, floor1Y, 2.2, {
      id: vipHostProf.id,
      kind: 'npc_chat',
      label: `💬 ${vipHostProf.name}`,
      hint: '跨城高铁航线导览 / 交谈 / 切磋',
      radius: 2.9,
      npcProfile: vipHostProf,
    });
    pushLocalInteract(-0.4, floor1Y, 6.2, {
      id: mayProf.id,
      kind: 'npc_chat',
      label: `💬 ${mayProf.name}`,
      hint: '交谈 / 打听情报 / 切磋对战',
      radius: 2.9,
      npcProfile: mayProf,
    });
    pushLocalInteract(2.0, floor1Y, -d * 0.22 + 0.9, {
      id: `${interiorId}_hotel_desk`,
      kind: 'hotel_desk',
      hotelId: interiorId,
      label: '🏨 酒店前台总管',
      hint: '办理入住领取二楼豪华客房房卡',
      radius: 3.5,
    });
    pushLocalInteract(2.8, floor1Y, 4.2, {
      id: `${interiorId}_hotel_guest`,
      kind: 'npc_chat',
      label: '💬 时尚丽人 琳达',
      hint: '交谈 / 打听情报 / 切磋对战',
      radius: 2.9,
      npcProfile: {
        id: `${interiorId}_hotel_guest`,
        archetypeId: 'beauty',
        name: '时尚丽人 琳达',
        role: '环球巡礼收藏家',
        sprite: '/sprites/people/beauty.png',
        greeting: '想上二楼豪华客房睡觉的话，记得先在一楼前台总管那儿领房卡哦！',
        greetings: [
          '想上二楼豪华客房睡觉的话，记得先在一楼前台总管那儿领房卡哦！',
          '呀，在大堂沙发喝下午茶偶遇同道训练家，真有缘分呢～',
        ],
        chatLines: [
          '二楼每间客房都有独立电子门禁锁，只认对应房号的房卡，特别安全私密！',
          '我刚坐城际高铁从另一座城市赶来，车窗外的沿途山海风景美极了！',
          '在大床房睡一觉不仅满血回蓝，还能拿到 35 秒的斗志强化，超值！',
          '退房时把房卡交还总管，电子锁还会贴心地自动重新上锁哦。',
          '旅途间隙切磋一局也很雅致，来和我的梦幻搭档过两招吗？',
        ],
        battleLines: [
          '让优雅与默契在大堂绽放吧！请多指教～',
          '环球巡礼收藏家的珍藏阵容，可别小瞧哦！',
        ],
        battleSpecies: 'mew',
        canBattle: true,
      },
    });

    // 2F 3 Private Suites with Solid Walls, Keycard-Locked Doors & Chibi-Scaled Voxel Double Beds!
    const corrZ = 3.2;
    const eastSpanStart = -w * 0.44 + 5.2;
    const suiteSpan = (w * 0.48 - eastSpanStart) / 3;
    const quiltColors: ('berry' | 'azure' | 'mint')[] = ['berry', 'azure', 'mint'];
    const suiteInspectNotes = [
      '【201 豪华大床房】电子感应门禁亮着待机蓝灯，需刷 201 号房卡解锁。',
      '【202 景观大床房】电子门禁处于锁定状态，需持 202 号专属房卡方可刷卡进入。',
      '【203 尊享套房】电子门禁处于锁定状态，需持 203 号专属房卡方可刷卡进入。',
    ];
    for (let si = 0; si < 3; si++) {
      const roomNo = `20${si + 1}`;
      const sx0 = eastSpanStart + si * suiteSpan;
      const sx1 = sx0 + suiteSpan;
      const scx = (sx0 + sx1) * 0.5;
      addInteriorWallWithDoor(2, 'x', corrZ, sx0, sx1, scx, 3.3, {
        id: `${interiorId}_suite_door_${roomNo}`,
        mode: 'hotel_keycard',
        hotelId: interiorId,
        roomNumber: roomNo,
        label: `🔒 ${roomNo} 豪华客房门`,
        inspectNote: suiteInspectNotes[si],
      });
      if (si > 0) addSolidPartition(2, 'z', sx0, -d * 0.49, corrZ);
      else addSolidPartition(2, 'z', sx0, -d * 0.22, corrZ);

      placeVoxel(createVoxelDoubleBed(quiltColors[si]), {
        x: scx - 0.9,
        y: floor2Y,
        z: -d * 0.28,
        halfW: 1.9,
        halfD: 2.2,
        colH: 0.95,
        floor: 2,
      });
      pushLocalInteract(scx + 0.8, floor2Y, -d * 0.22, {
        id: `${interiorId}_suite_bed_${si}`,
        kind: 'hotel_bed',
        hotelId: interiorId,
        roomNumber: roomNo,
        label: `🛏️ ${roomNo} 豪华客房大床`,
        hint: '在柔软体素大床上睡觉，全队体力回满并获强化',
        radius: 2.8,
      });
      placeVoxel(createVoxelNightstandWithLamp(), {
        x: scx - 3.3,
        y: floor2Y,
        z: -d * 0.38,
        halfW: 0.6,
        halfD: 0.55,
        colH: 1.2,
        floor: 2,
      });
      placeVoxel(createVoxelStudyDeskSet(), {
        x: scx + 2.6,
        y: floor2Y,
        z: -d * 0.36,
        halfW: 1.45,
        halfD: 0.8,
        colH: 1.2,
        floor: 2,
      });
    }
    return;
  }

  // ==================== 2-STORY DUPLEX TRAINER APARTMENT (`house`) ====================
  placeVoxel(createVoxelLoungeSofa(4.6, '#3b5bdb'), {
    x: -1.6,
    y: floor1Y,
    z: 6.8,
    rotY: Math.PI,
    halfW: 2.3,
    halfD: 0.9,
    colH: 1.18,
  });
  placeVoxel(createVoxelTealGlassTable(3.0, 2.0), { x: -1.6, y: floor1Y, z: 4.0, halfW: 1.5, halfD: 1.0, colH: 0.82 });
  placeVoxel(createVoxelWallMonitor(2.8, 1.5), { x: -1.6, y: floor1Y + 1.6, z: -d * 0.45, solid: false });
  placeVoxel(createVoxelKitchenRangeUnit(), { x: w * 0.28, y: floor1Y, z: -d * 0.38, halfW: 1.25, halfD: 0.78, colH: 2.1 });
  placeVoxel(createVoxelDiningSet(1), { x: w * 0.24, y: floor1Y, z: 2.4, halfW: 2.1, halfD: 1.15, colH: 0.96 });
  placeVoxel(createVoxelBookshelf(3.2), { x: w * 0.41, y: floor1Y, z: -1.2, rotY: -Math.PI / 2, halfW: 1.6, halfD: 0.6, colH: 1.95 });
  placeVoxel(createVoxelPottedPlant(), { x: w * 0.40, y: floor1Y, z: d * 0.38, halfW: 0.6, halfD: 0.6, colH: 1.85 });

  const res1 = spawnGbaNpc('woman_1', 1.6, floor1Y, 5.4, 2.46);
  const res2 = spawnGbaNpc('boy', w * 0.14, floor1Y, 5.0, 2.38);
  shellGroup.add(res1, res2);
  npcs.push(res1, res2);
  pushLocalInteract(1.6, floor1Y, 5.4, {
    id: `${interiorId}_apt_woman`,
    kind: 'npc_chat',
    label: '💬 公寓主人 雅琴姐',
    hint: '交谈 / 打听邻里情报',
    radius: 2.8,
    npcProfile: {
      id: `${interiorId}_apt_woman`,
      archetypeId: 'woman_1',
      name: '公寓主人 雅琴姐',
      role: '热心市民',
      sprite: '/sprites/people/woman_1.png',
      greeting: `欢迎来${townName}复式公寓做客！走左侧楼梯可以上二楼参观卧室和书房哦！`,
      greetings: [
        `欢迎来${townName}复式公寓做客！走左侧楼梯可以上二楼参观卧室和书房哦！`,
        '难得有年轻训练家来家里串门，快坐下喝口热茶歇会儿吧～',
      ],
      chatLines: [
        '街上的高杆路灯、公交车和公园长椅越修越精致，住在城里真舒心！',
        '累了随时去宝可梦中心找乔伊小姐，深夜那里也一直亮着暖光。',
        '我家小星天天在二楼书桌前研究宝可梦图鉴，立志要拿遍全联盟徽章！',
        '楼下不远就有公交站，想去城郊高铁站或商业街几分钟就到了。',
        '出门在外记得照顾好自己和身边的宝可梦，常来家里坐坐呀！',
      ],
      battleSpecies: 'bulbasaur',
      canBattle: false,
    },
  });
  pushLocalInteract(w * 0.14, floor1Y, 5.0, {
    id: `${interiorId}_apt_boy`,
    kind: 'npc_chat',
    label: '💬 少年训练家 小星',
    hint: '交谈 / 发起切磋对战',
    radius: 2.8,
    npcProfile: {
      id: `${interiorId}_apt_boy`,
      archetypeId: 'youngster',
      name: '少年训练家 小星',
      role: '见习宝可梦少年',
      sprite: '/sprites/people/youngster.png',
      greeting: '哇！你带着超帅的伙伴宝可梦！能和我切磋一局让我学几招吗？',
      greetings: [
        '哇！你带着超帅的伙伴宝可梦！能和我切磋一局让我学几招吗？',
        '酷毙了！我长大也要像你一样带着搭档周游全世界！',
      ],
      chatLines: [
        '我每天都在二楼书桌背属性相克表，水克火、火克草、草克水！',
        '听说郊外的晶簇石头敲碎后能拿到闪闪发光的星星沙子！',
        '刚才我趴在二楼窗边数了好几辆亮着车灯驶过的公交和出租车！',
        '妈妈说等我把皮卡丘照顾得白白胖胖的，就准我坐高铁去旅行！',
        '如果你发现了稀有的异色宝可梦，下次串门一定要讲给我听呀！',
      ],
      battleLines: [
        '太棒啦！皮卡丘，让我们把昨晚背的战术全用出来！',
        '前辈请全力指点我吧！我不会轻易认输的！',
      ],
      battleSpecies: 'pikachu',
      canBattle: true,
    },
  });

  // 2F Master Bedroom + Study separated by solid walls & manual interactive doors
  const roomX0 = -w * 0.44 + 5.2;
  addInteriorWallWithDoor(2, 'z', roomX0, -d * 0.49, d * 0.49, -2.5, 3.4, {
    id: `${interiorId}_apt_hall_door`,
    mode: 'manual',
    label: '🚪 二楼起居走廊门',
    inspectNote: '通往二楼书房与主卧的体素橡木房门，转动门把手即可推开。',
  });
  addInteriorWallWithDoor(2, 'x', 1.2, roomX0, w * 0.49, (roomX0 + w * 0.49) * 0.5, 3.3, {
    id: `${interiorId}_apt_bed_door`,
    mode: 'manual',
    label: '🚪 二楼卧室门',
    inspectNote: '公寓主人的温馨卧室门，请礼貌手动开关房门哦。',
  });
  const mbX = (roomX0 + w * 0.48) * 0.5;
  placeVoxel(createVoxelDoubleBed('berry'), { x: mbX, y: floor2Y, z: -d * 0.28, halfW: 1.9, halfD: 2.2, colH: 0.95, floor: 2 });
  placeVoxel(createVoxelNightstandWithLamp(), { x: mbX - 2.8, y: floor2Y, z: -d * 0.38, halfW: 0.6, halfD: 0.55, colH: 1.2, floor: 2 });
  placeVoxel(createVoxelStudyDeskSet(), { x: mbX - 1.8, y: floor2Y, z: d * 0.34, rotY: Math.PI, halfW: 1.45, halfD: 0.8, colH: 1.2, floor: 2 });
  placeVoxel(createVoxelCushionStool('blue'), { x: mbX - 1.8, y: floor2Y, z: d * 0.18, halfW: 0.58, halfD: 0.58, colH: 0.64, floor: 2 });
  placeVoxel(createVoxelBookshelf(3.0), { x: mbX + 2.2, y: floor2Y, z: d * 0.38, rotY: Math.PI, halfW: 1.5, halfD: 0.6, colH: 1.95, floor: 2 });
}
