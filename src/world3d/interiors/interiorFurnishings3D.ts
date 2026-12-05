import * as THREE from 'three';
import { createInteriorRefrigerator, createInteriorSink, createInteriorToilet, createInteriorWardrobe } from './interiorFixtures3D';
import { createRestaurantDiningTable } from './restaurantFurniture3D';
import { createFlushRoomLight } from '../buildingServices3D';
import { createVoxelMartATM, createVoxelMartChestFreezer, createVoxelMartRefrigerator, DEFAULT_MART_FEATURES, DEFAULT_MART_SHELF_SCALE, planMartFixtures, type MartFeatures } from './martFixtures3D';
import { registerNightReactiveHook } from '../townAssetLoader';
import { buildArchetypeProfileById } from '../../data/npcDialogues3D';
import {WALK_IN_WALL_THICKNESS} from '../walkInStairPlan3D';
import {createAccessFog} from '../accessFog3D';
import { getHeldHotelKeycard, type TownCollider, type ProximityAutoDoor3D, type TownInteractPoint } from '../townTypes';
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
  walkOnFurniture?: boolean;
  kind: WalkInBuildingKind;
  martFeatures?: Partial<MartFeatures>;
  martShelfScale?: number;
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
  ) => ProximityAutoDoor3D;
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
    martFeatures,
    martShelfScale,
    interiorId,
    townName,
    shellGroup,
    npcs,
    colliders,
    autoDoors,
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
      const bodyHeight = obj.userData.furnitureBodyHeight;
      const maxY = ctx.walkOnFurniture
        ? baseWorldY + opts.y + (bodyHeight !== undefined ? bodyHeight * obj.scale.y : opts.colH ?? new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).y)
        : minY + (fIdx === 2 ? H2 : H1);
      const solid=makeLocalObb(opts.x, opts.z, opts.halfW, opts.halfD, opts.rotY ?? 0, opts.colH ?? 1.2, minY, maxY);
      colliders.push(solid);
      if(obj.getObjectByName('Study_computer'))obj.userData.deskCollider=solid;
    }
  };

  const addShowerEnclosure = (id:string,label:string,x0:number,x1:number,z:number,y:number,height:number,screenName:string,doorName:string,doorFraction=.44) => {
    const doorWidth=Math.min(2.4,(x1-x0)*doorFraction),panelStart=x0+doorWidth,panelWidth=x1-panelStart,glassHeight=height-.08;
    const glass=new THREE.MeshLambertMaterial({color:0xb9d4d5,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide});
    const frame=new THREE.MeshLambertMaterial({color:0x8b9a99});
    const panel=new THREE.Mesh(new THREE.BoxGeometry(panelWidth,glassHeight,.09),glass);
    panel.name=screenName;panel.userData.noGround=true;panel.position.set((panelStart+x1)/2,y+glassHeight/2,z);shellGroup.add(panel);
    colliders.push(makeLocalObb((panelStart+x1)/2,z,panelWidth/2,.05,0,glassHeight,baseWorldY+y,baseWorldY+y+glassHeight));
    for(const x of [x0,panelStart,x1]){
      const post=addVoxelBox(shellGroup,.1,glassHeight,.14,frame,x,y,z);post.name='Shower_glass_frame';post.userData.noGround=true;
    }
    for(const yy of [y+.06,y+glassHeight-.06]){const track=addVoxelBox(shellGroup,x1-x0,.12,.28,frame,(x0+x1)/2,yy,z);track.userData.noGround=true;track.name='Shower_sliding_track'}
    const pivot=new THREE.Group();pivot.name=doorName;pivot.userData.noGround=true;pivot.userData.skipStaticMerge=true;pivot.position.set(x0,y,z+.14);shellGroup.add(pivot);
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(doorWidth-.12,glassHeight-.1,.09),glass);
    leaf.position.set(doorWidth/2,glassHeight/2,0);leaf.name='Shower_glass_door_leaf';pivot.add(leaf);
    const handle=addVoxelBox(pivot,.10,.6,.12,frame,doorWidth-.27,1.25,.08);handle.userData.noGround=true;
    const collider=makeLocalObb(x0+doorWidth/2,z,doorWidth/2,.08,0,glassHeight,baseWorldY+y,baseWorldY+y+glassHeight);colliders.push(collider);
    const wp=localToWorldXZ(x0+doorWidth/2,z);
    const door:ProximityAutoDoor3D={id,mode:'manual',mechanism:'sliding',label,worldX:wp.wx,worldY:baseWorldY+y,worldZ:wp.wz,triggerRadius:2.5,openT:0,isOpen:false,swingDir:1,normalX:Math.sin(ctx.rotY),normalZ:Math.cos(ctx.rotY),collider,applyOpenT:(t)=>{pivot.position.x=x0+doorWidth*t}};
    autoDoors.push(door);
    pushLocalInteract(x0+doorWidth/2,y,z,{id:`${id}_pt`,kind:'building_door',label,hint:'打开或关闭淋浴玻璃门',doorRef:door,pickObjects:[pivot],markerObject:handle,radius:2.5});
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
      z: -d * .5 + .98,
      halfW: 1.7,
      halfD: 0.6,
      colH: 3.04,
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
    // On larger lots, receiving is reached from the rear door and connects
    // directly to stock. Staff rooms have their own doors off the sales floor.
    const hasStockRoom = w >= 25 && d >= 24;
    if (hasStockRoom) {
      const backZ=-d*.22, rear=-d*.5, left=-w*.5, right=w*.5;
      const a=-w*.28, b=-w*.14, c=w*.14;
      const staffDoor=(start:number,end:number,center:number,id:string,label:string,width=2.5)=>
        addInteriorWallWithDoor(1,'x',backZ,start,end,center,width,{id:`${interiorId}_${id}`,mode:'manual',label});
      staffDoor(left,a,(left+a)/2,'staff_room_door','🚪 员工休息室');
      staffDoor(a,b,(a+b)/2,'staff_toilet_door','🚪 员工卫生间',2.2);
      staffDoor(b,c,0,'receiving_door','🚪 后场收货通道',2.6);
      addSolidPartition(1,'x',backZ,c,right);
      for(const x of [a,b])addSolidPartition(1,'z',x,rear,backZ);
      addInteriorWallWithDoor(1,'z',c,rear,backZ,-d*.39,2.6,{
        id:`${interiorId}_stockroom_door`,mode:'manual',label:'🚪 收货区与仓库',inspectNote:'货物从后门进入收货区，再经此门送入仓库。',
      });
      const staffTable=createVoxelTealGlassTable(2.4,1.4);staffTable.name='Mart_staff_break_table';
      placeVoxel(staffTable,{x:(left+a)/2,y:floor1Y,z:rear+1.5,halfW:1.2,halfD:.7,colH:.82});
      const locker=createInteriorWardrobe(3.6,1.8);locker.name='Mart_staff_locker';
      placeVoxel(locker,{x:left+.65,y:floor1Y,z:rear+3.7,rotY:Math.PI/2,halfW:.9,halfD:.4,colH:3.6});
      const toilet=createInteriorToilet();toilet.name='Mart_staff_toilet';
      placeVoxel(toilet,{x:a+1.1,y:floor1Y,z:rear+1.0,halfW:.5,halfD:.6,colH:1.2});
      const sink=createInteriorSink();sink.name='Mart_staff_sink';
      placeVoxel(sink,{x:b-1.05,y:floor1Y,z:rear+.72,halfW:.85,halfD:.48,colH:1.4});
      const rack=new THREE.Group();rack.name='Mart_stockroom_rack';
      const rackW=Math.min(4.8,(right-c)-1.2),steel=new THREE.MeshLambertMaterial({color:0x76898b}),box=new THREE.MeshLambertMaterial({color:0xb9956c});
      for(const x of [-rackW/2+.1,rackW/2-.1])addVoxelBox(rack,.2,3.4,1.1,steel,x,0,0);
      for(const y of [.15,1.2,2.25,3.3])addVoxelBox(rack,rackW,.12,1.1,steel,0,y,0);
      for(const y of [.28,1.33,2.38])for(let x=-rackW/2+.5;x<rackW/2-.3;x+=.8){
        addVoxelBox(rack,.68,.7,.8,box,x,y,0);
        addVoxelBox(rack,.2,.25,.02,steel,x,y+.22,.41);
      }
      placeVoxel(rack,{x:(c+right)/2,y:floor1Y,z:rear+.85,halfW:rackW/2,halfD:.56,colH:3.4});
      const crateMat=new THREE.MeshLambertMaterial({color:0xb78b5b});
      const crate=new THREE.Group();crate.name='Mart_receiving_cartons';
      addVoxelBox(crate,1.1,.8,.85,crateMat,0,0,0);addVoxelBox(crate,.8,.6,.7,crateMat,0,.8,0);
      placeVoxel(crate,{x:b+.78,y:floor1Y,z:rear+1.0,halfW:.55,halfD:.43,colH:1.4});
      for(const x of [(left+a)/2,(a+b)/2,0,(c+right)/2]){
        const light=createFlushRoomLight();light.name='Mart_back_room_light';light.userData.noGround=true;
        light.position.set(x,floor1Y+H1-.38,(rear+backZ)/2);shellGroup.add(light);
      }
    }
    // Physical fixtures are laid out together, preserving a clear route from the entrance.
    const features={...DEFAULT_MART_FEATURES,...martFeatures};
    const placements=planMartFixtures(w,d,features),shelfScale=Number.isFinite(martShelfScale)?THREE.MathUtils.clamp(martShelfScale!, .8,1.6):DEFAULT_MART_SHELF_SCALE;
    for(const item of placements){
      let object:THREE.Group;
      if(item.kind==='shelf'){object=createVoxelMartGondola(4.8,item.variant??0);object.name='Mart_stocked_shelf';object.scale.y=shelfScale;}
      else if(item.kind==='checkout'){object=createVoxelMartCheckoutCounter();object.name='Mart_checkout_counter';object.scale.y=1.3;}
      else if(item.kind==='seating'){
        object=new THREE.Group();object.name='Mart_window_seating';
        const wood=new THREE.MeshLambertMaterial({color:0xb88b60}),metal=new THREE.MeshLambertMaterial({color:0x536474});
        addVoxelBox(object,4.4,.18,1.1,wood,0,1.0,0);
        for(const x of [-1.85,1.85])addVoxelBox(object,.14,1,.14,metal,x,0,0);
        for(const x of [-1.35,0,1.35]){
          addVoxelBox(object,.7,.16,.7,wood,x,.58,-1.15);
          addVoxelBox(object,.14,.58,.14,metal,x,0,-1.15);
        }
      }
      else if(item.kind==='atm')object=createVoxelMartATM();
      else if(item.kind==='freezer')object=createVoxelMartChestFreezer();
      else object=createVoxelMartRefrigerator(item.kind);
      placeVoxel(object,{x:item.x,y:floor1Y,z:item.z,rotY:item.rotation,halfW:item.halfW,halfD:item.halfD,colH:item.kind==='shelf'?1.92*shelfScale:item.kind==='checkout'?1.3:item.kind==='freezer'?1.36:item.kind==='seating'?1.18:2.4});
      if(item.kind==='seating')for(const x of [-1.35,0,1.35])
        colliders.push(makeLocalObb(item.x+x,item.z-1.15,.35,.35,0,.74,baseWorldY+floor1Y-.2,baseWorldY+floor1Y+.74));
    }
    const checkout=placements.find(item=>item.kind==='checkout');
    if(checkout){
      const clerk=spawnGbaNpc('clerk',checkout.x,floor1Y,checkout.z-1.55,2.5);shellGroup.add(clerk);npcs.push(clerk);
      pushLocalInteract(checkout.x,floor1Y,checkout.z+1.0,{id:`${interiorId}_mart_clerk`,kind:'poke_mart',label:'🏪 友好百货收银员',hint:'选购精灵球、树果补给与精品饰品',radius:3.4});
    }
    // Keep the upstream delivery and elderly customer interactions alongside the redesigned shop layout.
    const courierX=hasStockRoom?-w*.40:-w*.26, courierZ=d*.26;
    const grandmaX=w*.20, grandmaZ=d*.34;
    const courier=spawnGbaNpc('mg_deliveryman',courierX,floor1Y,courierZ,2.46);
    courier.userData.stationary=true;
    const grandma=spawnGbaNpc('old_woman',grandmaX,floor1Y,grandmaZ,2.38);
    grandma.userData.paceAmp=.7;
    shellGroup.add(courier,grandma);npcs.push(courier,grandma);
    const courierProf=buildArchetypeProfileById(interiorId,townName,'mg_deliveryman','mart_courier');
    const grandmaProf=buildArchetypeProfileById(interiorId,townName,'old_woman','mart_grandma');
    pushLocalInteract(courierX,floor1Y,courierZ,{id:courierProf.id,kind:'npc_chat',label:`💬 ${courierProf.name}`,hint:'签收联盟神秘快递 / 交谈 / 切磋',radius:2.9,npcProfile:courierProf});
    pushLocalInteract(grandmaX,floor1Y,grandmaZ,{id:grandmaProf.id,kind:'npc_chat',label:`💬 ${grandmaProf.name}`,hint:'暖心疗愈 / 交谈 / 切磋',radius:2.9,npcProfile:grandmaProf});
    const shopper=spawnGbaNpc('lass',-w*.06,floor1Y,d*.12,2.44);shellGroup.add(shopper);npcs.push(shopper);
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
    const kitchenWest = -w * 0.44 + 6.5;
    addInteriorWallWithDoor(1, 'x', partZ, kitchenWest, w * 0.49, w * 0.26, 3.2, {
      id: `${interiorId}_kitchen_door`,
      mode: 'manual',
      label: '🚪 后厨净厨木门',
      inspectNote: '门上挂着「净厨重地 · 请敲门后手动推门入内」木牌，门缝里飘出浓郁树果骨汤香气！',
    });
    // Keep the stair run outside the kitchen enclosure.
    addSolidPartition(1, 'z', kitchenWest, -d * 0.49, partZ);

    // Inside Enclosed Back Kitchen (`z = -d*0.48 .. partZ`): Twin Voxel Stoves + Hoods + Beverage Cooler + Chef!
    const kitchenRear=d>=24&&w>=25?-d*.5+.5:-d*.39-.76;
    for(const x of [-4.2,.2]){
      const range=createVoxelKitchenRangeUnit();range.name='Restaurant_kitchen_range';
      placeVoxel(range,{x,y:floor1Y,z:kitchenRear+.76,halfW:1.25,halfD:.78,colH:2.1});
    }
    placeVoxel(createVoxelGlassFreezer(3.2), { x: -w * 0.19, y: floor1Y, z: -d * 0.23, rotY: Math.PI / 2, halfW: 1.6, halfD: 0.6, colH: 2.15 });

    // Back-of-house preparation and washing, kept clear of the service and rear doors.
    if (w >= 25 && d >= 24) {
      placeVoxel(createInteriorSink(), { x: w * 0.08, y: floor1Y, z: kitchenRear+.48, halfW: 0.85, halfD: 0.48, colH: 1.35 });
      placeVoxel(createInteriorRefrigerator(), { x: w * 0.39, y: floor1Y, z: kitchenRear+.55, halfW: 0.63, halfD: 0.53, colH: 2.35 });
      const pantry=createInteriorWardrobe(3.4,2.6);pantry.name='Restaurant_kitchen_storage';
      placeVoxel(pantry,{x:w*.49-.5,y:floor1Y,z:partZ-2,rotY:-Math.PI/2,halfW:1.3,halfD:.4,colH:3.4});
      // The public toilet opens from the dining room and shares the kitchen
      // wall; the service door and rear deliveries remain independent.
      const right=w*.49, toiletLeft=right-4.6, toiletFront=partZ+6;
      const bathroomFloor=addVoxelBox(shellGroup,4.4,.025,5.8,new THREE.MeshLambertMaterial({color:0xcbd8d3}),(toiletLeft+right)/2,floor1Y+.02,(partZ+toiletFront)/2,false);
      bathroomFloor.name='Restaurant_toilet_floor';bathroomFloor.userData.noGround=true;
      addSolidPartition(1,'x',toiletFront,toiletLeft,right);
      addInteriorWallWithDoor(1,'z',toiletLeft,partZ,toiletFront,partZ+3,2.6,{
        id:`${interiorId}_public_toilet`,mode:'manual',label:'🚪 饭店卫生间',inspectNote:'从用餐区进入的公共卫生间。',
      });
      const wc=createInteriorToilet();wc.name='Restaurant_public_toilet';
      placeVoxel(wc,{x:right-.75,y:floor1Y,z:partZ+1.1,rotY:-Math.PI/2,halfW:.5,halfD:.56,colH:1.2});
      const basin=createInteriorSink();basin.name='Restaurant_public_basin';
      placeVoxel(basin,{x:right-.65,y:floor1Y,z:toiletFront-1.0,rotY:-Math.PI/2,halfW:.85,halfD:.48,colH:1.4});
      const ceiling=addVoxelBox(shellGroup,4.45,.12,5.8,new THREE.MeshLambertMaterial({color:0xe6e4dc}),(toiletLeft+right)/2,floor1Y+H1-.4,(partZ+toiletFront)/2);
      ceiling.name='Restaurant_toilet_ceiling';ceiling.userData.noGround=true;
      const lamp=createFlushRoomLight();lamp.name='Restaurant_toilet_light';lamp.userData.noGround=true;
      lamp.position.set((toiletLeft+right)/2,floor1Y+H1-.72,(partZ+toiletFront)/2);shellGroup.add(lamp);
    }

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
        const tx = side < 0 ? -w * 0.16 : w * 0.27;
        const tz = 2.2 + r * 6.8;
        const table = side > 0 && r === 0 ? createRestaurantDiningTable(4) : createVoxelDiningSet(r + (side > 0 ? 1 : 0));
        if (!(side > 0 && r === 0)) table.scale.y = 1.4;
        placeVoxel(table, {
          x: tx,
          y: floor1Y,
          z: tz,
          halfW: 2.1,
          halfD: side > 0 && r === 0 ? 1.9 : 1.15,
          colH: 1.7,
        });
      }
    }
    // Upper-floor corridor runs behind two private dining rooms and connects to the stair landing.
    const roomStart = -w * 0.44 + 7.7, roomEnd = w * .5 - .5, roomMid = (roomStart + roomEnd) * .5, corridorZ = -d * .09;
    for (const [index, left, right] of [[1, roomStart, roomMid], [2, roomMid, roomEnd]] as const) {
      const cx = (left + right) * .5;
      addInteriorWallWithDoor(2, 'x', corridorZ, left, right, cx, 3.2, { id: `${interiorId}_private_room_${index}`, mode: 'manual', label: `🚪 ${index}号包厢`, inspectNote: '二楼独立用餐包厢。' });
      placeVoxel(createRestaurantDiningTable(index === 1 ? 4 : 6), { x: cx, y: floor2Y, z: d * .19, halfW: index === 1 ? 1.25 : 1.65, halfD: 1.85, colH: 1.7, floor: 2 });
      placeVoxel(createVoxelBookshelf(2.2), { x: left + 1.65, y: floor2Y, z: corridorZ + .8, halfW: 1.1, halfD: .6, colH: 3.04, floor: 2 });
      placeVoxel(createVoxelPottedPlant(), { x: right - 1.2, y: floor2Y, z: d * .41, halfW: .6, halfD: .6, colH: 1.85, floor: 2 });
      const frame = new THREE.MeshLambertMaterial({ color: 0x765440 });
      const picture = new THREE.MeshLambertMaterial({ color: index === 1 ? 0x7ca29a : 0xbb8b68 });
      addVoxelBox(shellGroup, 1.9, 1.25, .12, frame, left + 1.5, floor2Y + 2.8, corridorZ + .25, false);
      addVoxelBox(shellGroup, 1.62, .95, .08, picture, left + 1.5, floor2Y + 2.95, corridorZ + .34, false);
    }
    addSolidPartition(2, 'z', roomMid, corridorZ, d * .49);
    if(w>=25&&d>=24){
      // Two additional rear private rooms share a corridor with the front
      // rooms, rather than leaving the rear half of the floor unused.
      const roomFront=-d*.25,roomBack=-d*.49;
      for(const x of [roomStart,roomMid])addSolidPartition(2,'z',x,roomBack,roomFront);
      for(const [index,left,right] of [[3,roomStart,roomMid],[4,roomMid,roomEnd]] as const){
        const cx=(left+right)/2;
        addInteriorWallWithDoor(2,'x',roomFront,left,right,right-2.1,3.2,{id:`${interiorId}_private_room_${index}`,mode:'manual',label:`🚪 ${index}号包厢`,inspectNote:'二楼后侧独立用餐包厢。'});
        const table=createRestaurantDiningTable(index===3?4:6);table.name=`Restaurant_rear_table_${index}`;
        placeVoxel(table,{x:cx,y:floor2Y,z:-d*.375,halfW:index===3?1.25:1.65,halfD:1.85,colH:1.7,floor:2});
      }
      const cabinet=createInteriorWardrobe(H2-.3,2.8);cabinet.name='Restaurant_upper_storage';
      placeVoxel(cabinet,{x:-w*.5+.9,y:floor2Y,z:-d*.36,rotY:Math.PI/2,halfW:1.4,halfD:.4,colH:H2-.3,floor:2});
    }
    const decorWood = new THREE.MeshLambertMaterial({ color: 0x926b52 });
    const decorLight = new THREE.MeshBasicMaterial({ color: 0xffe6ad });
    for (const x of [roomStart + 2, roomMid, roomEnd - 2]) {
      addVoxelBox(shellGroup, .22, .7, .22, decorWood, x, floor2Y + H2 - 1.05, -d * .32, false);
      addVoxelBox(shellGroup, 1.1, .28, 1.1, decorLight, x, floor2Y + H2 - 1.2, -d * .32, false);
      addVoxelBox(shellGroup, 1.7, 1.05, .12, decorWood, x, floor2Y + 2.75, -d * .48, false);
      addVoxelBox(shellGroup, 1.4, .75, .08, new THREE.MeshLambertMaterial({ color: 0x81a29c }), x, floor2Y + 2.9, -d * .48 + .10, false);
    }
    placeVoxel(createVoxelPottedPlant(), { x: roomEnd - 1.2, y: floor2Y, z: -d * .40, halfW: .6, halfD: .6, colH: 1.85, floor: 2 });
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
    const hasBackRooms=w>=35&&d>=28;
    if(hasBackRooms){
      const back=-d*.49,front=-d*.30,luggageLeft=-w*.31,luggageRight=-w*.12,staffLeft=w*.17,staffRight=w*.49;
      addSolidPartition(1,'z',luggageLeft,back,front);addSolidPartition(1,'z',luggageRight,back,front);
      addInteriorWallWithDoor(1,'x',front,luggageLeft,luggageRight,(luggageLeft+luggageRight)/2,2.8,{id:`${interiorId}_luggage_room`,mode:'manual',label:'🚪 行李寄放间',inspectNote:'供旅客暂存行李。'});
      addSolidPartition(1,'z',staffLeft,back,front);
      addInteriorWallWithDoor(1,'x',front,staffLeft,staffRight,staffLeft+2.4,2.8,{id:`${interiorId}_staff_room`,mode:'manual',label:'🚪 员工休息室',inspectNote:'酒店员工休息与交接的房间。'});
      const rack=createVoxelBookshelf(2.2);rack.name='Hotel_luggage_shelf';
      placeVoxel(rack,{x:luggageLeft+.75,y:floor1Y,z:(back+front)/2,rotY:Math.PI/2,halfW:1.1,halfD:.6,colH:3.04});
      const luggage=new THREE.Group();luggage.name='Hotel_stored_luggage';
      const caseMat=new THREE.MeshLambertMaterial({color:0x795d51}),caseTrim=new THREE.MeshLambertMaterial({color:0x483a35});
      addVoxelBox(luggage,1.15,1.45,.75,caseMat,-.55,0,0);addVoxelBox(luggage,1.0,1.15,.7,caseMat,.58,0,0);
      addVoxelBox(luggage,.55,.1,.12,caseTrim,-.55,1.45,0);addVoxelBox(luggage,.45,.1,.12,caseTrim,.58,1.15,0);
      placeVoxel(luggage,{x:luggageRight-1.5,y:floor1Y,z:back+1,halfW:1.15,halfD:.45,colH:1.55});
      const sofa=createVoxelLoungeSofa(4.2,'#a58a76');sofa.name='Hotel_staff_sofa';
      placeVoxel(sofa,{x:w*.35,y:floor1Y,z:back+1.25,halfW:2.1,halfD:.9,colH:1.18});
      const desk=createVoxelStudyDeskSet();desk.name='Hotel_staff_desk';
      placeVoxel(desk,{x:staffRight-2.0,y:floor1Y,z:front-1.55,rotY:-Math.PI/2,halfW:1.45,halfD:.8,colH:1.2});
      const staffLight=createFlushRoomLight();staffLight.name='Hotel_staff_room_light';staffLight.userData.noGround=true;
      staffLight.position.set((staffLeft+staffRight)/2,floor1Y+H1-.38,(back+front)/2);shellGroup.add(staffLight);
    }
    placeVoxel(createVoxelRseReceptionCounter(9.2, 3.0), {
      x: 2.0,
      y: floor1Y,
      z: -d * 0.22,
      halfW: 4.6,
      halfD: 0.72,
      colH: 1.05,
    });
    // A low rug defines the guest lounge without obstructing the front desk or
    // the corridor leading to the staff and luggage rooms.
    const loungeRug=addVoxelBox(shellGroup,8.5,.025,7.1,new THREE.MeshLambertMaterial({color:0xb7a5a0}),w*.22,floor1Y+.02,4.2,false);
    loungeRug.name='Hotel_lounge_rug';loungeRug.userData.noGround=true;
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
    placeVoxel(createVoxelBookshelf(3.4), { x: w * 0.34, y: floor1Y, z: hasBackRooms?-d*.30+.76:-d*.5+.98, halfW: 1.7, halfD: 0.6, colH: 3.04 });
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
    const eastSpanStart = -w * 0.44 + 7.7;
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
      const suiteDoor = addInteriorWallWithDoor(2, 'x', corrZ, sx0, sx1, scx, 3.3, {
        id: `${interiorId}_suite_door_${roomNo}`,
        mode: 'hotel_keycard',
        hotelId: interiorId,
        roomNumber: roomNo,
        label: `🔒 ${roomNo} 豪华客房门`,
        inspectNote: suiteInspectNotes[si],
      });
      const privacy = new THREE.Group();
      privacy.name = '客房门禁 '+roomNo;
      privacy.position.y = floor2Y;
      privacy.userData.skipStaticMerge = true;
      const backFace=(-d+WALK_IN_WALL_THICKNESS)/2;
      const rightFace=si===2?(w-WALK_IN_WALL_THICKNESS)/2:sx1-.21;
      privacy.add(createAccessFog([[sx0+.21,.02,backFace,rightFace,H2-.04,corrZ-.21]]));
      privacy.visible = getHeldHotelKeycard(interiorId) !== roomNo;
      shellGroup.add(privacy);
      suiteDoor.accessFog = privacy;
      addSolidPartition(2, 'z', sx0, -d * 0.49, corrZ);

      const hasBathroom = suiteSpan >= 9.8 && d >= 25;
      if (hasBathroom) {
        // Put the bathroom at the back corner, leaving the entrance and bed circulation open.
        const bathX = sx1 - 5.0, bathBack = -d * 0.49 + 0.15, bathFront = bathBack + 7.2;
        addSolidPartition(2, 'z', bathX, bathBack, bathFront);
        // Enter from the foot of the bed, avoiding the tight space between
        // the bed and the bathroom's side wall.
        addInteriorWallWithDoor(2, 'x', bathFront, bathX, sx1, bathX + 1.55, 2.6, {
          id: `${interiorId}_suite_bath_${roomNo}`, mode: 'manual', label: `🚪 ${roomNo} 卫浴门`, inspectNote: '客房内的独立卫浴。',
        });
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - bathX - 0.3, bathFront - bathBack - 0.3), new THREE.MeshLambertMaterial({ color: 0xb8c8c6 }));
        tile.name = 'Bathroom_floor'; tile.rotation.x = -Math.PI / 2;
        tile.position.set((bathX + sx1) * 0.5, floor2Y + 0.015, (bathBack + bathFront) * 0.5); shellGroup.add(tile);
        const vanity=createInteriorSink();vanity.name=`Hotel_bath_vanity_${roomNo}`;
        placeVoxel(vanity, { x: sx1 - 0.75, y: floor2Y, z: bathFront - 1.0, rotY: -Math.PI / 2, halfW: 0.85, halfD: 0.48, colH: 1.35, floor: 2 });
        placeVoxel(createInteriorToilet(), { x: sx1 - 0.75, y: floor2Y, z: bathBack + 4.4, rotY: -Math.PI / 2, halfW: 0.50, halfD: 0.56, colH: 1.2, floor: 2 });
        const showerMat=new THREE.MeshLambertMaterial({color:0xd6e2df}),pipeMat=new THREE.MeshLambertMaterial({color:0x93a8aa}),showerX=(bathX+sx1)/2;
        addVoxelBox(shellGroup,1.6,.12,1.6,showerMat,showerX,floor2Y,bathBack+1.65).name='Hotel_bath_shower';
        addVoxelBox(shellGroup,.10,2.2,.10,pipeMat,showerX,floor2Y+.85,-d*.5+.475);
        addVoxelBox(shellGroup,.32,.12,.32,pipeMat,showerX,floor2Y+2.95,-d*.5+.62);
        addShowerEnclosure(`${interiorId}_suite_shower_${roomNo}`,`🚪 ${roomNo} 淋浴推拉门`,bathX+.12,sx1-.12,bathBack+3.3,floor2Y,H2-.4,'Hotel_shower_glass','Hotel_shower_sliding_door',.5);
        const mirror=addVoxelBox(shellGroup,.08,1.2,1.35,new THREE.MeshLambertMaterial({color:0xb6d0d1}),sx1-.24,floor2Y+2.15,bathFront-1.0,false);mirror.name='Hotel_bath_mirror';
        const ceiling=addVoxelBox(shellGroup,sx1-bathX-.3,.12,bathFront-bathBack-.3,new THREE.MeshLambertMaterial({color:0xe5eae6}),(bathX+sx1)/2,floor2Y+H2-.35,(bathBack+bathFront)/2);ceiling.name='Hotel_bath_ceiling';ceiling.userData.noGround=true;
        const lamp=createFlushRoomLight();lamp.name='Hotel_bathroom_light';lamp.userData.noGround=true;lamp.position.set((bathX+sx1)/2,floor2Y+H2-.67,(bathBack+bathFront)/2);shellGroup.add(lamp);
      }
      const bedX=sx0+2.45,bedZ=hasBathroom?-d*.20:-d*.28;
      const hotelBed=createVoxelDoubleBed(quiltColors[si]);hotelBed.name=`Hotel_bed_${roomNo}`;
      placeVoxel(hotelBed, {
        x: bedX,
        y: floor2Y,
        z: bedZ,
        rotY:Math.PI/2,
        halfW: 1.9,
        halfD: 2.2,
        colH: 0.95,
        floor: 2,
      });
      pushLocalInteract(bedX + 1, floor2Y, bedZ, {
        id: `${interiorId}_suite_bed_${si}`,
        kind: 'hotel_bed',
        pickObjects:[hotelBed],
        hotelId: interiorId,
        roomNumber: roomNo,
        label: `🛏️ ${roomNo} 豪华客房大床`,
        hint: '在柔软体素大床上睡觉，全队体力回满并获强化',
        radius: 2.8,
      });
      const nightstand=createVoxelNightstandWithLamp();nightstand.name=`Hotel_nightstand_${roomNo}`;
      placeVoxel(nightstand, {
        x: sx0 + .8,
        y: floor2Y,
        z: bedZ-2.7,
        rotY:Math.PI/2,
        halfW: 0.6,
        halfD: 0.55,
        colH: 1.2,
        floor: 2,
      });
      const guestDesk=createVoxelStudyDeskSet();guestDesk.name=`Hotel_guest_desk_${roomNo}`;
      placeVoxel(guestDesk, {
        x: sx1 - 1.55,
        y: floor2Y,
        z: si===2 ? -4.3 : -2.5,
        rotY:-Math.PI/2,
        halfW: 1.45,
        halfD: 0.8,
        colH: 1.2,
        floor: 2,
      });
      if(si===2){
        // A junior suite: a separate sitting area connects the entry to the bedroom.
        addInteriorWallWithDoor(2,'x',-1.4,sx0,sx1,scx+2,2.6,{id:`${interiorId}_suite_living_${roomNo}`,mode:'manual',label:`🚪 ${roomNo} 卧室门`,inspectNote:'会客区与卧室之间的门。'});
        const sofa=createVoxelLoungeSofa(2.8,'#ae8d76');sofa.name='Hotel_suite_sofa';placeVoxel(sofa,{x:sx0+1.2,y:floor2Y,z:.6,rotY:Math.PI/2,halfW:1.4,halfD:.9,colH:1.18,floor:2});
        placeVoxel(createVoxelTealGlassTable(1.3,1),{x:sx0+2.9,y:floor2Y,z:.6,halfW:.65,halfD:.5,colH:.82,floor:2});
      }
    }
    if(w>=35&&d>=28){
      const table=createVoxelTealGlassTable(3,2.2);table.name='Hotel_upper_lounge_table';
      placeVoxel(table,{x:5.9,y:floor2Y,z:11.8,halfW:1.5,halfD:1.1,colH:.82,floor:2});
      for(const x of [4.8,7]){
        const seat=createVoxelCushionStool('yellow');seat.name='Hotel_upper_lounge_seat';
        placeVoxel(seat,{x,y:floor2Y,z:14.9,halfW:.52,halfD:.52,colH:.64,floor:2});
      }
    }
    return;
  }

  // Fitted storage stops just below each floor's ceiling surface.
  const fittedGroundHeight = H1 - .30, fittedUpperHeight = H2 - .05;
  // ==================== 2-STORY DUPLEX TRAINER APARTMENT (`house`) ====================
  const houseSofa=createVoxelLoungeSofa(4.6, '#3b5bdb');houseSofa.name='House_sofa';
  placeVoxel(houseSofa, {
    x: -w * 0.25,
    y: floor1Y,
    z: -d * .5 + 1.35,
    rotY: 0,
    halfW: 2.3,
    halfD: 0.9,
    colH: 1.18,
  });
  placeVoxel(createVoxelTealGlassTable(3.0, 2.0), { x: -w * 0.25 + (w>=25&&d>=24?1.8:0), y: floor1Y, z: -d * .5 + 4.3, halfW: 1.5, halfD: 1.0, colH: 0.82 });
  placeVoxel(createVoxelWallMonitor(2.8, 1.5), { x: -w * 0.25, y: floor1Y + 1.6, z: d * .5 - .5, rotY:Math.PI, solid: false });
  if (w >= 25 && d >= 24) {
    // Group the kitchen against the shared wet-room wall, leaving the rear
    // entrance and the central route to the stairs clear.
    const wetX=w*.255,wetBack=-d*.49,wetFront=-d*.19,kitchenX=wetX-.85;
    placeVoxel(createVoxelKitchenRangeUnit(), { x:kitchenX,y:floor1Y,z:wetBack+2.1,rotY:-Math.PI/2,halfW:1.25,halfD:.78,colH:2.1 });
    placeVoxel(createInteriorSink(), { x:kitchenX,y:floor1Y,z:wetBack+5.0,rotY:-Math.PI/2,halfW:.85,halfD:.48,colH:1.35 });
    placeVoxel(createInteriorRefrigerator(), { x:kitchenX,y:floor1Y,z:wetFront+1.2,rotY:-Math.PI/2,halfW:.63,halfD:.53,colH:2.35 });
    addSolidPartition(1,'z',wetX,wetBack,wetFront);
    addInteriorWallWithDoor(1,'x',wetFront,wetX,w*.49,(wetX+w*.49)/2,2.5,{id:`${interiorId}_ground_bathroom`,mode:'manual',label:'🚪 一楼卫生间门',inspectNote:'一楼卫生间与淋浴区。'});
    const sink=createInteriorSink();sink.name='House_ground_bath_sink';
    placeVoxel(sink,{x:w*.46,y:floor1Y,z:wetFront-1.3,rotY:-Math.PI/2,halfW:.85,halfD:.48,colH:1.35});
    const toilet=createInteriorToilet();toilet.name='House_ground_bath_toilet';
    placeVoxel(toilet,{x:w*.46,y:floor1Y,z:wetFront-3.4,rotY:-Math.PI/2,halfW:.5,halfD:.56,colH:1.2});
    const showerX=wetX+1.55,showerZ=wetBack+1.5;
    addVoxelBox(shellGroup,1.8,.12,1.8,new THREE.MeshLambertMaterial({color:0xd6e2df}),showerX,floor1Y,showerZ).name='House_ground_bath_shower';
    addShowerEnclosure(`${interiorId}_ground_shower`,'🚿 一楼淋浴门',wetX,w*.49,wetBack+3,floor1Y,H1-.18,'House_ground_bath_screen','House_ground_shower_door');
    const light=createFlushRoomLight();light.name='House_ground_bathroom_light';light.userData.noGround=true;light.position.set((wetX+w*.49)/2,floor1Y+H1-.32,(wetBack+wetFront)/2);shellGroup.add(light);
  } else {
    placeVoxel(createVoxelKitchenRangeUnit(), { x:w*.28,y:floor1Y,z:-d*.38,halfW:1.25,halfD:.78,colH:2.1 });
  }
  placeVoxel(createVoxelDiningSet(1), { x: w * 0.24, y: floor1Y, z: 2.4, halfW: 2.1, halfD: 1.15, colH: 0.96 });
  placeVoxel(createVoxelBookshelf(3.2, fittedGroundHeight), { x: w * 0.46, y: floor1Y, z: 1.2, rotY: -Math.PI / 2, halfW: 1.6, halfD: 0.6, colH: fittedGroundHeight });
  if(w>=25&&d>=24){
    // The entry is framed by two side walls and a generous open passage.
    const entryEdge=3.8,entryBack=8.6;
    addSolidPartition(1,'z',-entryEdge,entryBack,d*.49);
    addSolidPartition(1,'z',entryEdge,entryBack,d*.49);
    addSolidPartition(1,'x',entryBack,-entryEdge,-1.9);
    addSolidPartition(1,'x',entryBack,1.9,entryEdge);
    // A kitchen wall separates preparation from the living room; the opening
    // into the dining room remains a normal, manually operated doorway.
    addSolidPartition(1,'z',2,-d*.5+3.8,-2);
    // The adjoining wall defines the dining room, with an open route from the vestibule.
    addSolidPartition(1,'z',2,-2,4.4);
    addInteriorWallWithDoor(1,'x',-2,2,w*.49,9,3.2,{id:`${interiorId}_kitchen_dining`,mode:'manual',label:'🚪 厨房门',inspectNote:'连接厨房和餐厅。'});
    const entryStorage=createVoxelBookshelf(2.2, fittedGroundHeight);entryStorage.name='House_entry_storage';
    placeVoxel(entryStorage,{x:3.0,y:floor1Y,z:d*.43,rotY:-Math.PI/2,halfW:1.1,halfD:.6,colH:fittedGroundHeight});
    const livingStorage=createVoxelBookshelf(2.8, fittedGroundHeight);livingStorage.name='House_living_storage';
    placeVoxel(livingStorage,{x:-w*.46,y:floor1Y,z:d*.39,rotY:Math.PI/2,halfW:1.4,halfD:.6,colH:fittedGroundHeight});
  }
  placeVoxel(createVoxelPottedPlant(), { x: w * 0.40, y: floor1Y, z: d * 0.38, halfW: 0.6, halfD: 0.6, colH: 1.85 });

  // 2F Master Bedroom + Study separated by solid walls & manual interactive doors
  const roomX0 = -w * 0.44 + 7.7;
  addInteriorWallWithDoor(2, 'z', roomX0, -d * 0.49, d * 0.49, 4, 3.4, {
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
  const hasSecondary=w>=25&&d>=24;
  if(hasSecondary){
    const partitionX=w*.25;
    addInteriorWallWithDoor(2,'z',partitionX,1.2,d*.49,d*.32,2.8,{id:`${interiorId}_secondary_bedroom`,mode:'manual',label:'🚪 次卧门',inspectNote:'通往二楼次卧。'});
    const secondaryBed=createVoxelDoubleBed('azure');secondaryBed.name='House_secondary_bed';
    placeVoxel(secondaryBed,{x:(partitionX+w*.49)/2,y:floor2Y,z:4.0,halfW:1.9,halfD:2.2,colH:.95,floor:2});
    const secondaryWardrobe=createInteriorWardrobe(fittedUpperHeight);secondaryWardrobe.name='House_secondary_wardrobe';
    placeVoxel(secondaryWardrobe,{x:w*.5-.93,y:floor2Y,z:d*.39,rotY:-Math.PI/2,halfW:1.6,halfD:.42,colH:fittedUpperHeight,floor:2});
    const lamp=createFlushRoomLight();lamp.name='House_secondary_bedroom_light';lamp.userData.noGround=true;
    lamp.position.set((partitionX+w*.49)/2,floor2Y+H2-.32,d*.25);shellGroup.add(lamp);
  }
  const mbX = (roomX0 + w * 0.48) * 0.5;
  if(w>=25&&d>=24){
    const bathBack=-d*.49+.15,bathFront=bathBack+6.2,bathX=roomX0+5.6;
    addSolidPartition(2,'x',bathFront,roomX0,bathX);
    addInteriorWallWithDoor(2,'z',bathX,bathBack,bathFront,(bathBack+bathFront)/2,2.5,{id:`${interiorId}_house_bathroom`,mode:'manual',label:'🚪 二楼浴室门',inspectNote:'住宅的独立卫浴。'});
    placeVoxel(createInteriorSink(),{x:roomX0+.75,y:floor2Y,z:bathFront-1.1,rotY:Math.PI/2,halfW:.85,halfD:.48,colH:1.35,floor:2});
    placeVoxel(createInteriorToilet(),{x:roomX0+.7,y:floor2Y,z:bathBack+1.2,rotY:Math.PI/2,halfW:.5,halfD:.56,colH:1.2,floor:2});
    const showerX=bathX-1.18,showerMat=new THREE.MeshLambertMaterial({color:0xd6e2df}),pipeMat=new THREE.MeshLambertMaterial({color:0x93a8aa});
    addVoxelBox(shellGroup,1.7,.12,1.7,showerMat,showerX,floor2Y,bathBack+1.1).name='House_bath_shower';
    addShowerEnclosure(`${interiorId}_upper_shower`,'🚿 二楼淋浴门',roomX0,bathX,bathBack+2.5,floor2Y,H2,'House_upper_bath_screen','House_upper_shower_door');
    addVoxelBox(shellGroup,.10,2.2,.10,pipeMat,showerX,floor2Y+.85,-d*.5+.475);
    addVoxelBox(shellGroup,.32,.12,.32,pipeMat,showerX,floor2Y+2.95,-d*.5+.62);
    const lamp=createFlushRoomLight();lamp.name='House_bathroom_light';lamp.userData.noGround=true;lamp.position.set((roomX0+bathX)/2,floor2Y+H2-.32,(bathBack+bathFront)/2);shellGroup.add(lamp);
  }
  const bedroomBedZ=-d*.5+2.7;
  const houseBed=createVoxelDoubleBed('berry');houseBed.name='House_bed';placeVoxel(houseBed, { x: mbX+1, y: floor2Y, z: bedroomBedZ, halfW: 1.9, halfD: 2.2, colH: 0.95, floor: 2 });
  if (w >= 25 && d >= 24) placeVoxel(createInteriorWardrobe(fittedUpperHeight), { x: w * 0.38, y: floor2Y, z: -d * .5 + .93, halfW: 1.6, halfD: .42, colH: fittedUpperHeight, floor: 2 });
  const houseNightstand=createVoxelNightstandWithLamp();houseNightstand.name='House_nightstand';placeVoxel(houseNightstand, { x: mbX - 1.65, y: floor2Y, z: bedroomBedZ-1.6, halfW: 0.6, halfD: 0.55, colH: 1.2, floor: 2 });
  placeVoxel(createVoxelStudyDeskSet(), { x: mbX - 1.8, y: floor2Y, z: d * 0.34, rotY: Math.PI, halfW: 1.45, halfD: 0.8, colH: 1.2, floor: 2 });
  placeVoxel(createVoxelCushionStool('blue'), { x: mbX - 1.8, y: floor2Y, z: d * 0.18, halfW: 0.58, halfD: 0.58, colH: 0.64, floor: 2 });
  if(hasSecondary)placeVoxel(createVoxelBookshelf(3.0, fittedUpperHeight), { x: roomX0+.76, y: floor2Y, z: d*.35, rotY: Math.PI/2, halfW: 1.5, halfD: .6, colH: fittedUpperHeight, floor: 2 });
  else placeVoxel(createVoxelBookshelf(3.0, fittedUpperHeight), { x: mbX+2.2, y: floor2Y, z: d*.46, rotY: Math.PI, halfW: 1.5, halfD: .6, colH: fittedUpperHeight, floor: 2 });
}
