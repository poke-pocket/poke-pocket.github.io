import * as THREE from 'three';
import {
  SURVIVOR_SKILLS,
  type PokemonType18,
  type SurvivorSkillId,
  type SurvivorSkillMeta,
} from '../../../src/data/survivorsTactics';
import { sound } from '../../../src/utils/sound';
import {
  createPixelWaterMaterial,
  createSculptedTerrainMaterial,
  getBiomeTextures,
  syncTerrainDestructionUniforms3D,
  syncTerrainGeoUniforms3D,
  type BiomeId,
} from '../../../src/data/worldTextures3D';
import { createVoxelBoulder3D } from '../../../src/world3d/voxelNatureAndCivic3D';
import { createVoxelTree3D, defaultVoxelTree, type TreeLeafShape } from '../../../src/world3d/voxelTree3D';
import {
  createWorldDestructionManager3D,
  type DestructionWeatherContext,
  type TerrainDeformationRegion,
  type WorldDestructionRecoverySpeed,
} from '../../../src/world3d/worldDestructionState3D';
import {
  applySkillToWorldDestruction3D,
  LANDFORM_KIND_LABEL_ZH,
} from '../../../src/world3d/worldSkillInteraction3D';
import {
  createPhysicalParticleField3D,
  PARTICLE_KIND,
  type ParticleEnemyTarget,
} from '../../../src/world3d/physicalParticleField3D';
import {
  GLOBAL_ORGANIC_AREA_TIME,
  createOrganicAreaField3D,
  disposeOrganicAreaField3D,
} from '../../../src/world3d/organicAreaField3D';
import {
  resolveFloraPropCollisions3D,
  type DestructibleWorldPropRef,
} from '../../../src/components/arena3d/arenaFloraStreamer3D';
import { getWeatherAtmosphereProfile, type WeatherKind } from '../../../src/utils/weatherSystem';
import { getPmd8DirSheet, samplePmd8DirFrame, type Pmd8DirSheet3D } from '../../../src/data/pmdSprites3D';
import { tagSceneCategory3D } from '../../../src/world3d/pixelStylePipeline3D';
import type { SplatVfxDensityId } from '../../../src/types/pet';

export const COMBAT_LAB_SCENE_SPEC = {
  name: '战斗与地形破坏试验场',
  subtitle: '实时演示各属性技能操控真实粒子、动态材质抗性、地表砸坑渗水、元素涌现与天气时间恢复。',
  label: '高精 0.8m 可形变地形 · 真实物理粒子 · 动态抗性试验场',
  origin: [0, 0.35, 14] as const,
  points: [
    ['观景石台（保护区）', 0, 0.45, 14.5],
    ['中央靶场', 0, 0.35, 2],
    ['北侧密林（纵火/火龙卷）', 0, 0.55, -11],
    ['西侧矿岩区（冰脆/碎岩）', -14, 0.55, -2],
    ['东侧低洼池（地震渗水）', 14, 0.25, -2],
  ] as const,
};

export interface CombatLabTelemetry {
  craters: number;
  stamps: number;
  intactTrees: number;
  totalTrees: number;
  intactRocks: number;
  totalRocks: number;
  activeParticles: number;
  settledDebris: number;
  weatherLabel: string;
  tempC: number;
  recoverySpeed: WorldDestructionRecoverySpeed;
  lastLog: string;
}

export interface CombatLabEnvState {
  weather: WeatherKind;
  tempC: number;
  timeMode: 'day' | 'dusk' | 'night';
  recoverySpeed: WorldDestructionRecoverySpeed;
}

export type CombatLabComboId =
  | 'fire_tornado'
  | 'steam_burst'
  | 'frost_shatter'
  | 'wet_shock'
  | 'quake_water';

export const COMBAT_LAB_FEATURED_SKILL_IDS: readonly SurvivorSkillId[] = [
  'earthquake',
  'rock_slide',
  'stone_edge',
  'flamethrower',
  'hydro_pump',
  'surf',
  'ice_beam',
  'blizzard',
  'thunderbolt',
  'hurricane',
  'psychic_nova',
  'close_combat',
  'draco_meteor',
  'flash_cannon',
];

const DEFAULT_SKILL_BY_TYPE: Partial<Record<PokemonType18, SurvivorSkillId>> = {
  ground: 'earthquake',
  rock: 'rock_slide',
  fire: 'flamethrower',
  water: 'hydro_pump',
  ice: 'ice_beam',
  electric: 'thunderbolt',
  flying: 'hurricane',
  psychic: 'psychic_nova',
  fighting: 'close_combat',
  dragon: 'draco_meteor',
  steel: 'flash_cannon',
  grass: 'solar_beam',
};

export interface CombatLabController {
  root: THREE.Group;
  castRealSkill: (skillId: SurvivorSkillId, aimTarget?: { x: number; z: number }) => void;
  castSkill: (skillType: PokemonType18, aimTarget?: { x: number; z: number }, heavy?: boolean) => void;
  runCombo: (comboId: CombatLabComboId) => void;
  fastForwardRecovery: (seconds?: number) => void;
  resetArena: () => void;
  setRecoverySpeed: (speed: WorldDestructionRecoverySpeed) => void;
  setEnvWeather: (weather: WeatherKind, tempC: number) => void;
  setTimeMode: (mode: 'day' | 'dusk' | 'night') => void;
  setParticleDensity: (density: SplatVfxDensityId) => void;
  getFloraGroup: () => THREE.Group;
  getTerrainVisualState: () => {
    destructionMap: THREE.DataTexture;
    destructionBounds: THREE.Vector4;
    terrainVersion: number;
    foliageVersion: number;
    snowCover: number;
    windSway: number;
    groundLightScale: number;
    isExcluded: (wx: number, wz: number) => boolean;
  };
  getTelemetry: () => CombatLabTelemetry;
  getTerrainHeightAt: (wx: number, wz: number) => number;
  resolveActorCollisions: (pos: { x: number; z: number }, radius: number, y: number) => boolean;
  tick: (dt: number, nowSec: number, heroPos: THREE.Vector3, camera: THREE.PerspectiveCamera) => void;
  dispose: () => void;
}

interface PracticeTarget {
  id: number;
  name: string;
  dexId: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  radius: number;
  hitFlash: number;
  respawnTimer: number;
  sprite: THREE.Mesh;
  aura: THREE.Group;
  pmdSheet?: Pmd8DirSheet3D;
}

const ARENA_SPAN = 68;
const ARENA_SEGS = 84; // 0.81m vertex spacing for ultra-crisp walkable 3D craters!
const GROUNDWATER_Y = -0.34;
const DECK_BOUNDS = { minX: -6.5, maxX: 6.5, minZ: 11.2, maxZ: 18.8 };

const TYPE_LABEL_ZH: Record<PokemonType18, string> = {
  fire: '火',
  water: '水',
  ice: '冰',
  electric: '电',
  grass: '草',
  rock: '岩',
  ground: '地',
  flying: '飞',
  psychic: '超',
  fighting: '斗',
  dragon: '龙',
  steel: '钢',
  poison: '毒',
  dark: '恶',
  ghost: '幽',
  fairy: '妖',
  bug: '虫',
  normal: '普',
};

const WEATHER_LABEL_ZH: Record<WeatherKind, string> = {
  clear: '晴朗',
  cloudy: '多云',
  rain: '暴雨',
  storm: '雷暴',
  hail: '冰雹',
  snow: '暴雪',
  windy: '大风',
};

function isOnProtectedDeck(x: number, z: number): boolean {
  return (
    x >= DECK_BOUNDS.minX &&
    x <= DECK_BOUNDS.maxX &&
    z >= DECK_BOUNDS.minZ &&
    z <= DECK_BOUNDS.maxZ
  );
}

/** Smooth natural sculpted base elevation of the 68m × 68m test basin (low east bank near groundwater, rolling hills north/west). */
export function sampleCombatLabBaseHeight(wx: number, wz: number): number {
  if (isOnProtectedDeck(wx, wz)) return 0.42;
  // Gentle bowl: eastern lowland (+0.18m, just 0.52m above groundwater so craters seep real water!),
  // central meadow (+0.34m), northern grove & western rocky ridge (+0.55m..+1.35m)
  const eastDip = Math.exp(-((wx - 15) * (wx - 15) + (wz + 3) * (wz + 3)) / 145) * -0.22;
  const westRidge = Math.exp(-((wx + 16) * (wx + 16) + (wz + 3) * (wz + 3)) / 210) * 0.58;
  const northKnoll = Math.exp(-((wx) * (wx) + (wz + 16) * (wz + 16)) / 260) * 0.48;
  const micro = Math.sin(wx * 0.14) * Math.cos(wz * 0.13) * 0.08;
  const edgeLift = Math.max(0, (Math.hypot(wx, wz) - 27) * 0.16);
  return 0.36 + eastDip + westRidge + northKnoll + micro + edgeLift;
}

/**
 * Builds the full standalone interactive Combat, Terrain Destruction, Physical Particles & Weather Showcase
 * inside `tools/world-demo/`.
 */
export function buildCombatDestructionShowcase(opts?: {
  biome?: BiomeId;
  onTelemetry?: (t: CombatLabTelemetry) => void;
  onBanner?: (msg: string) => void;
}): CombatLabController {
  const biome: BiomeId = opts?.biome ?? 'verdant_forest';
  const root = new THREE.Group();
  root.name = 'Combat_Destruction_Showcase';

  const destruction = createWorldDestructionManager3D('demo_combat_lab');
  const particles = createPhysicalParticleField3D(root as unknown as THREE.Scene);
  particles.mesh.userData.noGround = true;

  const env: CombatLabEnvState = {
    weather: 'clear',
    tempC: 24,
    timeMode: 'day',
    recoverySpeed: 'normal',
  };

  let lastLog = '就绪：选择下方技能或一键连招，测试真实粒子、动态材质抗性与地表砸坑！';
  let activeFocusPos = { x: 0, z: -2 };
  let particleDensity: SplatVfxDensityId = 'high';
  let terrainVersion = 1;
  let foliageVersion = 1;
  const scheduledTimeouts: number[] = [];

  const getWeatherCtx = (): DestructionWeatherContext => {
    const atm = getWeatherAtmosphereProfile(
      env.weather,
      env.weather === 'rain' || env.weather === 'storm' || env.weather === 'snow' ? 'heavy' : 'moderate',
      env.tempC,
    );
    return {
      weatherKind: env.weather,
      wetness: atm.wetness,
      snowCover: atm.snowCover,
      heatDry: atm.heatDry,
      tempC: env.tempC,
    };
  };

  const getTerrainHeightAt = (wx: number, wz: number): number =>
    sampleCombatLabBaseHeight(wx, wz) + destruction.sampleCraterOffset(wx, wz);

  // 1. High-Resolution 0.81m Sculpted Deformable Terrain Mesh (walkable via raycast!)
  const hasDom = typeof document !== 'undefined';
  const terrainGeo = new THREE.PlaneGeometry(ARENA_SPAN, ARENA_SPAN, ARENA_SEGS, ARENA_SEGS);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrainMat: THREE.Material = hasDom
    ? createSculptedTerrainMaterial(biome, getBiomeTextures(biome), 128)
    : new THREE.MeshLambertMaterial({ color: 0x568d52 });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'CombatLab_Terrain';
  terrainMesh.receiveShadow = true;
  tagSceneCategory3D(terrainMesh, 'terrain');
  root.add(terrainMesh);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const side = ARENA_SEGS + 1;
  const spacing = ARENA_SPAN / ARENA_SEGS;

  const rebuildTerrainVertices = (bounds?: TerrainDeformationRegion) => {
    const pArr = posAttr.array as Float32Array;
    const cnt = posAttr.count;
    if (!bounds) {
      for (let i = 0, p = 0; i < cnt; i++, p += 3) {
        pArr[p + 1] = getTerrainHeightAt(pArr[p], pArr[p + 2]);
      }
    } else {
      const pad = spacing * 2;
      for (let i = 0, p = 0; i < cnt; i++, p += 3) {
        const x = pArr[p];
        const z = pArr[p + 2];
        if (x >= bounds.minX - pad && x <= bounds.maxX + pad && z >= bounds.minZ - pad && z <= bounds.maxZ + pad) {
          pArr[p + 1] = getTerrainHeightAt(x, z);
        }
      }
    }
    posAttr.needsUpdate = true;

    const nArr = normAttr.array as Float32Array;
    const sp2 = spacing * 2;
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
    normAttr.needsUpdate = true;
    terrainGeo.computeBoundingBox();
    terrainGeo.computeBoundingSphere();
    terrainVersion++;
  };
  rebuildTerrainVertices();

  // 2. Live Groundwater Table Plane (automatically fills deep craters carved below GROUNDWATER_Y!)
  const waterGeo = new THREE.PlaneGeometry(ARENA_SPAN - 2, ARENA_SPAN - 2, 32, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat: THREE.ShaderMaterial | THREE.MeshBasicMaterial = hasDom
    ? createPixelWaterMaterial(biome)
    : new THREE.MeshBasicMaterial({ color: 0x3b8fd8, transparent: true, opacity: 0.78 });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = GROUNDWATER_Y;
  waterMesh.userData.noGround = true;
  waterMesh.renderOrder = 1;
  tagSceneCategory3D(waterMesh, 'terrain');
  root.add(waterMesh);

  // 3. Protected Paved Observation Deck (demonstrates urbanProtection = 1.0 preventing terrain collapse!)
  const deckGeo = new THREE.BoxGeometry(13.0, 0.24, 7.6);
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x8b959e });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(0, 0.38, 15.0);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  tagSceneCategory3D(deckMesh, 'buildings');
  root.add(deckMesh);

  // Low perimeter stone curb around deck
  const curbMat = new THREE.MeshLambertMaterial({ color: 0x5c6670 });
  for (const [cx, cz, sx, sz] of [
    [-6.35, 15.0, 0.3, 7.6],
    [6.35, 15.0, 0.3, 7.6],
    [0, 18.65, 13.0, 0.3],
  ]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.36, sz), curbMat);
    curb.position.set(cx, 0.54, cz);
    curb.castShadow = true;
    curb.userData.noGround = true;
    tagSceneCategory3D(curb, 'buildings');
    root.add(curb);
  }

  root.userData.groundSurfaces = [terrainMesh, deckMesh];

  // 4. Populate Destructible Trees (Northern Grove), Voxel Boulders (Western Quarry + Scattered) & Organic Zone Auras!
  const props = new Map<string, DestructibleWorldPropRef>();
  const propGroup = new THREE.Group();
  propGroup.userData.noGround = true;
  tagSceneCategory3D(propGroup, 'flora');
  root.add(propGroup);

  const treeCoords: [number, number, number, 'emerald' | 'pine' | 'autumn' | 'sakura'][] = [
    // Northern dense forest test grove (ideal for Fire spread & Fire Tornado!)
    [-8, -12, 1.05, 'emerald'],
    [-3.5, -14, 1.18, 'emerald'],
    [1.8, -13, 1.1, 'pine'],
    [6.5, -14.5, 1.15, 'emerald'],
    [10.5, -11.5, 0.96, 'autumn'],
    [-11, -16, 1.25, 'pine'],
    [-5.5, -18.5, 1.12, 'emerald'],
    [0.2, -17.8, 1.28, 'sakura'],
    [5.8, -19, 1.08, 'emerald'],
    [11, -17, 1.18, 'pine'],
    // Flanking meadow saplings near center
    [-8.5, 2.5, 0.92, 'emerald'],
    [9.2, 3.2, 0.95, 'autumn'],
  ];

  const TREE_LEAF_STYLE: Record<'emerald' | 'pine' | 'autumn' | 'sakura', { color: string; shape: TreeLeafShape }> = {
    emerald: { color: '#589e4f', shape: 'broad' },
    pine: { color: '#396b4d', shape: 'upright' },
    autumn: { color: '#d87a38', shape: 'broad' },
    sakura: { color: '#ea9bc0', shape: 'weeping' },
  };

  treeCoords.forEach(([tx, tz, sc, palKind], idx) => {
    const ty = sampleCombatLabBaseHeight(tx, tz);
    const style = TREE_LEAF_STYLE[palKind];
    const treeMesh = createVoxelTree3D({
      ...defaultVoxelTree,
      seed: 1001 + idx * 37,
      leafColor: style.color,
      leafShape: style.shape,
      trunkThickness: palKind === 'pine' ? 0.92 : 1.05,
      branchCount: palKind === 'pine' ? 10 : 8,
    });
    const heightScale = 5.0 * sc;
    treeMesh.scale.setScalar(heightScale);
    treeMesh.userData.noGround = true;
    // Wrap inside anchor group so Ink-Style volumetric canopy splats can toggle cleanly without losing prop identity!
    const treeAnchor = new THREE.Group();
    treeAnchor.position.set(tx, ty - 0.04, tz);
    treeAnchor.userData.noGround = true;
    treeAnchor.userData.splatTreeAnchor = {
      w: 3.2 * sc,
      h: 5.0 * sc,
      guild:
        palKind === 'pine'
          ? 'conifer_hardy'
          : palKind === 'sakura'
            ? 'blossom'
            : palKind === 'autumn'
              ? 'savanna'
              : 'broadleaf',
      billboard: treeMesh,
    };
    treeAnchor.add(treeMesh);
    propGroup.add(treeAnchor);

    const id = `lab_tree_${idx}`;
    props.set(id, {
      id,
      kind: 'tree',
      material: 'tree_wood',
      biome,
      x: tx,
      y: ty,
      z: tz,
      width: 3.2 * sc,
      height: 5.0 * sc,
      scale: sc,
      colliderRadius: Math.max(0.48, 0.62 * sc),
      paletteKind: palKind,
      rootObj: treeAnchor,
      baseScaleX: treeAnchor.scale.x,
      baseScaleY: treeAnchor.scale.y,
      baseScaleZ: treeAnchor.scale.z,
    });
  });

  // Western Quarry + East Bank Boulders (mix of weathered stone, hard volcanic basalt & glacier ice-rock!)
  const rockSpecs: [number, number, number, 'rock_weathered' | 'rock_basalt' | 'rock_glacier'][] = [
    [-14.5, -2.5, 1.25, 'rock_weathered'],
    [-11.8, -5.5, 1.15, 'rock_weathered'],
    [-17.2, -5.8, 1.45, 'rock_basalt'],
    [-16.0, 1.2, 1.32, 'rock_glacier'],
    [-11.5, 0.8, 1.05, 'rock_weathered'],
    [-18.8, -1.2, 1.4, 'rock_basalt'],
    [-13.2, -8.5, 1.18, 'rock_glacier'],
    [13.5, -6.5, 1.1, 'rock_weathered'],
    [17.5, -1.5, 1.2, 'rock_weathered'],
    [4.5, -5.5, 0.95, 'rock_weathered'],
  ];

  rockSpecs.forEach(([rx, rz, sc, matKind], idx) => {
    const ry = sampleCombatLabBaseHeight(rx, rz);
    const boulder = createVoxelBoulder3D(idx % 4, matKind !== 'rock_weathered', sc * 1.15);
    boulder.position.set(rx, ry - 0.06, rz);
    boulder.rotation.y = (idx * Math.PI) / 3;
    boulder.userData.noGround = true;
    // Tint basalt darker obsidian and glacier rock icy cyan so players visually recognize material hardness tiers!
    if (matKind === 'rock_basalt' || matKind === 'rock_glacier') {
      boulder.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material && 'color' in child.material) {
          const m = (child.material as THREE.MeshLambertMaterial).clone();
          m.color.multiply(new THREE.Color(matKind === 'rock_basalt' ? 0x524858 : 0x8ad8ff));
          child.material = m;
        }
      });
    }
    propGroup.add(boulder);

    const id = `lab_rock_${idx}`;
    props.set(id, {
      id,
      kind: 'rock',
      material: matKind,
      biome: matKind === 'rock_basalt' ? 'cinnabar_isle' : matKind === 'rock_glacier' ? 'sky_glacier' : biome,
      x: rx,
      y: ry,
      z: rz,
      width: 1.8 * sc,
      height: 1.45 * sc,
      scale: sc,
      colliderRadius: Math.max(0.75, 0.85 * sc),
      rootObj: boulder,
      baseScaleX: boulder.scale.x,
      baseScaleY: boulder.scale.y,
      baseScaleZ: boulder.scale.z,
    });
  });

  // Soft Organic Area Auras highlighting the 4 test zones (zero harsh geometric circles!)
  const zoneAuras: THREE.Group[] = [
    createOrganicAreaField3D({ x: 0, y: sampleCombatLabBaseHeight(0, -14), z: -14, radius: 5.5, colorHex: 0x69db7c, veilOpacity: 0.24, particleCount: 24 }),
    createOrganicAreaField3D({ x: -14.5, y: sampleCombatLabBaseHeight(-14.5, -2.5), z: -2.5, radius: 4.8, colorHex: 0xffa94d, veilOpacity: 0.24, particleCount: 22 }),
    createOrganicAreaField3D({ x: 14.5, y: sampleCombatLabBaseHeight(14.5, -2.5), z: -2.5, radius: 4.8, colorHex: 0x4dabf7, veilOpacity: 0.28, particleCount: 24 }),
  ];
  for (const a of zoneAuras) {
    a.userData.noGround = true;
    tagSceneCategory3D(a, 'vfx');
    root.add(a);
  }

  // 5. Practice Pokémon Targets (Real PMD 8-Dir Animated Sprites with Soft Organic Auras!)
  const targetGeo = new THREE.PlaneGeometry(1, 1);
  targetGeo.translate(0, 0.5, 0);
  const targetSpecs: [string, string, number, number, number, number][] = [
    ['隆隆岩（岩石标靶）', '76', -13.5, -2.2, 260, 0xffa94d],
    ['走路草（林间标靶）', '43', 0.2, -11.5, 180, 0x69db7c],
    ['可达鸭（浅滩标靶）', '54', 14.0, -2.0, 200, 0x4dabf7],
    ['卡比兽（中央标靶）', '143', 0, -2.2, 340, 0xffd43b],
  ];

  const targets: PracticeTarget[] = targetSpecs.map(([name, dexId, x, z, maxHp, auraHex], idx) => {
    const pmdSheet = hasDom ? getPmd8DirSheet(dexId, `/sprites/pokemon/${dexId}.png`, false) : undefined;
    const tex = hasDom
      ? (pmdSheet ? pmdSheet.rows[0][0] : new THREE.TextureLoader().load(`/sprites/pokemon/${dexId}.png`))
      : null;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.14,
      side: THREE.DoubleSide,
    });
    const sp = new THREE.Mesh(targetGeo, mat);
    sp.scale.set(2.35, 2.35, 1);
    sp.position.set(x, getTerrainHeightAt(x, z), z);
    sp.rotation.order = 'YXZ';
    sp.userData.noGround = true;
    tagSceneCategory3D(sp, 'characters');
    root.add(sp);

    const aura = createOrganicAreaField3D({
      x,
      y: getTerrainHeightAt(x, z),
      z,
      radius: 1.55,
      colorHex: auraHex,
      veilOpacity: 0.26,
      particleCount: 14,
      pointScale: 0.85,
    });
    aura.userData.noGround = true;
    tagSceneCategory3D(aura, 'vfx');
    root.add(aura);

    return {
      id: 900 + idx,
      name,
      dexId,
      x,
      z,
      homeX: x,
      homeZ: z,
      hp: maxHp,
      maxHp,
      radius: 1.1,
      hitFlash: 0,
      respawnTimer: 0,
      sprite: sp,
      aura,
      pmdSheet,
    };
  });

  // Companion Pikachu standing beside Red
  const pikaSheet = hasDom ? getPmd8DirSheet('25', '/sprites/pokemon/25.png', false) : undefined;
  const pikaMat = new THREE.MeshBasicMaterial({
    map: hasDom
      ? (pikaSheet ? pikaSheet.rows[0][0] : new THREE.TextureLoader().load('/sprites/pokemon/25.png'))
      : null,
    transparent: true,
    alphaTest: 0.14,
    side: THREE.DoubleSide,
  });
  const companionSprite = new THREE.Mesh(targetGeo, pikaMat);
  companionSprite.scale.set(1.75, 1.75, 1);
  companionSprite.position.set(2.2, getTerrainHeightAt(2.2, 14), 14);
  companionSprite.rotation.order = 'YXZ';
  companionSprite.userData.noGround = true;
  tagSceneCategory3D(companionSprite, 'characters');
  root.add(companionSprite);

  // Sync visual appearance of a prop (destroyed/regrowing/burning/damaged)
  const syncPropVisual = (id: string) => {
    const p = props.get(id);
    if (!p) return;
    if (p.kind === 'tree') foliageVersion++;
    const rec = destruction.getPropRecord(id);
    if (!rec) {
      p.rootObj.visible = true;
      p.rootObj.userData.destroyed = false;
      p.rootObj.userData.burning = false;
      p.rootObj.userData.regrowScale = 1;
      p.rootObj.scale.set(p.baseScaleX, p.baseScaleY, p.baseScaleZ);
      p.rootObj.position.y = getTerrainHeightAt(p.x, p.z) - 0.05;
      return;
    }
    if (rec.status === 'destroyed') {
      if (rec.regrowProgress < 0.24) {
        p.rootObj.visible = false;
        p.rootObj.userData.destroyed = true;
        p.rootObj.userData.regrowScale = 0;
      } else {
        const s = 0.28 + rec.regrowProgress * 0.72;
        p.rootObj.visible = true;
        p.rootObj.userData.destroyed = false;
        p.rootObj.userData.regrowScale = s;
        p.rootObj.scale.set(p.baseScaleX * s, p.baseScaleY * s, p.baseScaleZ * s);
      }
      return;
    }
    p.rootObj.visible = true;
    p.rootObj.userData.destroyed = false;
    p.rootObj.userData.burning = rec.status === 'burning';
    p.rootObj.userData.regrowScale = 1;
    const dmgScale = 0.88 + 0.12 * (rec.hp / Math.max(1, rec.maxHp));
    p.rootObj.scale.set(p.baseScaleX * dmgScale, p.baseScaleY * dmgScale, p.baseScaleZ * dmgScale);
  };

  const syncTerrainUniforms = (timeSec: number) => {
    const w = getWeatherCtx();
    const atm = getWeatherAtmosphereProfile(
      env.weather,
      env.weather === 'rain' || env.weather === 'storm' || env.weather === 'snow' ? 'heavy' : 'moderate',
      env.tempC,
    );
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainGeoUniforms3D(terrainMat, false, w.snowCover, {
        wetness: w.wetness,
        lightScale: env.timeMode === 'night' ? 0.56 : env.timeMode === 'dusk' ? 0.84 : atm.groundLightScale,
        hailSpecks: atm.hailSpecks,
        heatDry: w.heatDry,
        timeSec,
      });
      destruction.syncSurfaceMapAround(0, 0);
      syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
    } else {
      destruction.syncSurfaceMapAround(0, 0);
    }
    if ('uniforms' in waterMat && waterMat.uniforms?.uTime) waterMat.uniforms.uTime.value = timeSec;
  };
  syncTerrainUniforms(0);

  const getTelemetry = (): CombatLabTelemetry => {
    let intactTrees = 0;
    let totalTrees = 0;
    let intactRocks = 0;
    let totalRocks = 0;
    for (const p of props.values()) {
      const intact = !p.rootObj.userData.destroyed;
      if (p.kind === 'tree') {
        totalTrees++;
        if (intact) intactTrees++;
      } else if (p.kind === 'rock') {
        totalRocks++;
        if (intact) intactRocks++;
      }
    }
    return {
      craters: destruction.getCraterCount(),
      stamps: destruction.getStampCount(),
      intactTrees,
      totalTrees,
      intactRocks,
      totalRocks,
      activeParticles: particles.getActiveCount(),
      settledDebris: particles.getSettledDebrisCount(),
      weatherLabel: WEATHER_LABEL_ZH[env.weather] ?? env.weather,
      tempC: env.tempC,
      recoverySpeed: env.recoverySpeed,
      lastLog,
    };
  };

  const emitTelemetry = () => {
    opts?.onTelemetry?.(getTelemetry());
  };

  let lastHeroPos = new THREE.Vector3(0, 0.4, 14);

  const pickBestAimPoint = (explicit?: { x: number; z: number }): { x: number; z: number } => {
    if (explicit) return explicit;
    // Aim toward the closest target or intact destructible prop within 18m of Red (so walking into any zone auto-targets it!)
    let bestX = activeFocusPos.x;
    let bestZ = activeFocusPos.z;
    let bestD = Infinity;
    for (const t of targets) {
      if (t.hp <= 0) continue;
      const d = Math.hypot(t.x - lastHeroPos.x, t.z - lastHeroPos.z);
      if (d < bestD && d < 20) {
        bestD = d;
        bestX = t.x;
        bestZ = t.z;
      }
    }
    if (bestD < 18) return { x: bestX, z: bestZ };
    return { x: lastHeroPos.x, z: Math.max(-24, lastHeroPos.z - 8) };
  };

  const activeMoveVfx: {
    obj: THREE.Object3D;
    age: number;
    duration: number;
    kind: 'beam' | 'bolt' | 'meteor' | 'wave' | 'orb';
    from: THREE.Vector3;
    to: THREE.Vector3;
    baseScale: number;
  }[] = [];

  const spawnRealMoveCastVfx = (
    skill: SurvivorSkillMeta,
    from: THREE.Vector3,
    to: THREE.Vector3,
  ) => {
    const col = skill.hex || 0xffe066;
    const beh = skill.behavior;
    const id = skill.id;
    let obj: THREE.Object3D;
    let kind: 'beam' | 'bolt' | 'meteor' | 'wave' | 'orb' = 'orb';
    let duration = 0.42;
    let baseScale = 1.0;

    if (id === 'thunderbolt' || beh === 'sky_bolt' || skill.pokemonType === 'electric') {
      kind = 'bolt';
      duration = 0.34;
      const pts: THREE.Vector3[] = [];
      const segs = 7;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const jx = i === 0 || i === segs ? 0 : (Math.sin(i * 4.7 + to.x) * 0.65);
        const jz = i === 0 || i === segs ? 0 : (Math.cos(i * 5.3 + to.z) * 0.65);
        pts.push(new THREE.Vector3(to.x + jx, to.y + (1 - f) * 14, to.z + jz));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.98 });
      obj = new THREE.Line(geo, mat);
    } else if (
      beh === 'beam_pierce' ||
      id === 'flamethrower' ||
      id === 'hydro_pump' ||
      id === 'ice_beam' ||
      id === 'solar_beam' ||
      id === 'flash_cannon'
    ) {
      kind = 'beam';
      duration = 0.42;
      const dist = Math.max(1.2, from.distanceTo(to));
      const geo = new THREE.CylinderGeometry(0.24, 0.42, dist, 8, 1, true);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.lookAt(to);
      obj = mesh;
    } else if (beh === 'meteor_drop' || id === 'draco_meteor' || id === 'rock_slide' || id === 'stone_edge') {
      kind = 'meteor';
      duration = 0.44;
      const geo = new THREE.IcosahedronGeometry(0.68, 0);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(to.x - 2.4, to.y + 11.5, to.z - 2.4);
      obj = mesh;
    } else if (
      beh === 'quake_ring' ||
      beh === 'nova_ring' ||
      id === 'earthquake' ||
      id === 'surf' ||
      id === 'blizzard' ||
      id === 'hurricane'
    ) {
      kind = 'wave';
      duration = 0.56;
      baseScale = 4.6;
      const geo = new THREE.RingGeometry(0.55, 0.96, 16);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(to.x, to.y + 0.25, to.z);
      mesh.scale.setScalar(0.3);
      obj = mesh;
    } else {
      kind = 'orb';
      duration = 0.36;
      const geo = new THREE.OctahedronGeometry(0.45, 0);
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.94 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(from);
      obj = mesh;
    }

    obj.userData.noGround = true;
    tagSceneCategory3D(obj, 'vfx');
    root.add(obj);
    activeMoveVfx.push({
      obj,
      age: 0,
      duration,
      kind,
      from: from.clone(),
      to: to.clone(),
      baseScale,
    });
  };

  const castRealSkill: CombatLabController['castRealSkill'] = (skillId, explicitAim) => {
    const skill: SurvivorSkillMeta = SURVIVOR_SKILLS[skillId] ?? SURVIVOR_SKILLS.earthquake;
    const skillType: PokemonType18 = skill.pokemonType;
    const aim = pickBestAimPoint(explicitAim);
    activeFocusPos = { x: aim.x, z: aim.z };
    const fromX = companionSprite.position.x;
    const fromY = companionSprite.position.y + 0.65;
    const fromZ = companionSprite.position.z;
    const targetY = getTerrainHeightAt(aim.x, aim.z);
    const wCtx = getWeatherCtx();

    // Derive authentic impact power directly from real move stats (rawPower / powerMult)!
    const movePower = skill.rawPower > 0 ? skill.rawPower : Math.round(skill.powerMult * 62);
    const rawPower = Math.max(38, Math.min(110, Math.round(movePower * 0.82)));
    const heavy =
      movePower >= 85 ||
      skill.behavior === 'quake_ring' ||
      skill.behavior === 'meteor_drop' ||
      skill.behavior === 'beam_pierce' ||
      skill.behavior === 'nova_ring';
    const areaMult = heavy ? 1.28 : 1.06;

    // Play real combat sound + spawn real 3D skill cast visual!
    if (hasDom) {
      sound.play(heavy ? 'skill_burst' : 'confirm');
    }
    spawnRealMoveCastVfx(
      skill,
      new THREE.Vector3(fromX, fromY, fromZ),
      new THREE.Vector3(aim.x, targetY + 0.35, aim.z),
    );

    // 100% shared skill-to-world destruction, kinetic landform & particle engine (identical to main game!)
    const impactRes = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        destructibleProps: props,
        syncDestructiblePropVisual: syncPropVisual,
        refreshTerrainVerticesLocal: rebuildTerrainVertices,
        isInsideAnyTownPlaza: isOnProtectedDeck,
        getTerrainHeight: getTerrainHeightAt,
        getUrbanProtection: (wx, wz) => (isOnProtectedDeck(wx, wz) ? 1.0 : 0.0),
        clearHeightCache: () => {},
        weather: wCtx,
        biome,
        snowCover: wCtx.snowCover,
      },
      {
        skillType,
        fromX,
        fromY,
        fromZ,
        targetX: aim.x,
        targetY: targetY + 0.4,
        targetZ: aim.z,
        rawPower,
        areaMult,
        heavyImpact: heavy,
      },
    );

    const notes: string[] = [];
    if (impactRes.protectedBlocked) {
      notes.push('观景石台受安全区保护未塌陷');
    } else if (impactRes.craterCarved && impactRes.deformationKind) {
      const formLabel = LANDFORM_KIND_LABEL_ZH[impactRes.deformationKind] ?? '地貌形变';
      notes.push(`触发【${formLabel}】`);
    }
    if (impactRes.treesIgnited > 0) notes.push(`引燃 ${impactRes.treesIgnited} 棵树木`);
    if (impactRes.treesExtinguished > 0) notes.push('浇灭火焰冒出蒸汽');
    if (impactRes.grabbedDebris > 0) notes.push(`抓取 ${impactRes.grabbedDebris} 颗地面碎屑发射`);
    if (impactRes.propsDestroyed > 0) notes.push(`摧毁 ${impactRes.propsDestroyed} 处障碍（碰撞已解除）`);
    if (impactRes.sampleResistNote) {
      notes.push(impactRes.sampleResistNote);
    } else if (impactRes.propsDamaged === 0 && notes.length === 0) {
      notes.push(`释放 ${impactRes.spawnedParticles} 颗真实粒子`);
    }

    const pwrLabel = skill.rawPower > 0 ? `威力${skill.rawPower}` : skill.tag;
    lastLog = `[${skill.name} · ${skill.typeLabel} · ${pwrLabel}] ${notes.join(' · ')}`;
    destruction.syncSurfaceMapAround(0, 0, true);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
    }
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const castSkill: CombatLabController['castSkill'] = (skillType, explicitAim) => {
    const mappedId = DEFAULT_SKILL_BY_TYPE[skillType] ?? 'earthquake';
    castRealSkill(mappedId, explicitAim);
  };

  const scheduleDemoStep = (delayMs: number, fn: () => void) => {
    const tid = globalThis.setTimeout(fn, delayMs) as unknown as number;
    scheduledTimeouts.push(tid);
  };

  const runCombo: CombatLabController['runCombo'] = (comboId) => {
    if (comboId === 'fire_tornado') {
      const spot = { x: -1.5, z: -13.0 };
      castRealSkill('flamethrower', spot);
      scheduleDemoStep(320, () => castRealSkill('hurricane', spot));
      lastLog = '🌪️🔥 连招演示：喷射火焰点燃树林 → 暴风吸卷火焰涌现【火龙卷】！';
    } else if (comboId === 'steam_burst') {
      const spot = { x: 0, z: -2.2 };
      castRealSkill('hydro_pump', spot);
      scheduleDemoStep(260, () => castRealSkill('flamethrower', spot));
      lastLog = '💨 连招演示：水炮冲刷浸湿目标 → 喷射火焰对撞水粒子触发【蒸汽爆裂】！';
    } else if (comboId === 'frost_shatter') {
      const spot = { x: -14.2, z: -2.6 };
      castRealSkill('ice_beam', spot);
      scheduleDemoStep(480, () => castRealSkill('close_combat', spot));
      lastLog = '❄️🥊 动态抗性演示：急冻光线冻脆巨石 → 近身战触发 ×1.55 脆化粉碎！';
    } else if (comboId === 'wet_shock') {
      const spot = { x: 14.0, z: -2.0 };
      castRealSkill('hydro_pump', spot);
      scheduleDemoStep(320, () => castRealSkill('thunderbolt', spot));
      lastLog = '💧⚡ 连招演示：水炮制造湿地与水滴群 → 十万伏特沿水粒子触发【感电连锁】！';
    } else if (comboId === 'quake_water') {
      const spot = { x: 14.5, z: -2.8 };
      castRealSkill('earthquake', spot);
      scheduleDemoStep(440, () => castRealSkill('earthquake', spot));
      lastLog = '⛰️🌊 地貌演示：东侧低洼连环【地震】，随机板块起伏 + 锯齿断层裂缝渗水！';
    }
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const fastForwardRecovery = (seconds = 60) => {
    const recRes = destruction.tickRecovery(seconds, getWeatherCtx(), env.recoverySpeed);
    if (recRes.terrainChanged) rebuildTerrainVertices();
    for (const id of recRes.propsChanged) syncPropVisual(id);
    for (const p of props.values()) syncPropVisual(p.id);
    destruction.syncSurfaceMapAround(0, 0, true);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
    }
    lastLog =
      env.recoverySpeed === 'permanent'
        ? '当前为【永久保留】模式，切换为缓慢/标准/快速即可观察自然恢复！'
        : `⏩ 已快进 +${seconds} 秒（当前天气：${WEATHER_LABEL_ZH[env.weather]} ${env.tempC}°C），焦土/冰霜/幼苗/弹坑已按气象演进！`;
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const resetArena = () => {
    destruction.resetAll();
    particles.clearAll();
    rebuildTerrainVertices();
    for (const p of props.values()) syncPropVisual(p.id);
    for (const t of targets) {
      t.hp = t.maxHp;
      t.respawnTimer = 0;
      t.sprite.visible = true;
      t.aura.visible = true;
      t.sprite.position.set(t.homeX, getTerrainHeightAt(t.homeX, t.homeZ), t.homeZ);
    }
    syncTerrainUniforms(performance.now() * 0.001);
    lastLog = '🌿 试验场原始地貌、树木、巨石与靶标已全部复位！';
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const setRecoverySpeed = (speed: WorldDestructionRecoverySpeed) => {
    env.recoverySpeed = speed;
    emitTelemetry();
  };

  const setEnvWeather = (weather: WeatherKind, tempC: number) => {
    env.weather = weather;
    env.tempC = tempC;
    syncTerrainUniforms(performance.now() * 0.001);
    emitTelemetry();
  };

  const setTimeMode = (mode: 'day' | 'dusk' | 'night') => {
    env.timeMode = mode;
    syncTerrainUniforms(performance.now() * 0.001);
    emitTelemetry();
  };

  const setParticleDensity = (density: SplatVfxDensityId) => {
    particleDensity = density;
  };

  const getFloraGroup = () => propGroup;

  const getTerrainVisualState = () => {
    const w = getWeatherCtx();
    const atm = getWeatherAtmosphereProfile(
      env.weather,
      env.weather === 'rain' || env.weather === 'storm' || env.weather === 'snow' ? 'heavy' : 'moderate',
      env.tempC,
    );
    return {
      destructionMap: destruction.surfaceMapTex,
      destructionBounds: destruction.surfaceMapBounds,
      terrainVersion,
      foliageVersion,
      snowCover: w.snowCover,
      windSway: env.weather === 'storm' ? 2.4 : env.weather === 'windy' ? 2.8 : 0.85,
      groundLightScale: env.timeMode === 'night' ? 0.56 : env.timeMode === 'dusk' ? 0.84 : atm.groundLightScale,
      isExcluded: (wx: number, wz: number) =>
        isOnProtectedDeck(wx, wz) || Math.abs(wx) > ARENA_SPAN * 0.46 || Math.abs(wz) > ARENA_SPAN * 0.46,
    };
  };

  const resolveActorCollisions = (pos: { x: number; z: number }, radius: number, y: number): boolean =>
    resolveFloraPropCollisions3D(pos, radius, y, props.values());

  let burningEmitAcc = 0;
  let telemetryAcc = 0;

  const tick: CombatLabController['tick'] = (dt, nowSec, heroPos, camera) => {
    GLOBAL_ORGANIC_AREA_TIME.value = nowSec;
    lastHeroPos.copy(heroPos);

    // Follow Red smoothly with companion Pikachu
    const desiredX = heroPos.x + 2.1;
    const desiredZ = heroPos.z - 0.8;
    companionSprite.position.x += (desiredX - companionSprite.position.x) * Math.min(1, dt * 5.2);
    companionSprite.position.z += (desiredZ - companionSprite.position.z) * Math.min(1, dt * 5.2);
    companionSprite.position.y = getTerrainHeightAt(companionSprite.position.x, companionSprite.position.z);
    companionSprite.lookAt(camera.position.x, companionSprite.position.y + 0.8, camera.position.z);
    if (pikaSheet?.ready) {
      pikaMat.map = samplePmd8DirFrame(pikaSheet, 0, nowSec);
    }

    // Update Practice Targets (billboard facing + PMD walk animation + hit flash + respawn)
    const enemyList: ParticleEnemyTarget[] = [];
    for (const t of targets) {
      if (t.hp <= 0) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.hp = t.maxHp;
          t.sprite.visible = true;
          t.aura.visible = true;
        }
        continue;
      }
      const gy = getTerrainHeightAt(t.x, t.z);
      t.sprite.position.set(t.x, gy, t.z);
      t.aura.position.set(t.x, gy + 0.08, t.z);
      t.sprite.lookAt(camera.position.x, gy + 0.8, camera.position.z);
      if (t.pmdSheet?.ready) {
        (t.sprite.material as THREE.MeshBasicMaterial).map = samplePmd8DirFrame(t.pmdSheet, 0, nowSec);
      }
      if (t.hitFlash > 0) {
        t.hitFlash = Math.max(0, t.hitFlash - dt * 4.5);
        (t.sprite.material as THREE.MeshBasicMaterial).color.setHex(t.hitFlash > 0.2 ? 0xff7b7b : 0xffffff);
      }
      enemyList.push({ id: t.id, x: t.x, y: gy, z: t.z, radius: t.radius });
    }

    // Step Unified Physical Particle Field!
    const windStr = env.weather === 'storm' ? 2.4 : env.weather === 'windy' ? 3.2 : 0.7;
    const pRes = particles.tick({
      dt,
      density: particleDensity,
      windX: Math.cos(nowSec * 0.45) * windStr,
      windZ: Math.sin(nowSec * 0.38) * windStr,
      getHeight: getTerrainHeightAt,
      enemies: enemyList,
      lightGain: env.timeMode === 'night' ? 0.68 : 1.0,
    });

    for (const h of pRes.hits) {
      const tgt = targets.find((t) => t.id === h.enemyId);
      if (tgt && tgt.hp > 0) {
        tgt.hp = Math.max(0, tgt.hp - h.damage);
        tgt.hitFlash = 1.0;
        if (tgt.hp <= 0) {
          tgt.sprite.visible = false;
          tgt.aura.visible = false;
          tgt.respawnTimer = 4.0;
          lastLog = `💥 物理粒子击倒 ${tgt.name}（4秒后自动刷新）`;
          opts?.onBanner?.(lastLog);
        }
      }
    }

    if (pRes.reactions.length > 0) {
      const rx = pRes.reactions[0];
      const msg =
        rx.kind === 'fire_tornado'
          ? '🌪️🔥 元素涌现：暴风卷入火焰形成【火龙卷】！'
          : rx.kind === 'steam_burst'
            ? '💨 元素涌现：水火粒子碰撞触发【高温蒸汽爆裂】！'
            : rx.kind === 'flash_freeze'
              ? '❄️ 元素涌现：急冻波将水粒子凝结为【锐利冰晶】！'
              : '⚡ 元素涌现：电流沿湿地水粒子触发【感电连锁】！';
      lastLog = msg;
      opts?.onBanner?.(msg);
    }

    // Step active 3D move cast visuals (beams, sky lightning bolts, falling meteors, expanding shockwaves!)
    for (let vi = activeMoveVfx.length - 1; vi >= 0; vi--) {
      const v = activeMoveVfx[vi];
      v.age += dt;
      const p = Math.min(1, v.age / v.duration);
      if (v.kind === 'meteor') {
        const eased = p * p;
        v.obj.position.lerpVectors(
          new THREE.Vector3(v.to.x - 2.6, v.to.y + 11.5, v.to.z - 2.6),
          v.to,
          eased,
        );
        v.obj.rotation.x += dt * 9;
        v.obj.rotation.y += dt * 7;
      } else if (v.kind === 'orb') {
        v.obj.position.lerpVectors(v.from, v.to, 1 - Math.pow(1 - p, 2));
        v.obj.rotation.y += dt * 11;
      } else if (v.kind === 'wave') {
        const s = 0.35 + (1 - Math.pow(1 - p, 2.5)) * v.baseScale;
        v.obj.scale.setScalar(s);
      } else if (v.kind === 'beam') {
        const pulse = 1 + Math.sin(p * Math.PI) * 0.45;
        v.obj.scale.set(pulse, pulse, 1);
      }
      const mat = (v.obj as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && 'opacity' in mat) {
        (mat as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p * p) * 0.92);
      }
      if (p >= 1) {
        root.remove(v.obj);
        if ((v.obj as THREE.Mesh).geometry) (v.obj as THREE.Mesh).geometry.dispose();
        mat?.dispose();
        activeMoveVfx.splice(vi, 1);
      }
    }

    // Step Smooth Kinetic Terrain Curves + Natural Weather & Time Recovery + Live Burning Trees
    const recRes = destruction.tickRecovery(dt, getWeatherCtx(), env.recoverySpeed);
    if (recRes.terrainChanged) {
      rebuildTerrainVertices(recRes.changedBounds);
      if (recRes.animationSettled || !recRes.changedBounds) {
        terrainVersion++;
      }
    }
    for (const id of recRes.propsChanged) syncPropVisual(id);
    if (recRes.burningProps.length > 0) {
      burningEmitAcc += dt;
      if (burningEmitAcc >= 0.2) {
        burningEmitAcc = 0;
        for (const bp of recRes.burningProps) {
          particles.spawnBurst({
            x: bp.x,
            y: getTerrainHeightAt(bp.x, bp.z) + 1.8,
            z: bp.z,
            kind: PARTICLE_KIND.FIRE,
            count: 5,
            speedMin: 0.6,
            speedMax: 2.0,
            upBias: 3.4,
            lifeMin: 0.8,
            lifeMax: 1.5,
            palette: [0xff4d1a, 0xff922b, 0xffd43b],
          });
        }
      }
    }

    syncTerrainUniforms(nowSec);

    telemetryAcc += dt;
    if (telemetryAcc >= 0.35) {
      telemetryAcc = 0;
      emitTelemetry();
    }
  };

  const dispose = () => {
    for (const tid of scheduledTimeouts) globalThis.clearTimeout(tid);
    scheduledTimeouts.length = 0;
    particles.dispose();
    destruction.dispose();
    terrainGeo.dispose();
    terrainMat.dispose();
    waterGeo.dispose();
    waterMat.dispose();
    deckGeo.dispose();
    deckMat.dispose();
    curbMat.dispose();
    targetGeo.dispose();
    pikaMat.dispose();
    propGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    for (const v of activeMoveVfx) {
      root.remove(v.obj);
      if ((v.obj as THREE.Mesh).geometry) (v.obj as THREE.Mesh).geometry.dispose();
      ((v.obj as THREE.Mesh).material as THREE.Material | undefined)?.dispose();
    }
    activeMoveVfx.length = 0;
    for (const a of zoneAuras) disposeOrganicAreaField3D(a);
    for (const t of targets) {
      (t.sprite.material as THREE.Material).dispose();
      disposeOrganicAreaField3D(t.aura);
    }
  };

  const controller: CombatLabController = {
    root,
    castRealSkill,
    castSkill,
    runCombo,
    fastForwardRecovery,
    resetArena,
    setRecoverySpeed,
    setEnvWeather,
    setTimeMode,
    setParticleDensity,
    getFloraGroup,
    getTerrainVisualState,
    getTelemetry,
    getTerrainHeightAt,
    resolveActorCollisions,
    tick,
    dispose,
  };
  root.userData.combatLab = controller;
  return controller;
}
