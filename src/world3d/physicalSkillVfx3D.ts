import * as THREE from 'three';
import type { PokemonType18, SurvivorSkillMeta } from '../data/survivorsTactics';
import { PARTICLE_KIND, type PhysicalParticleField3D } from './physicalParticleField3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';
import { isStatusRitualSubStyle, resolveMoveStyleProfile3D, type MoveSubStyleId } from './moveVisualSignature3D';
import {
  createSculptedCraggyRockGeometry,
  createSculptedCrystalSpireGeometry,
} from './destructibleSkillConstructs3D';
import {
  createBranchingLightningTree3D,
  writeFractalLightningBolt,
} from './fractalLightning3D';
import {
  createBearTrapJawGeometry,
  createBeveledAxeHeadGeometry,
  createBeveledCogwheelGeometry,
  createBeveledCubeGeometry,
  createBeveledWarhammerHeadGeometry,
  createChainLinkGeometry,
  createCrossguardHiltGeometry,
  createCrustaceanPincerGeometry,
  createCurvedShellShardGeometry,
  createKobanCoinGeometry,
  createNavalAnchorGeometry,
  createSculptedBoneGeometry,
  createSculptedEggGeometry,
  createSculptedFistGeometry,
  createShellMineDomeGeometry,
} from './sculptedPropGeometries3D';
import {
  attachElectricAuraOverlay,
  buildFangChompVfx,
  buildLifeSiphonVfx,
  buildSignatureStrikeVfx,
  buildStatusAuraRitualVfx,
  createForwardCasterTracker,
  createPixelOrbCluster,
  createPixelOrbPaletteMats,
  GLOBAL_PUFF_TIME_UNIFORM,
  type PixelOrbClusterHandle,
  type PixelOrbPaletteMats,
  type SignatureVfxBuilderContext,
} from './moveSignatureVfxBuilders3D';

/**
 * Unified Cinematic Physical 3D Skill VFX Engine (`physicalSkillVfx3D`):
 *
 * Shared 1:1 between the Main 3D Open-World Game (`Survivors3DArena.tsx`) and the
 * Standalone Combat Lab Demo (`combatDestructionShowcase.ts`) so EVERY real Pokémon
 * move renders with authentic multi-stage 3D physical structures, terrain-hugging
 * motion curves, continuous physical particle emission, pooled dynamic PointLights
 * (zero shader recompiles!), and tactile camera-shake impulses — replacing single-mesh
 * cylinders, 1px lines, flat rings, and placeholder orbs forever.
 */

export type PhysicalSkillVfxArchetype =
  | 'fire_jet'
  | 'water_jet'
  | 'surf_wave'
  | 'ice_spears'
  | 'lightning_strike'
  | 'tectonic_quake'
  | 'rock_slide'
  | 'stone_edge'
  | 'gale_stream'
  | 'wind_vortex'
  | 'elemental_trap_vortex'
  | 'draco_meteor'
  | 'kinetic_strike'
  | 'psychic_telekinesis'
  | 'thorn_vine_surge'
  | 'venom_mire_burst'
  | 'spectral_rift_wisp'
  | 'abyssal_void_slash'
  | 'lunar_prism_bloom'
  | 'chitin_swarm_spiral'
  | 'steel_blade_barrage'
  | 'sonic_shockwave_burst'
  | 'fang_chomp'
  | 'life_siphon'
  | 'status_aura_ritual'
  | 'signature_strike'
  | 'energy_beam';

/**
 * Returns the duration (seconds) a Pokémon must plant its feet and hold position while channeling/bracing
 * a heavy skill (returns `0` for agile moves like Flamethrower / Ice Beam / Thunderbolt that allow moving while casting).
 * Shared 1:1 between Main Game followers and Combat Lab companion Pikachu!
 */
export function getSkillCastRootDurationSec3D(
  skillId?: string,
  skillType?: PokemonType18,
): number {
  const id = (skillId ?? '').toLowerCase();
  if (
    id === 'flash_cannon' ||
    id === 'solar_beam' ||
    id === 'hyper_beam' ||
    id === 'steel_beam' ||
    id === 'frenzy_plant' ||
    id === 'blast_burn' ||
    id === 'hydro_cannon'
  ) {
    return 1.55;
  }
  if (
    id === 'blizzard' ||
    id === 'sheer_cold' ||
    id === 'hurricane' ||
    id === 'draco_meteor' ||
    id === 'magma_storm' ||
    id === 'thunder' ||
    id === 'twister' ||
    id === 'eruption'
  ) {
    return 1.35;
  }
  if (
    id === 'earthquake' ||
    id === 'fissure' ||
    id === 'precipice_blades' ||
    id === 'stone_edge' ||
    id === 'sand_tomb' ||
    id === 'psychic_nova' ||
    id === 'psychic' ||
    id === 'psystrike'
  ) {
    return 1.2;
  }
  if (id === 'hydro_pump' || id === 'surf' || id === 'origin_pulse') {
    return 1.15;
  }
  // Agile / strafe-able moves allow moving freely while emitter tracks the Pokémon!
  if (
    id === 'flamethrower' ||
    id === 'ice_beam' ||
    id === 'thunderbolt' ||
    id === 'fire_spin' ||
    id === 'whirlpool' ||
    id === 'rock_slide' ||
    id === 'close_combat' ||
    !id
  ) {
    return 0;
  }
  return skillType === 'ground' ? 0.95 : 0;
}

/** Returns sustained duration in seconds for persistent/domain moves (for UI duration tags). */
export function getSkillPersistentDurationSec3D(skillId?: string): number | null {
  switch ((skillId ?? '').toLowerCase()) {
    case 'twister':
    case 'whirlwind':
    case 'sparkly_swirl':
    case 'magma_storm':
      return 5.5;
    case 'sand_tomb':
      return 5.2;
    case 'fire_spin':
    case 'whirlpool':
      return 5.0;
    case 'blizzard':
    case 'sheer_cold':
      return 3.8;
    case 'hurricane':
      return 2.8;
    default:
      return null;
  }
}

/**
 * Resolves the authentic physical delay (seconds) between casting a skill's 3D VFX
 * and when the beam/meteor/boulder/wave/storm physically lands on the terrain & flora!
 * Guarantees cause -> effect ordering (never cracking the earth BEFORE a meteor or laser arrives!).
 */
export function resolveSkillWorldImpactDelaySec3D(params: {
  skillId?: string;
  skillType?: PokemonType18;
  behavior?: string;
  distM?: number;
}): number {
  const id = (params.skillId ?? '').toLowerCase();
  const dist = Math.max(0, params.distM ?? 8);
  const arch = resolveSkillVfxArchetype3D({
    skillId: params.skillId,
    skillType: params.skillType,
    behavior: params.behavior,
  });

  switch (arch) {
    case 'energy_beam':
      // Charge orb builds (0..0.32s) -> blazing beam fires -> ground trench carves right on beam arrival!
      return 0.34;
    case 'draco_meteor':
      // First vanguard sky meteor streaks down -> exact touchdown impacts fire via `onSubImpact` (fallback 0.36s)!
      return 0.36;
    case 'rock_slide':
      // Tumbling boulders plunge from above -> rock mound heaps up when first boulders land!
      return 0.36;
    case 'psychic_telekinesis':
      // Rocks levitate & orbit around caster -> telekinetic ground ripple triggers on lance arrival!
      return 0.96;
    case 'surf_wave':
      // Giant 3D wave rolls out from caster -> water accumulates as crest washes across target!
      return Math.min(0.62, 0.22 + dist * 0.022);
    case 'ice_spears':
      if (id === 'blizzard' || id === 'sheer_cold') return 0.34;
      return Math.min(0.3, 0.14 + dist * 0.011);
    case 'fire_jet':
    case 'water_jet':
      return Math.min(0.32, 0.15 + dist * 0.012);
    case 'kinetic_strike':
      return 0.34;
    case 'tectonic_quake':
      return 0.1;
    case 'stone_edge':
      return 0.16;
    case 'gale_stream':
      return 0.18;
    case 'wind_vortex':
    case 'elemental_trap_vortex':
      return 0.26;
    case 'lightning_strike':
      return 0.08;
    case 'thorn_vine_surge':
      return 0.28;
    case 'venom_mire_burst':
      return 0.32;
    case 'spectral_rift_wisp':
      return 0.36;
    case 'abyssal_void_slash':
      return 0.38;
    case 'lunar_prism_bloom':
      return 0.4;
    case 'chitin_swarm_spiral':
      return 0.26;
    case 'steel_blade_barrage':
      return 0.3;
    case 'sonic_shockwave_burst':
      return id === 'giga_impact' ? 0.4 : 0.28;
    case 'fang_chomp':
      return 0.34;
    case 'life_siphon':
      return 0.24;
    case 'status_aura_ritual':
      return 0.16;
    case 'signature_strike': {
      const prof = resolveMoveStyleProfile3D({
        skillId: params.skillId,
        skillType: params.skillType,
        behavior: params.behavior as SurvivorSkillMeta['behavior'] | undefined,
      });
      // ALL `leap_slam` skills (`bone_club`, `gigaton_hammer`, `wood_hammer`, `crabhammer`, `brave_bird`, `dragon_ascent`, `sky_attack`, `seismic_toss`, `body_slam`...):
      // caster vaults across the battlefield (~0..0.53s) and slams down right at `0.54s`!
      if (
        prof.subStyle === 'anvil_slam' ||
        prof.subStyle === 'timber_smash' ||
        prof.subStyle === 'aerial_dive_plunge' ||
        prof.subStyle === 'martial_throw_slam' ||
        prof.subStyle === 'seismic_stomp'
      ) {
        return 0.54;
      }
      // ALL `spin_roll` skills (`mortal_spin`, `flame_wheel`, `rollout`, `gyro_ball`, `play_rough`...):
      // caster rolls across the battlefield (`0..0.52s`) and impacts right at `0.50s`!
      if (prof.subStyle === 'flame_wheel_roll' || prof.subStyle === 'play_rough_tumble') {
        return 0.5;
      }
      // ALL `dash_through` skills (`volt_tackle`, `flare_blitz`, `drill_run`, `v_create`, `wing_attack`, `waterfall`...):
      // caster crouches (`0..0.11s`) and rockets through target right at `0.40s`!
      if (
        prof.subStyle === 'comet_dash' ||
        prof.subStyle === 'speed_dash' ||
        prof.subStyle === 'drill_horn' ||
        prof.subStyle === 'v_emblem_dive' ||
        prof.subStyle === 'wing_gust_cleave' ||
        prof.subStyle === 'aquatic_surge_dash'
      ) {
        return 0.4;
      }
      // Close-quarters axe / melee rush strikes land right after caster finishes sprint-in (~0.28s)!
      if (
        id === 'stone_axe' ||
        id === 'mighty_cleave' ||
        prof.subStyle === 'elemental_fist_barrage' ||
        prof.subStyle === 'karate_palm_chop'
      ) {
        return 0.36;
      }
      return 0.32;
    }
    default:
      return 0.18;
  }
}

export interface CastMoveVfxParams {
  skill?: Pick<SurvivorSkillMeta, 'id' | 'pokemonType' | 'behavior' | 'hex' | 'rawPower' | 'powerMult'> &
    Partial<Pick<SurvivorSkillMeta, 'damageClass' | 'category' | 'hitCount' | 'drainPct' | 'healPct' | 'ailment' | 'priority'>>;
  skillType?: PokemonType18;
  skillId?: string;
  from: THREE.Vector3;
  to: THREE.Vector3;
  heavy?: boolean;
  areaMult?: number;
  /** Per-skill 3D entity count multiplier (e.g. number of glacial lances, meteors, boulders, spikes, forks) */
  entityCountMult?: number;
  /** Per-skill 3D entity density multiplier (>1 packs entities tighter and faster, <1 spreads wider) */
  entityDensityMult?: number;
  /** Per-skill 3D entity size multiplier (scales individual lance/meteor/boulder/arc mesh dimensions) */
  entitySizeMult?: number;
  biome?: string;
  /** Optional distance/tier camera feel multiplier (`1.0` player squad, `0` common wild mobs, `0..0.55` bosses/elites) */
  cameraWeight?: number;
  /** Optional live emitter position sampler so streams/beams/discharges follow moving Pokémon in real time */
  getCasterPos?: (out: THREE.Vector3) => boolean;
  /** Optional live 3D target position sampler so lightning/beams track airborne & moving targets in true 3D */
  getTargetPos?: (out: THREE.Vector3) => boolean;
  /** Optional secondary 3D chain-strike points (`[target2, target3, ...]`) for multi-combo lightning chains */
  chainTargets?: THREE.Vector3[];
  /** Optional cave-aware ground height sampler so underground casts keep spikes/cracks/waves on the cave floor */
  getSurfaceHeight?: (x: number, z: number) => number;
  /**
   * Optional exact-frame touchdown hook for multi-impact sky strikes (`draco_meteor`).
   * Fires on the exact frame each meteor hits the ground so terrain craters, scorch stamps,
   * and prop destruction match every single rock 1:1!
   */
  onSubImpact?: (hit: {
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirZ: number;
    scale: number;
    index: number;
    total: number;
    isFinal: boolean;
  }) => void;
}

export type CameraFxMotionStyle3D =
  | 'none'
  | 'seismic_rumble'
  | 'vertical_slam'
  | 'electric_snap'
  | 'directional_kick'
  | 'beam_recoil'
  | 'ocean_sway'
  | 'psychic_warp';

export interface CameraFxPose3D {
  dx: number;
  dy: number;
  dz: number;
  rollZ: number;
  fovDelta: number;
  style: CameraFxMotionStyle3D;
}

export interface ActiveSkillLight3D {
  x: number;
  y: number;
  z: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export interface PhysicalSkillVfx3D {
  castMoveVfx: (params: CastMoveVfxParams) => PhysicalSkillVfxArchetype;
  tick: (dt: number, camera?: THREE.Camera) => void;
  /** Returns and resets the accumulated camera-shake magnitude for this frame (0 for calm/psychic/status skills) */
  consumeCameraShake: () => number;
  /** Returns and resets the accumulated camera FOV punch (positive = dramatic wide kick, negative = psychic pull-in) */
  consumeCameraFovPunch: () => number;
  /** Returns and resets the exact per-style 3D camera choreography pose for this frame */
  consumeCameraPose: () => CameraFxPose3D;
  /** Returns up to 4 live world-space dynamic skill lights for true 3D terrain normal illumination & wet/ice specular bounce */
  getActiveSkillLights: () => readonly ActiveSkillLight3D[];
  /** Returns the exact duration (seconds) of the most recently spawned VFX actor so audio syncs 1:1 */
  getLastCastDurationSec: () => number;
  getActiveCount: () => number;
  getActiveOrbCount: () => number;
  getMaxOrbBudget: () => number;
  setMaxOrbBudget: (limit: number) => void;
  getCurrentDecayRate: () => number;
  clearAll: () => void;
  dispose: () => void;
}

export const DEFAULT_MAX_VFX_ORBS = 240;

interface VfxActor {
  archetype: PhysicalSkillVfxArchetype;
  group: THREE.Group;
  age: number;
  duration: number;
  orbCount?: number;
  materials: THREE.Material[];
  /** Optional per-actor dynamic geometries (e.g. tapered lightning tubes) disposed cleanly on actor end */
  geometries?: THREE.BufferGeometry[];
  lightIndex: number;
  intensityScale?: number;
  cameraWeight?: number;
  skillId?: string;
  subStyle?: MoveSubStyleId;
  cameraStyle?: CameraFxMotionStyle3D;
  dirX?: number;
  dirZ?: number;
  perpX?: number;
  perpZ?: number;
  cameraSeed?: number;
  spinSign?: number;
  beatStrength?: number;
  beatAge?: number;
  frameBeat?: number;
  frameFovHint?: number;
  syntheticBeatFired?: boolean;
  realismLight?: ActiveSkillLight3D;
  update: (dt: number, age: number, progress: number) => void;
}

const MAX_ACTIVE_ACTORS = 24;
const POOLED_LIGHT_COUNT = 3;

const UP_VEC = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();
const TMP_MID = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();

const TYPE_VFX_PALETTE: Record<PokemonType18, [number, number, number]> = {
  fire: [0xfff4bd, 0xff7722, 0xc82808],
  water: [0xdcf7ff, 0x38bdf8, 0x1864ab],
  ice: [0xe8fbff, 0x7ce8ff, 0x3b8fd8],
  electric: [0xffffff, 0xffe438, 0x62e6ff],
  grass: [0xeeff9e, 0x69db4c, 0x2b8a3e],
  rock: [0xc8b9a6, 0x8d7e70, 0x5c524a],
  ground: [0xd8ad6e, 0x996d3f, 0x5c4228],
  flying: [0xf4fbff, 0xa8dcfa, 0x64a8d8],
  psychic: [0xffdbff, 0xe05cff, 0x7c3aed],
  fighting: [0xfff0c4, 0xff7b36, 0xc93b1e],
  dragon: [0xffd080, 0xff5a28, 0x7c4dff],
  steel: [0xf4f9ff, 0x9ab4cc, 0x55687a],
  poison: [0xf0b8ff, 0xb84ce0, 0x5f2585],
  dark: [0xd888c8, 0x6a3d8a, 0x261a32],
  ghost: [0xd8c4ff, 0x8654d8, 0x45287a],
  fairy: [0xfff0fa, 0xff8cd6, 0xd85aa8],
  bug: [0xf2ffa8, 0xa0d836, 0x568222],
  normal: [0xffffff, 0xe4dcc8, 0xa89f8c],
  stellar: [0xffffff, 0x8be8ff, 0xa466ff],
};

/** Maps any real Pokémon move (`SURVIVOR_SKILLS` metadata or type) to its authentic physical 3D VFX archetype. */
export function resolveSkillVfxArchetype3D(params: {
  skillId?: string;
  skillType?: PokemonType18;
  behavior?: string;
  damageClass?: string;
  category?: string;
  rawPower?: number;
  hitCount?: number;
  drainPct?: number;
  healPct?: number;
  ailment?: string;
  priority?: number;
}): PhysicalSkillVfxArchetype {
  const id = (params.skillId ?? '').toLowerCase();
  const type = params.skillType ?? 'normal';
  const beh = params.behavior ?? '';

  // 1. Check cross-type universal signature styles (Status rituals, Fang Chomp, Life Siphon) FIRST!
  const styleProf = resolveMoveStyleProfile3D({
    skillId: id,
    skillType: type,
    behavior: beh as SurvivorSkillMeta['behavior'],
    damageClass: params.damageClass as SurvivorSkillMeta['damageClass'],
    category: params.category as SurvivorSkillMeta['category'],
    rawPower: params.rawPower,
    hitCount: params.hitCount,
    drainPct: params.drainPct,
    healPct: params.healPct,
    ailment: params.ailment as SurvivorSkillMeta['ailment'],
    priority: params.priority,
  });

  if (isStatusRitualSubStyle(styleProf.subStyle)) {
    return 'status_aura_ritual';
  }
  if (styleProf.subStyle === 'fang_chomp') {
    return 'fang_chomp';
  }
  if (styleProf.subStyle === 'life_siphon') {
    return 'life_siphon';
  }

  // 2. Preserve canonical marquee archetypes for core handcrafted physical engines ONLY —
  //    NEVER shadow moves that have their own bespoke `signature_strike` style!
  if (id === 'surf' || id === 'muddy_water' || id === 'splishy_splash') {
    return 'surf_wave';
  }
  if (id === 'stone_edge') {
    return 'stone_edge';
  }
  if (id === 'rock_slide' || id === 'rock_throw' || id === 'avalanche') {
    return 'rock_slide';
  }
  if (id === 'earthquake' || id === 'fissure' || id === 'magnitude') {
    return 'tectonic_quake';
  }
  if (id === 'draco_meteor') {
    return 'draco_meteor';
  }
  if (id === 'thunderbolt' || id === 'thunder' || beh === 'sky_bolt') {
    return 'lightning_strike';
  }
  if (id === 'ice_beam' || id === 'blizzard') {
    return 'ice_spears';
  }
  if (id === 'flamethrower') {
    return 'fire_jet';
  }
  if (id === 'hydro_pump' || id === 'water_gun') {
    return 'water_jet';
  }
  if (id === 'fire_spin' || id === 'magma_storm' || id === 'whirlpool' || id === 'sand_tomb') {
    return 'elemental_trap_vortex';
  }
  if (id === 'twister' || id === 'whirlwind') {
    return 'wind_vortex';
  }
  if (id === 'hurricane' || id === 'gust' || id === 'tailwind') {
    return 'gale_stream';
  }
  if (id === 'close_combat') {
    return 'kinetic_strike';
  }
  if (id === 'psychic_nova' || id === 'psychic' || id === 'psyshock' || id === 'confusion') {
    return 'psychic_telekinesis';
  }
  if (id === 'flash_cannon' || id === 'solar_beam' || id === 'hyper_beam' || id === 'steel_beam' || styleProf.subStyle === 'artillery_cannon') {
    return 'energy_beam';
  }
  if (id === 'frenzy_plant') {
    return 'thorn_vine_surge';
  }
  if (id === 'sludge_wave') {
    return 'venom_mire_burst';
  }
  if (id === 'shadow_star' || id === 'shadow_ball') {
    return 'spectral_rift_wisp';
  }
  if (id === 'dark_pulse' || id === 'dark_ruin') {
    return 'abyssal_void_slash';
  }
  if (id === 'moonblast') {
    return 'lunar_prism_bloom';
  }
  if (id === 'bug_buzz') {
    return 'chitin_swarm_spiral';
  }
  if (id === 'behemoth_blade') {
    return 'steel_blade_barrage';
  }
  if (id === 'giga_impact') {
    return 'sonic_shockwave_burst';
  }

  // 3. Route bespoke iconic move sub-styles (`fire_blast`, `eruption`, `make_it_rain`, `gigaton_hammer`,
  //    `explosion`, `tri_attack`, `swift_volley`, `bubble_beam`, `scald`, `petal_blizzard`, `leaf_storm`,
  //    `wood_hammer`, `seed_bomb`, `gunk_shot`, `poison_jab`, `shadow_claw`, `astral_barrage`, `night_slash`,
  //    `dazzling_gleam`, `play_rough`, `x_scissor`, `megahorn`, `boomburst`, `extreme_speed`, `flare_blitz`, etc.)!
  const SIGNATURE_SUB_STYLES = new Set<MoveSubStyleId>([
    'fire_blast_kanji',
    'v_emblem_dive',
    'volcanic_eruption',
    'thermal_supernova',
    'sacred_flame',
    'comet_dash',
    'blazing_orb_bomb',
    'flame_wheel_roll',
    'whip_lash',
    'flame_pillar_ring',
    'elemental_heat_sweep',
    'fiery_orbit_dance',
    'landmine_trap_detonate',
    'elemental_fist_barrage',
    'scald_steam',
    'bubble_stream',
    'abyssal_pulse',
    'petal_storm',
    'leaf_boomerang',
    'timber_smash',
    'seed_barrage',
    'gunk_boulder',
    'toxic_stabs',
    'acid_mist',
    'shadow_ambush',
    'astral_barrage',
    'blade_cleave',
    'prism_starburst',
    'play_rough_tumble',
    'melody_wave',
    'x_scissor_cleave',
    'drill_horn',
    'pollen_burst',
    'anvil_slam',
    'seismic_stomp',
    'gold_coin_rain',
    'rapid_flurry',
    'sky_lightning_strike',
    'electric_arc_nova',
    'electric_web_field',
    'electric_ball_arc',
    'nuclear_explosion',
    'tri_element_beam',
    'star_volley',
    'speed_dash',
    'martial_kick_arc',
    'claw_rake_slash',
    'wing_gust_cleave',
    'specialty_throw_bomb',
    'energy_orb_sphere',
    'tail_sweep_slam',
    'spectral_tongue_lick',
    'karate_palm_chop',
    'counter_parry_burst',
    'aerial_dive_plunge',
    'aquatic_surge_dash',
    'martial_throw_slam',
  ]);
  if (SIGNATURE_SUB_STYLES.has(styleProf.subStyle)) {
    return 'signature_strike';
  }

  // 4. Fallback purely by authentic Pokémon type — 100% first-class coverage across ALL 18 types & 865 national moves!
  switch (type) {
    case 'fire':
      return 'fire_jet';
    case 'water':
      return beh === 'quake_ring' || beh === 'nova_ring' ? 'surf_wave' : 'water_jet';
    case 'ice':
      return 'ice_spears';
    case 'electric':
      return 'lightning_strike';
    case 'ground':
      return 'tectonic_quake';
    case 'rock':
      return beh === 'meteor_drop' ? 'rock_slide' : 'stone_edge';
    case 'flying':
      return 'gale_stream';
    case 'dragon':
      return 'draco_meteor';
    case 'fighting':
      return 'kinetic_strike';
    case 'psychic':
      return 'psychic_telekinesis';
    case 'grass':
      return 'thorn_vine_surge';
    case 'poison':
      return 'venom_mire_burst';
    case 'ghost':
      return 'spectral_rift_wisp';
    case 'dark':
      return 'abyssal_void_slash';
    case 'fairy':
      return 'lunar_prism_bloom';
    case 'bug':
      return 'chitin_swarm_spiral';
    case 'steel':
      return 'steel_blade_barrage';
    case 'normal':
      return 'sonic_shockwave_burst';
    default:
      return 'energy_beam';
  }
}

/**
 * Selects a distinct, physically authentic camera choreography style (or `'none'` for calm/support/nimble moves!)
 * so camera motion is NEVER smeared uniformly across all 865 moves and each impactful move category feels unique.
 */
export function resolveSkillCameraStyle3D(input: {
  archetype: PhysicalSkillVfxArchetype;
  subStyle?: MoveSubStyleId;
  skillId?: string;
  rawPower?: number;
  damageClass?: 'physical' | 'special' | 'status';
}): CameraFxMotionStyle3D {
  const { archetype, subStyle, damageClass } = input;
  const id = (input.skillId ?? '').toLowerCase();
  const power = input.rawPower ?? 0;

  if (archetype === 'status_aura_ritual' || damageClass === 'status') {
    return subStyle === 'status_weather' ? 'psychic_warp' : 'none';
  }
  if (
    archetype === 'life_siphon' ||
    archetype === 'venom_mire_burst' ||
    archetype === 'chitin_swarm_spiral'
  ) {
    return 'none';
  }
  if (archetype === 'tectonic_quake') {
    return 'seismic_rumble';
  }
  if (archetype === 'draco_meteor' || archetype === 'rock_slide' || archetype === 'stone_edge') {
    return 'vertical_slam';
  }
  if (archetype === 'lightning_strike') {
    return power >= 75 || id === 'thunder' || id === 'thunderbolt' || id === 'volt_tackle'
      ? 'electric_snap'
      : 'none';
  }
  if (archetype === 'surf_wave' || archetype === 'wind_vortex') {
    return 'ocean_sway';
  }
  if (archetype === 'elemental_trap_vortex') {
    return id === 'fire_spin' ? 'none' : 'ocean_sway';
  }
  if (archetype === 'gale_stream') {
    return power >= 90 || id === 'hurricane' || id === 'aeroblast' ? 'ocean_sway' : 'none';
  }
  if (archetype === 'ice_spears') {
    return id === 'blizzard' || id === 'sheer_cold' ? 'ocean_sway' : 'none';
  }
  if (archetype === 'fire_jet') {
    return power >= 105 ? 'beam_recoil' : 'none';
  }
  if (archetype === 'water_jet') {
    return power >= 105 || id === 'hydro_pump' ? 'directional_kick' : 'none';
  }
  if (archetype === 'energy_beam') {
    return 'beam_recoil';
  }
  if (
    archetype === 'psychic_telekinesis' ||
    archetype === 'abyssal_void_slash' ||
    archetype === 'spectral_rift_wisp' ||
    archetype === 'lunar_prism_bloom'
  ) {
    return 'psychic_warp';
  }
  if (archetype === 'thorn_vine_surge') {
    return power >= 120 || id === 'frenzy_plant' ? 'vertical_slam' : 'none';
  }
  if (archetype === 'fang_chomp') {
    return power >= 75 || id === 'crunch' || id === 'psychic_fangs' ? 'directional_kick' : 'none';
  }
  if (archetype === 'kinetic_strike') {
    return power >= 85 || id === 'close_combat' || id === 'focus_blast' ? 'directional_kick' : 'none';
  }
  if (archetype === 'steel_blade_barrage') {
    return power >= 95 || id === 'behemoth_blade' ? 'directional_kick' : 'none';
  }
  if (archetype === 'sonic_shockwave_burst') {
    return power >= 95 || id === 'giga_impact' ? 'directional_kick' : 'none';
  }
  if (archetype === 'signature_strike') {
    switch (subStyle) {
      case 'volcanic_eruption':
      case 'thermal_supernova':
      case 'landmine_trap_detonate':
      case 'nuclear_explosion':
        return 'seismic_rumble';
      case 'flame_pillar_ring':
        return power >= 120 ? 'seismic_rumble' : 'none';
      case 'anvil_slam':
      case 'seismic_stomp':
      case 'timber_smash':
      case 'v_emblem_dive':
      case 'aerial_dive_plunge':
      case 'martial_throw_slam':
        return 'vertical_slam';
      case 'sky_lightning_strike':
      case 'electric_arc_nova':
      case 'electric_ball_arc':
        return 'electric_snap';
      case 'electric_web_field':
        return 'none';
      case 'fire_blast_kanji':
      case 'sacred_flame':
        return 'beam_recoil';
      case 'comet_dash':
      case 'drill_horn':
      case 'tri_element_beam':
      case 'martial_kick_arc':
      case 'tail_sweep_slam':
      case 'counter_parry_burst':
      case 'aquatic_surge_dash':
        return 'directional_kick';
      case 'blazing_orb_bomb':
        return power >= 110 ? 'directional_kick' : 'none';
      case 'elemental_fist_barrage':
        return power >= 95 ? 'directional_kick' : 'none';
      case 'melody_wave':
        return power >= 110 || id === 'boomburst' ? 'directional_kick' : 'none';
      case 'muddy_surge':
        return 'ocean_sway';
      case 'prism_starburst':
      case 'speed_dash':
      case 'abyssal_pulse':
        return 'psychic_warp';
      default:
        return 'none';
    }
  }
  return 'none';
}

function orientSegmentBetween(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  TMP_DIR.subVectors(b, a);
  const len = Math.max(0.02, TMP_DIR.length());
  TMP_MID.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(TMP_MID);
  TMP_DIR.multiplyScalar(1 / len);
  TMP_QUAT.setFromUnitVectors(UP_VEC, TMP_DIR);
  mesh.quaternion.copy(TMP_QUAT);
  mesh.scale.set(radius, len, radius);
}

const BOLT_T_PREV = new THREE.Vector3();
const BOLT_T_NEXT = new THREE.Vector3();
const BOLT_TAN = new THREE.Vector3();
const BOLT_U = new THREE.Vector3();
const BOLT_V = new THREE.Vector3();
const BOLT_REF = new THREE.Vector3();

/**
 * Allocates a reusable seamless 3D polyline tube geometry (`pointCount` rings × `radialSegs` sides)
 * whose cross-section radius varies smoothly and continuously at EVERY vertex (zero cylinder step-jumps or elbow gaps!).
 */
function createTaperedBoltGeometry(pointCount: number, radialSegs = 6): THREE.BufferGeometry {
  const n = Math.max(2, pointCount);
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(n * radialSegs * 3);
  const indices: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const r0 = i * radialSegs;
    const r1 = (i + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      const a = r0 + s;
      const b = r0 + sn;
      const c = r1 + s;
      const d = r1 + sn;
      indices.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Rewrites a tapered lightning tube's ring vertices in place using parallel-transport orthonormal frames
 * and smoothed elbow bisectors so thickness flows evenly from thick blazing trunk to razor-sharp tips!
 */
function updateTaperedBoltGeometry(
  geo: THREE.BufferGeometry,
  pts: THREE.Vector3[],
  radii: number[],
  radialSegs = 6,
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const n = pts.length;
  if (n < 2) return;

  for (let i = 0; i < n; i++) {
    if (i === 0) {
      BOLT_TAN.subVectors(pts[1], pts[0]);
    } else if (i === n - 1) {
      BOLT_TAN.subVectors(pts[n - 1], pts[n - 2]);
    } else {
      BOLT_T_PREV.subVectors(pts[i], pts[i - 1]);
      BOLT_T_NEXT.subVectors(pts[i + 1], pts[i]);
      const lp = BOLT_T_PREV.length();
      const ln = BOLT_T_NEXT.length();
      if (lp > 1e-4) BOLT_T_PREV.multiplyScalar(1 / lp);
      if (ln > 1e-4) BOLT_T_NEXT.multiplyScalar(1 / ln);
      BOLT_TAN.addVectors(BOLT_T_PREV, BOLT_T_NEXT);
      if (BOLT_TAN.lengthSq() < 1e-5) BOLT_TAN.copy(BOLT_T_NEXT);
    }
    if (BOLT_TAN.lengthSq() < 1e-6) BOLT_TAN.set(0, 1, 0);
    else BOLT_TAN.normalize();

    if (i === 0) {
      BOLT_REF.set(Math.abs(BOLT_TAN.y) < 0.9 ? 0 : 1, Math.abs(BOLT_TAN.y) < 0.9 ? 1 : 0, 0);
      BOLT_U.crossVectors(BOLT_TAN, BOLT_REF).normalize();
      BOLT_V.crossVectors(BOLT_TAN, BOLT_U).normalize();
    } else {
      const dot = BOLT_U.dot(BOLT_TAN);
      BOLT_U.addScaledVector(BOLT_TAN, -dot);
      if (BOLT_U.lengthSq() < 1e-6) {
        BOLT_REF.set(Math.abs(BOLT_TAN.y) < 0.9 ? 0 : 1, Math.abs(BOLT_TAN.y) < 0.9 ? 1 : 0, 0);
        BOLT_U.crossVectors(BOLT_TAN, BOLT_REF).normalize();
      } else {
        BOLT_U.normalize();
      }
      BOLT_V.crossVectors(BOLT_TAN, BOLT_U).normalize();
    }

    const r = Math.max(0.002, radii[i] ?? 0.01);
    const p = pts[i];
    const base = i * radialSegs * 3;
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      const idx = base + s * 3;
      arr[idx] = p.x + BOLT_U.x * ca + BOLT_V.x * sa;
      arr[idx + 1] = p.y + BOLT_U.y * ca + BOLT_V.y * sa;
      arr[idx + 2] = p.z + BOLT_U.z * ca + BOLT_V.z * sa;
    }
  }
  posAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

function markNoGroundAndTag(obj: THREE.Object3D) {
  obj.traverse((child) => {
    child.userData.noGround = true;
  });
  tagSceneCategory3D(obj, 'vfx');
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t)) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

const TORNADO_FUNNEL_VERT = /* glsl */ `
uniform float uTime;
uniform float uSwayAmp;
uniform float uSpinDir;
uniform float uSeed;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vec3 pos = position;
  float h = clamp(uv.y, 0.0, 1.0);
  // Organic S-curve living tornado spine sway (anchored at ground h=0, whipping smoothly aloft!)
  float bend = pow(h, 1.25) * uSwayAmp;
  pos.x += sin(h * 4.4 - uTime * 4.2 + uSeed) * bend;
  pos.z += cos(h * 3.8 - uTime * 3.7 + uSeed * 1.3) * bend;
  // Subtle turbulent breathing pulse traveling upward along the funnel wall
  float ripple = 1.0 + sin(h * 11.0 - uTime * 9.5 + uv.x * 6.2831853 * 2.0 * uSpinDir) * 0.065;
  pos.xz *= ripple;

  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const TORNADO_FUNNEL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uSpinDir;
uniform float uIsOuter;
uniform float uSeed;
uniform vec3 uColDark;
uniform vec3 uColMid;
uniform vec3 uColBright;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;

void main() {
  // Subtle pixel-art UV quantization so helical ribbons stay crisp in our Ink-Studio pixel world
  vec2 qUv = vec2(floor(vUv.x * 56.0) / 56.0, floor(vUv.y * 42.0) / 42.0);
  float ang = qUv.x * 6.2831853;
  float h = qUv.y;

  // Continuous steep DIAGONAL helical wind/flame/water streaks climbing up the funnel (NO flat horizontal rings!)
  float s1 = sin(ang * 3.0 - h * 15.0 * uSpinDir - uTime * 9.5 * uSpinDir + uSeed);
  float s2 = sin(ang * 5.0 - h * 23.0 * uSpinDir - uTime * 13.0 * uSpinDir - uSeed * 0.7);
  float s3 = cos(ang * 2.0 - h * 9.5 * uSpinDir - uTime * 6.8 * uSpinDir + uSeed * 1.9);
  float streak = s1 * 0.52 + s2 * 0.30 + s3 * 0.18; // -1..+1

  // Organic torn top & bottom dissolve (never sharp cylinder seams!)
  float edgeNoise = sin(ang * 4.0 + uTime * 5.0 + uSeed) * 0.06;
  float botFade = smoothstep(0.0, 0.14, h + edgeNoise);
  float topFade = smoothstep(1.0, 0.74, h + edgeNoise);
  float endEnv = botFade * topFade;

  if (uIsOuter > 0.5) {
    // Outer veil: razor-crisp fast diagonal torn wind ribbons with clear gaps showing the shaded core inside!
    float ribbon = smoothstep(0.16, 0.62, streak) * endEnv;
    if (ribbon < 0.12) discard;
    vec3 col = mix(uColMid, uColBright, step(0.48, streak));
    gl_FragColor = vec4(col, ribbon * uOpacity * 0.88);
    return;
  }

  // Inner volumetric funnel core: cel-banded 3D shading + bright diagonal spiral highlights
  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  vec3 sunDir = normalize(vec3(0.48, 0.76, 0.44));
  float ndl = clamp(dot(n, sunDir) * 0.5 + 0.5, 0.0, 1.0);
  vec3 vDir = normalize(vViewPos);
  float rim = pow(1.0 - abs(dot(n, vDir)), 1.6);

  float shade = clamp(ndl * 0.58 + (streak * 0.5 + 0.5) * 0.42 + rim * 0.25, 0.0, 1.0);
  float cel = floor(shade * 3.2) / 3.0;
  vec3 baseCol = mix(uColDark, uColMid, smoothstep(0.15, 0.65, cel));
  baseCol = mix(baseCol, uColBright, smoothstep(0.62, 0.96, cel + rim * 0.28));

  float coreAlpha = (0.48 + smoothstep(-0.25, 0.65, streak) * 0.44) * endEnv * uOpacity;
  if (coreAlpha < 0.08) discard;
  gl_FragColor = vec4(baseCol, clamp(coreAlpha, 0.0, 0.94));
}
`;

function createTornadoFunnelGeometry(kind: 'tall' | 'bowl'): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 18, 16, true);
  geo.translate(0, 0.5, 0); // Base flush at y=0, crown at y=1
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = Math.max(0, Math.min(1, y));
    const r =
      kind === 'tall'
        ? 0.2 + Math.pow(h, 1.42) * 0.86 + Math.pow(Math.max(0, h - 0.7) / 0.3, 2.0) * 0.55
        : 0.38 + Math.pow(h, 0.92) * 1.05 + Math.sin(h * Math.PI) * 0.24;
    pos.setXYZ(i, x * r, y, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted CLOSED 3D volumetric curling ocean breaking wave slab (asymmetric crest peaks + hollow barrel curl
 * + thick ocean body underside + closed side caps so it NEVER looks like a 0-thickness curved sheet!).
 */
function createBreakingWaveGeometry(): THREE.BufferGeometry {
  const segW = 24;
  const segP = 16;
  const cols = segW + 1;
  const rows = segP + 1;
  const topPts: THREE.Vector3[] = [];
  const botPts: THREE.Vector3[] = [];
  const uvs: number[] = [];

  for (let r = 0; r < rows; r++) {
    const v = r / segP; // 0=back trough -> 0.68=crest peak -> 1.0=curling lip forward
    for (let c = 0; c < cols; c++) {
      const u = c / segW;
      const lat = (u - 0.5) * 2;
      const asymPeak =
        1 -
        lat * lat * 0.42 +
        Math.sin(u * 9.3 + 0.7) * 0.12 +
        Math.cos(u * 17.7 - 1.2) * 0.065 +
        Math.sin(u * 3.9 + 2.1) * 0.1;
      const arch = Math.max(0.18, asymPeak);
      const sweepBack = -lat * lat * 0.34 + Math.sin(u * 7.1 + 1.4) * 0.08;

      let z: number;
      let y: number;
      if (v <= 0.68) {
        const t = v / 0.68;
        z = -0.58 + t * 0.86;
        y = Math.pow(t, 0.76) * 0.96;
      } else {
        const ct = (v - 0.68) / 0.32;
        const ang = ct * Math.PI * (0.76 + Math.sin(u * 11.4 + 0.5) * 0.14);
        z = 0.28 + Math.sin(ang) * 0.42;
        y = 0.96 - (1 - Math.cos(ang)) * 0.4;
      }
      const chop =
        (Math.sin(u * 23.1 + v * 7.4) * 0.032 + Math.cos(u * 13.7 - v * 11.2) * 0.024) * Math.sin(v * Math.PI);
      const tx = u - 0.5;
      const ty = Math.max(0.02, (y + chop) * arch);
      const tz = z + sweepBack;
      topPts.push(new THREE.Vector3(tx, ty, tz));

      // Solid ocean-volume underside: grounded at rear, thick curling slab under crest, tapering into frothy lip
      const edgeTaper = 0.35 + 0.65 * Math.sin(u * Math.PI);
      const thickY = (v < 0.68 ? 0.18 + (v / 0.68) * 0.12 : 0.28 * (1 - ((v - 0.68) / 0.32) * 0.72)) * edgeTaper;
      const thickZ = (v < 0.68 ? -0.14 : -0.18 * (1 - ((v - 0.68) / 0.32) * 0.55)) * edgeTaper;
      botPts.push(new THREE.Vector3(tx, Math.max(0, ty - thickY), tz + thickZ));
      uvs.push(u, v);
    }
  }

  const positions: number[] = [];
  const allUvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < topPts.length; i++) {
    positions.push(topPts[i].x, topPts[i].y, topPts[i].z);
    allUvs.push(uvs[i * 2], uvs[i * 2 + 1]);
  }
  const botOffset = topPts.length;
  for (let i = 0; i < botPts.length; i++) {
    positions.push(botPts[i].x, botPts[i].y, botPts[i].z);
    allUvs.push(uvs[i * 2], uvs[i * 2 + 1]);
  }

  // Top wave surface
  for (let r = 0; r < segP; r++) {
    for (let c = 0; c < segW; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  // Underside / back ocean body (reversed winding for outward normals)
  for (let r = 0; r < segP; r++) {
    for (let c = 0; c < segW; c++) {
      const a = botOffset + r * cols + c;
      const b = a + 1;
      const d = botOffset + (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  // Stitch leading curling lip (r = segP) & rear apron (r = 0)
  for (let c = 0; c < segW; c++) {
    const f0 = segP * cols + c;
    const f1 = f0 + 1;
    indices.push(f0, botOffset + f0, f1, f1, botOffset + f0, botOffset + f1);
    const b0 = c;
    const b1 = c + 1;
    indices.push(b0, b1, botOffset + b0, b1, botOffset + b1, botOffset + b0);
  }
  // Stitch left (c = 0) & right (c = segW) side walls
  for (let r = 0; r < segP; r++) {
    const l0 = r * cols;
    const l1 = (r + 1) * cols;
    indices.push(l0, botOffset + l0, l1, l1, botOffset + l0, botOffset + l1);
    const r0 = r * cols + segW;
    const r1 = (r + 1) * cols + segW;
    indices.push(r0, r1, botOffset + r0, r1, botOffset + r1, botOffset + r0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Closed 3D aerodynamic lenticular airfoil wind-stream ribbon (length along X [-0.5..0.5], height along Y,
 * cambered Z arch with genuine 3D spine thickness so side/3-4 views catch volumetric sunlight!).
 */
function createWindRibbonGeometry(): THREE.BufferGeometry {
  const segX = 12;
  const segY = 4;
  const cols = segX + 1;
  const rows = segY + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const side of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const v = r / segY;
      const y = v - 0.5;
      const vEnv = Math.sin(v * Math.PI);
      for (let c = 0; c < cols; c++) {
        const u = c / segX;
        const x = u - 0.5;
        const uEnv = Math.sin(u * Math.PI);
        const curveZ = uEnv * 0.24;
        const thick = 0.085 * uEnv * vEnv;
        positions.push(x, y * (0.22 + 0.78 * uEnv), curveZ + side * thick);
        uvs.push(u, v);
      }
    }
  }

  const stride = cols * rows;
  for (let r = 0; r < segY; r++) {
    for (let c = 0; c < segX; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
      const ba = stride + a;
      const bb = stride + b;
      const bd = stride + d;
      const be = stride + e;
      indices.push(ba, bd, bb, bb, bd, be);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Gnarled, S-curved tapering organic vine/root geometry (NEVER a straight vertical cylinder!) */
function createCrookedVineGeometry(): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(0.14, 1.0, 1.0, 6, 12, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = Math.max(0, Math.min(1, y));
    // Asymmetric curling briar bend + organic knot swells along height
    const bendX = Math.sin(h * 3.8 + 0.4) * 0.34 * Math.pow(h, 0.85) + Math.pow(h, 2.2) * 0.48;
    const bendZ = Math.cos(h * 4.5 - 0.6) * 0.24 * Math.pow(h, 1.1);
    const knot = 1.0 + 0.24 * Math.sin(h * 19.0 + Math.atan2(z, x) * 2.0);
    const tipTaper = 1.0 - Math.pow(h, 2.6) * 0.68;
    pos.setXYZ(i, x * knot * tipTaper + bendX, h, z * knot * tipTaper + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Closed 3D biconvex beveled crescent blade (4-facet lenticular cross-section with sculpted central spine ridge
 * tapering cleanly to razor inner/outer edges and needle ends — ZERO paper-thin PlaneGeometry!).
 */
function createCrescentSlashGeometry(): THREE.BufferGeometry {
  const segU = 18;
  const arcSpan = Math.PI * 0.78;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4 vertices per cross-section ring: 0=inner edge, 1=upper bevel ridge, 2=outer razor edge, 3=lower bevel ridge
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const ang = (u - 0.5) * arcSpan;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const bladeProfile = Math.sin(u * Math.PI);
    const width = 0.04 + Math.pow(bladeProfile, 0.72) * 0.46;
    const ridgeThick = 0.095 * Math.pow(bladeProfile, 0.68);
    const rInner = 1.0 - 0.5 * width;
    const rMid = 1.0 + 0.04 * width;
    const rOuter = 1.0 + 0.5 * width;
    const twistIn = Math.sin(u * Math.PI * 1.5) * 0.08 * -0.5;
    const twistMid = 0;
    const twistOut = Math.sin(u * Math.PI * 1.5) * 0.08 * 0.5;

    positions.push(
      sinA * rInner, twistIn, cosA * rInner - 0.65,
      sinA * rMid, twistMid + ridgeThick, cosA * rMid - 0.65,
      sinA * rOuter, twistOut, cosA * rOuter - 0.65,
      sinA * rMid, twistMid - ridgeThick, cosA * rMid - 0.65,
    );
    uvs.push(u, 0.0, u, 0.52, u, 1.0, u, 0.48);
  }

  for (let i = 0; i < segU; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // 4 beveled faces around the lenticular perimeter
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, b + k, a + kNext, a + kNext, b + k, b + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Hooked jagged phantom shadow-claw / curving spectral tendril */
function createClawTendrilGeometry(): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(0.05, 0.55, 1.0, 5, 10, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = Math.max(0, Math.min(1, y));
    // Sweeps upward then hooks sharply forward/inward like a menacing spectral talon!
    const hookZ = Math.pow(h, 2.0) * 0.62 + Math.sin(h * 5.2) * 0.1;
    const jagX = Math.sin(h * 11.3) * 0.07 * h;
    const taper = Math.pow(1 - h, 0.85) + 0.06;
    pos.setXYZ(i, x * taper + jagX, h - Math.pow(Math.max(0, h - 0.7), 2) * 0.35, z * taper + hookZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Closed 3D sculpted double-walled shockwave collar (genuine radial wall thickness + undulating top crest ridge
 * so shockwaves have volumetric bevel depth instead of a zero-thickness hollow lampshade cylinder!).
 */
function createRaggedBandGeometry(): THREE.BufferGeometry {
  const segA = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4-point closed cross-section around circumference:
  // 0 = bottom-outer, 1 = top-crest-outer, 2 = top-crest-inner, 3 = bottom-inner
  for (let i = 0; i <= segA; i++) {
    const u = i / segA;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const warp =
      1.0 +
      0.16 * Math.sin(ang * 3.0 + 0.7) +
      0.11 * Math.cos(ang * 5.0 - 1.3) +
      0.07 * Math.sin(ang * 7.0 + 2.2);
    const topH = 0.36 * (0.65 + 0.55 * (0.5 + 0.5 * Math.sin(ang * 4.0 - 0.9)));
    const rBotOut = 0.84 * warp;
    const rTopOut = 1.04 * warp;
    const rTopIn = 0.88 * warp;
    const rBotIn = 0.68 * warp;

    positions.push(
      ca * rBotOut, 0.0, sa * rBotOut,
      ca * rTopOut, topH, sa * rTopOut,
      ca * rTopIn, topH * 0.92, sa * rTopIn,
      ca * rBotIn, 0.02, sa * rBotIn,
    );
    uvs.push(u, 0.0, u, 1.0, u, 0.92, u, 0.04);
  }

  for (let i = 0; i < segA; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, a + kNext, b + k, a + kNext, b + kNext, b + k);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Closed 3D thick beveled Mach shock cone (outer shell + inner recess wall + beveled rear rim,
 * replacing open-ended paper-thin ConeGeometry).
 */
function createVolumetricShockConeGeometry(): THREE.BufferGeometry {
  const segA = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Cross-section along cone axis Y in [-0.5..0.5]:
  // 0=tip(0,0.5), 1=mid-outer, 2=base-outer, 3=base-inner, 4=inner-apex
  for (let i = 0; i <= segA; i++) {
    const u = i / segA;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    positions.push(
      ca * 0.03, 0.5, sa * 0.03,
      ca * 0.54, 0.02, sa * 0.54,
      ca * 1.0, -0.5, sa * 1.0,
      ca * 0.84, -0.48, sa * 0.84,
      ca * 0.02, 0.32, sa * 0.02,
    );
    uvs.push(u, 1.0, u, 0.52, u, 0.0, u, 0.05, u, 0.85);
  }

  for (let i = 0; i < segA; i++) {
    const a = i * 5;
    const b = (i + 1) * 5;
    for (let k = 0; k < 4; k++) {
      indices.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cupped 3D sculpted petal / leaf / bird feather (closed diamond cross-section with central vein ridge
 * and natural gentle longitudinal arch — ZERO flat plane!).
 */
function createSculptedPetalGeometry(): THREE.BufferGeometry {
  const segL = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segL; i++) {
    const u = i / segL; // 0=stem -> 1=tip
    const z = u - 0.5;
    const widthProfile = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const hw = 0.02 + widthProfile * 0.34;
    const cupY = Math.sin(u * Math.PI) * 0.14;
    const thick = 0.065 * widthProfile;
    // 0=left edge, 1=upper central vein, 2=right edge, 3=lower central vein
    positions.push(
      -hw, cupY + 0.03 * widthProfile, z,
      0, cupY + thick, z,
      hw, cupY + 0.03 * widthProfile, z,
      0, cupY - thick, z,
    );
    uvs.push(0.0, u, 0.5, u, 1.0, u, 0.5, u);
  }

  for (let i = 0; i < segL; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, b + k, a + kNext, a + kNext, b + k, b + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crisp brilliant-cut 3D faceted diamond crystal gem (table crown + girdle + deep pavilion apex,
 * for Diamond Storm / Power Gem / Prism Starburst / Sharpen).
 */
function createFacetedDiamondGeometry(): THREE.BufferGeometry {
  const sides = 8;
  const pts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  // Vertex 0: top table center; 1..sides: crown rim; (sides+1)..(2*sides): girdle; (2*sides+1): bottom pavilion point
  pts.push(0, 0.52, 0);
  uvs.push(0.5, 1.0);
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    pts.push(Math.cos(a) * 0.32, 0.5, Math.sin(a) * 0.32);
    uvs.push(k / sides, 0.85);
  }
  for (let k = 0; k < sides; k++) {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    pts.push(Math.cos(a) * 0.54, 0.16, Math.sin(a) * 0.54);
    uvs.push((k + 0.5) / sides, 0.55);
  }
  const botIdx = 1 + sides * 2;
  pts.push(0, -0.62, 0);
  uvs.push(0.5, 0.0);

  for (let k = 0; k < sides; k++) {
    const kn = (k + 1) % sides;
    const c0 = 1 + k;
    const c1 = 1 + kn;
    const g0 = 1 + sides + k;
    const g1 = 1 + sides + kn;
    idx.push(0, c1, c0);
    idx.push(c0, c1, g0);
    idx.push(c1, g1, g0);
    idx.push(g0, g1, botIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  const nonIdx = geo.toNonIndexed();
  nonIdx.computeVertexNormals();
  geo.dispose();
  return nonIdx;
}

/**
 * Thick 45°-beveled 3D 6-pointed crystalline snowflake star (`ExtrudeGeometry`, for Blizzard / Powder Snow / Icy Wind).
 */
function createVolumetricSnowCrystalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const points = 6;
  const outerR = 0.52;
  const innerR = 0.2;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -0.04);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Thick 3D beveled diamond-section sword / needle / broadblade (centered along Y in [0..1],
 * crisp 4-facet metallic bevel catching specular highlights for Blade Cleave / X-Scissor / Toxic Stabs).
 */
function createBeveledSwordBladeGeometry(): THREE.BufferGeometry {
  const rings: { y: number; wx: number; wz: number }[] = [
    { y: 0.0, wx: 0.16, wz: 0.065 },
    { y: 0.12, wx: 0.26, wz: 0.09 },
    { y: 0.72, wx: 0.21, wz: 0.075 },
    { y: 1.0, wx: 0.012, wz: 0.012 },
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const rg of rings) {
    positions.push(
      -rg.wx, rg.y, 0,
      0, rg.y, rg.wz,
      rg.wx, rg.y, 0,
      0, rg.y, -rg.wz,
    );
    uvs.push(0, rg.y, 0.5, rg.y, 1, rg.y, 0.5, rg.y);
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const a = r * 4;
    const b = (r + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(a + k, a + kNext, b + k, a + kNext, b + kNext, b + k);
    }
  }
  // Bottom cap
  indices.push(0, 2, 1, 0, 3, 2);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const nonIdx = geo.toNonIndexed();
  nonIdx.computeVertexNormals();
  geo.dispose();
  return nonIdx;
}

/**
 * Authentic 3D beveled spinning gyroscope / metallic flywheel body (`LatheGeometry` with upper/lower spindle tips
 * and heavy equatorial flange — for Gyro Ball / Rapid Spin / Steel Roller / Ice Spinner).
 */
function createGyroTopGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.62),
    new THREE.Vector2(0.14, -0.34),
    new THREE.Vector2(0.42, -0.22),
    new THREE.Vector2(0.62, -0.10),
    new THREE.Vector2(0.66, 0.0),
    new THREE.Vector2(0.62, 0.10),
    new THREE.Vector2(0.42, 0.22),
    new THREE.Vector2(0.14, 0.34),
    new THREE.Vector2(0.0, 0.62),
  ];
  const geo = new THREE.LatheGeometry(profile, 10);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crisp architectural beveled optical glass slab (`1.0 × 1.0 × 0.10`, centered at origin) with true 45° chamfered prism edges
 * and clean planar `[0..1]` UVs for Reflect / Light Screen / Wide Guard / Spatial Matrix Walls.
 */
function createBeveledGlassPaneGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const h = 0.44;
  shape.moveTo(-h, -h);
  shape.lineTo(h, -h);
  shape.lineTo(h, h);
  shape.lineTo(-h, h);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.06,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -0.02);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, Math.max(0, Math.min(1, pos.getX(i) + 0.5)), Math.max(0, Math.min(1, pos.getY(i) + 0.5)));
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Precision-cut beveled flat 6-sided hexagonal hard-light shield tile (outer radius ~0.535, depth ~0.085)
 * with 45° chamfered crystal edges and centered planar `[0..1]` UVs for Protect / Spiky Shield / King's Shield / Burning Bulwark.
 */
function createBeveledHexShieldGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const r = 0.475;
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (k === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.055,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -0.0175);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, Math.max(0, Math.min(1, pos.getX(i) / 1.06 + 0.5)), Math.max(0, Math.min(1, pos.getY(i) / 1.06 + 0.5)));
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const CRYSTAL_BARRIER_VERT = /* glsl */ `
uniform float uTime;
uniform float uVariant;
uniform float uSeed;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying float vBevelMask;

void main() {
  vUv = uv;
  vec3 pos = position;
  // Undulating Northern-Lights cloth sway strictly for Variant 4 (Aurora Veil)
  if (uVariant > 3.5 && uVariant < 4.5) {
    float wave = sin(uv.x * 7.5 + uTime * 2.4 + uSeed) * 0.14 + cos(uv.y * 4.2 - uTime * 1.8 + uSeed * 0.7) * 0.08;
    pos.z += wave * sin(uv.y * 3.14159);
  }
  // Real 45-degree chamfer bevel mask from local geometry normal (0 = flat glass face, 1 = prism bevel edge!)
  vBevelMask = smoothstep(0.95, 0.72, abs(normal.z));
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// Dedicated Optical Glass / Mirror / Stained-Light / Hex-Aegis / Fortress / Aurora / Spatial-Matrix Barrier Shader
const CRYSTAL_BARRIER_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uBuildT;
uniform float uRippleT;
uniform float uVariant; // 0=Reflect Mirror, 1=Light Screen, 2=Hex Aegis, 3=Armored Bulwark, 4=Aurora Curtain, 5=Spatial Matrix
uniform float uSeed;
uniform vec3 uColCore;
uniform vec3 uColMid;
uniform vec3 uColDeep;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying float vBevelMask;

float cbHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float cbNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(cbHash(i), cbHash(i + vec2(1.0, 0.0)), u.x),
    mix(cbHash(i + vec2(0.0, 1.0)), cbHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Analytical hexagonal honeycomb cell edge distance (0 = on hex seam, 0.5 = cell center)
float cbHexEdge(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  return 0.5 - max(abs(gv.x), dot(abs(gv), vec2(0.5, 0.8660254)));
}

void main() {
  // Hard-light bottom-to-top laser deployment clip & blazing ignition scanline!
  if (vUv.y > uBuildT) discard;
  float buildLine = smoothstep(0.09, 0.0, uBuildT - vUv.y) * smoothstep(0.99, 0.86, uBuildT);

  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  vec3 vDir = normalize(vViewPos);
  float ndv = abs(dot(n, vDir));
  float fresnel = pow(1.0 - ndv, 2.0);
  float ndl = clamp(dot(n, normalize(vec3(0.45, 0.82, 0.38))) * 0.5 + 0.5, 0.0, 1.0);

  // Subtle crisp pixel quantization on texture patterns while keeping geometric bevels razor-sharp
  vec2 qUv = floor(vUv * 48.0) / 48.0;

  // VARIANT 4: Shimmering Vertical Northern-Lights Aurora Curtain
  if (uVariant > 3.5 && uVariant < 4.5) {
    float curtainWave = sin(vUv.x * 8.0 + uTime * 1.9 + uSeed) * 0.16;
    float rayA = cbNoise(vec2(qUv.x * 11.5 + curtainWave + uSeed, uTime * 0.42));
    float rayB = cbNoise(vec2(qUv.x * 23.0 - uTime * 0.55 + uSeed * 1.7, qUv.y * 2.2 - uTime * 0.9));
    float pillars = smoothstep(0.24, 0.84, rayA * 0.65 + rayB * 0.35);
    float vFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.28 + rayA * 0.32, vUv.y);
    float hFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    vec3 aurBot = vec3(0.22, 0.96, 0.62); // Arctic emerald base
    vec3 aurMid = vec3(0.16, 0.85, 0.98); // Electric turquoise mid
    vec3 aurTop = vec3(0.76, 0.42, 0.98); // Ethereal violet zenith
    vec3 col = mix(aurBot, aurMid, smoothstep(0.12, 0.52, vUv.y));
    col = mix(col, aurTop, smoothstep(0.50, 0.92, vUv.y));
    col = mix(col, vec3(0.95, 1.0, 0.98), smoothstep(0.70, 0.96, pillars) * 0.45);
    float alpha = (0.28 + pillars * 0.72) * vFade * hFade * uOpacity;
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(col + vec3(buildLine * 0.7), clamp(alpha, 0.0, 0.90));
    return;
  }

  // VARIANT 5: Spatial Coordinate Matrix Wall (Trick Room / Psychic Terrain / Gravity)
  if (uVariant > 4.5) {
    vec2 gridUv = qUv * vec2(4.0, 6.0);
    vec2 gf = abs(fract(gridUv) - 0.5);
    float gridLine = smoothstep(0.42, 0.485, max(gf.x, gf.y));
    float pulse = 0.5 + 0.5 * sin((qUv.x + qUv.y) * 14.0 - uTime * 5.2 + uSeed);
    float border = max(vBevelMask, smoothstep(0.42, 0.49, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))));
    vec3 glassTint = mix(uColDeep * 0.55, uColMid, 0.32 + fresnel * 0.55 + pulse * 0.18);
    vec3 col = mix(glassTint, uColCore, clamp(gridLine * 0.85 + border * 0.92 + buildLine, 0.0, 1.0));
    float alpha = clamp((0.28 + gridLine * 0.54 + border * 0.56 + fresnel * 0.28 + buildLine) * uOpacity, 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // Shared precision hexagonal honeycomb & bevel frame detection for glass walls & shields
  float hexD = cbHexEdge(qUv * vec2(4.2, 6.8) + vec2(uSeed * 0.3, 0.0));
  float hexLine = smoothstep(0.068, 0.015, hexD);
  float borderMask = max(vBevelMask, smoothstep(0.44, 0.495, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))));

  // VARIANT 0: REFLECT MIRROR GLASS WALL (reflect / reflect_screen)
  // Crisp reflective sky-to-horizon mirror tint + twin sweeping diagonal glass glints + kinetic shock ripples!
  if (uVariant < 0.5) {
    vec3 reflectHorizon = mix(uColDeep * 0.65, uColMid * 1.15, smoothstep(0.12, 0.68, vUv.y));
    vec3 reflectSky = mix(reflectHorizon, vec3(0.86, 0.95, 1.0), smoothstep(0.56, 0.95, vUv.y) * 0.65);

    // Twin diagonal polished-mirror specular sweeps gliding smoothly across the glass face
    float sweepPhase = fract(uTime * 0.38 + uSeed * 0.17) * 2.6 - 0.8;
    float diag = vUv.x * 1.15 - vUv.y * 0.62;
    float glintA = smoothstep(0.18, 0.015, abs(diag - sweepPhase));
    float glintB = smoothstep(0.09, 0.01, abs(diag - (sweepPhase - 0.32))) * 0.65;
    float mirrorSheen = clamp(glintA + glintB, 0.0, 1.0);

    // Expanding concentric kinetic deflection ripple across the mirror honeycomb
    float rDist = length((vUv - vec2(0.5, 0.48)) * vec2(1.0, 1.35));
    float ripWave = smoothstep(0.14, 0.0, abs(rDist - fract(uRippleT * 0.65 + uSeed * 0.11) * 0.95));
    float hexGlow = hexLine * (0.34 + ripWave * 0.95 + mirrorSheen * 0.45);

    // Subtle iridescent prism dispersion along Fresnel rim & chamfered glass bevels
    vec3 prismShift = vec3(
      0.5 + 0.5 * sin(fresnel * 6.0 + vUv.y * 4.0 + uTime * 2.2),
      0.5 + 0.5 * sin(fresnel * 6.0 + vUv.y * 4.0 + uTime * 2.2 + 2.1),
      0.5 + 0.5 * sin(fresnel * 6.0 + vUv.y * 4.0 + uTime * 2.2 + 4.2)
    );
    vec3 bevelCol = mix(uColCore, mix(uColCore, prismShift, 0.38), fresnel * 0.75) * (0.85 + ndl * 0.45);

    vec3 faceCol = reflectSky;
    faceCol = mix(faceCol, uColCore, clamp(hexGlow * 0.72 + mirrorSheen * 0.78 + ripWave * 0.42, 0.0, 1.0));
    faceCol += prismShift * fresnel * 0.24;
    vec3 col = mix(faceCol, bevelCol, clamp(borderMask * 0.92, 0.0, 1.0)) + vec3(buildLine * 0.95);
    float alpha = clamp((0.46 + hexGlow * 0.34 + mirrorSheen * 0.34 + fresnel * 0.28 + borderMask * 0.46 + buildLine) * uOpacity, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // VARIANT 1: GOLDEN CATHEDRAL LIGHT SCREEN (light_screen)
  // Warm radiant gold-to-rose stained prism glass + vertical sunlit caustic curtains + floating diamond sparkles!
  if (uVariant < 1.5) {
    float shaftA = 0.5 + 0.5 * sin(qUv.x * 16.0 + uTime * 2.2 + uSeed);
    float shaftB = cbNoise(vec2(qUv.x * 9.0 + uSeed, qUv.y * 1.4 + uTime * 1.3));
    float lightShaft = smoothstep(0.32, 0.88, shaftA * 0.55 + shaftB * 0.45) * smoothstep(0.0, 0.28, vUv.y);
    float sparkle = step(0.94, cbHash(floor(vUv * 28.0) + floor(uTime * 4.0)));
    vec3 glassGrad = mix(uColDeep, uColMid, smoothstep(0.08, 0.72, vUv.y));
    glassGrad = mix(glassGrad, uColCore, smoothstep(0.62, 0.98, vUv.y) * 0.65);
    vec3 faceCol = mix(glassGrad, uColCore, clamp(lightShaft * 0.62 + hexLine * 0.38 + sparkle * 0.85, 0.0, 1.0));
    vec3 bevelCol = mix(uColMid, vec3(1.0, 0.99, 0.90), 0.65 + ndl * 0.35);
    vec3 col = mix(faceCol, bevelCol, borderMask * 0.92) + vec3(buildLine * 0.95);
    float alpha = clamp((0.42 + lightShaft * 0.32 + hexLine * 0.28 + borderMask * 0.48 + fresnel * 0.24 + buildLine) * uOpacity, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // VARIANT 3: ARMORED FORTRESS / MOLTEN BULWARK / TOXIC BUNKER / KING'S SHIELD
  // Dense dark forged metallic-obsidian shield core with glowing molten/toxic/gold hex veins + specular bevel frame!
  if (uVariant > 2.5 && uVariant < 3.5) {
    float pulse = 0.62 + 0.38 * sin(uTime * 5.8 - length(vUv - 0.5) * 12.0 + uSeed);
    float vein = hexLine * pulse;
    vec3 armorCore = uColDeep * (0.42 + ndl * 0.48);
    vec3 veinCol = mix(uColMid, uColCore, smoothstep(0.35, 0.92, vein));
    vec3 faceCol = mix(armorCore, veinCol, clamp(vein * 0.95, 0.0, 1.0));
    float specRim = pow(ndl, 3.0) * 0.45;
    vec3 bevelCol = mix(uColMid, uColCore, 0.52 + fresnel * 0.35) + vec3(specRim);
    vec3 col = mix(faceCol, bevelCol, borderMask * 0.94) + vec3(buildLine * 0.9);
    float alpha = clamp((0.84 + borderMask * 0.14 + vein * 0.12) * uOpacity, 0.0, 0.98);
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // VARIANT 2: HARD-LIGHT HEXAGONAL AEGIS & TACTICAL CHEVRON GUARD (protect, detect, wide_guard, quick_guard, safeguard, barrier)
  float radD = length(vUv - 0.5);
  float pulseWave = smoothstep(0.16, 0.0, abs(radD - fract(uTime * 0.72 + uSeed * 0.13) * 0.75));
  float chevron = smoothstep(0.12, 0.02, abs(fract((vUv.y - abs(vUv.x - 0.5) * 0.65) * 2.4 - uTime * 0.55) - 0.5)) * 0.38;
  float energyGrid = hexLine * (0.52 + pulseWave * 0.85) + chevron;
  vec3 coreBody = mix(uColDeep * 0.72, uColMid, 0.46 + ndl * 0.25 + fresnel * 0.42);
  vec3 faceCol = mix(coreBody, uColCore, clamp(energyGrid * 0.78 + pulseWave * 0.35, 0.0, 1.0));
  vec3 bevelCol = mix(uColMid, uColCore, 0.72 + fresnel * 0.28) * (0.85 + ndl * 0.35);
  vec3 col = mix(faceCol, bevelCol, borderMask * 0.94) + vec3(buildLine * 0.95);
  float alpha = clamp((0.40 + energyGrid * 0.38 + borderMask * 0.50 + fresnel * 0.26 + buildLine) * uOpacity, 0.0, 0.95);
  gl_FragColor = vec4(col, alpha);
}
`;

const ELEMENTAL_STREAM_VERT = /* glsl */ `
uniform float uTime;
uniform float uWobble;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vec3 pos = position;
  float h = clamp(uv.y, 0.0, 1.0);
  if (uWobble > 0.001) {
    float env = sin(h * 3.14159);
    // Multi-frequency irrational organic turbulence (never periodic copy-paste waves!)
    float nA = sin(h * 7.31 + pos.x * 5.17 - uTime * 13.5 + uSeed * 2.3);
    float nB = cos(h * 12.83 - pos.x * 8.63 - uTime * 18.2 - uSeed * 1.7);
    pos.x += (nA * 0.65 + nB * 0.35) * uWobble * env;
    pos.y += (nB * 0.5 + sin(pos.x * 6.41 + uTime * 9.1 + uSeed) * 0.5) * uWobble * 0.65 * env;
    pos.z += (nB * 0.65 - nA * 0.35) * uWobble * env;
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// Unified non-repeating multi-octave procedural pixel FBM shaders:
// mode 0=flame, 1=ocean water/hydro jet, 2=blizzard squall, 3=wind ribbon, 4=plasma/ice beam!
const ELEMENTAL_STREAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uMode;
uniform float uSeed;
uniform vec3 uColCore;
uniform vec3 uColMid;
uniform vec3 uColDeep;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewPos;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float val = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    val += amp * vNoise(p);
    p = rot * p * 2.07 + vec2(17.3, 9.7);
    amp *= 0.48;
  }
  return val;
}

void main() {
  // Crisp pixel-art world-space + UV quantization so every meter is 100% unique (ZERO periodic copy-paste stamps!)
  vec3 qW = floor(vWorldPos * 8.0) / 8.0;
  vec2 qUv = vec2(floor(vUv.x * 48.0) / 48.0, floor(vUv.y * 40.0) / 40.0);
  float u = qUv.x;
  float v = qUv.y;

  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  vec3 vDir = normalize(vViewPos);
  float fresnel = pow(1.0 - abs(dot(n, vDir)), 1.5);

  if (uMode < 0.5) {
    // MODE 0: Non-repeating turbulent volumetric flame stream (world-warped FBM tongues -> ragged crimson tips)
    vec2 fCoord = vec2(qW.x * 0.85 + qW.z * 0.62 + u * 2.4, v * 5.2 - uTime * 4.8) + vec2(uSeed * 3.1, uSeed * 1.7);
    float warp = fbm(fCoord * 0.85);
    float nFire = fbm(fCoord * 1.45 + vec2(warp * 1.6, -uTime * 1.4));
    float turb = nFire * 2.0 - 1.0;
    float edgeMask = smoothstep(0.0, 0.14, v) * smoothstep(1.0, 0.46 + nFire * 0.38, v);
    if (edgeMask < 0.14) discard;
    float heat = clamp((1.0 - v * 0.68) + turb * 0.34 - fresnel * 0.26, 0.0, 1.0);
    float celHeat = floor(heat * 4.5) / 4.0;
    vec3 col = mix(uColDeep, uColMid, smoothstep(0.16, 0.58, celHeat));
    col = mix(col, uColCore, smoothstep(0.62, 0.92, celHeat));
    // Cool charred soot fringe along ragged outer tips for photographic flame contrast
    col = mix(vec3(0.14, 0.11, 0.12), col, smoothstep(0.04, 0.22, heat));
    gl_FragColor = vec4(col, edgeMask * uOpacity);
    return;
  }

  if (uMode < 1.5) {
    // MODE 1: Organic churning ocean wave / pressurized hydro stream — 3-octave world-space FBM lacy whitewater!
    // ZERO periodic sin/cos blobs, ZERO segment seams, ragged splashing alpha silhouette!
    vec2 flowBase = vec2(qW.x * 0.68 - qW.z * 0.51 + u * 1.9, qW.y * 0.95 + v * 3.8 - uTime * 4.2) + vec2(uSeed * 2.7, uSeed * 4.1);
    float warpA = fbm(flowBase * 0.72 + vec2(0.0, -uTime * 1.1));
    float swellN = fbm(flowBase * 1.15 + vec2(warpA * 1.8, -warpA * 1.2));
    float laceN = fbm(flowBase * 2.65 + vec2(-warpA * 2.1, uTime * 1.6));

    // Irregular lacy breaking-crest foam + streaky racing filaments (never uniform circular dots!)
    float crestBand = smoothstep(0.54, 0.92, v + (swellN - 0.5) * 0.42);
    float laceFilaments = smoothstep(0.56, 0.78, laceN * 0.68 + swellN * 0.32) * (0.35 + 0.65 * v);
    float foam = clamp(max(crestBand * smoothstep(0.32, 0.72, laceN + 0.18), laceFilaments * 0.85), 0.0, 1.0);

    // Ragged organic liquid edge erosion instead of sharp geometric box borders!
    float sideFade = smoothstep(0.0, 0.14 + (1.0 - swellN) * 0.12, vUv.x) * smoothstep(1.0, 0.86 - (1.0 - swellN) * 0.12, vUv.x);
    float baseFade = smoothstep(0.0, 0.10 + (1.0 - laceN) * 0.12, vUv.y);
    float tipErode = smoothstep(1.0, 0.82 - laceN * 0.16, vUv.y);

    float ndl = clamp(dot(n, normalize(vec3(0.45, 0.82, 0.38))) * 0.5 + 0.5, 0.0, 1.0);
    float waterShade = floor(clamp(ndl * 0.56 + v * 0.28 + swellN * 0.28 + fresnel * 0.22, 0.0, 1.0) * 4.0) / 3.8;
    vec3 bodyCol = mix(uColDeep, uColMid, smoothstep(0.14, 0.82, waterShade));
    // Crisp sunlit wave specular shimmer along crest ridges
    float sunSparkle = pow(ndl, 5.0) * smoothstep(0.45, 0.85, swellN) * 0.30;
    vec3 col = mix(bodyCol, uColCore, smoothstep(0.34, 0.76, foam)) + vec3(sunSparkle);
    float alpha = (0.64 + foam * 0.34) * sideFade * baseFade * tipErode * uOpacity;
    if (alpha < 0.1) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
    return;
  }

  vec3 sunDir = normalize(vec3(0.45, 0.82, 0.38));
  float ndl = clamp(dot(n, sunDir) * 0.5 + 0.5, 0.0, 1.0);
  vec3 halfVec = normalize(sunDir + vDir);
  float specGlint = pow(max(0.0, dot(n, halfVec)), 14.0);

  if (uMode < 2.5) {
    // MODE 2: Volumetric sunlit Blizzard snow-squall (LIT_3D_V2 directional cel-shading + glacial rim!)
    vec2 sqP = vec2(qW.x * 0.45 + qW.z * 0.45 + u * 2.8 + v * 2.4 - uTime * 3.6, v * 3.6 - uTime * 1.4) + vec2(uSeed * 2.1, 0.0);
    float nSq = fbm(sqP * 1.35);
    float env = smoothstep(0.0, 0.18, v) * smoothstep(1.0, 0.62, v);
    float density = smoothstep(0.22, 0.74, nSq) * env;
    if (density < 0.12) discard;
    float snowLit = floor(clamp(ndl * 0.58 + nSq * 0.36 + fresnel * 0.22, 0.0, 1.0) * 4.0) / 3.6;
    vec3 col = mix(uColDeep, uColMid, smoothstep(0.18, 0.62, snowLit));
    col = mix(col, uColCore, smoothstep(0.58, 0.94, snowLit + specGlint * 0.45));
    gl_FragColor = vec4(col, clamp(density * uOpacity, 0.0, 0.92));
    return;
  }

  if (uMode < 3.5) {
    // MODE 3: 3D Volumetric aerodynamic wind-shear / mist flow (LIT_3D_V2 cylindrical wrap lighting + Fresnel catchlight!)
    vec2 wP = vec2(v * 3.4 - uTime * 5.2 + uSeed, u * 4.5 + qW.y * 0.6);
    float nW = fbm(wP * 1.25);
    float env = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x) * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    float mask = smoothstep(0.24, 0.68, nW + 0.12) * env;
    if (mask < 0.1) discard;
    float windLit = floor(clamp(ndl * 0.62 + nW * 0.32 + fresnel * 0.26, 0.0, 1.0) * 4.0) / 3.6;
    vec3 col = mix(uColDeep, uColMid, smoothstep(0.14, 0.58, windLit));
    col = mix(col, uColCore, smoothstep(0.56, 0.92, windLit + specGlint * 0.42));
    gl_FragColor = vec4(col, mask * uOpacity);
    return;
  }

  if (uMode < 4.5) {
    // MODE 4: 3D Cylindrical helical plasma / crystalline ice / solar energy beam (LIT_3D_V2 volume core + specular ridge!)
    vec2 pCoord = vec2(u * 3.2 - v * 4.8 + uTime * 4.6 + uSeed, v * 6.5 - uTime * 6.2);
    float nP = fbm(pCoord * 1.35);
    float helix = 0.5 + 0.5 * sin(u * 12.56 - v * 18.0 + uTime * 22.0 + nP * 3.2 + uSeed);
    float coreVol = pow(clamp(1.0 - fresnel, 0.0, 1.0), 1.25);
    float band = clamp(0.22 + ndl * 0.34 + helix * 0.28 + nP * 0.24 + coreVol * 0.26, 0.0, 1.0);
    float endFade = smoothstep(0.0, 0.05, v) * smoothstep(1.0, 0.94, v);
    vec3 col = mix(uColDeep, uColMid, smoothstep(0.16, 0.58, band));
    col = mix(col, uColCore, smoothstep(0.56, 0.90, band + specGlint * 0.48));
    gl_FragColor = vec4(col, clamp((0.64 + band * 0.36) * endFade * uOpacity, 0.0, 1.0));
    return;
  }

  if (uMode < 5.5) {
    // MODE 5: 3D Sculpted beveled kinetic blade / shock-collar / crystal wave (LIT_3D_V2 strong directional bevel light!)
    vec2 rP = vec2(qW.x * 0.82 - qW.z * 0.67 + u * 3.2 - uTime * 2.4, v * 2.6 - uTime * 4.0) + vec2(uSeed * 2.9, uSeed * 1.3);
    float nA = fbm(rP * 1.15);
    float nB = fbm(rP * 2.35 + vec2(nA * 1.4, -uTime * 1.4));
    float vEdge = smoothstep(0.0, 0.16, v) * smoothstep(1.0, 0.62 + nA * 0.22, v);
    float shard = smoothstep(0.24, 0.64, nA * 0.58 + nB * 0.42 + 0.18) * vEdge;
    if (shard < 0.14) discard;
    float litBevel = clamp(ndl * 0.64 + nB * 0.28 + fresnel * 0.24, 0.0, 1.0);
    float cel = floor(litBevel * 4.0) / 3.6;
    vec3 col = mix(uColDeep, uColMid, smoothstep(0.14, 0.58, cel));
    col = mix(col, uColCore, smoothstep(0.56, 0.92, cel + specGlint * 0.55));
    gl_FragColor = vec4(col, clamp((0.62 + shard * 0.38) * uOpacity, 0.0, 0.96));
    return;
  }

  // MODE 6: 3D Volumetric abyssal / spectral void matter (LIT_3D_V2 directional shadow sculpt + eerie rim veins!)
  vec2 vP = vec2(qW.x * 1.1 + qW.z * 0.9 - uTime * 2.1, qW.y * 1.25 + v * 3.2 - uTime * 3.4) + vec2(uSeed * 3.7, uSeed * 2.1);
  float nV1 = fbm(vP * 1.35);
  float nV2 = fbm(vP * 2.75 + vec2(-nV1 * 2.0, uTime * 1.8));
  float tear = smoothstep(0.22, 0.66, nV1 * 0.56 + nV2 * 0.44 + fresnel * 0.36);
  if (tear < 0.16) discard;
  float voidLit = clamp(ndl * 0.55 + nV1 * 0.32 + fresnel * 0.34, 0.0, 1.0);
  float vein = smoothstep(0.60, 0.86, nV2 + fresnel * 0.42 + specGlint * 0.35);
  vec3 col = mix(uColDeep, uColMid, smoothstep(0.22, 0.68, voidLit));
  col = mix(col, uColCore, vein);
  gl_FragColor = vec4(col, clamp(tear * uOpacity, 0.0, 0.96));
}
`;

// Terrain-hugging organic FBM Ground Light Pool & Contact Occlusion Shadow shader
// Illuminates custom ShaderMaterial terrain under skills & grounds heavy constructs with soft shadows (ZERO hard circles!)
const GROUND_DECAL_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const GROUND_DECAL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uMode; // 0 = luminous elemental ground light spill, 1 = darkening ground contact shadow
uniform float uSeed;
uniform vec3 uColCore;
uniform vec3 uColMid;

varying vec2 vUv;
varying vec3 vWorldPos;

float gdHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float gdNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(gdHash(i), gdHash(i + vec2(1.0, 0.0)), u.x),
    mix(gdHash(i + vec2(0.0, 1.0)), gdHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float gdFbm(vec2 p) {
  float v = 0.0;
  v += 0.62 * gdNoise(p);
  v += 0.38 * gdNoise(p * 2.13 + vec2(13.7, 7.9));
  return v;
}

void main() {
  vec2 qW = floor(vWorldPos.xz * 7.0) / 7.0;
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float n1 = gdFbm(qW * 0.78 + vec2(uSeed * 1.7, uTime * 0.42));
  float n2 = gdFbm(qW * 1.65 - vec2(uTime * 0.58, uSeed * 2.1));
  float rTurb = r + (n1 - 0.5) * 0.30 + (n2 - 0.5) * 0.14;

  if (uMode < 0.5) {
    // Luminous bounced elemental light spill onto terrain grass / snow / rock
    float outer = pow(max(0.0, 1.0 - rTurb), 1.85);
    float core = pow(max(0.0, 1.0 - rTurb * 1.6), 2.35);
    float alpha = clamp((outer * 0.58 + core * 0.44) * uOpacity, 0.0, 0.72);
    if (alpha < 0.015) discard;
    vec3 col = mix(uColMid, uColCore, clamp(core * 1.15 + n2 * 0.16, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
    return;
  }

  if (uMode > 1.5) {
    // Mode 2: Jagged radial impact fracture / cooling ember fissure / crystalline frost crack network
    float ang = atan(p.y, p.x);
    float spokesA = abs(sin(ang * 5.0 + uSeed * 3.1 + (n1 - 0.5) * 2.4));
    float spokesB = abs(sin(ang * 9.0 - uSeed * 2.3 + (n2 - 0.5) * 3.0));
    float crackA = pow(1.0 - spokesA, 9.0);
    float crackB = pow(1.0 - spokesB, 11.0) * 0.72;
    float radFade = smoothstep(0.96, 0.22, r + (n1 - 0.5) * 0.22) * smoothstep(0.03, 0.16, r);
    float crackMask = clamp((crackA + crackB) * radFade, 0.0, 1.0);
    if (crackMask < 0.06) discard;
    vec3 col = mix(uColMid, uColCore, smoothstep(0.35, 0.85, crackMask + (1.0 - r) * 0.35));
    gl_FragColor = vec4(col, clamp(crackMask * uOpacity, 0.0, 0.86));
    return;
  }

  // Grounding contact occlusion shadow under heavy falling rocks / meteors / lances / slams
  float occ = pow(max(0.0, 1.0 - rTurb * 1.04), 1.7);
  float alpha = clamp(occ * uOpacity, 0.0, 0.52);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(vec3(0.04, 0.045, 0.075), alpha);
}
`;

export function createPhysicalSkillVfx3D(
  root: THREE.Object3D,
  particles: PhysicalParticleField3D,
  getTerrainHeight: (wx: number, wz: number) => number,
): PhysicalSkillVfx3D {
  const hasDom = typeof document !== 'undefined';
  // Shared low-poly faceted geometries (zero per-cast geometry allocation!)
  const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, false);
  const taperedCylGeo = new THREE.CylinderGeometry(0.55, 1.0, 1, 7, 1, false);
  // Realistic sculpted multi-ring faceted crystal spire & stratified basalt crag (replaces flat ConeGeometry!)
  const spikeGeo = createSculptedCrystalSpireGeometry({
    seed: 2.3,
    sides: 7,
    baseRadius: 0.44,
    leanX: 0.06,
    leanZ: -0.04,
    palette: [0x6b9ac4, 0xd4f1ff, 0xffffff],
  });
  const rockSlabGeo = createSculptedCraggyRockGeometry({
    seed: 6.1,
    sides: 8,
    baseRadius: 0.56,
    palette: [0x594e45, 0x9b8b7a, 0xd9c8b4],
  });
  const billowGeo = new THREE.DodecahedronGeometry(0.52, 0);
  const meteorGeo = new THREE.IcosahedronGeometry(0.72, 1);
  const microOrbGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const waveCrestGeo = createBreakingWaveGeometry();
  const windRibbonGeo = createWindRibbonGeometry();
  const openTubeGeo = new THREE.CylinderGeometry(1.0, 0.18, 1.0, 12, 10, false);
  openTubeGeo.translate(0, 0.5, 0);
  const beamTubeGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 12, 8, false);
  const ringArcGeo = new THREE.TorusGeometry(1.0, 0.13, 5, 16);
  ringArcGeo.rotateX(Math.PI * 0.5);
  const sonicRingGeo = new THREE.TorusGeometry(1.0, 0.14, 7, 24);
  const slashGeo = new THREE.ConeGeometry(0.18, 2.2, 4, 1);
  const shockConeGeo = createVolumetricShockConeGeometry();
  const tornadoTallGeo = createTornadoFunnelGeometry('tall');
  const tornadoBowlGeo = createTornadoFunnelGeometry('bowl');
  const crookedVineGeo = createCrookedVineGeometry();
  const crescentSlashGeo = createCrescentSlashGeometry();
  const clawTendrilGeo = createClawTendrilGeometry();
  const raggedBandGeo = createRaggedBandGeometry();
  const crystalPaneGeo = createBeveledGlassPaneGeometry();
  const hexShieldGeo = createBeveledHexShieldGeometry();
  const sculptedPetalGeo = createSculptedPetalGeometry();
  const diamondGemGeo = createFacetedDiamondGeometry();
  const snowCrystalGeo = createVolumetricSnowCrystalGeometry();
  const beveledBladeGeo = createBeveledSwordBladeGeometry();
  const gyroWheelGeo = createGyroTopGeometry();
  const sculptedBoneGeo = createSculptedBoneGeometry();
  const warhammerHeadGeo = createBeveledWarhammerHeadGeometry();
  const pincerGeo = createCrustaceanPincerGeometry();
  const beveledCubeGeo = createBeveledCubeGeometry();
  const sculptedEggGeo = createSculptedEggGeometry();
  const curvedShellShardGeo = createCurvedShellShardGeometry();
  const beveledCogwheelGeo = createBeveledCogwheelGeometry();
  const kobanCoinGeo = createKobanCoinGeometry();
  const navalAnchorGeo = createNavalAnchorGeometry();
  const chainLinkGeo = createChainLinkGeometry();
  const beveledAxeHeadGeo = createBeveledAxeHeadGeometry();
  const crossguardHiltGeo = createCrossguardHiltGeometry();
  const sculptedFistGeo = createSculptedFistGeometry();
  const bearTrapJawGeo = createBearTrapJawGeometry();
  const shellMineDomeGeo = createShellMineDomeGeometry();
  const groundDecalGeo = new THREE.PlaneGeometry(1, 1);
  groundDecalGeo.rotateX(-Math.PI * 0.5);

  const sharedGeos = [
    unitCylGeo,
    taperedCylGeo,
    spikeGeo,
    rockSlabGeo,
    billowGeo,
    meteorGeo,
    microOrbGeo,
    waveCrestGeo,
    windRibbonGeo,
    openTubeGeo,
    beamTubeGeo,
    ringArcGeo,
    sonicRingGeo,
    slashGeo,
    shockConeGeo,
    tornadoTallGeo,
    tornadoBowlGeo,
    crookedVineGeo,
    crescentSlashGeo,
    clawTendrilGeo,
    raggedBandGeo,
    crystalPaneGeo,
    hexShieldGeo,
    sculptedPetalGeo,
    diamondGemGeo,
    snowCrystalGeo,
    beveledBladeGeo,
    gyroWheelGeo,
    sculptedBoneGeo,
    warhammerHeadGeo,
    pincerGeo,
    beveledCubeGeo,
    sculptedEggGeo,
    curvedShellShardGeo,
    beveledCogwheelGeo,
    kobanCoinGeo,
    navalAnchorGeo,
    chainLinkGeo,
    beveledAxeHeadGeo,
    crossguardHiltGeo,
    sculptedFistGeo,
    bearTrapJawGeo,
    shellMineDomeGeo,
    groundDecalGeo,
  ];

  // Pooled dynamic PointLights so lighting flashes NEVER trigger WebGL shader recompiles!
  const lights: THREE.PointLight[] = [];
  const lightOwners: (VfxActor | null)[] = [];
  for (let i = 0; i < POOLED_LIGHT_COUNT; i++) {
    const pl = new THREE.PointLight(0xffffff, 0, 16, 1.6);
    pl.castShadow = false;
    pl.position.set(0, -100, 0);
    pl.userData.noGround = true;
    root.add(pl);
    lights.push(pl);
    lightOwners.push(null);
  }

  let nextLightSlot = 0;
  let pendingShake = 0;
  let pendingFovPunch = 0;
  let pendingPose: CameraFxPose3D = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0, style: 'none' };
  let activeUpdatingActor: VfxActor | null = null;
  let ctorBeatStrength = 0;
  let lastCastDurationSec = 1.6;
  let maxOrbBudget = DEFAULT_MAX_VFX_ORBS;
  let totalActiveOrbs = 0;
  let currentDecayRate = 1.0;
  const actors: VfxActor[] = [];
  const activeSkillLightsOut: ActiveSkillLight3D[] = [];
  const activeLightPool: ActiveSkillLight3D[] = Array.from({ length: 4 }, () => ({
    x: 0,
    y: -999,
    z: 0,
    radius: 1,
    r: 0,
    g: 0,
    b: 0,
    intensity: 0,
  }));
  const tmpLightColor = new THREE.Color();

  const countGroupOrbs = (grp: THREE.Object3D): number => {
    let count = 0;
    grp.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const g = obj.geometry;
        if (
          g === microOrbGeo ||
          g === billowGeo ||
          g === meteorGeo ||
          g instanceof THREE.SphereGeometry ||
          g instanceof THREE.IcosahedronGeometry ||
          g instanceof THREE.DodecahedronGeometry
        ) {
          count++;
        }
      }
    });
    return count;
  };

  const computeCrowdDecayBase = (): number => {
    const orbLoad = totalActiveOrbs / Math.max(1, maxOrbBudget);
    const actorLoad = actors.length / MAX_ACTIVE_ACTORS;
    if (actors.length <= 1 && orbLoad <= 0.85) return 1.0;
    const crowd = Math.max(orbLoad, actorLoad);
    if (crowd <= 0.25) return 1.0;
    const pressure = Math.min(1.6, (crowd - 0.25) / 0.75);
    return 1.0 + pressure * pressure * 2.4;
  };

  const enforceOrbBudget = (keepNewest = true) => {
    const minKeep = keepNewest ? 1 : 0;
    while (actors.length > minKeep && totalActiveOrbs > maxOrbBudget) {
      let victimIdx = -1;
      const limit = keepNewest ? actors.length - 1 : actors.length;
      for (let i = 0; i < limit; i++) {
        if ((actors[i].orbCount ?? 0) > 0) {
          victimIdx = i;
          break;
        }
      }
      if (victimIdx < 0) break;
      destroyActorAt(victimIdx);
    }
  };

  const addShake = (amount: number) => {
    if (activeUpdatingActor) {
      activeUpdatingActor.frameBeat = Math.max(activeUpdatingActor.frameBeat ?? 0, amount);
    } else {
      ctorBeatStrength = Math.max(ctorBeatStrength, amount);
    }
  };

  const addFovPunch = (amount: number) => {
    if (activeUpdatingActor) {
      const prev = activeUpdatingActor.frameFovHint ?? 0;
      if (Math.abs(amount) > Math.abs(prev)) {
        activeUpdatingActor.frameFovHint = Math.max(-0.6, Math.min(1.5, amount));
      }
    }
  };

  const claimLight = (actor: VfxActor, colorHex: number, distance = 16): number => {
    let slot = lightOwners.findIndex((o) => o === null);
    if (slot < 0) {
      slot = nextLightSlot;
      nextLightSlot = (nextLightSlot + 1) % POOLED_LIGHT_COUNT;
    }
    lightOwners[slot] = actor;
    lights[slot].color.setHex(colorHex);
    lights[slot].distance = distance;
    return slot;
  };

  const releaseLight = (actor: VfxActor) => {
    if (actor.lightIndex >= 0 && lightOwners[actor.lightIndex] === actor) {
      lightOwners[actor.lightIndex] = null;
      lights[actor.lightIndex].intensity = 0;
      lights[actor.lightIndex].position.set(0, -100, 0);
    }
  };

  const destroyActorAt = (idx: number) => {
    const a = actors[idx];
    if (!a) return;
    totalActiveOrbs = Math.max(0, totalActiveOrbs - (a.orbCount ?? 0));
    releaseLight(a);
    const ownedMats = new Set<THREE.Material>();
    a.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const m = obj.material;
        if (Array.isArray(m)) {
          for (const sm of m) {
            if (sm?.userData?.ownedByActor) ownedMats.add(sm);
          }
        } else if (m?.userData?.ownedByActor) {
          ownedMats.add(m);
        }
      }
    });
    root.remove(a.group);
    for (const m of a.materials) m.dispose();
    for (const m of ownedMats) m.dispose();
    if (a.geometries) {
      for (const g of a.geometries) g.dispose();
    }
    actors.splice(idx, 1);
  };

  const castMoveVfx: PhysicalSkillVfx3D['castMoveVfx'] = (params) => {
    const skill = params.skill;
    const skillType: PokemonType18 = skill?.pokemonType ?? params.skillType ?? 'normal';
    const skillId = skill?.id ?? params.skillId ?? '';
    const styleProfile = resolveMoveStyleProfile3D({
      ...(skill ?? {}),
      skillId,
      skillType,
    });
    const archetype = resolveSkillVfxArchetype3D({
      skillId,
      skillType,
      behavior: skill?.behavior,
      damageClass: skill?.damageClass,
      category: skill?.category,
      rawPower: skill?.rawPower,
      hitCount: skill?.hitCount,
      drainPct: skill?.drainPct,
      healPct: skill?.healPct,
      ailment: skill?.ailment,
      priority: skill?.priority,
    });
    const cameraStyle = resolveSkillCameraStyle3D({
      archetype,
      subStyle: styleProfile.subStyle,
      skillId,
      rawPower: skill?.rawPower,
      damageClass: skill?.damageClass,
    });
    ctorBeatStrength = 0;

    while (actors.length >= MAX_ACTIVE_ACTORS) {
      destroyActorAt(0);
    }

    const from = params.from.clone();
    const to = params.to.clone();
    const heavy = Boolean(params.heavy);
    // Organic per-cast randomization helpers so repeated casts NEVER feel copy-pasted!
    const rnd = (min: number, max: number) => min + Math.random() * (max - min);
    const randSign = () => (Math.random() < 0.5 ? -1 : 1);
    const castSeed = Math.random() * 1000;
    const castSpinSign = randSign();
    // Scale dynamically with user multiplier AND the move's authentic rawPower tier (light pokes crisp, 150+ ultimates epic!)
    const scaleBoost =
      (heavy ? 1.16 : 1.0) *
      Math.max(0.6, Math.min(2.8, params.areaMult ?? 1.0)) *
      Math.max(0.74, Math.min(1.32, styleProfile.powerScale)) *
      rnd(0.92, 1.12);
    const entityCountMult = Math.max(0.2, Math.min(6.0, params.entityCountMult ?? 1.0));
    const entityDensityMult = Math.max(0.25, Math.min(4.0, params.entityDensityMult ?? 1.0));
    const entitySizeMult = Math.max(0.25, Math.min(4.0, params.entitySizeMult ?? 1.0));
    const entitySpreadMult = 1 / Math.sqrt(entityDensityMult);
    const basePalette = styleProfile.paletteOverride ?? TYPE_VFX_PALETTE[skillType] ?? TYPE_VFX_PALETTE.normal;
    const [colBright, colMid, colDeep] = basePalette;
    const accentHex = styleProfile.paletteOverride ? colMid : (skill?.hex ?? colMid);

    const castOffset = to.clone().sub(from);
    const desiredTo = to.clone();
    const liveFromSample = new THREE.Vector3();
    let dx = to.x - from.x;
    let dz = to.z - from.z;
    let horizDist = Math.max(1.4, Math.hypot(dx, dz));
    let dirX = dx / horizDist;
    let dirZ = dz / horizDist;
    let perpX = -dirZ;
    let perpZ = dirX;
    let yaw = Math.atan2(dirX, dirZ);
    const sampleGroundY = (wx: number, wz: number) =>
      params.getSurfaceHeight ? params.getSurfaceHeight(wx, wz) : getTerrainHeight(wx, wz);
    const groundAtTo = sampleGroundY(to.x, to.z);

    // Forward mouth/muzzle anchor (`from + dir * muzzleFwd`) so directional beams/flames/lightning
    // always erupt cleanly IN FRONT of the Pokémon's face — never overlapping its back from behind!
    const muzzlePos = new THREE.Vector3();
    const computeMuzzlePos = (fwdOffset = 0.56): THREE.Vector3 => {
      const clampedFwd = Math.min(fwdOffset, Math.max(0.18, horizDist * 0.32));
      muzzlePos.set(from.x + dirX * clampedFwd, from.y, from.z + dirZ * clampedFwd);
      return muzzlePos;
    };
    const syncFromToBasis = () => {
      dx = to.x - from.x;
      dz = to.z - from.z;
      horizDist = Math.max(1.4, Math.hypot(dx, dz));
      dirX = dx / horizDist;
      dirZ = dz / horizDist;
      perpX = -dirZ;
      perpZ = dirX;
      yaw = Math.atan2(dirX, dirZ);
    };

    /**
     * Tracks a moving caster Pokémon smoothly every frame:
     * - `'fluid'`: emitter nozzle (`from`) locks 100% to moving Pokémon while far tip (`to`) chases swiftly with fluid inertia.
     * - `'rigid'`: both nozzle (`from`) and beam end (`to`) translate 1:1 with the moving Pokémon.
     * - `'origin_only'`: emitter (`from`) locks to moving Pokémon while `to` stays pinned on the user-selected target.
     */
    const syncTrackedCaster = (dt: number, mode: 'fluid' | 'rigid' | 'origin_only'): number => {
      if (!params.getCasterPos) return 0;
      if (!params.getCasterPos(liveFromSample)) return 0;
      const moveDist = liveFromSample.distanceTo(from);
      from.copy(liveFromSample);
      if (mode === 'rigid') {
        to.copy(from).add(castOffset);
        syncFromToBasis();
      } else if (mode === 'fluid') {
        desiredTo.copy(from).add(castOffset);
        const chaseAlpha = dt > 0 ? 1 - Math.exp(-dt * 13.5) : 1;
        to.lerp(desiredTo, chaseAlpha);
        syncFromToBasis();
      } else {
        syncFromToBasis();
      }
      return moveDist;
    };

    const group = new THREE.Group();
    group.name = `PhysicalSkillVfx_${archetype}`;
    const materials: THREE.Material[] = [];

    const makeBasicMat = (
      color: number,
      opacity = 1.0,
      additive = false,
    ): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 0.99 || additive,
        opacity,
        depthWrite: !additive && opacity >= 0.95,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
      materials.push(m);
      return m;
    };

    const makeLambertMat = (
      color: number,
      emissive = 0x000000,
      emissiveIntensity = 0,
      opacity = 1.0,
    ): THREE.MeshLambertMaterial => {
      const m = new THREE.MeshLambertMaterial({
        color,
        emissive,
        emissiveIntensity,
        transparent: opacity < 0.99,
        opacity,
        flatShading: true,
      });
      materials.push(m);
      return m;
    };

    const makeGlossyMat = (
      color: number,
      emissive = 0x000000,
      emissiveIntensity = 0,
      shininess = 96,
      specularHex = 0xffffff,
      opacity = 1.0,
    ): THREE.MeshPhongMaterial => {
      const m = new THREE.MeshPhongMaterial({
        color,
        emissive,
        emissiveIntensity,
        shininess,
        specular: new THREE.Color(specularHex),
        transparent: opacity < 0.99,
        opacity,
        flatShading: true,
      });
      materials.push(m);
      return m;
    };

    const makeLitEnergyMat = (
      color: number,
      opacity = 0.92,
      additive = false,
      emissiveHex = color,
      emissiveIntensity = additive ? 0.56 : 0.42,
    ): THREE.MeshPhongMaterial => {
      const m = new THREE.MeshPhongMaterial({
        color,
        emissive: emissiveHex,
        emissiveIntensity,
        shininess: 108,
        specular: new THREE.Color(0xffffff),
        transparent: opacity < 0.99 || additive,
        opacity,
        depthWrite: !additive && opacity >= 0.92,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        flatShading: true,
        side: THREE.DoubleSide,
      });
      materials.push(m);
      return m;
    };

    const makeGroundDecalMat = (opts: {
      mode: 0 | 1 | 2;
      coreHex: number;
      midHex: number;
      opacity: number;
      additive?: boolean;
    }): THREE.Material => {
      const useAdd = opts.additive ?? opts.mode === 0;
      if (!hasDom) {
        return makeBasicMat(opts.mode === 1 ? 0x10121a : opts.midHex, opts.opacity, useAdd);
      }
      const sm = new THREE.ShaderMaterial({
        vertexShader: GROUND_DECAL_VERT,
        fragmentShader: GROUND_DECAL_FRAG,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        blending: useAdd ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opts.opacity },
          uMode: { value: opts.mode },
          uSeed: { value: castSeed * 0.17 + opts.mode * 5.3 },
          uColCore: { value: new THREE.Color(opts.coreHex) },
          uColMid: { value: new THREE.Color(opts.midHex) },
        },
      });
      sm.customProgramCacheKey = () => 'ground_decal_v2';
      materials.push(sm);
      return sm;
    };

    const makeElementalStreamMat = (opts: {
      mode: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      coreHex: number;
      midHex: number;
      deepHex: number;
      wobble?: number;
      additive?: boolean;
      opacity?: number;
    }): THREE.Material => {
      if (!hasDom) {
        return makeBasicMat(opts.midHex, opts.opacity ?? 0.88, Boolean(opts.additive));
      }
      const sm = new THREE.ShaderMaterial({
        vertexShader: ELEMENTAL_STREAM_VERT,
        fragmentShader: ELEMENTAL_STREAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opts.opacity ?? 0.92 },
          uMode: { value: opts.mode },
          uWobble: { value: opts.wobble ?? 0 },
          uSeed: { value: castSeed * 0.13 + opts.mode * 2.7 },
          uColCore: { value: new THREE.Color(opts.coreHex) },
          uColMid: { value: new THREE.Color(opts.midHex) },
          uColDeep: { value: new THREE.Color(opts.deepHex) },
        },
      });
      sm.customProgramCacheKey = () => 'elem_stream_v2';
      materials.push(sm);
      return sm;
    };

    const syncStreamMat = (mat: THREE.Material, timeVal: number, opacityVal: number) => {
      if (mat instanceof THREE.ShaderMaterial) {
        mat.uniforms.uTime.value = timeVal;
        mat.uniforms.uOpacity.value = opacityVal;
      } else {
        (mat as THREE.MeshBasicMaterial).opacity = opacityVal;
      }
    };

    const makeCrystalBarrierMat = (opts: {
      variant: 0 | 1 | 2 | 3 | 4 | 5;
      coreHex: number;
      midHex: number;
      deepHex: number;
      additive?: boolean;
      opacity?: number;
    }): THREE.Material => {
      const useAdd = opts.additive ?? opts.variant === 4;
      if (!hasDom) {
        return makeBasicMat(opts.midHex, opts.opacity ?? 0.85, useAdd);
      }
      const sm = new THREE.ShaderMaterial({
        vertexShader: CRYSTAL_BARRIER_VERT,
        fragmentShader: CRYSTAL_BARRIER_FRAG,
        transparent: true,
        depthWrite: opts.variant === 3,
        side: THREE.DoubleSide,
        blending: useAdd ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opts.opacity ?? 0.92 },
          uBuildT: { value: 1.0 },
          uRippleT: { value: 0.0 },
          uVariant: { value: opts.variant },
          uSeed: { value: castSeed * 0.19 + opts.variant * 3.1 },
          uColCore: { value: new THREE.Color(opts.coreHex) },
          uColMid: { value: new THREE.Color(opts.midHex) },
          uColDeep: { value: new THREE.Color(opts.deepHex) },
        },
      });
      sm.customProgramCacheKey = () => 'crystal_barrier_v1';
      materials.push(sm);
      return sm;
    };

    const syncCrystalBarrierMat = (
      mat: THREE.Material,
      timeVal: number,
      opacityVal: number,
      buildT = 1.0,
      rippleT = timeVal,
    ) => {
      if (mat instanceof THREE.ShaderMaterial && mat.uniforms.uBuildT) {
        mat.uniforms.uTime.value = timeVal;
        mat.uniforms.uOpacity.value = opacityVal;
        mat.uniforms.uBuildT.value = Math.max(0.01, Math.min(1.02, buildT));
        mat.uniforms.uRippleT.value = rippleT;
      } else {
        syncStreamMat(mat, timeVal, opacityVal);
      }
    };

    let actor: VfxActor;

    // -------------------------------------------------------------------------
    // 1. FIRE JET — Roaring stream of boiling pixel small-orbs ("小圆球火焰流") + rising ash puffs!
    // -------------------------------------------------------------------------
    if (archetype === 'fire_jet') {
      const duration = 1.95 * styleProfile.durationScale;
      const jetOrbMats = createPixelOrbPaletteMats(
        makeBasicMat,
        makeLambertMat,
        colBright,
        colMid,
        colDeep,
        0x3b2d2a,
      );

      // Blazing mouth ignition orb anchored directly at the live Pokémon muzzle (children[0])!
      const muzzleOrb = new THREE.Mesh(microOrbGeo, jetOrbMats.coreMat);
      muzzleOrb.visible = false;
      group.add(muzzleOrb);

      // 26 continuous streaming small round flame orbs erupting from mouth -> flaring at target -> curling into ash tips!
      const streamCount = 26;
      const streamOrbs: {
        mesh: THREE.Mesh;
        u0: number;
        travelDur: number;
        swirlAng: number;
        swirlSpd: number;
        spreadFrac: number;
        riseMax: number;
        baseSc: number;
        wobPh: number;
      }[] = [];
      for (let i = 0; i < streamCount; i++) {
        const mesh = new THREE.Mesh(microOrbGeo, jetOrbMats.coreMat);
        mesh.visible = false;
        group.add(mesh);
        streamOrbs.push({
          mesh,
          u0: i / streamCount,
          travelDur: rnd(0.42, 0.58),
          swirlAng: i * 2.39996 + rnd(-0.25, 0.25),
          swirlSpd: randSign() * rnd(5.0, 9.5),
          spreadFrac: rnd(0.22, 1.0),
          riseMax: rnd(0.55, 1.65) * Math.min(1.8, scaleBoost),
          baseSc: rnd(0.68, 1.24) * Math.min(1.85, scaleBoost),
          wobPh: rnd(0, Math.PI * 2),
        });
      }

      // 10 billowing rising ember & dark thermal smoke micro-orbs curling above the impact zone
      const smokeCount = 10;
      const smokePuffs: {
        mesh: THREE.Mesh;
        delay: number;
        travelDur: number;
        lat: number;
        rise: number;
        baseR: number;
        isEmber: boolean;
      }[] = [];
      for (let i = 0; i < smokeCount; i++) {
        const isEmber = i % 3 === 0;
        const mesh = new THREE.Mesh(microOrbGeo, isEmber ? jetOrbMats.midMat : jetOrbMats.smokeMat);
        mesh.visible = false;
        group.add(mesh);
        smokePuffs.push({
          mesh,
          delay: (i / smokeCount) * 0.42 + rnd(0, 0.08),
          travelDur: rnd(0.55, 0.85),
          lat: rnd(-0.75, 0.75) * 1.25 * scaleBoost,
          rise: (isEmber ? rnd(0.9, 1.8) : rnd(1.7, 3.0)) * scaleBoost,
          baseR: (isEmber ? rnd(0.52, 0.82) : rnd(0.75, 1.25)) * Math.min(1.8, scaleBoost),
          isEmber,
        });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          syncTrackedCaster(dt, 'fluid');
          const streamActive = age < duration - 0.38;
          const reachT = easeOutCubic(Math.min(1, age / 0.28));
          const endFade = Math.min(1, (1 - p) / 0.22);
          jetOrbMats.setFade(endFade);

          // Continuous mouth muzzle -> target stream of crisp cel-shaded small orbs (ZERO rigid flat cone!)
          const mzl = computeMuzzlePos(0.58);
          muzzleOrb.visible = streamActive && endFade > 0.04;
          muzzleOrb.position.copy(mzl);
          muzzleOrb.scale.setScalar((0.74 + 0.22 * Math.sin(age * 38)) * Math.min(1.6, scaleBoost) * endFade);
          const streamStopAge = Math.max(0.25, duration - 0.38);
          for (const so of streamOrbs) {
            const rawPhase = age / so.travelDur + so.u0;
            const cycleIdx = Math.floor(rawPhase);
            const u = rawPhase - cycleIdx;
            if (age < so.u0 * 0.26) {
              so.mesh.visible = false;
              continue;
            }
            if (!streamActive) {
              const lastEmitCycle = Math.floor(streamStopAge / so.travelDur + so.u0);
              if (cycleIdx > lastEmitCycle) {
                so.mesh.visible = false;
                continue;
              }
            }
            const travelU = Math.min(1, u * 1.06);
            const along = travelU * reachT;
            const coneSpread = (0.09 + Math.pow(travelU, 1.15) * 0.82) * Math.min(1.9, scaleBoost) * so.spreadFrac;
            const ang = so.swirlAng + age * so.swirlSpd + travelU * 3.8;
            const latOff = Math.cos(ang) * coneSpread;
            const verOff = Math.sin(ang) * coneSpread * 0.78 + Math.pow(travelU, 1.8) * so.riseMax;
            const px = THREE.MathUtils.lerp(mzl.x, to.x, along) + perpX * latOff;
            const pz = THREE.MathUtils.lerp(mzl.z, to.z, along) + perpZ * latOff;
            const py = THREE.MathUtils.lerp(mzl.y, to.y + 0.28, along) + verOff;
            so.mesh.position.set(px, py, pz);

            // Thermal color progression along the jet: blazing core -> orange mid -> crimson flare -> ash tip
            so.mesh.material =
              travelU < 0.24
                ? jetOrbMats.coreMat
                : travelU < 0.64
                  ? jetOrbMats.midMat
                  : travelU < 0.86
                    ? jetOrbMats.deepMat
                    : jetOrbMats.smokeMat;

            const birth = Math.min(1, travelU / 0.1);
            const tailShrink = Math.max(0, 1 - Math.pow(Math.max(0, (travelU - 0.62) / 0.38), 1.35));
            const pulse = 0.86 + 0.22 * Math.sin(age * 20 + so.wobPh);
            const sc = so.baseSc * (0.48 + travelU * 0.92) * birth * tailShrink * pulse * Math.max(0.15, endFade);
            so.mesh.visible = sc > 0.04 && endFade > 0.04;
            if (so.mesh.visible) {
              so.mesh.scale.setScalar(sc);
            }
          }

          emitAcc += dt;
          if (streamActive && emitAcc >= 0.05) {
            emitAcc = 0;
            particles.spawnBurst({
              x: mzl.x + dirX * 0.25,
              y: mzl.y + 0.08,
              z: mzl.z + dirZ * 0.25,
              kind: PARTICLE_KIND.FIRE,
              count: 9,
              speedMin: Math.max(9, horizDist * 1.4),
              speedMax: Math.max(13, horizDist * 2.1),
              dirX,
              dirY: 0.06,
              dirZ,
              upBias: 1.4,
              spread: 0.28 * scaleBoost,
              radiusMin: 0.11,
              radiusMax: 0.22,
              lifeMin: 0.5,
              lifeMax: 1.0,
              palette: [colBright, colMid, colDeep],
            });
            if (age > 0.18) {
              particles.spawnBurst({
                x: to.x + (Math.random() - 0.5) * 1.4,
                y: to.y + 0.35,
                z: to.z + (Math.random() - 0.5) * 1.4,
                kind: PARTICLE_KIND.STEAM,
                count: 5,
                speedMin: 0.8,
                speedMax: 2.4,
                upBias: 3.8,
                radiusMin: 0.18,
                radiusMax: 0.34,
                lifeMin: 0.7,
                lifeMax: 1.35,
                palette: [0x3d302c, 0x564640, 0x261f1e],
              });
            }
          }

          for (const pf of smokePuffs) {
            if (age < pf.delay) {
              pf.mesh.visible = false;
              continue;
            }
            const elapsed = age - pf.delay;
            const cycleIdx = Math.floor(elapsed / pf.travelDur);
            if (!streamActive && cycleIdx > Math.floor((duration - 0.38 - pf.delay) / pf.travelDur)) {
              pf.mesh.visible = false;
              continue;
            }
            const localT = (elapsed % pf.travelDur) / pf.travelDur;
            const u = 0.28 + easeOutCubic(localT) * 0.78;
            const px = from.x + dx * Math.min(1, u) + perpX * pf.lat * u;
            const pz = from.z + dz * Math.min(1, u) + perpZ * pf.lat * u;
            const py = THREE.MathUtils.lerp(from.y, to.y + 0.3, Math.min(1, u)) + Math.pow(localT, 1.35) * pf.rise;
            pf.mesh.position.set(px, py, pz);
            const envP = Math.sin(localT * Math.PI) * endFade;
            const rad = pf.baseR * (0.35 + envP * 0.92);
            pf.mesh.visible = rad > 0.04 && envP > 0.04;
            if (pf.mesh.visible) {
              pf.mesh.scale.setScalar(rad);
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const lx = THREE.MathUtils.lerp(from.x, to.x, reachT * 0.75);
            const lz = THREE.MathUtils.lerp(from.z, to.z, reachT * 0.75);
            pl.position.set(lx, THREE.MathUtils.lerp(from.y, to.y, reachT * 0.75) + 1.2, lz);
            const flicker = 0.78 + 0.22 * Math.sin(age * 46);
            pl.intensity = Math.max(0, endFade * 5.2 * flicker * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff7b24, 16);
    }

    // -------------------------------------------------------------------------
    // 2. WATER JET — Single continuous seamless non-repeating world-FBM pressurized hydro stream + foaming impact crown!
    // -------------------------------------------------------------------------
    else if (archetype === 'water_jet') {
      const duration = 1.85;
      const outerMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xf4fdff,
        midHex: 0x35a8f6,
        deepHex: 0x0e4f96,
        wobble: 0.1,
        additive: false,
        opacity: 0.92,
      });
      const innerMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xffffff,
        midHex: 0x8be4ff,
        deepHex: 0x1e88e5,
        wobble: 0.06,
        additive: true,
        opacity: 0.74,
      });
      // Single continuous tapering tubes (ZERO disconnected copy-paste repeating segments!)
      const streamOuter = new THREE.Mesh(openTubeGeo, outerMat);
      const streamInner = new THREE.Mesh(openTubeGeo, innerMat);
      group.add(streamOuter, streamInner);

      const crownCount = 10;
      const crownMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xffffff,
        midHex: 0x62ccf8,
        deepHex: 0x1a72c4,
        wobble: 0.05,
        additive: false,
        opacity: 0.9,
      });
      const crownSpikes: { mesh: THREE.Mesh; ang: number; tilt: number; hMult: number }[] = [];
      const crownPhase = rnd(0, Math.PI * 2);
      for (let i = 0; i < crownCount; i++) {
        const ang = crownPhase + (i / crownCount) * Math.PI * 2 + rnd(-0.26, 0.26);
        const m = new THREE.Mesh(spikeGeo, crownMat);
        m.visible = false;
        group.add(m);
        crownSpikes.push({ mesh: m, ang, tilt: rnd(0.35, 0.82), hMult: rnd(0.65, 1.45) });
      }
      const splashRingMat = makeBasicMat(0xb8f2ff, 0.8, false);
      const splashRing = new THREE.Mesh(ringArcGeo, splashRingMat);
      splashRing.visible = false;
      group.add(splashRing);

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          syncTrackedCaster(dt, 'fluid');
          const reachT = easeOutCubic(Math.min(1, age / 0.22));
          const fade = Math.max(0, 1 - Math.pow(Math.max(0, (p - 0.72) / 0.28), 1.5));

          const mzlW = computeMuzzlePos(0.56);
          TMP_B.lerpVectors(mzlW, to, reachT);
          TMP_DIR.subVectors(TMP_B, mzlW);
          const curLen = Math.max(0.25, TMP_DIR.length());
          TMP_DIR.multiplyScalar(1 / curLen);
          TMP_QUAT.setFromUnitVectors(UP_VEC, TMP_DIR);

          const baseWaterR = (0.72 + 0.1 * Math.sin(age * 28)) * Math.min(2.0, scaleBoost);
          streamOuter.visible = fade > 0.04;
          streamOuter.position.copy(mzlW);
          streamOuter.quaternion.copy(TMP_QUAT);
          streamOuter.scale.set(baseWaterR, curLen, baseWaterR);
          syncStreamMat(outerMat, age * 1.45, fade * 0.92);

          streamInner.visible = fade > 0.04;
          streamInner.position.copy(mzlW);
          streamInner.quaternion.copy(TMP_QUAT);
          streamInner.scale.set(baseWaterR * 0.56, curLen * 0.96, baseWaterR * 0.56);
          syncStreamMat(innerMat, age * 1.85 + 0.9, fade * 0.72);

          // Roaring foaming splash crown & surging whitewater ring at impact point (zero smooth oval spheres!)
          const impactT = Math.max(0, (age - 0.16) / (duration - 0.2));
          if (impactT > 0 && impactT < 1) {
            const grow = Math.min(1, impactT * 4.2) * (1 - Math.max(0, (impactT - 0.72) / 0.28));
            const pulseW = 0.85 + Math.sin(age * 18) * 0.18;
            syncStreamMat(crownMat, age * 1.6, grow * 0.92);
            const impGroundY = sampleGroundY(to.x, to.z);
            for (const sp of crownSpikes) {
              sp.mesh.visible = true;
              const spreadR = (0.48 + Math.min(1, impactT * 2.2) * 1.35 + Math.sin(age * 14 + sp.ang) * 0.14) * scaleBoost;
              const sx = to.x + Math.cos(sp.ang) * spreadR;
              const sz = to.z + Math.sin(sp.ang) * spreadR;
              sp.mesh.position.set(sx, impGroundY - 0.12, sz);
              sp.mesh.rotation.set(Math.sin(sp.ang) * sp.tilt, -sp.ang, -Math.cos(sp.ang) * sp.tilt);
              const h = (0.85 + grow * 1.65 * pulseW) * sp.hMult * scaleBoost;
              sp.mesh.scale.set(0.46 * scaleBoost, h, 0.46 * scaleBoost);
            }
            splashRing.visible = true;
            splashRing.position.set(to.x, impGroundY + 0.14, to.z);
            const ringR = (0.85 + ((age * 2.8) % 1) * 2.4) * scaleBoost;
            splashRing.scale.set(ringR, 0.55, ringR);
            splashRingMat.opacity = Math.max(0, (1 - ((age * 2.8) % 1)) * grow * 0.82);
          } else {
            for (const sp of crownSpikes) sp.mesh.visible = false;
            splashRing.visible = false;
          }

          emitAcc += dt;
          if (age >= 0.08 && age <= duration - 0.3 && emitAcc >= 0.055) {
            emitAcc = 0;
            // Forward pressurized muzzle spray right out of Pokémon mouth
            particles.spawnBurst({
              x: mzlW.x + dirX * 0.2,
              y: mzlW.y + 0.06,
              z: mzlW.z + dirZ * 0.2,
              kind: PARTICLE_KIND.WATER,
              count: 4,
              speedMin: 9.0,
              speedMax: 15.0,
              dirX,
              dirY: 0.08,
              dirZ,
              upBias: 0.8,
              spread: 0.25,
              radiusMin: 0.08,
              radiusMax: 0.14,
              lifeMin: 0.35,
              lifeMax: 0.72,
              palette: [0x4dabf7, 0xb8f0ff, 0xffffff],
            });
            if (age >= 0.14) {
              particles.spawnBurst({
                x: to.x,
                y: to.y + 0.45,
                z: to.z,
                kind: PARTICLE_KIND.WATER,
                count: 11,
                speedMin: 3.4,
                speedMax: 8.2,
                upBias: 4.5,
                spread: 1.6,
                radiusMin: 0.1,
                radiusMax: 0.2,
                lifeMin: 1.4,
                lifeMax: 2.8,
                palette: [0x228be6, 0x4dabf7, 0xb8f0ff, 0xffffff],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, to.y + 1.4, to.z);
            pl.intensity = Math.max(0, fade * 3.0 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x4cc9ff, 14);
    }

    // -------------------------------------------------------------------------
    // 3. SURF WAVE — Multi-stage 3D Ocean Tidal Surge (swell -> curling breaker -> crashing whitewater sheet!)
    // -------------------------------------------------------------------------
    else if (archetype === 'surf_wave') {
      const duration = 1.95;
      const waveMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xf6feff,
        midHex: 0x2299e8,
        deepHex: 0x0a4482,
        wobble: 0.035,
        additive: false,
        opacity: 0.94,
      });
      const lipMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xffffff,
        midHex: 0x7be0ff,
        deepHex: 0x1a78c8,
        wobble: 0.05,
        additive: false,
        opacity: 0.86,
      });
      const washMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xffffff,
        midHex: 0xb6f0ff,
        deepHex: 0x248ad6,
        wobble: 0.01,
        additive: false,
        opacity: 0.74,
      });

      const waveMesh = new THREE.Mesh(waveCrestGeo, waveMat);
      const lipMesh = new THREE.Mesh(waveCrestGeo, lipMat);
      const washMesh = new THREE.Mesh(waveCrestGeo, washMat);
      // Offset material seeds so wave body, curled lip & trailing whitewater wash NEVER mirror each other!
      if (lipMat instanceof THREE.ShaderMaterial) lipMat.uniforms.uSeed.value += 13.7;
      if (washMat instanceof THREE.ShaderMaterial) washMat.uniforms.uSeed.value += 29.3;
      group.add(waveMesh);
      group.add(lipMesh);
      group.add(washMesh);

      // 14 boiling 3D PIXEL_PUFF breaking whitecap foam billows tumbling along the thick curling barrel crest!
      const isMuddy = styleProfile.subStyle === 'muddy_surge' || skillId === 'muddy_water';
      const foamOrbMats = createPixelOrbPaletteMats(
        makeBasicMat,
        makeLambertMat,
        isMuddy ? 0xf5ebe0 : 0xffffff,
        isMuddy ? 0xc2a684 : 0xd0f4ff,
        isMuddy ? 0x7c5c3e : 0x38bdf8,
        isMuddy ? 0x45311e : 0x0a4482,
      );
      const foamPuffs: { mesh: THREE.Mesh; uLat: number; ph: number; sc: number }[] = [];
      for (let fi = 0; fi < 14; fi++) {
        const fm = new THREE.Mesh(microOrbGeo, fi % 3 === 0 ? foamOrbMats.coreMat : foamOrbMats.midMat);
        group.add(fm);
        foamPuffs.push({
          mesh: fm,
          uLat: ((fi + 0.5) / 14 - 0.5) * 1.85,
          ph: fi * 1.73,
          sc: rnd(0.55, 1.05) * Math.min(1.65, scaleBoost),
        });
      }

      // Start ocean swell cleanly IN FRONT of the Pokémon (never behind its back!)
      const travelStartX = from.x + dirX * 0.72;
      const travelStartZ = from.z + dirZ * 0.72;
      const travelLen = Math.max(3.5, horizDist + 1.6);
      const flipWaveX = castSpinSign; // Randomly flip asymmetric wave crest L/R per cast!
      let emitAcc = 0;
      addShake(0.36);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const prog = easeOutCubic(Math.min(1, p * 1.04));
          // Authentic 3-stage wave physics: swell rise (0..0.32) -> tall curling breaker (0.32..0.72) -> wide foaming collapse (0.72..1.0)!
          const swellIn = Math.min(1, p / 0.28);
          const crashCollapse = Math.max(0, (p - 0.62) / 0.38);
          const crestHeightEnv = Math.sin(Math.min(1, p / 0.88) * Math.PI * 0.92) * (1 - crashCollapse * 0.58) + swellIn * 0.16;
          const fade = Math.max(0, 1 - Math.pow(Math.max(0, (p - 0.72) / 0.28), 1.5));

          const waveWidth = (4.9 + prog * 2.4 + crashCollapse * 1.8) * scaleBoost;
          const waveHeight = Math.max(0.35, (0.58 + crestHeightEnv * 2.75) * scaleBoost);
          const waveDepth = (1.9 + crestHeightEnv * 1.7 + crashCollapse * 1.6) * scaleBoost;

          const cx = travelStartX + dirX * (travelLen * prog);
          const cz = travelStartZ + dirZ * (travelLen * prog);
          const cy = sampleGroundY(cx, cz);
          const cyFwd = sampleGroundY(cx + dirX * 2.2, cz + dirZ * 2.2);
          const cyBack = sampleGroundY(cx - dirX * 2.2, cz - dirZ * 2.2);
          const slopePitch = Math.max(-0.32, Math.min(0.32, Math.atan2(cyBack - cyFwd, 4.4)));
          const breakPitch = slopePitch + Math.max(0, p - 0.3) * 0.44;

          waveMesh.position.set(cx, cy - 0.26, cz);
          waveMesh.rotation.set(breakPitch, yaw, 0, 'YXZ');
          waveMesh.scale.set(waveWidth * flipWaveX, waveHeight, waveDepth);
          syncStreamMat(waveMat, age * 1.35, fade * 0.94);

          // Backlit translucent inner breaking curl slightly ahead & higher (flipped opposite for rich non-symmetric volume!)
          lipMesh.position.set(cx + dirX * (0.44 * scaleBoost), cy - 0.16 + waveHeight * 0.08, cz + dirZ * (0.44 * scaleBoost));
          lipMesh.rotation.set(breakPitch + 0.18, yaw, 0, 'YXZ');
          lipMesh.scale.set(waveWidth * 0.92 * -flipWaveX, waveHeight * 0.9, waveDepth * 0.74);
          syncStreamMat(lipMat, age * 1.75 + 0.7, fade * 0.78);

          // Wide rushing foaming whitewater wash sheet trailing low across the terrain behind the breaker!
          washMesh.position.set(cx - dirX * (1.75 * scaleBoost), cy - 0.2, cz - dirZ * (1.75 * scaleBoost));
          washMesh.rotation.set(slopePitch, yaw, 0, 'YXZ');
          washMesh.scale.set(waveWidth * 1.2 * flipWaveX, Math.max(0.28, waveHeight * 0.34), waveDepth * 1.8);
          syncStreamMat(washMat, age * 1.2 + 1.4, fade * 0.7);

          // Volumetric 3D whitecap foam billows cresting & tumbling along the breaking wave barrel!
          foamOrbMats.setFade(fade);
          for (const fp of foamPuffs) {
            fp.mesh.visible = fade > 0.04;
            const latDist = fp.uLat * waveWidth * 0.44;
            const archDrop = 1 - Math.min(0.65, fp.uLat * fp.uLat * 0.42);
            const fwdOff = waveDepth * (0.36 - fp.uLat * fp.uLat * 0.22);
            const fx = cx + perpX * latDist + dirX * fwdOff;
            const fz = cz + perpZ * latDist + dirZ * fwdOff;
            const fy = sampleGroundY(fx, fz) + waveHeight * (0.68 * archDrop) + Math.sin(age * 9 + fp.ph) * 0.18;
            fp.mesh.position.set(fx, fy, fz);
            fp.mesh.scale.setScalar(fp.sc * (0.55 + 0.55 * crestHeightEnv) * fade);
          }

          emitAcc += dt;
          if (p < 0.88 && emitAcc >= 0.032) {
            emitAcc = 0;
            // Erratic irregular sea-spray plumes bursting off random positions along the breaking crest & frothy base!
            for (let b = 0; b < 2; b++) {
              const sprayLat = (Math.random() - 0.5) * waveWidth * 0.84;
              const isCrest = b === 0;
              const sx = cx + perpX * sprayLat + dirX * (isCrest ? waveDepth * 0.34 : -waveDepth * 0.12);
              const sz = cz + perpZ * sprayLat + dirZ * (isCrest ? waveDepth * 0.34 : -waveDepth * 0.12);
              particles.spawnBurst({
                x: sx,
                y: sampleGroundY(sx, sz) + (isCrest ? waveHeight * (0.45 + Math.random() * 0.42) : 0.25),
                z: sz,
                kind: PARTICLE_KIND.WATER,
                count: isCrest ? 10 : 6,
                speedMin: isCrest ? 3.2 : 1.6,
                speedMax: isCrest ? 8.8 : 4.8,
                dirX,
                dirY: isCrest ? 0.48 : 0.18,
                dirZ,
                upBias: isCrest ? 3.4 : 1.5,
                spread: 1.45,
                radiusMin: 0.08,
                radiusMax: 0.21,
                lifeMin: 0.85,
                lifeMax: 2.1,
                palette: [0x1c7ed6, 0x5cccf8, 0xdcf7ff, 0xffffff],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            lights[actor.lightIndex].position.set(cx, cy + 2.2, cz);
            lights[actor.lightIndex].intensity = crestHeightEnv * 3.2;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x38bdf8, 16);
    }

    // -------------------------------------------------------------------------
    // 4. ICE SPEARS / BLIZZARD — Ice Beam (1.75s) OR Authentic Howling Whiteout Blizzard Squall (3.80s!)
    // -------------------------------------------------------------------------
    else if (archetype === 'ice_spears') {
      const isBlizzard = skillId === 'blizzard' || skillId === 'sheer_cold';
      const duration = isBlizzard ? 3.8 : 1.75;
      const disposableIceGeos: THREE.BufferGeometry[] = [];
      const beamSegs: THREE.Mesh[] = [];
      const beamHaloSegs: THREE.Mesh[] = [];
      const beamCoreMat = makeLitEnergyMat(0xf4feff, 0.96, false, 0x99f6ff, 0.65);
      const beamHaloMat = makeElementalStreamMat({
        mode: 4,
        coreHex: 0xffffff,
        midHex: 0x72e6ff,
        deepHex: 0x268cd8,
        wobble: 0.03,
        additive: false,
        opacity: 0.82,
      });
      const frostRings: { mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; phase: number }[] = [];
      const iceBeamDir = new THREE.Vector3(dirX, 0, dirZ).normalize();
      const iceRingQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, iceBeamDir);

      // For Blizzard: 18 swirling boiling 3D PIXEL_PUFF whiteout clouds + 16 3D beveled snow crystals + 4 helical 3D wind tubes!
      const snowOrbMats = isBlizzard
        ? createPixelOrbPaletteMats(makeBasicMat, makeLambertMat, 0xffffff, 0xd8f5ff, 0x7dd3fc, 0x3b82f6)
        : null;
      const snowCloudPuffs: { mesh: THREE.Mesh; ang0: number; r: number; h: number; spd: number; sc: number; ph: number }[] = [];
      const snowCrystalMat = makeGlossyMat(0xe8fbff, 0x7dd3fc, 0.45, 160, 0xffffff, 0.96);
      const snowCrystals: { mesh: THREE.Mesh; ang0: number; r: number; h: number; spd: number; sc: number; spin: number }[] = [];
      const blizzardWindMat = makeLitEnergyMat(0xd0f4ff, 0.82, false, 0x7dd3fc, 0.52);
      const blizzardTubes: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; radii: number[]; phase: number; rBase: number; hMax: number }[] = [];

      const beamJointZigs: { f: number; zig: number; vZig: number }[] = [];
      if (isBlizzard && snowOrbMats) {
        for (let ci = 0; ci < 18; ci++) {
          const cm = new THREE.Mesh(microOrbGeo, ci % 3 === 0 ? snowOrbMats.coreMat : ci % 2 === 0 ? snowOrbMats.midMat : snowOrbMats.deepMat);
          group.add(cm);
          snowCloudPuffs.push({
            mesh: cm,
            ang0: (ci / 18) * Math.PI * 2 + rnd(-0.2, 0.2),
            r: rnd(1.4, 5.4) * Math.min(1.65, scaleBoost),
            h: rnd(0.55, 4.4) * Math.min(1.5, scaleBoost),
            spd: castSpinSign * rnd(1.8, 3.6),
            sc: rnd(0.85, 1.85) * Math.min(1.6, scaleBoost),
            ph: rnd(0, Math.PI * 2),
          });
        }
        for (let fi = 0; fi < 16; fi++) {
          const fm = new THREE.Mesh(snowCrystalGeo, snowCrystalMat);
          group.add(fm);
          snowCrystals.push({
            mesh: fm,
            ang0: (fi / 16) * Math.PI * 2,
            r: rnd(1.2, 5.8) * Math.min(1.65, scaleBoost),
            h: rnd(0.65, 5.0) * Math.min(1.5, scaleBoost),
            spd: castSpinSign * rnd(2.2, 4.6),
            sc: rnd(0.45, 0.92) * Math.min(1.55, scaleBoost),
            spin: randSign() * rnd(3.0, 6.5),
          });
        }
        const BLIZ_PTS = 22;
        for (let ti = 0; ti < 4; ti++) {
          const g = createTaperedBoltGeometry(BLIZ_PTS, 5);
          disposableIceGeos.push(g);
          const tm = new THREE.Mesh(g, blizzardWindMat);
          group.add(tm);
          blizzardTubes.push({
            geo: g,
            mesh: tm,
            pts: Array.from({ length: BLIZ_PTS }, () => new THREE.Vector3()),
            radii: Array.from({ length: BLIZ_PTS }, () => 0.14),
            phase: (ti / 4) * Math.PI * 2,
            rBase: (2.2 + ti * 0.95) * Math.min(1.65, scaleBoost),
            hMax: (3.6 + ti * 0.85) * Math.min(1.5, scaleBoost),
          });
        }
      } else {
        const joints = 6;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= joints; i++) {
          const f = i / joints;
          const zig = i === 0 || i === joints ? 0 : (i % 2 === 0 ? 1 : -1) * rnd(0.24, 0.54) * castSpinSign;
          const vZig = i === 0 || i === joints ? 0 : rnd(-0.28, 0.3);
          beamJointZigs.push({ f, zig, vZig });
          pts.push(
            new THREE.Vector3(
              from.x + dx * f + perpX * zig,
              THREE.MathUtils.lerp(from.y, to.y + 0.4, f) + vZig,
              from.z + dz * f + perpZ * zig,
            ),
          );
        }
        for (let i = 0; i < joints; i++) {
          const c = new THREE.Mesh(unitCylGeo, beamCoreMat);
          orientSegmentBetween(c, pts[i], pts[i + 1], 0.12 * scaleBoost);
          group.add(c);
          beamSegs.push(c);

          const h = new THREE.Mesh(beamTubeGeo, beamHaloMat);
          orientSegmentBetween(h, pts[i], pts[i + 1], 0.34 * scaleBoost);
          group.add(h);
          beamHaloSegs.push(h);
        }
        for (let ri = 0; ri < 4; ri++) {
          const rMat = makeLitEnergyMat(ri % 2 === 0 ? 0xe8fbff : 0x72e6ff, 0.88, false, 0x99f6ff, 0.58);
          const rm = new THREE.Mesh(ringArcGeo, rMat);
          rm.visible = false;
          group.add(rm);
          frostRings.push({ mesh: rm, mat: rMat, phase: ri / 4 });
        }
      }

      // Ground-embedded crystalline frost clusters (subtle natural frost shards for Blizzard; full frost ridge for Ice Beam)
      const spikeCount = Math.max(2, Math.min(28, Math.round(10 * entityCountMult)));
      const outerIceMat = makeGlossyMat(0xa8f0ff, 0x38bdf8, 0.34, 108, 0xffffff, 0.92);
      const innerIceMat = makeGlossyMat(0xf4feff, 0xbae6fd, 0.58, 160, 0xffffff, 0.86);
      const spears: {
        outer: THREE.Mesh;
        inner: THREE.Mesh;
        x: number;
        z: number;
        y: number;
        delay: number;
        maxH: number;
        rad: number;
        shattered: boolean;
      }[] = [];

      for (let i = 0; i < spikeCount; i++) {
        const f = isBlizzard ? rnd(0.45, 1.08) : 0.18 + (i / Math.max(1, spikeCount - 1)) * 0.88 + rnd(-0.06, 0.06);
        const spread = (isBlizzard ? 4.8 : 1.95) * scaleBoost * entitySpreadMult;
        const lat = rnd(-0.95, 0.95) * spread;
        const sx = from.x + dx * f + perpX * lat;
        const sz = from.z + dz * f + perpZ * lat;
        const sy = sampleGroundY(sx, sz);

        const outer = new THREE.Mesh(spikeGeo, outerIceMat);
        const inner = new THREE.Mesh(spikeGeo, innerIceMat);
        const tiltX = rnd(-0.52, 0.52);
        const tiltZ = rnd(-0.52, 0.52);
        outer.position.set(sx, sy - 0.14, sz);
        outer.rotation.set(tiltX, rnd(0, Math.PI * 2), tiltZ);
        outer.scale.set(0.01, 0.01, 0.01);
        inner.position.copy(outer.position);
        inner.rotation.copy(outer.rotation);
        inner.scale.set(0.01, 0.01, 0.01);
        group.add(outer);
        group.add(inner);

        spears.push({
          outer,
          inner,
          x: sx,
          z: sz,
          y: sy,
          delay: isBlizzard ? Math.min(2.2, rnd(0.25, 2.2) * entitySpreadMult) : Math.min(0.75, (0.05 + (i / spikeCount) * 0.56 + rnd(0, 0.08)) * entitySpreadMult),
          maxH: (isBlizzard ? rnd(0.65, 1.45) : rnd(0.95, 2.55)) * scaleBoost * entitySizeMult,
          rad: (isBlizzard ? rnd(0.26, 0.52) : rnd(0.36, 0.78)) * scaleBoost * entitySizeMult,
          shattered: false,
        });
      }

      let stormAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        geometries: disposableIceGeos,
        lightIndex: -1,
        update: (dt, age, p) => {
          const stormEnv = Math.min(1, age / 0.45) * Math.min(1, (1 - p) / 0.22);

          // Swirling volumetric 3D PIXEL_PUFF whiteout billows, 3D snow crystals & helical squall tubes for Blizzard!
          if (isBlizzard && snowOrbMats) {
            const centerX = to.x;
            const centerZ = to.z;
            const centerY = sampleGroundY(centerX, centerZ);
            snowOrbMats.setFade(stormEnv);
            snowCrystalMat.opacity = stormEnv * 0.96;
            blizzardWindMat.opacity = stormEnv * 0.82;
            const grow = 0.55 + stormEnv * 0.52;
            for (const cp of snowCloudPuffs) {
              cp.mesh.visible = stormEnv > 0.04;
              const a = cp.ang0 + age * cp.spd;
              const rr = cp.r * grow;
              cp.mesh.position.set(
                centerX + Math.cos(a) * rr,
                centerY + cp.h * (0.45 + 0.55 * stormEnv) + Math.sin(age * 4 + cp.ph) * 0.45,
                centerZ + Math.sin(a) * rr,
              );
              cp.mesh.scale.setScalar(cp.sc * stormEnv);
            }
            for (const sc of snowCrystals) {
              sc.mesh.visible = stormEnv > 0.04;
              const a = sc.ang0 + age * sc.spd;
              const rr = sc.r * grow;
              sc.mesh.position.set(
                centerX + Math.cos(a) * rr,
                centerY + sc.h * (0.5 + 0.5 * stormEnv) + Math.cos(age * 3.5 + sc.ang0) * 0.55,
                centerZ + Math.sin(a) * rr,
              );
              sc.mesh.rotation.set(age * sc.spin, -a, age * sc.spin * 0.7);
              sc.mesh.scale.setScalar(sc.sc * stormEnv);
            }
            for (const bt of blizzardTubes) {
              bt.mesh.visible = stormEnv > 0.04;
              if (!bt.mesh.visible) continue;
              const nPts = bt.pts.length;
              for (let k = 0; k < nPts; k++) {
                const u = k / (nPts - 1);
                const ang = bt.phase + age * 4.2 * castSpinSign + u * Math.PI * 2.2;
                const rr = bt.rBase * (0.72 + u * 0.55) * grow;
                bt.pts[k].set(
                  centerX + Math.cos(ang) * rr,
                  centerY + 0.35 + u * bt.hMax * (0.55 + 0.45 * stormEnv),
                  centerZ + Math.sin(ang) * rr,
                );
                bt.radii[k] = Math.max(0.03, (0.06 + Math.sin(u * Math.PI) * 0.16) * Math.min(1.5, scaleBoost) * stormEnv);
              }
              updateTaperedBoltGeometry(bt.geo, bt.pts, bt.radii, 5);
            }
          }

          // Sustained beam phase for Ice Beam (0.0..1.05s) — emitter & beam smoothly follow moving Pokémon!
          const beamP = Math.min(1, age / 1.05);
          const beamVis = !isBlizzard && beamP < 1;
          if (beamVis) {
            syncTrackedCaster(dt, 'rigid');
          }
          const mzlI = computeMuzzlePos(0.56);
          const iDx = to.x - mzlI.x;
          const iDz = to.z - mzlI.z;
          for (let i = 0; i < beamSegs.length; i++) {
            const segReveal = (i + 1) / Math.max(1, beamSegs.length);
            const show = beamVis && age >= (segReveal - 0.2) * 0.22;
            beamSegs[i].visible = show;
            beamHaloSegs[i].visible = show;
            if (show && beamJointZigs.length > i + 1) {
              const j0 = beamJointZigs[i];
              const j1 = beamJointZigs[i + 1];
              TMP_A.set(
                mzlI.x + iDx * j0.f + perpX * j0.zig,
                THREE.MathUtils.lerp(mzlI.y, to.y + 0.4, j0.f) + j0.vZig,
                mzlI.z + iDz * j0.f + perpZ * j0.zig,
              );
              TMP_B.set(
                mzlI.x + iDx * j1.f + perpX * j1.zig,
                THREE.MathUtils.lerp(mzlI.y, to.y + 0.4, j1.f) + j1.vZig,
                mzlI.z + iDz * j1.f + perpZ * j1.zig,
              );
              orientSegmentBetween(beamSegs[i], TMP_A, TMP_B, 0.12 * scaleBoost);
              orientSegmentBetween(beamHaloSegs[i], TMP_A, TMP_B, 0.34 * scaleBoost);
            }
          }
          const beamAlpha = Math.max(0, 1 - beamP * beamP);
          beamCoreMat.opacity = beamAlpha * 0.96;
          syncStreamMat(beamHaloMat, age * 1.9, beamAlpha * 0.84);
          if (!isBlizzard && frostRings.length > 0) {
            iceBeamDir.subVectors(to, mzlI);
            const ibLen = iceBeamDir.length();
            if (ibLen > 0.05) {
              iceBeamDir.multiplyScalar(1 / ibLen);
              iceRingQuat.setFromUnitVectors(UP_VEC, iceBeamDir);
            }
            for (const fr of frostRings) {
              fr.mesh.visible = beamVis && beamAlpha > 0.08;
              if (!fr.mesh.visible) continue;
              const ft = (fr.phase + age * 2.5) % 1;
              fr.mesh.position.lerpVectors(mzlI, to, ft);
              fr.mesh.quaternion.copy(iceRingQuat);
              const r = (0.28 + Math.sin(ft * Math.PI) * 0.44) * scaleBoost;
              fr.mesh.scale.setScalar(r);
              fr.mat.opacity = beamAlpha * 0.82;
            }
          }

          // Sequential ice crystal ground eruption + crisp shatter!
          const shrinkStart = isBlizzard ? duration - 0.75 : duration - 0.4;
          for (const sp of spears) {
            const localAge = age - sp.delay;
            if (localAge < 0) {
              sp.outer.visible = false;
              sp.inner.visible = false;
              continue;
            }
            const riseT = Math.min(1, localAge / 0.18);
            const shrinkT = isBlizzard
              ? Math.max(0, (localAge - 1.15) / 0.4, (age - shrinkStart) / 0.6)
              : Math.max(0, (age - shrinkStart) / 0.38);
            if (shrinkT > 0.15 && !sp.shattered) {
              sp.shattered = true;
              particles.spawnBurst({
                x: sp.x,
                y: sp.y + sp.maxH * 0.55,
                z: sp.z,
                kind: PARTICLE_KIND.ICE,
                count: 6,
                speedMin: 2.4,
                speedMax: 6.2,
                upBias: 3.1,
                radiusMin: 0.1,
                radiusMax: 0.18,
                lifeMin: 0.9,
                lifeMax: 1.8,
                palette: [0x78dcff, 0xc2f5ff, 0xffffff],
              });
            }
            const clampedShrink = Math.min(1, shrinkT);
            const grow = easeOutBack(riseT) * (1 - clampedShrink * clampedShrink);
            sp.outer.visible = grow > 0.02;
            sp.inner.visible = grow > 0.02;
            sp.outer.scale.set(sp.rad * (0.4 + 0.6 * riseT), Math.max(0.02, sp.maxH * grow), sp.rad * (0.4 + 0.6 * riseT));
            sp.inner.scale.set(sp.rad * 0.52, Math.max(0.02, sp.maxH * grow * 0.88), sp.rad * 0.52);
          }

          outerIceMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.8) / 0.2)) * 0.88);
          innerIceMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.78) / 0.22)) * 0.78);

          stormAcc += dt;
          if (age < duration - 0.28 && stormAcc >= (isBlizzard ? 0.045 : 0.08)) {
            stormAcc = 0;
            const stormSpread = isBlizzard ? 11.5 * Math.min(1.6, scaleBoost) : 1.0;
            const sx = isBlizzard ? to.x + (Math.random() - 0.5) * stormSpread : from.x + dx * Math.min(1, age * 1.4);
            const sz = isBlizzard ? to.z + (Math.random() - 0.5) * stormSpread : from.z + dz * Math.min(1, age * 1.4);
            particles.spawnBurst({
              x: sx,
              y: getTerrainHeight(sx, sz) + (isBlizzard ? rnd(1.4, 5.2) : 0.9),
              z: sz,
              kind: PARTICLE_KIND.ICE,
              count: isBlizzard ? 16 : 6,
              speedMin: isBlizzard ? 6.5 : 3.5,
              speedMax: isBlizzard ? 13.5 : 8.5,
              dirX: isBlizzard ? dirX * 0.82 + Math.cos(age * 2.2) * 0.28 : dirX,
              dirY: isBlizzard ? -0.35 : 0.1,
              dirZ: isBlizzard ? dirZ * 0.82 + Math.sin(age * 2.2) * 0.28 : dirZ,
              upBias: isBlizzard ? 0.25 : 1.8,
              spread: isBlizzard ? 1.8 : 0.6,
              radiusMin: 0.09,
              radiusMax: 0.2,
              lifeMin: 0.95,
              lifeMax: 1.9,
              palette: [0x9ae8ff, 0xd8f8ff, 0xffffff],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const sweep = Math.min(1, age / 0.4);
            const lx = THREE.MathUtils.lerp(from.x, to.x, sweep);
            const lz = THREE.MathUtils.lerp(from.z, to.z, sweep);
            pl.position.set(lx, getTerrainHeight(lx, lz) + 2.2, lz);
            pl.intensity = Math.max(0, stormEnv * 3.4 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x9ceeff, 18);
    }

    // -------------------------------------------------------------------------
    // 5. LIGHTNING — Seamless smoothly-tapered 3D polyline bolts (thick blazing root ->
    //    smoothly undulating plasma -> tapered branches & razor-sharp tips!) with full
    //    true-3D aerial sky tracking + multi-target chain-lightning combo support!
    // -------------------------------------------------------------------------
    else if (archetype === 'lightning_strike') {
      const idLow = skillId.toLowerCase();
      const isSkyBolt = idLow === 'thunder';
      const elecSpec = styleProfile.electricArc;
      const arcThickMul = elecSpec?.thickness ?? (isSkyBolt ? 1.45 : 1.0);
      const arcHaloRatio = elecSpec?.haloRatio ?? 2.25;
      const arcJagMul = elecSpec?.jaggedness ?? 1.0;
      const arcCoreHex = elecSpec?.coreHex ?? 0xffffff;
      const arcHaloHex = elecSpec?.haloHex ?? 0xffe135;
      const arcAccentHex = elecSpec?.accentHex ?? 0x66e8ff;
      const duration = 1.35;
      const trunkVerts = isSkyBolt ? 17 : 21;
      const chainVerts = 11;
      const radialSegs = 6;
      const disposableGeos: THREE.BufferGeometry[] = [];
      const allocBoltGeo = (vertCount: number, rSegs = radialSegs) => {
        const g = createTaperedBoltGeometry(vertCount, rSegs);
        disposableGeos.push(g);
        return g;
      };

      const coreMat = makeBasicMat(arcCoreHex, 1.0, false);
      coreMat.side = THREE.DoubleSide;
      const haloMat = makeBasicMat(arcHaloHex, 0.84, true);
      haloMat.side = THREE.DoubleSide;
      const cyanMat = makeBasicMat(arcAccentHex, 0.72, true);
      cyanMat.side = THREE.DoubleSide;

      // Multi-tier fractal branching lightning tree (Trunk -> Primary Forks [core+halo] -> Sub-Twigs!)
      const basePrimaryForkCount = isSkyBolt ? 8 : arcThickMul < 0.65 ? 5 : 7;
      const primaryForkCount = Math.max(2, Math.min(14, Math.round(basePrimaryForkCount * entityCountMult)));
      const mainBoltTree = createBranchingLightningTree3D({
        group,
        allocBoltGeo,
        updateBoltGeo: updateTaperedBoltGeometry,
        coreMat,
        haloMat,
        accentMat: cyanMat,
        trunkVerts,
        forkCount: primaryForkCount,
        forkVerts: 9,
        subTwigsPerFork: arcThickMul < 0.65 ? 1 : 2,
        twigVerts: 5,
        radialSegs,
        forkLengthScale: isSkyBolt ? 1.18 : 1.0,
      });

      // Forked impact runner arcs (each with a branching secondary split!) hugging ground or radiating 3D in midair!
      const groundArcCount = Math.max(2, Math.min(12, Math.round((arcThickMul < 0.65 ? 4 : 6) * entityCountMult)));
      const groundTrees = Array.from({ length: groundArcCount }, (_, gi) =>
        createBranchingLightningTree3D({
          group,
          allocBoltGeo,
          updateBoltGeo: updateTaperedBoltGeometry,
          coreMat,
          haloMat: gi % 2 === 0 ? cyanMat : haloMat,
          accentMat: gi % 2 === 0 ? haloMat : cyanMat,
          trunkVerts: 9,
          forkCount: 2,
          forkVerts: 5,
          subTwigsPerFork: 0,
          radialSegs: 5,
          forkLengthScale: 0.9,
        }),
      );

      // Optional multi-combo chain-lightning hops (`target0 -> target1 -> target2 ...`)!
      const extraChainPts = (params.chainTargets ?? []).slice(0, 7).map((v) => v.clone());
      const chainHops: {
        coreGeo: THREE.BufferGeometry;
        haloGeo: THREE.BufferGeometry;
        coreMesh: THREE.Mesh;
        haloMesh: THREE.Mesh;
        flashOrb: THREE.Mesh;
        delay: number;
      }[] = [];
      for (let ci = 0; ci < extraChainPts.length; ci++) {
        const cg = allocBoltGeo(chainVerts);
        const hg = allocBoltGeo(chainVerts);
        const cm = new THREE.Mesh(cg, coreMat);
        const hm = new THREE.Mesh(hg, ci % 2 === 0 ? haloMat : cyanMat);
        cm.frustumCulled = false;
        hm.frustumCulled = false;
        const fo = new THREE.Mesh(microOrbGeo, coreMat);
        fo.position.copy(extraChainPts[ci]);
        fo.visible = false;
        group.add(cm, hm, fo);
        chainHops.push({
          coreGeo: cg,
          haloGeo: hg,
          coreMesh: cm,
          haloMesh: hm,
          flashOrb: fo,
          delay: (ci + 1) * 0.075,
        });
      }

      // Crisp pixel-orb discharge flares at caster muzzle & impact point
      const casterFlashMat = makeBasicMat(arcHaloHex, 0.94, true);
      const casterFlash = new THREE.Mesh(microOrbGeo, casterFlashMat);
      casterFlash.position.copy(from);
      casterFlash.visible = !isSkyBolt;
      group.add(casterFlash);

      const impactFlashMat = makeBasicMat(arcCoreHex, 0.94, true);
      const impactFlash = new THREE.Mesh(microOrbGeo, impactFlashMat);
      impactFlash.position.copy(to);
      group.add(impactFlash);

      // Compact orbiting electric spark beads around impact point
      const sparkBeads: { mesh: THREE.Mesh; az: number; el: number; r: number; sc: number; spd: number }[] = [];
      for (let si = 0; si < 5; si++) {
        const sm = new THREE.Mesh(microOrbGeo, si % 2 === 0 ? coreMat : haloMat);
        group.add(sm);
        sparkBeads.push({
          mesh: sm,
          az: (si / 5) * Math.PI * 2,
          el: rnd(-0.7, 0.8),
          r: rnd(0.32, 0.72) * scaleBoost,
          sc: rnd(0.35, 0.65) * scaleBoost,
          spd: randSign() * rnd(8, 15),
        });
      }

      // High-altitude airy ionized thunder-rim halo (strictly high >= 24m, open ring, translucent rim-glow
      // so overhead thunder clouds NEVER sit low or form an opaque dark lid blocking the battlefield ground!)
      const cloudMat = makeLambertMat(0x567094, arcAccentHex, 0.48, 0.32);
      cloudMat.depthWrite = false;
      const stormClouds: THREE.Mesh[] = [];
      const clampedSkyScale = Math.min(1.65, scaleBoost);
      if (isSkyBolt) {
        for (let ci = 0; ci < 5; ci++) {
          const ang = (ci / 5) * Math.PI * 2 + 0.3;
          const r = (2.6 + (ci % 2) * 0.9) * clampedSkyScale;
          const cm = new THREE.Mesh(billowGeo, cloudMat);
          cm.name = `Thunder_HighRimCloud_${ci}`;
          cm.userData.pixelStyleAlwaysNative = true;
          cm.position.set(to.x + Math.cos(ang) * r, groundAtTo + 24.5 + (ci % 2) * 1.2, to.z + Math.sin(ang) * r);
          cm.scale.set(1.75 * clampedSkyScale, 0.58 * clampedSkyScale, 1.55 * clampedSkyScale);
          group.add(cm);
          stormClouds.push(cm);
        }
      }

      // Reusable scratch arrays for chain hops & impact endpoints (zero per-frame allocations!)
      const chainPtsBuf: THREE.Vector3[] = Array.from({ length: chainVerts }, () => new THREE.Vector3());
      const chainCoreR: number[] = new Array(chainVerts).fill(0.08);
      const chainHaloR: number[] = new Array(chainVerts).fill(0.18);
      const liveTargetTmp = new THREE.Vector3();
      const runnerEndTmp = new THREE.Vector3();

      const skyTiltX = rnd(-2.2, 2.2);
      const skyTiltZ = rnd(-2.2, 2.2);
      const rebuildBoltGeometry = (seedVal: number, tremorPhase = 0) => {
        const clampedScale = Math.min(2.1, scaleBoost);
        const startPt = isSkyBolt
          ? TMP_A.set(to.x + skyTiltX, Math.max(groundAtTo, to.y) + 24.8, to.z + skyTiltZ)
          : computeMuzzlePos(0.46).add(new THREE.Vector3(0, 0.16, 0));
        const endPt = TMP_B.set(to.x, isSkyBolt ? to.y + 0.15 : to.y, to.z);
        const boltLen = Math.max(0.5, startPt.distanceTo(endPt));

        const baseCore = (isSkyBolt ? 0.14 : 0.118) * arcThickMul * clampedScale * entitySizeMult;
        const maxJit = Math.min(boltLen * 0.18, (isSkyBolt ? 1.85 : 1.25) * arcJagMul * clampedScale);

        // Rebuild primary fractal branching tree (Main Trunk + Primary Forks + Secondary Sub-Twigs!)
        mainBoltTree.rebuild(startPt, endPt, {
          seed: seedVal,
          baseCoreRadius: baseCore,
          haloRatio: arcHaloRatio,
          jaggedAmp: maxJit,
          taperMode: isSkyBolt ? 'sky_down' : 'outward',
          tremorPhase,
          sampleGroundY,
        });

        // Rebuild 4–6 forked impact runner arcs hugging the terrain (or crackling 3D in midair!)
        const groundUnderTarget = sampleGroundY(endPt.x, endPt.z);
        const isAerialStrike = !isSkyBolt && endPt.y > groundUnderTarget + 1.35;
        for (let gIdx = 0; gIdx < groundTrees.length; gIdx++) {
          const gAng = (gIdx / groundTrees.length) * Math.PI * 2 + seedVal * 1.45;
          const gElev = isAerialStrike ? Math.sin(seedVal * 3.1 + gIdx * 2.2) * 0.68 : 0;
          const gLen = (isAerialStrike ? 2.3 : 3.25) * clampedScale * entitySpreadMult;
          const gx = endPt.x + Math.cos(gAng) * Math.cos(gElev) * gLen;
          const gz = endPt.z + Math.sin(gAng) * Math.cos(gElev) * gLen;
          const gy = isAerialStrike ? endPt.y + Math.sin(gElev) * gLen : sampleGroundY(gx, gz) + 0.18;
          runnerEndTmp.set(gx, gy, gz);
          groundTrees[gIdx].rebuild(endPt, runnerEndTmp, {
            seed: seedVal * 1.7 + gIdx * 7.3,
            baseCoreRadius: Math.max(0.014, baseCore * 0.44),
            haloRatio: arcHaloRatio * 0.92,
            jaggedAmp: 0.56 * arcJagMul * clampedScale,
            taperMode: 'outward',
            tremorPhase,
            sampleGroundY,
          });
        }

        // Chain-lightning combo hops (`target0 -> target1 -> target2 ...`) with crisp fractal kinks!
        let prevChainPt = endPt;
        for (let ci = 0; ci < chainHops.length; ci++) {
          const nextPt = extraChainPts[ci];
          const hop = chainHops[ci];
          const cLen = Math.max(0.4, prevChainPt.distanceTo(nextPt));
          const hopFade = Math.max(0.58, 0.92 - ci * 0.09);
          writeFractalLightningBolt(chainPtsBuf, chainCoreR, chainHaloR, prevChainPt, nextPt, {
            seed: seedVal * 2.1 + ci * 9.1,
            baseCoreRadius: baseCore * 0.78 * hopFade,
            haloRatio: arcHaloRatio,
            jaggedAmp: Math.min(cLen * 0.18, 0.85 * arcJagMul * clampedScale),
            taperMode: 'filament',
            tremorPhase,
          });
          updateTaperedBoltGeometry(hop.coreGeo, chainPtsBuf, chainCoreR, radialSegs);
          updateTaperedBoltGeometry(hop.haloGeo, chainPtsBuf, chainHaloR, radialSegs);
          prevChainPt = nextPt;
        }
      };

      let lastStrikeIndex = -1;
      const emitStrikeSparks = () => {
        addShake(isSkyBolt ? 0.52 : 0.38);
        const sparkPal = [arcCoreHex, arcHaloHex, arcAccentHex];
        if (!isSkyBolt) {
          particles.spawnBurst({
            x: from.x,
            y: from.y + 0.3,
            z: from.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 10,
            speedMin: 3.2,
            speedMax: 8.5,
            dirX,
            dirY: 0.12,
            dirZ,
            upBias: 1.8,
            spread: 0.85,
            radiusMin: 0.08,
            radiusMax: 0.15,
            lifeMin: 0.28,
            lifeMax: 0.62,
            palette: sparkPal,
          });
        }
        particles.spawnBurst({
          x: to.x,
          y: to.y + 0.25,
          z: to.z,
          kind: PARTICLE_KIND.ELECTRIC,
          count: 18,
          speedMin: 4.0,
          speedMax: 10.5,
          upBias: 3.2,
          spread: 1.6,
          radiusMin: 0.09,
          radiusMax: 0.18,
          lifeMin: 0.4,
          lifeMax: 0.9,
          palette: sparkPal,
        });
        for (const cp of extraChainPts) {
          particles.spawnBurst({
            x: cp.x,
            y: cp.y + 0.2,
            z: cp.z,
            kind: PARTICLE_KIND.ELECTRIC,
            count: 8,
            speedMin: 3.0,
            speedMax: 7.5,
            upBias: 2.2,
            spread: 1.2,
            radiusMin: 0.08,
            radiusMax: 0.15,
            lifeMin: 0.3,
            lifeMax: 0.65,
            palette: sparkPal,
          });
        }
      };

      let currentBoltSeed = castSeed + 1.1;
      rebuildBoltGeometry(currentBoltSeed);
      emitStrikeSparks();
      lastStrikeIndex = 0;

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        geometries: disposableGeos,
        lightIndex: -1,
        update: (dt, age, p) => {
          // Live 3D tracking for both moving Pokémon emitter AND moving/airborne target!
          const moved = !isSkyBolt ? syncTrackedCaster(dt, 'origin_only') : 0;
          let targetMoved = 0;
          if (params.getTargetPos && params.getTargetPos(liveTargetTmp)) {
            targetMoved = liveTargetTmp.distanceTo(to);
            if (targetMoved > 0.002) {
              to.copy(liveTargetTmp);
            }
          }
          if (!isSkyBolt) {
            const mzlC = computeMuzzlePos(0.46);
            casterFlash.position.set(mzlC.x, mzlC.y + 0.15, mzlC.z);
          }
          impactFlash.position.copy(to);

          const strikeTimes = [0, 0.18, 0.36, 0.56, 0.78];
          let strikeIdx = 0;
          for (let si = strikeTimes.length - 1; si >= 0; si--) {
            if (age >= strikeTimes[si]) {
              strikeIdx = si;
              break;
            }
          }
          if (strikeIdx !== lastStrikeIndex) {
            lastStrikeIndex = strikeIdx;
            currentBoltSeed = castSeed + strikeIdx * 13.7 + Math.random() * 5.0;
            rebuildBoltGeometry(currentBoltSeed, age);
            emitStrikeSparks();
          } else if ((!isSkyBolt && moved > 0.004) || targetMoved > 0.004) {
            rebuildBoltGeometry(currentBoltSeed, age);
          }
          const tStart = strikeTimes[strikeIdx];
          const tEnd = strikeIdx < strikeTimes.length - 1 ? strikeTimes[strikeIdx + 1] : duration;
          const subT = Math.min(1, (age - tStart) / Math.max(0.12, tEnd - tStart));
          const strobe = Math.max(0, 1 - subT * (strikeIdx < 4 ? 0.65 : 1.0)) * (0.8 + 0.2 * Math.sin(age * 95));

          const coreAlpha = Math.min(1, strobe * 1.15);
          coreMat.transparent = coreAlpha < 0.96;
          coreMat.opacity = coreAlpha;
          haloMat.opacity = strobe * 0.84;
          cyanMat.opacity = strobe * 0.72;

          for (const hop of chainHops) {
            const active = age >= hop.delay && strobe > 0.04;
            hop.coreMesh.visible = active;
            hop.haloMesh.visible = active;
            hop.flashOrb.visible = active;
            if (active) {
              hop.flashOrb.scale.setScalar((0.55 + strobe * 0.7) * Math.min(1.7, scaleBoost));
            }
          }

          if (!isSkyBolt) {
            casterFlash.scale.setScalar(Math.max(0.05, (0.55 + strobe * 0.65) * Math.min(1.6, scaleBoost)));
            casterFlashMat.opacity = Math.max(0, strobe * 0.82 * (1 - p * 0.45));
          } else {
            const cloudFade = Math.min(1, (age + 0.06) / 0.18) * Math.min(1, (1 - p) / 0.25);
            cloudMat.opacity = cloudFade * 0.3;
            cloudMat.emissiveIntensity = 0.42 + strobe * 1.55;
            for (const cm of stormClouds) cm.visible = cloudFade > 0.03;
          }

          const flashR = (0.75 + (1 - subT) * 1.15) * Math.min(1.8, scaleBoost);
          impactFlash.scale.setScalar(Math.max(0.05, flashR));
          impactFlashMat.opacity = Math.max(0, (1 - subT) * 0.9 * (1 - p * 0.35));

          for (const sb of sparkBeads) {
            const a = sb.az + age * sb.spd;
            const rr = sb.r * (0.65 + (1 - subT) * 0.6);
            sb.mesh.visible = strobe > 0.06;
            if (sb.mesh.visible) {
              sb.mesh.position.set(
                to.x + Math.cos(a) * Math.cos(sb.el) * rr,
                to.y + Math.sin(sb.el) * rr,
                to.z + Math.sin(a) * Math.cos(sb.el) * rr,
              );
              sb.mesh.scale.setScalar(sb.sc * (0.45 + strobe * 0.7));
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const lx = isSkyBolt ? to.x : (from.x + to.x) * 0.5;
            const lz = isSkyBolt ? to.z : (from.z + to.z) * 0.5;
            pl.position.set(lx, (isSkyBolt ? Math.max(groundAtTo, to.y) : (from.y + to.y) * 0.5) + 1.8, lz);
            pl.intensity = strobe * 7.6 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xfff0a0, 20);
    }

    // -------------------------------------------------------------------------
    // 6. TECTONIC QUAKE — 1.85s seismic rumble + erupting fault rock slabs & dust columns
    // -------------------------------------------------------------------------
    else if (archetype === 'tectonic_quake') {
      // Larger / stronger Earthquakes rumble & tear open slower and longer for authentic colossal tectonic weight!
      const quakeScaleDur = scaleBoost <= 1.35 ? 1.0 : 1.0 + Math.min(3.5, (scaleBoost - 1.35) * 0.55);
      const duration = 1.85 * quakeScaleDur;
      const shakeDur = 1.12 * quakeScaleDur;
      const dustDur = 1.25 * quakeScaleDur;
      const slabCount = 12;
      const earthColors = [0x63574d, 0x4f463f, 0x76685b, 0x3f3936];
      const slabs: {
        mesh: THREE.Mesh;
        mat: THREE.MeshLambertMaterial;
        sx: number;
        sz: number;
        sy: number;
        vx: number;
        vy: number;
        vz: number;
        rotV: THREE.Vector3;
        delay: number;
        bounced: boolean;
        baseScale: THREE.Vector3;
      }[] = [];

      const faultAngle = Math.atan2(dirZ, dirX) + rnd(-0.75, 0.75);
      const qDirX = Math.cos(faultAngle);
      const qDirZ = Math.sin(faultAngle);
      const qPerpX = -qDirZ;
      const qPerpZ = qDirX;

      // Subtle expanding ground dust shockwave rings (the real 3D torn zigzag chasm & plate shear are carved directly into the voxel terrain!)
      const quakeRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; delay: number }[] = [];
      for (let ri = 0; ri < 2; ri++) {
        const rm = makeBasicMat(ri === 0 ? 0xb59b78 : 0x8f7758, 0.34, false);
        const rMesh = new THREE.Mesh(ringArcGeo, rm);
        rMesh.userData.pixelStyleAlwaysNative = true;
        rMesh.visible = false;
        group.add(rMesh);
        quakeRings.push({ mesh: rMesh, mat: rm, delay: ri * 0.24 });
      }

      for (let i = 0; i < slabCount; i++) {
        const along = rnd(-1.05, 1.05) * 4.6 * scaleBoost;
        const off = rnd(-1.0, 1.0) * 2.2 * scaleBoost;
        const sx = to.x + qDirX * along + qPerpX * off;
        const sz = to.z + qDirZ * along + qPerpZ * off;
        const sy = sampleGroundY(sx, sz);

        const mat = makeLambertMat(earthColors[Math.floor(rnd(0, earthColors.length))], 0x261a0e, 0.15, 1.0);
        const mesh = new THREE.Mesh(rockSlabGeo, mat);
        mesh.visible = false;
        mesh.position.set(sx, sy, sz);
        group.add(mesh);

        const distFrac = Math.min(1, Math.hypot(sx - to.x, sz - to.z) / (4.8 * scaleBoost));
        const chunkScale = Math.min(1.25, scaleBoost);
        slabs.push({
          mesh,
          mat,
          sx,
          sz,
          sy,
          vx: (sx - to.x) * rnd(0.32, 0.72) + rnd(-1.3, 1.3),
          vy: (rnd(2.8, 4.4) + (1 - distFrac) * rnd(1.4, 2.5)) * chunkScale,
          vz: (sz - to.z) * rnd(0.32, 0.72) + rnd(-1.3, 1.3),
          rotV: new THREE.Vector3(rnd(-7, 7), rnd(-6, 6), rnd(-7, 7)),
          delay: distFrac * 0.36 + rnd(0, 0.12),
          bounced: false,
          baseScale: new THREE.Vector3(
            rnd(0.28, 0.58) * chunkScale,
            rnd(0.18, 0.42) * chunkScale,
            rnd(0.26, 0.54) * chunkScale,
          ),
        });
      }

      addShake(0.62);
      let dustAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          if (age < shakeDur) addShake(0.38 * (1 - age / shakeDur));
          const qCenterY = sampleGroundY(to.x, to.z);
          for (const qr of quakeRings) {
            const qt = (age - qr.delay) / 0.68;
            if (qt <= 0 || qt >= 1) {
              qr.mesh.visible = false;
              continue;
            }
            qr.mesh.visible = true;
            qr.mesh.position.set(to.x, qCenterY + 0.12, to.z);
            const rr = (0.75 + easeOutCubic(qt) * 3.8) * Math.min(1.6, scaleBoost);
            qr.mesh.scale.set(rr, 0.22, rr);
            qr.mat.opacity = Math.max(0, (1 - qt) * 0.32);
          }

          dustAcc += dt;
          if (age < dustDur && dustAcc >= 0.085) {
            dustAcc = 0;
            const ringR = (0.8 + (age / dustDur) * 4.4) * Math.min(3.5, scaleBoost);
            const ang = age * 17;
            const px = to.x + Math.cos(ang) * ringR;
            const pz = to.z + Math.sin(ang) * ringR;
            particles.spawnBurst({
              x: px,
              y: sampleGroundY(px, pz) + 0.25,
              z: pz,
              kind: PARTICLE_KIND.EARTH,
              count: 10,
              speedMin: 2.0,
              speedMax: 5.5,
              upBias: 4.5,
              spread: 1.2,
              radiusMin: 0.12,
              radiusMax: 0.24,
              lifeMin: 0.9,
              lifeMax: 1.9,
              palette: earthColors,
            });
          }

          for (const sl of slabs) {
            const lt = age - sl.delay;
            if (lt < 0) {
              sl.mesh.visible = false;
              continue;
            }
            sl.mesh.visible = true;
            const gx = sl.sx + sl.vx * lt;
            const gz = sl.sz + sl.vz * lt;
            const floorY = sampleGroundY(gx, gz) + sl.baseScale.y * 0.32;
            const rawY = sl.sy + sl.vy * lt - 11.5 * lt * lt;
            if (rawY <= floorY && lt > 0.12) {
              if (!sl.bounced) {
                sl.bounced = true;
                particles.spawnBurst({
                  x: gx,
                  y: floorY + 0.15,
                  z: gz,
                  kind: PARTICLE_KIND.ROCK,
                  count: 4,
                  speedMin: 1.5,
                  speedMax: 3.8,
                  upBias: 2.2,
                  radiusMin: 0.09,
                  radiusMax: 0.16,
                  lifeMin: 0.8,
                  lifeMax: 1.5,
                  palette: earthColors,
                });
              }
              const sink = Math.max(0, (p - 0.72) / 0.28);
              sl.mesh.position.set(gx, floorY - sink * 0.45, gz);
              sl.mesh.scale.copy(sl.baseScale).multiplyScalar(Math.max(0.05, 1 - sink * 0.7));
            } else {
              sl.mesh.position.set(gx, Math.max(floorY, rawY), gz);
              sl.mesh.scale.copy(sl.baseScale);
              sl.mesh.rotation.x += dt * sl.rotV.x;
              sl.mesh.rotation.y += dt * sl.rotV.y;
              sl.mesh.rotation.z += dt * sl.rotV.z;
            }
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 7. ROCK SLIDE — 1.95s cascading multi-wave landslide of 12 angular boulders
    // -------------------------------------------------------------------------
    else if (archetype === 'rock_slide') {
      const duration = 1.95;
      const isAvalanche = skillId.toLowerCase() === 'avalanche';
      const count = Math.max(2, Math.min(36, Math.round(12 * entityCountMult)));
      const stonePalette = isAvalanche
        ? [0xe0f7ff, 0x99e9f2, 0x38bdf8, 0x1c7ed6]
        : [0x948678, 0x73685e, 0xb2a392, 0x5c534b];
      const boulders: {
        mesh: THREE.Mesh;
        telegraph: THREE.Mesh;
        telegraphMat: THREE.MeshPhongMaterial;
        tx: number;
        tz: number;
        ty: number;
        startY: number;
        delay: number;
        fallDur: number;
        landed: boolean;
        sc: THREE.Vector3;
        spin: THREE.Vector3;
      }[] = [];

      const rockPhase = rnd(0, Math.PI * 2);
      for (let i = 0; i < count; i++) {
        const ang = rockPhase + i * 2.39996 + rnd(-0.4, 0.4);
        const rr = Math.sqrt(rnd(0.05, 1.0)) * 3.35 * scaleBoost * entitySpreadMult;
        const tx = to.x + Math.cos(ang) * rr;
        const tz = to.z + Math.sin(ang) * rr;
        const ty = sampleGroundY(tx, tz);
        const mat = isAvalanche
          ? makeGlossyMat(stonePalette[Math.floor(rnd(0, stonePalette.length))], 0x38bdf8, 0.24, 92, 0xe8fbff, 0.96)
          : makeLambertMat(stonePalette[Math.floor(rnd(0, stonePalette.length))]);
        const mesh = new THREE.Mesh(rockSlabGeo, mat);
        mesh.visible = false;
        group.add(mesh);

        const telegraphMat = makeLitEnergyMat(isAvalanche ? 0x38bdf8 : 0x5c4a3a, 0.62, false, isAvalanche ? 0x7dd3fc : 0x3b2f26, isAvalanche ? 0.5 : 0.28);
        const telegraph = new THREE.Mesh(ringArcGeo, telegraphMat);
        telegraph.position.set(tx, ty + 0.09, tz);
        telegraph.visible = false;
        group.add(telegraph);

        const base = rnd(0.56, 1.32) * scaleBoost * entitySizeMult;
        boulders.push({
          mesh,
          telegraph,
          telegraphMat,
          tx,
          tz,
          ty,
          startY: ty + rnd(10.5, 19.5),
          delay: Math.min(1.15, ((i / count) * 0.96 + rnd(0, 0.14)) * entitySpreadMult),
          fallDur: rnd(0.28, 0.48),
          landed: false,
          sc: new THREE.Vector3(base * rnd(0.85, 1.3), base * rnd(0.72, 1.15), base * rnd(0.82, 1.25)),
          spin: new THREE.Vector3(rnd(-9, 9), rnd(-8, 8), rnd(-7, 7)),
        });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          for (const b of boulders) {
            const lt = age - b.delay;
            if (lt < 0) {
              b.mesh.visible = false;
              // Crisp dark ground impact shadow telegraph right before each boulder crashes down!
              const warnT = 1 + lt / 0.28;
              if (warnT > 0) {
                b.telegraph.visible = true;
                const wr = (0.35 + warnT * 0.72) * Math.max(b.sc.x, b.sc.z);
                b.telegraph.scale.set(wr, 0.25, wr);
                b.telegraphMat.opacity = warnT * 0.52;
              } else {
                b.telegraph.visible = false;
              }
              continue;
            }
            b.mesh.visible = true;
            const fallP = Math.min(1, lt / b.fallDur);
            if (fallP < 1) {
              b.telegraph.visible = true;
              const wr = (0.55 + fallP * 0.65) * Math.max(b.sc.x, b.sc.z);
              b.telegraph.scale.set(wr, 0.25, wr);
              b.telegraphMat.opacity = (1 - fallP * 0.35) * 0.56;
              const ease = fallP * fallP;
              const y = THREE.MathUtils.lerp(b.startY, b.ty + b.sc.y * 0.45, ease);
              const x = THREE.MathUtils.lerp(b.tx - dirX * 1.6, b.tx, fallP);
              const z = THREE.MathUtils.lerp(b.tz - dirZ * 1.6, b.tz, fallP);
              b.mesh.position.set(x, y, z);
              b.mesh.scale.copy(b.sc);
              b.mesh.rotation.x += dt * b.spin.x;
              b.mesh.rotation.y += dt * b.spin.y;
            } else {
              b.telegraph.visible = false;
              if (!b.landed) {
                b.landed = true;
                addShake(0.32);
                particles.spawnBurst({
                  x: b.tx,
                  y: b.ty + 0.35,
                  z: b.tz,
                  kind: isAvalanche ? PARTICLE_KIND.ICE : PARTICLE_KIND.ROCK,
                  count: 8,
                  speedMin: 2.5,
                  speedMax: 6.5,
                  upBias: 3.4,
                  spread: 1.4,
                  radiusMin: 0.1,
                  radiusMax: 0.2,
                  lifeMin: 1.0,
                  lifeMax: 2.0,
                  palette: stonePalette,
                });
              }
              const postT = lt - b.fallDur;
              const hop = Math.max(0, Math.sin(Math.min(1, postT / 0.18) * Math.PI) * 0.65);
              const fade = Math.max(0, (p - 0.74) / 0.26);
              b.mesh.position.set(b.tx, b.ty + b.sc.y * 0.4 + hop - fade * 0.5, b.tz);
              b.mesh.scale.copy(b.sc).multiplyScalar(Math.max(0.05, 1 - fade * 0.75));
            }
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 8. STONE EDGE — 1.65s crystalline stone pillars erupting & standing tall
    // -------------------------------------------------------------------------
    else if (archetype === 'stone_edge') {
      const duration = 1.65;
      const count = Math.max(2, Math.min(24, Math.round(8 * entityCountMult)));
      const stoneMat = makeLambertMat(0x887d72, 0x3b332d, 0.25, 1.0);
      const sideStoneMat = makeLambertMat(0x6e645b, 0x2a231e, 0.2, 1.0);
      const edgeRimMat = makeBasicMat(0xf2e8d4, 0.78, false);
      const pillars: {
        mesh: THREE.Mesh;
        rim: THREE.Mesh;
        flankA: THREE.Mesh;
        flankB: THREE.Mesh;
        x: number;
        z: number;
        y: number;
        delay: number;
        maxH: number;
        rad: number;
        erupted: boolean;
      }[] = [];

      const startDistM = Math.min(1.1, horizDist * 0.22);
      for (let i = 0; i < count; i++) {
        const frac = i / Math.max(1, count - 1);
        const distAlong = startDistM + frac * Math.max(1.2, horizDist - startDistM) + rnd(-0.35, 0.35);
        const lat = rnd(-0.95, 0.95) * (0.65 + frac * 0.75) * scaleBoost * entitySpreadMult;
        const px = from.x + dirX * distAlong + perpX * lat;
        const pz = from.z + dirZ * distAlong + perpZ * lat;
        const py = sampleGroundY(px, pz);

        const mesh = new THREE.Mesh(spikeGeo, stoneMat);
        const rim = new THREE.Mesh(spikeGeo, edgeRimMat);
        const flankA = new THREE.Mesh(spikeGeo, sideStoneMat);
        const flankB = new THREE.Mesh(spikeGeo, sideStoneMat);
        // Lean organically forward + subtle side jitter like jagged multi-faceted crystal rock clusters!
        mesh.position.set(px, py - 0.18, pz);
        mesh.rotation.set(dirZ * rnd(0.14, 0.36) + rnd(-0.12, 0.12), rnd(0, Math.PI * 2), -dirX * rnd(0.14, 0.36) + rnd(-0.12, 0.12));
        rim.position.copy(mesh.position);
        rim.rotation.copy(mesh.rotation);
        flankA.position.set(px + perpX * 0.32 * scaleBoost * entitySizeMult, py - 0.2, pz + perpZ * 0.32 * scaleBoost * entitySizeMult);
        flankA.rotation.set(mesh.rotation.x + 0.32, rnd(0, Math.PI * 2), mesh.rotation.z - 0.34);
        flankB.position.set(px - perpX * 0.3 * scaleBoost * entitySizeMult, py - 0.2, pz - perpZ * 0.3 * scaleBoost * entitySizeMult);
        flankB.rotation.set(mesh.rotation.x - 0.28, rnd(0, Math.PI * 2), mesh.rotation.z + 0.36);
        mesh.visible = false;
        rim.visible = false;
        flankA.visible = false;
        flankB.visible = false;
        group.add(mesh, rim, flankA, flankB);

        pillars.push({
          mesh,
          rim,
          flankA,
          flankB,
          x: px,
          z: pz,
          y: py,
          delay: Math.min(0.62, (frac * 0.42 + rnd(0, 0.06)) * entitySpreadMult),
          maxH: rnd(1.55, 3.55) * scaleBoost * entitySizeMult,
          rad: rnd(0.42, 0.84) * scaleBoost * entitySizeMult,
          erupted: false,
        });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (_dt, age, p) => {
          for (const pl of pillars) {
            const lt = age - pl.delay;
            if (lt < 0) continue;
            if (!pl.erupted) {
              pl.erupted = true;
              addShake(0.28);
              particles.spawnBurst({
                x: pl.x,
                y: pl.y + 0.3,
                z: pl.z,
                kind: PARTICLE_KIND.ROCK,
                count: 7,
                speedMin: 2.2,
                speedMax: 5.5,
                upBias: 3.8,
                radiusMin: 0.1,
                radiusMax: 0.19,
                lifeMin: 0.9,
                lifeMax: 1.8,
                palette: [0x948678, 0x6f655c, 0xc9b9a6],
              });
            }
            const thrust = easeOutBack(Math.min(1, lt / 0.13));
            const crumble = Math.max(0, (p - 0.72) / 0.28);
            const h = Math.max(0.02, pl.maxH * thrust * (1 - crumble * crumble));
            const r = pl.rad * (1 - crumble * 0.45);
            pl.mesh.visible = crumble < 0.98;
            pl.rim.visible = crumble < 0.88;
            pl.flankA.visible = crumble < 0.96;
            pl.flankB.visible = crumble < 0.96;
            pl.mesh.scale.set(r, h, r);
            pl.rim.scale.set(r * 0.42, h * 1.03, r * 0.42);
            pl.flankA.scale.set(r * 0.62, h * 0.62, r * 0.62);
            pl.flankB.scale.set(r * 0.56, h * 0.54, r * 0.56);
          }
          edgeRimMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.65) / 0.35)) * 0.75);
        },
      };
    }

    // -------------------------------------------------------------------------
    // 9A. GALE STREAM (`hurricane` / `暴风`) — Curved translucent pixel wind-shear ribbon curtains!
    // -------------------------------------------------------------------------
    else if (archetype === 'gale_stream') {
      const isHurricane = skillId === 'hurricane';
      const duration = isHurricane ? 2.8 : 1.55;
      const disposableGaleGeos: THREE.BufferGeometry[] = [];
      const galeTubeMatA = makeLitEnergyMat(0xdbf4ff, 0.88, false, 0x99e9f2, 0.52);
      const galeTubeMatB = makeLitEnergyMat(0x90d8f8, 0.84, false, 0x56b4e9, 0.46);
      const windOrbMats = createPixelOrbPaletteMats(makeBasicMat, makeLambertMat, 0xffffff, 0xd8f5ff, 0x8ad6f5, 0x4b8fb8);
      const leafMat = makeGlossyMat(0x69db4c, 0x2f9e44, 0.28, 92, 0xffffff, 0.96);

      // 8 sculpted silky-smooth 3D helical rushing wind-stream tubes (`createTaperedBoltGeometry`) carving through the corridor!
      const TUBE_PTS = 24;
      const tubeCount = isHurricane ? 10 : 7;
      const corridorLen = Math.max(13, horizDist + 7.5 * Math.min(1.6, scaleBoost));
      const windTubes: {
        geo: THREE.BufferGeometry;
        mesh: THREE.Mesh;
        pts: THREE.Vector3[];
        radii: number[];
        delay: number;
        travelDur: number;
        lat: number;
        heightOff: number;
        len: number;
        swirlR: number;
        phase: number;
      }[] = [];
      for (let i = 0; i < tubeCount; i++) {
        const g = createTaperedBoltGeometry(TUBE_PTS, 5);
        disposableGaleGeos.push(g);
        const mesh = new THREE.Mesh(g, i % 2 === 0 ? galeTubeMatA : galeTubeMatB);
        mesh.visible = false;
        group.add(mesh);
        windTubes.push({
          geo: g,
          mesh,
          pts: Array.from({ length: TUBE_PTS }, () => new THREE.Vector3()),
          radii: Array.from({ length: TUBE_PTS }, () => 0.12),
          delay: (i / tubeCount) * 0.42 + rnd(0, 0.08),
          travelDur: rnd(0.5, 0.78),
          lat: rnd(-0.55, 0.55) * 5.2 * scaleBoost,
          heightOff: rnd(0.55, 3.1) * Math.min(1.6, scaleBoost),
          len: rnd(3.2, 6.2) * Math.min(1.65, scaleBoost),
          swirlR: rnd(0.32, 0.85) * scaleBoost,
          phase: rnd(0, Math.PI * 2),
        });
      }

      // 14 rolling boiling 3D PIXEL_PUFF wind-cloud puffs + 8 tumbling 3D sculpted leaves caught in the gale!
      const galePuffs: { mesh: THREE.Mesh; u0: number; travelDur: number; lat: number; hOff: number; sc: number; ph: number }[] = [];
      for (let i = 0; i < 14; i++) {
        const pm = new THREE.Mesh(microOrbGeo, i % 3 === 0 ? windOrbMats.coreMat : windOrbMats.midMat);
        pm.visible = false;
        group.add(pm);
        galePuffs.push({
          mesh: pm,
          u0: i / 14,
          travelDur: rnd(0.55, 0.85),
          lat: rnd(-0.6, 0.6) * 4.8 * scaleBoost,
          hOff: rnd(0.45, 2.8) * Math.min(1.5, scaleBoost),
          sc: rnd(0.68, 1.35) * Math.min(1.6, scaleBoost),
          ph: rnd(0, Math.PI * 2),
        });
      }
      const galeLeaves: { mesh: THREE.Mesh; u0: number; travelDur: number; lat: number; hOff: number; sc: number; spin: number }[] = [];
      for (let i = 0; i < 8; i++) {
        const lm = new THREE.Mesh(sculptedPetalGeo, leafMat);
        lm.visible = false;
        group.add(lm);
        galeLeaves.push({
          mesh: lm,
          u0: i / 8,
          travelDur: rnd(0.48, 0.72),
          lat: rnd(-0.55, 0.55) * 4.5 * scaleBoost,
          hOff: rnd(0.5, 2.6) * Math.min(1.5, scaleBoost),
          sc: rnd(0.52, 0.92) * Math.min(1.5, scaleBoost),
          spin: randSign() * rnd(5.0, 9.5),
        });
      }

      let emitAcc = 0;
      addShake(0.28);
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        geometries: disposableGaleGeos,
        lightIndex: -1,
        update: (dt, age, p) => {
          syncTrackedCaster(dt, 'rigid');
          const galeActive = age < duration - 0.42;
          const endFade = Math.min(1, (1 - p) / 0.18);
          galeTubeMatA.opacity = 0.88 * endFade;
          galeTubeMatB.opacity = 0.84 * endFade;
          windOrbMats.setFade(endFade);
          leafMat.opacity = 0.96 * endFade;

          emitAcc += dt;
          if (galeActive && emitAcc >= 0.055) {
            emitAcc = 0;
            const spreadLat = (Math.random() - 0.5) * 5.2 * scaleBoost;
            const sx = from.x + dirX * 1.4 + perpX * spreadLat;
            const sz = from.z + dirZ * 1.4 + perpZ * spreadLat;
            particles.spawnBurst({
              x: sx,
              y: sampleGroundY(sx, sz) + 0.55 + Math.random() * 1.6,
              z: sz,
              kind: PARTICLE_KIND.LEAF,
              count: 8,
              speedMin: 10.5,
              speedMax: 18.0,
              dirX,
              dirY: 0.06,
              dirZ,
              upBias: 0.65,
              spread: 0.25,
              radiusMin: 0.09,
              radiusMax: 0.17,
              lifeMin: 0.75,
              lifeMax: 1.4,
              palette: [0xf4fcff, 0x9cd8f5, 0x69db4c, 0xd8f3ff],
            });
          }

          for (const wt of windTubes) {
            if (age < wt.delay) {
              wt.mesh.visible = false;
              continue;
            }
            const elapsed = age - wt.delay;
            const cycleIdx = Math.floor(elapsed / wt.travelDur);
            if (!galeActive && cycleIdx > Math.floor((duration - 0.42 - wt.delay) / wt.travelDur)) {
              wt.mesh.visible = false;
              continue;
            }
            const lt = (elapsed % wt.travelDur) / wt.travelDur;
            const env = Math.sin(lt * Math.PI);
            wt.mesh.visible = env > 0.04;
            if (!wt.mesh.visible) continue;
            const headDist = 0.85 + lt * corridorLen;
            for (let k = 0; k < TUBE_PTS; k++) {
              const u = k / (TUBE_PTS - 1);
              const d = Math.max(0.4, headDist - (1 - u) * wt.len);
              const twist = u * Math.PI * (isHurricane ? 2.15 : 1.45) + age * 9.5 + wt.phase;
              const latWob = wt.lat + Math.cos(twist) * wt.swirlR;
              const px = from.x + dirX * d + perpX * latWob;
              const pz = from.z + dirZ * d + perpZ * latWob;
              const py = sampleGroundY(px, pz) + wt.heightOff + Math.sin(twist) * wt.swirlR * 0.68;
              wt.pts[k].set(px, py, pz);
              wt.radii[k] = Math.max(0.025, (0.04 + Math.sin(u * Math.PI) * (isHurricane ? 0.16 : 0.12)) * scaleBoost * env * endFade);
            }
            updateTaperedBoltGeometry(wt.geo, wt.pts, wt.radii, 5);
          }

          for (const gp of galePuffs) {
            const raw = age / gp.travelDur + gp.u0;
            const u = raw - Math.floor(raw);
            if (age < gp.u0 * 0.25 || (!galeActive && Math.floor(raw) > Math.floor((duration - 0.42) / gp.travelDur + gp.u0))) {
              gp.mesh.visible = false;
              continue;
            }
            gp.mesh.visible = endFade > 0.04;
            const d = 0.85 + u * corridorLen * 0.92;
            const wob = Math.sin(age * 9 + gp.ph) * 0.65 * scaleBoost;
            const px = from.x + dirX * d + perpX * (gp.lat + wob);
            const pz = from.z + dirZ * d + perpZ * (gp.lat + wob);
            gp.mesh.position.set(px, sampleGroundY(px, pz) + gp.hOff + Math.cos(age * 7 + gp.ph) * 0.35, pz);
            gp.mesh.scale.setScalar(gp.sc * Math.sin(u * Math.PI) * endFade);
          }

          for (const gl of galeLeaves) {
            const raw = age / gl.travelDur + gl.u0;
            const u = raw - Math.floor(raw);
            if (age < gl.u0 * 0.25 || (!galeActive && Math.floor(raw) > Math.floor((duration - 0.42) / gl.travelDur + gl.u0))) {
              gl.mesh.visible = false;
              continue;
            }
            gl.mesh.visible = endFade > 0.04;
            const d = 0.85 + u * corridorLen;
            const px = from.x + dirX * d + perpX * (gl.lat + Math.sin(age * 11 + gl.u0 * 9) * 0.8 * scaleBoost);
            const pz = from.z + dirZ * d + perpZ * (gl.lat + Math.sin(age * 11 + gl.u0 * 9) * 0.8 * scaleBoost);
            gl.mesh.position.set(px, sampleGroundY(px, pz) + gl.hOff + Math.cos(age * 8 + gl.u0 * 7) * 0.4, pz);
            gl.mesh.rotation.set(age * gl.spin, yaw + age * gl.spin * 0.8, age * gl.spin * 0.6);
            gl.mesh.scale.setScalar(gl.sc * Math.sin(u * Math.PI) * endFade);
          }
        },
      };
    }

    // -------------------------------------------------------------------------
    // 9B & 9C. SCULPTED VOLUMETRIC HELICAL TORNADO & ELEMENTAL VORTEX DOMAINS
    //   - `wind_vortex` (`twister` 5.5s): wandering S-curving funnel cloud + dust collar + leaves!
    //   - `elemental_trap_vortex` (`fire_spin` 5.0s / `magma_storm` 5.5s / `whirlpool` 5.0s / `sand_tomb` 5.2s):
    //     anchored swirling helical elemental cyclone + base collar + crown billows + ascending debris!
    //   (Replaces flat stacked hula-hoop rings with a true continuous twisting 3D funnel shader!)
    // -------------------------------------------------------------------------
    else if (archetype === 'wind_vortex' || archetype === 'elemental_trap_vortex') {
      const idLow = skillId.toLowerCase();
      const isWindTornado = archetype === 'wind_vortex';
      const isFire = !isWindTornado && (idLow === 'fire_spin' || idLow === 'magma_storm' || skillType === 'fire');
      const isMagma = idLow === 'magma_storm';
      const isWater = !isWindTornado && (idLow === 'whirlpool' || skillType === 'water');
      const isSand = !isWindTornado && !isFire && !isWater;

      const duration = isWindTornado ? 5.5 : isMagma ? 5.5 : isSand ? 5.2 : 5.0;
      const vScale = Math.min(1.55, Math.sqrt(scaleBoost));
      const funnelHeight = (isWindTornado ? 6.6 : isMagma ? 5.8 : isFire ? 4.8 : isWater ? 3.8 : 4.1) * vScale;
      const funnelRadius = (isWindTornado ? 1.55 : isMagma ? 1.65 : isFire ? 1.45 : isWater ? 1.85 : 1.75) * vScale;
      const swayAmp = isWindTornado ? 0.34 : isFire ? 0.22 : 0.14;

      const colDark = isWindTornado
        ? 0x5c7388
        : isMagma
          ? 0x8f1a06
          : isFire
            ? 0xb82b08
            : isWater
              ? 0x0d4f8b
              : 0x6e4d26;
      const colMid = isWindTornado
        ? 0x9ec4d8
        : isMagma
          ? 0xf05614
          : isFire
            ? 0xff7b1c
            : isWater
              ? 0x2698e8
              : 0xc2934e;
      const colBright = isWindTornado
        ? 0xf0fbff
        : isFire
          ? 0xfff0a8
          : isWater
            ? 0xe8fbff
            : 0xf4dc98;
      const collarHex = isWindTornado
        ? 0x8e8474
        : isFire
          ? 0xff6e1c
          : isWater
            ? 0xdcf8ff
            : 0xb88b48;
      const crownHex = isWindTornado
        ? 0xd8eaf2
        : isMagma
          ? 0x7c3e32
          : isFire
            ? 0xff922b
            : isWater
              ? 0xb8f0ff
              : 0xd4aa62;
      const debrisHex = isWindTornado
        ? 0x4da848
        : isFire
          ? 0xff8c28
          : isWater
            ? 0x7ce2ff
            : 0x8b673c;
      const lightHex = isWindTornado
        ? 0x90d8ff
        : isFire
          ? 0xff6f20
          : isWater
            ? 0x38bdf8
            : 0xd8a852;

      const makeFunnelMat = (isOuter: boolean): THREE.Material => {
        if (!hasDom) {
          const fallback = makeBasicMat(isOuter ? colBright : colMid, isOuter ? 0.65 : 0.8, isFire && isOuter);
          return fallback;
        }
        const sm = new THREE.ShaderMaterial({
          vertexShader: TORNADO_FUNNEL_VERT,
          fragmentShader: TORNADO_FUNNEL_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: isFire && isOuter ? THREE.AdditiveBlending : THREE.NormalBlending,
          uniforms: {
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uSwayAmp: { value: swayAmp * (isOuter ? 1.08 : 1.0) },
            uSpinDir: { value: castSpinSign * (isOuter ? 1.35 : 1.0) },
            uIsOuter: { value: isOuter ? 1.0 : 0.0 },
            uSeed: { value: castSeed * 0.07 + (isOuter ? 3.1 : 0.0) },
            uColDark: { value: new THREE.Color(colDark) },
            uColMid: { value: new THREE.Color(colMid) },
            uColBright: { value: new THREE.Color(colBright) },
          },
        });
        materials.push(sm);
        return sm;
      };

      const funnelGeo = isWater || isSand ? tornadoBowlGeo : tornadoTallGeo;
      const coreMat = makeFunnelMat(false);
      const outerMat = makeFunnelMat(true);
      const coreMesh = new THREE.Mesh(funnelGeo, coreMat);
      const outerMesh = new THREE.Mesh(funnelGeo, outerMat);
      group.add(coreMesh);
      group.add(outerMesh);

      // Churning ground dust / surf foam / flame collar hugging the base where funnel scrapes ground!
      const collarCount = 10;
      const collarMat = makeLambertMat(collarHex, isFire ? 0xff4510 : 0x000000, isFire ? 0.65 : 0, 0.86);
      const collarPuffs: { mesh: THREE.Mesh; phase: number; rBase: number; spd: number; sc: number }[] = [];
      for (let i = 0; i < collarCount; i++) {
        const m = new THREE.Mesh(billowGeo, collarMat);
        group.add(m);
        collarPuffs.push({
          mesh: m,
          phase: (i / collarCount) * Math.PI * 2 + rnd(-0.25, 0.25),
          rBase: rnd(0.55, 1.35) * vScale,
          spd: castSpinSign * rnd(5.5, 9.2),
          sc: rnd(0.36, 0.72) * vScale,
        });
      }

      // Swirling airy crown wisps capping the upper funnel mouth (translucent, never an opaque dark lid!)
      const crownCount = 7;
      const crownMat = makeLambertMat(crownHex, isFire ? 0xe84814 : 0x3b6078, isFire ? 0.58 : 0.2, 0.46);
      crownMat.depthWrite = false;
      const crownPuffs: { mesh: THREE.Mesh; phase: number; rBase: number; sc: number }[] = [];
      for (let i = 0; i < crownCount; i++) {
        const m = new THREE.Mesh(billowGeo, crownMat);
        group.add(m);
        crownPuffs.push({
          mesh: m,
          phase: (i / crownCount) * Math.PI * 2 + rnd(-0.3, 0.3),
          rBase: rnd(0.85, 1.65) * funnelRadius * 0.78,
          sc: rnd(0.55, 0.98) * vScale,
        });
      }

      // 22 varied 3D debris/leaf/ember chunks spiraling smoothly UP the S-curved funnel wall!
      const debrisCount = 22;
      const debrisMat = makeLambertMat(debrisHex, isFire ? 0xff5a18 : 0x162418, isFire ? 0.85 : 0.12);
      const debrisChunks: { mesh: THREE.Mesh; phase: number; speed: number; hOff: number; sc: number }[] = [];
      for (let i = 0; i < debrisCount; i++) {
        const m = new THREE.Mesh(isFire ? billowGeo : rockSlabGeo, debrisMat);
        const sc = rnd(0.16, 0.34) * vScale;
        m.scale.set(sc * 1.15, sc * 0.65, sc);
        group.add(m);
        debrisChunks.push({
          mesh: m,
          phase: rnd(0, Math.PI * 2),
          speed: castSpinSign * rnd(7.5, 14.5),
          hOff: Math.random(),
          sc,
        });
      }

      const swayFreq = rnd(1.7, 2.7);
      const swayPhase = rnd(0, Math.PI * 2);
      const swayDriftAmp = rnd(1.0, 1.85) * castSpinSign;
      let cx = to.x;
      let cz = to.z;
      const driftVx = isWindTornado ? dirX * rnd(1.8, 2.7) : 0;
      const driftVz = isWindTornado ? dirZ * rnd(1.8, 2.7) : 0;
      let emitAcc = 0;
      addShake(isMagma ? 0.42 : 0.24);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const fadeIn = Math.min(1, age / 0.34);
          const fadeOut = Math.min(1, (1 - p) / 0.16);
          const env = fadeIn * fadeOut;

          if (isWindTornado) {
            const sway = Math.sin(age * swayFreq + swayPhase) * swayDriftAmp;
            cx += (driftVx + perpX * sway) * dt;
            cz += (driftVz + perpZ * sway) * dt;
          }
          const cy = sampleGroundY(cx, cz);

          // Update inner & outer sculpted helical funnel meshes
          const curH = Math.max(0.1, funnelHeight * (0.35 + env * 0.65));
          const curR = Math.max(0.1, funnelRadius * (0.45 + env * 0.55));
          coreMesh.position.set(cx, cy - 0.08, cz);
          coreMesh.scale.set(curR, curH, curR);
          outerMesh.position.set(cx, cy - 0.05, cz);
          outerMesh.scale.set(curR * 1.18, curH * 1.03, curR * 1.18);

          if (coreMat instanceof THREE.ShaderMaterial) {
            coreMat.uniforms.uTime.value = age;
            coreMat.uniforms.uOpacity.value = env;
          } else {
            (coreMat as THREE.MeshBasicMaterial).opacity = env * 0.8;
          }
          if (outerMat instanceof THREE.ShaderMaterial) {
            outerMat.uniforms.uTime.value = age;
            outerMat.uniforms.uOpacity.value = env;
          } else {
            (outerMat as THREE.MeshBasicMaterial).opacity = env * 0.65;
          }

          // Update ground dust / surf / flame collar puffs hugging terrain around base
          collarMat.opacity = env * 0.86;
          for (const cp of collarPuffs) {
            const ang = cp.phase + age * cp.spd;
            const pulseR = cp.rBase * (0.65 + env * 0.52 + Math.sin(age * 9 + cp.phase) * 0.16);
            const px = cx + Math.cos(ang) * pulseR;
            const pz = cz + Math.sin(ang) * pulseR;
            const py = sampleGroundY(px, pz) + 0.18 + Math.abs(Math.sin(age * 7 + cp.phase)) * 0.28;
            cp.mesh.position.set(px, py, pz);
            const s = cp.sc * (0.55 + env * 0.55);
            cp.mesh.scale.set(s * 1.25, s * 0.68, s * 1.25);
            cp.mesh.rotation.y += dt * 5;
            cp.mesh.visible = env > 0.06;
          }

          // Update upper storm crown billows following top spine sway
          const topBend = swayAmp * curR;
          const topOffX = Math.sin(4.4 - age * 4.2 + castSeed * 0.07) * topBend;
          const topOffZ = Math.cos(3.8 - age * 3.7 + castSeed * 0.07 * 1.3) * topBend;
          crownMat.opacity = env * 0.42;
          for (const cr of crownPuffs) {
            const ang = cr.phase + age * castSpinSign * 3.8;
            const rr = cr.rBase * (0.6 + env * 0.45);
            cr.mesh.position.set(
              cx + topOffX + Math.cos(ang) * rr,
              cy + curH * 0.9 + Math.sin(age * 5 + cr.phase) * 0.22,
              cz + topOffZ + Math.sin(ang) * rr,
            );
            const s = cr.sc * (0.5 + env * 0.6);
            cr.mesh.scale.set(s * 1.35, s * 0.62, s * 1.35);
            cr.mesh.rotation.y += dt * 3.2;
            cr.mesh.visible = env > 0.08;
          }

          // Update ascending 3D debris/leaves/embers hugging the S-curved funnel silhouette
          for (const d of debrisChunks) {
            const hFrac = (d.hOff + age * 0.68) % 1;
            const ang = d.phase + age * d.speed;
            const profR =
              isWater || isSand
                ? 0.42 + Math.pow(hFrac, 0.92) * 1.15
                : 0.26 + Math.pow(hFrac, 1.4) * 1.05;
            const rr = profR * curR * 1.18;
            const bendH = Math.pow(hFrac, 1.25) * swayAmp * curR;
            const bx = Math.sin(hFrac * 4.4 - age * 4.2 + castSeed * 0.07) * bendH;
            const bz = Math.cos(hFrac * 3.8 - age * 3.7 + castSeed * 0.07 * 1.3) * bendH;
            d.mesh.position.set(
              cx + bx + Math.cos(ang) * rr,
              cy + 0.22 + hFrac * curH * 0.95,
              cz + bz + Math.sin(ang) * rr,
            );
            d.mesh.rotation.x += dt * 10.5;
            d.mesh.rotation.y += dt * 8.5;
            d.mesh.visible = env > 0.08;
          }

          emitAcc += dt;
          if (isWindTornado && env > 0.2 && emitAcc >= 0.08) {
            emitAcc = 0;
            const pullAng = Math.random() * Math.PI * 2;
            const pullR = (1.2 + Math.random() * 2.8) * vScale;
            const px = cx + Math.cos(pullAng) * pullR;
            const pz = cz + Math.sin(pullAng) * pullR;
            particles.spawnBurst({
              x: px,
              y: sampleGroundY(px, pz) + 0.3,
              z: pz,
              kind: PARTICLE_KIND.LEAF,
              count: 6,
              speedMin: 2.4,
              speedMax: 5.5,
              upBias: 4.2,
              radiusMin: 0.09,
              radiusMax: 0.17,
              lifeMin: 1.0,
              lifeMax: 1.9,
              palette: [0xdcf6ff, 0x90d4f8, 0x69db4c, 0xa89278],
            });
          }

          if (actor.lightIndex >= 0) {
            const flicker = isFire ? 0.82 + 0.18 * Math.sin(age * 38) : 1.0;
            lights[actor.lightIndex].position.set(cx, cy + 2.4, cz);
            lights[actor.lightIndex].intensity = env * (isMagma ? 4.4 : isFire ? 3.2 : 2.2) * flicker;
          }
        },
      };
      actor.lightIndex = claimLight(actor, lightHex, 16);
    }

    // -------------------------------------------------------------------------
    // 10. DRACO METEOR — 2.65s 5-wave escalating pixel-orb meteor barrage!
    //     4 fast vanguard meteors carve surrounding craters -> 1 massive finale hero meteor slams dead center!
    //     Each meteor features 3-stage choreography:
    //       1. Shrinking ground heat-telegraph ring + hypervelocity accelerating dive (`fallP^2.35`)
    //       2. Exact-frame touchdown callback + dazzling white-gold masking fireball + bowl rock ejecta
    //       3. Rolling pyroclastic pixel-orb dust ring + bouncing glowing lava chunks!
    // -------------------------------------------------------------------------
    else if (archetype === 'draco_meteor') {
      const count = Math.max(1, Math.min(20, Math.round(5 * entityCountMult)));
      const vanguardSpan = Math.min(1.15, 0.72 * entitySpreadMult);
      const duration = Math.max(2.65, vanguardSpan + 1.65);
      const postDur = 0.88;
      const meteorSizeBoost = Math.max(0.3, Math.min(3.5, entitySizeMult));
      const lavaChunkMat = makeLambertMat(0x3a1c17, 0xff5a18, 1.15, 1.0);
      const meteors: {
        cluster: PixelOrbClusterHandle;
        orbMats: PixelOrbPaletteMats;
        dustMats: PixelOrbPaletteMats;
        telegraphRing: THREE.Mesh;
        telegraphMat: THREE.MeshBasicMaterial;
        flashOrbs: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; sc: number }[];
        dustRingOrbs: { mesh: THREE.Mesh; ang: number; maxR: number; lift: number; sc: number; ph: number }[];
        lavaChunks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; spinX: number; spinY: number; sc: number }[];
        tailDir: THREE.Vector3;
        baseSc: number;
        impactWeight: number;
        isFinal: boolean;
        impactRing: THREE.Mesh;
        impactRingMat: THREE.MeshBasicMaterial;
        start: THREE.Vector3;
        end: THREE.Vector3;
        delay: number;
        fallDur: number;
        impacted: boolean;
      }[] = [];

      const meteorAngleBase = rnd(0, Math.PI * 2);
      const approachAzJitter = rnd(-0.48, 0.48);
      const mDirX = dirX * Math.cos(approachAzJitter) - dirZ * Math.sin(approachAzJitter);
      const mDirZ = dirX * Math.sin(approachAzJitter) + dirZ * Math.cos(approachAzJitter);

      for (let i = 0; i < count; i++) {
        const isFinal = i === count - 1;
        const offAng = meteorAngleBase + (i / Math.max(1, count - 1)) * Math.PI * 2 + rnd(-0.35, 0.35);
        const ringBand = count > 6 ? 1 + Math.floor(i / 6) * 0.42 : 1;
        const offR = isFinal ? rnd(0.0, 0.28) : rnd(1.7, 3.25) * ringBand * scaleBoost * entitySpreadMult;
        const ex = to.x + Math.cos(offAng) * offR;
        const ez = to.z + Math.sin(offAng) * offR;
        const ey = sampleGroundY(ex, ez) + 0.12;
        const skyRun = isFinal ? rnd(9.5, 12.0) : rnd(7.2, 9.8);
        const skyHeight = isFinal ? rnd(17.0, 21.0) : rnd(13.0, 16.5);
        const start = new THREE.Vector3(ex - mDirX * skyRun, ey + skyHeight, ez - mDirZ * skyRun);
        const end = new THREE.Vector3(ex, ey, ez);

        const orbMats = createPixelOrbPaletteMats(
          makeBasicMat,
          makeLambertMat,
          isFinal ? 0xffffff : 0xfff4bd,
          isFinal ? 0xff7b1c : 0xff6b24,
          isFinal ? 0xc2250c : 0x8a38ff,
          0x3c2233,
        );
        const dustMats = createPixelOrbPaletteMats(
          makeBasicMat,
          makeLambertMat,
          0xfff2a6,
          0xff7a24,
          0x785947,
          0x3d302c,
        );
        const cluster = createPixelOrbCluster(group, microOrbGeo, orbMats, {
          beadCount: isFinal ? 10 : count > 9 ? 5 : 7,
          tailCount: isFinal ? 6 : count > 9 ? 3 : 4,
          clusterRadius: isFinal ? 0.42 : 0.3,
          beadSize: isFinal ? 0.94 : 0.68,
        });
        cluster.root.visible = false;
        const tailDir = start.clone().sub(end).normalize();
        const baseSc = (isFinal ? 1.26 : rnd(0.68, 0.86)) * scaleBoost * meteorSizeBoost;
        const impactWeight = (isFinal ? 1.0 : 0.56) * Math.max(0.45, Math.min(2.4, meteorSizeBoost));

        // Stage 1: Shrinking crimson/amber ground impact telegraph ring!
        const telegraphMat = makeBasicMat(isFinal ? 0xff5a1f : 0xff8c2b, 0.85, true);
        const telegraphRing = new THREE.Mesh(ringArcGeo, telegraphMat);
        telegraphRing.position.set(ex, ey + 0.04, ez);
        telegraphRing.visible = false;
        group.add(telegraphRing);

        // Stage 2: Blinding white-gold masking fireball puffs covering the 110ms crater punch!
        const flashOrbs: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; sc: number }[] = [];
        const flashCnt = isFinal ? 6 : count > 10 ? 3 : 4;
        const fxScale = Math.min(2.2, meteorSizeBoost);
        for (let f = 0; f < flashCnt; f++) {
          const fa = (f / flashCnt) * Math.PI * 2 + rnd(-0.25, 0.25);
          const fr = f === 0 ? 0 : rnd(0.35, isFinal ? 1.15 : 0.72) * scaleBoost * fxScale;
          const fm = new THREE.Mesh(microOrbGeo, f < 2 ? orbMats.coreMat : orbMats.midMat);
          fm.visible = false;
          group.add(fm);
          flashOrbs.push({
            mesh: fm,
            ox: Math.cos(fa) * fr,
            oy: (f === 0 ? 0.35 : rnd(0.18, isFinal ? 0.95 : 0.58)) * scaleBoost * fxScale,
            oz: Math.sin(fa) * fr,
            sc: (f === 0 ? (isFinal ? 2.8 : 1.95) : rnd(1.15, isFinal ? 2.1 : 1.45)) * scaleBoost * fxScale,
          });
        }

        // Stage 3a: Ground-hugging rolling pyroclastic pixel-orb dust & ember ring!
        const dustRingOrbs: { mesh: THREE.Mesh; ang: number; maxR: number; lift: number; sc: number; ph: number }[] = [];
        const dustCnt = isFinal ? 10 : count > 10 ? 5 : 7;
        for (let d = 0; d < dustCnt; d++) {
          const da = (d / dustCnt) * Math.PI * 2 + rnd(-0.22, 0.22);
          const dm = new THREE.Mesh(microOrbGeo, dustMats.midMat);
          dm.visible = false;
          group.add(dm);
          dustRingOrbs.push({
            mesh: dm,
            ang: da,
            maxR: (isFinal ? rnd(3.2, 4.5) : rnd(1.9, 2.85)) * Math.min(1.8, scaleBoost) * fxScale,
            lift: (isFinal ? rnd(0.75, 1.45) : rnd(0.45, 0.95)) * Math.min(1.6, scaleBoost) * fxScale,
            sc: (isFinal ? rnd(1.05, 1.65) : rnd(0.7, 1.15)) * Math.min(1.65, scaleBoost) * fxScale,
            ph: rnd(0, Math.PI * 2),
          });
        }

        // Stage 3b: Ballistic bouncing hot magma debris chunks flying off the crater rim!
        const lavaChunks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; spinX: number; spinY: number; sc: number }[] = [];
        const chunkCnt = isFinal ? 5 : count > 10 ? 2 : 3;
        for (let c = 0; c < chunkCnt; c++) {
          const ca = (c / chunkCnt) * Math.PI * 2 + rnd(-0.4, 0.4);
          const cSpd = (isFinal ? rnd(3.4, 6.2) : rnd(2.2, 4.4)) * Math.min(1.6, scaleBoost);
          const cm = new THREE.Mesh(rockSlabGeo, lavaChunkMat);
          cm.visible = false;
          group.add(cm);
          lavaChunks.push({
            mesh: cm,
            vx: Math.cos(ca) * cSpd + mDirX * (isFinal ? 1.5 : 0.8),
            vy: (isFinal ? rnd(5.2, 8.2) : rnd(3.6, 5.8)) * Math.min(1.4, scaleBoost),
            vz: Math.sin(ca) * cSpd + mDirZ * (isFinal ? 1.5 : 0.8),
            spinX: randSign() * rnd(7, 14),
            spinY: randSign() * rnd(6, 12),
            sc: (isFinal ? rnd(0.26, 0.44) : rnd(0.18, 0.3)) * Math.min(1.5, scaleBoost) * fxScale,
          });
        }

        const impactRingMat = makeBasicMat(isFinal ? 0xfff0a6 : 0xff7838, 0.9, true);
        const impactRing = new THREE.Mesh(ringArcGeo, impactRingMat);
        impactRing.position.set(ex, ey + 0.08, ez);
        impactRing.visible = false;
        group.add(impactRing);

        const vanguardIdxFrac = count > 2 ? i / (count - 2) : 0;
        const delay = isFinal
          ? count === 1
            ? 0.05
            : vanguardSpan + 0.24
          : 0.02 + vanguardIdxFrac * vanguardSpan + rnd(0, 0.04);

        meteors.push({
          cluster,
          orbMats,
          dustMats,
          telegraphRing,
          telegraphMat,
          flashOrbs,
          dustRingOrbs,
          lavaChunks,
          tailDir,
          baseSc,
          impactWeight,
          isFinal,
          impactRing,
          impactRingMat,
          start,
          end,
          delay,
          fallDur: isFinal ? 0.36 : rnd(0.28, 0.34),
          impacted: false,
        });
      }

      let trailAcc = 0;
      let flashPeak = 0;
      const flashPos = new THREE.Vector3(to.x, groundAtTo + 1.8, to.z);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age) => {
          trailAcc += dt;
          const emitTrailNow = trailAcc >= 0.04;
          if (emitTrailNow) trailAcc = 0;

          flashPeak = Math.max(0, flashPeak - dt * 13);

          for (let mi = 0; mi < meteors.length; mi++) {
            const m = meteors[mi];
            const lt = age - m.delay;
            if (lt < 0) {
              m.cluster.root.visible = false;
              m.telegraphRing.visible = false;
              continue;
            }
            const fallP = Math.min(1, lt / m.fallDur);
            if (fallP < 1) {
              // Stage 1: Shrinking target heat warning ring + hypervelocity accelerating dive!
              m.telegraphRing.visible = true;
              const telR = (m.isFinal ? 2.45 : 1.45) * (1.28 - fallP * 0.88) * Math.min(1.6, scaleBoost) * Math.min(2.2, meteorSizeBoost);
              m.telegraphRing.scale.set(telR, 0.16, telR);
              m.telegraphMat.opacity = (0.25 + fallP * 0.72) * (0.8 + 0.2 * Math.sin(age * 42));

              m.cluster.root.visible = true;
              m.impactRing.visible = false;
              const eased = Math.pow(fallP, 2.35);
              m.cluster.root.position.lerpVectors(m.start, m.end, eased);
              m.orbMats.setFade(1.0);
              m.cluster.update(age, m.baseSc, m.tailDir.x, m.tailDir.y, m.tailDir.z, m.isFinal ? 3.0 : 2.3);
              if (emitTrailNow) {
                particles.spawnBurst({
                  x: m.cluster.root.position.x,
                  y: m.cluster.root.position.y,
                  z: m.cluster.root.position.z,
                  kind: PARTICLE_KIND.FIRE,
                  count: m.isFinal ? 6 : 3,
                  speedMin: 0.8,
                  speedMax: 2.6,
                  upBias: 1.5,
                  radiusMin: 0.11,
                  radiusMax: 0.22,
                  lifeMin: 0.38,
                  lifeMax: 0.72,
                  palette: [0xfff0a6, 0xff6b24, 0x9b5cff],
                });
              }
            } else {
              m.telegraphRing.visible = false;
              if (!m.impacted) {
                m.impacted = true;
                // Fire exact-frame touchdown hook so THIS meteor carves its own crater immediately under the flash!
                params.onSubImpact?.({
                  x: m.end.x,
                  y: m.end.y,
                  z: m.end.z,
                  dirX: mDirX,
                  dirZ: mDirZ,
                  scale: m.impactWeight,
                  index: mi,
                  total: count,
                  isFinal: m.isFinal,
                });
                addShake(m.isFinal ? 1.05 : 0.48);
                flashPeak = m.isFinal ? 8.8 : 5.2;
                flashPos.copy(m.end).add(new THREE.Vector3(0, 1.6, 0));
                // High-velocity bowl-shaped rock & molten flame ejecta crown!
                particles.spawnBurst({
                  x: m.end.x,
                  y: m.end.y + 0.25,
                  z: m.end.z,
                  kind: PARTICLE_KIND.FIRE,
                  count: m.isFinal ? 22 : 12,
                  speedMin: m.isFinal ? 4.8 : 3.2,
                  speedMax: m.isFinal ? 11.5 : 7.8,
                  upBias: m.isFinal ? 6.2 : 4.2,
                  spread: m.isFinal ? 1.8 : 1.2,
                  radiusMin: 0.13,
                  radiusMax: m.isFinal ? 0.28 : 0.22,
                  lifeMin: 0.55,
                  lifeMax: 1.15,
                  palette: [0xffffff, 0xfff4bd, 0xff6b24, 0xd92c08],
                });
                particles.spawnBurst({
                  x: m.end.x,
                  y: m.end.y + 0.18,
                  z: m.end.z,
                  kind: PARTICLE_KIND.ROCK,
                  count: m.isFinal ? 18 : 10,
                  speedMin: m.isFinal ? 4.2 : 2.8,
                  speedMax: m.isFinal ? 10.5 : 6.8,
                  upBias: m.isFinal ? 6.8 : 4.8,
                  spread: m.isFinal ? 1.7 : 1.1,
                  radiusMin: 0.12,
                  radiusMax: m.isFinal ? 0.26 : 0.2,
                  lifeMin: 0.95,
                  lifeMax: 1.9,
                  palette: [0x5c4238, 0x856652, 0x3b2c26],
                });
              }

              const postAge = lt - m.fallDur;
              const postT = Math.min(1, postAge / postDur);
              m.cluster.root.visible = false;

              // Stage 2: Dazzling masking flash core (spikes IMMEDIATELY at 0..0.14s to mask the 110ms crater punch, dissolves by 0.34s!)
              const flashT = Math.min(1, postAge / (m.isFinal ? 0.36 : 0.28));
              const flashAlive = flashT < 1;
              const flashEnv = flashT < 0.28 ? 0.72 + (flashT / 0.28) * 0.28 : Math.max(0, 1 - (flashT - 0.28) / 0.72);
              m.orbMats.setFade(flashEnv);
              for (const fo of m.flashOrbs) {
                fo.mesh.visible = flashAlive && flashEnv > 0.04;
                if (fo.mesh.visible) {
                  const spreadF = 0.35 + easeOutCubic(flashT) * 1.1;
                  fo.mesh.position.set(
                    m.end.x + fo.ox * spreadF,
                    m.end.y + fo.oy * (0.55 + flashT * 0.95),
                    m.end.z + fo.oz * spreadF,
                  );
                  fo.mesh.scale.setScalar(fo.sc * flashEnv);
                }
              }

              // Stage 3a: Ground-hugging rolling pyroclastic pixel-orb dust ring (hot orange -> warm charred smoke!)
              const dustAlive = postT < 1;
              const dustFade = postT < 0.12 ? 1.0 : Math.max(0, 1 - Math.pow((postT - 0.12) / 0.88, 1.35));
              m.dustMats.setFade(dustFade);
              for (const dr of m.dustRingOrbs) {
                const radP = easeOutCubic(postT);
                const rDist = (m.isFinal ? 0.45 : 0.28) + radP * dr.maxR;
                const dSc = dr.sc * (0.65 + Math.sin(postT * Math.PI) * 0.55) * dustFade;
                dr.mesh.visible = dustAlive && dSc > 0.04;
                if (dr.mesh.visible) {
                  const wx = m.end.x + Math.cos(dr.ang) * rDist;
                  const wz = m.end.z + Math.sin(dr.ang) * rDist;
                  const gy = sampleGroundY(wx, wz);
                  const rollLift = Math.pow(postT, 0.75) * dr.lift + Math.sin(postT * 8 + dr.ph) * 0.12;
                  dr.mesh.position.set(wx, gy + 0.16 + rollLift, wz);
                  dr.mesh.scale.setScalar(dSc);
                  dr.mesh.material =
                    postT < 0.16
                      ? m.dustMats.coreMat
                      : postT < 0.34
                        ? m.dustMats.midMat
                        : postT < 0.62
                          ? m.dustMats.deepMat
                          : m.dustMats.smokeMat;
                }
              }

              // Stage 3b: Ballistic bouncing molten lava chunks!
              const gAcc = 18.5;
              for (const lc of m.lavaChunks) {
                const chunkFade = Math.max(0, 1 - Math.max(0, (postT - 0.65) / 0.35));
                lc.mesh.visible = postT < 0.98 && chunkFade > 0.04;
                if (lc.mesh.visible) {
                  const cx = m.end.x + lc.vx * postAge;
                  const cz = m.end.z + lc.vz * postAge;
                  const groundY = sampleGroundY(cx, cz);
                  const rawH = lc.vy * postAge - 0.5 * gAcc * postAge * postAge;
                  // Natural damped single bounce on the crater rim!
                  const h = rawH >= 0 ? rawH : Math.max(0, -rawH * 0.32 - 0.45 * gAcc * Math.pow(Math.max(0, postAge - (2 * lc.vy) / gAcc), 2));
                  lc.mesh.position.set(cx, groundY + lc.sc * 0.5 + h, cz);
                  lc.mesh.rotation.x += dt * lc.spinX;
                  lc.mesh.rotation.y += dt * lc.spinY;
                  lc.mesh.scale.setScalar(lc.sc * chunkFade);
                }
              }

              // Fast snappy shockwave ring (0..0.34s)
              const ringT = Math.min(1, postAge / (m.isFinal ? 0.36 : 0.28));
              m.impactRing.visible = ringT < 0.96;
              if (m.impactRing.visible) {
                const rr = (0.4 + easeOutCubic(ringT) * (m.isFinal ? 3.2 : 1.9)) * Math.min(1.6, scaleBoost);
                m.impactRing.scale.set(rr, 0.24, rr);
                m.impactRingMat.opacity = Math.max(0, (1 - ringT * ringT) * 0.85);
              }
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.copy(flashPos);
            pl.intensity = flashPeak * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff7024, 20);
    }

    // -------------------------------------------------------------------------
    // 11. KINETIC STRIKE — 1.30s rapid 9-hit martial flurry + 5-ray ground slam
    // -------------------------------------------------------------------------
    else if (archetype === 'kinetic_strike') {
      const duration = 1.3;
      const slashCount = Math.max(3, Math.min(28, Math.round(9 * entityCountMult)));
      const slashes: {
        mesh: THREE.Mesh;
        mat: THREE.MeshPhongMaterial;
        delay: number;
        angZ: number;
        angY: number;
        offY: number;
        struck: boolean;
      }[] = [];

      for (let i = 0; i < slashCount; i++) {
        const mat = makeLitEnergyMat(i % 2 === 0 ? 0xfff2c2 : 0xff6b2b, 0.95, false, i % 2 === 0 ? 0xffe066 : 0xff922b, 0.56);
        const mesh = new THREE.Mesh(crescentSlashGeo, mat);
        mesh.visible = false;
        group.add(mesh);
        slashes.push({
          mesh,
          mat,
          delay: Math.min(0.75, (i * (0.68 / Math.max(1, slashCount)) + rnd(0, 0.04)) * entitySpreadMult),
          angZ: randSign() * rnd(0.45, 1.35),
          angY: yaw + rnd(-1.45, 1.45),
          offY: rnd(0.45, 1.95),
          struck: false,
        });
      }

      // Forward punch-rush impact streaks bridging Pokémon -> strike zone + expanding sculpted 3D shockwave ring!
      const rushStreaks: { mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; delay: number; lat: number; offY: number }[] = [];
      for (let i = 0; i < 4; i++) {
        const rMat = makeLitEnergyMat(i % 2 === 0 ? 0xfff4cc : 0xff8c38, 0.9, false, 0xffd43b, 0.55);
        const rMesh = new THREE.Mesh(unitCylGeo, rMat);
        rMesh.visible = false;
        group.add(rMesh);
        rushStreaks.push({
          mesh: rMesh,
          mat: rMat,
          delay: i * 0.14 * entitySpreadMult,
          lat: (i % 2 === 0 ? 1 : -1) * (0.28 + i * 0.14) * scaleBoost * entitySpreadMult,
          offY: 0.45 + (i % 3) * 0.35,
        });
      }
      const shockMat = makeLitEnergyMat(0xffe066, 0.9, false, 0xff6b2b, 0.55);
      const shockWave = new THREE.Mesh(ringArcGeo, shockMat);
      shockWave.visible = false;
      group.add(shockWave);

      let finalSlamDone = false;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          syncTrackedCaster(dt, 'rigid');
          const mzlK = computeMuzzlePos(0.55);
          for (const rs of rushStreaks) {
            const rt = (age - rs.delay) / 0.24;
            if (rt <= 0 || rt >= 1) {
              rs.mesh.visible = false;
              continue;
            }
            rs.mesh.visible = true;
            TMP_A.set(mzlK.x + perpX * rs.lat, mzlK.y + rs.offY * 0.5, mzlK.z + perpZ * rs.lat);
            TMP_B.set(to.x + perpX * (rs.lat * 0.45), to.y + rs.offY, to.z + perpZ * (rs.lat * 0.45));
            orientSegmentBetween(rs.mesh, TMP_A, TMP_B, (0.09 + Math.sin(rt * Math.PI) * 0.08) * scaleBoost);
            rs.mat.opacity = Math.sin(rt * Math.PI) * 0.85;
          }
          for (const s of slashes) {
            const lt = age - s.delay;
            if (lt < 0 || lt > 0.28) {
              s.mesh.visible = false;
              continue;
            }
            if (!s.struck) {
              s.struck = true;
              addShake(0.24);
              particles.spawnBurst({
                x: to.x,
                y: to.y + s.offY,
                z: to.z,
                kind: PARTICLE_KIND.ENERGY,
                count: 6,
                speedMin: 4.5,
                speedMax: 9.2,
                upBias: 1.6,
                spread: 1.6,
                radiusMin: 0.09,
                radiusMax: 0.16,
                lifeMin: 0.35,
                lifeMax: 0.72,
                palette: [0xfff4c2, 0xff8c38, 0xe84824],
              });
            }
            const sp = lt / 0.28;
            s.mesh.visible = true;
            s.mesh.position.set(to.x, to.y + s.offY, to.z);
            s.mesh.rotation.set(Math.PI * 0.5, s.angY, s.angZ + sp * 0.6);
            const len = (0.7 + Math.sin(sp * Math.PI) * 1.65) * scaleBoost * entitySizeMult;
            s.mesh.scale.set(0.85 * scaleBoost * entitySizeMult, len, 0.85 * scaleBoost * entitySizeMult);
            s.mat.opacity = Math.max(0, (1 - sp * sp) * 0.95);
          }

          // Final heavy ground shockwave + expanding FBM kinetic wave ring!
          if (age >= 0.7) {
            const ct = Math.min(1, (age - 0.7) / 0.42);
            shockWave.visible = ct < 0.98;
            shockWave.position.set(to.x + dirX * (ct * 1.4), groundAtTo + 0.22, to.z + dirZ * (ct * 1.4));
            shockWave.rotation.y = yaw + age * 2.4;
            const r = (0.7 + easeOutCubic(ct) * 3.4) * scaleBoost * entitySizeMult;
            shockWave.scale.set(r, (0.65 + Math.sin(ct * Math.PI) * 1.2) * scaleBoost * entitySizeMult, r);
            syncStreamMat(shockMat, age * 2.4, Math.max(0, (1 - ct * ct) * 0.82));
          } else {
            shockWave.visible = false;
          }

          if (!finalSlamDone && age >= 0.74) {
            finalSlamDone = true;
            addShake(0.55);
            for (let r = 0; r < 5; r++) {
              const rayAng = yaw + (r / 5) * Math.PI * 2;
              particles.spawnBurst({
                x: to.x + Math.cos(rayAng) * 0.5,
                y: to.y + 0.25,
                z: to.z + Math.sin(rayAng) * 0.5,
                kind: PARTICLE_KIND.EARTH,
                count: 7,
                speedMin: 4.5,
                speedMax: 9.5,
                dirX: Math.cos(rayAng),
                dirY: 0.28,
                dirZ: Math.sin(rayAng),
                upBias: 2.2,
                spread: 0.24,
                radiusMin: 0.12,
                radiusMax: 0.22,
                lifeMin: 0.75,
                lifeMax: 1.45,
                palette: [0x8b6743, 0xb88c58, 0xff9b42],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, to.y + 1.3, to.z);
            pl.intensity = Math.max(0, (1 - p) * 4.2 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xff8838, 13);
    }

    // -------------------------------------------------------------------------
    // 12. PSYCHIC TELEKINESIS — 1.85s levitation, eerie orbit & ballistic lance!
    // -------------------------------------------------------------------------
    else if (archetype === 'psychic_telekinesis') {
      const duration = 1.85;
      const chunkCount = Math.max(3, Math.min(24, Math.round(8 * entityCountMult)));
      const rockMat = makeLambertMat(0x7c6a82, 0xb84dff, 0.65, 1.0);
      const rimMat = makeBasicMat(0xf08cff, 0.65, true);
      const chunks: {
        holder: THREE.Group;
        homeX: number;
        homeZ: number;
        homeY: number;
        orbitAng: number;
        orbitR: number;
        hoverH: number;
        launchX: number;
        launchY: number;
        launchZ: number;
        launchCaptured: boolean;
        launchedHit: boolean;
      }[] = [];

      for (let i = 0; i < chunkCount; i++) {
        const ang = (i / chunkCount) * Math.PI * 2;
        const rr = (1.6 + (i % 3) * 0.65) * scaleBoost * entitySpreadMult;
        const hx = from.x + Math.cos(ang) * rr;
        const hz = from.z + Math.sin(ang) * rr;
        const hy = sampleGroundY(hx, hz);

        const holder = new THREE.Group();
        const stone = new THREE.Mesh(rockSlabGeo, rockMat);
        const rim = new THREE.Mesh(rockSlabGeo, rimMat);
        rim.scale.setScalar(1.24);
        holder.add(stone);
        holder.add(rim);
        const sc = (0.38 + (i % 3) * 0.14) * scaleBoost * entitySizeMult;
        holder.scale.setScalar(sc);
        holder.position.set(hx, hy, hz);
        group.add(holder);

        chunks.push({
          holder,
          homeX: hx,
          homeZ: hz,
          homeY: hy,
          orbitAng: ang,
          orbitR: rr,
          hoverH: 1.55 + (i % 3) * 0.48,
          launchX: hx,
          launchY: hy + 1.55,
          launchZ: hz,
          launchCaptured: false,
          launchedHit: false,
        });
      }

      // 3 expanding translucent violet psychic distortion wave rings!
      const psyRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number; onTarget: boolean }[] = [];
      for (let ri = 0; ri < 3; ri++) {
        const pMat = makeBasicMat(ri === 2 ? 0xffb8ff : 0xd866ff, 0.78, true);
        const pm = new THREE.Mesh(ringArcGeo, pMat);
        pm.visible = false;
        group.add(pm);
        psyRings.push({ mesh: pm, mat: pMat, phase: ri * 0.28, onTarget: ri === 2 });
      }

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          if (age < 1.05) {
            syncTrackedCaster(dt, 'origin_only');
          }
          for (const pr of psyRings) {
            if (!pr.onTarget) {
              const wt = age < 1.05 ? ((age + pr.phase) * 1.4) % 1 : -1;
              if (wt < 0) {
                pr.mesh.visible = false;
              } else {
                pr.mesh.visible = true;
                pr.mesh.position.set(from.x, from.y + 0.55 + wt * 0.85, from.z);
                const rr = (0.75 + wt * 2.8) * scaleBoost;
                pr.mesh.scale.set(rr, 0.55, rr);
                pr.mat.opacity = Math.sin(wt * Math.PI) * 0.74;
              }
            } else {
              const it = (age - 1.25) / 0.55;
              if (it <= 0 || it >= 1) {
                pr.mesh.visible = false;
              } else {
                pr.mesh.visible = true;
                pr.mesh.position.set(to.x, groundAtTo + 0.22, to.z);
                const rr = (0.9 + easeOutCubic(it) * 4.4) * scaleBoost;
                pr.mesh.scale.set(rr, 0.75, rr);
                pr.mat.opacity = (1 - it * it) * 0.86;
              }
            }
          }
          for (let i = 0; i < chunks.length; i++) {
            const c = chunks[i];
            if (age < 0.45) {
              // Phase 1: Rip up from terrain & levitate around moving caster!
              const lt = easeOutCubic(age / 0.45);
              const ox = from.x + Math.cos(c.orbitAng) * c.orbitR;
              const oz = from.z + Math.sin(c.orbitAng) * c.orbitR;
              c.holder.position.set(
                THREE.MathUtils.lerp(c.homeX, ox, lt),
                THREE.MathUtils.lerp(c.homeY, from.y + c.hoverH, lt),
                THREE.MathUtils.lerp(c.homeZ, oz, lt),
              );
            } else if (age < 1.05) {
              // Phase 2: Eerie hovering spin-orbit gathering psychic energy around live caster
              const ot = (age - 0.45) / 0.6;
              const ang = c.orbitAng + ot * 3.4;
              c.holder.position.set(
                from.x + Math.cos(ang) * c.orbitR,
                from.y + c.hoverH + Math.sin(age * 14 + i) * 0.22,
                from.z + Math.sin(ang) * c.orbitR,
              );
            } else {
              // Phase 3: High-velocity telekinetic lance straight into target!
              if (!c.launchCaptured) {
                c.launchCaptured = true;
                c.launchX = c.holder.position.x;
                c.launchY = c.holder.position.y;
                c.launchZ = c.holder.position.z;
              }
              const lt = Math.min(1, (age - 1.05) / 0.36);
              const eased = lt * lt;
              c.holder.position.set(
                THREE.MathUtils.lerp(c.launchX, to.x, eased),
                THREE.MathUtils.lerp(c.launchY, groundAtTo + 0.65, eased),
                THREE.MathUtils.lerp(c.launchZ, to.z, eased),
              );
              if (lt >= 1) {
                if (!c.launchedHit) {
                  c.launchedHit = true;
                  if (i === 0) addShake(0.36);
                  particles.spawnBurst({
                    x: to.x,
                    y: groundAtTo + 0.6,
                    z: to.z,
                    kind: PARTICLE_KIND.PSYCHIC,
                    count: 5,
                    speedMin: 3.0,
                    speedMax: 7.2,
                    upBias: 2.5,
                    radiusMin: 0.1,
                    radiusMax: 0.18,
                    lifeMin: 0.55,
                    lifeMax: 1.15,
                    palette: [0xffd8ff, 0xe05cff, 0x9b66ff],
                  });
                }
                c.holder.visible = false;
              }
            }
            c.holder.rotation.x += dt * 7.5;
            c.holder.rotation.y += dt * 6.0;
          }

          rimMat.opacity = Math.max(0, (1 - Math.max(0, (p - 0.72) / 0.28)) * 0.72);
          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            const lp = Math.max(0, Math.min(1, (age - 0.45) / 0.3));
            pl.position.set(
              THREE.MathUtils.lerp(from.x, to.x, lp),
              groundAtTo + 1.8,
              THREE.MathUtils.lerp(from.z, to.z, lp),
            );
            pl.intensity = Math.max(0, Math.sin(p * Math.PI) * 3.8 * scaleBoost);
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xe05cff, 15);
    }

    // -------------------------------------------------------------------------
    // 13. GRASS — THORN VINE SURGE (Frenzy Plant / Leaf Storm / Power Whip / Razor Leaf)
    //     Organic gnarled, S-curved thorny briar vines erupting in irregular wandering clusters
    //     (some crawling low, some lashing diagonally!) + fluttering asymmetric razor leaves!
    // -------------------------------------------------------------------------
    else if (archetype === 'thorn_vine_surge') {
      const duration = 1.85 + Math.min(1.45, Math.max(0, scaleBoost - 1) * 0.55);

      const vineMatDark = makeLambertMat(0x216b30, 0x12381c, 0.2);
      const vineMatFresh = makeLambertMat(0x379944, 0x1b5e20, 0.28);
      const thornMat = makeLambertMat(0x94d82d, 0x5c940d, 0.35);
      const leafMat = makeElementalStreamMat({
        mode: 5,
        coreHex: 0xd8f5a2,
        midHex: 0x51cf66,
        deepHex: 0x2b8a3e,
        wobble: 0.04,
        additive: false,
        opacity: 0.88,
      });

      // Random per-cast organic pattern: meandering crawl, asymmetrical cluster, or lashing whip!
      const pattern = Math.floor(rnd(0, 3));
      const clusterBiasX = rnd(-0.65, 0.65) * scaleBoost;
      const clusterBiasZ = rnd(-0.65, 0.65) * scaleBoost;
      const vineCount = Math.max(4, Math.min(28, Math.round(rnd(10, 14) * entityCountMult)));

      interface VineNode {
        pivot: THREE.Group;
        maxH: number;
        rad: number;
        delay: number;
        pitchX: number;
        rollZ: number;
        yawA: number;
        swayFreq: number;
        swayAmp: number;
      }
      const vines: VineNode[] = [];
      for (let i = 0; i < vineCount; i++) {
        const isPath = i < Math.floor(vineCount * 0.42);
        const frac = isPath ? rnd(0.14, 0.92) : 1.0;
        const scatterA = rnd(0, Math.PI * 2);
        const scatterR = Math.pow(Math.random(), 0.65) * rnd(1.0, 2.75) * scaleBoost * entitySpreadMult;
        const bx = isPath
          ? THREE.MathUtils.lerp(from.x, to.x, frac) + perpX * rnd(-1.15, 1.15) * scaleBoost * entitySpreadMult
          : to.x + clusterBiasX * 0.5 + Math.cos(scatterA) * scatterR;
        const bz = isPath
          ? THREE.MathUtils.lerp(from.z, to.z, frac) + perpZ * rnd(-1.15, 1.15) * scaleBoost * entitySpreadMult
          : to.z + clusterBiasZ * 0.5 + Math.sin(scatterA) * scatterR;
        const by = sampleGroundY(bx, bz);

        const pivot = new THREE.Group();
        pivot.position.set(bx, by - 0.14, bz);
        const stem = new THREE.Mesh(crookedVineGeo, i % 3 === 0 ? vineMatFresh : vineMatDark);
        pivot.add(stem);
        // Sprout 1–2 asymmetric side-thorns / leaf spurs along the gnarled bend!
        const spurCount = Math.random() < 0.6 ? 2 : 1;
        for (let s = 0; s < spurCount; s++) {
          const spur = new THREE.Mesh(spikeGeo, thornMat);
          const sh = rnd(0.32, 0.78);
          spur.position.set(Math.sin(sh * 3.8 + 0.4) * 0.34, sh, Math.cos(sh * 4.5 - 0.6) * 0.22);
          spur.rotation.set(rnd(-1.1, 1.1), rnd(0, Math.PI * 2), rnd(-1.1, 1.1));
          spur.scale.set(rnd(0.35, 0.62), rnd(0.28, 0.52), rnd(0.35, 0.62));
          pivot.add(spur);
        }
        group.add(pivot);

        const lowCrawler = pattern === 0 ? Math.random() < 0.42 : Math.random() < 0.25;
        vines.push({
          pivot,
          maxH: (lowCrawler ? rnd(1.5, 2.7) : rnd(1.9, 3.8)) * scaleBoost * entitySizeMult,
          rad: rnd(0.16, 0.36) * scaleBoost * entitySizeMult,
          delay: Math.min(0.48, (isPath ? frac * 0.26 + rnd(0, 0.06) : rnd(0.14, 0.44)) * entitySpreadMult),
          pitchX: lowCrawler ? rnd(0.62, 1.05) * randSign() : rnd(-0.48, 0.48),
          rollZ: lowCrawler ? rnd(0.55, 0.95) * randSign() : rnd(-0.48, 0.48),
          yawA: rnd(0, Math.PI * 2),
          swayFreq: rnd(4.2, 8.6),
          swayAmp: rnd(0.08, 0.22),
        });
      }

      // 4–6 asymmetric razor-leaf gale ribbons whipping chaotically through the vines (NO solid ring!)
      const leafWhipCount = Math.floor(rnd(4, 7));
      const leafWhips: { mesh: THREE.Mesh; oy: number; rx: number; rz: number; ang: number; speed: number; delay: number; sc: number }[] = [];
      for (let i = 0; i < leafWhipCount; i++) {
        const lw = new THREE.Mesh(crescentSlashGeo, leafMat);
        lw.visible = false;
        group.add(lw);
        leafWhips.push({
          mesh: lw,
          oy: rnd(0.45, 2.4) * scaleBoost,
          rx: rnd(-0.55, 0.55),
          rz: rnd(-0.7, 0.7),
          ang: rnd(0, Math.PI * 2),
          speed: rnd(3.2, 6.4) * randSign(),
          delay: rnd(0.1, 0.38),
          sc: rnd(0.95, 1.95) * scaleBoost,
        });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const fadeOut = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;

          for (let i = 0; i < vines.length; i++) {
            const v = vines[i];
            const lp = Math.max(0, Math.min(1, (p - v.delay) / 0.38));
            const grow = lp * lp * (3 - 2 * lp);
            const retract = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
            const k = grow * retract;
            v.pivot.visible = k > 0.02;
            if (k > 0.02) {
              v.pivot.scale.set(v.rad * (0.4 + 0.6 * k), v.maxH * k, v.rad * (0.4 + 0.6 * k));
              const sway = Math.sin(age * v.swayFreq + i * 1.9) * v.swayAmp;
              v.pivot.rotation.set(v.pitchX + sway, v.yawA + age * 0.45 * castSpinSign, v.rollZ - sway * 0.8);
            }
          }

          syncStreamMat(leafMat, age * 1.5, fadeOut * 0.85);
          for (const lw of leafWhips) {
            const wp = (p - lw.delay) / 0.56;
            if (wp >= 0 && wp <= 1) {
              lw.mesh.visible = true;
              const s = Math.sin(wp * Math.PI);
              lw.mesh.position.set(
                to.x + Math.cos(lw.ang + age * lw.speed) * 0.55 * scaleBoost,
                groundAtTo + lw.oy + wp * 0.65,
                to.z + Math.sin(lw.ang + age * lw.speed) * 0.55 * scaleBoost,
              );
              lw.mesh.rotation.set(lw.rx, lw.ang + age * lw.speed, lw.rz);
              lw.mesh.scale.setScalar(lw.sc * (0.55 + 0.65 * s));
            } else {
              lw.mesh.visible = false;
            }
          }

          emitAcc += dt;
          if (p > 0.1 && p < 0.82 && emitAcc >= 0.06) {
            emitAcc = 0;
            particles.spawnBurst({
              x: to.x + rnd(-1.8, 1.8) * scaleBoost,
              y: groundAtTo + rnd(0.4, 1.5),
              z: to.z + rnd(-1.8, 1.8) * scaleBoost,
              kind: PARTICLE_KIND.LEAF,
              count: 6,
              speedMin: 2.0,
              speedMax: 7.0,
              upBias: 3.0,
              spread: 1.5,
              radiusMin: 0.08,
              radiusMax: 0.19,
              lifeMin: 1.1,
              lifeMax: 2.3,
              palette: [0x2b8a3e, 0x51cf66, 0x94d82d, 0xffe066],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.9, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 3.0 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x69db4c, 15);
    }

    // -------------------------------------------------------------------------
    // 14. POISON — VENOM MIRE BURST (Sludge Wave / Sludge Bomb / Gunk Shot / Poison Jab)
    //     Irregular arcing venom globules splatter into jagged asymmetric acid splash tongues
    //     & wildly varied popping toxic bubbles over the real 3D bubbling sludge mire!
    // -------------------------------------------------------------------------
    else if (archetype === 'venom_mire_burst') {
      const duration = 1.92 + Math.min(1.45, Math.max(0, scaleBoost - 1) * 0.55);
      const flightEnd = 0.28;
      const launchFrom = computeMuzzlePos(0.56).clone();

      const globMat = makeLambertMat(0x862e9c, 0x4a1263, 0.55);
      const acidMat = makeLambertMat(0x82c91e, 0x4d7c0f, 0.62);
      const splashMat = makeElementalStreamMat({
        mode: 1,
        coreHex: 0xa3e635,
        midHex: 0xb932d6,
        deepHex: 0x3b0764,
        wobble: 0.09,
        additive: false,
        opacity: 0.88,
      });

      const globCount = Math.max(3, Math.min(20, Math.round(rnd(5, 8) * entityCountMult)));
      const globs: { mesh: THREE.Mesh; sx: number; sz: number; arcH: number; delay: number; sxScale: number; syScale: number }[] = [];
      for (let i = 0; i < globCount; i++) {
        const m = new THREE.Mesh(billowGeo, i % 3 === 0 ? acidMat : globMat);
        group.add(m);
        globs.push({
          mesh: m,
          sx: rnd(-1.45, 1.45) * scaleBoost * entitySpreadMult,
          sz: rnd(-1.45, 1.45) * scaleBoost * entitySpreadMult,
          arcH: rnd(1.1, 2.9) * Math.min(1.6, scaleBoost),
          delay: Math.min(0.24, rnd(0, 0.14) * entitySpreadMult),
          sxScale: rnd(0.24, 0.52) * entitySizeMult,
          syScale: rnd(0.22, 0.44) * entitySizeMult,
        });
      }

      // 5–7 jagged asymmetric liquid splash crests erupting unevenly around the splatter zone (NO uniform bowl or ring!)
      const splashCount = Math.floor(rnd(5, 8));
      const splashes: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; maxH: number; maxW: number; delay: number; tilt: number }[] = [];
      for (let i = 0; i < splashCount; i++) {
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.35, 1.95) * scaleBoost;
        const sm = new THREE.Mesh(waveCrestGeo, splashMat);
        sm.visible = false;
        group.add(sm);
        splashes.push({
          mesh: sm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          yawA: a + rnd(-0.45, 0.45),
          maxH: rnd(1.0, 2.35) * scaleBoost,
          maxW: rnd(1.1, 2.45) * scaleBoost,
          delay: flightEnd + rnd(0, 0.18),
          tilt: rnd(-0.22, 0.28),
        });
      }

      const bubbleCount = Math.max(4, Math.min(34, Math.round(rnd(12, 17) * entityCountMult)));
      const bubbles: { mesh: THREE.Mesh; ox: number; oz: number; phase: number; speed: number; maxR: number; rise: number }[] = [];
      for (let i = 0; i < bubbleCount; i++) {
        const a = rnd(0, Math.PI * 2);
        const rr = Math.pow(Math.random(), 0.7) * rnd(0.5, 2.8) * scaleBoost * entitySpreadMult;
        const bm = new THREE.Mesh(billowGeo, i % 3 === 0 ? acidMat : globMat);
        bm.visible = false;
        group.add(bm);
        bubbles.push({
          mesh: bm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          phase: rnd(0, 0.9),
          speed: rnd(1.25, 2.4),
          maxR: rnd(0.15, 0.52) * scaleBoost * entitySizeMult,
          rise: rnd(0.55, 2.15) * scaleBoost,
        });
      }

      let emitAcc = 0;
      let splashed = false;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          for (const g of globs) {
            const gt = (p - g.delay) / flightEnd;
            if (gt >= 0 && gt <= 1) {
              g.mesh.visible = true;
              const s = gt * gt * (3 - 2 * gt);
              g.mesh.position.set(
                THREE.MathUtils.lerp(launchFrom.x, to.x + g.sx, s),
                THREE.MathUtils.lerp(launchFrom.y, groundAtTo + 0.3, s) + Math.sin(gt * Math.PI) * g.arcH,
                THREE.MathUtils.lerp(launchFrom.z, to.z + g.sz, s),
              );
              const stretch = 1 + Math.sin(gt * Math.PI) * 0.35;
              g.mesh.scale.set(g.sxScale * scaleBoost, g.syScale * stretch * scaleBoost, g.sxScale * scaleBoost);
              g.mesh.rotation.x += dt * 7.5;
              g.mesh.rotation.z += dt * 5.2;
            } else {
              g.mesh.visible = false;
            }
          }

          if (p >= flightEnd) {
            if (!splashed) {
              splashed = true;
              addShake(0.3);
            }
            const sp = Math.min(1, (p - flightEnd) / (1 - flightEnd));
            const fade = sp > 0.72 ? Math.max(0, 1 - (sp - 0.72) / 0.28) : 1;
            syncStreamMat(splashMat, age * 1.4, fade * 0.86);

            for (const sl of splashes) {
              const lp = (p - sl.delay) / 0.58;
              if (lp >= 0 && lp <= 1) {
                const env = Math.sin(lp * Math.PI);
                const push = lp * lp * (3 - 2 * lp);
                sl.mesh.visible = true;
                sl.mesh.position.set(
                  to.x + sl.ox * (0.55 + push * 0.75),
                  groundAtTo + 0.04,
                  to.z + sl.oz * (0.55 + push * 0.75),
                );
                sl.mesh.rotation.set(sl.tilt, sl.yawA, 0);
                sl.mesh.scale.set(sl.maxW * (0.5 + 0.5 * push), sl.maxH * env, sl.maxW * 0.7);
              } else {
                sl.mesh.visible = false;
              }
            }

            for (const b of bubbles) {
              const bp = (sp * b.speed + b.phase) % 1;
              b.mesh.visible = fade > 0.08 && bp < 0.86;
              const popScale = Math.sin((bp / 0.86) * Math.PI) * b.maxR * fade;
              b.mesh.position.set(
                to.x + b.ox,
                groundAtTo + 0.1 + bp * b.rise,
                to.z + b.oz,
              );
              b.mesh.scale.set(popScale, popScale * 1.2, popScale * 0.92);
            }

            emitAcc += dt;
            if (sp < 0.82 && emitAcc >= 0.065) {
              emitAcc = 0;
              particles.spawnBurst({
                x: to.x + rnd(-1.8, 1.8) * scaleBoost,
                y: groundAtTo + 0.3,
                z: to.z + rnd(-1.8, 1.8) * scaleBoost,
                kind: PARTICLE_KIND.POISON,
                count: 5,
                speedMin: 1.2,
                speedMax: 4.2,
                upBias: 2.9,
                spread: 1.4,
                radiusMin: 0.09,
                radiusMax: 0.2,
                lifeMin: 0.9,
                lifeMax: 1.95,
                palette: [0xa855f7, 0xd946ef, 0x84cc16, 0x581c87],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.5, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 3.2 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xb030ff, 15);
    }

    // -------------------------------------------------------------------------
    // 15. GHOST — SPECTRAL RIFT WISP (Shadow Ball / Shadow Force / Poltergeist / Astral Barrage)
    //     Torn smoky shadow fissures crack open asymmetrically while hooked phantom claws lunge
    //     out of the gloom and chaotic flickering Will-O-Wisp flames wander skyward!
    // -------------------------------------------------------------------------
    else if (archetype === 'spectral_rift_wisp') {
      const duration = 2.0 + Math.min(1.45, Math.max(0, scaleBoost - 1) * 0.55);
      const launchFrom = computeMuzzlePos(0.56).clone();

      const riftSmokeMat = makeElementalStreamMat({
        mode: 6,
        coreHex: 0x74f9ff,
        midHex: 0x6c42f5,
        deepHex: 0x16072b,
        wobble: 0.07,
        additive: false,
        opacity: 0.9,
      });
      const riftWispMat = makeElementalStreamMat({
        mode: 5,
        coreHex: 0x99f6ff,
        midHex: 0x8b5cf6,
        deepHex: 0x2e1065,
        wobble: 0.06,
        additive: true,
        opacity: 0.82,
      });

      // Asymmetric jagged shadow-fissure skirts (NO solid purple rubber tire!)
      const fissureSkirts: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; sx: number; sz: number; h: number }[] = [];
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(raggedBandGeo, i === 0 ? riftSmokeMat : riftWispMat);
        group.add(mesh);
        fissureSkirts.push({
          mesh,
          ox: rnd(-0.65, 0.65) * scaleBoost,
          oz: rnd(-0.65, 0.65) * scaleBoost,
          yawA: rnd(0, Math.PI * 2),
          sx: rnd(1.3, 2.6) * scaleBoost,
          sz: rnd(0.85, 2.2) * scaleBoost,
          h: rnd(0.7, 1.9) * scaleBoost,
        });
      }

      // Wavering smoky ghost small-orb cluster gliding along an erratic curved S-path into the rift
      const shadowOrbMats = createPixelOrbPaletteMats(
        makeBasicMat,
        makeLambertMat,
        0x9cfaff,
        0x8b5cf6,
        0x2a144a,
        0x160a28,
      );
      const shadowOrbCluster = createPixelOrbCluster(group, microOrbGeo, shadowOrbMats, {
        beadCount: 7,
        tailCount: 4,
        clusterRadius: 0.3,
        beadSize: 0.62,
      });
      const orbSwaySign = randSign();
      const shadowTailDir = launchFrom.clone().sub(to).normalize();

      // 5–8 hooked curved spectral phantom claws erupting from uneven positions & curl angles!
      const clawCount = Math.max(2, Math.min(20, Math.round(rnd(5, 9) * entityCountMult)));
      const claws: { mesh: THREE.Mesh; ox: number; oz: number; yawA: number; maxH: number; rad: number; delay: number; tilt: number }[] = [];
      for (let i = 0; i < clawCount; i++) {
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.55, 2.35) * scaleBoost * entitySpreadMult;
        const cm = new THREE.Mesh(clawTendrilGeo, riftSmokeMat);
        cm.visible = false;
        group.add(cm);
        claws.push({
          mesh: cm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          yawA: Math.atan2(-Math.cos(a), -Math.sin(a)) + rnd(-0.5, 0.5),
          maxH: rnd(1.7, 3.65) * scaleBoost * entitySizeMult,
          rad: rnd(0.24, 0.48) * scaleBoost * entitySizeMult,
          delay: Math.min(0.46, rnd(0.12, 0.42) * entitySpreadMult),
          tilt: rnd(-0.25, 0.28),
        });
      }

      // Chaotic drifting ghostly Will-O-Wisp flames wandering along organic curved trails!
      const wispCoreMat = makeBasicMat(0x8cfaff, 0.94, true);
      const wispHaloMat = makeBasicMat(0x8b5cf6, 0.52, true);
      const wispCount = Math.max(4, Math.min(28, Math.round(rnd(8, 12) * entityCountMult)));
      const wisps: {
        holder: THREE.Group;
        bx: number;
        bz: number;
        freqX: number;
        freqZ: number;
        phase: number;
        riseH: number;
        baseSc: number;
        delay: number;
      }[] = [];
      for (let i = 0; i < wispCount; i++) {
        const holder = new THREE.Group();
        const core = new THREE.Mesh(microOrbGeo, wispCoreMat);
        core.scale.setScalar(0.36);
        const halo = new THREE.Mesh(microOrbGeo, wispHaloMat);
        halo.scale.setScalar(0.68);
        holder.add(core, halo);
        group.add(holder);
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.3, 2.4) * scaleBoost * entitySpreadMult;
        wisps.push({
          holder,
          bx: Math.cos(a) * rr,
          bz: Math.sin(a) * rr,
          freqX: rnd(2.1, 4.9),
          freqZ: rnd(1.8, 4.4),
          phase: rnd(0, Math.PI * 2),
          riseH: rnd(1.8, 4.2) * scaleBoost,
          baseSc: rnd(0.42, 0.96) * entitySizeMult,
          delay: Math.min(0.36, rnd(0.05, 0.3) * entitySpreadMult),
        });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const openP = Math.min(1, p / 0.34);
          const openS = openP * openP * (3 - 2 * openP);
          const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;

          syncStreamMat(riftSmokeMat, age * 1.3, fade * 0.9);
          syncStreamMat(riftWispMat, age * 1.6, fade * 0.8);

          if (p < 0.32) {
            const ot = p / 0.32;
            const oe = ot * ot * (3 - 2 * ot);
            const weave = Math.sin(ot * Math.PI * 2) * 0.65 * orbSwaySign;
            shadowOrbCluster.root.visible = true;
            shadowOrbCluster.root.position.set(
              THREE.MathUtils.lerp(launchFrom.x, to.x, oe) + perpX * weave,
              THREE.MathUtils.lerp(launchFrom.y, groundAtTo + 0.55, oe) + Math.sin(ot * Math.PI) * 1.15,
              THREE.MathUtils.lerp(launchFrom.z, to.z, oe) + perpZ * weave,
            );
            shadowOrbMats.setFade(1.0);
            shadowOrbCluster.update(
              age,
              (0.62 + Math.sin(ot * Math.PI) * 0.42) * scaleBoost,
              shadowTailDir.x,
              shadowTailDir.y,
              shadowTailDir.z,
              1.4,
            );
          } else {
            shadowOrbCluster.root.visible = false;
          }

          for (let i = 0; i < fissureSkirts.length; i++) {
            const f = fissureSkirts[i];
            f.mesh.visible = openS > 0.03 && fade > 0.04;
            f.mesh.position.set(to.x + f.ox, groundAtTo + 0.05 + i * 0.14, to.z + f.oz);
            f.mesh.rotation.y = f.yawA + age * (i % 2 === 0 ? 1.4 : -1.9);
            const ex = 0.25 + openS * 0.95 + p * 0.35;
            f.mesh.scale.set(f.sx * ex, f.h * Math.sin(p * Math.PI), f.sz * ex);
          }

          for (const c of claws) {
            const lp = Math.max(0, Math.min(1, (p - c.delay) / 0.36));
            const grow = lp * lp * (3 - 2 * lp) * fade;
            c.mesh.visible = grow > 0.03;
            if (grow > 0.03) {
              c.mesh.position.set(to.x + c.ox, groundAtTo - 0.1, to.z + c.oz);
              c.mesh.rotation.set(c.tilt + Math.sin(age * 4 + c.yawA) * 0.12, c.yawA, 0);
              c.mesh.scale.set(c.rad * grow, c.maxH * grow, c.rad * grow);
            }
          }

          for (const w of wisps) {
            const wp = Math.max(0, (p - w.delay) / Math.max(0.2, 1 - w.delay));
            w.holder.visible = wp > 0.02 && fade > 0.04;
            if (w.holder.visible) {
              w.holder.position.set(
                to.x + w.bx + Math.sin(age * w.freqX + w.phase) * 0.85 * scaleBoost,
                groundAtTo + 0.25 + Math.pow(wp, 0.88) * w.riseH,
                to.z + w.bz + Math.cos(age * w.freqZ - w.phase) * 0.85 * scaleBoost,
              );
              const flicker = (0.72 + 0.34 * Math.sin(age * 15 + w.phase * 3)) * w.baseSc * scaleBoost * fade;
              w.holder.scale.setScalar(flicker);
            }
          }
          wispCoreMat.opacity = fade * 0.94;
          wispHaloMat.opacity = fade * 0.52;

          emitAcc += dt;
          if (p > 0.14 && p < 0.84 && emitAcc >= 0.065) {
            emitAcc = 0;
            particles.spawnBurst({
              x: to.x + rnd(-1.7, 1.7) * scaleBoost,
              y: groundAtTo + rnd(0.3, 1.1),
              z: to.z + rnd(-1.7, 1.7) * scaleBoost,
              kind: PARTICLE_KIND.PSYCHIC,
              count: 4,
              speedMin: 1.2,
              speedMax: 4.2,
              upBias: 3.3,
              spread: 1.4,
              radiusMin: 0.08,
              radiusMax: 0.18,
              lifeMin: 1.0,
              lifeMax: 2.1,
              palette: [0x6c42f5, 0x9b6bff, 0x74f9ff, 0x261447],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.8, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 3.6 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x7c3aed, 16);
    }

    // -------------------------------------------------------------------------
    // 16. DARK — ABYSSAL VOID SLASH (Dark Pulse / Night Daze / Crunch / Foul Play / Wicked Blow)
    //     Torn flickering smoky obsidian singularity contracts erratically -> detonates into
    //     wildly asymmetric curved obsidian-crimson fang slashes & broken dark shock-shreds!
    // -------------------------------------------------------------------------
    else if (archetype === 'abyssal_void_slash') {
      const duration = 1.8 + Math.min(1.35, Math.max(0, scaleBoost - 1) * 0.52);
      const collapseEnd = 0.34;

      const voidCoreMat = makeElementalStreamMat({
        mode: 6,
        coreHex: 0xf03e78,
        midHex: 0x4c1045,
        deepHex: 0x09040f,
        wobble: 0.11,
        additive: false,
        opacity: 0.94,
      });
      const crimsonArcMat = makeElementalStreamMat({
        mode: 5,
        coreHex: 0xff6b9d,
        midHex: 0xc92a6a,
        deepHex: 0x240726,
        wobble: 0.05,
        additive: true,
        opacity: 0.9,
      });
      const obsidianArcMat = makeElementalStreamMat({
        mode: 5,
        coreHex: 0x9d4edd,
        midHex: 0x2b0a3d,
        deepHex: 0x09030f,
        wobble: 0.05,
        additive: false,
        opacity: 0.9,
      });

      const voidOrbMats = createPixelOrbPaletteMats(
        makeBasicMat,
        makeLambertMat,
        0xff6b9d,
        0x7c3aed,
        0x1a0826,
        0x09030f,
      );
      const voidTear = createPixelOrbCluster(group, microOrbGeo, voidOrbMats, {
        beadCount: 8,
        tailCount: 0,
        clusterRadius: 0.36,
        beadSize: 0.64,
      });
      const tearY = groundAtTo + rnd(0.95, 1.45) * Math.min(1.6, scaleBoost);
      voidTear.root.position.set(to.x, tearY, to.z);

      // 2 tilted, ragged FBM-shattered abyssal shock-shreds (ZERO solid circular tire!)
      const shredBands: { mesh: THREE.Mesh; tiltX: number; tiltZ: number; delay: number; maxR: number; h: number }[] = [];
      for (let i = 0; i < 2; i++) {
        const mesh = new THREE.Mesh(raggedBandGeo, i === 0 ? obsidianArcMat : crimsonArcMat);
        mesh.position.set(to.x, groundAtTo + 0.25 + i * 0.5, to.z);
        group.add(mesh);
        shredBands.push({
          mesh,
          tiltX: rnd(-0.28, 0.28),
          tiltZ: rnd(-0.28, 0.28),
          delay: i * 0.09,
          maxR: rnd(2.8, 3.9) * scaleBoost,
          h: rnd(0.9, 1.8) * scaleBoost,
        });
      }

      // Wildly angled asymmetrical curved razor fang slashes ripping through the target!
      const slashCount = Math.max(3, Math.min(26, Math.round(rnd(7, 11) * entityCountMult)));
      const slashes: {
        mesh: THREE.Mesh;
        ox: number;
        oy: number;
        oz: number;
        pitch: number;
        yawA: number;
        roll: number;
        delay: number;
        sc: number;
        spinDir: number;
      }[] = [];
      for (let i = 0; i < slashCount; i++) {
        const sm = new THREE.Mesh(crescentSlashGeo, i % 2 === 0 ? crimsonArcMat : obsidianArcMat);
        sm.visible = false;
        group.add(sm);
        slashes.push({
          mesh: sm,
          ox: rnd(-1.15, 1.15) * scaleBoost * entitySpreadMult,
          oy: rnd(-0.4, 0.95) * scaleBoost,
          oz: rnd(-1.15, 1.15) * scaleBoost * entitySpreadMult,
          pitch: rnd(-0.85, 0.85),
          yawA: rnd(0, Math.PI * 2),
          roll: rnd(-1.25, 1.25),
          delay: collapseEnd + Math.min(0.42, rnd(0, 0.34) * entitySpreadMult),
          sc: rnd(1.3, 2.65) * scaleBoost * entitySizeMult,
          spinDir: randSign(),
        });
      }

      let burstFired = false;
      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const fadeAll = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
          syncStreamMat(voidCoreMat, age * 1.6, fadeAll * 0.94);
          syncStreamMat(crimsonArcMat, age * 2.0, fadeAll * 0.9);
          syncStreamMat(obsidianArcMat, age * 1.7, fadeAll * 0.9);
          voidOrbMats.setFade(fadeAll);

          if (p < collapseEnd) {
            const cp = p / collapseEnd;
            const cs = cp * cp * (3 - 2 * cp);
            const rCore = (1.15 - cs * 0.58) * scaleBoost * entitySizeMult;
            voidTear.root.visible = true;
            voidTear.update(age * 2.2, rCore, 0, 1, 0, 0);

            for (const sb of shredBands) {
              sb.mesh.visible = true;
              const pullR = (2.9 - cs * 2.1) * scaleBoost;
              sb.mesh.rotation.set(sb.tiltX, age * 4.5 * castSpinSign, sb.tiltZ);
              sb.mesh.scale.set(pullR, sb.h * (0.35 + cs * 0.55), pullR * 0.82);
            }
          } else {
            if (!burstFired) {
              burstFired = true;
              addShake(0.54);
            }
            const bp = Math.min(1, (p - collapseEnd) / (1 - collapseEnd));
            const coreFade = Math.max(0, 1 - bp * 1.65);
            voidTear.root.visible = coreFade > 0.04;
            if (voidTear.root.visible) {
              voidOrbMats.setFade(coreFade);
              const expR = (0.55 + easeOutCubic(bp) * 1.35) * scaleBoost * entitySizeMult * coreFade;
              voidTear.update(age * 3.0, expR, 0, 1, 0, 0);
            }

            for (const sb of shredBands) {
              const rp = Math.max(0, Math.min(1, (bp - sb.delay) / 0.72));
              sb.mesh.visible = rp > 0 && rp < 1;
              const rr = (0.7 + easeOutCubic(rp) * sb.maxR);
              sb.mesh.rotation.set(sb.tiltX, -age * 3.8 * castSpinSign, sb.tiltZ);
              sb.mesh.scale.set(rr, sb.h * Math.sin(rp * Math.PI), rr * 0.86);
            }

            for (const sl of slashes) {
              const sp = (p - sl.delay) / 0.34;
              if (sp >= 0 && sp <= 1) {
                sl.mesh.visible = true;
                const env = Math.sin(sp * Math.PI);
                sl.mesh.position.set(to.x + sl.ox, tearY + sl.oy, to.z + sl.oz);
                sl.mesh.rotation.set(sl.pitch, sl.yawA + sp * 1.55 * sl.spinDir, sl.roll);
                sl.mesh.scale.set(sl.sc * (0.65 + 0.55 * env), sl.sc * 0.9 * env, sl.sc * (0.65 + 0.55 * env));
              } else {
                sl.mesh.visible = false;
              }
            }

            emitAcc += dt;
            if (bp < 0.76 && emitAcc >= 0.06) {
              emitAcc = 0;
              particles.spawnBurst({
                x: to.x + rnd(-1.1, 1.1) * scaleBoost,
                y: tearY + rnd(-0.4, 0.5),
                z: to.z + rnd(-1.1, 1.1) * scaleBoost,
                kind: PARTICLE_KIND.ENERGY,
                count: 5,
                speedMin: 4.2,
                speedMax: 11.2,
                upBias: 1.8,
                spread: 1.6,
                radiusMin: 0.09,
                radiusMax: 0.2,
                lifeMin: 0.65,
                lifeMax: 1.4,
                palette: [0x1a1324, 0x671a52, 0xc92a6a, 0x9d4edd],
              });
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, tearY + 0.5, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 3.6 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xc92a6a, 16);
    }

    // -------------------------------------------------------------------------
    // 17. FAIRY — LUNAR PRISM BLOOM (Moonblast / Dazzling Gleam / Play Rough / Light of Ruin)
    //     Luminous floating crescent/moon orb sends slanted gossamer aurora light-veils down
    //     onto asymmetric shimmering crystal clusters & fluttering starlight motes (NO pink tire!)
    // -------------------------------------------------------------------------
    else if (archetype === 'lunar_prism_bloom') {
      const duration = 2.0 + Math.min(1.4, Math.max(0, scaleBoost - 1) * 0.55);

      const moonOrbMats = createPixelOrbPaletteMats(
        makeBasicMat,
        makeLambertMat,
        0xfff9db,
        0xffb8e0,
        0xd0a6ff,
        0x9e7bd6,
      );
      const moonAuraMat = makeLitEnergyMat(0xffd6ec, 0.78, false, 0xd0bfff, 0.52);
      const auroraTubeMat = makeLitEnergyMat(0xffb8e0, 0.8, false, 0xfff3bf, 0.56);
      const disposableMoonGeos: THREE.BufferGeometry[] = [];

      const moonOffsetX = rnd(-0.75, 0.75) * scaleBoost;
      const moonOffsetZ = rnd(-0.75, 0.75) * scaleBoost;
      const moonCluster = createPixelOrbCluster(group, microOrbGeo, moonOrbMats, {
        beadCount: 7,
        tailCount: 0,
        clusterRadius: 0.34,
        beadSize: 0.7,
      });
      const moonAura = new THREE.Mesh(ringArcGeo, moonAuraMat);
      group.add(moonAura);

      // 4 sinuous 3D glowing aurora moonbeam tubes spiraling down from the moon!
      const veilCount = 4;
      const VEIL_PTS = 10;
      const moonVeils: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; radii: number[]; ang0: number; rBase: number; h: number }[] = [];
      for (let i = 0; i < veilCount; i++) {
        const g = createTaperedBoltGeometry(VEIL_PTS, 5);
        disposableMoonGeos.push(g);
        const mv = new THREE.Mesh(g, auroraTubeMat);
        group.add(mv);
        moonVeils.push({
          geo: g,
          mesh: mv,
          pts: Array.from({ length: VEIL_PTS }, () => new THREE.Vector3()),
          radii: Array.from({ length: VEIL_PTS }, () => 0.1),
          ang0: (i / veilCount) * Math.PI * 2,
          rBase: rnd(0.85, 1.85) * scaleBoost,
          h: rnd(2.8, 4.4) * scaleBoost,
        });
      }

      // Scattered glossy rose-crystal prism shards sprouting organically in natural clusters!
      const shardCount = Math.max(3, Math.min(26, Math.round(rnd(7, 11) * entityCountMult)));
      const shards: { mesh: THREE.Mesh; mat: THREE.MeshPhongMaterial; ox: number; oz: number; h: number; r: number; rx: number; rz: number; delay: number }[] = [];
      const shardColors = [0xffdeeb, 0xffb3d9, 0xfff3bf, 0xe5dbff];
      for (let i = 0; i < shardCount; i++) {
        const a = rnd(0, Math.PI * 2);
        const rr = Math.pow(Math.random(), 0.72) * rnd(0.45, 2.55) * scaleBoost * entitySpreadMult;
        const pm = makeGlossyMat(shardColors[i % shardColors.length], 0xf472b6, 0.44, 152, 0xffffff, 0.9);
        const mesh = new THREE.Mesh(spikeGeo, pm);
        mesh.visible = false;
        group.add(mesh);
        shards.push({
          mesh,
          mat: pm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          h: rnd(0.95, 2.65) * scaleBoost * entitySizeMult,
          r: rnd(0.16, 0.36) * scaleBoost * entitySizeMult,
          rx: rnd(-0.55, 0.55),
          rz: rnd(-0.55, 0.55),
          delay: Math.min(0.46, rnd(0.14, 0.44) * entitySpreadMult),
        });
      }

      // Twinkling glossy faceted 3D starlight gems fluttering down at uneven cadences
      const starMat = makeGlossyMat(0xfff9db, 0xffe066, 0.62, 160, 0xffffff, 0.96);
      const starCount = Math.max(5, Math.min(36, Math.round(rnd(12, 17) * entityCountMult)));
      const stars: { mesh: THREE.Mesh; ox: number; oz: number; startY: number; driftA: number; freq: number; baseSc: number; delay: number }[] = [];
      for (let i = 0; i < starCount; i++) {
        const sm = new THREE.Mesh(diamondGemGeo, starMat);
        group.add(sm);
        const a = rnd(0, Math.PI * 2);
        const rr = rnd(0.35, 3.0) * scaleBoost * entitySpreadMult;
        stars.push({
          mesh: sm,
          ox: Math.cos(a) * rr,
          oz: Math.sin(a) * rr,
          startY: rnd(2.2, 4.8) * scaleBoost,
          driftA: rnd(0, Math.PI * 2),
          freq: rnd(8, 19),
          baseSc: rnd(0.22, 0.46) * entitySizeMult,
          delay: Math.min(0.35, rnd(0, 0.28) * entitySpreadMult),
        });
      }

      const mistSkirt = new THREE.Mesh(ringArcGeo, moonAuraMat);
      mistSkirt.position.set(to.x, groundAtTo + 0.18, to.z);
      group.add(mistSkirt);

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        geometries: disposableMoonGeos,
        lightIndex: -1,
        update: (dt, age, p) => {
          const riseP = Math.min(1, p / 0.36);
          const riseS = riseP * riseP * (3 - 2 * riseP);
          const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;

          moonAuraMat.opacity = fade * 0.78;
          auroraTubeMat.opacity = fade * 0.8;

          const moonY = groundAtTo + (1.2 + riseS * 2.2) * Math.min(1.8, scaleBoost);
          moonCluster.root.position.set(to.x + moonOffsetX, moonY, to.z + moonOffsetZ);
          moonOrbMats.setFade(fade);
          moonCluster.update(age, (0.48 + riseS * 0.72) * scaleBoost * (0.4 + 0.6 * fade), 0, 1, 0, 0);

          moonAura.position.set(to.x + moonOffsetX, moonY - 0.12, to.z + moonOffsetZ);
          moonAura.rotation.set(0.32, age * 2.4 * castSpinSign, -0.22);
          moonAura.scale.setScalar((0.55 + riseS * 1.15) * scaleBoost * fade);

          for (const mv of moonVeils) {
            mv.mesh.visible = p > 0.08 && fade > 0.04;
            if (!mv.mesh.visible) continue;
            for (let k = 0; k < VEIL_PTS; k++) {
              const u = k / (VEIL_PTS - 1);
              const ang = mv.ang0 + age * 1.3 * castSpinSign + u * Math.PI * 1.4;
              const rr = mv.rBase * (0.35 + u * 0.85) * (0.5 + 0.5 * riseS);
              mv.pts[k].set(
                to.x + Math.cos(ang) * rr,
                groundAtTo + 0.2 + (1 - u) * mv.h * Math.sin(p * Math.PI),
                to.z + Math.sin(ang) * rr,
              );
              mv.radii[k] = Math.max(0.025, (0.04 + Math.sin(u * Math.PI) * 0.1) * scaleBoost * fade);
            }
            updateTaperedBoltGeometry(mv.geo, mv.pts, mv.radii, 5);
          }

          for (const sh of shards) {
            const sp = Math.max(0, Math.min(1, (p - sh.delay) / 0.4));
            const s = sp * sp * (3 - 2 * sp);
            sh.mesh.visible = s > 0.03 && fade > 0.04;
            if (sh.mesh.visible) {
              sh.mesh.position.set(to.x + sh.ox, groundAtTo + 0.05, to.z + sh.oz);
              sh.mesh.rotation.set(sh.rx, age * 0.7, sh.rz);
              sh.mesh.scale.set(sh.r * s, sh.h * s, sh.r * s);
              sh.mat.opacity = fade * 0.76;
            }
          }

          const mp = Math.max(0, Math.min(1, (p - 0.18) / 0.76));
          mistSkirt.visible = mp > 0 && mp < 1;
          mistSkirt.rotation.y = age * 1.5 * castSpinSign;
          mistSkirt.scale.set((0.6 + easeOutCubic(mp) * 3.1) * scaleBoost, (0.7 + Math.sin(mp * Math.PI) * 1.1) * scaleBoost, (0.55 + easeOutCubic(mp) * 2.7) * scaleBoost);

          for (const st of stars) {
            const tp = Math.max(0, (p - st.delay) / Math.max(0.2, 1 - st.delay));
            st.mesh.visible = tp > 0.02 && fade > 0.04;
            if (st.mesh.visible) {
              const drift = Math.sin(age * 3.1 + st.driftA) * 0.55 * scaleBoost;
              st.mesh.position.set(
                to.x + st.ox + drift,
                groundAtTo + THREE.MathUtils.lerp(st.startY, 0.25, tp * tp),
                to.z + st.oz + Math.cos(age * 2.7 + st.driftA) * 0.55 * scaleBoost,
              );
              const tw = (0.55 + 0.55 * Math.sin(age * st.freq + st.driftA)) * st.baseSc * scaleBoost * fade;
              st.mesh.scale.setScalar(tw);
            }
          }
          starMat.opacity = fade * 0.94;

          emitAcc += dt;
          if (p > 0.16 && p < 0.84 && emitAcc >= 0.06) {
            emitAcc = 0;
            particles.spawnBurst({
              x: to.x + rnd(-1.8, 1.8) * scaleBoost,
              y: groundAtTo + rnd(0.8, 2.2),
              z: to.z + rnd(-1.8, 1.8) * scaleBoost,
              kind: PARTICLE_KIND.ENERGY,
              count: 5,
              speedMin: 1.4,
              speedMax: 4.5,
              upBias: 3.1,
              spread: 1.6,
              radiusMin: 0.08,
              radiusMax: 0.17,
              lifeMin: 0.95,
              lifeMax: 1.95,
              palette: [0xffdeeb, 0xf783ac, 0xfff3bf, 0xffffff],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, moonY, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xffb3d9, 17);
    }

    // -------------------------------------------------------------------------
    // 18. BUG — CHITIN SWARM SPIRAL (Bug Buzz / X-Scissor / Megahorn / Attack Order)
    //     Chaotic darting swarm flock of iridescent insects + wispy FBM-broken crescent
    //     sonic arcs + asymmetric curved emerald-gold scythe cleaves (NO circular donuts!)
    // -------------------------------------------------------------------------
    else if (archetype === 'chitin_swarm_spiral') {
      const duration = 1.75 + Math.min(1.3, Math.max(0, scaleBoost - 1) * 0.5);
      const launchFrom = computeMuzzlePos(0.55).clone();

      const droneMatA = makeGlossyMat(0x94d82d, 0x4c9900, 0.36, 145, 0xffffff, 0.96);
      const droneMatB = makeGlossyMat(0xfcc419, 0xd97706, 0.48, 155, 0xffffff, 0.95);
      const droneMatC = makeGlossyMat(0x5c940d, 0x2b5e00, 0.32, 138, 0xd8f5a2, 0.96);
      const droneCount = Math.max(6, Math.min(54, Math.round(rnd(18, 25) * entityCountMult)));
      const drones: {
        mesh: THREE.Mesh;
        phase: number;
        ampX: number;
        ampY: number;
        ampZ: number;
        f1: number;
        f2: number;
        lag: number;
        sc: number;
      }[] = [];
      for (let i = 0; i < droneCount; i++) {
        const dm = new THREE.Mesh(slashGeo, i % 4 === 0 ? droneMatB : i % 3 === 0 ? droneMatC : droneMatA);
        group.add(dm);
        drones.push({
          mesh: dm,
          phase: rnd(0, Math.PI * 2),
          ampX: rnd(0.45, 2.45) * scaleBoost * entitySpreadMult,
          ampY: rnd(0.35, 1.85) * scaleBoost,
          ampZ: rnd(0.45, 2.45) * scaleBoost * entitySpreadMult,
          f1: rnd(5.2, 12.8) * randSign(),
          f2: rnd(7.5, 15.5),
          lag: rnd(0, 0.24),
          sc: rnd(0.2, 0.42) * entitySizeMult,
        });
      }

      // Sculpted 3D emerald-gold sonic resonance rings sweeping toward target + beveled 3D chitin scythes!
      const sonicArcMat = makeLitEnergyMat(0xa9e34b, 0.9, false, 0xfff3bf, 0.54);
      const sonicCount = Math.max(2, Math.min(14, Math.round(rnd(4, 6) * entityCountMult)));
      const sonicArcs: { mesh: THREE.Mesh; delay: number; roll: number; pitch: number; sc: number; ox: number }[] = [];
      for (let i = 0; i < sonicCount; i++) {
        const mesh = new THREE.Mesh(sonicRingGeo, sonicArcMat);
        mesh.visible = false;
        group.add(mesh);
        sonicArcs.push({
          mesh,
          delay: Math.min(0.55, i * rnd(0.09, 0.14) * entitySpreadMult),
          roll: rnd(-0.45, 0.45),
          pitch: rnd(-0.22, 0.22),
          sc: rnd(0.85, 1.55) * scaleBoost * entitySizeMult,
          ox: rnd(-0.45, 0.45) * scaleBoost * entitySpreadMult,
        });
      }

      const scytheCount = Math.max(2, Math.min(14, Math.round(rnd(3, 6) * entityCountMult)));
      const scythes: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; pitch: number; yawA: number; roll: number; delay: number; sc: number; dir: number }[] = [];
      for (let i = 0; i < scytheCount; i++) {
        const sm = new THREE.Mesh(beveledBladeGeo, droneMatB);
        sm.visible = false;
        group.add(sm);
        scythes.push({
          mesh: sm,
          ox: rnd(-0.85, 0.85) * scaleBoost * entitySpreadMult,
          oy: rnd(0.55, 1.65) * scaleBoost,
          oz: rnd(-0.85, 0.85) * scaleBoost * entitySpreadMult,
          pitch: rnd(-0.65, 0.65),
          yawA: yaw + rnd(-1.2, 1.2),
          roll: rnd(-1.1, 1.1),
          delay: Math.min(0.58, rnd(0.28, 0.54) * entitySpreadMult),
          sc: rnd(1.0, 1.85) * scaleBoost * entitySizeMult,
          dir: randSign(),
        });
      }

      let emitAcc = 0;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (dt, age, p) => {
          const fade = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1;
          syncStreamMat(sonicArcMat, age * 1.9, fade * 0.84);

          for (const d of drones) {
            const travel = Math.max(0, Math.min(1, (p - d.lag) * 2.1));
            const ts = travel * travel * (3 - 2 * travel);
            const bx = THREE.MathUtils.lerp(launchFrom.x, to.x, ts);
            const by = THREE.MathUtils.lerp(launchFrom.y + 0.3, groundAtTo + 0.95, ts);
            const bz = THREE.MathUtils.lerp(launchFrom.z, to.z, ts);
            const t1 = d.phase + age * d.f1;
            const t2 = d.phase * 1.7 + age * d.f2;
            const env = 0.28 + 0.72 * Math.sin(p * Math.PI);
            d.mesh.visible = fade > 0.04;
            d.mesh.position.set(
              bx + Math.sin(t1) * d.ampX * env,
              by + Math.sin(t2) * d.ampY * 0.58 * env,
              bz + Math.cos(t1 * 0.85) * d.ampZ * env,
            );
            d.mesh.rotation.set(Math.PI * 0.42 + Math.cos(t2) * 0.35, -t1, Math.sin(age * 30 + d.phase) * 0.5);
            d.mesh.scale.set(d.sc * scaleBoost * fade, d.sc * 1.45 * scaleBoost * fade, d.sc * 0.65 * scaleBoost * fade);
          }
          droneMatA.opacity = fade * 0.94;
          droneMatB.opacity = fade * 0.9;
          droneMatC.opacity = fade * 0.94;

          for (const sa of sonicArcs) {
            const rp = (p - sa.delay) / 0.52;
            if (rp >= 0 && rp <= 1) {
              sa.mesh.visible = true;
              sa.mesh.position.lerpVectors(launchFrom, to, rp);
              sa.mesh.position.x += perpX * sa.ox;
              sa.mesh.position.z += perpZ * sa.ox;
              sa.mesh.position.y = Math.max(sa.mesh.position.y, groundAtTo + 0.65);
              sa.mesh.rotation.set(sa.pitch, yaw, sa.roll);
              const s = (0.45 + rp * 1.15) * sa.sc;
              sa.mesh.scale.set(s, s * 0.55, s);
            } else {
              sa.mesh.visible = false;
            }
          }

          for (const sc of scythes) {
            const xp = (p - sc.delay) / 0.34;
            if (xp >= 0 && xp <= 1) {
              const env = Math.sin(xp * Math.PI);
              sc.mesh.visible = true;
              sc.mesh.position.set(to.x + sc.ox, groundAtTo + sc.oy, to.z + sc.oz);
              sc.mesh.rotation.set(sc.pitch, sc.yawA + xp * 1.45 * sc.dir, sc.roll);
              sc.mesh.scale.setScalar(sc.sc * (0.55 + 0.55 * env));
            } else {
              sc.mesh.visible = false;
            }
          }

          emitAcc += dt;
          if (p > 0.14 && p < 0.8 && emitAcc >= 0.065) {
            emitAcc = 0;
            particles.spawnBurst({
              x: to.x + rnd(-1.5, 1.5) * scaleBoost,
              y: groundAtTo + rnd(0.5, 1.3),
              z: to.z + rnd(-1.5, 1.5) * scaleBoost,
              kind: PARTICLE_KIND.LEAF,
              count: 4,
              speedMin: 3.4,
              speedMax: 8.8,
              upBias: 2.2,
              spread: 1.4,
              radiusMin: 0.07,
              radiusMax: 0.15,
              lifeMin: 0.8,
              lifeMax: 1.65,
              palette: [0x82c91e, 0xd8f5a2, 0xfcc419],
            });
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.6, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 3.0 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0x94d82d, 14);
    }

    // -------------------------------------------------------------------------
    // 19. STEEL — STEEL BLADE BARRAGE (Behemoth Blade / Iron Tail / Meteor Mash / Heavy Slam)
    //     Complete sculpted chrome-and-gold 3D broadswords (beveled blade + winged crossguard hilt)
    //     plunging obliquely into the earth + beveled steel crescent cleaves & 3D shockwave ring!
    // -------------------------------------------------------------------------
    else if (archetype === 'steel_blade_barrage') {
      const duration = 1.72 + Math.min(1.35, Math.max(0, scaleBoost - 1) * 0.5);

      const bladeMat = makeGlossyMat(0xe2e8f0, 0x60a5fa, 0.48, 165, 0xffffff, 0.98);
      const hiltMat = makeGlossyMat(0xfbbf24, 0xd97706, 0.42, 150, 0xffffff, 0.98);
      const edgeMat = makeGlossyMat(0xffffff, 0x93c5fd, 0.65, 180, 0xffffff, 0.98);
      const slashTrailMat = makeLitEnergyMat(0xa5d8ff, 0.92, false, 0x3b82f6, 0.62);

      interface SteelBlade {
        mesh: THREE.Group;
        startX: number;
        startY: number;
        startZ: number;
        endX: number;
        endY: number;
        endZ: number;
        width: number;
        len: number;
        delay: number;
        hitFired: boolean;
      }
      const blades: SteelBlade[] = [];
      const bladeCount = Math.max(2, Math.min(24, Math.round(rnd(5, 9) * entityCountMult)));
      for (let i = 0; i < bladeCount; i++) {
        const swordGrp = new THREE.Group();
        const bl = new THREE.Mesh(beveledBladeGeo, i % 3 === 0 ? edgeMat : bladeMat);
        bl.scale.set(1.25, 1.0, 1.15);
        const hi = new THREE.Mesh(crossguardHiltGeo, hiltMat);
        hi.scale.set(1.15, 0.68, 1.15);
        swordGrp.add(bl, hi);
        swordGrp.visible = false;
        group.add(swordGrp);
        const scatterA = rnd(0, Math.PI * 2);
        const scatterR = Math.pow(Math.random(), 0.7) * rnd(0.5, 2.35) * scaleBoost * entitySpreadMult;
        const ex = to.x + Math.cos(scatterA) * scatterR;
        const ez = to.z + Math.sin(scatterA) * scatterR;
        const ey = sampleGroundY(ex, ez);
        const approachA = yaw + Math.PI + rnd(-1.35, 1.35);
        const approachDist = rnd(1.8, 4.2) * scaleBoost;
        blades.push({
          mesh: swordGrp,
          startX: ex + Math.sin(approachA) * approachDist,
          startY: ey + rnd(3.2, 6.2) * Math.min(1.8, scaleBoost),
          startZ: ez + Math.cos(approachA) * approachDist,
          endX: ex,
          endY: ey + 0.72 * scaleBoost,
          endZ: ez,
          width: rnd(0.85, 1.35) * scaleBoost * entitySizeMult,
          len: rnd(1.55, 2.55) * scaleBoost * entitySizeMult,
          delay: Math.min(0.45, rnd(0, 0.34) * entitySpreadMult),
          hitFired: false,
        });
      }

      // Dramatic curved razor chrome crescent slashes at chaotic anime diagonal angles!
      const cleaveCount = Math.max(2, Math.min(14, Math.round(rnd(4, 6) * entityCountMult)));
      const cleaves: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; pitch: number; yawA: number; roll: number; delay: number; sc: number; spin: number }[] = [];
      for (let i = 0; i < cleaveCount; i++) {
        const mesh = new THREE.Mesh(crescentSlashGeo, slashTrailMat);
        mesh.visible = false;
        group.add(mesh);
        cleaves.push({
          mesh,
          ox: rnd(-0.9, 0.9) * scaleBoost * entitySpreadMult,
          oy: rnd(0.55, 1.85) * scaleBoost,
          oz: rnd(-0.9, 0.9) * scaleBoost * entitySpreadMult,
          pitch: rnd(-0.85, 0.85),
          yawA: yaw + rnd(-1.4, 1.4),
          roll: rnd(-1.15, 1.15),
          delay: Math.min(0.5, rnd(0.18, 0.48) * entitySpreadMult),
          sc: rnd(1.45, 2.85) * scaleBoost * entitySizeMult,
          spin: randSign(),
        });
      }

      // Volumetric 3D steel shockwave ring expanding across the ground on impact!
      const shatterRing = new THREE.Mesh(sonicRingGeo, slashTrailMat);
      shatterRing.position.set(to.x, groundAtTo + 0.16, to.z);
      shatterRing.rotation.x = Math.PI * 0.5;
      shatterRing.visible = false;
      group.add(shatterRing);

      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        lightIndex: -1,
        update: (_dt, age, p) => {
          const fade = p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
          bladeMat.opacity = fade * 0.98;
          hiltMat.opacity = fade * 0.98;
          edgeMat.opacity = fade * 0.98;
          slashTrailMat.opacity = fade * 0.92;

          for (const b of blades) {
            const bp = (p - b.delay) / 0.44;
            if (bp < 0) {
              b.mesh.visible = false;
              continue;
            }
            b.mesh.visible = fade > 0.04;
            const plunge = Math.min(1, Math.max(0, (bp - 0.22) / 0.44));
            const ps = plunge * plunge * (3 - 2 * plunge);
            TMP_A.set(
              THREE.MathUtils.lerp(b.startX, b.endX, ps),
              THREE.MathUtils.lerp(b.startY, b.endY, ps),
              THREE.MathUtils.lerp(b.startZ, b.endZ, ps),
            );
            TMP_B.set(b.endX, b.endY - 1.4, b.endZ);
            TMP_DIR.subVectors(TMP_B, TMP_A).normalize();
            TMP_QUAT.setFromUnitVectors(UP_VEC, TMP_DIR);
            b.mesh.position.copy(TMP_A);
            b.mesh.quaternion.copy(TMP_QUAT);
            const formIn = Math.min(1, bp / 0.22);
            b.mesh.scale.set(b.width * formIn * fade, b.len * formIn * (0.5 + 0.5 * fade), b.width * formIn * fade);

            if (plunge >= 1 && !b.hitFired) {
              b.hitFired = true;
              addShake(0.32);
              particles.spawnBurst({
                x: b.endX,
                y: b.endY - 0.35,
                z: b.endZ,
                kind: PARTICLE_KIND.ROCK,
                count: 6,
                speedMin: 4.5,
                speedMax: 11.2,
                upBias: 3.4,
                spread: 1.2,
                radiusMin: 0.07,
                radiusMax: 0.15,
                lifeMin: 0.55,
                lifeMax: 1.15,
                palette: [0xffffff, 0xdbeafe, 0x94a3b8, 0xffe066],
              });
            }
          }

          for (const ca of cleaves) {
            const cp = (p - ca.delay) / 0.32;
            if (cp >= 0 && cp <= 1) {
              const s = Math.sin(cp * Math.PI);
              ca.mesh.visible = true;
              ca.mesh.position.set(to.x + ca.ox, groundAtTo + ca.oy, to.z + ca.oz);
              ca.mesh.rotation.set(ca.pitch, ca.yawA + cp * 1.75 * ca.spin, ca.roll);
              ca.mesh.scale.set(ca.sc * (0.6 + 0.55 * s), ca.sc * 0.8 * s, ca.sc * (0.6 + 0.55 * s));
            } else {
              ca.mesh.visible = false;
            }
          }

          const sp = Math.max(0, Math.min(1, (p - 0.26) / 0.58));
          const rEnv = Math.sin(sp * Math.PI);
          shatterRing.visible = rEnv > 0.04;
          const rSc = (0.7 + easeOutCubic(sp) * 2.85) * scaleBoost;
          shatterRing.scale.set(rSc, rSc, (0.42 + 0.55 * rEnv) * scaleBoost);
          shatterRing.rotation.z = castSeed + age * 2.1;

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.8, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 4.0 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xa5d8ff, 16);
    }

    // -------------------------------------------------------------------------
    // 20. NORMAL — SONIC SHOCKWAVE BURST (Giga Impact / Boomburst / Double-Edge / Explosion)
    //     Torn asymmetric supersonic Mach vapor shreds + jagged FBM-shattered pressure gusts
    //     + erratic forward-blasting kinetic speed streaks (ZERO giant solid white-yellow donut!)
    // -------------------------------------------------------------------------
    else if (archetype === 'sonic_shockwave_burst') {
      const duration = 1.6 + Math.min(1.3, Math.max(0, scaleBoost - 1) * 0.5);
      const launchFrom = computeMuzzlePos(0.52).clone();
      const disposableSonicGeos: THREE.BufferGeometry[] = [];

      const vaporTubeMat = makeLitEnergyMat(0xfef3c7, 0.9, false, 0xfde047, 0.56);
      const shockRingMat = makeLitEnergyMat(0xffffff, 0.92, false, 0xfef08a, 0.62);
      const blastOrbMats = createPixelOrbPaletteMats(makeBasicMat, makeLambertMat, 0xffffff, 0xfef08a, 0xf59e0b, 0x78716c);

      // 6 sculpted 3D helical supersonic Mach vapor tubes streaming forward!
      const MACH_PTS = 9;
      const vaporTubes: { geo: THREE.BufferGeometry; mesh: THREE.Mesh; pts: THREE.Vector3[]; radii: number[]; ang0: number; rBase: number; delay: number }[] = [];
      for (let i = 0; i < 6; i++) {
        const g = createTaperedBoltGeometry(MACH_PTS, 5);
        disposableSonicGeos.push(g);
        const mesh = new THREE.Mesh(g, vaporTubeMat);
        mesh.visible = false;
        group.add(mesh);
        vaporTubes.push({
          geo: g,
          mesh,
          pts: Array.from({ length: MACH_PTS }, () => new THREE.Vector3()),
          radii: Array.from({ length: MACH_PTS }, () => 0.1),
          ang0: (i / 6) * Math.PI * 2,
          rBase: rnd(0.45, 1.15) * scaleBoost,
          delay: rnd(0, 0.14),
        });
      }

      // 3 sculpted 3D expanding golden-white Mach shock torus rings!
      const gustRings: { mesh: THREE.Mesh; tiltX: number; tiltZ: number; delay: number; maxR: number }[] = [];
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(ringArcGeo, shockRingMat);
        mesh.position.set(to.x, groundAtTo + 0.25 + i * 0.45, to.z);
        mesh.visible = false;
        group.add(mesh);
        gustRings.push({
          mesh,
          tiltX: rnd(-0.22, 0.22),
          tiltZ: rnd(-0.22, 0.22),
          delay: 0.18 + i * 0.09,
          maxR: rnd(2.2, 3.6) * scaleBoost,
        });
      }

      // Boiling 3D PIXEL_PUFF faceted impact blast cluster + 10 glossy 3D radiating impact spikes!
      const blastCluster = createPixelOrbCluster(group, billowGeo, blastOrbMats, {
        beadCount: 8,
        tailCount: 0,
        clusterRadius: 0.55,
        beadSize: 0.65,
      });
      blastCluster.root.position.set(to.x, groundAtTo + 0.85, to.z);
      blastCluster.root.visible = false;

      const streakCount = 10;
      const streaks: { mesh: THREE.Mesh; ang: number; elev: number; reach: number; delay: number; len: number }[] = [];
      const streakMat = makeGlossyMat(0xfffbeb, 0xfef08a, 0.6, 152, 0xffffff, 0.95);
      for (let i = 0; i < streakCount; i++) {
        const sm = new THREE.Mesh(beveledBladeGeo, streakMat);
        sm.visible = false;
        group.add(sm);
        streaks.push({
          mesh: sm,
          ang: (i / streakCount) * Math.PI * 2 + rnd(-0.2, 0.2),
          elev: rnd(0.18, 0.82),
          reach: rnd(1.5, 3.45) * scaleBoost,
          delay: rnd(0.18, 0.34),
          len: rnd(0.95, 2.0) * scaleBoost,
        });
      }

      const isGigaDash = skillId.toLowerCase() === 'giga_impact';
      const sonicTracker = isGigaDash
        ? createForwardCasterTracker(
            {
              from,
              to,
              dirX,
              dirZ,
              groundAtTo,
              sampleGroundY,
              getCasterPos: params.getCasterPos,
            },
            { fallbackArrivalSec: 0.42, anticipationSec: 0.11, arriveProgress: 0.88 },
          )
        : null;
      let boomFired = false;
      actor = {
        archetype,
        group,
        age: 0,
        duration,
        materials,
        geometries: disposableSonicGeos,
        lightIndex: -1,
        update: (_dt, age, p) => {
          if (sonicTracker) sonicTracker.step(age);
          const fadeAll = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
          vaporTubeMat.opacity = fadeAll * 0.9;
          shockRingMat.opacity = fadeAll * 0.92;
          streakMat.opacity = fadeAll * 0.95;
          blastOrbMats.setFade(fadeAll);

          for (const vt of vaporTubes) {
            if (sonicTracker) {
              const s = sonicTracker.progress;
              const env = p < 0.84 ? Math.sin(Math.min(1, p / 0.84) * Math.PI) : 0;
              vt.mesh.visible = env > 0.04 && fadeAll > 0.04;
              if (vt.mesh.visible) {
                const tailS = Math.max(0, s - 0.52);
                const headX = sonicTracker.pos.x + dirX * 0.35 * scaleBoost;
                const headZ = sonicTracker.pos.z + dirZ * 0.35 * scaleBoost;
                for (let k = 0; k < MACH_PTS; k++) {
                  const u = k / (MACH_PTS - 1);
                  const t = THREE.MathUtils.lerp(tailS, s, u);
                  const ang = vt.ang0 + u * Math.PI * 1.6 + age * 10 * castSpinSign;
                  const rr = vt.rBase * (0.3 + (1 - u) * 0.85);
                  const px = THREE.MathUtils.lerp(sonicTracker.startPos.x, headX, s > 1e-4 ? t / Math.max(1e-4, s) : u);
                  const pz = THREE.MathUtils.lerp(sonicTracker.startPos.z, headZ, s > 1e-4 ? t / Math.max(1e-4, s) : u);
                  vt.pts[k].set(
                    px + perpX * Math.cos(ang) * rr,
                    Math.max(sampleGroundY(px, pz) + 0.35, sonicTracker.pos.y + Math.sin(ang) * rr * 0.7),
                    pz + perpZ * Math.cos(ang) * rr,
                  );
                  vt.radii[k] = Math.max(0.025, (0.04 + Math.sin(u * Math.PI) * 0.12) * scaleBoost * env * fadeAll);
                }
                updateTaperedBoltGeometry(vt.geo, vt.pts, vt.radii, 5);
              }
            } else {
              const rp = (p - vt.delay) / 0.48;
              if (rp >= 0 && rp <= 1) {
                const s = rp * rp * (3 - 2 * rp);
                const env = Math.sin(rp * Math.PI);
                vt.mesh.visible = true;
                const tailS = Math.max(0, s - 0.55);
                for (let k = 0; k < MACH_PTS; k++) {
                  const u = k / (MACH_PTS - 1);
                  const t = THREE.MathUtils.lerp(tailS, s, u);
                  const ang = vt.ang0 + u * Math.PI * 1.6 + age * 8 * castSpinSign;
                  const rr = vt.rBase * (0.3 + (1 - u) * 0.85);
                  vt.pts[k].set(
                    THREE.MathUtils.lerp(launchFrom.x, to.x, t) + perpX * Math.cos(ang) * rr,
                    Math.max(groundAtTo + 0.35, THREE.MathUtils.lerp(launchFrom.y + 0.2, groundAtTo + 0.95, t) + Math.sin(ang) * rr * 0.7),
                    THREE.MathUtils.lerp(launchFrom.z, to.z, t) + perpZ * Math.cos(ang) * rr,
                  );
                  vt.radii[k] = Math.max(0.025, (0.04 + Math.sin(u * Math.PI) * 0.12) * scaleBoost * env * fadeAll);
                }
                updateTaperedBoltGeometry(vt.geo, vt.pts, vt.radii, 5);
              } else {
                vt.mesh.visible = false;
              }
            }
          }

          if ((sonicTracker ? sonicTracker.arrived : p >= 0.22) && !boomFired) {
            boomFired = true;
            addShake(0.5);
            particles.spawnBurst({
              x: sonicTracker ? sonicTracker.pos.x : to.x,
              y: groundAtTo + 0.45,
              z: sonicTracker ? sonicTracker.pos.z : to.z,
              kind: PARTICLE_KIND.EARTH,
              count: 16,
              speedMin: 4.5,
              speedMax: 13.0,
              upBias: 2.9,
              spread: 2.0,
              radiusMin: 0.09,
              radiusMax: 0.21,
              lifeMin: 0.85,
              lifeMax: 1.8,
              palette: [0xffffff, 0xfef3c7, 0xd6d3d1, 0x8b6f47],
            });
          }

          const bp = Math.max(0, Math.min(1, (p - 0.18) / 0.68));
          blastCluster.root.visible = bp > 0.02 && bp < 1;
          if (blastCluster.root.visible) {
            blastCluster.update(age, (0.65 + Math.sin(bp * Math.PI) * 1.15) * scaleBoost * fadeAll, 0, 1, 0, 0);
          }

          for (const gr of gustRings) {
            const rp = (p - gr.delay) / 0.56;
            if (rp >= 0 && rp <= 1) {
              gr.mesh.visible = true;
              const rr = 0.55 + easeOutCubic(rp) * gr.maxR;
              gr.mesh.rotation.set(gr.tiltX, castSeed + age * 2.4 * castSpinSign, gr.tiltZ);
              gr.mesh.scale.set(rr, (0.55 + Math.sin(rp * Math.PI) * 0.85) * scaleBoost, rr);
            } else {
              gr.mesh.visible = false;
            }
          }

          for (const st of streaks) {
            const sp = (p - st.delay) / 0.46;
            if (sp >= 0 && sp <= 1) {
              const ss = easeOutCubic(sp);
              const env = Math.sin(sp * Math.PI);
              st.mesh.visible = true;
              const rr = 0.35 + ss * st.reach;
              st.mesh.position.set(
                to.x + Math.cos(st.ang) * rr,
                groundAtTo + 0.45 + ss * st.reach * st.elev * 0.55,
                to.z + Math.sin(st.ang) * rr,
              );
              st.mesh.rotation.set(Math.PI * 0.45 - st.elev * 0.45, -st.ang + Math.PI * 0.5, 0);
              st.mesh.scale.set(0.45 * scaleBoost * env, st.len * env, 0.45 * scaleBoost * env);
            } else {
              st.mesh.visible = false;
            }
          }

          if (actor.lightIndex >= 0) {
            const pl = lights[actor.lightIndex];
            pl.position.set(to.x, groundAtTo + 1.8, to.z);
            pl.intensity = Math.sin(p * Math.PI) * 4.2 * scaleBoost;
          }
        },
      };
      actor.lightIndex = claimLight(actor, 0xfff3bf, 17);
    }

    // -------------------------------------------------------------------------
    // 20B. COMPOSABLE CROSS-TYPE & SIGNATURE MOVE VARIANT ARCHETYPES
    //      (`fang_chomp`, `life_siphon`, `status_aura_ritual`, `signature_strike`)
    // -------------------------------------------------------------------------
    else if (
      archetype === 'fang_chomp' ||
      archetype === 'life_siphon' ||
      archetype === 'status_aura_ritual' ||
      archetype === 'signature_strike'
    ) {
      let boundLightSlot = -1;
      const disposableSigGeos: THREE.BufferGeometry[] = [];
      const anchorMode = styleProfile.anchorMode ?? 'target';
      const isCasterZone = anchorMode === 'caster_follow' || anchorMode === 'caster_fixed';
      const groundAtFrom = sampleGroundY(from.x, from.z);
      const initFrom = from.clone();
      const sigTo = isCasterZone ? new THREE.Vector3(from.x, groundAtFrom + 0.65, from.z) : to;
      const sigGroundAtTo = isCasterZone ? groundAtFrom : groundAtTo;

      const sigCtx: SignatureVfxBuilderContext = {
        group,
        particles,
        from,
        to: sigTo,
        muzzle: computeMuzzlePos(0.56).clone(),
        groundAtTo: sigGroundAtTo,
        groundAtFrom,
        dirX,
        dirZ,
        perpX,
        perpZ,
        yaw,
        scaleBoost,
        entityCountMult,
        entityDensityMult,
        entitySizeMult,
        castSeed,
        castSpinSign,
        colBright,
        colMid,
        colDeep,
        skillId,
        skillType,
        styleProfile,
        anchorMode,
        getCasterPos: params.getCasterPos,
        allocBoltGeo: (pointCount, radialSegs = 5) => {
          const g = createTaperedBoltGeometry(pointCount, radialSegs);
          disposableSigGeos.push(g);
          return g;
        },
        updateBoltGeo: updateTaperedBoltGeometry,
        lights,
        sampleGroundY,
        addShake,
        addFovPunch,
        claimLight: (colorHex, distance = 16) => {
          boundLightSlot = claimLight(actor, colorHex, distance);
          return boundLightSlot;
        },
        makeBasicMat,
        makeLambertMat,
        makeGlossyMat,
        makeLitEnergyMat,
        makeElementalStreamMat,
        syncStreamMat,
        makeCrystalBarrierMat,
        syncCrystalBarrierMat,
        orientSegmentBetween,
        geos: {
          unitCylGeo,
          taperedCylGeo,
          spikeGeo,
          rockSlabGeo,
          billowGeo,
          meteorGeo,
          microOrbGeo,
          waveCrestGeo,
          windRibbonGeo,
          openTubeGeo,
          beamTubeGeo,
          ringArcGeo,
          sonicRingGeo,
          slashGeo,
          shockConeGeo,
          crookedVineGeo,
          crescentSlashGeo,
          clawTendrilGeo,
          raggedBandGeo,
          crystalPaneGeo,
          hexShieldGeo,
          sculptedPetalGeo,
          diamondGemGeo,
          snowCrystalGeo,
          beveledBladeGeo,
          gyroWheelGeo,
          sculptedBoneGeo,
          warhammerHeadGeo,
          pincerGeo,
          beveledCubeGeo,
          sculptedEggGeo,
          curvedShellShardGeo,
          beveledCogwheelGeo,
          kobanCoinGeo,
          navalAnchorGeo,
          chainLinkGeo,
          beveledAxeHeadGeo,
          crossguardHiltGeo,
          sculptedFistGeo,
          bearTrapJawGeo,
          shellMineDomeGeo,
        },
      };
      // Pre-allocate actor shell so `claimLight` binds directly to it!
      actor = {
        archetype,
        group,
        age: 0,
        duration: 1.6,
        materials,
        geometries: disposableSigGeos,
        lightIndex: -1,
        cameraStyle,
        update: () => {},
      };
      const rawBuilt =
        archetype === 'fang_chomp'
          ? buildFangChompVfx(sigCtx)
          : archetype === 'life_siphon'
            ? buildLifeSiphonVfx(sigCtx)
            : archetype === 'status_aura_ritual'
              ? buildStatusAuraRitualVfx(sigCtx)
              : buildSignatureStrikeVfx(sigCtx);
      const built = attachElectricAuraOverlay(sigCtx, rawBuilt);
      actor.duration = built.duration;
      actor.lightIndex = boundLightSlot >= 0 ? boundLightSlot : built.lightIndex;
      const liveFollowTmp = new THREE.Vector3();
      actor.update = (dt, age, p) => {
        if (anchorMode === 'caster_follow' && params.getCasterPos && params.getCasterPos(liveFollowTmp)) {
          group.position.set(
            liveFollowTmp.x - initFrom.x,
            liveFollowTmp.y - initFrom.y,
            liveFollowTmp.z - initFrom.z,
          );
        }
        built.update(dt, age, p);
      };
    }

    // -------------------------------------------------------------------------
    // 21. ENERGY BEAM & ELEMENTAL ORB PROJECTILES
    //     - Orb skills (`fireball`/`aura_sphere`/`moonblast`/`shadow_star`/`sludge_bomb`/`dark_ruin`/`water_pulse`):
    //       blazing spinning elemental sphere + plasma wake -> explosive shockwave burst on impact!
    //     - Sustained beams (`flash_cannon`/`solar_beam`/`hyper_beam`):
    //       scrolling helical plasma beam + solar-corona / metallic charge orb + concentric shock rings!
    // -------------------------------------------------------------------------
    else {
      const idLower = skillId.toLowerCase();
      const isSolarBeam = idLower === 'solar_beam';
      const isOrbSkill =
        idLower === 'fireball' ||
        idLower === 'aura_sphere' ||
        idLower === 'shadow_star' ||
        idLower === 'shadow_ball' ||
        idLower === 'moonblast' ||
        idLower === 'sludge_bomb' ||
        idLower === 'energy_ball' ||
        idLower === 'dark_ruin' ||
        idLower === 'water_pulse';

      if (isOrbSkill) {
        const duration = 1.05;
        const travelDur = 0.42;
        const orbMats = createPixelOrbPaletteMats(
          makeBasicMat,
          makeLambertMat,
          colBright,
          accentHex || colMid,
          colDeep,
        );
        const orbCluster = createPixelOrbCluster(group, microOrbGeo, orbMats, {
          beadCount: 8,
          tailCount: 5,
          clusterRadius: 0.34,
          beadSize: 0.68,
        });

        // 10 crisp small round scatter orbs bursting out cleanly on impact!
        const impactBeads: {
          mesh: THREE.Mesh;
          vx: number;
          vy: number;
          vz: number;
          baseSc: number;
        }[] = [];
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + rnd(-0.22, 0.22);
          const spd = rnd(1.5, 3.6) * scaleBoost;
          const mat = i % 3 === 0 ? orbMats.coreMat : i % 3 === 1 ? orbMats.midMat : orbMats.deepMat;
          const m = new THREE.Mesh(microOrbGeo, mat);
          m.visible = false;
          group.add(m);
          impactBeads.push({
            mesh: m,
            vx: Math.cos(ang) * spd,
            vy: rnd(0.8, 2.4) * scaleBoost,
            vz: Math.sin(ang) * spd,
            baseSc: rnd(0.45, 0.92) * scaleBoost,
          });
        }

        const burstRingMat = makeBasicMat(colBright, 0.9, true);
        const burstRing = new THREE.Mesh(ringArcGeo, burstRingMat);
        burstRing.visible = false;
        group.add(burstRing);

        const launchFrom = computeMuzzlePos(0.58).clone();
        const tailDir = launchFrom.clone().sub(to).normalize();
        let detonated = false;
        let trailAcc = 0;

        actor = {
          archetype,
          group,
          age: 0,
          duration,
          materials,
          lightIndex: -1,
          update: (dt, age, p) => {
            if (age < travelDur) {
              const t = age / travelDur;
              const eased = t * 0.25 + easeOutCubic(t) * 0.75;
              const arcY = Math.sin(t * Math.PI) * 0.45;
              TMP_A.lerpVectors(launchFrom, to, eased);
              TMP_A.y += arcY;
              const sc = (0.72 + Math.sin(age * 28) * 0.08) * scaleBoost;
              orbCluster.root.visible = true;
              orbCluster.root.position.copy(TMP_A);
              orbMats.setFade(1.0);
              orbCluster.update(age, sc, tailDir.x, tailDir.y, tailDir.z, 1.8);
              trailAcc += dt;
              if (trailAcc >= 0.045) {
                trailAcc = 0;
                particles.spawnBurst({
                  x: TMP_A.x,
                  y: TMP_A.y,
                  z: TMP_A.z,
                  kind: PARTICLE_KIND.ENERGY,
                  count: 3,
                  speedMin: 0.8,
                  speedMax: 2.5,
                  upBias: 0.6,
                  radiusMin: 0.08,
                  radiusMax: 0.14,
                  lifeMin: 0.22,
                  lifeMax: 0.45,
                  palette: [colBright, colMid, colDeep],
                });
              }
            } else {
              if (!detonated) {
                detonated = true;
                addShake(0.32);
                particles.spawnBurst({
                  x: to.x,
                  y: to.y + 0.35,
                  z: to.z,
                  kind: PARTICLE_KIND.ENERGY,
                  count: 16,
                  speedMin: 3.6,
                  speedMax: 8.8,
                  upBias: 2.8,
                  spread: 1.5,
                  radiusMin: 0.1,
                  radiusMax: 0.2,
                  lifeMin: 0.45,
                  lifeMax: 0.95,
                  palette: [colBright, colMid, colDeep],
                });
              }
              const bt = Math.min(1, (age - travelDur) / (duration - travelDur));
              const postFade = Math.max(0, 1 - bt * bt);
              orbMats.setFade(postFade);
              orbCluster.root.position.copy(to);
              orbCluster.root.visible = bt < 0.72;
              if (orbCluster.root.visible) {
                const cFade = Math.max(0.05, 1 - bt / 0.72);
                orbCluster.update(age * 1.5, (0.85 + bt * 0.55) * cFade * scaleBoost, 0, 1, 0, 0);
              }
              for (const ib of impactBeads) {
                const bEnv = Math.max(0, 1 - bt * 1.08);
                ib.mesh.visible = bEnv > 0.04;
                if (ib.mesh.visible) {
                  const spreadT = easeOutCubic(bt);
                  ib.mesh.position.set(
                    to.x + ib.vx * spreadT,
                    to.y + 0.28 + ib.vy * spreadT - bt * bt * 0.65 * scaleBoost,
                    to.z + ib.vz * spreadT,
                  );
                  ib.mesh.scale.setScalar(ib.baseSc * (0.35 + 0.85 * bEnv));
                }
              }
              burstRing.visible = bt < 0.95;
              burstRing.position.set(to.x, sampleGroundY(to.x, to.z) + 0.18, to.z);
              const br = (0.55 + easeOutCubic(bt) * 2.9) * scaleBoost;
              burstRing.scale.set(br, 0.55, br);
              burstRingMat.opacity = Math.max(0, (1 - bt * bt) * 0.88);
            }
            if (actor.lightIndex >= 0) {
              const pl = lights[actor.lightIndex];
              pl.position.copy(age < travelDur ? orbCluster.root.position : to).add(new THREE.Vector3(0, 1.0, 0));
              pl.intensity = Math.max(0, (1 - p) * 4.4 * scaleBoost);
            }
          },
        };
        actor.lightIndex = claimLight(actor, accentHex || colMid, 14);
      } else {
        const duration = 1.85;
        const chargeColor = isSolarBeam ? 0xfff8a6 : colBright;
        const chargeOrbMats = createPixelOrbPaletteMats(
          makeBasicMat,
          makeLambertMat,
          chargeColor,
          isSolarBeam ? 0xa6ff4d : accentHex || colMid,
          isSolarBeam ? 0x2b8a3e : colDeep,
        );
        const chargeCluster = createPixelOrbCluster(group, microOrbGeo, chargeOrbMats, {
          beadCount: 6,
          tailCount: 0,
          clusterRadius: 0.28,
          beadSize: 0.56,
        });
        chargeCluster.root.position.copy(from);

        const solarCoronaMat = makeBasicMat(0xffe866, 0.72, true);
        const solarCorona = new THREE.Mesh(ringArcGeo, solarCoronaMat);
        solarCorona.visible = false;
        group.add(solarCorona);

        const coreMat = makeBasicMat(isSolarBeam ? 0xfffbe0 : 0xffffff, 0.96, true);
        const haloMat = makeElementalStreamMat({
          mode: 4,
          coreHex: isSolarBeam ? 0xfff8b0 : 0xffffff,
          midHex: isSolarBeam ? 0xa6ff4d : accentHex || colMid,
          deepHex: isSolarBeam ? 0x2b8a3e : colDeep,
          wobble: 0.025,
          additive: true,
          opacity: 0.84,
        });
        const coreBeam = new THREE.Mesh(unitCylGeo, coreMat);
        const haloBeam = new THREE.Mesh(beamTubeGeo, haloMat);
        orientSegmentBetween(coreBeam, from, to, 0.14 * scaleBoost);
        orientSegmentBetween(haloBeam, from, to, 0.42 * scaleBoost);
        coreBeam.visible = false;
        haloBeam.visible = false;
        group.add(coreBeam);
        group.add(haloBeam);

        const pulseRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
        for (let i = 0; i < 4; i++) {
          const rm = makeBasicMat(i % 2 === 0 ? chargeColor : colMid, 0.85, true);
          const mesh = new THREE.Mesh(ringArcGeo, rm);
          mesh.visible = false;
          group.add(mesh);
          pulseRings.push({ mesh, mat: rm, phase: i / 4 });
        }

        const beamDir = TMP_DIR.subVectors(to, from).normalize().clone();
        const ringQuat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, beamDir);

        let emitAcc = 0;
        let chargeAcc = 0;
        let firedBeam = false;
        actor = {
          archetype,
          group,
          age: 0,
          duration,
          materials,
          lightIndex: -1,
          update: (dt, age, p) => {
            syncTrackedCaster(dt, 'rigid');
            const mzlB = computeMuzzlePos(0.58);
            chargeCluster.root.position.copy(mzlB);
            beamDir.subVectors(to, mzlB);
            const curBeamLen = beamDir.length();
            if (curBeamLen > 0.01) {
              beamDir.multiplyScalar(1 / curBeamLen);
              ringQuat.setFromUnitVectors(UP_VEC, beamDir);
            }
            if (age < 0.32) {
              const cp = age / 0.32;
              chargeCluster.root.visible = true;
              chargeOrbMats.setFade(1.0);
              chargeCluster.update(age * 1.4, (0.45 + cp * 0.82) * scaleBoost, 0, 1, 0, 0);
              coreBeam.visible = false;
              haloBeam.visible = false;
              if (isSolarBeam) {
                solarCorona.visible = true;
                solarCorona.position.copy(mzlB);
                solarCorona.quaternion.copy(ringQuat);
                solarCorona.scale.setScalar((1.65 - cp * 1.1) * scaleBoost);
                solarCoronaMat.opacity = Math.sin(cp * Math.PI) * 0.85;
                chargeAcc += dt;
                if (chargeAcc >= 0.07) {
                  chargeAcc = 0;
                  particles.spawnBurst({
                    x: mzlB.x,
                    y: mzlB.y + 0.4,
                    z: mzlB.z,
                    kind: PARTICLE_KIND.ENERGY,
                    count: 5,
                    speedMin: 1.4,
                    speedMax: 3.4,
                    upBias: 0.9,
                    radiusMin: 0.09,
                    radiusMax: 0.16,
                    lifeMin: 0.25,
                    lifeMax: 0.48,
                    palette: [0xfff8b0, 0xffe066, 0x8ce94c],
                  });
                }
              }
            } else {
              solarCorona.visible = false;
              if (!firedBeam) {
                firedBeam = true;
                addShake(0.36);
              }
              const bp = Math.min(1, (age - 0.32) / (duration - 0.32));
              const fade = Math.max(0, 1 - Math.pow(Math.max(0, (bp - 0.72) / 0.28), 1.6));
              const widthPulse = (0.85 + 0.25 * Math.sin(age * 38)) * (1 - bp * 0.28);
              chargeCluster.root.visible = fade > 0.04;
              chargeOrbMats.setFade(fade);
              chargeCluster.update(age * 1.6, Math.max(0.05, 0.95 * fade * scaleBoost), 0, 1, 0, 0);

              coreBeam.visible = fade > 0.04;
              haloBeam.visible = fade > 0.04;
              orientSegmentBetween(coreBeam, mzlB, to, 0.16 * widthPulse * scaleBoost);
              orientSegmentBetween(haloBeam, mzlB, to, 0.48 * widthPulse * scaleBoost);
              coreMat.opacity = fade * 0.98;
              syncStreamMat(haloMat, age * 1.6, fade * 0.82);

              for (const pr of pulseRings) {
                const t = (pr.phase + (age - 0.32) * 2.4) % 1;
                pr.mesh.visible = fade > 0.06;
                pr.mesh.position.lerpVectors(mzlB, to, t);
                pr.mesh.quaternion.copy(ringQuat);
                const rr = (0.35 + Math.sin(t * Math.PI) * 0.55) * scaleBoost;
                pr.mesh.scale.setScalar(rr);
                pr.mat.opacity = fade * 0.85;
              }

              emitAcc += dt;
              if (bp < 0.85 && emitAcc >= 0.055) {
                emitAcc = 0;
                const alongF = rnd(0.18, 1.0);
                const bx = THREE.MathUtils.lerp(from.x, to.x, alongF);
                const bz = THREE.MathUtils.lerp(from.z, to.z, alongF);
                const rayY = THREE.MathUtils.lerp(from.y, to.y, alongF);
                const by = sampleGroundY(bx, bz);
                const groundClearance = rayY - by;
                // Emit sparks strictly along the true 3D beam elevation (never teleporting sparks onto a mountaintop roof 10m overhead!)
                const nearSurface = groundClearance >= -1.2 && groundClearance <= 1.85 * Math.min(1.6, scaleBoost);
                const emitX = nearSurface ? bx : to.x;
                const emitZ = nearSurface ? bz : to.z;
                const emitY = nearSurface ? by + 0.35 : rayY;
                particles.spawnBurst({
                  x: emitX,
                  y: emitY,
                  z: emitZ,
                  kind: PARTICLE_KIND.ENERGY,
                  count: 6,
                  speedMin: 3.4,
                  speedMax: 8.4,
                  upBias: 3.2,
                  spread: 1.2,
                  radiusMin: 0.09,
                  radiusMax: 0.19,
                  lifeMin: 0.55,
                  lifeMax: 1.15,
                  palette: isSolarBeam ? [0xfff8b0, 0xffe066, 0x69db4c] : [colBright, colMid, colDeep],
                });
              }
            }

            if (actor.lightIndex >= 0) {
              const pl = lights[actor.lightIndex];
              const lp = age < 0.32 ? 0 : Math.min(1, (age - 0.32) / 0.22);
              pl.position.set(
                THREE.MathUtils.lerp(from.x, to.x, lp),
                THREE.MathUtils.lerp(from.y, to.y, lp) + 1.2,
                THREE.MathUtils.lerp(from.z, to.z, lp),
              );
              pl.intensity = Math.max(0, (1 - p * 0.85) * 4.6 * scaleBoost);
            }
          },
        };
        actor.lightIndex = claimLight(actor, isSolarBeam ? 0xffe466 : accentHex || colMid, 16);
      }
    }

    // Universal Physical Realism Layer:
    // 1. Terrain-hugging organic FBM Ground Light Pool (bounced elemental glow on grass/snow/rock)
    // 2. Darkening Ground Contact Occlusion Shadow (grounds heavy rocks/meteors/lances/slams)
    // 3. Two-beat Lingering Physical Aftermath (scorch smoke, rising embers, cold frost mist, sea spray, shock dust)
    {
      const isStatusMove = skill?.damageClass === 'status';
      const rawPow = skill?.rawPower ?? (heavy ? 110 : 75);
      const anchorModeGlobal = styleProfile.anchorMode ?? 'target';
      const isCasterAnchored =
        anchorModeGlobal === 'caster_follow' ||
        anchorModeGlobal === 'caster_fixed' ||
        archetype === 'status_aura_ritual';
      const initAnchorX = isCasterAnchored ? from.x : to.x;
      const initAnchorZ = isCasterAnchored ? from.z : to.z;
      const decalRadiusBase = Math.max(
        2.2,
        Math.min(11.5, (isStatusMove ? 2.8 : 3.6 + Math.min(2.4, rawPow / 65)) * Math.min(2.1, scaleBoost)),
      );

      const wantsGroundLight =
        skillType === 'fire' ||
        skillType === 'electric' ||
        skillType === 'ice' ||
        skillType === 'psychic' ||
        skillType === 'fairy' ||
        skillType === 'dragon' ||
        skillType === 'ghost' ||
        skillType === 'water' ||
        skillType === 'poison' ||
        skillType === 'steel' ||
        (skillType === 'grass' && (skillId === 'solar_beam' || skillId === 'frenzy_plant' || skillId === 'grassy_terrain')) ||
        archetype === 'energy_beam' ||
        archetype === 'draco_meteor';

      const wantsContactShadow =
        !isStatusMove &&
        (skillType === 'rock' ||
          skillType === 'ground' ||
          skillType === 'fighting' ||
          skillType === 'normal' ||
          skillType === 'steel' ||
          skillType === 'dark' ||
          archetype === 'draco_meteor' ||
          archetype === 'rock_slide' ||
          archetype === 'stone_edge' ||
          archetype === 'tectonic_quake' ||
          archetype === 'kinetic_strike' ||
          archetype === 'fang_chomp' ||
          archetype === 'steel_blade_barrage' ||
          skillId.toLowerCase() === 'glacial_lance');

      let groundLightMesh: THREE.Mesh | null = null;
      let groundLightMat: THREE.Material | null = null;
      if (wantsGroundLight) {
        const peakAlpha = isStatusMove ? 0.28 : skillType === 'electric' || skillType === 'fire' ? 0.52 : 0.42;
        groundLightMat = makeGroundDecalMat({
          mode: 0,
          coreHex: colBright,
          midHex: accentHex || colMid,
          opacity: peakAlpha,
        });
        groundLightMesh = new THREE.Mesh(groundDecalGeo, groundLightMat);
        groundLightMesh.name = 'realismGroundLightPool';
        groundLightMesh.renderOrder = 2;
        groundLightMesh.visible = false;
        group.add(groundLightMesh);
      }

      let contactShadowMesh: THREE.Mesh | null = null;
      let contactShadowMat: THREE.Material | null = null;
      if (wantsContactShadow) {
        contactShadowMat = makeGroundDecalMat({
          mode: 1,
          coreHex: 0x0a0b12,
          midHex: 0x0a0b12,
          opacity: 0.42,
        });
        contactShadowMesh = new THREE.Mesh(groundDecalGeo, contactShadowMat);
        contactShadowMesh.name = 'realismContactShadow';
        contactShadowMesh.renderOrder = 1;
        contactShadowMesh.visible = false;
        group.add(contactShadowMesh);
      }

      // Impact radial shock-fractures / molten scorch fissures / crystalline frost cracks
      const wantsGroundFracture =
        !isStatusMove &&
        rawPow >= 75 &&
        (skillType === 'fire' ||
          skillType === 'ice' ||
          skillType === 'electric' ||
          skillType === 'rock' ||
          skillType === 'ground' ||
          skillType === 'fighting' ||
          skillType === 'steel' ||
          skillType === 'dragon' ||
          archetype === 'draco_meteor' ||
          styleProfile.subStyle === 'nuclear_explosion');
      let groundFractureMesh: THREE.Mesh | null = null;
      let groundFractureMat: THREE.Material | null = null;
      if (wantsGroundFracture) {
        const isLuminousCrack = skillType === 'fire' || skillType === 'electric' || skillType === 'ice' || skillType === 'dragon';
        groundFractureMat = makeGroundDecalMat({
          mode: 2,
          coreHex:
            skillType === 'fire'
              ? 0xffb703
              : skillType === 'ice'
                ? 0xe0fbff
                : skillType === 'electric'
                  ? 0xfff3a8
                  : isLuminousCrack
                    ? colBright
                    : 0x261f1a,
          midHex:
            skillType === 'fire'
              ? 0xc92a2a
              : skillType === 'ice'
                ? 0x38bdf8
                : skillType === 'electric'
                  ? 0x60a5fa
                  : isLuminousCrack
                    ? colMid
                    : 0x0e0c0a,
          opacity: isLuminousCrack ? 0.72 : 0.62,
          additive: isLuminousCrack,
        });
        groundFractureMesh = new THREE.Mesh(groundDecalGeo, groundFractureMat);
        groundFractureMesh.name = 'realismGroundFracture';
        groundFractureMesh.renderOrder = 3;
        groundFractureMesh.visible = false;
        group.add(groundFractureMesh);
      }

      // Supersonic Mach Air-Compression Shockwave Shell + Radial Low-Ground Dust Collar on heavy impacts!
      const wantsMachShockwave = !isStatusMove && rawPow >= 85;
      let machShockMesh: THREE.Mesh | null = null;
      let machShockMat: THREE.Material | null = null;
      if (wantsMachShockwave) {
        machShockMat = makeElementalStreamMat({
          mode: 5,
          coreHex: 0xffffff,
          midHex: skillType === 'fire' ? 0xffd8a8 : skillType === 'ice' ? 0xd8f8ff : colBright,
          deepHex: colMid,
          wobble: 0.04,
          additive: true,
          opacity: 0.56,
        });
        machShockMesh = new THREE.Mesh(raggedBandGeo, machShockMat);
        machShockMesh.name = 'realismMachShockwave';
        machShockMesh.visible = false;
        group.add(machShockMesh);
      }

      // Prepare live dynamic 3D terrain light payload for `terrainShader3D.ts` (`syncTerrainSkillLights3D`)
      if (wantsGroundLight) {
        const lc = new THREE.Color(accentHex || colMid);
        actor.realismLight = {
          x: initAnchorX,
          y: groundAtTo + 1.4,
          z: initAnchorZ,
          radius: Math.max(7.5, decalRadiusBase * 2.2),
          r: lc.r,
          g: lc.g,
          b: lc.b,
          intensity: 0,
        };
      }

      const emitRadialShockDustCollar = (wx: number, wz: number, wy: number) => {
        const scaleClamped = Math.min(1.85, scaleBoost);
        const spokeCount = Math.min(18, Math.max(10, Math.round(12 * scaleClamped)));
        const dustPal =
          skillType === 'ice'
            ? [0xdbf4ff, 0xb8eaff, 0xffffff]
            : skillType === 'water'
              ? [0xe6f8ff, 0xbbe8ff, 0xffffff]
              : skillType === 'fire'
                ? [0x453936, 0x61524d, 0x2e2626]
                : [0xb8a68e, 0x9b8c78, 0x7e7262];
        for (let si = 0; si < spokeCount; si++) {
          const ang = (si / spokeCount) * Math.PI * 2 + (castSeed % 1) * 0.5;
          const dxS = Math.cos(ang);
          const dzS = Math.sin(ang);
          particles.spawnBurst({
            x: wx + dxS * 0.55 * scaleClamped,
            y: wy + 0.16,
            z: wz + dzS * 0.55 * scaleClamped,
            kind: PARTICLE_KIND.STEAM,
            count: 1,
            speedMin: 7.5 * Math.min(1.4, scaleClamped),
            speedMax: 13.5 * Math.min(1.4, scaleClamped),
            upBias: 0.55,
            dirX: dxS,
            dirY: 0.08,
            dirZ: dzS,
            spread: 0.28,
            radiusMin: 0.14,
            radiusMax: 0.25,
            lifeMin: 0.55,
            lifeMax: 1.15,
            palette: dustPal,
          });
        }
      };

      const emitAftermath = (wx: number, wz: number, wy: number, phase: 'peak' | 'tail') => {
        const scaleClamped = Math.min(1.8, scaleBoost);
        const mult = phase === 'peak' ? 1.0 : 0.65;
        const spreadR = Math.max(0.7, Math.min(3.4, 1.35 * scaleClamped));

        if (skillType === 'fire' || archetype === 'draco_meteor' || styleProfile.subStyle === 'nuclear_explosion') {
          // Rising dark scorch smoke + lingering buoyant glowing embers!
          particles.spawnBurst({
            x: wx,
            y: wy + 0.22,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(3, Math.round(7 * mult * scaleClamped)),
            speedMin: 0.5,
            speedMax: 1.9,
            upBias: 1.65,
            spread: spreadR,
            radiusMin: 0.12,
            radiusMax: 0.24,
            lifeMin: 1.35,
            lifeMax: 2.45,
            palette: [0x2a2324, 0x3f3638, 0x524644],
          });
          particles.spawnBurst({
            x: wx,
            y: wy + 0.25,
            z: wz,
            kind: PARTICLE_KIND.FIRE,
            count: Math.max(2, Math.round(6 * mult * scaleClamped)),
            speedMin: 0.6,
            speedMax: 2.2,
            upBias: 2.2,
            spread: spreadR * 0.9,
            radiusMin: 0.06,
            radiusMax: 0.12,
            lifeMin: 1.4,
            lifeMax: 2.5,
            palette: [0xffb703, 0xff6b1a, 0xff4d1a],
          });
        } else if (skillType === 'electric') {
          // Crisp ozone-scorch gray smoke wisp curling from the lightning strike zone
          particles.spawnBurst({
            x: wx,
            y: wy + 0.18,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(2, Math.round(5 * mult * scaleClamped)),
            speedMin: 0.45,
            speedMax: 1.6,
            upBias: 1.85,
            spread: spreadR * 0.75,
            radiusMin: 0.1,
            radiusMax: 0.2,
            lifeMin: 1.1,
            lifeMax: 2.0,
            palette: [0x3d4454, 0x596275, 0x2b303c],
          });
        } else if (skillType === 'ice') {
          // Heavy ground-hugging cold frost mist drifting low across frozen ground
          particles.spawnBurst({
            x: wx,
            y: wy + 0.14,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(3, Math.round(7 * mult * scaleClamped)),
            speedMin: 0.5,
            speedMax: 1.8,
            upBias: 0.25,
            spread: spreadR * 1.1,
            radiusMin: 0.12,
            radiusMax: 0.24,
            lifeMin: 1.4,
            lifeMax: 2.6,
            palette: [0xdbf4ff, 0xb6e8ff, 0x99d9f8],
          });
        } else if (skillType === 'water') {
          // Fine translucent mist spray lingering over splash impact
          particles.spawnBurst({
            x: wx,
            y: wy + 0.22,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(3, Math.round(6 * mult * scaleClamped)),
            speedMin: 0.8,
            speedMax: 2.3,
            upBias: 1.15,
            spread: spreadR,
            radiusMin: 0.09,
            radiusMax: 0.18,
            lifeMin: 0.95,
            lifeMax: 1.85,
            palette: [0xe6f8ff, 0xcbefff, 0xffffff],
          });
        } else if (
          !isStatusMove &&
          rawPow >= 55 &&
          (skillType === 'ground' ||
            skillType === 'rock' ||
            skillType === 'fighting' ||
            skillType === 'steel' ||
            skillType === 'normal' ||
            skillType === 'dragon')
        ) {
          // Hanging shockwave dust cloud kicked up from ground impact
          particles.spawnBurst({
            x: wx,
            y: wy + 0.16,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(3, Math.round(7 * mult * scaleClamped)),
            speedMin: 0.9,
            speedMax: 2.8,
            upBias: 0.85,
            spread: spreadR * 1.15,
            radiusMin: 0.13,
            radiusMax: 0.26,
            lifeMin: 1.25,
            lifeMax: 2.35,
            palette: [0xb9a892, 0x9e8f7b, 0x8a7d6c],
          });
        } else if (skillType === 'poison' || skillType === 'ghost' || skillType === 'dark') {
          // Eerie curling miasma / dark spectral mist
          particles.spawnBurst({
            x: wx,
            y: wy + 0.2,
            z: wz,
            kind: PARTICLE_KIND.STEAM,
            count: Math.max(2, Math.round(5 * mult * scaleClamped)),
            speedMin: 0.4,
            speedMax: 1.5,
            upBias: 0.95,
            spread: spreadR * 0.95,
            radiusMin: 0.11,
            radiusMax: 0.21,
            lifeMin: 1.2,
            lifeMax: 2.15,
            palette: skillType === 'poison' ? [0x6f2da8, 0x4b1d70, 0x845ef7] : [0x2c223d, 0x44315c, 0x1e182a],
          });
        }
      };

      let muzzleRecoilFired = false;
      let shockCollarFired = false;
      let peakAftermathFired = false;
      let tailAftermathFired = false;
      let lastSampledWx = Number.NaN;
      let lastSampledWz = Number.NaN;
      let cachedWy = groundAtTo;
      const baseUpdate = actor.update;
      actor.update = (dt, age, p) => {
        baseUpdate(dt, age, p);

        const wx = isCasterAnchored ? initAnchorX + group.position.x : to.x;
        const wz = isCasterAnchored ? initAnchorZ + group.position.z : to.z;
        if (Math.abs(wx - lastSampledWx) > 0.04 || Math.abs(wz - lastSampledWz) > 0.04) {
          lastSampledWx = wx;
          lastSampledWz = wz;
          cachedWy = sampleGroundY(wx, wz);
        }
        const wy = cachedWy;
        const localX = wx - group.position.x;
        const localY = wy + 0.08 - group.position.y;
        const localZ = wz - group.position.z;

        // Newton's 3rd law: offensive casts kick back a crisp foot-recoil puff behind the caster's paws!
        if (!muzzleRecoilFired && !isStatusMove && rawPow >= 55 && !isCasterAnchored && p >= 0.01) {
          muzzleRecoilFired = true;
          const casterGroundY = sampleGroundY(from.x, from.z);
          const recoilKind =
            skillType === 'electric'
              ? PARTICLE_KIND.ELECTRIC
              : skillType === 'fire'
                ? PARTICLE_KIND.FIRE
                : PARTICLE_KIND.STEAM;
          const recoilPal =
            skillType === 'ice'
              ? [0xdbf4ff, 0x99e9f2]
              : skillType === 'electric'
                ? [0xfff694, 0x72e6ff]
                : skillType === 'fire'
                  ? [0xff922b, 0xffd43b]
                  : [0xb9a892, 0x9e8f7b];
          particles.spawnBurst({
            x: from.x - dirX * 0.25,
            y: casterGroundY + 0.14,
            z: from.z - dirZ * 0.25,
            kind: recoilKind,
            count: rawPow >= 95 ? 6 : 4,
            speedMin: 2.2,
            speedMax: 5.4,
            upBias: 0.75,
            dirX: -dirX,
            dirY: 0.18,
            dirZ: -dirZ,
            spread: 0.85,
            radiusMin: 0.07,
            radiusMax: 0.14,
            lifeMin: 0.35,
            lifeMax: 0.72,
            palette: recoilPal,
          });
        }

        const env = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
        let curPulse = 1.0;
        if (skillType === 'electric') {
          curPulse = 0.62 + 0.48 * Math.abs(Math.sin(age * 44.0 + castSeed));
        } else if (skillType === 'fire' || skillType === 'dragon') {
          curPulse = 0.8 + 0.22 * Math.sin(age * 18.5 + castSeed);
        } else {
          curPulse = 0.86 + 0.14 * Math.sin(age * 9.5 + castSeed);
        }

        if (actor.realismLight) {
          const lightGainBase = isStatusMove ? 0.42 : skillType === 'electric' || skillType === 'fire' ? 1.18 : 0.86;
          // Sweep dynamic terrain light rapidly from caster muzzle -> target zone on launch!
          const travelT = isCasterAnchored ? 1.0 : easeOutCubic(Math.min(1, p / 0.18));
          actor.realismLight.x = THREE.MathUtils.lerp(from.x, wx, travelT);
          actor.realismLight.y = THREE.MathUtils.lerp(from.y + 0.8, wy + 1.55 * Math.min(1.6, scaleBoost), travelT);
          actor.realismLight.z = THREE.MathUtils.lerp(from.z, wz, travelT);
          actor.realismLight.radius = Math.max(7.5, decalRadiusBase * (2.0 + env * 0.65));
          actor.realismLight.intensity = env * lightGainBase * curPulse * Math.min(1.45, Math.sqrt(scaleBoost));
        }

        if (groundLightMesh && groundLightMat) {
          const basePeak = isStatusMove ? 0.24 : skillType === 'electric' || skillType === 'fire' ? 0.46 : 0.36;
          const curOp = env * basePeak * curPulse;
          groundLightMesh.visible = curOp > 0.015;
          if (groundLightMesh.visible) {
            const rad = decalRadiusBase * (0.72 + 0.42 * easeOutCubic(Math.min(1, p * 1.8)));
            groundLightMesh.position.set(localX, localY + 0.02, localZ);
            groundLightMesh.scale.set(rad * 2.0, 1, rad * 2.0);
            syncStreamMat(groundLightMat, age * 1.4, curOp);
          }
        }

        if (contactShadowMesh && contactShadowMat) {
          const shadowEnv = p < 0.14 ? p / 0.14 : p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1.0;
          const curOp = shadowEnv * 0.42;
          contactShadowMesh.visible = curOp > 0.015;
          if (contactShadowMesh.visible) {
            const rad = decalRadiusBase * 0.86 * (0.68 + 0.36 * Math.min(1, p * 2.2));
            contactShadowMesh.position.set(localX, localY, localZ);
            contactShadowMesh.scale.set(rad * 2.0, 1, rad * 2.0);
            syncStreamMat(contactShadowMat, age * 0.8, curOp);
          }
        }

        if (groundFractureMesh && groundFractureMat) {
          const crackT = (p - 0.18) / 0.82;
          const crackIn = Math.min(1, Math.max(0, crackT / 0.14));
          const crackOut = p > 0.76 ? Math.max(0, 1 - (p - 0.76) / 0.24) : 1.0;
          const crackOp = crackIn * crackOut * 0.78;
          groundFractureMesh.visible = crackOp > 0.02;
          if (groundFractureMesh.visible) {
            const cRad = decalRadiusBase * 0.78 * (0.55 + 0.45 * easeOutCubic(crackIn));
            groundFractureMesh.position.set(localX, localY + 0.035, localZ);
            groundFractureMesh.scale.set(cRad * 2.0, 1, cRad * 2.0);
            syncStreamMat(groundFractureMat, age * 0.9, crackOp);
          }
        }

        if (machShockMesh && machShockMat) {
          const shockStart = 0.20;
          const shockDurP = Math.min(0.32, 0.34 / Math.max(0.5, actor.duration));
          const sp = (p - shockStart) / Math.max(0.08, shockDurP);
          machShockMesh.visible = sp >= 0 && sp <= 1.0;
          if (machShockMesh.visible) {
            const easeSp = easeOutCubic(sp);
            const sRad = decalRadiusBase * (0.28 + easeSp * 1.45);
            const sHeight = (0.55 + Math.sin(sp * Math.PI) * 0.85) * Math.min(1.6, scaleBoost);
            machShockMesh.position.set(localX, localY + 0.18, localZ);
            machShockMesh.rotation.y = age * 2.2 * castSpinSign;
            machShockMesh.scale.set(sRad, sHeight, sRad);
            syncStreamMat(machShockMat, age * 2.8, (1.0 - sp) * 0.62);
          }
        }

        if (wantsMachShockwave && !shockCollarFired && p >= 0.24) {
          shockCollarFired = true;
          emitRadialShockDustCollar(wx, wz, wy);
        }
        if (!peakAftermathFired && p >= 0.34) {
          peakAftermathFired = true;
          emitAftermath(wx, wz, wy, 'peak');
        }
        if (!tailAftermathFired && p >= 0.74) {
          tailAftermathFired = true;
          emitAftermath(wx, wz, wy, 'tail');
        }
      };
    }

    actor.intensityScale = Math.max(0.68, Math.min(2.2, 0.72 + Math.log1p(Math.max(0, scaleBoost)) * 0.45));
    actor.cameraWeight = params.cameraWeight !== undefined ? Math.max(0, Math.min(1.2, params.cameraWeight)) : 1.0;
    actor.skillId = skill?.id ?? params.skillId;
    actor.subStyle = styleProfile.subStyle;
    actor.cameraStyle = cameraStyle;
    actor.dirX = dirX;
    actor.dirZ = dirZ;
    actor.perpX = perpX;
    actor.perpZ = perpZ;
    actor.cameraSeed = castSeed;
    actor.spinSign = castSpinSign;
    actor.beatStrength =
      cameraStyle === 'vertical_slam' || cameraStyle === 'directional_kick' || cameraStyle === 'seismic_rumble'
        ? Math.min(1.2, ctorBeatStrength)
        : 0;
    actor.beatAge = ctorBeatStrength > 0 ? 0 : 99;
    actor.syntheticBeatFired = false;
    actor.orbCount = countGroupOrbs(group);
    totalActiveOrbs += actor.orbCount;
    ctorBeatStrength = 0;
    lastCastDurationSec = actor.duration;
    markNoGroundAndTag(group);
    root.add(group);
    actors.push(actor);
    enforceOrbBudget(true);
    currentDecayRate = computeCrowdDecayBase();
    // Run an initial 0-step pose sync so Frame #0 already displays properly positioned meshes!
    activeUpdatingActor = actor;
    actor.update(0, 0, 0);
    activeUpdatingActor = null;
    actor.frameBeat = 0;
    actor.frameFovHint = 0;
    return archetype;
  };

  const STYLE_PRIORITY: Record<CameraFxMotionStyle3D, number> = {
    none: 0,
    psychic_warp: 1,
    ocean_sway: 2,
    beam_recoil: 3,
    directional_kick: 4,
    electric_snap: 5,
    vertical_slam: 6,
    seismic_rumble: 7,
  };

  /**
   * Selective 8-style physical camera choreography:
   * - Calm/Status/Siphon/Light moves (`'none'`) emit ZERO shake and ZERO FOV jump!
   * - Impactful moves each produce a genuinely distinct physical camera waveform (`seismic_rumble`,
   *   `vertical_slam`, `electric_snap`, `directional_kick`, `beam_recoil`, `ocean_sway`, `psychic_warp`).
   */
  const applyArchetypeCameraFeel = (a: VfxActor, p: number, dt: number) => {
    const style = a.cameraStyle ?? 'none';
    const camW = a.cameraWeight ?? 1.0;
    if (style === 'none' || camW <= 0.001) return;

    const s = a.intensityScale ?? 1.0;
    const seed = a.cameraSeed ?? 0;
    const dX = a.dirX ?? 0;
    const dZ = a.dirZ ?? -1;
    const pX = a.perpX ?? 1;
    const pZ = a.perpZ ?? 0;
    const spin = a.spinSign ?? 1;
    const bell = Math.sin(p * Math.PI);

    // Track discrete impact beats reported by builder (`addShake`) for slam / kick styles
    if ((a.frameBeat ?? 0) > 0.05) {
      a.beatStrength = Math.max((a.beatStrength ?? 0) * 0.55, a.frameBeat ?? 0);
      a.beatAge = 0;
    } else {
      a.beatAge = (a.beatAge ?? 99) + dt;
    }

    let dx = 0;
    let dy = 0;
    let dz = 0;
    let rollZ = 0;
    let fovDelta = 0;
    let scalarShake = 0;

    switch (style) {
      case 'seismic_rumble': {
        // Tectonic earthquake / volcanic eruption / nuclear explosion: deep low-frequency ground heave & earth roll!
        const isTectonic = a.archetype === 'tectonic_quake';
        const isNuke = a.subStyle === 'nuclear_explosion';
        // For `earthquake`, `terrainTunnels` + `worldDestructionState3D` supply primary bedrock heave;
        // add a grounded sub-rumble floor here so flat-ground / standalone casts still feel seismic.
        const env = isNuke
          ? p < 0.24
            ? 0
            : Math.sin(Math.min(1, (p - 0.24) / 0.72) * Math.PI) * 1.25
          : isTectonic
            ? p > 0.08 && p < 0.9
              ? Math.sin(((p - 0.08) / 0.82) * Math.PI) * 0.48
              : 0
            : p > 0.14 && p < 0.92
              ? Math.sin(((p - 0.14) / 0.78) * Math.PI) * 0.95
              : 0;
        if (env > 0.005) {
          const t = a.age;
          const amp = env * s;
          const lowX = Math.sin(t * 11.4 + seed) * 0.68 + Math.cos(t * 7.2 - seed * 0.6) * 0.32;
          const lowY = Math.sin(t * 13.8 + seed * 1.7) * 0.64 + Math.cos(t * 21.5) * 0.36;
          const lowZ = Math.cos(t * 9.3 + seed * 1.3);
          dx = lowX * amp * 0.28;
          dy = lowY * amp * 0.22;
          dz = lowZ * amp * 0.14;
          rollZ = Math.sin(t * 8.4 + seed) * Math.min(0.028, amp * 0.02);
          fovDelta = (isNuke ? 2.1 : isTectonic ? 0.55 : 1.35) * env * Math.min(1.5, s);
          scalarShake = Math.min(1.4, amp * (isNuke ? 0.95 : 0.62));
        }
        break;
      }

      case 'vertical_slam': {
        // Heavy overhead anvil / timber / meteor / rock smash: crisp DOWNWARD vertical plunge + damped elastic rebound,
        // ZERO messy sideways rattle!
        if (!a.syntheticBeatFired) {
          const triggerP =
            a.archetype === 'stone_edge'
              ? 0.18
              : a.archetype === 'thorn_vine_surge'
                ? 0.22
                : a.subStyle === 'anvil_slam' || a.subStyle === 'timber_smash'
                  ? 0.26
                  : -1;
          if (triggerP > 0 && p >= triggerP) {
            a.syntheticBeatFired = true;
            if ((a.beatAge ?? 99) > 0.12) {
              a.beatStrength = Math.max(a.beatStrength ?? 0, 0.78);
              a.beatAge = 0;
            }
          }
        }
        const u = a.beatAge ?? 99;
        if (u < 0.48 && (a.beatStrength ?? 0) > 0.05) {
          const amp = Math.min(1.35, (a.beatStrength ?? 0.65) * s);
          const decay = Math.exp(-u * 6.8);
          // Starts negative -> camera punches DOWNWARD on impact, rebounds slightly once, settles cleanly!
          dy = -amp * 0.38 * decay * Math.cos(u * 20.5);
          fovDelta = 1.25 * amp * Math.exp(-u * 8.2);
          scalarShake = Math.min(1.1, Math.abs(dy) * 2.1);
        }
        break;
      }

      case 'electric_snap': {
        // Lightning bolt / Thunderbolt / Thunder: razor-sharp 0.18s ultra-high-freq electrical stutter right on flash,
        // then instantaneously dead still!
        if (p >= 0.02 && p <= 0.24) {
          const snapEnv = Math.sin(((p - 0.02) / 0.22) * Math.PI);
          const step = Math.floor(a.age * 74 + seed * 13);
          const jx = (((step * 73 + 19) % 11) - 5) / 5;
          const jy = (((step * 41 + 7) % 11) - 5) / 5;
          const amp = snapEnv * Math.min(1.5, s);
          dx = jx * amp * 0.14;
          dy = jy * amp * 0.11;
          rollZ = jx * amp * 0.007;
          fovDelta = 0.95 * amp;
          scalarShake = 0.52 * amp;
        }
        break;
      }

      case 'directional_kick': {
        // Crunch snap, Close Combat finisher, Hydro Pump launch, Behemoth Blade, Flare Blitz, Boomburst:
        // Single crisp axial recoil kick backward along the exact cast direction + smooth spring return!
        if (!a.syntheticBeatFired) {
          const triggerP =
            a.archetype === 'fang_chomp'
              ? 0.34
              : a.archetype === 'kinetic_strike'
                ? 0.56
                : a.archetype === 'water_jet'
                  ? 0.1
                  : a.archetype === 'steel_blade_barrage'
                    ? 0.22
                    : a.archetype === 'sonic_shockwave_burst'
                      ? 0.24
                      : a.subStyle === 'tri_element_beam'
                        ? 0.14
                        : a.subStyle === 'melody_wave'
                          ? 0.22
                          : 0.28;
          if (p >= triggerP) {
            a.syntheticBeatFired = true;
            if ((a.beatAge ?? 99) > 0.14) {
              a.beatStrength = Math.max(a.beatStrength ?? 0, 0.7);
              a.beatAge = 0;
            }
          }
        }
        const u = a.beatAge ?? 99;
        if (u < 0.36 && (a.beatStrength ?? 0) > 0.05) {
          const amp = Math.min(1.25, (a.beatStrength ?? 0.65) * s);
          const kick = Math.sin(Math.min(1, u / 0.065) * Math.PI * 0.5) * Math.exp(-Math.max(0, u - 0.04) * 9.8);
          dx = -dX * amp * 0.32 * kick;
          dz = -dZ * amp * 0.32 * kick;
          dy = 0.045 * amp * kick;
          fovDelta = 1.1 * amp * kick;
          scalarShake = Math.min(0.85, amp * kick * 0.58);
        }
        break;
      }

      case 'beam_recoil': {
        // Hyper Beam, Flash Cannon, Solar Beam, Fire Blast:
        // Stage 1 (charge): calm zoom-in pull (ZERO shake).
        // Stage 2 (fire): sustained backward axial thrust + ultra-fine tight turbine hum + wide FOV!
        if (p < 0.2) {
          const cp = p / 0.2;
          fovDelta = -1.05 * cp * Math.min(1.35, s);
        } else if (p < 0.84) {
          const fp = (p - 0.2) / 0.64;
          const env = Math.sin(fp * Math.PI);
          const amp = env * Math.min(1.5, s);
          const buzz = Math.sin(a.age * 58 + seed) * 0.028 * amp;
          dx = -dX * 0.2 * amp + pX * buzz;
          dz = -dZ * 0.2 * amp + pZ * buzz;
          dy = Math.cos(a.age * 51) * 0.016 * amp;
          fovDelta = 1.65 * amp;
          scalarShake = 0.36 * amp;
        }
        break;
      }

      case 'ocean_sway': {
        // Surf, Hurricane, Twister, Blizzard, Whirlpool, Magma Storm:
        // ZERO jagged rattle! Slow, wide, graceful marine/gale horizon banking & lateral drift!
        const swayEnv = bell * Math.min(1.35, s);
        if (swayEnv > 0.01) {
          const wave = Math.sin(a.age * 2.4 + seed);
          dx = pX * wave * 0.14 * swayEnv;
          dz = pZ * wave * 0.14 * swayEnv;
          dy = Math.sin(a.age * 1.85 + 1.1) * 0.055 * swayEnv;
          rollZ = wave * 0.022 * swayEnv;
          fovDelta = 0.5 * swayEnv;
          // Intentionally keep scalarShake = 0 so high-freq random-shakers (like main game hit-shake) don't turn fluid sway into jitter!
          scalarShake = 0;
        }
        break;
      }

      case 'psychic_warp': {
        // Psychic, Dark Pulse, Shadow Ball, Moonblast, Dazzling Gleam, Weather Rituals, Extreme Speed:
        // STRICTLY ZERO position shake! Pure smooth lens FOV breathing (+ eerie gentle lean for Psychic/Dark)!
        const isEerie =
          a.archetype === 'psychic_telekinesis' ||
          a.archetype === 'abyssal_void_slash' ||
          a.archetype === 'spectral_rift_wisp';
        if (isEerie) {
          if (p < 0.4) {
            const pull = Math.sin((p / 0.4) * Math.PI * 0.5);
            fovDelta = -1.25 * pull * Math.min(1.35, s);
            rollZ = 0.015 * pull * spin * Math.min(1.3, s);
          } else if (p < 0.88) {
            const bloom = Math.sin(((p - 0.4) / 0.48) * Math.PI);
            fovDelta = 1.45 * bloom * Math.min(1.35, s);
            rollZ = -0.008 * bloom * spin * Math.min(1.3, s);
          }
        } else if (a.subStyle === 'speed_dash') {
          if (p < 0.52) {
            fovDelta = 1.15 * Math.sin((p / 0.52) * Math.PI);
          }
        } else {
          // Moonblast / Dazzling Gleam / Rain Dance / Sunny Day — serene breathing swell!
          fovDelta = 0.85 * bell * Math.min(1.25, s);
        }
        scalarShake = 0;
        break;
      }
    }

    dx *= camW;
    dy *= camW;
    dz *= camW;
    rollZ *= camW;
    fovDelta *= camW;
    scalarShake *= camW;

    pendingPose.dx = Math.max(-0.55, Math.min(0.55, pendingPose.dx + dx));
    pendingPose.dy = Math.max(-0.5, Math.min(0.5, pendingPose.dy + dy));
    pendingPose.dz = Math.max(-0.55, Math.min(0.55, pendingPose.dz + dz));
    pendingPose.rollZ = Math.max(-0.036, Math.min(0.036, pendingPose.rollZ + rollZ));
    if (Math.abs(fovDelta) > Math.abs(pendingPose.fovDelta)) {
      pendingPose.fovDelta = Math.max(-1.8, Math.min(3.2, fovDelta));
    }
    if (STYLE_PRIORITY[style] > STYLE_PRIORITY[pendingPose.style]) {
      pendingPose.style = style;
    }
    if (scalarShake > pendingShake) {
      pendingShake = Math.min(1.85, scalarShake);
    }
    const fovNorm = fovDelta / 2.2;
    if (Math.abs(fovNorm) > Math.abs(pendingFovPunch)) {
      pendingFovPunch = Math.max(-0.8, Math.min(1.5, fovNorm));
    }
  };

  const tick: PhysicalSkillVfx3D['tick'] = (dt) => {
    const safeDt = Math.max(0, Math.min(0.08, dt));
    GLOBAL_PUFF_TIME_UNIFORM.value += safeDt;
    pendingShake = 0;
    pendingFovPunch = 0;
    pendingPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0, style: 'none' };
    const baseDecay = computeCrowdDecayBase();
    currentDecayRate = baseDecay;
    const totalActors = actors.length;
    const extraPressure = Math.max(0, baseDecay - 1.0);
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i];
      // Older crowded actors decay even faster so newest casts stay crisp while sphere clutter clears rapidly!
      const ageRank = totalActors > 1 ? 1 - i / (totalActors - 1) : 0;
      const actorDecayMult =
        extraPressure > 0.01 && ((a.orbCount ?? 0) > 0 || totalActors > 4)
          ? Math.min(5.5, baseDecay + extraPressure * ageRank * 0.95)
          : 1.0;
      const effDt = safeDt * actorDecayMult;
      a.age += effDt;
      const p = Math.min(1, a.age / Math.max(0.01, a.duration));
      a.frameBeat = 0;
      a.frameFovHint = 0;
      activeUpdatingActor = a;
      a.update(effDt, a.age, p);
      activeUpdatingActor = null;
      applyArchetypeCameraFeel(a, p, safeDt);
      if (a.age >= a.duration) {
        destroyActorAt(i);
      }
    }
    if (actors.length === 0) {
      totalActiveOrbs = 0;
      currentDecayRate = 1.0;
    } else {
      currentDecayRate = computeCrowdDecayBase();
    }

    // Collect up to 4 strongest live 3D dynamic skill lights for `terrainShader3D.ts` (zero per-frame heap allocations!)
    activeSkillLightsOut.length = 0;
    let poolIdx = 0;
    for (let li = 0; li < lights.length && poolIdx < 4; li++) {
      const pl = lights[li];
      if (pl.intensity > 0.08) {
        tmpLightColor.copy(pl.color);
        const slot = activeLightPool[poolIdx++];
        slot.x = pl.position.x;
        slot.y = pl.position.y;
        slot.z = pl.position.z;
        slot.radius = Math.max(8.0, pl.distance * 1.15);
        slot.r = tmpLightColor.r;
        slot.g = tmpLightColor.g;
        slot.b = tmpLightColor.b;
        slot.intensity = Math.min(1.45, pl.intensity * 0.24);
        activeSkillLightsOut.push(slot);
      }
    }
    for (let ai = actors.length - 1; ai >= 0 && activeSkillLightsOut.length < 4; ai--) {
      const rl = actors[ai].realismLight;
      if (!rl || rl.intensity <= 0.04) continue;
      let dup = false;
      for (let ei = 0; ei < activeSkillLightsOut.length; ei++) {
        const ex = activeSkillLightsOut[ei];
        const dxL = ex.x - rl.x;
        const dzL = ex.z - rl.z;
        if (dxL * dxL + dzL * dzL < 4.84) {
          dup = true;
          break;
        }
      }
      if (!dup) activeSkillLightsOut.push(rl);
    }
  };

  const consumeCameraShake = (): number => {
    const val = pendingShake;
    pendingShake = 0;
    return val;
  };

  const consumeCameraFovPunch = (): number => {
    const val = pendingFovPunch;
    pendingFovPunch = 0;
    return val;
  };

  const consumeCameraPose = (): CameraFxPose3D => {
    const out = pendingPose;
    pendingPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0, style: 'none' };
    return out;
  };

  const getActiveSkillLights = (): readonly ActiveSkillLight3D[] => activeSkillLightsOut;

  const getLastCastDurationSec = () => lastCastDurationSec;

  const getActiveCount = () => actors.length;

  const getActiveOrbCount = () => totalActiveOrbs;

  const getMaxOrbBudget = () => maxOrbBudget;

  const setMaxOrbBudget = (limit: number) => {
    const clean = Number.isFinite(limit) ? Math.max(40, Math.min(2000, Math.round(limit))) : DEFAULT_MAX_VFX_ORBS;
    maxOrbBudget = clean;
    enforceOrbBudget(true);
    currentDecayRate = computeCrowdDecayBase();
  };

  const getCurrentDecayRate = () => currentDecayRate;

  const clearAll = () => {
    while (actors.length > 0) {
      destroyActorAt(actors.length - 1);
    }
    totalActiveOrbs = 0;
    currentDecayRate = 1.0;
    activeSkillLightsOut.length = 0;
    pendingShake = 0;
    pendingFovPunch = 0;
    pendingPose = { dx: 0, dy: 0, dz: 0, rollZ: 0, fovDelta: 0, style: 'none' };
  };

  const dispose = () => {
    clearAll();
    for (const pl of lights) root.remove(pl);
    lights.length = 0;
    lightOwners.length = 0;
    for (const g of sharedGeos) g.dispose();
  };

  return {
    castMoveVfx,
    tick,
    consumeCameraShake,
    consumeCameraFovPunch,
    consumeCameraPose,
    getActiveSkillLights,
    getLastCastDurationSec,
    getActiveCount,
    getActiveOrbCount,
    getMaxOrbBudget,
    setMaxOrbBudget,
    getCurrentDecayRate,
    clearAll,
    dispose,
  };
}
