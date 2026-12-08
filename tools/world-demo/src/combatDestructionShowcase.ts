import * as THREE from 'three';
import {
  SURVIVOR_SKILLS,
  WATER_LEVEL_3D,
  setRogueWildernessSeed3D,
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
  syncTerrainSkillLights3D,
  syncTerrainTunnelUniforms3D,
  type BiomeId,
} from '../../../src/data/worldTextures3D';
import {
  getActiveRogueWorldMap3D,
  sampleRogueGeography3D,
  sampleRogueHeight3D,
  type RoguePhysicalBiomeId,
  type RogueWorldMap,
} from '../../../src/world3d/rogueWorldGen3D';
import { createVoxelBoulder3D } from '../../../src/world3d/voxelNatureAndCivic3D';
import {
  createVoxelTree3D,
  createVoxelTreeGeometry,
  defaultVoxelTree,
  type TreeLeafShape,
  type VoxelTreeOptions,
} from '../../../src/world3d/voxelTree3D';
import {
  createWorldDestructionManager3D,
  type DestructionWeatherContext,
  type TerrainDeformationRegion,
  type WorldDestructionRecoverySpeed,
} from '../../../src/world3d/worldDestructionState3D';
import {
  applySkillToWorldDestruction3D,
  DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D,
  LANDFORM_KIND_LABEL_ZH,
  resolveSkillCastTrajectory3D,
  resolveSkillScaleTier3D,
  resolveSkillVerticalReach3D,
  type SkillEffectIntensityConfig3D,
} from '../../../src/world3d/worldSkillInteraction3D';
import {
  createPhysicalParticleField3D,
  PARTICLE_KIND,
  type ParticleEnemyTarget,
} from '../../../src/world3d/physicalParticleField3D';
import {
  createPhysicalSkillVfx3D,
  DEFAULT_MAX_VFX_ORBS,
  getSkillCastRootDurationSec3D,
  resolveSkillWorldImpactDelaySec3D,
} from '../../../src/world3d/physicalSkillVfx3D';
import {
  resolveMoveCasterMotion3D,
  resolveMoveImpactImpulse3D,
  resolveMoveStyleProfile3D,
  type MoveCasterMotionKind3D,
} from '../../../src/world3d/moveVisualSignature3D';
import { createDestructibleSkillConstructManager3D } from '../../../src/world3d/destructibleSkillConstructs3D';
import { createWorldSurfaceAccumulation3D } from '../../../src/world3d/worldSurfaceAccumulation3D';
import { createTerrainTunnelManager3D } from '../../../src/world3d/terrainTunnelCarve3D';
import {
  createSkillAtmosphereController3D,
  type SkillAtmosphereSnapshot3D,
} from '../../../src/world3d/skillAtmosphereWeather3D';
import {
  createDynamicSpriteShadowMesh,
  createFloraSilhouetteShadowMesh3D,
  disposeDynamicSpriteShadowMesh,
  updateDynamicSpriteShadow3D,
} from '../../../src/world3d/dynamicSpriteShadow3D';
import { createWeatherFloraMaterial3D } from '../../../src/world3d/weatherFloraMaterial3D';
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
import {
  getPmd8DirSheet,
  pickPmdDirIndex,
  samplePmd8DirFrame,
  type Pmd8DirSheet3D,
} from '../../../src/data/pmdSprites3D';
import { tagSceneCategory3D } from '../../../src/world3d/pixelStylePipeline3D';
import type { SplatVfxDensityId } from '../../../src/types/pet';

export const COMBAT_LAB_SCENE_SPEC = {
  name: '战斗与地形破坏试验场',
  subtitle: '复用主游戏无限真实随机地形引擎（山脉/河谷/湖岸/密林/乱石崖），无边界自由漫游、无限地形叠加与实体雪/水层！',
  label: '无限真实随机地形 · 无限地形叠加 · 物理粒子与技能试验场',
  origin: [0, 1.5, 14] as const,
  points: [
    ['营地高台（保护区）', 0, 1.5, 14],
    ['中央战场', 0, 1.5, 0],
    ['密林坡地（纵火/火龙卷）', -12, 1.5, -14],
    ['乱石山脊（冰脆/碎岩）', -18, 2.0, -4],
    ['低洼水岸（地震渗水）', 18, 0.5, -4],
  ] as const,
};

export type CombatLabBiomeChoice = BiomeId | 'auto';

export const COMBAT_LAB_BIOME_OPTIONS: readonly { id: CombatLabBiomeChoice; label: string }[] = [
  { id: 'auto', label: '🎲 任意' },
  { id: 'verdant_forest', label: '🌲 森林' },
  { id: 'rocky_desert', label: '🏜️ 岩漠' },
  { id: 'sky_glacier', label: '❄️ 冰川' },
  { id: 'cinnabar_isle', label: '🌋 火山' },
  { id: 'storm_coast', label: '🌊 海岸' },
];

export const DEFAULT_COMBAT_LAB_SEED = { ox: 1427, oz: -883 } as const;

export interface CombatLabTelemetry {
  craters: number;
  stamps: number;
  intactTrees: number;
  totalTrees: number;
  intactRocks: number;
  totalRocks: number;
  activeParticles: number;
  settledDebris: number;
  activeOrbs: number;
  maxOrbBudget: number;
  orbDecayRate: number;
  weatherLabel: string;
  tempC: number;
  recoverySpeed: WorldDestructionRecoverySpeed;
  scaleMultiplier: number;
  worldSeed: { ox: number; oz: number };
  worldSeedLabel: string;
  worldBiomeLabel: string;
  lastLog: string;
}

export interface CombatLabEnvState {
  weather: WeatherKind;
  tempC: number;
  timeMode: 'day' | 'dusk' | 'night';
  recoverySpeed: WorldDestructionRecoverySpeed;
}

export type CombatLabComboId =
  | 'tunnel_bore'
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
  'twister',
  'fire_spin',
  'whirlpool',
  'sand_tomb',
  'magma_storm',
  'psychic_nova',
  'close_combat',
  'draco_meteor',
  'flash_cannon',
  'solar_beam',
  'frenzy_plant',
  'sludge_wave',
  'shadow_star',
  'dark_pulse',
  'moonblast',
  'bug_buzz',
  'behemoth_blade',
  'giga_impact',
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
  steel: 'behemoth_blade',
  grass: 'frenzy_plant',
  poison: 'sludge_wave',
  ghost: 'shadow_star',
  dark: 'dark_pulse',
  fairy: 'moonblast',
  bug: 'bug_buzz',
  normal: 'giga_impact',
};

export interface CombatLabCastOptions {
  fromPos?: { x: number; y?: number; z: number };
  getCasterPos?: (out: THREE.Vector3) => boolean;
  skipCompanionMotion?: boolean;
}

export interface CameraSightlineCorridor {
  camX: number;
  camZ: number;
  lookX: number;
  lookZ: number;
  /** Clearance bubble radius around the camera lens itself (default 6.8m). */
  lensRadius?: number;
  /** Half-width of the cleared corridor between camera and lookAt target (default 5.2m). */
  corridorRadius?: number;
}

/**
 * Pure 2D geometric test determining whether a tall flora prop at `(px, pz)` would
 * photobomb the camera lens or obstruct the sightline corridor from camera to subject.
 */
export function isPointInSightlineClearance(
  px: number,
  pz: number,
  corridor: CameraSightlineCorridor,
): boolean {
  const lensR = corridor.lensRadius ?? 6.8;
  const corrR = corridor.corridorRadius ?? 5.2;
  const dxCam = px - corridor.camX;
  const dzCam = pz - corridor.camZ;
  if (dxCam * dxCam + dzCam * dzCam < lensR * lensR) return true;

  const sx = corridor.lookX - corridor.camX;
  const sz = corridor.lookZ - corridor.camZ;
  const segLenSq = sx * sx + sz * sz;
  if (segLenSq < 1e-4) return false;
  const t = Math.max(0, Math.min(1.12, (dxCam * sx + dzCam * sz) / segLenSq));
  const closestX = corridor.camX + sx * t;
  const closestZ = corridor.camZ + sz * t;
  const ex = px - closestX;
  const ez = pz - closestZ;
  return ex * ex + ez * ez < corrR * corrR;
}

export interface CombatLabController {
  root: THREE.Group;
  castRealSkill: (
    skillId: SurvivorSkillId,
    aimTarget?: { x: number; y?: number; z: number },
    chargeMult?: number,
    castOpts?: CombatLabCastOptions,
  ) => void;
  castSkill: (skillType: PokemonType18, aimTarget?: { x: number; y?: number; z: number }, heavy?: boolean) => void;
  runCombo: (comboId: CombatLabComboId) => void;
  rerollWorld: (preferredBiome?: CombatLabBiomeChoice, explicitSeed?: { ox: number; oz: number }) => void;
  fastForwardRecovery: (seconds?: number) => void;
  resetArena: () => void;
  setRecoverySpeed: (speed: WorldDestructionRecoverySpeed) => void;
  setScaleMultiplier: (mult: number) => void;
  getScaleMultiplier: () => number;
  setEffectConfig: (patch: Partial<SkillEffectIntensityConfig3D>) => void;
  getEffectConfig: () => SkillEffectIntensityConfig3D;
  resetEffectConfig: () => void;
  setMaxOrbBudget: (limit: number) => void;
  getMaxOrbBudget: () => number;
  setEnvWeather: (weather: WeatherKind, tempC: number) => void;
  setTimeMode: (mode: 'day' | 'dusk' | 'night') => void;
  setParticleDensity: (density: SplatVfxDensityId) => void;
  getFloraGroup: () => THREE.Group;
  getSpawnOrigin: () => readonly [number, number, number];
  getDeckCenter: () => { x: number; z: number };
  getWorldSeed: () => { ox: number; oz: number };
  getWaypoints: () => readonly (readonly [string, number, number, number])[];
  getTerrainVisualState: () => {
    biome: BiomeId;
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
  getAtmosphereSnapshot: () => SkillAtmosphereSnapshot3D;
  /** Non-destructive per-frame camera shake, Dutch roll & impact FOV punch (applied right before render & restored after — zero drift!) */
  getCameraFxOffset: (nowSec: number) => {
    dx: number;
    dy: number;
    dz: number;
    rollZ: number;
    fovDelta: number;
  };
  getTerrainHeightAt: (wx: number, wz: number) => number;
  getWalkableHeightAt: (wx: number, wz: number, actorY?: number) => number;
  getCompanionPos: (out: THREE.Vector3) => THREE.Vector3;
  clearActiveVfx: () => void;
  setPracticeActorsHidden: (hidden: boolean) => void;
  setCompanionHidden: (hidden: boolean) => void;
  setStageClearing: (center: { x: number; z: number } | null, radius?: number) => void;
  setCameraSightlineClearance: (corridor: CameraSightlineCorridor | null) => void;
  findBestHillsideTarget: (originX: number, originZ: number) => {
    x: number;
    y: number;
    z: number;
    rise: number;
    dirX: number;
    dirZ: number;
  };
  syncExternalAtmosphere: (opts: {
    fogColor: THREE.Color;
    skyColor: THREE.Color;
    sunColor: THREE.Color;
    sunDir?: THREE.Vector3;
    daylightFactor: number;
    groundLightScale?: number;
  }) => void;
  sampleTunnelFloorAt: (wx: number, wz: number, actorY?: number) => number | null;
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
  vx: number;
  vy: number;
  vz: number;
  airY: number;
  tumbleTilt: number;
  stunTimer: number;
  prevX: number;
  prevZ: number;
  faceX: number;
  faceZ: number;
  animTime: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  radius: number;
  flyAlt?: number;
  hitFlash: number;
  hitstopTimer: number;
  respawnTimer: number;
  sprite: THREE.Mesh;
  shadow: THREE.Mesh;
  aura: THREE.Group;
  pmdSheet?: Pmd8DirSheet3D;
}

interface ArenaBystanderNpc {
  name: string;
  x: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  airY: number;
  tumbleTilt: number;
  stunTimer: number;
  homeX: number;
  homeZ: number;
  radius: number;
  sprite: THREE.Mesh;
  shadow: THREE.Mesh;
}

interface ArenaPhysicsBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  homeX: number;
  homeZ: number;
  radius: number;
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
}

interface CompCasterMotionState {
  kind: MoveCasterMotionKind3D;
  age: number;
  duration: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  peakY: number;
  spinDir: number;
  trailAcc: number;
  accentHex: number;
}

interface StreamedFloraChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  propIds: string[];
  billboards: THREE.Mesh[];
}

const ARENA_SPAN = 160; // Sliding high-res deformable clipmap centered around player (-80m..+80m)
const ARENA_SEGS = 128; // 1.25m vertex spacing!
const HORIZON_SPAN = 760; // Outer seamless hollow horizon ring (-380m..+380m)
const HORIZON_SEGS = 76; // Exact 10m cell step
const HORIZON_HOLE_HALF = 70; // True empty cutout inside [-70, +70] so horizon NEVER pokes through deep craters!
const FLORA_CHUNK_SIZE = 44; // Infinite deterministic procedural forest & cliff boulder chunks!
const FLORA_ACTIVE_RADIUS = 2; // 5x5 = 220m x 220m live streamed chunks around player forever!
const DECK_HALF_W = 2.7;
const DECK_HALF_D = 2.0;

const WEATHER_LABEL_ZH: Record<WeatherKind, string> = {
  clear: '晴朗',
  cloudy: '多云',
  rain: '暴雨',
  storm: '雷暴',
  hail: '冰雹',
  snow: '暴雪',
  windy: '大风',
};

const PHYSICAL_BIOME_ZH: Record<RoguePhysicalBiomeId, string> = {
  deep_ocean: '深海海域',
  shallow_ocean: '浅海珊瑚湾',
  river: '溪流河谷',
  inland_lake: '内陆湖泊',
  beach: '沙岸海滩',
  polar_ice: '极地冰原',
  alpine_snow: '高山雪峰',
  tundra: '寒带苔原',
  alpine_rock: '高山岩脊',
  taiga: '针叶寒林',
  temperate_forest: '温带密林',
  temperate_grassland: '丘陵草原',
  tropical_rainforest: '热带雨林',
  savanna: '稀树高地',
  desert: '沙丘岩漠',
  cold_desert: '寒荒戈壁',
  volcanic_caldera: '火山熔岩谷',
};

const TREE_LEAF_STYLE: Record<'emerald' | 'pine' | 'autumn' | 'sakura', { color: string; shape: TreeLeafShape }> = {
  emerald: { color: '#589e4f', shape: 'broad' },
  pine: { color: '#396b4d', shape: 'upright' },
  autumn: { color: '#d87a38', shape: 'broad' },
  sakura: { color: '#ea9bc0', shape: 'weeping' },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashChunkCoords(seedInt: number, cx: number, cz: number): number {
  let h = (seedInt ^ Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function sampleWorldBaseHeight(world: RogueWorldMap | null, wx: number, wz: number): number {
  if (world) {
    return sampleRogueHeight3D(world, wx, wz, true);
  }
  return 0.45;
}

/** Samples the active Combat Lab real procedural base terrain height at world `(wx, wz)`. */
export function sampleCombatLabBaseHeight(wx: number, wz: number): number {
  return sampleWorldBaseHeight(getActiveRogueWorldMap3D(), wx, wz);
}

/** Builds a hollow outer horizon plane with ZERO triangles inside `[-HORIZON_HOLE_HALF, +HORIZON_HOLE_HALF]`! */
function createHollowHorizonGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(HORIZON_SPAN, HORIZON_SPAN, HORIZON_SEGS, HORIZON_SEGS);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const idx = geo.index;
  if (idx) {
    const src = idx.array;
    const kept: number[] = [];
    for (let i = 0; i < src.length; i += 3) {
      const a = src[i];
      const b = src[i + 1];
      const c = src[i + 2];
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      // Omit all triangles inside the high-res inner arena so deep craters NEVER poke through a green lid!
      if (Math.abs(cx) < HORIZON_HOLE_HALF && Math.abs(cz) < HORIZON_HOLE_HALF) {
        continue;
      }
      kept.push(a, b, c);
    }
    geo.setIndex(kept);
  }
  return geo;
}

function findScenicArenaCenter(world: RogueWorldMap): {
  centerX: number;
  centerZ: number;
  deckX: number;
  deckZ: number;
  deckY: number;
  relief: number;
} {
  let bestCx = 0;
  let bestCz = 0;
  let bestScore = -1e9;
  let bestRelief = 0;

  for (let cz = -240; cz <= 240; cz += 30) {
    for (let cx = -240; cx <= 240; cx += 30) {
      const h0 = sampleRogueHeight3D(world, cx, cz, true);
      if (h0 < 1.55 || h0 > 16) continue;

      let minH = h0;
      let maxH = h0;
      let dryPts = 0;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        for (const r of [20, 44]) {
          const h = sampleRogueHeight3D(world, cx + Math.cos(ang) * r, cz + Math.sin(ang) * r, true);
          if (h < minH) minH = h;
          if (h > maxH) maxH = h;
          if (h > 0.85) dryPts++;
        }
      }

      if (dryPts < 10) continue;
      const relief = maxH - minH;
      let score = Math.min(18, relief) * 2.4;
      if (minH <= 0.35) score += 14;
      else if (minH <= 1.2) score += 8;
      if (maxH >= 5.0 && maxH <= 28.0) score += 10;
      const gSample = sampleRogueGeography3D(world, cx, cz, false);
      if (gSample.physicalBiome === 'temperate_forest' || gSample.physicalBiome === 'temperate_grassland') {
        score += 18;
      } else if (gSample.physicalBiome === 'tropical_rainforest' || gSample.physicalBiome === 'taiga') {
        score += 9;
      } else if (gSample.physicalBiome === 'beach' || gSample.physicalBiome === 'desert' || gSample.physicalBiome === 'savanna') {
        score -= 10;
      }
      score -= Math.hypot(cx, cz) * 0.015;

      if (score > bestScore) {
        bestScore = score;
        bestCx = cx;
        bestCz = cz;
        bestRelief = relief;
      }
    }
  }

  let deckX = bestCx;
  let deckZ = bestCz + 14;
  let bestDeckScore = -1e9;
  for (let dz = 8; dz <= 24; dz += 4) {
    for (let dx = -12; dx <= 12; dx += 4) {
      const px = bestCx + dx;
      const pz = bestCz + dz;
      const hy = sampleRogueHeight3D(world, px, pz, true);
      if (hy < 1.35 || hy > 18) continue;
      const s1 = Math.abs(sampleRogueHeight3D(world, px + 3, pz, true) - hy);
      const s2 = Math.abs(sampleRogueHeight3D(world, px - 3, pz, true) - hy);
      const s3 = Math.abs(sampleRogueHeight3D(world, px, pz + 3, true) - hy);
      const s4 = Math.abs(sampleRogueHeight3D(world, px, pz - 3, true) - hy);
      const slope = Math.max(s1, s2, s3, s4);
      const sc = -slope * 5 - Math.abs(dx) * 0.12 - Math.abs(dz - 14) * 0.1 + Math.min(4, hy) * 0.35;
      if (sc > bestDeckScore) {
        bestDeckScore = sc;
        deckX = px;
        deckZ = pz;
      }
    }
  }
  const deckY = Math.max(WATER_LEVEL_3D + 0.95, sampleRogueHeight3D(world, deckX, deckZ, true));
  return { centerX: bestCx, centerZ: bestCz, deckX, deckZ, deckY, relief: bestRelief };
}

function disposeObject3DTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.userData.sharedAsset) return;
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material?.dispose();
    }
  });
}

/**
 * Builds the truly infinite interactive Combat, Terrain Destruction, Real 3D Snow/Water Accumulation
 * & Physical Particles Showcase on top of the main game's real procedural world (`rogueWorldGen3D.ts`)!
 */
export function buildCombatDestructionShowcase(opts?: {
  biome?: CombatLabBiomeChoice;
  seed?: { ox: number; oz: number };
  onTelemetry?: (t: CombatLabTelemetry) => void;
  onBanner?: (msg: string) => void;
  onWorldRegenerated?: (
    spawn: readonly [number, number, number],
    waypoints: readonly (readonly [string, number, number, number])[],
    label: string,
  ) => void;
}): CombatLabController {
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

  let preferredBiomeChoice: CombatLabBiomeChoice = opts?.biome ?? 'verdant_forest';
  let activeBiome: BiomeId = preferredBiomeChoice === 'auto' ? 'verdant_forest' : preferredBiomeChoice;
  let currentSeed = opts?.seed ? { ox: opts.seed.ox, oz: opts.seed.oz } : { ...DEFAULT_COMBAT_LAB_SEED };
  let rogueWorld: RogueWorldMap | null = null;

  // Initial scenic camp anchor vs sliding live terrain clipmap center (follows Red infinitely!)
  let spawnCenterX = 0;
  let spawnCenterZ = 0;
  let terrainOriginX = 0;
  let terrainOriginZ = 0;
  let deckX = 0;
  let deckZ = 14;
  let deckY = 1.4;
  let worldSeedLabel = '#1427';
  let worldBiomeLabel = '温带密林';

  let zoneForest = { x: -10, z: -14 };
  let zoneQuarry = { x: -18, z: -4 };
  let zoneWaterEdge = { x: 18, z: -4 };
  let zoneRidge = { x: 10, z: -20 };
  let zoneCenter = { x: 0, z: 0 };

  let lastLog = '就绪：无限真实随机地形已加载！可自由漫游探索、无限叠加地貌/3D积雪/积水面，或点击「换一批随机地形」！';
  let activeFocusPos = { x: 0, z: 0 };
  let particleDensity: SplatVfxDensityId = 'high';
  let scaleMultiplier = 1.0;
  let effectConfig: SkillEffectIntensityConfig3D = { ...DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D };
  let terrainVersion = 1;
  let foliageVersion = 1;
  let cameraShakeAmp = 0;
  let cameraFovPunch = 0;
  let vfxCamPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0 };
  const scheduledTimeouts: number[] = [];
  const pendingWorldImpacts: { remainSec: number; run: () => void }[] = [];

  const isOnProtectedDeck = (x: number, z: number): boolean =>
    !practiceActorsHidden && Math.abs(x - deckX) <= DECK_HALF_W && Math.abs(z - deckZ) <= DECK_HALF_D;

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

  const getBaseTerrainHeightAt = (wx: number, wz: number): number =>
    sampleWorldBaseHeight(rogueWorld, wx, wz);

  const getTerrainHeightAt = (wx: number, wz: number): number => {
    const base = getBaseTerrainHeightAt(wx, wz);
    if (isOnProtectedDeck(wx, wz)) {
      return Math.max(base, deckY + 0.14);
    }
    return base + destruction.sampleCraterOffset(wx, wz, base);
  };

  // Shared 1:1 cinematic physical 3D move VFX + destructible ice/stone constructs + skill-driven weather atmosphere + 3D snow/water + real 3D mountain tunnels!
  const skillVfx = createPhysicalSkillVfx3D(root, particles, getTerrainHeightAt);
  const skillConstructs = createDestructibleSkillConstructManager3D(root, particles, {
    onShatter: (kind, intensity) => {
      if (hasDom) sound.playShatterSfx(kind === 'ice_spire' ? 'ice' : 'stone', intensity);
    },
  });
  const skillAtmosphere = createSkillAtmosphereController3D(root);
  const terrainTunnels = createTerrainTunnelManager3D({
    root,
    getTerrainHeight: getTerrainHeightAt,
    particles,
  });
  const surfaceAccum = createWorldSurfaceAccumulation3D({
    root,
    particles,
    getTerrainHeight: getTerrainHeightAt,
    span: ARENA_SPAN,
    segs: 108,
  });
  const sampleTunnelFloorAt = (wx: number, wz: number, actorY?: number): number | null =>
    terrainTunnels.sampleWalkableFloor(wx, wz, actorY);
  const getWalkableHeightAt = (wx: number, wz: number, actorY?: number): number => {
    const tunnelY = terrainTunnels.sampleWalkableFloor(wx, wz, actorY);
    if (tunnelY !== null) {
      const snowOff = terrainTunnels.isActorInsideTunnel(wx, wz, tunnelY)
        ? 0
        : surfaceAccum.sampleWalkableSnowOffset(wx, wz);
      return tunnelY + snowOff;
    }
    return getTerrainHeightAt(wx, wz) + surfaceAccum.sampleWalkableSnowOffset(wx, wz);
  };

  const hasDom = typeof document !== 'undefined';

  // 1. Sliding High-Res Deformable Inner Terrain + True Hollow 760m Outer Horizon Ring!
  const terrainGeo = new THREE.PlaneGeometry(ARENA_SPAN, ARENA_SPAN, ARENA_SEGS, ARENA_SEGS);
  terrainGeo.rotateX(-Math.PI / 2);
  let terrainMat: THREE.Material = hasDom
    ? createSculptedTerrainMaterial(activeBiome, getBiomeTextures(activeBiome), 128)
    : new THREE.MeshLambertMaterial({ color: 0x568d52 });
  terrainTunnels.setTerrainMaterial(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'CombatLab_Terrain';
  terrainMesh.receiveShadow = true;
  tagSceneCategory3D(terrainMesh, 'terrain');
  root.add(terrainMesh);

  const horizonGeo = createHollowHorizonGeometry();
  const horizonMesh = new THREE.Mesh(horizonGeo, terrainMat);
  horizonMesh.name = 'CombatLab_Horizon_Terrain';
  horizonMesh.receiveShadow = true;
  horizonMesh.userData.noGround = true;
  tagSceneCategory3D(horizonMesh, 'terrain');
  root.add(horizonMesh);

  // 2. Real World Water Table Plane at WATER_LEVEL_3D = 0.0 (slides with player infinitely!)
  const waterGeo = new THREE.PlaneGeometry(HORIZON_SPAN, HORIZON_SPAN, 32, 32);
  waterGeo.rotateX(-Math.PI / 2);
  let waterMat: THREE.ShaderMaterial | THREE.MeshBasicMaterial = hasDom
    ? createPixelWaterMaterial(activeBiome)
    : new THREE.MeshBasicMaterial({ color: 0x3b8fd8, transparent: true, opacity: 0.78 });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL_3D;
  waterMesh.userData.noGround = true;
  waterMesh.renderOrder = 1;
  tagSceneCategory3D(waterMesh, 'terrain');
  root.add(waterMesh);

  // 3. Compact Rustic Wilderness Camp Overlook (protects spawn camp pad via urbanProtection = 1.0!)
  const deckGroup = new THREE.Group();
  deckGroup.name = 'CombatLab_Camp_Deck';
  const deckGeo = new THREE.BoxGeometry(DECK_HALF_W * 2, 0.34, DECK_HALF_D * 2);
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x8f836f });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  tagSceneCategory3D(deckMesh, 'buildings');
  deckGroup.add(deckMesh);

  const postGeo = new THREE.BoxGeometry(0.24, 0.75, 0.24);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x6b4b32 });
  for (const [px, pz] of [
    [-DECK_HALF_W + 0.16, -DECK_HALF_D + 0.16],
    [DECK_HALF_W - 0.16, -DECK_HALF_D + 0.16],
    [-DECK_HALF_W + 0.16, DECK_HALF_D - 0.16],
    [DECK_HALF_W - 0.16, DECK_HALF_D - 0.16],
  ]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, 0.45, pz);
    post.castShadow = true;
    post.userData.noGround = true;
    tagSceneCategory3D(post, 'buildings');
    deckGroup.add(post);
  }
  tagSceneCategory3D(deckGroup, 'buildings');
  root.add(deckGroup);

  root.userData.groundSurfaces = [terrainMesh, deckMesh];

  // Infinite deterministic chunked flora & boulders around the player + 8m spatial hash grid for O(1) collision queries!
  const props = new Map<string, DestructibleWorldPropRef>();
  const PROP_GRID_CELL = 8;
  const propSpatialGrid = new Map<number, DestructibleWorldPropRef[]>();
  const nearbyPropsScratch: DestructibleWorldPropRef[] = [];
  const hashPropCell = (cx: number, cz: number): number =>
    ((cx + 4096) & 0x1fff) | (((cz + 4096) & 0x1fff) << 13);
  const registerProp = (p: DestructibleWorldPropRef) => {
    props.set(p.id, p);
    const key = hashPropCell(Math.floor(p.x / PROP_GRID_CELL), Math.floor(p.z / PROP_GRID_CELL));
    let bucket = propSpatialGrid.get(key);
    if (!bucket) {
      bucket = [];
      propSpatialGrid.set(key, bucket);
    }
    bucket.push(p);
  };
  const unregisterProp = (id: string) => {
    const p = props.get(id);
    if (!p) return;
    props.delete(id);
    const key = hashPropCell(Math.floor(p.x / PROP_GRID_CELL), Math.floor(p.z / PROP_GRID_CELL));
    const bucket = propSpatialGrid.get(key);
    if (bucket) {
      const idx = bucket.indexOf(p);
      if (idx >= 0) bucket.splice(idx, 1);
      if (bucket.length === 0) propSpatialGrid.delete(key);
    }
  };
  const floraChunks = new Map<string, StreamedFloraChunk>();
  const propGroup = new THREE.Group();
  propGroup.userData.noGround = true;
  tagSceneCategory3D(propGroup, 'flora');
  root.add(propGroup);

  const zoneAuras: THREE.Group[] = [];
  const targets: PracticeTarget[] = [];
  const targetById = new Map<number, PracticeTarget>();
  const propBlastRecoils: Array<{
    prop: DestructibleWorldPropRef;
    dirX: number;
    dirZ: number;
    amp: number;
    age: number;
    dur: number;
    isTree: boolean;
  }> = [];
  const triggerPropBlastRecoil = (
    ex: number,
    ez: number,
    radius: number,
    rawPower: number,
    fallbackDirX: number,
    fallbackDirZ: number,
  ) => {
    if (rawPower < 45) return;
    const reach = Math.max(6.5, Math.min(20, radius * 1.85));
    const cellSpan = Math.min(3, Math.ceil(reach / PROP_GRID_CELL));
    const cx = Math.floor(ex / PROP_GRID_CELL);
    const cz = Math.floor(ez / PROP_GRID_CELL);
    let leafDropBudget = 4;
    for (let dz = -cellSpan; dz <= cellSpan; dz++) {
      for (let dx = -cellSpan; dx <= cellSpan; dx++) {
        const bucket = propSpatialGrid.get(hashPropCell(cx + dx, cz + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i];
          if (!p.rootObj.visible || p.rootObj.userData.destroyed) continue;
          const pdx = p.x - ex;
          const pdz = p.z - ez;
          const dist = Math.hypot(pdx, pdz);
          if (dist > reach) continue;
          const falloff = Math.max(0.18, 1 - dist / reach);
          const rx = dist > 0.12 ? pdx / dist : fallbackDirX;
          const rz = dist > 0.12 ? pdz / dist : fallbackDirZ;
          const isTree = p.kind === 'tree';
          const amp = (isTree ? 0.24 : 0.09) * falloff * Math.min(1.5, 0.7 + rawPower / 110);
          const dur = isTree ? 0.92 : 0.32;
          // Refresh existing recoil entry if already shaking, else push
          let updated = false;
          for (let ri = 0; ri < propBlastRecoils.length; ri++) {
            if (propBlastRecoils[ri].prop === p) {
              propBlastRecoils[ri].dirX = rx;
              propBlastRecoils[ri].dirZ = rz;
              propBlastRecoils[ri].amp = Math.max(propBlastRecoils[ri].amp, amp);
              propBlastRecoils[ri].age = 0;
              propBlastRecoils[ri].dur = dur;
              updated = true;
              break;
            }
          }
          if (!updated && propBlastRecoils.length < 36) {
            propBlastRecoils.push({ prop: p, dirX: rx, dirZ: rz, amp, age: 0, dur, isTree });
          }
          if (isTree && leafDropBudget > 0 && !p.rootObj.userData.stump) {
            leafDropBudget--;
            particles.spawnBurst({
              x: p.x,
              y: p.y + p.height * 0.68,
              z: p.z,
              kind: PARTICLE_KIND.LEAF,
              count: 4,
              speedMin: 1.8,
              speedMax: 5.2,
              upBias: 1.2,
              dirX: rx,
              dirY: 0.2,
              dirZ: rz,
              spread: 1.2,
              radiusMin: 0.08,
              radiusMax: 0.14,
              lifeMin: 1.1,
              lifeMax: 2.2,
              palette:
                p.paletteKind === 'autumn'
                  ? [0xde842a, 0xf7be45]
                  : p.paletteKind === 'sakura'
                    ? [0xe37fb0, 0xffb3d4]
                    : [0x3ea842, 0x82cf55],
            });
          }
        }
      }
    }
  };
  const arenaNpcs: ArenaBystanderNpc[] = [];
  const arenaBalls: ArenaPhysicsBall[] = [];
  const ballGeo = new THREE.IcosahedronGeometry(1, 1);
  const ballShadowGeo = new THREE.CircleGeometry(1, 12);
  ballShadowGeo.rotateX(-Math.PI / 2);
  const ballShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b1018,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const targetGeo = new THREE.PlaneGeometry(1, 1);
  targetGeo.translate(0, 0.5, 0);

  // Companion Pikachu standing beside Red (1:1 main-game 8-dir PMD animation + dynamic silhouette shadow!)
  const pikaSheet = hasDom ? getPmd8DirSheet('25', '/sprites/pokemon/25.png', false) : undefined;
  const pikaMat = new THREE.MeshBasicMaterial({
    map: hasDom
      ? (pikaSheet ? pikaSheet.rows[0][0] : new THREE.TextureLoader().load('/sprites/pokemon/25.png'))
      : null,
    transparent: false,
    alphaTest: 0.35,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  const companionSprite = new THREE.Mesh(targetGeo, pikaMat);
  companionSprite.scale.set(1.75, 1.75, 1);
  companionSprite.rotation.order = 'YXZ';
  companionSprite.userData.noGround = true;
  tagSceneCategory3D(companionSprite, 'characters');
  root.add(companionSprite);

  const companionShadow = createDynamicSpriteShadowMesh(pikaMat);
  companionShadow.userData.noGround = true;
  tagSceneCategory3D(companionShadow, 'characters');
  root.add(companionShadow);

  const compAnim: {
    prevX: number;
    prevZ: number;
    faceX: number;
    faceZ: number;
    animTime: number;
    castTimer: number;
    rootTimer: number;
    castDirX: number;
    castDirZ: number;
    motion: CompCasterMotionState | null;
  } = {
    prevX: 2.0,
    prevZ: 13.4,
    faceX: 0,
    faceZ: -1,
    animTime: 0,
    castTimer: 0,
    rootTimer: 0,
    castDirX: 0,
    castDirZ: -1,
    motion: null,
  };
  let maxOrbBudget = DEFAULT_MAX_VFX_ORBS;
  const tmpCamFwd = new THREE.Vector3();
  const tmpCamRight = new THREE.Vector3();
  const tmpFogMix = new THREE.Color();
  const tmpFogTint = new THREE.Color();
  const tmpFogSrgb = new THREE.Color();

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const side = ARENA_SEGS + 1;
  const spacing = ARENA_SPAN / ARENA_SEGS;

  const rebuildTerrainVertices = (bounds?: TerrainDeformationRegion) => {
    const pArr = posAttr.array as Float32Array;
    const cnt = posAttr.count;
    if (!bounds) {
      for (let i = 0, p = 0; i < cnt; i++, p += 3) {
        const wx = terrainOriginX + pArr[p];
        const wz = terrainOriginZ + pArr[p + 2];
        pArr[p + 1] = getTerrainHeightAt(wx, wz);
      }
    } else {
      const pad = spacing * 2;
      for (let i = 0, p = 0; i < cnt; i++, p += 3) {
        const wx = terrainOriginX + pArr[p];
        const wz = terrainOriginZ + pArr[p + 2];
        if (wx >= bounds.minX - pad && wx <= bounds.maxX + pad && wz >= bounds.minZ - pad && wz <= bounds.maxZ + pad) {
          pArr[p + 1] = getTerrainHeightAt(wx, wz);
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

    // Keep surviving trees & boulders riding smoothly on heaved/carved terrain!
    let movedTree = false;
    for (const pr of props.values()) {
      if (bounds) {
        if (pr.x < bounds.minX - 2 || pr.x > bounds.maxX + 2 || pr.z < bounds.minZ - 2 || pr.z > bounds.maxZ + 2) {
          continue;
        }
      }
      const ny = getTerrainHeightAt(pr.x, pr.z);
      pr.y = ny;
      pr.rootObj.position.y = ny - 0.06;
      if (pr.kind === 'tree') movedTree = true;
    }
    if (movedTree) foliageVersion++;
    surfaceAccum.syncToTerrain(bounds);
    terrainTunnels.refreshChunksInBounds(bounds);
    terrainVersion++;
  };

  const rebuildHorizonVertices = () => {
    const hPos = horizonGeo.attributes.position as THREE.BufferAttribute;
    const arr = hPos.array as Float32Array;
    const innerEdge = HORIZON_HOLE_HALF + 10.5;
    for (let i = 0, p = 0; i < hPos.count; i++, p += 3) {
      const lx = arr[p];
      const lz = arr[p + 2];
      const wx = terrainOriginX + lx;
      const wz = terrainOriginZ + lz;
      let y = sampleWorldBaseHeight(rogueWorld, wx, wz);
      // Tuck only the overlap lip slightly so zero z-fighting ever occurs along the 70..80m blend!
      if (Math.abs(lx) < innerEdge && Math.abs(lz) < innerEdge) {
        y -= 0.14;
      }
      arr[p + 1] = y;
    }
    hPos.needsUpdate = true;
    horizonGeo.computeVertexNormals();
    horizonGeo.computeBoundingBox();
    horizonGeo.computeBoundingSphere();
  };

  const setVoxelTreeVisualStage = (
    treeAnchor: THREE.Object3D,
    nextStage: 'full' | 'sparse' | 'bare' | 'stump',
  ) => {
    const mesh = treeAnchor.userData.voxelTreeMesh as THREE.Mesh | undefined;
    const treeOpts = treeAnchor.userData.voxelTreeOpts as Partial<VoxelTreeOptions> | undefined;
    const baseTreeScale = (treeAnchor.userData.voxelTreeScale as number | undefined) ?? 5.0;
    if (!mesh || !treeOpts) return;
    if (treeAnchor.userData.voxelTreeStage === nextStage) return;
    treeAnchor.userData.voxelTreeStage = nextStage;
    const prevGeo = mesh.geometry;
    if (nextStage === 'stump') {
      // Short splintered bark-brown tree stump left behind when trunk is finally shattered!
      const stumpGeo = new THREE.CylinderGeometry(0.042, 0.062, 0.14, 6);
      stumpGeo.translate(0, 0.07, 0);
      const count = stumpGeo.attributes.position.count;
      const colors = new Float32Array(count * 3);
      const barkC = new THREE.Color(0x6b4e38);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = barkC.r;
        colors[i * 3 + 1] = barkC.g;
        colors[i * 3 + 2] = barkC.b;
      }
      stumpGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      mesh.geometry = stumpGeo;
      mesh.scale.setScalar(baseTreeScale);
    } else {
      const leafDensity = nextStage === 'bare' ? 0 : nextStage === 'sparse' ? 0.34 : 1.0;
      mesh.geometry = createVoxelTreeGeometry({ ...treeOpts, leafDensity });
      mesh.scale.setScalar(baseTreeScale);
    }
    prevGeo.dispose();
  };

  const syncPropVisual = (id: string) => {
    const p = props.get(id);
    if (!p) return;
    if (p.kind === 'tree') foliageVersion++;
    const rec = destruction.getPropRecord(id);
    if (!rec) {
      p.rootObj.visible = true;
      p.rootObj.userData.destroyed = false;
      p.rootObj.userData.stump = false;
      p.rootObj.userData.burning = false;
      p.rootObj.userData.leafRatio = 1;
      p.rootObj.userData.regrowScale = 1;
      if (p.kind === 'tree') setVoxelTreeVisualStage(p.rootObj, 'full');
      p.rootObj.scale.set(p.baseScaleX, p.baseScaleY, p.baseScaleZ);
      p.rootObj.position.y = getTerrainHeightAt(p.x, p.z) - 0.06;
      return;
    }
    if (rec.status === 'destroyed') {
      const sh = p.rootObj.userData.treeShadowMesh as THREE.Mesh | undefined;
      if (rec.regrowProgress < 0.24) {
        if (p.kind === 'tree') {
          p.rootObj.visible = true;
          p.rootObj.userData.destroyed = true;
          p.rootObj.userData.stump = true;
          p.rootObj.userData.leafRatio = 0;
          p.rootObj.userData.regrowScale = 0;
          setVoxelTreeVisualStage(p.rootObj, 'stump');
          if (sh) sh.visible = false;
          p.rootObj.scale.set(p.baseScaleX, p.baseScaleY, p.baseScaleZ);
        } else {
          p.rootObj.visible = false;
          p.rootObj.userData.destroyed = true;
          p.rootObj.userData.stump = false;
          p.rootObj.userData.regrowScale = 0;
        }
      } else {
        const s = 0.28 + rec.regrowProgress * 0.72;
        p.rootObj.visible = true;
        p.rootObj.userData.destroyed = false;
        p.rootObj.userData.stump = false;
        p.rootObj.userData.leafRatio = Math.min(1, rec.regrowProgress * 1.15);
        p.rootObj.userData.regrowScale = s;
        if (p.kind === 'tree') setVoxelTreeVisualStage(p.rootObj, rec.regrowProgress < 0.6 ? 'sparse' : 'full');
        if (sh) sh.visible = true;
        p.rootObj.scale.set(p.baseScaleX * s, p.baseScaleY * s, p.baseScaleZ * s);
      }
      return;
    }
    const leafRatio = p.kind === 'tree' ? (rec.leafIntegrity ?? 1) : 1;
    p.rootObj.visible = true;
    p.rootObj.userData.destroyed = false;
    p.rootObj.userData.stump = false;
    p.rootObj.userData.burning = rec.status === 'burning';
    p.rootObj.userData.leafRatio = leafRatio;
    p.rootObj.userData.regrowScale = 1;
    if (p.kind === 'tree') {
      const stage = leafRatio <= 0.12 ? 'bare' : leafRatio < 0.72 ? 'sparse' : 'full';
      setVoxelTreeVisualStage(p.rootObj, stage);
      const sh = p.rootObj.userData.treeShadowMesh as THREE.Mesh | undefined;
      if (sh) sh.visible = stage !== 'bare';
    }
    const dmgScale = 0.94 + 0.06 * (rec.hp / Math.max(1, rec.maxHp));
    p.rootObj.scale.set(p.baseScaleX * dmgScale, p.baseScaleY * dmgScale, p.baseScaleZ * dmgScale);
  };

  const sampleSlope = (x: number, z: number): number => {
    const h = sampleWorldBaseHeight(rogueWorld, x, z);
    return (
      Math.max(
        Math.abs(sampleWorldBaseHeight(rogueWorld, x + 2, z) - h),
        Math.abs(sampleWorldBaseHeight(rogueWorld, x - 2, z) - h),
        Math.abs(sampleWorldBaseHeight(rogueWorld, x, z + 2) - h),
        Math.abs(sampleWorldBaseHeight(rogueWorld, x, z - 2) - h),
      ) / 2
    );
  };

  const buildFloraChunk = (cx: number, cz: number): StreamedFloraChunk => {
    const key = `${cx},${cz}`;
    const chunkGroup = new THREE.Group();
    chunkGroup.name = `LabFloraChunk_${key}`;
    chunkGroup.userData.noGround = true;
    const propIds: string[] = [];
    const billboards: THREE.Mesh[] = [];
    const biomeTex = hasDom ? getBiomeTextures(activeBiome) : null;

    const seedInt = rogueWorld?.seedInt ?? 4242;
    const rng = mulberry32(hashChunkCoords(seedInt, cx, cz));
    const baseX = cx * FLORA_CHUNK_SIZE;
    const baseZ = cz * FLORA_CHUNK_SIZE;
    const localPts: { x: number; z: number; r: number }[] = [];

    const canPlace = (x: number, z: number, gap: number): boolean => {
      if (Math.abs(x - deckX) <= DECK_HALF_W + 3.6 && Math.abs(z - deckZ) <= DECK_HALF_D + 3.6) return false;
      for (const o of localPts) {
        if (Math.hypot(x - o.x, z - o.z) < o.r + gap) return false;
      }
      return true;
    };

    // Deterministic biome-authentic voxel trees with main-game GPU sun-projected canopy silhouette shadows!
    let tMade = 0;
    for (let attempt = 0; attempt < 28 && tMade < 6; attempt++) {
      const tx = baseX + (0.08 + rng() * 0.84) * FLORA_CHUNK_SIZE;
      const tz = baseZ + (0.08 + rng() * 0.84) * FLORA_CHUNK_SIZE;
      const ty = sampleWorldBaseHeight(rogueWorld, tx, tz);
      if (ty < WATER_LEVEL_3D + 0.45) continue;
      if (sampleSlope(tx, tz) > 0.72) continue;
      if (!canPlace(tx, tz, 4.4)) continue;

      const geo = rogueWorld ? sampleRogueGeography3D(rogueWorld, tx, tz, false) : null;
      let palKind: 'emerald' | 'pine' | 'autumn' | 'sakura' = 'emerald';
      if (geo) {
        if (geo.temp < 0.36 || ty > 8.5 || geo.physicalBiome === 'taiga' || geo.physicalBiome === 'tundra') {
          palKind = 'pine';
        } else if (geo.moist < 0.38 || geo.physicalBiome === 'savanna' || geo.physicalBiome === 'desert' || rng() < 0.18) {
          palKind = 'autumn';
        } else if (rng() < 0.14) {
          palKind = 'sakura';
        }
      }

      const sc = 0.88 + rng() * 0.42;
      const style = TREE_LEAF_STYLE[palKind];
      const voxelTreeOpts: Partial<VoxelTreeOptions> = {
        ...defaultVoxelTree,
        seed: (hashChunkCoords(seedInt, cx, cz) + tMade * 97) & 0x7fff,
        leafColor: style.color,
        leafShape: style.shape,
        trunkThickness: palKind === 'pine' ? 0.92 : 1.05,
        branchCount: palKind === 'pine' ? 10 : 8,
      };
      const treeMesh = createVoxelTree3D(voxelTreeOpts);
      treeMesh.scale.setScalar(5.0 * sc);
      treeMesh.userData.noGround = true;

      const curY = getTerrainHeightAt(tx, tz);
      const treeAnchor = new THREE.Group();
      treeAnchor.position.set(tx, curY - 0.06, tz);
      treeAnchor.userData.noGround = true;
      treeAnchor.userData.voxelTreeMesh = treeMesh;
      treeAnchor.userData.voxelTreeOpts = voxelTreeOpts;
      treeAnchor.userData.voxelTreeScale = 5.0 * sc;
      treeAnchor.userData.voxelTreeStage = 'full';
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

      // Attach main-game GPU sun-projected tree canopy silhouette shadow aligned to hillside slope!
      if (biomeTex && biomeTex.treeSprites.length > 0) {
        const shTex = biomeTex.treeSprites[tMade % biomeTex.treeSprites.length];
        const gradX = (getTerrainHeightAt(tx + 1.2, tz) - getTerrainHeightAt(tx - 1.2, tz)) / 2.4;
        const gradZ = (getTerrainHeightAt(tx, tz + 1.2) - getTerrainHeightAt(tx, tz - 1.2)) / 2.4;
        const treeShadow = createFloraSilhouetteShadowMesh3D(shTex, 4.1 * sc, 5.2 * sc, (tMade & 1) === 1, gradX, gradZ);
        treeShadow.position.y = 0.06;
        treeShadow.userData.noGround = true;
        treeShadow.userData.sharedAsset = true;
        tagSceneCategory3D(treeShadow, 'flora');
        treeAnchor.add(treeShadow);
        treeAnchor.userData.treeShadowMesh = treeShadow;
      }

      tagSceneCategory3D(treeAnchor, 'flora');
      chunkGroup.add(treeAnchor);

      const id = `lab_tree_${cx}_${cz}_${tMade}`;
      registerProp({
        id,
        kind: 'tree',
        material: 'tree_wood',
        biome: activeBiome,
        x: tx,
        y: curY,
        z: tz,
        width: 3.2 * sc,
        height: 5.0 * sc,
        scale: sc,
        colliderRadius: Math.max(0.56, 0.72 * sc),
        paletteKind: palKind,
        rootObj: treeAnchor,
        baseScaleX: treeAnchor.scale.x,
        baseScaleY: treeAnchor.scale.y,
        baseScaleZ: treeAnchor.scale.z,
      });
      propIds.push(id);
      syncPropVisual(id);
      localPts.push({ x: tx, z: tz, r: 2.4 });
      tMade++;
    }

    // Deterministic material-tiered cliff/valley boulders with sun-projected ground shadows!
    let rMade = 0;
    for (let attempt = 0; attempt < 18 && rMade < 3; attempt++) {
      const rx = baseX + (0.08 + rng() * 0.84) * FLORA_CHUNK_SIZE;
      const rz = baseZ + (0.08 + rng() * 0.84) * FLORA_CHUNK_SIZE;
      const ry = sampleWorldBaseHeight(rogueWorld, rx, rz);
      if (ry < WATER_LEVEL_3D + 0.15) continue;
      if (!canPlace(rx, rz, 3.4)) continue;

      const geo = rogueWorld ? sampleRogueGeography3D(rogueWorld, rx, rz, false) : null;
      let matKind: 'rock_weathered' | 'rock_basalt' | 'rock_glacier' = 'rock_weathered';
      if (geo && (geo.volc > 0.35 || activeBiome === 'cinnabar_isle')) {
        matKind = 'rock_basalt';
      } else if (geo && (geo.temp < 0.32 || activeBiome === 'sky_glacier')) {
        matKind = 'rock_glacier';
      } else if ((cx + cz + rMade) % 5 === 0) {
        matKind = 'rock_basalt';
      } else if ((cx + cz + rMade) % 5 === 2) {
        matKind = 'rock_glacier';
      }

      const sc = 0.95 + rng() * 0.55;
      const curY = getTerrainHeightAt(rx, rz);
      const boulder = createVoxelBoulder3D(Math.abs(cx * 3 + cz * 5 + rMade) % 4, matKind !== 'rock_weathered', sc * 1.18);
      boulder.position.set(rx, curY - 0.08, rz);
      boulder.rotation.y = rng() * Math.PI * 2;
      boulder.userData.noGround = true;
      if (matKind === 'rock_basalt' || matKind === 'rock_glacier') {
        boulder.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material && 'color' in child.material) {
            const m = (child.material as THREE.MeshLambertMaterial).clone();
            m.color.multiply(new THREE.Color(matKind === 'rock_basalt' ? 0x524858 : 0x8ad8ff));
            child.material = m;
          }
        });
      }
      if (biomeTex) {
        const rShTex = biomeTex.boulders[rMade % Math.max(1, biomeTex.boulders.length)] ?? biomeTex.boulder;
        const rGradX = (getTerrainHeightAt(rx + 1.0, rz) - getTerrainHeightAt(rx - 1.0, rz)) / 2.0;
        const rGradZ = (getTerrainHeightAt(rx, rz + 1.0) - getTerrainHeightAt(rx, rz - 1.0)) / 2.0;
        const rockShadow = createFloraSilhouetteShadowMesh3D(rShTex, 2.6 * sc, 2.2 * sc, false, rGradX, rGradZ);
        rockShadow.position.y = 0.08;
        rockShadow.userData.noGround = true;
        rockShadow.userData.sharedAsset = true;
        tagSceneCategory3D(rockShadow, 'flora');
        boulder.add(rockShadow);
      }
      tagSceneCategory3D(boulder, 'flora');
      chunkGroup.add(boulder);

      const id = `lab_rock_${cx}_${cz}_${rMade}`;
      registerProp({
        id,
        kind: 'rock',
        material: matKind,
        biome: matKind === 'rock_basalt' ? 'cinnabar_isle' : matKind === 'rock_glacier' ? 'sky_glacier' : activeBiome,
        x: rx,
        y: curY,
        z: rz,
        width: 1.8 * sc,
        height: 1.45 * sc,
        scale: sc,
        colliderRadius: Math.max(1.05, 1.24 * sc),
        rootObj: boulder,
        baseScaleX: boulder.scale.x,
        baseScaleY: boulder.scale.y,
        baseScaleZ: boulder.scale.z,
      });
      propIds.push(id);
      syncPropVisual(id);
      localPts.push({ x: rx, z: rz, r: 2.0 });
      rMade++;
    }

    // Lush main-game understory bushes (with sun-projected shadows!) & sunlit wildflowers!
    if (biomeTex) {
      let uMade = 0;
      for (let attempt = 0; attempt < 26 && uMade < 12; attempt++) {
        const ux = baseX + (0.06 + rng() * 0.88) * FLORA_CHUNK_SIZE;
        const uz = baseZ + (0.06 + rng() * 0.88) * FLORA_CHUNK_SIZE;
        const uy = sampleWorldBaseHeight(rogueWorld, ux, uz);
        if (uy < WATER_LEVEL_3D + 0.55) continue;
        if (sampleSlope(ux, uz) > 0.58) continue;
        if (!canPlace(ux, uz, 2.0)) continue;

        const isBush = uMade < 5;
        const tex = isBush
          ? biomeTex.bush
          : biomeTex.flowers[uMade % Math.max(1, biomeTex.flowers.length)] ?? biomeTex.flower;
        const w = isBush ? 1.55 + rng() * 0.65 : 0.95 + rng() * 0.45;
        const h = isBush ? 1.35 + rng() * 0.55 : 0.88 + rng() * 0.36;
        const flip = rng() > 0.5;
        const mat = createWeatherFloraMaterial3D(tex, 0.22);
        const curY = getTerrainHeightAt(ux, uz);
        const bb = new THREE.Mesh(targetGeo, mat);
        bb.scale.set(flip ? -w : w, h, 1);
        bb.position.set(ux, curY - 0.03, uz);
        bb.rotation.order = 'YXZ';
        bb.userData.noGround = true;
        bb.userData.sharedAsset = true;
        bb.userData.floraKind = isBush ? 'bush' : 'flower';
        tagSceneCategory3D(bb, 'flora');
        chunkGroup.add(bb);
        billboards.push(bb);

        if (isBush) {
          const bGradX = (getTerrainHeightAt(ux + 0.8, uz) - getTerrainHeightAt(ux - 0.8, uz)) / 1.6;
          const bGradZ = (getTerrainHeightAt(ux, uz + 0.8) - getTerrainHeightAt(ux, uz - 0.8)) / 1.6;
          const bSh = createFloraSilhouetteShadowMesh3D(tex, w, h, flip, bGradX, bGradZ);
          bSh.position.set(ux, curY + 0.04, uz);
          bSh.userData.noGround = true;
          bSh.userData.sharedAsset = true;
          bSh.userData.floraKind = 'bush_shadow';
          tagSceneCategory3D(bSh, 'flora');
          chunkGroup.add(bSh);
        }

        localPts.push({ x: ux, z: uz, r: isBush ? 1.4 : 0.9 });
        uMade++;
      }
    }

    propGroup.add(chunkGroup);
    return { key, cx, cz, group: chunkGroup, propIds, billboards };
  };

  let lastFloraChunkX = Number.NaN;
  let lastFloraChunkZ = Number.NaN;

  const ensureFloraChunksAround = (wx: number, wz: number, force = false) => {
    const pcx = Math.floor(wx / FLORA_CHUNK_SIZE);
    const pcz = Math.floor(wz / FLORA_CHUNK_SIZE);
    if (!force && pcx === lastFloraChunkX && pcz === lastFloraChunkZ) return;
    lastFloraChunkX = pcx;
    lastFloraChunkZ = pcz;

    let changed = false;
    // Unload distant chunks (> radius + 1) while preserving destruction state in `destruction`!
    for (const [key, ch] of floraChunks) {
      if (Math.abs(ch.cx - pcx) > FLORA_ACTIVE_RADIUS + 1 || Math.abs(ch.cz - pcz) > FLORA_ACTIVE_RADIUS + 1) {
        propGroup.remove(ch.group);
        disposeObject3DTree(ch.group);
        for (const id of ch.propIds) unregisterProp(id);
        floraChunks.delete(key);
        changed = true;
      }
    }

    // Stream active 5x5 chunk ring around player!
    for (let dz = -FLORA_ACTIVE_RADIUS; dz <= FLORA_ACTIVE_RADIUS; dz++) {
      for (let dx = -FLORA_ACTIVE_RADIUS; dx <= FLORA_ACTIVE_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (!floraChunks.has(key)) {
          floraChunks.set(key, buildFloraChunk(cx, cz));
          changed = true;
        }
      }
    }

    if (changed) {
      if (stageClearing || sightlineCorridor) applyStageClearingVisibility();
      else foliageVersion++;
    }
  };

  const recenterSlidingWorldAround = (wx: number, wz: number, force = false) => {
    const snapStep = 8;
    const targetX = Math.round(wx / snapStep) * snapStep;
    const targetZ = Math.round(wz / snapStep) * snapStep;
    if (!force && Math.hypot(targetX - terrainOriginX, targetZ - terrainOriginZ) < 16) {
      return;
    }
    terrainOriginX = targetX;
    terrainOriginZ = targetZ;
    terrainMesh.position.set(terrainOriginX, 0, terrainOriginZ);
    horizonMesh.position.set(terrainOriginX, 0, terrainOriginZ);
    waterMesh.position.set(terrainOriginX, WATER_LEVEL_3D, terrainOriginZ);
    surfaceAccum.setCenter(terrainOriginX, terrainOriginZ);
    rebuildTerrainVertices();
    rebuildHorizonVertices();
  };

  const lastHeroPos = new THREE.Vector3(0, 1.5, 14);

  let extFogColor: THREE.Color | null = null;
  let extSkyColor: THREE.Color | null = null;
  let extSunColor: THREE.Color | null = null;
  let extSunDir: THREE.Vector3 | null = null;
  let extDaylightFactor: number | null = null;
  let extGroundLightScale: number | null = null;

  const syncExternalAtmosphere: CombatLabController['syncExternalAtmosphere'] = (a) => {
    if (!extFogColor) extFogColor = new THREE.Color();
    if (!extSkyColor) extSkyColor = new THREE.Color();
    if (!extSunColor) extSunColor = new THREE.Color();
    extFogColor.copy(a.fogColor);
    extSkyColor.copy(a.skyColor);
    extSunColor.copy(a.sunColor);
    if (a.sunDir) {
      if (!extSunDir) extSunDir = new THREE.Vector3();
      extSunDir.copy(a.sunDir).normalize();
    }
    extDaylightFactor = a.daylightFactor;
    extGroundLightScale = a.groundLightScale ?? null;
  };

  const syncTerrainUniforms = (timeSec: number) => {
    const w = getWeatherCtx();
    const atm = getWeatherAtmosphereProfile(
      env.weather,
      env.weather === 'rain' || env.weather === 'storm' || env.weather === 'snow' ? 'heavy' : 'moderate',
      env.tempC,
    );
    const skillAtm = skillAtmosphere.getSnapshot();
    const effSnow = Math.min(1, Math.max(w.snowCover, skillAtm.snowCoverBoost));
    const effWet = Math.min(1, Math.max(w.wetness, skillAtm.wetnessBoost));
    const effHeat = Math.min(1, Math.max(w.heatDry, skillAtm.heatDryBoost));
    const effHail = Math.min(1, Math.max(atm.hailSpecks, skillAtm.hailSpecksBoost));
    const baseLight =
      extGroundLightScale !== null
        ? extGroundLightScale
        : env.timeMode === 'night'
          ? 0.56
          : env.timeMode === 'dusk'
            ? 0.84
            : atm.groundLightScale;
    const effLight = Math.max(0.36, Math.min(1.22, baseLight * skillAtm.sunIntensityMult + skillAtm.skyFlashBoost * 0.42));

    const fx = lastHeroPos.x;
    const fz = lastHeroPos.z;
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainGeoUniforms3D(
        terrainMat,
        false,
        effSnow,
        {
          wetness: effWet,
          lightScale: effLight,
          hailSpecks: effHail,
          heatDry: effHeat,
          timeSec,
        },
        fx,
        fz,
      );
      if (terrainMat.uniforms.uFogColor?.value instanceof THREE.Color) {
        if (extFogColor) {
          tmpFogMix.copy(extFogColor);
        } else {
          tmpFogMix.setHex(env.timeMode === 'night' ? 0x1d2b44 : env.timeMode === 'dusk' ? 0xd89c78 : 0xb9d8d2);
          if (skillAtm.fogTintStrength > 0.01) {
            tmpFogMix.lerp(tmpFogTint.setHex(skillAtm.fogTintHex), skillAtm.fogTintStrength);
          }
          if (skillAtm.skyFlashBoost > 0.02) {
            tmpFogMix.lerp(tmpFogTint.setHex(skillAtm.skyFlashHex), Math.min(0.65, skillAtm.skyFlashBoost * 0.55));
          }
        }
        tmpFogMix.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
        terrainMat.uniforms.uFogColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
      }
      if (extSunDir && terrainMat.uniforms.uSunDir?.value instanceof THREE.Vector3) {
        terrainMat.uniforms.uSunDir.value.copy(extSunDir);
      }
      destruction.syncSurfaceMapAround(fx, fz, false, getBaseTerrainHeightAt);
      syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
    } else {
      destruction.syncSurfaceMapAround(fx, fz, false, getBaseTerrainHeightAt);
    }
    if ('uniforms' in waterMat && waterMat.uniforms) {
      if (waterMat.uniforms.uTime) waterMat.uniforms.uTime.value = timeSec;
      if (extFogColor && waterMat.uniforms.uFogColor?.value instanceof THREE.Color) {
        extFogColor.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
        waterMat.uniforms.uFogColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
      }
      if (extSkyColor && waterMat.uniforms.uSkyColor?.value instanceof THREE.Color) {
        extSkyColor.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
        waterMat.uniforms.uSkyColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
      }
      if (extSunColor && waterMat.uniforms.uSunColor?.value instanceof THREE.Color) {
        extSunColor.getRGB(tmpFogSrgb, THREE.SRGBColorSpace);
        waterMat.uniforms.uSunColor.value.setRGB(tmpFogSrgb.r, tmpFogSrgb.g, tmpFogSrgb.b);
      }
      if (extSunDir && waterMat.uniforms.uSunDir?.value instanceof THREE.Vector3) {
        waterMat.uniforms.uSunDir.value.copy(extSunDir);
      }
      if (extDaylightFactor !== null && waterMat.uniforms.uDaylight) {
        waterMat.uniforms.uDaylight.value = extDaylightFactor;
      }
      if (waterMat.uniforms.uWindChop) {
        waterMat.uniforms.uWindChop.value = Math.min(1.0, 0.25 + (atm.windStretch ?? 0) * 0.5 + skillAtm.waterChopBoost * 0.75);
      }
      if (waterMat.uniforms.uRainRipples) {
        const baseRip = env.weather === 'rain' ? 0.85 : env.weather === 'storm' ? 1.0 : env.weather === 'hail' ? 0.65 : 0;
        waterMat.uniforms.uRainRipples.value = Math.min(1.0, Math.max(baseRip, skillAtm.wetnessBoost * 0.9));
      }
    }
  };

  const clearDynamicWorldProps = () => {
    for (const ch of floraChunks.values()) {
      propGroup.remove(ch.group);
      disposeObject3DTree(ch.group);
    }
    floraChunks.clear();
    propGroup.clear();
    props.clear();
    propSpatialGrid.clear();
    propBlastRecoils.length = 0;
    lastFloraChunkX = Number.NaN;
    lastFloraChunkZ = Number.NaN;

    for (const a of zoneAuras) {
      root.remove(a);
      disposeOrganicAreaField3D(a);
    }
    zoneAuras.length = 0;
    for (const t of targets) {
      root.remove(t.sprite);
      root.remove(t.shadow);
      root.remove(t.aura);
      (t.sprite.material as THREE.Material).dispose();
      disposeDynamicSpriteShadowMesh(t.shadow);
      disposeOrganicAreaField3D(t.aura);
    }
    targets.length = 0;
    targetById.clear();
    for (const npc of arenaNpcs) {
      root.remove(npc.sprite);
      root.remove(npc.shadow);
      (npc.sprite.material as THREE.Material).dispose();
      disposeDynamicSpriteShadowMesh(npc.shadow);
    }
    arenaNpcs.length = 0;
    for (const b of arenaBalls) {
      root.remove(b.mesh);
      root.remove(b.shadow);
      (b.mesh.material as THREE.Material).dispose();
    }
    arenaBalls.length = 0;
  };

  const buildProceduralWorldFromSeed = (
    seed: { ox: number; oz: number },
    biomeChoice: CombatLabBiomeChoice,
    notifyRegenerated: boolean,
  ) => {
    currentSeed = seed;
    preferredBiomeChoice = biomeChoice;
    pendingWorldImpacts.length = 0;
    destruction.resetAll();
    particles.clearAll();
    skillVfx.clearAll();
    skillConstructs.clearAll();
    skillAtmosphere.clearAll();
    terrainTunnels.clearAll();
    surfaceAccum.clearAll();
    cameraShakeAmp = 0;
    cameraFovPunch = 0;
    vfxCamPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0 };
    compAnim.motion = null;
    compAnim.rootTimer = 0;
    clearDynamicWorldProps();

    const isDefaultSeed = seed.ox === DEFAULT_COMBAT_LAB_SEED.ox && seed.oz === DEFAULT_COMBAT_LAB_SEED.oz;
    setRogueWildernessSeed3D({
      ox: seed.ox,
      oz: seed.oz,
      preferredBiome: biomeChoice === 'auto' ? (isDefaultSeed ? 'verdant_forest' : undefined) : biomeChoice,
    });
    rogueWorld = getActiveRogueWorldMap3D();

    const scenic = rogueWorld
      ? findScenicArenaCenter(rogueWorld)
      : { centerX: 0, centerZ: 0, deckX: 0, deckZ: 14, deckY: 1.4, relief: 0 };
    spawnCenterX = scenic.centerX;
    spawnCenterZ = scenic.centerZ;
    deckX = scenic.deckX;
    deckZ = scenic.deckZ;
    deckY = scenic.deckY;

    const geoAtCenter = rogueWorld ? sampleRogueGeography3D(rogueWorld, spawnCenterX, spawnCenterZ, true) : null;
    activeBiome = biomeChoice !== 'auto' ? biomeChoice : (geoAtCenter?.gameBiome ?? 'verdant_forest');
    worldSeedLabel = `#${Math.abs((seed.ox * 31 + seed.oz * 17) | 0) % 10000}`;
    worldBiomeLabel = geoAtCenter ? (PHYSICAL_BIOME_ZH[geoAtCenter.physicalBiome] ?? '随机荒野') : '随机荒野';

    if (hasDom) {
      const nextTerrainMat = createSculptedTerrainMaterial(activeBiome, getBiomeTextures(activeBiome), 128);
      terrainMat.dispose();
      terrainMat = nextTerrainMat;
      terrainMesh.material = terrainMat;
      horizonMesh.material = terrainMat;
      terrainTunnels.setTerrainMaterial(terrainMat);

      const nextWaterMat = createPixelWaterMaterial(activeBiome);
      waterMat.dispose();
      waterMat = nextWaterMat;
      waterMesh.material = waterMat;
    }

    deckGroup.position.set(deckX, deckY, deckZ);
    recenterSlidingWorldAround(deckX, deckZ, true);
    ensureFloraChunksAround(deckX, deckZ, true);

    // Discover real landmark combat zones from the streamed props & topography near spawn!
    const findDryNear = (tx: number, tz: number): { x: number; z: number } => {
      if (sampleWorldBaseHeight(rogueWorld, tx, tz) > WATER_LEVEL_3D + 0.35 && !isOnProtectedDeck(tx, tz)) {
        return { x: tx, z: tz };
      }
      for (let r = 3; r <= 20; r += 3) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const x = tx + Math.cos(a) * r;
          const z = tz + Math.sin(a) * r;
          if (!isOnProtectedDeck(x, z) && sampleWorldBaseHeight(rogueWorld, x, z) > WATER_LEVEL_3D + 0.35) {
            return { x, z };
          }
        }
      }
      return { x: spawnCenterX, z: spawnCenterZ };
    };

    zoneCenter = findDryNear(deckX, deckZ - 12);

    const nearbyTrees: { x: number; z: number }[] = [];
    const nearbyRocks: { x: number; z: number }[] = [];
    for (const pr of props.values()) {
      if (Math.hypot(pr.x - deckX, pr.z - deckZ) > 52) continue;
      if (pr.kind === 'tree') nearbyTrees.push({ x: pr.x, z: pr.z });
      else if (pr.kind === 'rock') nearbyRocks.push({ x: pr.x, z: pr.z });
    }

    if (nearbyTrees.length > 0) {
      let bestT = nearbyTrees[0];
      let bestCnt = -1;
      for (const tp of nearbyTrees) {
        let cnt = 0;
        for (const o of nearbyTrees) if (Math.hypot(o.x - tp.x, o.z - tp.z) < 16) cnt++;
        if (cnt > bestCnt) {
          bestCnt = cnt;
          bestT = tp;
        }
      }
      zoneForest = bestT;
    } else {
      zoneForest = findDryNear(spawnCenterX - 14, spawnCenterZ - 14);
    }

    if (nearbyRocks.length > 0) {
      let bestR = nearbyRocks[0];
      let bestCnt = -1;
      for (const rp of nearbyRocks) {
        let cnt = 0;
        for (const o of nearbyRocks) if (Math.hypot(o.x - rp.x, o.z - rp.z) < 16) cnt++;
        if (cnt > bestCnt) {
          bestCnt = cnt;
          bestR = rp;
        }
      }
      zoneQuarry = bestR;
    } else {
      zoneQuarry = findDryNear(spawnCenterX - 18, spawnCenterZ - 4);
    }

    let lowX = spawnCenterX + 16;
    let lowZ = spawnCenterZ - 4;
    let lowH = Infinity;
    let highX = spawnCenterX + 12;
    let highZ = spawnCenterZ - 22;
    let highH = -Infinity;
    for (let gz = -48; gz <= 48; gz += 6) {
      for (let gx = -48; gx <= 48; gx += 6) {
        const wx = spawnCenterX + gx;
        const wz = spawnCenterZ + gz;
        if (isOnProtectedDeck(wx, wz)) continue;
        const h = sampleWorldBaseHeight(rogueWorld, wx, wz);
        if (h >= WATER_LEVEL_3D + 0.15 && h < lowH) {
          lowH = h;
          lowX = wx;
          lowZ = wz;
        }
        if (h > highH && sampleSlope(wx, wz) < 0.85) {
          highH = h;
          highX = wx;
          highZ = wz;
        }
      }
    }
    zoneWaterEdge = { x: lowX, z: lowZ };
    zoneRidge = { x: highX, z: highZ };

    const auraSpecs: [{ x: number; z: number }, number, number][] = [
      [zoneForest, 5.2, 0x69db7c],
      [zoneQuarry, 4.8, 0xffa94d],
      [zoneWaterEdge, 4.8, 0x4dabf7],
    ];
    for (const [pt, rad, hex] of auraSpecs) {
      const a = createOrganicAreaField3D({
        x: pt.x,
        y: getTerrainHeightAt(pt.x, pt.z),
        z: pt.z,
        radius: rad,
        colorHex: hex,
        veilOpacity: 0.22,
        particleCount: 22,
      });
      a.userData.noGround = true;
      tagSceneCategory3D(a, 'vfx');
      root.add(a);
      zoneAuras.push(a);
    }

    const targetSpecs: [string, string, { x: number; z: number }, number, number, number?][] = [
      ['卡比兽（中央坡地）', '143', zoneCenter, 340, 0xffd43b, 0],
      ['比雕（空中飞行目标）', '18', findDryNear(zoneCenter.x + 5.2, zoneCenter.z - 2.4), 220, 0x74c0fc, 4.8],
      ['走路草（密林坡地）', '43', findDryNear(zoneForest.x + 2, zoneForest.z + 2), 180, 0x69db7c, 0],
      ['隆隆岩（乱石岩崖）', '76', findDryNear(zoneQuarry.x + 2, zoneQuarry.z + 2), 260, 0xffa94d, 0],
      ['可达鸭（低洼水岸）', '54', zoneWaterEdge, 200, 0x4dabf7, 0],
      ['班基拉斯（山脊高地）', '248', zoneRidge, 380, 0xda77f2, 0],
    ];

    targetSpecs.forEach(([name, dexId, pt, maxHp, auraHex, flyAlt = 0], idx) => {
      const pmdSheet = hasDom ? getPmd8DirSheet(dexId, `/sprites/pokemon/${dexId}.png`, false) : undefined;
      const tex = hasDom
        ? (pmdSheet ? pmdSheet.rows[0][0] : new THREE.TextureLoader().load(`/sprites/pokemon/${dexId}.png`))
        : null;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: false,
        alphaTest: 0.35,
        depthWrite: true,
        side: THREE.DoubleSide,
      });
      const sp = new THREE.Mesh(targetGeo, mat);
      sp.scale.set(2.35, 2.35, 1);
      sp.position.set(pt.x, getTerrainHeightAt(pt.x, pt.z) + flyAlt, pt.z);
      sp.rotation.order = 'YXZ';
      sp.userData.noGround = true;
      sp.userData.combatTargetIndex = idx;
      tagSceneCategory3D(sp, 'characters');
      root.add(sp);

      const tShadow = createDynamicSpriteShadowMesh(mat);
      tShadow.userData.noGround = true;
      tagSceneCategory3D(tShadow, 'characters');
      root.add(tShadow);

      const aura = createOrganicAreaField3D({
        x: pt.x,
        y: getTerrainHeightAt(pt.x, pt.z),
        z: pt.z,
        radius: 1.55,
        colorHex: auraHex,
        veilOpacity: 0.25,
        particleCount: 14,
        pointScale: 0.85,
      });
      aura.userData.noGround = true;
      tagSceneCategory3D(aura, 'vfx');
      root.add(aura);

      const targetObj: PracticeTarget = {
        id: 900 + idx,
        name,
        dexId,
        x: pt.x,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        airY: 0,
        tumbleTilt: 0,
        stunTimer: 0,
        prevX: pt.x,
        prevZ: pt.z,
        faceX: 0,
        faceZ: 1,
        animTime: 0,
        homeX: pt.x,
        homeZ: pt.z,
        hp: maxHp,
        maxHp,
        radius: 1.1,
        flyAlt,
        hitFlash: 0,
        hitstopTimer: 0,
        respawnTimer: 0,
        sprite: sp,
        shadow: tShadow,
        aura,
        pmdSheet,
      };
      targets.push(targetObj);
      targetById.set(targetObj.id, targetObj);
    });
    root.userData.combatTargetMeshes = targets.map((t) => t.sprite);

    // Spawn 2 friendly bystander NPCs strictly inside the target arena (>= 11m away from player spawn deck!)
    const findArenaNpcSpot = (tx: number, tz: number): { x: number; z: number } => {
      const candidate = findDryNear(tx, tz);
      if (Math.hypot(candidate.x - deckX, candidate.z - deckZ) >= 11.0) return candidate;
      return findDryNear(zoneCenter.x + (tx >= zoneCenter.x ? 6.4 : -6.4), zoneCenter.z - 4.2);
    };
    const npcSpecs: readonly [string, string, { x: number; z: number }][] = [
      ['露营少年 NPC', '/sprites/people/camper.png', findArenaNpcSpot(zoneCenter.x - 5.6, zoneCenter.z - 1.2)],
      ['精英训练家 NPC', '/sprites/people/cooltrainer_f.png', findArenaNpcSpot(zoneCenter.x + 5.8, zoneCenter.z - 1.4)],
    ];
    for (const [npcName, spriteUrl, pt] of npcSpecs) {
      if (Math.hypot(pt.x - deckX, pt.z - deckZ) < 10.0) continue;
      const tex = hasDom ? new THREE.TextureLoader().load(spriteUrl) : null;
      if (tex) {
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      const nMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: false,
        alphaTest: 0.35,
        depthWrite: true,
        side: THREE.DoubleSide,
      });
      const nSp = new THREE.Mesh(targetGeo, nMat);
      nSp.scale.set(1.9, 1.9, 1);
      nSp.position.set(pt.x, getTerrainHeightAt(pt.x, pt.z), pt.z);
      nSp.rotation.order = 'YXZ';
      nSp.userData.noGround = true;
      tagSceneCategory3D(nSp, 'characters');
      root.add(nSp);
      const nShadow = createDynamicSpriteShadowMesh(nMat);
      nShadow.userData.noGround = true;
      tagSceneCategory3D(nShadow, 'characters');
      root.add(nShadow);
      arenaNpcs.push({
        name: npcName,
        x: pt.x,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        airY: 0,
        tumbleTilt: 0,
        stunTimer: 0,
        homeX: pt.x,
        homeZ: pt.z,
        radius: 0.72,
        sprite: nSp,
        shadow: nShadow,
      });
    }

    // Spawn 6 lightweight bouncy pixel-art physics spheres around the clearing to showcase blast/push/vortex forces!
    const ballPalette = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xda77f2, 0xff922b];
    for (let bi = 0; bi < ballPalette.length; bi++) {
      const ang = (bi / ballPalette.length) * Math.PI * 2 + 0.35;
      const dist = 3.2 + (bi % 2) * 1.9;
      const pt = findDryNear(zoneCenter.x + Math.cos(ang) * dist, zoneCenter.z + Math.sin(ang) * dist);
      const rad = 0.42 + (bi % 3) * 0.06;
      const bMat = new THREE.MeshLambertMaterial({ color: ballPalette[bi], flatShading: true });
      const bMesh = new THREE.Mesh(ballGeo, bMat);
      bMesh.scale.setScalar(rad);
      const gy = getTerrainHeightAt(pt.x, pt.z);
      bMesh.position.set(pt.x, gy + rad, pt.z);
      bMesh.userData.noGround = true;
      tagSceneCategory3D(bMesh, 'vfx');
      root.add(bMesh);
      const bSh = new THREE.Mesh(ballShadowGeo, ballShadowMat);
      bSh.scale.setScalar(rad * 1.1);
      bSh.position.set(pt.x, gy + 0.04, pt.z);
      bSh.userData.noGround = true;
      root.add(bSh);
      arenaBalls.push({
        x: pt.x,
        y: gy + rad,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        homeX: pt.x,
        homeZ: pt.z,
        radius: rad,
        mesh: bMesh,
        shadow: bSh,
      });
    }

    activeFocusPos = { x: zoneCenter.x, z: zoneCenter.z };
    const spawnOrigin = getSpawnOrigin();
    lastHeroPos.set(spawnOrigin[0], spawnOrigin[1], spawnOrigin[2]);
    companionSprite.position.set(deckX + 2.0, getTerrainHeightAt(deckX + 2.0, deckZ - 0.6), deckZ - 0.6);
    compAnim.prevX = deckX + 2.0;
    compAnim.prevZ = deckZ - 0.6;
    compAnim.castTimer = 0;
    compAnim.rootTimer = 0;
    compAnim.motion = null;

    foliageVersion++;
    terrainVersion++;
    if (practiceActorsHidden) {
      deckGroup.visible = false;
      for (const a of zoneAuras) a.visible = false;
      for (const t of targets) {
        t.sprite.visible = false;
        t.shadow.visible = false;
        t.aura.visible = false;
      }
      for (const npc of arenaNpcs) {
        npc.sprite.visible = false;
        npc.shadow.visible = false;
      }
      for (const b of arenaBalls) {
        b.mesh.visible = false;
        b.shadow.visible = false;
      }
    }
    if (stageClearing || sightlineCorridor) {
      applyStageClearingVisibility();
    }
    syncTerrainUniforms(typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);

    if (notifyRegenerated) {
      const t = getTelemetry();
      lastLog = `🎲 已生成无限随机地形 ${worldSeedLabel}（${worldBiomeLabel} · 高差 ${scenic.relief.toFixed(1)}m · 周边 ${t.totalTrees}棵树 / ${t.totalRocks}块岩石）！`;
      opts?.onBanner?.(lastLog);
      opts?.onWorldRegenerated?.(
        spawnOrigin,
        getWaypoints(),
        `无限随机地形 ${worldSeedLabel} · ${worldBiomeLabel}（高差 ${scenic.relief.toFixed(1)}m）`,
      );
    }
    emitTelemetry();
  };

  const getSpawnOrigin = (): readonly [number, number, number] => [deckX, deckY + 0.2, deckZ];

  const getDeckCenter = () => ({ x: deckX, z: deckZ });

  const getWaypoints = (): readonly (readonly [string, number, number, number])[] => [
    ['营地高台（保护区）', deckX, deckY + 0.2, deckZ],
    ['中央战场', zoneCenter.x, getTerrainHeightAt(zoneCenter.x, zoneCenter.z) + 0.2, zoneCenter.z],
    ['密林坡地（纵火/火龙卷）', zoneForest.x, getTerrainHeightAt(zoneForest.x, zoneForest.z) + 0.2, zoneForest.z],
    ['乱石岩崖（冰脆/碎岩）', zoneQuarry.x, getTerrainHeightAt(zoneQuarry.x, zoneQuarry.z) + 0.2, zoneQuarry.z],
    ['低洼水岸（地震渗水）', zoneWaterEdge.x, getTerrainHeightAt(zoneWaterEdge.x, zoneWaterEdge.z) + 0.2, zoneWaterEdge.z],
    ['山脊峰顶（高地视野）', zoneRidge.x, getTerrainHeightAt(zoneRidge.x, zoneRidge.z) + 0.2, zoneRidge.z],
  ];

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
    const skillAtm = skillAtmosphere.getSnapshot();
    return {
      craters: destruction.getCraterCount() + terrainTunnels.getTunnelCount(),
      stamps: destruction.getStampCount(),
      intactTrees,
      totalTrees,
      intactRocks,
      totalRocks,
      activeParticles: particles.getActiveCount(),
      settledDebris: particles.getSettledDebrisCount(),
      activeOrbs: skillVfx.getActiveOrbCount(),
      maxOrbBudget,
      orbDecayRate: Math.max(skillVfx.getCurrentDecayRate(), particles.getCurrentDecayRate()),
      weatherLabel: skillAtm.labelZh ?? WEATHER_LABEL_ZH[env.weather] ?? env.weather,
      tempC: env.tempC + skillAtm.tempDeltaC,
      recoverySpeed: env.recoverySpeed,
      scaleMultiplier,
      worldSeed: { ox: currentSeed.ox, oz: currentSeed.oz },
      worldSeedLabel,
      worldBiomeLabel,
      lastLog,
    };
  };

  const emitTelemetry = () => {
    opts?.onTelemetry?.(getTelemetry());
  };

  const pickBestAimPoint = (explicit?: { x: number; y?: number; z: number }): { x: number; y?: number; z: number; target?: PracticeTarget } => {
    if (explicit) {
      let hitTarget: PracticeTarget | undefined;
      for (const t of targets) {
        if (t.hp <= 0) continue;
        const ty = getWalkableHeightAt(t.x, t.z) + (t.flyAlt ?? 0) + 0.9;
        const hd = Math.hypot(t.x - explicit.x, t.z - explicit.z);
        const vd = explicit.y !== undefined ? Math.abs(ty - explicit.y) : 0;
        if (hd <= t.radius + 1.15 && vd <= 2.2) {
          hitTarget = t;
          break;
        }
      }
      return { ...explicit, target: hitTarget };
    }
    let bestT: PracticeTarget | undefined;
    let bestD = Infinity;
    for (const t of targets) {
      if (t.hp <= 0) continue;
      const d = Math.hypot(t.x - lastHeroPos.x, t.z - lastHeroPos.z);
      if (d < bestD && d < 26) {
        bestD = d;
        bestT = t;
      }
    }
    if (bestT && bestD < 24) {
      const ty = getWalkableHeightAt(bestT.x, bestT.z) + (bestT.flyAlt ?? 0) + 0.9;
      return { x: bestT.x, y: ty, z: bestT.z, target: bestT };
    }
    return { x: lastHeroPos.x, z: lastHeroPos.z - 9 };
  };

  let practiceActorsHidden = false;
  let companionHidden = false;
  let stageClearing: { x: number; z: number; r: number } | null = null;
  let sightlineCorridor: CameraSightlineCorridor | null = null;

  const applyStageClearingVisibility = () => {
    let anyChanged = false;
    for (const ch of floraChunks.values()) {
      for (const child of ch.group.children) {
        // Keep tiny ankle-high wildflowers visible so meadows feel lush; clear tall trees, boulders & bushes!
        if (child.userData.floraKind === 'flower') continue;

        let shouldClear = false;
        if (stageClearing) {
          const d = Math.hypot(child.position.x - stageClearing.x, child.position.z - stageClearing.z);
          if (d < stageClearing.r) shouldClear = true;
        }
        if (!shouldClear && sightlineCorridor) {
          if (isPointInSightlineClearance(child.position.x, child.position.z, sightlineCorridor)) {
            shouldClear = true;
          }
        }

        if (shouldClear) {
          if (child.visible) {
            child.visible = false;
            child.userData.clearedForStage = true;
            anyChanged = true;
          }
        } else if (child.userData.clearedForStage) {
          child.visible = true;
          child.userData.clearedForStage = false;
          anyChanged = true;
        }
      }
    }
    if (anyChanged) foliageVersion++;
  };

  const setStageClearing: CombatLabController['setStageClearing'] = (center, radius = 11.5) => {
    stageClearing = center ? { x: center.x, z: center.z, r: radius } : null;
    applyStageClearingVisibility();
  };

  const setCameraSightlineClearance: CombatLabController['setCameraSightlineClearance'] = (corridor) => {
    if (!corridor && !sightlineCorridor) return;
    if (
      corridor &&
      sightlineCorridor &&
      Math.abs(corridor.camX - sightlineCorridor.camX) < 0.25 &&
      Math.abs(corridor.camZ - sightlineCorridor.camZ) < 0.25 &&
      Math.abs(corridor.lookX - sightlineCorridor.lookX) < 0.25 &&
      Math.abs(corridor.lookZ - sightlineCorridor.lookZ) < 0.25 &&
      (corridor.lensRadius ?? 6.8) === (sightlineCorridor.lensRadius ?? 6.8) &&
      (corridor.corridorRadius ?? 5.2) === (sightlineCorridor.corridorRadius ?? 5.2)
    ) {
      return;
    }
    sightlineCorridor = corridor ? { ...corridor } : null;
    applyStageClearingVisibility();
  };

  const findBestHillsideTarget: CombatLabController['findBestHillsideTarget'] = (originX, originZ) => {
    const baseH = getTerrainHeightAt(originX, originZ);
    let bestAngle = -Math.PI * 0.5;
    let bestRise = -Infinity;
    let bestDist = 15;
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      let maxR = -Infinity;
      let maxD = 15;
      for (let d = 5; d <= 26; d += 2.2) {
        const h = getTerrainHeightAt(originX + Math.cos(ang) * d, originZ + Math.sin(ang) * d);
        if (h - baseH > maxR) {
          maxR = h - baseH;
          maxD = d;
        }
      }
      if (maxR > bestRise) {
        bestRise = maxR;
        bestAngle = ang;
        bestDist = Math.max(12, Math.min(18, maxD));
      }
    }
    const dirX = Math.cos(bestAngle);
    const dirZ = Math.sin(bestAngle);
    const tx = originX + dirX * bestDist;
    const tz = originZ + dirZ * bestDist;
    return {
      x: tx,
      y: getTerrainHeightAt(tx, tz) + 1.2,
      z: tz,
      rise: bestRise,
      dirX,
      dirZ,
    };
  };

  const setCompanionHidden: CombatLabController['setCompanionHidden'] = (hidden) => {
    companionHidden = hidden;
    companionSprite.visible = !hidden;
    companionShadow.visible = !hidden;
  };

  const setPracticeActorsHidden = (hidden: boolean) => {
    const changed = practiceActorsHidden !== hidden;
    practiceActorsHidden = hidden;
    deckGroup.visible = !hidden;
    for (const a of zoneAuras) a.visible = !hidden;
    for (const t of targets) {
      t.sprite.visible = !hidden && t.hp > 0;
      t.shadow.visible = !hidden && t.hp > 0;
      t.aura.visible = !hidden && t.hp > 0;
    }
    for (const npc of arenaNpcs) {
      npc.sprite.visible = !hidden;
      npc.shadow.visible = !hidden;
    }
    for (const b of arenaBalls) {
      b.mesh.visible = !hidden;
      b.shadow.visible = !hidden;
    }
    if (changed) terrainVersion++;
  };

  const castRealSkill: CombatLabController['castRealSkill'] = (skillId, explicitAim, chargeMult = 1.0, castOpts) => {
    const skill: SurvivorSkillMeta = SURVIVOR_SKILLS[skillId] ?? SURVIVOR_SKILLS.earthquake;
    const skillType: PokemonType18 = skill.pokemonType;
    const rawAim = pickBestAimPoint(explicitAim);
    const hasCustomCaster = Boolean(castOpts?.fromPos || castOpts?.getCasterPos);
    const fromX = castOpts?.fromPos ? castOpts.fromPos.x : companionSprite.position.x;
    const fromY = castOpts?.fromPos
      ? (castOpts.fromPos.y ?? getTerrainHeightAt(castOpts.fromPos.x, castOpts.fromPos.z) + 0.65)
      : companionSprite.position.y + 0.65;
    const fromZ = castOpts?.fromPos ? castOpts.fromPos.z : companionSprite.position.z;
    const wCtx = getWeatherCtx();

    const isPureStatus = skill.damageClass === 'status' || (skill.rawPower <= 0 && skill.category === 'support');
    const movePower = isPureStatus ? 0 : (skill.rawPower > 0 ? skill.rawPower : Math.round(skill.powerMult * 62));
    const rawPower = isPureStatus ? 0 : Math.max(38, Math.min(115, Math.round(movePower * 0.84)));
    const heavy =
      !isPureStatus &&
      (movePower >= 85 ||
        skill.behavior === 'quake_ring' ||
        skill.behavior === 'meteor_drop' ||
        skill.behavior === 'beam_pierce' ||
        skill.behavior === 'nova_ring');
    const clampedCharge = Math.max(0.1, Number.isFinite(chargeMult) ? chargeMult * effectConfig.chargeMultiplier : 1.0);
    const combinedBoost = Math.max(0.1, effectConfig.scaleMultiplier * clampedCharge);
    const tier = resolveSkillScaleTier3D(skill.id, skillType);
    const baseAreaMult = heavy ? 1.16 : 1.0;
    const vfxAreaMult = Math.max(0.25, baseAreaMult * tier.rangeMult * combinedBoost);

    // Cave-aware height sampling: when Pikachu is INSIDE a carved tunnel, aim & land AT CAVE LEVEL — NEVER snap to the mountaintop roof overhead!
    const casterInCave = terrainTunnels.isActorInsideTunnel(fromX, fromZ, companionSprite.position.y);
    const trajHeightSampler = casterInCave
      ? (wx: number, wz: number) => terrainTunnels.sampleWalkableFloor(wx, wz, companionSprite.position.y) ?? companionSprite.position.y
      : getTerrainHeightAt;

    // Authoritative fixed attack range for directional beams/streams/waves/melee, preserving true 3D aerial elevation!
    const traj = resolveSkillCastTrajectory3D({
      skillId: skill.id,
      skillType,
      fromX,
      fromY,
      fromZ,
      aimX: rawAim.x,
      aimY: rawAim.y,
      aimZ: rawAim.z,
      scaleBoost: combinedBoost,
      getTerrainHeight: trajHeightSampler,
    });
    activeFocusPos = { x: traj.endX, z: traj.endZ };

    const casterMotion = resolveMoveCasterMotion3D(skill);
    const styleProf = resolveMoveStyleProfile3D(skill);
    const isWeaponSlamLeap = styleProf.subStyle === 'anvil_slam' || styleProf.subStyle === 'timber_smash';
    if (!castOpts?.skipCompanionMotion && !hasCustomCaster) {
      // Turn companion Pikachu to face the cast direction with crisp main-game cast anticipation lunge & squash-stretch!
      // Melee/Dash/Leap/Spin moves physically propel Pikachu straight into the target instead of standing frozen!
      compAnim.faceX = traj.dirX;
      compAnim.faceZ = traj.dirZ;
      compAnim.castDirX = traj.dirX;
      compAnim.castDirZ = traj.dirZ;
      compAnim.castTimer = 0.44;
      if (casterMotion !== 'none') {
        const mDx = traj.endX - fromX;
        const mDz = traj.endZ - fromZ;
        const mDist = Math.hypot(mDx, mDz);
        const clampedDist = Math.min(18.0, Math.max(2.2, mDist));
        const nx = mDist > 1e-4 ? mDx / mDist : traj.dirX;
        const nz = mDist > 1e-4 ? mDz / mDist : traj.dirZ;
        const reachDist =
          casterMotion === 'melee_rush'
            ? Math.max(1.2, clampedDist - 1.25)
            : isWeaponSlamLeap
              ? Math.max(1.15, clampedDist - 1.55)
              : casterMotion === 'dash_through'
                ? clampedDist + 1.35
                : clampedDist;
        const dur =
          casterMotion === 'leap_slam'
            ? 0.92
            : casterMotion === 'dash_through'
              ? 0.78
              : casterMotion === 'spin_roll'
                ? 0.84
                : 0.86;
        compAnim.motion = {
          kind: casterMotion,
          age: 0,
          duration: dur,
          startX: compAnim.prevX,
          startZ: compAnim.prevZ,
          targetX: compAnim.prevX + nx * reachDist,
          targetZ: compAnim.prevZ + nz * reachDist,
          peakY: casterMotion === 'leap_slam' ? Math.min(5.2, 3.2 + clampedDist * 0.14) : casterMotion === 'dash_through' ? 0.65 : 0.42,
          spinDir: Math.random() < 0.5 ? -1 : 1,
          trailAcc: 0,
          accentHex: skill.hex ?? 0xffe066,
        };
        compAnim.rootTimer = Math.max(compAnim.rootTimer, dur);
      } else {
        const rootSec = getSkillCastRootDurationSec3D(skill.id, skillType);
        compAnim.rootTimer = Math.max(compAnim.rootTimer, rootSec);
      }
    }

    // Trigger authentic skill-driven atmospheric weather transformation (scaled or silenced by `effectConfig.weatherIntensity`!)
    if (effectConfig.weatherIntensity > 0.01) {
      skillAtmosphere.triggerFromSkill({
        skillId: skill.id,
        skillType,
        rawPower: Math.round(rawPower * effectConfig.weatherIntensity),
        x: traj.endX,
        y: traj.endY,
        z: traj.endZ,
        dirX: traj.dirX,
        dirZ: traj.dirZ,
        scaleBoost: combinedBoost * effectConfig.weatherIntensity,
      });
    }

    const sampleLiveCasterPos = (out: THREE.Vector3): boolean => {
      if (castOpts?.getCasterPos) return castOpts.getCasterPos(out);
      if (castOpts?.fromPos) {
        out.set(fromX, fromY, fromZ);
        return true;
      }
      out.set(companionSprite.position.x, companionSprite.position.y + 0.65, companionSprite.position.z);
      return true;
    };
    const pwrLabel = skill.rawPower > 0 ? `威力${skill.rawPower}` : skill.tag;
    const makeImpactCtx = () => ({
      worldDestruction: destruction,
      physicalParticles: particles,
      surfaceAccumulation: surfaceAccum,
      terrainTunnels,
      destructibleProps: props,
      syncDestructiblePropVisual: syncPropVisual,
      refreshTerrainVerticesLocal: rebuildTerrainVertices,
      invalidateSplatTerrain: () => {
        terrainVersion++;
      },
      isInsideAnyTownPlaza: isOnProtectedDeck,
      getTerrainHeight: getTerrainHeightAt,
      getBaseTerrainHeight: getBaseTerrainHeightAt,
      getUrbanProtection: (wx: number, wz: number) => (isOnProtectedDeck(wx, wz) ? 1.0 : 0.0),
      clearHeightCache: () => {},
      weather: wCtx,
      biome: activeBiome,
      snowCover: wCtx.snowCover,
    });
    const syncDestructionGpuNow = () => {
      destruction.syncSurfaceMapAround(lastHeroPos.x, lastHeroPos.z, true, getBaseTerrainHeightAt);
      if (terrainMat instanceof THREE.ShaderMaterial) {
        syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
        syncTerrainTunnelUniforms3D(terrainMat, terrainTunnels.getPortalUniformPayload(lastHeroPos));
      }
    };

    let executeTerrainImpactRef: ((overrideHit?: { x: number; y: number; z: number; dirX: number; dirZ: number }) => void) | null = null;
    const lockedTarget = rawAim.target;
    const getLiveTargetPos = lockedTarget
      ? (out: THREE.Vector3): boolean => {
          if (lockedTarget.hp <= 0) return false;
          out.set(
            lockedTarget.x,
            lockedTarget.sprite.position.y + 0.9,
            lockedTarget.z,
          );
          return true;
        }
      : undefined;
    // For electric lightning strikes in Combat Lab, chain smoothly across up to 3 nearby targets (including aerial Pidgeot!)
    const labChainTargets =
      skillType === 'electric'
        ? targets
            .filter(
              (t) =>
                t.hp > 0 &&
                t !== lockedTarget &&
                Math.hypot(t.x - traj.endX, t.z - traj.endZ) > 1.2 &&
                Math.hypot(t.x - traj.endX, t.z - traj.endZ) <= 15.5,
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - traj.endX, a.z - traj.endZ) -
                Math.hypot(b.x - traj.endX, b.z - traj.endZ),
            )
            .slice(0, Math.min(3, Math.max(1, Math.round(combinedBoost * 1.5))))
            .map((t) => new THREE.Vector3(t.x, t.sprite.position.y + 0.9, t.z))
        : undefined;
    const vfxArchetype = skillVfx.castMoveVfx({
      skill,
      from: new THREE.Vector3(fromX, fromY, fromZ),
      to: new THREE.Vector3(traj.endX, traj.endY, traj.endZ),
      heavy,
      areaMult: vfxAreaMult,
      entityCountMult: effectConfig.entityCountMultiplier,
      entityDensityMult: effectConfig.entityDensityMultiplier,
      entitySizeMult: effectConfig.entitySizeMultiplier,
      biome: activeBiome,
      getCasterPos: sampleLiveCasterPos,
      getTargetPos: getLiveTargetPos,
      chainTargets: labChainTargets,
      getSurfaceHeight: trajHeightSampler,
      onSubImpact: (hit) => {
        if (hit.isFinal) {
          executeTerrainImpactRef?.({ x: hit.x, y: hit.y, z: hit.z, dirX: hit.dirX, dirZ: hit.dirZ });
          return;
        }
        // Vanguard meteor touchdown: immediately carve a crisp smaller crater + instant scorch at THIS exact rock's spot!
        const meteorSizeScale = Math.max(0.4, Math.min(2.6, effectConfig.entitySizeMultiplier));
        applySkillToWorldDestruction3D(makeImpactCtx(), {
          skillId: skill.id,
          skillType,
          fromX: hit.x - hit.dirX * 8,
          fromY: hit.y + 8,
          fromZ: hit.z - hit.dirZ * 8,
          targetX: hit.x,
          targetY: hit.y,
          targetZ: hit.z,
          rawPower: Math.max(48, Math.round(rawPower * 0.56)),
          areaMult: baseAreaMult * 0.56 * meteorSizeScale,
          chargeMult: combinedBoost * 0.85,
          heavyImpact: false,
          effectConfig,
        });
        syncDestructionGpuNow();
        emitTelemetry();
      },
    });
    if (hasDom) {
      sound.playSkillSfx({
        skillType,
        skillId: skill.id,
        behavior: skill.behavior,
        audioVariant: styleProf.audioVariant,
        subStyle: styleProf.subStyle,
        burstWaves: styleProf.burstWaves,
        heavy,
        durationSec: skillVfx.getLastCastDurationSec(),
        strength: combinedBoost,
      });
    }

    const castDistM = Math.hypot(traj.endX - fromX, traj.endZ - fromZ);
    const impactDelaySec = resolveSkillWorldImpactDelaySec3D({
      skillId: skill.id,
      skillType,
      behavior: skill.behavior,
      distM: castDistM,
    });
    lastLog = `[${skill.name} · ${skill.typeLabel} · ${pwrLabel}] 招式释放中…`;
    opts?.onBanner?.(lastLog);
    emitTelemetry();

    const executeTerrainImpact = (overrideHit?: { x: number; y: number; z: number; dirX: number; dirZ: number }) => {
      // Sync live caster position if caster moved during cast wind-up/charge-up!
      const liveSamp = new THREE.Vector3(fromX, fromY, fromZ);
      sampleLiveCasterPos(liveSamp);
      const liveFromX = liveSamp.x;
      const liveFromY = liveSamp.y;
      const liveFromZ = liveSamp.z;
      const translateTargetWithCaster = !overrideHit && (traj.mode === 'fixed_line' || traj.mode === 'fixed_melee');
      const impactFromX = overrideHit
        ? overrideHit.x - overrideHit.dirX * 10
        : translateTargetWithCaster
          ? liveFromX
          : fromX;
      const impactFromY = overrideHit ? overrideHit.y + 10 : translateTargetWithCaster ? liveFromY : fromY;
      const impactFromZ = overrideHit
        ? overrideHit.z - overrideHit.dirZ * 10
        : translateTargetWithCaster
          ? liveFromZ
          : fromZ;
      const isCasterZoneImpact =
        !overrideHit && (styleProf.anchorMode === 'caster_follow' || styleProf.anchorMode === 'caster_fixed');
      const impactEndX = overrideHit
        ? overrideHit.x
        : isCasterZoneImpact
          ? liveFromX
          : translateTargetWithCaster
            ? traj.endX + (liveFromX - fromX)
            : traj.endX;
      const impactEndZ = overrideHit
        ? overrideHit.z
        : isCasterZoneImpact
          ? liveFromZ
          : translateTargetWithCaster
            ? traj.endZ + (liveFromZ - fromZ)
            : traj.endZ;
      const liveInCave = terrainTunnels.isActorInsideTunnel(liveFromX, liveFromZ, companionSprite.position.y);
      const liveTargetY = overrideHit
        ? overrideHit.y
        : rawAim.y !== undefined
          ? traj.endY
          : traj.mode === 'fixed_line' || casterInCave || liveInCave
            ? traj.endY + (translateTargetWithCaster ? liveFromY - fromY : 0)
            : getTerrainHeightAt(impactEndX, impactEndZ) + 0.4;
      const impactRes = applySkillToWorldDestruction3D(
        makeImpactCtx(),
        {
          skillId: skill.id,
          skillType,
          fromX: impactFromX,
          fromY: impactFromY,
          fromZ: impactFromZ,
          targetX: impactEndX,
          targetY: liveTargetY,
          targetZ: impactEndZ,
          rawPower,
          areaMult: baseAreaMult,
          chargeMult: combinedBoost,
          heavyImpact: heavy,
          effectConfig,
        },
      );

      // Direct 3D full-path / full-envelope collision hit sweep against EVERY live PracticeTarget + physical knockback impulse on Pokémon, NPCs & small orbs!
      const impulseProf = resolveMoveImpactImpulse3D(skill);
      const impBoost = Math.min(2.4, Math.max(0.55, 0.7 + combinedBoost * 0.42));
      const impRadius = Math.max(3.5, impulseProf.radius * Math.min(2.1, 0.75 + combinedBoost * 0.35));
      const impStrength = impulseProf.strength * impBoost;
      const impLift = impulseProf.lift * Math.min(1.85, impBoost);
      let pushedOrbs = 0;
      let pushedNpcs = 0;

      // Physical blast wave whips nearby surviving trees & shudders boulders cleanly via spatial hash!
      if (!isPureStatus && rawPower >= 45) {
        triggerPropBlastRecoil(impactEndX, impactEndZ, impRadius, rawPower, traj.dirX, traj.dirZ);
      }

      if (impulseProf.mode !== 'none' && impulseProf.affectsOrbs) {
        pushedOrbs += particles.applyImpulse({
          x: impactEndX,
          y: liveTargetY,
          z: impactEndZ,
          radius: impRadius * 1.15,
          strength: impStrength * 1.1,
          lift: impLift,
          dirX: traj.dirX,
          dirZ: traj.dirZ,
          mode: impulseProf.mode,
        });
        for (const b of arenaBalls) {
          const bdx = b.x - impactEndX;
          const bdz = b.z - impactEndZ;
          const bd = Math.hypot(bdx, bdz);
          if (bd > impRadius * 1.18) continue;
          const falloff = Math.max(0.2, 1 - bd / (impRadius * 1.18));
          const rx = bd > 0.08 ? bdx / bd : traj.dirX;
          const rz = bd > 0.08 ? bdz / bd : traj.dirZ;
          if (impulseProf.mode === 'vortex_pull') {
            b.vx += (-rz * impStrength * 0.9 - rx * impStrength * 0.55) * falloff;
            b.vz += (rx * impStrength * 0.9 - rz * impStrength * 0.55) * falloff;
            b.vy = Math.max(b.vy, (impLift + 2.4) * falloff);
          } else if (impulseProf.mode === 'directional_push') {
            b.vx += (traj.dirX * 0.8 + rx * 0.3) * impStrength * 1.25 * falloff;
            b.vz += (traj.dirZ * 0.8 + rz * 0.3) * impStrength * 1.25 * falloff;
            b.vy = Math.max(b.vy, (impLift + 1.8) * falloff);
          } else {
            b.vx += rx * impStrength * 1.25 * falloff;
            b.vz += rz * impStrength * 1.25 * falloff;
            b.vy = Math.max(b.vy, (impLift + 2.6) * falloff);
          }
          pushedOrbs++;
        }
      }

      if (impulseProf.mode !== 'none' && impulseProf.affectsActors) {
        for (const npc of arenaNpcs) {
          const ndx = npc.x - impactEndX;
          const ndz = npc.z - impactEndZ;
          const nd = Math.hypot(ndx, ndz);
          if (nd > impRadius) continue;
          const falloff = Math.max(0.2, 1 - nd / impRadius);
          const rx = nd > 0.08 ? ndx / nd : traj.dirX;
          const rz = nd > 0.08 ? ndz / nd : traj.dirZ;
          const npcScale = 0.72;
          if (impulseProf.mode === 'vortex_pull') {
            npc.vx += (-rz * impStrength * 0.65 - rx * impStrength * 0.45) * falloff * npcScale;
            npc.vz += (rx * impStrength * 0.65 - rz * impStrength * 0.45) * falloff * npcScale;
            npc.vy = Math.max(npc.vy, impLift * 0.58 * falloff);
          } else if (impulseProf.mode === 'directional_push') {
            npc.vx += (traj.dirX * 0.82 + rx * 0.25) * impStrength * falloff * npcScale;
            npc.vz += (traj.dirZ * 0.82 + rz * 0.25) * impStrength * falloff * npcScale;
            npc.vy = Math.max(npc.vy, impLift * 0.55 * falloff);
          } else {
            npc.vx += rx * impStrength * falloff * npcScale;
            npc.vz += rz * impStrength * falloff * npcScale;
            npc.vy = Math.max(npc.vy, impLift * 0.65 * falloff);
          }
          npc.tumbleTilt = (rx >= 0 ? -1 : 1) * Math.min(0.45, 0.22 + falloff * 0.24);
          npc.stunTimer = Math.max(npc.stunTimer, 0.75);
          pushedNpcs++;
        }
      }

      let directTargetsHit = 0;
      const directDmg = isPureStatus ? 0 : Math.max(14, Math.round(rawPower * 0.42 * Math.min(1.65, 0.75 + combinedBoost * 0.25)));
      const vertReach = resolveSkillVerticalReach3D(skill.id, skillType, traj.hitWidthM);
      for (const t of targets) {
        if (isPureStatus || t.hp <= 0) continue;
        const ty = getWalkableHeightAt(t.x, t.z) + (t.flyAlt ?? 0);
        let hit = false;
        if (traj.mode === 'fixed_line') {
          const px = t.x - impactFromX;
          const pz = t.z - impactFromZ;
          const proj = px * traj.dirX + pz * traj.dirZ;
          if (proj >= 0.15 && proj <= traj.rangeM + t.radius) {
            const perp = Math.hypot(px - traj.dirX * proj, pz - traj.dirZ * proj);
            const rayT = Math.max(0, Math.min(1, proj / Math.max(0.25, traj.rangeM)));
            const rayY = impactFromY + (liveTargetY - impactFromY) * rayT;
            if (perp <= traj.hitWidthM + t.radius && Math.abs(rayY - (ty + 0.75)) <= 2.5) {
              hit = true;
            }
          }
        } else {
          const hDist = Math.hypot(t.x - impactEndX, t.z - impactEndZ);
          const aoeR = Math.max(traj.hitWidthM, impRadius, (heavy ? 4.2 : 3.0) * tier.rangeMult * combinedBoost);
          if (hDist <= aoeR + t.radius && Math.abs(ty - liveTargetY) <= vertReach) {
            hit = true;
          }
        }
        if (hit) {
          directTargetsHit++;
          t.hp = Math.max(0, t.hp - directDmg);
          t.hitFlash = 1.0;
          // Crisp 2-3 frame tactile impact hitstop on heavy direct hits before knockback launches!
          t.hitstopTimer = Math.max(t.hitstopTimer, rawPower >= 90 ? 0.055 : rawPower >= 60 ? 0.032 : 0);
          // Apply authentic velocity-based knockback + air launch + recoil tilt!
          const tdx = t.x - impactEndX;
          const tdz = t.z - impactEndZ;
          const td = Math.hypot(tdx, tdz);
          const rx = td > 0.12 ? tdx / td : traj.dirX;
          const rz = td > 0.12 ? tdz / td : traj.dirZ;
          const kbSpd = impulseProf.mode !== 'none' ? Math.max(4.2, impStrength * 0.92) : 4.5;
          const kbLift = impulseProf.mode !== 'none' ? Math.max(1.8, impLift * 0.72) : 2.0;
          if (impulseProf.mode === 'vortex_pull') {
            t.vx += (-rz * kbSpd * 0.75 - rx * kbSpd * 0.45);
            t.vz += (rx * kbSpd * 0.75 - rz * kbSpd * 0.45);
          } else if (impulseProf.mode === 'directional_push' || traj.mode === 'fixed_line') {
            t.vx += (traj.dirX * 0.85 + rx * 0.25) * kbSpd;
            t.vz += (traj.dirZ * 0.85 + rz * 0.25) * kbSpd;
          } else {
            t.vx += rx * kbSpd;
            t.vz += rz * kbSpd;
          }
          t.vy = Math.max(t.vy, kbLift);
          t.tumbleTilt = (rx >= 0 ? -1 : 1) * Math.min(0.46, 0.2 + kbSpd * 0.02);
          t.stunTimer = Math.max(t.stunTimer, 0.65);
          particles.spawnBurst({
            x: t.x,
            y: ty + 0.85,
            z: t.z,
            kind: PARTICLE_KIND.ENERGY,
            count: rawPower >= 90 ? 12 : 8,
            speedMin: 3.2,
            speedMax: 7.4,
            upBias: 2.2,
            radiusMin: 0.08,
            radiusMax: 0.15,
            lifeMin: 0.35,
            lifeMax: 0.75,
            palette: [0xffffff, skill.hex ?? 0xffe466, 0xffd43b],
          });
          if (t.hp <= 0) {
            t.sprite.visible = false;
            t.aura.visible = false;
            t.respawnTimer = 4.0;
          }
        }
      }

      const notes: string[] = [];
      if (styleProf.styleTagZh) {
        notes.push(`【${styleProf.styleTagZh}】`);
      }
      // Shatter existing fragile ice/stone barriers in blast area, then erupt any new sculpted colliding constructs!
      const shatteredConstructs = skillConstructs.applySkillDamage({
        x: impactEndX,
        z: impactEndZ,
        radius: Math.max(3.2, impRadius),
        damage: Math.max(30, rawPower * 0.65),
        skillType,
        dirX: traj.dirX,
        dirZ: traj.dirZ,
      });
      const spawnedConstructs = skillConstructs.spawnForSkill({
        skillId: skill.id,
        skillType,
        rawPower,
        fromX: impactFromX,
        fromZ: impactFromZ,
        targetX: impactEndX,
        targetZ: impactEndZ,
        scaleBoost: combinedBoost,
        entityCountMult: effectConfig.entityCountMultiplier,
        entityDensityMult: effectConfig.entityDensityMultiplier,
        entitySizeMult: effectConfig.entitySizeMultiplier,
        getGroundY: getWalkableHeightAt,
        isBlocked: isOnProtectedDeck,
      });
      if (spawnedConstructs > 0) {
        notes.push(`凝结 ${spawnedConstructs} 座可破坏${skillType === 'ice' ? '冰凌' : '石刺'}屏障`);
      }
      if (shatteredConstructs > 0) {
        notes.push(`击碎 ${shatteredConstructs} 座屏障`);
      }
      if (pushedOrbs > 0 || pushedNpcs > 0 || (directTargetsHit > 0 && impulseProf.mode !== 'none')) {
        const parts: string[] = [];
        if (directTargetsHit > 0) parts.push(`击退 ${directTargetsHit} 精灵`);
        if (pushedNpcs > 0) parts.push(`震退 ${pushedNpcs} NPC`);
        if (pushedOrbs > 0) parts.push(`吹飞 ${pushedOrbs} 颗圆球/粒子`);
        if (parts.length > 0) notes.push(`冲击波：${parts.join(' · ')}`);
      }
      if (traj.mode === 'fixed_line') {
        notes.push(`固定射程 ${traj.rangeM.toFixed(0)}m 穿透扫掠`);
      }
      if (directTargetsHit > 0) {
        notes.push(`命中 ${directTargetsHit} 个目标`);
      }
      if (skill.id === 'twister') {
        notes.push('召唤持续 5.5s 强吸力【龙卷风】（游走并吸引周围粒子与目标）');
      } else if (skill.id === 'fire_spin') {
        notes.push('展开持续 5.0s【火焰旋涡】持续吸卷灼烧与融雪');
      } else if (skill.id === 'magma_storm') {
        notes.push('展开持续 5.5s【熔岩风暴】烈焰旋涡持续轰击周围');
      } else if (skill.id === 'whirlpool') {
        notes.push('展开持续 5.0s【潮旋】漩涡持续牵引目标并汇聚积水');
      } else if (skill.id === 'sand_tomb') {
        notes.push('展开持续 5.2s【流沙深渊】持续向陷坑中心拖拽目标');
      } else if (skill.id === 'hurricane') {
        notes.push('释放持续 2.6s 固定方向【暴风】走廊（顺风吹飞粒子与目标）');
      } else if (skill.id === 'blizzard') {
        notes.push('降下持续 3.6s【暴风雪】风暴域');
      }
      if (impactRes.protectedBlocked) {
        notes.push('营地高台受安全区保护未塌陷');
      } else if (impactRes.tunnelCarved) {
        notes.push(
          impactRes.tunnelThroughHill
            ? `打穿 ${impactRes.tunnelLengthM.toFixed(1)}m 可通行【3D 穿山隧道】（可走进洞口穿山！）`
            : `轰出 ${impactRes.tunnelLengthM.toFixed(1)}m 深【3D 山体隧道】（可直接步入洞穴！）`,
        );
      } else if (impactRes.riftCarved) {
        notes.push(
          `撕裂 ${(impactRes.riftLengthM ?? 12).toFixed(1)}m 【3D 锯齿地裂峡谷】（板块错动落差 ${(impactRes.riftPlateStepM ?? 1.5).toFixed(1)}m + 翻翘地壳岩板）`,
        );
      } else if (impactRes.riftFilled) {
        notes.push('落石填埋【3D 地裂峡谷】并堆叠岩层');
      } else if (impactRes.hillsideCarved) {
        notes.push('沿技能方向切开【山坡断口与滑坡碎石】');
      } else if (impactRes.craterCarved && impactRes.deformationKind) {
        const formLabel = LANDFORM_KIND_LABEL_ZH[impactRes.deformationKind] ?? '地貌形变';
        notes.push(`触发【${formLabel}】`);
      }
      if (impactRes.trailLengthM >= 2.2) {
        notes.push(`留下 ${impactRes.trailLengthM.toFixed(1)}m 定向地表轨迹`);
      }
      if (impactRes.accumulatedKind === 'snow') {
        notes.push(impactRes.frozenWater ? '冻结积水并堆积【可走3D积雪坡】' : '堆积【可走3D积雪坡】（自动平摊）');
      } else if (impactRes.accumulatedKind === 'sand') {
        notes.push('铺开【可走3D流沙沙丘】（改变地貌 · 遇水化泥）');
      } else if (impactRes.accumulatedKind === 'mud') {
        notes.push('铺开【实体3D湿润泥浆塘】（坑内汇聚 · 遇火蒸干）');
      } else if (impactRes.accumulatedKind === 'water') {
        notes.push('汇聚【实体3D积水面】（平地浅水/坑内平面积水）');
      } else if (impactRes.accumulatedKind === 'sludge') {
        notes.push('倾泻【实体3D剧毒沼泽池】（坑内汇聚冒泡 · 可被火引爆/水冲散/妖精净化）');
      }
      if (impactRes.mudFromSand) notes.push('沙地遇水化为【泥泞沼泽】！');
      if (impactRes.driedMud) notes.push('烈焰烘干泥浆蒸腾白雾');
      if (impactRes.meltedSnow) notes.push('融化积雪化为水流与蒸汽');
      if (impactRes.sludgeIgnited) notes.push('引爆剧毒沼泽引发紫焰闪爆！');
      if (impactRes.sludgeCleared) notes.push(skill.pokemonType === 'fairy' ? '月华净化剧毒沼泽！' : '冲刷稀释剧毒沼泽');
      if ((impactRes.floraRevived ?? 0) > 0) notes.push(`催生复原 ${impactRes.floraRevived} 处林木植被`);
      if (impactRes.treesIgnited > 0) notes.push(`引燃 ${impactRes.treesIgnited} 棵树木`);
      if (impactRes.treesExtinguished > 0) notes.push('浇灭火焰冒出蒸汽');
      if (impactRes.grabbedDebris > 0) notes.push(`抓取 ${impactRes.grabbedDebris} 颗地面碎屑发射`);
      if (impactRes.bouldersShattered > 0 && hasDom) {
        sound.playShatterSfx('stone', Math.min(1.4, 0.9 + impactRes.bouldersShattered * 0.18));
      }
      if (impactRes.propsDestroyed > 0) notes.push(`摧毁 ${impactRes.propsDestroyed} 处障碍（碰撞已解除）`);
      if (Math.abs(combinedBoost - 1.0) > 0.08) {
        notes.push(`范围倍率 ${combinedBoost.toFixed(1)}×`);
      }
      if (impactRes.sampleResistNote) {
        notes.push(impactRes.sampleResistNote);
      } else if (impactRes.propsDamaged === 0 && notes.length === 0) {
        notes.push(`释放 ${impactRes.spawnedParticles} 颗真实粒子`);
      }

      lastLog = `[${skill.name} · ${skill.typeLabel} · ${pwrLabel}] ${notes.join(' · ')}`;
      syncDestructionGpuNow();
      opts?.onBanner?.(lastLog);
      emitTelemetry();
    };
    executeTerrainImpactRef = executeTerrainImpact;

    // `draco_meteor` drives EVERY rock's exact terrain impact frame directly via `onSubImpact`!
    if (vfxArchetype !== 'draco_meteor') {
      if (impactDelaySec <= 0.01) {
        executeTerrainImpact();
      } else {
        pendingWorldImpacts.push({ remainSec: impactDelaySec, run: executeTerrainImpact });
      }
    }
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
    if (comboId === 'tunnel_bore') {
      // Automatically aim Flash Cannon at the tallest genuine rising hillside around the player to carve a true mountain tunnel!
      const baseH = getTerrainHeightAt(companionSprite.position.x, companionSprite.position.z);
      let bestAngle = -Math.PI * 0.5;
      let bestRise = -Infinity;
      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        let maxR = -Infinity;
        for (let d = 4; d <= 26; d += 2.2) {
          const h = getTerrainHeightAt(
            companionSprite.position.x + Math.cos(ang) * d,
            companionSprite.position.z + Math.sin(ang) * d,
          );
          if (h - baseH > maxR) maxR = h - baseH;
        }
        if (maxR > bestRise) {
          bestRise = maxR;
          bestAngle = ang;
        }
      }
      const aimPt = {
        x: companionSprite.position.x + Math.cos(bestAngle) * 16,
        z: companionSprite.position.z + Math.sin(bestAngle) * 16,
      };
      castRealSkill('flash_cannon', aimPt, Math.max(1.2, scaleMultiplier));
      lastLog = '🔦⛰️ 穿山隧道演示：向迎面山体发射【加农光炮】，轰开与山体岩层一体的可通行 3D 隧道！';
    } else if (comboId === 'fire_tornado') {
      castRealSkill('flamethrower', zoneForest);
      scheduleDemoStep(320, () => castRealSkill('twister', zoneForest));
      lastLog = '🌪️🔥 连招演示：密林坡地先放「喷射火焰」→「龙卷风」持续 4.5s 吸卷火焰涌现【火龙卷】！';
    } else if (comboId === 'steam_burst') {
      castRealSkill('hydro_pump', zoneCenter);
      scheduleDemoStep(260, () => castRealSkill('flamethrower', zoneCenter));
      lastLog = '💨 连招演示：「水炮」冲刷浸湿目标 →「喷射火焰」对撞水粒子触发【蒸汽爆裂】！';
    } else if (comboId === 'frost_shatter') {
      castRealSkill('ice_beam', zoneQuarry);
      scheduleDemoStep(480, () => castRealSkill('close_combat', zoneQuarry));
      lastLog = '❄️🥊 动态抗性演示：「急冻光线」冻脆岩崖巨石 →「近身战」触发 ×1.55 脆化粉碎！';
    } else if (comboId === 'wet_shock') {
      castRealSkill('hydro_pump', zoneWaterEdge);
      scheduleDemoStep(320, () => castRealSkill('thunderbolt', zoneWaterEdge));
      lastLog = '💧⚡ 连招演示：低洼水岸「水炮」浸湿 →「十万伏特」沿水粒子触发【感电连锁】！';
    } else if (comboId === 'quake_water') {
      castRealSkill('earthquake', zoneWaterEdge);
      scheduleDemoStep(440, () => castRealSkill('earthquake', zoneWaterEdge));
      lastLog = '⛰️🌊 地貌演示：低洼水岸连环【地震】，随机板块起伏叠加 + 锯齿断层引水入沟！';
    }
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const rerollWorld: CombatLabController['rerollWorld'] = (nextBiome, explicitSeed) => {
    const targetBiome = nextBiome ?? preferredBiomeChoice;
    const nextSeed = explicitSeed ?? {
      ox: ((currentSeed.ox + 613 + Math.floor(Math.random() * 4800)) % 9973) - 4986,
      oz: ((currentSeed.oz - 491 + Math.floor(Math.random() * 4800)) % 9973) - 4986,
    };
    buildProceduralWorldFromSeed(nextSeed, targetBiome, true);
  };

  const fastForwardRecovery = (seconds = 60) => {
    const wCtx = getWeatherCtx();
    const recRes = destruction.tickRecovery(seconds, wCtx, env.recoverySpeed);
    surfaceAccum.tick(seconds, typeof performance !== 'undefined' ? performance.now() * 0.001 : 0, wCtx, env.recoverySpeed);
    const voxelHealed = terrainTunnels.tickRecovery(seconds, wCtx, env.recoverySpeed);
    if (recRes.terrainChanged) rebuildTerrainVertices();
    if (voxelHealed) terrainVersion++;
    for (const id of recRes.propsChanged) syncPropVisual(id);
    for (const p of props.values()) syncPropVisual(p.id);
    destruction.syncSurfaceMapAround(lastHeroPos.x, lastHeroPos.z, true, getBaseTerrainHeightAt);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainDestructionUniforms3D(terrainMat, destruction.surfaceMapTex, destruction.surfaceMapBounds);
      syncTerrainTunnelUniforms3D(terrainMat, terrainTunnels.getPortalUniformPayload(lastHeroPos));
    }
    lastLog =
      env.recoverySpeed === 'permanent'
        ? '当前为【永久保留】模式，切换为缓慢/标准/快速即可观察自然恢复！'
        : `⏩ 已快进 +${seconds} 秒（当前天气：${WEATHER_LABEL_ZH[env.weather]} ${env.tempC}°C），裂谷/焦土/积雪/积水/幼苗已按气象自然愈合！`;
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const resetArena = () => {
    pendingWorldImpacts.length = 0;
    destruction.resetAll();
    particles.clearAll();
    skillVfx.clearAll();
    skillConstructs.clearAll();
    skillAtmosphere.clearAll();
    terrainTunnels.clearAll();
    surfaceAccum.clearAll();
    cameraShakeAmp = 0;
    cameraFovPunch = 0;
    vfxCamPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0 };
    compAnim.motion = null;
    compAnim.rootTimer = 0;
    rebuildTerrainVertices();
    terrainVersion++;
    for (const p of props.values()) syncPropVisual(p.id);
    for (const t of targets) {
      t.x = t.homeX;
      t.z = t.homeZ;
      t.vx = 0;
      t.vy = 0;
      t.vz = 0;
      t.airY = 0;
      t.tumbleTilt = 0;
      t.stunTimer = 0;
      t.hp = t.maxHp;
      t.respawnTimer = 0;
      t.sprite.visible = !practiceActorsHidden;
      t.aura.visible = !practiceActorsHidden;
      t.shadow.visible = !practiceActorsHidden;
      t.sprite.position.set(t.homeX, getTerrainHeightAt(t.homeX, t.homeZ), t.homeZ);
    }
    for (const npc of arenaNpcs) {
      npc.x = npc.homeX;
      npc.z = npc.homeZ;
      npc.vx = 0;
      npc.vy = 0;
      npc.vz = 0;
      npc.airY = 0;
      npc.tumbleTilt = 0;
      npc.stunTimer = 0;
      npc.sprite.position.set(npc.homeX, getTerrainHeightAt(npc.homeX, npc.homeZ), npc.homeZ);
    }
    for (const b of arenaBalls) {
      b.x = b.homeX;
      b.z = b.homeZ;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.y = getTerrainHeightAt(b.homeX, b.homeZ) + b.radius;
      b.mesh.position.set(b.x, b.y, b.z);
    }
    syncTerrainUniforms(typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainTunnelUniforms3D(terrainMat, terrainTunnels.getPortalUniformPayload(lastHeroPos));
    }
    lastLog = `🌿 已复原无限随机地形 ${worldSeedLabel}（${worldBiomeLabel}）的原始地貌、树木与巨石！`;
    opts?.onBanner?.(lastLog);
    emitTelemetry();
  };

  const setRecoverySpeed = (speed: WorldDestructionRecoverySpeed) => {
    env.recoverySpeed = speed;
    emitTelemetry();
  };

  const setScaleMultiplier = (mult: number) => {
    const clean = Number.isFinite(mult) ? Math.max(0.1, Math.round(mult * 100) / 100) : 1.0;
    scaleMultiplier = clean;
    effectConfig = { ...effectConfig, scaleMultiplier: clean };
    emitTelemetry();
  };

  const getScaleMultiplier = () => effectConfig.scaleMultiplier;

  const setEffectConfig = (patch: Partial<SkillEffectIntensityConfig3D>) => {
    const cleanMin = (v: number, lo: number) => (Number.isFinite(v) ? Math.max(lo, Math.round(v * 100) / 100) : lo);
    effectConfig = {
      terrainIntensity:
        patch.terrainIntensity !== undefined ? cleanMin(patch.terrainIntensity, 0) : effectConfig.terrainIntensity,
      scaleMultiplier:
        patch.scaleMultiplier !== undefined ? cleanMin(patch.scaleMultiplier, 0.1) : effectConfig.scaleMultiplier,
      particleIntensity:
        patch.particleIntensity !== undefined ? cleanMin(patch.particleIntensity, 0) : effectConfig.particleIntensity,
      weatherIntensity:
        patch.weatherIntensity !== undefined ? cleanMin(patch.weatherIntensity, 0) : effectConfig.weatherIntensity,
      propDamageMultiplier:
        patch.propDamageMultiplier !== undefined
          ? cleanMin(patch.propDamageMultiplier, 0)
          : effectConfig.propDamageMultiplier,
      chargeMultiplier:
        patch.chargeMultiplier !== undefined ? cleanMin(patch.chargeMultiplier, 0.1) : effectConfig.chargeMultiplier,
      entityCountMultiplier:
        patch.entityCountMultiplier !== undefined
          ? cleanMin(patch.entityCountMultiplier, 0.1)
          : effectConfig.entityCountMultiplier,
      entityDensityMultiplier:
        patch.entityDensityMultiplier !== undefined
          ? cleanMin(patch.entityDensityMultiplier, 0.2)
          : effectConfig.entityDensityMultiplier,
      entitySizeMultiplier:
        patch.entitySizeMultiplier !== undefined
          ? cleanMin(patch.entitySizeMultiplier, 0.2)
          : effectConfig.entitySizeMultiplier,
    };
    scaleMultiplier = effectConfig.scaleMultiplier;
    emitTelemetry();
  };

  const getEffectConfig = (): SkillEffectIntensityConfig3D => ({ ...effectConfig });

  const resetEffectConfig = () => {
    effectConfig = { ...DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D };
    scaleMultiplier = effectConfig.scaleMultiplier;
    emitTelemetry();
  };

  const setMaxOrbBudget = (limit: number) => {
    const clean = Number.isFinite(limit) ? Math.max(40, Math.min(2000, Math.round(limit))) : DEFAULT_MAX_VFX_ORBS;
    maxOrbBudget = clean;
    skillVfx.setMaxOrbBudget(clean);
    particles.setMaxParticles(Math.max(120, Math.min(7000, clean * 3)));
    emitTelemetry();
  };

  const getMaxOrbBudget = () => maxOrbBudget;

  const setEnvWeather = (weather: WeatherKind, tempC: number) => {
    env.weather = weather;
    env.tempC = tempC;
    syncTerrainUniforms(typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
    emitTelemetry();
  };

  const setTimeMode = (mode: 'day' | 'dusk' | 'night') => {
    env.timeMode = mode;
    syncTerrainUniforms(typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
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
    const skillAtm = skillAtmosphere.getSnapshot();
    const baseWind = env.weather === 'storm' ? 2.4 : env.weather === 'windy' ? 2.8 : 0.85;
    const baseLight =
      extGroundLightScale !== null
        ? extGroundLightScale
        : env.timeMode === 'night'
          ? 0.56
          : env.timeMode === 'dusk'
            ? 0.84
            : atm.groundLightScale;
    return {
      biome: activeBiome,
      destructionMap: destruction.surfaceMapTex,
      destructionBounds: destruction.surfaceMapBounds,
      terrainVersion,
      foliageVersion,
      snowCover: Math.min(1, Math.max(w.snowCover, skillAtm.snowCoverBoost)),
      windSway: Math.min(4.2, baseWind + skillAtm.windSwayBoost),
      groundLightScale: Math.max(0.38, Math.min(1.22, baseLight * skillAtm.sunIntensityMult + skillAtm.skyFlashBoost * 0.4)),
      // NO artificial box cutoff! Infinite Ink-Style grass & ground splats follow Red everywhere except the camp deck!
      isExcluded: (wx: number, wz: number) =>
        isOnProtectedDeck(wx, wz) || terrainTunnels.isInsideAnyTunnelOpenCut(wx, wz, 0.45),
    };
  };

  const resolveActorCollisions = (
    pos: { x: number; z: number },
    radius: number,
    y: number,
    bumpOpts?: { damageOnBump?: number; impactSpeed?: number },
  ): boolean => {
    // Query ONLY the 3x3 nearby 8m spatial-grid cells (~2-6 props instead of scanning all 250+ props!)
    nearbyPropsScratch.length = 0;
    const gcx = Math.floor(pos.x / PROP_GRID_CELL);
    const gcz = Math.floor(pos.z / PROP_GRID_CELL);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = propSpatialGrid.get(hashPropCell(gcx + dx, gcz + dz));
        if (bucket) {
          for (let i = 0; i < bucket.length; i++) nearbyPropsScratch.push(bucket[i]);
        }
      }
    }
    const hitProp =
      nearbyPropsScratch.length > 0 && resolveFloraPropCollisions3D(pos, radius, y, nearbyPropsScratch);
    const hitTunnelWall = terrainTunnels.resolveTunnelWallCollisions(pos, radius, y);
    const hitConstruct = skillConstructs.resolveCollisions(pos, radius, y, bumpOpts ?? { damageOnBump: 12 }).hit;
    return hitProp || hitTunnelWall || hitConstruct;
  };

  let burningEmitAcc = 0;
  let telemetryAcc = 0;
  let lastBiomeSampleX = Number.NaN;
  let lastBiomeSampleZ = Number.NaN;
  const compPosScratch = { x: 0, z: 0 };
  const compVisPosScratch = { x: 0, z: 0 };
  const testSlotScratch = { x: 0, z: 0 };
  const targetPosScratch = { x: 0, z: 0 };
  const enemyListScratch: ParticleEnemyTarget[] = [];
  const CANDIDATE_OFFSETS_TUNNEL: readonly [number, number][] = [
    [0.82, 0.55],
    [-0.82, 0.55],
    [0.0, 0.95],
    [0.0, -0.95],
  ];
  const CANDIDATE_OFFSETS_OPEN: readonly [number, number][] = [
    [2.1, -0.8],
    [-2.1, -0.8],
    [1.6, 1.45],
    [-1.6, 1.45],
    [0.0, 2.05],
    [0.0, -2.05],
  ];

  const tick: CombatLabController['tick'] = (dt, nowSec, heroPos, camera) => {
    GLOBAL_ORGANIC_AREA_TIME.value = nowSec;
    lastHeroPos.copy(heroPos);

    // Truly infinite sliding terrain clipmap, hollow horizon, snow/water grid & procedural forest chunks!
    recenterSlidingWorldAround(heroPos.x, heroPos.z, false);
    ensureFloraChunksAround(heroPos.x, heroPos.z, false);

    // Dynamically update live biome readout only when hero moves > 1.5m (zero wasted geography queries when idle!)
    if (rogueWorld) {
      const bdx = heroPos.x - lastBiomeSampleX;
      const bdz = heroPos.z - lastBiomeSampleZ;
      if (Number.isNaN(bdx) || bdx * bdx + bdz * bdz > 2.25) {
        lastBiomeSampleX = heroPos.x;
        lastBiomeSampleZ = heroPos.z;
        const g = sampleRogueGeography3D(rogueWorld, heroPos.x, heroPos.z, false);
        worldBiomeLabel = PHYSICAL_BIOME_ZH[g.physicalBiome] ?? worldBiomeLabel;
      }
    }

    // Camera-relative horizontal basis & billboard alignment (exact 1:1 parity with Main Game `arenaCombatTick3D.ts`!)
    camera.getWorldDirection(tmpCamFwd);
    const camHorizLen = Math.hypot(tmpCamFwd.x, tmpCamFwd.z);
    const camFwdX = camHorizLen > 1e-4 ? tmpCamFwd.x / camHorizLen : 0;
    const camFwdZ = camHorizLen > 1e-4 ? tmpCamFwd.z / camHorizLen : -1;
    tmpCamRight.set(-camFwdZ, 0, camFwdX);
    const camYaw = Math.atan2(-camFwdX, -camFwdZ);
    const camPitch = Math.asin(Math.max(-0.98, Math.min(0.98, tmpCamFwd.y)));
    const bbTiltX = camPitch * 0.45;

    // Follow Red smoothly with companion Pikachu using true 8-dir PMD animation, obstacle avoidance, physical dash/leap/melee motion & dynamic silhouette shadow!
    if (compAnim.rootTimer > 0) {
      compAnim.rootTimer = Math.max(0, compAnim.rootTimer - dt);
    }
    const activeMotion = compAnim.motion;
    const isRootedCasting = compAnim.rootTimer > 0 || activeMotion !== null;
    const heroInTunnel = terrainTunnels.isActorInsideTunnel(heroPos.x, heroPos.z, heroPos.y);
    const compHintY = heroInTunnel ? heroPos.y : companionSprite.position.y;
    const compPrevX = compAnim.prevX;
    const compPrevZ = compAnim.prevZ;
    const compPos = compPosScratch;
    compPos.x = compPrevX;
    compPos.z = compPrevZ;
    let motionAirY = 0;
    let motionRollZ = 0;
    let motionStretchX = 1.0;
    let motionStretchY = 1.0;

    if (activeMotion) {
      activeMotion.age += dt;
      const u = Math.min(1, activeMotion.age / Math.max(0.12, activeMotion.duration));
      let interp = 0;
      if (activeMotion.kind === 'dash_through') {
        if (u < 0.14) {
          // Anticipation crouch
          const c = u / 0.14;
          interp = -0.06 * Math.sin(c * Math.PI);
          motionStretchX = 1 + c * 0.22;
          motionStretchY = 1 - c * 0.2;
        } else if (u < 0.54) {
          // High-speed dash into & past target!
          const d = (u - 0.14) / 0.4;
          interp = 1 - Math.pow(1 - d, 2.6);
          motionAirY = Math.sin(d * Math.PI) * activeMotion.peakY;
          motionStretchX = 1.24;
          motionStretchY = 0.84;
          motionRollZ = -0.24 * activeMotion.spinDir;
          activeMotion.trailAcc += dt;
          if (activeMotion.trailAcc >= 0.032) {
            activeMotion.trailAcc = 0;
            particles.spawnBurst({
              x: compPos.x,
              y: getWalkableHeightAt(compPos.x, compPos.z, compHintY) + motionAirY + 0.55,
              z: compPos.z,
              kind: PARTICLE_KIND.ENERGY,
              count: 3,
              speedMin: 1.0,
              speedMax: 3.4,
              upBias: 0.9,
              radiusMin: 0.07,
              radiusMax: 0.13,
              lifeMin: 0.18,
              lifeMax: 0.36,
              palette: [0xffffff, activeMotion.accentHex, 0x74e8ff],
            });
          }
        } else if (u < 0.7) {
          interp = 1.0;
          motionStretchX = 1.08;
          motionStretchY = 0.94;
        } else {
          // Agile hop back to escort position
          const b = (u - 0.7) / 0.3;
          interp = 1 - (b * b * (3 - 2 * b));
          motionAirY = Math.sin(b * Math.PI) * 0.85;
        }
      } else if (activeMotion.kind === 'leap_slam') {
        if (u < 0.14) {
          const c = u / 0.14;
          interp = 0;
          motionStretchX = 1 + c * 0.26;
          motionStretchY = 1 - c * 0.24;
        } else if (u < 0.58) {
          // High vault over target -> rapid downward slam!
          const l = (u - 0.14) / 0.44;
          interp = l * l * (3 - 2 * l);
          motionAirY = Math.sin(Math.pow(l, 0.82) * Math.PI) * activeMotion.peakY;
          motionStretchX = l > 0.7 ? 0.84 : 0.92;
          motionStretchY = l > 0.7 ? 1.24 : 1.16;
        } else if (u < 0.74) {
          // Ground slam squash hold
          const s = (u - 0.58) / 0.16;
          interp = 1.0;
          motionStretchX = 1.32 - s * 0.28;
          motionStretchY = 0.72 + s * 0.26;
        } else {
          const b = (u - 0.74) / 0.26;
          interp = 1 - (b * b * (3 - 2 * b));
          motionAirY = Math.sin(b * Math.PI) * 1.1;
        }
      } else if (activeMotion.kind === 'spin_roll') {
        if (u < 0.62) {
          const r = u / 0.62;
          interp = Math.sin(r * Math.PI * 0.5);
          motionAirY = Math.sin(r * Math.PI) * 0.75;
          motionRollZ = r * Math.PI * 6 * activeMotion.spinDir;
          motionStretchX = 1.12;
          motionStretchY = 0.88;
        } else {
          const b = (u - 0.62) / 0.38;
          interp = 1 - (b * b * (3 - 2 * b));
          motionAirY = Math.sin(b * Math.PI) * 0.65;
          motionRollZ = (1 - b) * Math.PI * 2 * activeMotion.spinDir;
        }
      } else {
        // melee_rush: sprint right up to target, rapid flurry strikes, spring cleanly back!
        if (u < 0.32) {
          const a = u / 0.32;
          interp = 1 - Math.pow(1 - a, 2.2);
          motionAirY = Math.sin(a * Math.PI) * 0.45;
          motionStretchX = 1.14;
          motionStretchY = 0.92;
        } else if (u < 0.72) {
          const f = (u - 0.32) / 0.4;
          const jab = Math.sin(f * Math.PI * 4);
          interp = 1.0 + jab * 0.08;
          motionAirY = Math.abs(jab) * 0.28;
          motionStretchX = 1 + Math.abs(jab) * 0.18;
          motionStretchY = 1 - Math.abs(jab) * 0.12;
        } else {
          const b = (u - 0.72) / 0.28;
          interp = 1 - (b * b * (3 - 2 * b));
          motionAirY = Math.sin(b * Math.PI) * 0.65;
        }
      }
      compPos.x = activeMotion.startX + (activeMotion.targetX - activeMotion.startX) * interp;
      compPos.z = activeMotion.startZ + (activeMotion.targetZ - activeMotion.startZ) * interp;
      resolveActorCollisions(compPos, 0.58, compHintY);
      compAnim.faceX = compAnim.castDirX;
      compAnim.faceZ = compAnim.castDirZ;
      compAnim.animTime += dt * 2.4;
      if (u >= 1) {
        compAnim.motion = null;
      }
    } else if (!isRootedCasting) {
      // Smart obstacle-aware companion slot selection so Pikachu walks AROUND boulders/trees onto Red's clear side instead of clipping!
      const candidateOffsets = heroInTunnel ? CANDIDATE_OFFSETS_TUNNEL : CANDIDATE_OFFSETS_OPEN;
      let desiredX = heroPos.x + candidateOffsets[0][0];
      let desiredZ = heroPos.z + candidateOffsets[0][1];
      for (let oi = 0; oi < candidateOffsets.length; oi++) {
        testSlotScratch.x = heroPos.x + candidateOffsets[oi][0];
        testSlotScratch.z = heroPos.z + candidateOffsets[oi][1];
        const slotY = getWalkableHeightAt(testSlotScratch.x, testSlotScratch.z, compHintY);
        if (!resolveActorCollisions(testSlotScratch, 0.64, slotY)) {
          desiredX = testSlotScratch.x;
          desiredZ = testSlotScratch.z;
          break;
        }
      }
      compPos.x = compPrevX + (desiredX - compPrevX) * Math.min(1, dt * (heroInTunnel ? 7.5 : 5.2));
      compPos.z = compPrevZ + (desiredZ - compPrevZ) * Math.min(1, dt * (heroInTunnel ? 7.5 : 5.2));
      // Multi-pass solid collision against ALL boulders, tree trunks & tunnel walls (ZERO clipping into props!)
      for (let pass = 0; pass < 2; pass++) {
        resolveActorCollisions(compPos, 0.62, compHintY);
      }
      // Keep clean separation from Red so Pikachu never clips inside Red either
      const minHeroSep = heroInTunnel ? 0.68 : 1.05;
      const sepDx = compPos.x - heroPos.x;
      const sepDz = compPos.z - heroPos.z;
      const sepD = Math.hypot(sepDx, sepDz);
      if (sepD > 1e-4 && sepD < minHeroSep) {
        compPos.x = heroPos.x + (sepDx / sepD) * minHeroSep;
        compPos.z = heroPos.z + (sepDz / sepD) * minHeroSep;
        resolveActorCollisions(compPos, 0.62, compHintY);
      }
    } else {
      // Planted stance while channeling heavy move: stay locked in position facing the cast target!
      compAnim.faceX = compAnim.castDirX;
      compAnim.faceZ = compAnim.castDirZ;
      resolveActorCollisions(compPos, 0.6, compHintY);
    }

    const compMoveDx = compPos.x - compPrevX;
    const compMoveDz = compPos.z - compPrevZ;
    const compSpd = dt > 1e-4 ? Math.hypot(compMoveDx, compMoveDz) / dt : 0;
    const compWalking = !isRootedCasting && compSpd > 0.35;
    compAnim.prevX = compPos.x;
    compAnim.prevZ = compPos.z;
    if (compAnim.castTimer > 0) {
      compAnim.castTimer = Math.max(0, compAnim.castTimer - dt);
    }
    if (compWalking && compAnim.castTimer <= 0) {
      const inv = 1 / Math.max(1e-4, Math.hypot(compMoveDx, compMoveDz));
      compAnim.faceX = compMoveDx * inv;
      compAnim.faceZ = compMoveDz * inv;
    }
    if (compWalking || compAnim.castTimer > 0) {
      compAnim.animTime += dt * (compSpd > 1.2 || compAnim.castTimer > 0 ? 1.35 : 0.95);
    }

    let nextCompY = getWalkableHeightAt(compPos.x, compPos.z, compHintY);
    if (!isRootedCasting && heroInTunnel && Math.abs(nextCompY - heroPos.y) > 2.2) {
      const heroFloor = terrainTunnels.sampleWalkableFloor(heroPos.x, heroPos.z, heroPos.y);
      nextCompY = heroFloor ?? heroPos.y;
      compPos.x += (heroPos.x - compPos.x) * Math.min(1, dt * 8.0);
      compPos.z += (heroPos.z - compPos.z) * Math.min(1, dt * 8.0);
      resolveActorCollisions(compPos, 0.56, nextCompY);
      compAnim.prevX = compPos.x;
      compAnim.prevZ = compPos.z;
    }

    const castPhase = compAnim.castTimer > 0 ? 1 - compAnim.castTimer / 0.44 : 0;
    const castLungeEnv = compAnim.castTimer > 0 && !activeMotion ? Math.sin(castPhase * Math.PI) : 0;
    const lungeOffX = compAnim.castDirX * castLungeEnv * (isRootedCasting ? 0.22 : 0.42);
    const lungeOffZ = compAnim.castDirZ * castLungeEnv * (isRootedCasting ? 0.22 : 0.42);
    // Resolve cast-lunge visual position against solid props too so casting beside a rock NEVER clips Pikachu into it!
    const compVisPos = compVisPosScratch;
    compVisPos.x = compPos.x + lungeOffX;
    compVisPos.z = compPos.z + lungeOffZ;
    resolveActorCollisions(compVisPos, 0.58, nextCompY);
    const compStepBob = compWalking ? Math.abs(Math.sin(compAnim.animTime * 9.0)) * 0.14 : 0;
    const compCastJump = motionAirY + (isRootedCasting ? castLungeEnv * 0.12 : castLungeEnv * 0.24);
    const rootBracePulse = isRootedCasting && !activeMotion ? Math.sin(nowSec * 28) * 0.035 : 0;
    const compStretchX =
      activeMotion
        ? motionStretchX
        : compAnim.castTimer > 0
          ? 1 + Math.sin(castPhase * Math.PI * 2) * 0.12 + castLungeEnv * 0.06
          : 1.0 + rootBracePulse;
    const compStretchY =
      activeMotion
        ? motionStretchY
        : compAnim.castTimer > 0
          ? 1 - Math.sin(castPhase * Math.PI * 2) * 0.09 + castLungeEnv * 0.14
          : isRootedCasting
            ? 0.96 - rootBracePulse * 0.8
            : 1.0 + Math.sin(nowSec * 3.1) * 0.018;

    companionSprite.position.set(compVisPos.x, nextCompY + compStepBob + compCastJump + 0.02, compVisPos.z);
    companionSprite.rotation.set(bbTiltX, camYaw, motionRollZ, 'YXZ');
    companionSprite.scale.set(1.75 * compStretchX, 1.75 * compStretchY, 1);
    if (pikaSheet?.ready) {
      const relFwd = compAnim.faceX * camFwdX + compAnim.faceZ * camFwdZ;
      const relRight = compAnim.faceX * tmpCamRight.x + compAnim.faceZ * tmpCamRight.z;
      const dirIdx = pickPmdDirIndex(relFwd, relRight);
      const walkT = compWalking || compAnim.castTimer > 0 ? compAnim.animTime : 0;
      pikaMat.map = samplePmd8DirFrame(pikaSheet, dirIdx, walkT);
    }
    companionSprite.visible = !companionHidden;
    companionShadow.visible = !companionHidden;
    if (!companionHidden) {
      updateDynamicSpriteShadow3D(companionShadow, companionSprite, {
        worldX: compVisPos.x,
        worldY: nextCompY,
        worldZ: compVisPos.z,
        airHeight: compStepBob + compCastJump,
        indoor: heroInTunnel,
      });
    }

    enemyListScratch.length = 0;
    const enemyList = enemyListScratch;
    for (let ti = 0; ti < targets.length; ti++) {
      const t = targets[ti];
      if (t.hp <= 0) {
        t.shadow.visible = false;
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.x = t.homeX;
          t.z = t.homeZ;
          t.prevX = t.homeX;
          t.prevZ = t.homeZ;
          t.hp = t.maxHp;
          t.sprite.visible = true;
          t.shadow.visible = true;
          t.aura.visible = true;
        }
        continue;
      }
      // Step velocity-based knockback slide, parabolic air launch & ground bounce (paused briefly during tactile hitstop!)
      const inHitstop = t.hitstopTimer > 0;
      if (inHitstop) {
        t.hitstopTimer = Math.max(0, t.hitstopTimer - dt);
      }
      if (t.stunTimer > 0 && !inHitstop) t.stunTimer = Math.max(0, t.stunTimer - dt);
      if (!inHitstop && (Math.abs(t.vx) > 0.04 || Math.abs(t.vz) > 0.04 || t.airY > 0.01 || t.vy > 0.01)) {
        t.x += t.vx * dt;
        t.z += t.vz * dt;
        const drag = Math.exp(-(t.airY > 0.05 ? 2.1 : 6.2) * dt);
        t.vx *= drag;
        t.vz *= drag;
        t.airY += t.vy * dt;
        t.vy -= 20.5 * dt;
        if (t.airY <= 0) {
          t.airY = 0;
          if (t.vy < -3.6) {
            // Hard landing after knockback kicks up a realistic ground dust puff
            particles.spawnBurst({
              x: t.x,
              y: getWalkableHeightAt(t.x, t.z) + 0.12,
              z: t.z,
              kind: PARTICLE_KIND.STEAM,
              count: 5,
              speedMin: 0.8,
              speedMax: 2.4,
              upBias: 0.9,
              spread: 0.9,
              radiusMin: 0.1,
              radiusMax: 0.18,
              lifeMin: 0.55,
              lifeMax: 1.05,
              palette: [0xb9a892, 0x9e8f7b],
            });
          }
          if (t.vy < -2.4) {
            t.vy = -t.vy * 0.34;
          } else {
            t.vy = 0;
          }
        }
        // Keep knocked-back targets inside a 24m tether around their home zone
        const hox = t.x - t.homeX;
        const hoz = t.z - t.homeZ;
        const hod = Math.hypot(hox, hoz);
        if (hod > 24) {
          t.x = t.homeX + (hox / hod) * 24;
          t.z = t.homeZ + (hoz / hod) * 24;
          t.vx *= -0.25;
          t.vz *= -0.25;
        }
      } else if (t.stunTimer <= 0) {
        const rxHome = t.homeX - t.x;
        const rzHome = t.homeZ - t.z;
        const rdHome = Math.hypot(rxHome, rzHome);
        if (rdHome > 0.65) {
          const walkStep = Math.min(rdHome, 2.3 * dt);
          t.x += (rxHome / rdHome) * walkStep;
          t.z += (rzHome / rdHome) * walkStep;
        }
      }
      t.tumbleTilt *= Math.exp(-7.5 * dt);

      // Prevent practice Pokémon targets from ever clipping into boulders, tree trunks, tunnel walls, or sculpted ice/stone spires!
      // Bumping or getting knocked into fragile spires cracks & shatters them so enemies never get permanently stuck!
      const tPos = targetPosScratch;
      tPos.x = t.x;
      tPos.z = t.z;
      const preGy = getWalkableHeightAt(tPos.x, tPos.z);
      const tColR = Math.max(0.62, t.radius * 0.72);
      resolveActorCollisions(tPos, tColR, preGy, {
        damageOnBump: 16,
        impactSpeed: Math.hypot(t.vx, t.vz),
      });
      t.x = tPos.x;
      t.z = tPos.z;
      const gy = getWalkableHeightAt(t.x, t.z);
      const tMoveDx = t.x - t.prevX;
      const tMoveDz = t.z - t.prevZ;
      const tSpd = dt > 1e-4 ? Math.hypot(tMoveDx, tMoveDz) / dt : 0;
      const tMoving = tSpd > 0.35;
      t.prevX = t.x;
      t.prevZ = t.z;

      // Turn organically toward Red when idle, or face travel direction when displaced!
      const toHeroX = heroPos.x - t.x;
      const toHeroZ = heroPos.z - t.z;
      const toHeroD = Math.hypot(toHeroX, toHeroZ);
      if (toHeroD > 0.4) {
        t.faceX += (toHeroX / toHeroD - t.faceX) * Math.min(1, dt * 4.5);
        t.faceZ += (toHeroZ / toHeroD - t.faceZ) * Math.min(1, dt * 4.5);
      }
      if (tMoving || t.hitFlash > 0.15) {
        t.animTime += dt * 1.15;
      }
      const isAirTarget = (t.flyAlt ?? 0) > 0.25;
      const hoverLift = isAirTarget ? (t.flyAlt ?? 0) + Math.sin(nowSec * 3.4 + ti * 1.7) * 0.42 : 0;
      const tBob = !isAirTarget && tMoving && t.airY <= 0.02 ? Math.abs(Math.sin(t.animTime * 8.5)) * 0.14 : 0;
      const tRecoilY = t.airY + (t.hitFlash > 0 ? Math.sin(t.hitFlash * Math.PI) * 0.28 : 0);
      const tStretchX = t.hitFlash > 0 ? 1 + Math.sin(t.hitFlash * Math.PI) * 0.16 : 1.0;
      const tStretchY =
        t.hitFlash > 0
          ? 1 - Math.sin(t.hitFlash * Math.PI) * 0.12
          : 1.0 + Math.sin(nowSec * 2.4 + ti * 1.3) * 0.022;

      const hitstopJitterX = inHitstop ? Math.sin(nowSec * 145 + ti * 3.1) * 0.14 : 0;
      const hitstopJitterZ = inHitstop ? Math.cos(nowSec * 138 + ti * 2.3) * 0.14 : 0;
      t.sprite.position.set(t.x + hitstopJitterX, gy + hoverLift + tBob + tRecoilY + 0.02, t.z + hitstopJitterZ);
      t.sprite.rotation.set(bbTiltX, camYaw, t.tumbleTilt, 'YXZ');
      t.sprite.scale.set(2.35 * tStretchX, 2.35 * tStretchY, 1);
      t.aura.position.set(t.x, gy + 0.08, t.z);
      if (t.pmdSheet?.ready) {
        const relFwd = t.faceX * camFwdX + t.faceZ * camFwdZ;
        const relRight = t.faceX * tmpCamRight.x + t.faceZ * tmpCamRight.z;
        const dirIdx = pickPmdDirIndex(relFwd, relRight);
        const walkT = isAirTarget ? nowSec * 1.35 : tMoving || t.hitFlash > 0.15 ? t.animTime : 0;
        (t.sprite.material as THREE.MeshBasicMaterial).map = samplePmd8DirFrame(t.pmdSheet, dirIdx, walkT);
      }
      if (t.hitFlash > 0) {
        t.hitFlash = Math.max(0, t.hitFlash - dt * 4.5);
        (t.sprite.material as THREE.MeshBasicMaterial).color.setHex(
          inHitstop || t.hitFlash > 0.82 ? 0xfff3c4 : t.hitFlash > 0.2 ? 0xff7b7b : 0xffffff,
        );
      }
      t.shadow.visible = t.sprite.visible;
      updateDynamicSpriteShadow3D(t.shadow, t.sprite, {
        worldX: t.x,
        worldY: gy,
        worldZ: t.z,
        airHeight: hoverLift + tBob + tRecoilY,
        indoor: false,
      });
      enemyList.push({ id: t.id, x: t.x, y: gy + hoverLift, z: t.z, radius: t.radius });
    }

    // Step friendly bystander NPCs (shockwave push, stumble hop & calm walk-back!)
    for (let ni = 0; ni < arenaNpcs.length; ni++) {
      const npc = arenaNpcs[ni];
      if (npc.stunTimer > 0) npc.stunTimer = Math.max(0, npc.stunTimer - dt);
      const movingFast = Math.hypot(npc.vx, npc.vz) > 0.06 || npc.airY > 0.01 || npc.vy > 0.01;
      if (movingFast) {
        npc.x += npc.vx * dt;
        npc.z += npc.vz * dt;
        const drag = Math.exp(-(npc.airY > 0.04 ? 2.4 : 6.8) * dt);
        npc.vx *= drag;
        npc.vz *= drag;
        npc.airY += npc.vy * dt;
        npc.vy -= 21.0 * dt;
        if (npc.airY <= 0) {
          npc.airY = 0;
          npc.vy = npc.vy < -2.2 ? -npc.vy * 0.28 : 0;
        }
      } else if (npc.stunTimer <= 0) {
        const hx = npc.homeX - npc.x;
        const hz = npc.homeZ - npc.z;
        const hd = Math.hypot(hx, hz);
        if (hd > 0.45) {
          const step = Math.min(hd, 2.2 * dt);
          npc.x += (hx / hd) * step;
          npc.z += (hz / hd) * step;
        }
      }
      npc.tumbleTilt *= Math.exp(-8.0 * dt);
      const nPos = { x: npc.x, z: npc.z };
      const preNy = getWalkableHeightAt(nPos.x, nPos.z);
      resolveActorCollisions(nPos, npc.radius, preNy);
      npc.x = nPos.x;
      npc.z = nPos.z;
      const ny = getWalkableHeightAt(npc.x, npc.z);
      const nIdleBob = npc.airY <= 0.01 && Math.hypot(npc.homeX - npc.x, npc.homeZ - npc.z) > 0.5 ? Math.abs(Math.sin(nowSec * 9 + ni)) * 0.1 : 0;
      npc.sprite.position.set(npc.x, ny + npc.airY + nIdleBob + 0.02, npc.z);
      npc.sprite.rotation.set(bbTiltX, camYaw, npc.tumbleTilt, 'YXZ');
      updateDynamicSpriteShadow3D(npc.shadow, npc.sprite, {
        worldX: npc.x,
        worldY: ny,
        worldZ: npc.z,
        airHeight: npc.airY + nIdleBob,
        indoor: false,
      });
    }

    // Billboard lush understory bushes & wildflowers cleanly toward camera (matching main game arenaFloraStreamer3D!)
    for (const ch of floraChunks.values()) {
      for (let bi = 0; bi < ch.billboards.length; bi++) {
        ch.billboards[bi].rotation.set(bbTiltX * 0.65, camYaw, 0, 'YXZ');
      }
    }

    // Step bouncy small physics orbs (gravity, terrain slope rolling, elastic bounce, obstacle bounce & home return if blown far away!)
    for (let bi = 0; bi < arenaBalls.length; bi++) {
      const b = arenaBalls[bi];
      const gy = getWalkableHeightAt(b.x, b.z);
      const onGround = b.y <= gy + b.radius + 0.04;
      if (onGround) {
        // Sample terrain slope so balls roll downhill into freshly carved craters!
        const hpx = getWalkableHeightAt(b.x + 0.5, b.z);
        const hmx = getWalkableHeightAt(b.x - 0.5, b.z);
        const hpz = getWalkableHeightAt(b.x, b.z + 0.5);
        const hmz = getWalkableHeightAt(b.x, b.z - 0.5);
        b.vx += -(hpx - hmx) * 6.5 * dt;
        b.vz += -(hpz - hmz) * 6.5 * dt;
      }
      b.vy -= 19.5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const drag = Math.exp(-(onGround ? 1.85 : 0.45) * dt);
      b.vx *= drag;
      b.vz *= drag;

      const bPos = { x: b.x, z: b.z };
      if (resolveActorCollisions(bPos, b.radius, b.y, { damageOnBump: 8, impactSpeed: Math.hypot(b.vx, b.vz) })) {
        b.x = bPos.x;
        b.z = bPos.z;
        b.vx *= -0.55;
        b.vz *= -0.55;
      }
      const nextGy = getWalkableHeightAt(b.x, b.z);
      if (b.y < nextGy + b.radius) {
        b.y = nextGy + b.radius;
        if (b.vy < -1.8) {
          b.vy = -b.vy * 0.56;
        } else {
          b.vy = 0;
        }
      }
      // Keep balls within 32m of center so they stay fun to knock around
      const bDist = Math.hypot(b.x - b.homeX, b.z - b.homeZ);
      if (bDist > 32) {
        b.x = b.homeX;
        b.z = b.homeZ;
        b.y = getWalkableHeightAt(b.homeX, b.homeZ) + b.radius + 1.2;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
      }
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += b.vz * dt * 1.4;
      b.mesh.rotation.z -= b.vx * dt * 1.4;
      const airH = Math.max(0, b.y - b.radius - nextGy);
      const shScale = b.radius * Math.max(0.45, 1.15 - airH * 0.12);
      b.shadow.position.set(b.x, nextGy + 0.04, b.z);
      b.shadow.scale.setScalar(shScale);
    }

    // Flush pending skill world impacts BEFORE particles.tick() so newly spawned ejecta & fields step on the exact impact frame!
    for (let pi = pendingWorldImpacts.length - 1; pi >= 0; pi--) {
      const item = pendingWorldImpacts[pi];
      item.remainSec -= dt;
      if (item.remainSec <= 0) {
        pendingWorldImpacts.splice(pi, 1);
        item.run();
      }
    }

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
      const tgt = targetById.get(h.enemyId);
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

    // Apply Twister suction pull & Hurricane downwind gust impulses directly to live targets!
    if (pRes.actorImpulses.length > 0) {
      for (const imp of pRes.actorImpulses) {
        const tgt = targetById.get(imp.enemyId);
        if (!tgt || tgt.hp <= 0) continue;
        const nx = tgt.x + imp.dx;
        const nz = tgt.z + imp.dz;
        const offX = nx - tgt.homeX;
        const offZ = nz - tgt.homeZ;
        const offD = Math.hypot(offX, offZ);
        if (offD <= 22) {
          tgt.x = nx;
          tgt.z = nz;
        } else if (offD > 0.01) {
          tgt.x = tgt.homeX + (offX / offD) * 22;
          tgt.z = tgt.homeZ + (offZ / offD) * 22;
        }
        const gy = getWalkableHeightAt(tgt.x, tgt.z);
        tgt.sprite.position.set(tgt.x, gy, tgt.z);
        tgt.aura.position.set(tgt.x, gy + 0.08, tgt.z);
      }
    }

    if (pRes.reactions.length > 0) {
      const rx = pRes.reactions[0];
      const msg =
        rx.kind === 'fire_tornado'
          ? '🌪️🔥 元素涌现：龙卷风卷入火焰形成【火龙卷】！'
          : rx.kind === 'steam_burst'
            ? '💨 元素涌现：水火粒子碰撞触发【高温蒸汽爆裂】！'
            : rx.kind === 'flash_freeze'
              ? '❄️ 元素涌现：急冻波将水粒子凝结为【锐利冰晶】！'
              : '⚡ 元素涌现：电流沿湿地水粒子触发【感电连锁】！';
      lastLog = msg;
      opts?.onBanner?.(msg);
    }

    skillVfx.tick(dt, camera);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainSkillLights3D(terrainMat, skillVfx.getActiveSkillLights());
    }
    skillConstructs.tick(dt, getWalkableHeightAt, env.tempC);
    skillAtmosphere.tick(dt, nowSec, lastHeroPos);
    const vfxPose = skillVfx.consumeCameraPose();
    // Clear legacy scalar channels each frame so nothing accumulates
    skillVfx.consumeCameraShake();
    skillVfx.consumeCameraFovPunch();
    const tunnelFx = terrainTunnels.getActiveDeformationShake();
    const liveWeather = getWeatherCtx();
    const recRes = destruction.tickRecovery(dt, liveWeather, env.recoverySpeed);
    // Seismic ground oscillator is reserved strictly for real tectonic / heavy bedrock deformation (`地震`, giant craters)!
    const targetSeismic = Math.max(tunnelFx.shake, recRes.activeDeformationShake);
    if (targetSeismic > cameraShakeAmp) {
      cameraShakeAmp = Math.min(2.0, cameraShakeAmp + (targetSeismic - cameraShakeAmp) * Math.min(1, dt * 15));
    } else if (cameraShakeAmp > 0) {
      cameraShakeAmp = Math.max(0, cameraShakeAmp - dt * 2.8);
    }
    // Preserve each VFX style's authentic waveform (crisp electric snap, downward vertical slam, axial kick, slow ocean sway, zero-shake psychic breath)!
    const hasLivePose =
      vfxPose.style !== 'none' &&
      (Math.abs(vfxPose.dx) > 1e-4 ||
        Math.abs(vfxPose.dy) > 1e-4 ||
        Math.abs(vfxPose.dz) > 1e-4 ||
        Math.abs(vfxPose.rollZ) > 1e-4 ||
        Math.abs(vfxPose.fovDelta) > 1e-3);
    if (hasLivePose) {
      const followRate =
        vfxPose.style === 'electric_snap'
          ? 1.0
          : vfxPose.style === 'vertical_slam' || vfxPose.style === 'directional_kick'
            ? Math.min(1, dt * 34)
            : Math.min(1, dt * 18);
      vfxCamPose.dx += (vfxPose.dx - vfxCamPose.dx) * followRate;
      vfxCamPose.dy += (vfxPose.dy - vfxCamPose.dy) * followRate;
      vfxCamPose.dz += (vfxPose.dz - vfxCamPose.dz) * followRate;
      vfxCamPose.rollZ += (vfxPose.rollZ - vfxCamPose.rollZ) * followRate;
      vfxCamPose.fovDelta += (vfxPose.fovDelta - vfxCamPose.fovDelta) * Math.min(1, dt * 14);
    } else {
      const decayPos = Math.max(0, 1 - dt * 11.5);
      const decayFov = Math.max(0, 1 - dt * 6.5);
      vfxCamPose.dx *= decayPos;
      vfxCamPose.dy *= decayPos;
      vfxCamPose.dz *= decayPos;
      vfxCamPose.rollZ *= decayPos;
      vfxCamPose.fovDelta *= decayFov;
      if (Math.abs(vfxCamPose.dx) < 1e-4) vfxCamPose.dx = 0;
      if (Math.abs(vfxCamPose.dy) < 1e-4) vfxCamPose.dy = 0;
      if (Math.abs(vfxCamPose.dz) < 1e-4) vfxCamPose.dz = 0;
      if (Math.abs(vfxCamPose.rollZ) < 1e-4) vfxCamPose.rollZ = 0;
      if (Math.abs(vfxCamPose.fovDelta) < 2e-3) vfxCamPose.fovDelta = 0;
    }
    const targetFov = tunnelFx.fovPunch;
    if (Math.abs(targetFov) > 0.01) {
      cameraFovPunch = Math.max(-0.6, Math.min(1.6, cameraFovPunch + (targetFov - cameraFovPunch) * Math.min(1, dt * 10)));
    } else if (Math.abs(cameraFovPunch) > 0.004) {
      cameraFovPunch *= Math.max(0, 1 - dt * 5.2);
      if (Math.abs(cameraFovPunch) <= 0.004) cameraFovPunch = 0;
    }

    surfaceAccum.tick(dt, nowSec, liveWeather, env.recoverySpeed);
    const voxelHealed = terrainTunnels.tickRecovery(dt, liveWeather, env.recoverySpeed);
    if (voxelHealed) {
      terrainVersion++;
    }
    if (recRes.terrainChanged) {
      rebuildTerrainVertices(recRes.changedBounds);
      if (recRes.animationSettled || !recRes.changedBounds) {
        terrainVersion++;
      }
    }
    // Step damped spring recoil on blast-whipped trees & shuddering boulders!
    for (let ri = propBlastRecoils.length - 1; ri >= 0; ri--) {
      const r = propBlastRecoils[ri];
      r.age += dt;
      if (r.age >= r.dur || !r.prop.rootObj.visible || r.prop.rootObj.userData.destroyed) {
        r.prop.rootObj.rotation.x = 0;
        r.prop.rootObj.rotation.z = 0;
        propBlastRecoils.splice(ri, 1);
        continue;
      }
      const freq = r.isTree ? 13.5 : 38.0;
      const damp = r.isTree ? 3.8 : 9.5;
      const sway = Math.sin(r.age * freq) * Math.exp(-r.age * damp) * r.amp;
      // Bend away from blast epicenter along (dirX, dirZ)
      r.prop.rootObj.rotation.x = sway * r.dirZ;
      r.prop.rootObj.rotation.z = -sway * r.dirX;
    }

    for (const id of recRes.propsChanged) syncPropVisual(id);
    if (recRes.burningProps.length > 0) {
      burningEmitAcc += dt;
      if (burningEmitAcc >= 0.2) {
        burningEmitAcc = 0;
        for (const bp of recRes.burningProps) {
          const baseY = getTerrainHeightAt(bp.x, bp.z);
          particles.spawnBurst({
            x: bp.x,
            y: baseY + 1.8,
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
          // Rising dark wildfire smoke plume above burning trees!
          particles.spawnBurst({
            x: bp.x,
            y: baseY + 2.6,
            z: bp.z,
            kind: PARTICLE_KIND.STEAM,
            count: 2,
            speedMin: 0.4,
            speedMax: 1.3,
            upBias: 2.2,
            spread: 0.8,
            radiusMin: 0.16,
            radiusMax: 0.28,
            lifeMin: 1.6,
            lifeMax: 2.8,
            palette: [0x292326, 0x423a3d],
          });
        }
      }
    }

    const atmLive = getWeatherAtmosphereProfile(
      env.weather,
      env.weather === 'rain' || env.weather === 'storm' || env.weather === 'snow' ? 'heavy' : 'moderate',
      env.tempC,
    );
    const liveTunnelLight = env.timeMode === 'night' ? 0.56 : env.timeMode === 'dusk' ? 0.84 : atmLive.groundLightScale;
    terrainTunnels.tick(dt, nowSec, lastHeroPos, liveTunnelLight, camera.position);
    syncTerrainUniforms(nowSec);
    if (terrainMat instanceof THREE.ShaderMaterial) {
      syncTerrainTunnelUniforms3D(terrainMat, terrainTunnels.getPortalUniformPayload(lastHeroPos, camera.position));
    }

    telemetryAcc += dt;
    if (telemetryAcc >= 0.35) {
      telemetryAcc = 0;
      emitTelemetry();
    }
  };

  const dispose = () => {
    for (const tid of scheduledTimeouts) globalThis.clearTimeout(tid);
    scheduledTimeouts.length = 0;
    pendingWorldImpacts.length = 0;
    clearDynamicWorldProps();
    skillVfx.dispose();
    skillConstructs.dispose();
    skillAtmosphere.dispose();
    terrainTunnels.dispose();
    surfaceAccum.dispose();
    particles.dispose();
    destruction.dispose();
    terrainGeo.dispose();
    horizonGeo.dispose();
    terrainMat.dispose();
    waterGeo.dispose();
    waterMat.dispose();
    deckGeo.dispose();
    deckMat.dispose();
    postGeo.dispose();
    postMat.dispose();
    targetGeo.dispose();
    ballGeo.dispose();
    ballShadowGeo.dispose();
    ballShadowMat.dispose();
    pikaMat.dispose();
    root.remove(companionShadow);
    disposeDynamicSpriteShadowMesh(companionShadow);
    setRogueWildernessSeed3D(null);
  };

  buildProceduralWorldFromSeed(currentSeed, preferredBiomeChoice, false);

  const controller: CombatLabController = {
    root,
    castRealSkill,
    castSkill,
    runCombo,
    rerollWorld,
    fastForwardRecovery,
    resetArena,
    setRecoverySpeed,
    setScaleMultiplier,
    getScaleMultiplier,
    setEffectConfig,
    getEffectConfig,
    resetEffectConfig,
    setMaxOrbBudget,
    getMaxOrbBudget,
    setEnvWeather,
    setTimeMode,
    setParticleDensity,
    getFloraGroup,
    getSpawnOrigin,
    getDeckCenter,
    getWorldSeed: () => ({ ox: currentSeed.ox, oz: currentSeed.oz }),
    getWaypoints,
    getTerrainVisualState,
    getTelemetry,
    getAtmosphereSnapshot: () => skillAtmosphere.getSnapshot(),
    getCameraFxOffset: (nowSec: number) => {
      let dx = vfxCamPose.dx;
      let dy = vfxCamPose.dy;
      let dz = vfxCamPose.dz;
      let rollZ = vfxCamPose.rollZ;
      const tunnelFov = cameraFovPunch * 2.2;
      const fovDelta = Math.max(
        -1.8,
        Math.min(3.4, Math.abs(tunnelFov) > Math.abs(vfxCamPose.fovDelta) ? tunnelFov : vfxCamPose.fovDelta),
      );
      // Add heavy low-frequency tectonic rumble ONLY during genuine bedrock / fault-rift deformation!
      if (cameraShakeAmp > 0.008) {
        const s = cameraShakeAmp;
        const mag = Math.min(0.75, s * 0.3);
        const lowX = Math.sin(nowSec * 12.1) * 0.68 + Math.cos(nowSec * 8.3) * 0.32;
        const lowY = Math.cos(nowSec * 14.5) * 0.62 + Math.sin(nowSec * 9.8) * 0.38;
        const lowZ = Math.sin(nowSec * 10.9 + 1.4) * 0.72 + Math.cos(nowSec * 19.2) * 0.28;
        dx += lowX * mag;
        dy += lowY * mag * 0.78;
        dz += lowZ * mag * 0.45;
        rollZ += Math.sin(nowSec * 9.8 + 0.7) * Math.min(0.03, s * 0.015);
      }
      if (
        Math.abs(dx) <= 1e-4 &&
        Math.abs(dy) <= 1e-4 &&
        Math.abs(dz) <= 1e-4 &&
        Math.abs(rollZ) <= 1e-4 &&
        Math.abs(fovDelta) <= 0.008
      ) {
        return { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0 };
      }
      return {
        dx: Math.max(-0.75, Math.min(0.75, dx)),
        dy: Math.max(-0.65, Math.min(0.65, dy)),
        dz: Math.max(-0.75, Math.min(0.75, dz)),
        rollZ: Math.max(-0.04, Math.min(0.04, rollZ)),
        fovDelta,
      };
    },
    getTerrainHeightAt,
    getWalkableHeightAt,
    getCompanionPos: (out: THREE.Vector3) => out.copy(companionSprite.position),
    clearActiveVfx: () => {
      skillVfx.clearAll();
      skillConstructs.clearAll();
    },
    setPracticeActorsHidden,
    setCompanionHidden,
    setStageClearing,
    setCameraSightlineClearance,
    findBestHillsideTarget,
    syncExternalAtmosphere,
    sampleTunnelFloorAt,
    resolveActorCollisions,
    tick,
    dispose,
  };
  root.userData.combatLab = controller;
  return controller;
}
