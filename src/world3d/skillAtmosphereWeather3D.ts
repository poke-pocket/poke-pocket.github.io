import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Shared Skill-Driven Weather & Atmospheric Micro-Climate Engine (`skillAtmosphereWeather3D`):
 *
 * Used 1:1 by BOTH the Main 3D Open-World Game (`Survivors3DArena.tsx`) and the Standalone
 * Combat Lab Demo (`tools/world-demo/src/combatDestructionShowcase.ts`)!
 *
 * When major elemental / meteorological Pokémon moves are unleashed (e.g. Blizzard, Thunder,
 * Hurricane, Flamethrower, Magma Storm, Surf, Earthquake, Draco Meteor, Solar Beam, Psychic),
 * the surrounding world genuinely reacts:
 * - Sky color, atmospheric fog color & visibility distance (e.g. Blizzard whiteout haze!)
 * - Sun & hemisphere lighting dimming / warming / real lightning & impact sky flashes
 * - Live ground shader reactions (frost/snow creeping over grass, rain wetness, heat dryness)
 * - Global 3D tree & pixel-grass wind sway surge + lake/ocean wave chop
 * - Wide-field 3D volumetric weather particles & drifting storm mist veils sweeping across the
 *   entire 36m viewport around the player — smoothly ramping in and clearing naturally afterward!
 */

export type SkillWeatherEffectKind =
  | 'blizzard'
  | 'thunderstorm'
  | 'heatwave'
  | 'monsoon'
  | 'tempest'
  | 'dust_quake'
  | 'meteor_twilight'
  | 'solar_flare'
  | 'steel_glare'
  | 'psychic_warp'
  | 'toxic_miasma'
  | 'spectral_eclipse'
  | 'umbral_shroud'
  | 'fairy_aurora';

export interface SkillAtmosphereSnapshot3D {
  active: boolean;
  dominantKind: SkillWeatherEffectKind | null;
  /** Live Chinese weather banner override label when a major storm/micro-climate is active */
  labelZh: string | null;
  /** 0..1 overall storm strength */
  intensity: number;
  skyTintHex: number;
  skyTintStrength: number;
  fogTintHex: number;
  fogTintStrength: number;
  /** Multiplier on fog visibility distance (1.0 = normal, 0.28 = dense Blizzard whiteout!) */
  fogRangeMult: number;
  sunIntensityMult: number;
  hemiIntensityMult: number;
  lightTintHex: number;
  lightTintStrength: number;
  /** Instantaneous flash pulse (lightning strobe / meteor impact / solar flare) */
  skyFlashBoost: number;
  skyFlashHex: number;
  /** Additive surface weather shader boosts (clamped cleanly by caller) */
  snowCoverBoost: number;
  wetnessBoost: number;
  heatDryBoost: number;
  hailSpecksBoost: number;
  /** Additive wind sway boost for 3D trees & pixel grass (0..3.6) */
  windSwayBoost: number;
  /** Additive water wave chop boost (0..1) */
  waterChopBoost: number;
  /** Cloud cover & darkening boost for real sky dome shaders */
  cloudCoverBoost: number;
  cloudDarknessBoost: number;
  /** Dynamic ambient temperature shift in Celsius (e.g. -18°C during Blizzard!) */
  tempDeltaC: number;
}

export type SkillAtmosphereImpactTier = 'none' | 'micro' | 'regional' | 'cataclysm';

export interface SkillAtmosphereProfile3D {
  kind: SkillWeatherEffectKind;
  tier: Exclude<SkillAtmosphereImpactTier, 'none'>;
  strength: number;
  durMult: number;
  allowWeatherBanner: boolean;
  allowCloudCanopy: boolean;
  particleDensity: number;
  veilDensity: number;
  climateScale: number;
}

export interface TriggerSkillAtmosphereParams {
  skillId?: string;
  skillType: PokemonType18;
  rawPower?: number;
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirZ?: number;
  scaleBoost?: number;
}

export interface SkillAtmosphereController3D {
  group: THREE.Group;
  triggerFromSkill: (params: TriggerSkillAtmosphereParams) => SkillWeatherEffectKind | null;
  tick: (
    dt: number,
    nowSec: number,
    focusPos: { x: number; y: number; z: number },
  ) => SkillAtmosphereSnapshot3D;
  getSnapshot: () => SkillAtmosphereSnapshot3D;
  clearAll: () => void;
  dispose: () => void;
}

interface ActiveDisturbance {
  kind: SkillWeatherEffectKind;
  tier: Exclude<SkillAtmosphereImpactTier, 'none'>;
  age: number;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
  strength: number;
  allowWeatherBanner: boolean;
  allowCloudCanopy: boolean;
  particleDensity: number;
  veilDensity: number;
  climateScale: number;
  windDirX: number;
  windDirZ: number;
  seed: number;
}

interface EffectPreset {
  labelZh: string;
  attackSec: number;
  holdSec: number;
  releaseSec: number;
  skyTintHex: number;
  skyTintStrength: number;
  fogTintHex: number;
  fogTintStrength: number;
  fogRangeMult: number;
  sunIntensityMult: number;
  hemiIntensityMult: number;
  lightTintHex: number;
  lightTintStrength: number;
  snowCoverBoost: number;
  wetnessBoost: number;
  heatDryBoost: number;
  hailSpecksBoost: number;
  windSwayBoost: number;
  waterChopBoost: number;
  cloudCoverBoost: number;
  cloudDarknessBoost: number;
  tempDeltaC: number;
  particleColorHex: number;
  particleSize: number;
  particleFallSpeed: number;
  particleWindSpeed: number;
  veilHex: number;
  veilOpacity: number;
  hasCloudCanopy: boolean;
  cloudCanopyHex: number;
}

const EFFECT_PRESETS: Record<SkillWeatherEffectKind, EffectPreset> = {
  blizzard: {
    labelZh: '暴风雪肆虐',
    attackSec: 0.55,
    holdSec: 4.3,
    releaseSec: 2.8,
    skyTintHex: 0xbcd4e8,
    skyTintStrength: 0.88,
    fogTintHex: 0xcce0f0,
    fogTintStrength: 0.92,
    fogRangeMult: 0.28,
    sunIntensityMult: 0.44,
    hemiIntensityMult: 0.92,
    lightTintHex: 0xaad6ff,
    lightTintStrength: 0.65,
    snowCoverBoost: 0.92,
    wetnessBoost: 0.08,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.72,
    windSwayBoost: 2.85,
    waterChopBoost: 0.75,
    cloudCoverBoost: 0.92,
    cloudDarknessBoost: 0.45,
    tempDeltaC: -18,
    particleColorHex: 0xf4fbff,
    particleSize: 0.36,
    particleFallSpeed: 6.2,
    particleWindSpeed: 16.5,
    veilHex: 0xdcf0ff,
    veilOpacity: 0.28,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x8ea8c2,
  },
  thunderstorm: {
    labelZh: '雷暴强对流',
    attackSec: 0.22,
    holdSec: 2.8,
    releaseSec: 2.1,
    skyTintHex: 0x3b4963,
    skyTintStrength: 0.76,
    fogTintHex: 0x4c5d78,
    fogTintStrength: 0.72,
    fogRangeMult: 0.52,
    sunIntensityMult: 0.42,
    hemiIntensityMult: 0.68,
    lightTintHex: 0x8ca8d8,
    lightTintStrength: 0.52,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.55,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 2.1,
    waterChopBoost: 0.8,
    cloudCoverBoost: 0.95,
    cloudDarknessBoost: 0.88,
    tempDeltaC: -5,
    particleColorHex: 0x9ec8e8,
    particleSize: 0.22,
    particleFallSpeed: 19.5,
    particleWindSpeed: 8.0,
    veilHex: 0x62789a,
    veilOpacity: 0.11,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x526b8c,
  },
  heatwave: {
    labelZh: '烈焰热浪',
    attackSec: 0.35,
    holdSec: 3.1,
    releaseSec: 2.2,
    skyTintHex: 0xd8884c,
    skyTintStrength: 0.42,
    fogTintHex: 0xdca068,
    fogTintStrength: 0.48,
    fogRangeMult: 0.68,
    sunIntensityMult: 1.18,
    hemiIntensityMult: 1.05,
    lightTintHex: 0xffa452,
    lightTintStrength: 0.52,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.85,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.15,
    waterChopBoost: 0.15,
    cloudCoverBoost: 0.15,
    cloudDarknessBoost: 0.1,
    tempDeltaC: 11,
    particleColorHex: 0xff9a3c,
    particleSize: 0.25,
    particleFallSpeed: -3.2, // Rising incandescent embers & ash!
    particleWindSpeed: 4.8,
    veilHex: 0xffb874,
    veilOpacity: 0.14,
    hasCloudCanopy: false,
    cloudCanopyHex: 0x583c32,
  },
  monsoon: {
    labelZh: '骤雨海雾',
    attackSec: 0.3,
    holdSec: 2.9,
    releaseSec: 2.1,
    skyTintHex: 0x7398b8,
    skyTintStrength: 0.58,
    fogTintHex: 0x8eb2cc,
    fogTintStrength: 0.64,
    fogRangeMult: 0.56,
    sunIntensityMult: 0.66,
    hemiIntensityMult: 0.88,
    lightTintHex: 0x9cd2f5,
    lightTintStrength: 0.42,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.88,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.65,
    waterChopBoost: 0.92,
    cloudCoverBoost: 0.72,
    cloudDarknessBoost: 0.42,
    tempDeltaC: -4,
    particleColorHex: 0xb4e4ff,
    particleSize: 0.23,
    particleFallSpeed: 15.5,
    particleWindSpeed: 7.5,
    veilHex: 0xbce6ff,
    veilOpacity: 0.2,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x64809c,
  },
  tempest: {
    labelZh: '狂风骤起',
    attackSec: 0.3,
    holdSec: 3.8,
    releaseSec: 2.2,
    skyTintHex: 0x6f8b9c,
    skyTintStrength: 0.62,
    fogTintHex: 0x8ea8b6,
    fogTintStrength: 0.66,
    fogRangeMult: 0.5,
    sunIntensityMult: 0.64,
    hemiIntensityMult: 0.84,
    lightTintHex: 0xb0d0dc,
    lightTintStrength: 0.36,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.18,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 3.45,
    waterChopBoost: 0.96,
    cloudCoverBoost: 0.82,
    cloudDarknessBoost: 0.55,
    tempDeltaC: -6,
    particleColorHex: 0xdcf4ff,
    particleSize: 0.24,
    particleFallSpeed: 1.4,
    particleWindSpeed: 21.5,
    veilHex: 0xcce4ee,
    veilOpacity: 0.22,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x5c7282,
  },
  dust_quake: {
    labelZh: '地震扬尘',
    attackSec: 0.22,
    holdSec: 2.4,
    releaseSec: 2.2,
    skyTintHex: 0xbca07c,
    skyTintStrength: 0.44,
    fogTintHex: 0xc8ac84,
    fogTintStrength: 0.56,
    fogRangeMult: 0.56,
    sunIntensityMult: 0.82,
    hemiIntensityMult: 0.9,
    lightTintHex: 0xe6c492,
    lightTintStrength: 0.4,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.35,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.0,
    waterChopBoost: 0.48,
    cloudCoverBoost: 0.25,
    cloudDarknessBoost: 0.18,
    tempDeltaC: 2,
    particleColorHex: 0xd8be94,
    particleSize: 0.28,
    particleFallSpeed: -1.6,
    particleWindSpeed: 6.2,
    veilHex: 0xd4b688,
    veilOpacity: 0.11,
    hasCloudCanopy: false,
    cloudCanopyHex: 0x7e6b52,
  },
  meteor_twilight: {
    labelZh: '天火降临',
    attackSec: 0.28,
    holdSec: 3.0,
    releaseSec: 2.2,
    skyTintHex: 0x45223e,
    skyTintStrength: 0.72,
    fogTintHex: 0x7a3e38,
    fogTintStrength: 0.66,
    fogRangeMult: 0.55,
    sunIntensityMult: 0.52,
    hemiIntensityMult: 0.74,
    lightTintHex: 0xff7838,
    lightTintStrength: 0.65,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.65,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.85,
    waterChopBoost: 0.55,
    cloudCoverBoost: 0.75,
    cloudDarknessBoost: 0.72,
    tempDeltaC: 9,
    particleColorHex: 0xff8c38,
    particleSize: 0.28,
    particleFallSpeed: -2.4,
    particleWindSpeed: 7.4,
    veilHex: 0xd96838,
    veilOpacity: 0.12,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x6b3a4f,
  },
  solar_flare: {
    labelZh: '烈日聚光',
    attackSec: 0.25,
    holdSec: 2.1,
    releaseSec: 1.6,
    skyTintHex: 0xfff0b2,
    skyTintStrength: 0.46,
    fogTintHex: 0xffeeb8,
    fogTintStrength: 0.42,
    fogRangeMult: 0.92,
    sunIntensityMult: 1.42,
    hemiIntensityMult: 1.24,
    lightTintHex: 0xfff2a6,
    lightTintStrength: 0.55,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.75,
    hailSpecksBoost: 0.0,
    windSwayBoost: 0.7,
    waterChopBoost: 0.1,
    cloudCoverBoost: -0.35,
    cloudDarknessBoost: -0.35,
    tempDeltaC: 8,
    particleColorHex: 0xfff8b8,
    particleSize: 0.25,
    particleFallSpeed: -2.6,
    particleWindSpeed: 2.2,
    veilHex: 0xfff2b2,
    veilOpacity: 0.12,
    hasCloudCanopy: false,
    cloudCanopyHex: 0xfff0b8,
  },
  steel_glare: {
    labelZh: '高能光束电离',
    attackSec: 0.18,
    holdSec: 1.6,
    releaseSec: 1.3,
    skyTintHex: 0x8ec8ea,
    skyTintStrength: 0.34,
    fogTintHex: 0xa6daf5,
    fogTintStrength: 0.32,
    fogRangeMult: 0.84,
    sunIntensityMult: 1.15,
    hemiIntensityMult: 1.1,
    lightTintHex: 0xb8ebff,
    lightTintStrength: 0.48,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.25,
    waterChopBoost: 0.25,
    cloudCoverBoost: 0.1,
    cloudDarknessBoost: 0.05,
    tempDeltaC: 0,
    particleColorHex: 0xd4f4ff,
    particleSize: 0.22,
    particleFallSpeed: -1.4,
    particleWindSpeed: 8.5,
    veilHex: 0xb8ebff,
    veilOpacity: 0.1,
    hasCloudCanopy: false,
    cloudCanopyHex: 0x90b4cc,
  },
  psychic_warp: {
    labelZh: '念力场扭曲',
    attackSec: 0.28,
    holdSec: 2.2,
    releaseSec: 1.6,
    skyTintHex: 0x623698,
    skyTintStrength: 0.56,
    fogTintHex: 0x8654b8,
    fogTintStrength: 0.52,
    fogRangeMult: 0.66,
    sunIntensityMult: 0.68,
    hemiIntensityMult: 0.88,
    lightTintHex: 0xe28cff,
    lightTintStrength: 0.58,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 0.9,
    waterChopBoost: 0.25,
    cloudCoverBoost: 0.35,
    cloudDarknessBoost: 0.3,
    tempDeltaC: -2,
    particleColorHex: 0xf4a8ff,
    particleSize: 0.26,
    particleFallSpeed: -3.4, // Anti-gravity floating motes!
    particleWindSpeed: 1.8,
    veilHex: 0xd888ff,
    veilOpacity: 0.15,
    hasCloudCanopy: false,
    cloudCanopyHex: 0x48246e,
  },
  toxic_miasma: {
    labelZh: '剧毒瘴气弥漫',
    attackSec: 0.36,
    holdSec: 3.1,
    releaseSec: 2.2,
    skyTintHex: 0x5c3670,
    skyTintStrength: 0.48,
    fogTintHex: 0x734a82,
    fogTintStrength: 0.6,
    fogRangeMult: 0.56,
    sunIntensityMult: 0.72,
    hemiIntensityMult: 0.85,
    lightTintHex: 0xb8ff57,
    lightTintStrength: 0.32,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.25,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 0.75,
    waterChopBoost: 0.2,
    cloudCoverBoost: 0.52,
    cloudDarknessBoost: 0.45,
    tempDeltaC: 2,
    particleColorHex: 0xb8ff57,
    particleSize: 0.26,
    particleFallSpeed: -1.8, // Rising corrosive spores & toxic vapors!
    particleWindSpeed: 3.6,
    veilHex: 0x9b4dca,
    veilOpacity: 0.2,
    hasCloudCanopy: false,
    cloudCanopyHex: 0x4b245e,
  },
  spectral_eclipse: {
    labelZh: '异界鬼雾降临',
    attackSec: 0.34,
    holdSec: 2.8,
    releaseSec: 2.0,
    skyTintHex: 0x261a4a,
    skyTintStrength: 0.68,
    fogTintHex: 0x3f2e6e,
    fogTintStrength: 0.64,
    fogRangeMult: 0.54,
    sunIntensityMult: 0.48,
    hemiIntensityMult: 0.72,
    lightTintHex: 0x9980ff,
    lightTintStrength: 0.56,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.1,
    waterChopBoost: 0.3,
    cloudCoverBoost: 0.68,
    cloudDarknessBoost: 0.72,
    tempDeltaC: -7,
    particleColorHex: 0x80f8ff,
    particleSize: 0.25,
    particleFallSpeed: -2.9, // Eerie rising ghost-fire wisps!
    particleWindSpeed: 2.6,
    veilHex: 0x6246a8,
    veilOpacity: 0.12,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x4b3578,
  },
  umbral_shroud: {
    labelZh: '暗渊日蚀笼罩',
    attackSec: 0.24,
    holdSec: 2.5,
    releaseSec: 1.9,
    skyTintHex: 0x221226,
    skyTintStrength: 0.74,
    fogTintHex: 0x3b1b36,
    fogTintStrength: 0.62,
    fogRangeMult: 0.58,
    sunIntensityMult: 0.4,
    hemiIntensityMult: 0.62,
    lightTintHex: 0xe64980,
    lightTintStrength: 0.44,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 1.45,
    waterChopBoost: 0.42,
    cloudCoverBoost: 0.82,
    cloudDarknessBoost: 0.88,
    tempDeltaC: -4,
    particleColorHex: 0xc92a6a,
    particleSize: 0.24,
    particleFallSpeed: -2.2,
    particleWindSpeed: 5.5,
    veilHex: 0x4a1638,
    veilOpacity: 0.12,
    hasCloudCanopy: true,
    cloudCanopyHex: 0x42244d,
  },
  fairy_aurora: {
    labelZh: '妖精极光星雾',
    attackSec: 0.35,
    holdSec: 2.8,
    releaseSec: 2.0,
    skyTintHex: 0xffb3d9,
    skyTintStrength: 0.48,
    fogTintHex: 0xffd1e8,
    fogTintStrength: 0.46,
    fogRangeMult: 0.76,
    sunIntensityMult: 1.14,
    hemiIntensityMult: 1.18,
    lightTintHex: 0xffc8e8,
    lightTintStrength: 0.52,
    snowCoverBoost: 0.0,
    wetnessBoost: 0.0,
    heatDryBoost: 0.0,
    hailSpecksBoost: 0.0,
    windSwayBoost: 0.85,
    waterChopBoost: 0.15,
    cloudCoverBoost: 0.12,
    cloudDarknessBoost: -0.25,
    tempDeltaC: 1,
    particleColorHex: 0xfff3bf,
    particleSize: 0.26,
    particleFallSpeed: -2.5, // Floating shimmering starlight motes!
    particleWindSpeed: 2.4,
    veilHex: 0xffb8dc,
    veilOpacity: 0.16,
    hasCloudCanopy: false,
    cloudCanopyHex: 0xe6a8d0,
  },
};

const ZERO_WEATHER_IMPACT_SKILLS = new Set([
  'close_combat',
  'brick_break',
  'dynamic_punch',
  'mach_punch',
  'cross_chop',
  'rock_smash',
  'stone_edge',
  'rock_wrecker',
  'flash_cannon',
  'hyper_beam',
  'steel_beam',
  'aura_sphere',
  'focus_blast',
  'quick_attack',
  'tackle',
  'scratch',
  'bite',
  'crunch',
  'slash',
  'aerial_ace',
  'dragon_claw',
  'shadow_claw',
  'iron_tail',
  'bullet_punch',
  'razor_leaf',
  'vine_whip',
  'ember',
  'water_gun',
  'bubble',
  'thundershock',
  'spark',
  'powder_snow',
  'ice_shard',
  'rock_throw',
  'mud_shot',
  'poison_sting',
  'energy_ball',
  'fireball',
  'dragon_pulse',
  'swift_volley',
  'giga_drain',
  'brave_bird',
  'bug_buzz',
  'will_o_wisp',
  'thunder_wave',
  'heal_bell',
  'iron_defense',
  'protect_barrier',
  'swords_dance',
  'calm_mind',
  'synthesis',
  'aqua_ring',
  'reflect_screen',
  'sleep_powder',
  'helping_hand',
  'dragon_dance',
  'follow_me',
]);

/**
 * Classifies each Pokémon move into its authentic atmospheric / weather impact tier:
 * - `none` (`null`): pure physical/melee/focused attacks (Close Combat, Stone Edge, Flash Cannon, low-power moves)
 *   that do NOT alter global sky, fog, temperature, or weather!
 * - `micro`: focused elemental moves (Flamethrower, Ice Beam, Hydro Pump, Thunderbolt, Rock Slide, Psychic)
 *   creating ONLY a brief subtle ambient flash/shimmer without hijacking the weather or spawning rain/snow clouds!
 * - `regional`: localized micro-climate moves (Surf, Twister, Fire Spin, Whirlpool, Sand Tomb, Solar Beam)
 *   creating moderate mist, gusts, or embers over the battlefield.
 * - `cataclysm`: true meteorological / world-scale moves (Blizzard, Thunder, Hurricane, Draco Meteor, Earthquake,
 *   Magma Storm, Eruption, Sunny Day, Rain Dance) that genuinely transform sky, fog, temperature, and precipitation!
 */
export function resolveSkillAtmosphereProfile3D(
  skillId: string | undefined,
  skillType: PokemonType18,
  rawPower = 75,
): SkillAtmosphereProfile3D | null {
  const id = (skillId ?? '').toLowerCase();
  if (id && ZERO_WEATHER_IMPACT_SKILLS.has(id)) {
    return null;
  }

  // Tier 3 — Cataclysmic / Meteorological Weather Shifts
  if (id === 'blizzard' || id === 'sheer_cold' || id === 'glaciate' || id === 'hail' || id === 'snowscape') {
    return {
      kind: 'blizzard',
      tier: 'cataclysm',
      strength: 1.0,
      durMult: 1.0,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 1.0,
      veilDensity: 1.0,
      climateScale: 1.0,
    };
  }
  if (id === 'thunder' || id === 'rain_dance') {
    return {
      kind: 'thunderstorm',
      tier: 'cataclysm',
      strength: 1.0,
      durMult: 1.0,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.92,
      veilDensity: 0.85,
      climateScale: 1.0,
    };
  }
  if (id === 'hurricane' || id === 'aeroblast' || id === 'bleakwind_storm') {
    return {
      kind: 'tempest',
      tier: 'cataclysm',
      strength: 0.95,
      durMult: 1.0,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.95,
      veilDensity: 1.0,
      climateScale: 0.95,
    };
  }
  if (id === 'draco_meteor' || id === 'spacial_rend' || id === 'roar_of_time') {
    return {
      kind: 'meteor_twilight',
      tier: 'cataclysm',
      strength: 0.92,
      durMult: 1.0,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.85,
      veilDensity: 0.85,
      climateScale: 0.92,
    };
  }
  if (id === 'earthquake' || id === 'fissure' || id === 'precipice_blades' || id === 'sandstorm') {
    return {
      kind: 'dust_quake',
      tier: 'cataclysm',
      strength: 0.86,
      durMult: 0.95,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.85,
      veilDensity: 0.8,
      climateScale: 0.86,
    };
  }
  if (id === 'magma_storm' || id === 'eruption' || id === 'heat_wave') {
    return {
      kind: 'heatwave',
      tier: 'cataclysm',
      strength: 0.88,
      durMult: 0.95,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.85,
      veilDensity: 0.78,
      climateScale: 0.88,
    };
  }
  if (id === 'sunny_day') {
    return {
      kind: 'solar_flare',
      tier: 'cataclysm',
      strength: 0.95,
      durMult: 1.1,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.65,
      veilDensity: 0.55,
      climateScale: 0.95,
    };
  }
  if (id === 'origin_pulse') {
    return {
      kind: 'monsoon',
      tier: 'cataclysm',
      strength: 0.92,
      durMult: 1.0,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.92,
      veilDensity: 0.88,
      climateScale: 0.92,
    };
  }

  // Tier 2 — Regional Micro-Climate Disturbances (noticeable local mist/gust/heat, shorter & gentler)
  if (id === 'twister' || id === 'whirlwind' || id === 'tailwind') {
    return {
      kind: 'tempest',
      tier: 'regional',
      strength: 0.62,
      durMult: 0.72,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.52,
      veilDensity: 0.48,
      climateScale: 0.56,
    };
  }
  if (id === 'surf' || id === 'muddy_water') {
    return {
      kind: 'monsoon',
      tier: 'regional',
      strength: 0.54,
      durMult: 0.58,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.4,
      veilDensity: 0.38,
      climateScale: 0.46,
    };
  }
  if (id === 'whirlpool') {
    return {
      kind: 'monsoon',
      tier: 'regional',
      strength: 0.42,
      durMult: 0.62,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.28,
      veilDensity: 0.24,
      climateScale: 0.34,
    };
  }
  if (id === 'fire_blast' || id === 'overheat' || id === 'sacred_fire' || id === 'fire_spin') {
    return {
      kind: 'heatwave',
      tier: 'regional',
      strength: 0.52,
      durMult: 0.65,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.38,
      veilDensity: 0.3,
      climateScale: 0.42,
    };
  }
  if (id === 'sand_tomb' || id === 'earth_power') {
    return {
      kind: 'dust_quake',
      tier: 'regional',
      strength: 0.46,
      durMult: 0.64,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.36,
      veilDensity: 0.3,
      climateScale: 0.4,
    };
  }
  if (id === 'solar_beam') {
    return {
      kind: 'solar_flare',
      tier: 'regional',
      strength: 0.52,
      durMult: 0.55,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.32,
      veilDensity: 0.24,
      climateScale: 0.42,
    };
  }
  if (id === 'discharge') {
    return {
      kind: 'thunderstorm',
      tier: 'regional',
      strength: 0.42,
      durMult: 0.44,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.0,
      veilDensity: 0.0,
      climateScale: 0.28,
    };
  }

  // Tier 1 — Subtle Local Micro-Disturbance (NO weather banner, NO clouds, NO full-map storm!)
  if (id === 'flamethrower' || id === 'incinerate') {
    return {
      kind: 'heatwave',
      tier: 'micro',
      strength: 0.22,
      durMult: 0.36,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.14,
      veilDensity: 0.0,
      climateScale: 0.16,
    };
  }
  if (id === 'hydro_pump' || id === 'scald' || id === 'water_pulse') {
    return {
      kind: 'monsoon',
      tier: 'micro',
      strength: 0.22,
      durMult: 0.36,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.14,
      veilDensity: 0.0,
      climateScale: 0.16,
    };
  }
  if (id === 'ice_beam' || id === 'icicle_crash' || id === 'freeze_dry' || id === 'aurora_beam' || id === 'icy_wind') {
    return {
      kind: 'blizzard',
      tier: 'micro',
      strength: 0.22,
      durMult: 0.36,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.16,
      veilDensity: 0.0,
      climateScale: 0.16,
    };
  }
  if (id === 'thunderbolt' || id === 'zap_cannon' || id === 'volt_tackle') {
    // Crisp electric sky-glint ONLY — zero rain particles, zero dark thunderclouds!
    return {
      kind: 'thunderstorm',
      tier: 'micro',
      strength: 0.22,
      durMult: 0.26,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.0,
      veilDensity: 0.0,
      climateScale: 0.12,
    };
  }
  if (id === 'rock_slide') {
    return {
      kind: 'dust_quake',
      tier: 'micro',
      strength: 0.28,
      durMult: 0.4,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.22,
      veilDensity: 0.0,
      climateScale: 0.2,
    };
  }
  if (id === 'psychic' || id === 'psychic_nova' || id === 'psystrike' || id === 'future_sight') {
    return {
      kind: 'psychic_warp',
      tier: 'micro',
      strength: 0.28,
      durMult: 0.42,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.2,
      veilDensity: 0.0,
      climateScale: 0.24,
    };
  }
  if (id === 'sludge_wave' || id === 'gunk_shot' || id === 'belch' || id === 'malignant_chain') {
    return {
      kind: 'toxic_miasma',
      tier: 'regional',
      strength: 0.56,
      durMult: 0.68,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.48,
      veilDensity: 0.42,
      climateScale: 0.5,
    };
  }
  if (id === 'sludge_bomb' || id === 'venoshock' || id === 'poison_jab') {
    return {
      kind: 'toxic_miasma',
      tier: 'micro',
      strength: 0.26,
      durMult: 0.4,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.2,
      veilDensity: 0.0,
      climateScale: 0.22,
    };
  }
  if (id === 'shadow_force' || id === 'astral_barrage' || id === 'poltergeist' || id === 'moongeist_beam' || id === 'phantom_force') {
    return {
      kind: 'spectral_eclipse',
      tier: 'regional',
      strength: 0.62,
      durMult: 0.66,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.52,
      veilDensity: 0.45,
      climateScale: 0.55,
    };
  }
  if (id === 'shadow_star' || id === 'shadow_ball' || id === 'hex' || id === 'ominous_wind') {
    return {
      kind: 'spectral_eclipse',
      tier: 'micro',
      strength: 0.3,
      durMult: 0.42,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.24,
      veilDensity: 0.0,
      climateScale: 0.26,
    };
  }
  if (id === 'night_daze' || id === 'hyperspace_fury' || id === 'fiery_wrath' || id === 'dark_void') {
    return {
      kind: 'umbral_shroud',
      tier: 'regional',
      strength: 0.6,
      durMult: 0.64,
      allowWeatherBanner: true,
      allowCloudCanopy: true,
      particleDensity: 0.48,
      veilDensity: 0.44,
      climateScale: 0.54,
    };
  }
  if (id === 'dark_pulse' || id === 'dark_ruin' || id === 'foul_play' || id === 'wicked_blow') {
    return {
      kind: 'umbral_shroud',
      tier: 'micro',
      strength: 0.3,
      durMult: 0.42,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.22,
      veilDensity: 0.0,
      climateScale: 0.25,
    };
  }
  if (id === 'light_of_ruin' || id === 'fleur_cannon' || id === 'misty_explosion' || id === 'springtide_storm' || id === 'sparkly_swirl') {
    return {
      kind: 'fairy_aurora',
      tier: 'regional',
      strength: 0.58,
      durMult: 0.66,
      allowWeatherBanner: true,
      allowCloudCanopy: false,
      particleDensity: 0.5,
      veilDensity: 0.4,
      climateScale: 0.52,
    };
  }
  if (id === 'moonblast' || id === 'dazzling_gleam' || id === 'play_rough') {
    return {
      kind: 'fairy_aurora',
      tier: 'micro',
      strength: 0.3,
      durMult: 0.42,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.24,
      veilDensity: 0.0,
      climateScale: 0.26,
    };
  }
  if (id === 'frenzy_plant' || id === 'leaf_storm' || id === 'chloroblast' || id === 'petal_dance') {
    return {
      kind: 'tempest',
      tier: 'micro',
      strength: 0.3,
      durMult: 0.42,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.24,
      veilDensity: 0.0,
      climateScale: 0.22,
    };
  }
  if (id === 'giga_impact' || id === 'boomburst' || id === 'explosion' || id === 'self_destruct') {
    return {
      kind: 'dust_quake',
      tier: 'regional',
      strength: 0.48,
      durMult: 0.55,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.42,
      veilDensity: 0.26,
      climateScale: 0.38,
    };
  }
  if (id === 'behemoth_blade' || id === 'sunsteel_strike' || id === 'doom_desire' || id === 'gigaton_hammer') {
    return {
      kind: 'steel_glare',
      tier: 'micro',
      strength: 0.3,
      durMult: 0.4,
      allowWeatherBanner: false,
      allowCloudCanopy: false,
      particleDensity: 0.22,
      veilDensity: 0.0,
      climateScale: 0.24,
    };
  }

  // Fallback for unmapped national moves: ONLY high-power (rawPower >= 100) elemental moves stir the weather!
  if (rawPower < 100) return null;
  const fallbackKind: SkillWeatherEffectKind | null =
    skillType === 'ice'
      ? 'blizzard'
      : skillType === 'electric'
        ? 'thunderstorm'
        : skillType === 'fire'
          ? 'heatwave'
          : skillType === 'water'
            ? 'monsoon'
            : skillType === 'flying'
              ? 'tempest'
              : skillType === 'ground'
                ? 'dust_quake'
                : skillType === 'dragon'
                  ? 'meteor_twilight'
                  : skillType === 'poison'
                    ? 'toxic_miasma'
                    : skillType === 'ghost'
                      ? 'spectral_eclipse'
                      : skillType === 'dark'
                        ? 'umbral_shroud'
                        : skillType === 'fairy'
                          ? 'fairy_aurora'
                          : skillType === 'steel'
                            ? 'steel_glare'
                            : null;
  if (!fallbackKind) return null;
  const highScale = rawPower >= 120 ? 0.56 : 0.3;
  return {
    kind: fallbackKind,
    tier: rawPower >= 120 ? 'regional' : 'micro',
    strength: highScale,
    durMult: rawPower >= 120 ? 0.6 : 0.36,
    allowWeatherBanner: rawPower >= 120,
    allowCloudCanopy: false,
    particleDensity: fallbackKind === 'thunderstorm' ? 0.0 : highScale * 0.65,
    veilDensity: rawPower >= 120 ? 0.35 : 0.0,
    climateScale: highScale * 0.78,
  };
}

/** Maps any Pokémon skill to its authentic atmospheric weather/micro-climate reaction (`null` if zero weather impact). */
export function resolveSkillWeatherEffectKind3D(
  skillId: string | undefined,
  skillType: PokemonType18,
  rawPower = 75,
): SkillWeatherEffectKind | null {
  return resolveSkillAtmosphereProfile3D(skillId, skillType, rawPower)?.kind ?? null;
}

const SQUALL_VEIL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SQUALL_VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
uniform float uSlant;

varying vec2 vUv;

void main() {
  // Crisp pixel-art diagonal wind/snow/rain squall curtain!
  vec2 qUv = vec2(floor(vUv.x * 52.0) / 52.0, floor(vUv.y * 28.0) / 28.0);
  float s1 = sin((qUv.x * 9.0 + qUv.y * uSlant) * 3.14159 - uTime * 7.5);
  float s2 = sin((qUv.x * 17.0 + qUv.y * (uSlant * 1.45)) * 3.14159 - uTime * 12.0 + 1.7);
  float band = smoothstep(0.05, 0.78, s1 * 0.58 + s2 * 0.42);
  float edgeX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
  float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
  float alpha = band * edgeX * edgeY * uOpacity;
  if (alpha < 0.025) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;

export const SKILL_CLOUD_CANOPY_MIN_ALTITUDE_M = 36;
export const SKILL_CLOUD_CANOPY_MIN_RING_RADIUS_M = 28;
export const SKILL_CLOUD_CANOPY_MAX_OPACITY = 0.32;

const DEFAULT_SNAPSHOT: SkillAtmosphereSnapshot3D = {
  active: false,
  dominantKind: null,
  labelZh: null,
  intensity: 0,
  skyTintHex: 0xffffff,
  skyTintStrength: 0,
  fogTintHex: 0xffffff,
  fogTintStrength: 0,
  fogRangeMult: 1.0,
  sunIntensityMult: 1.0,
  hemiIntensityMult: 1.0,
  lightTintHex: 0xffffff,
  lightTintStrength: 0,
  skyFlashBoost: 0,
  skyFlashHex: 0xffffff,
  snowCoverBoost: 0,
  wetnessBoost: 0,
  heatDryBoost: 0,
  hailSpecksBoost: 0,
  windSwayBoost: 0,
  waterChopBoost: 0,
  cloudCoverBoost: 0,
  cloudDarknessBoost: 0,
  tempDeltaC: 0,
};

export function createSkillAtmosphereController3D(root: THREE.Object3D): SkillAtmosphereController3D {
  const hasDom = typeof document !== 'undefined';
  const group = new THREE.Group();
  group.name = 'Skill_Atmosphere_Weather_3D';
  group.userData.noGround = true;
  tagSceneCategory3D(group, 'vfx');
  root.add(group);

  // 1. Wide-field 3D volumetric precipitation / embers / dust volume (520 crisp pixel flakes/motes sweeping across 38m!)
  const PARTICLE_COUNT = 520;
  const VOL_HALF_XZ = 19.0;
  const VOL_HEIGHT = 17.0;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pSeeds = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * VOL_HALF_XZ * 2;
    pPos[i * 3 + 1] = Math.random() * VOL_HEIGHT;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * VOL_HALF_XZ * 2;
    pSeeds[i] = Math.random() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xf4fbff,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const pPoints = new THREE.Points(pGeo, pMat);
  pPoints.name = 'SkillWeather_VolumeParticles';
  pPoints.frustumCulled = false;
  pPoints.visible = false;
  pPoints.userData.noGround = true;
  pPoints.userData.pixelStyleAlwaysNative = true;
  group.add(pPoints);

  // 2. Drifting layered squall mist / snowstorm / wind-gust curtains around the battlefield!
  const VEIL_COUNT = 5;
  const veilGeo = new THREE.PlaneGeometry(24, 9.5);
  const veilMat: THREE.Material = hasDom
    ? new THREE.ShaderMaterial({
        vertexShader: SQUALL_VEIL_VERT,
        fragmentShader: SQUALL_VEIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uColor: { value: new THREE.Color(0xdcf0ff) },
          uSlant: { value: 4.5 },
        },
      })
    : new THREE.MeshBasicMaterial({
        color: 0xdcf0ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

  const veils: { mesh: THREE.Mesh; offsetZ: number; offsetX: number; rotY: number; phase: number }[] = [];
  for (let i = 0; i < VEIL_COUNT; i++) {
    const m = new THREE.Mesh(veilGeo, veilMat);
    m.visible = false;
    m.frustumCulled = false;
    m.userData.noGround = true;
    m.userData.pixelStyleAlwaysNative = true;
    group.add(m);
    veils.push({
      mesh: m,
      offsetX: ((i % 3) - 1) * 7.5,
      offsetZ: (i - 2) * 5.8,
      rotY: ((i % 2 === 0 ? 1 : -1) * 0.28) + (i - 2) * 0.14,
      phase: i * 1.4,
    });
  }

  // 3. High-altitude distant perimeter storm-cloud wisps (strictly high >= 36m & offset ring >= 28m
  //    with airy translucent rim-glow so dark clouds NEVER form a low opaque blanket blocking the ground!)
  const cloudGeo = new THREE.DodecahedronGeometry(2.4, 1);
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0x647a92,
    emissive: 0x2b3e58,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    flatShading: true,
  });
  const cloudPuffs: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.35;
    const r = SKILL_CLOUD_CANOPY_MIN_RING_RADIUS_M + 2.5 + (i % 3) * 4.6;
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.name = `SkillWeather_HighCloudRim_${i}`;
    m.visible = false;
    m.frustumCulled = false;
    m.userData.noGround = true;
    m.userData.isHighCloudRim = true;
    m.userData.pixelStyleAlwaysNative = true;
    group.add(m);
    cloudPuffs.push({
      mesh: m,
      ox: Math.cos(ang) * r,
      oy: SKILL_CLOUD_CANOPY_MIN_ALTITUDE_M + (i % 3) * 2.8,
      oz: Math.sin(ang) * r,
      sx: 1.35 + (i % 3) * 0.28,
      sy: 0.24 + (i % 2) * 0.08,
      sz: 1.25 + ((i + 1) % 3) * 0.24,
    });
  }

  const disturbances: ActiveDisturbance[] = [];
  let snapshot: SkillAtmosphereSnapshot3D = { ...DEFAULT_SNAPSHOT };

  const triggerFromSkill: SkillAtmosphereController3D['triggerFromSkill'] = (params) => {
    const profile = resolveSkillAtmosphereProfile3D(params.skillId, params.skillType, params.rawPower ?? 75);
    if (!profile) return null;

    const kind = profile.kind;
    const preset = EFFECT_PRESETS[kind];
    const scaleBoost = Math.max(0.65, Math.min(2.2, params.scaleBoost ?? 1.0));
    const boostFactor = profile.tier === 'cataclysm' ? 0.86 + scaleBoost * 0.2 : 0.85 + scaleBoost * 0.14;
    const strength = Math.min(1.15, profile.strength * boostFactor);
    const durMult = profile.durMult;

    let wx = params.dirX ?? 0.85;
    let wz = params.dirZ ?? 0.52;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.01) {
      wx /= wl;
      wz /= wl;
    } else {
      wx = 0.85;
      wz = 0.52;
    }

    // Refresh existing disturbance of the same kind without downgrading an active stronger storm
    const existing = disturbances.find((d) => d.kind === kind);
    if (existing) {
      existing.age = Math.min(existing.age, existing.attackSec);
      existing.holdSec = Math.max(existing.holdSec, preset.holdSec * durMult);
      if (strength >= existing.strength) {
        existing.tier = profile.tier;
        existing.strength = strength;
        existing.allowWeatherBanner = profile.allowWeatherBanner;
        existing.allowCloudCanopy = profile.allowCloudCanopy;
        existing.particleDensity = profile.particleDensity;
        existing.veilDensity = profile.veilDensity;
        existing.climateScale = profile.climateScale;
      }
      existing.windDirX = wx;
      existing.windDirZ = wz;
    } else {
      disturbances.push({
        kind,
        tier: profile.tier,
        age: 0,
        attackSec: preset.attackSec * (profile.tier === 'micro' ? 0.72 : 1.0),
        holdSec: preset.holdSec * durMult,
        releaseSec: preset.releaseSec * durMult,
        strength,
        allowWeatherBanner: profile.allowWeatherBanner,
        allowCloudCanopy: profile.allowCloudCanopy,
        particleDensity: profile.particleDensity,
        veilDensity: profile.veilDensity,
        climateScale: profile.climateScale,
        windDirX: wx,
        windDirZ: wz,
        seed: Math.random() * 100,
      });
      if (disturbances.length > 4) disturbances.shift();
    }
    return kind;
  };

  const evalEnvelope = (d: ActiveDisturbance): number => {
    if (d.age < d.attackSec) {
      const t = d.age / Math.max(0.05, d.attackSec);
      return t * t * (3 - 2 * t);
    }
    if (d.age < d.attackSec + d.holdSec) return 1.0;
    const rel = (d.age - d.attackSec - d.holdSec) / Math.max(0.08, d.releaseSec);
    if (rel >= 1) return 0;
    const u = 1 - rel;
    return u * u * (3 - 2 * u);
  };

  const tick: SkillAtmosphereController3D['tick'] = (dt, nowSec, focusPos) => {
    const safeDt = Math.max(0, Math.min(0.08, dt));

    let dom: ActiveDisturbance | null = null;
    let domWeight = 0;
    let maxSnow = 0;
    let maxWet = 0;
    let maxHeat = 0;
    let maxHail = 0;
    let maxWind = 0;
    let maxChop = 0;
    let maxCloudCover = 0;
    let maxCloudDark = 0;
    let tempShift = 0;
    let flashBoost = 0;
    let flashHex = 0xffffff;

    for (let i = disturbances.length - 1; i >= 0; i--) {
      const d = disturbances[i];
      d.age += safeDt;
      const total = d.attackSec + d.holdSec + d.releaseSec;
      if (d.age >= total) {
        disturbances.splice(i, 1);
        continue;
      }
      const env = evalEnvelope(d);
      const w = Math.min(1, env * d.strength);
      const cw = Math.min(1, env * d.climateScale);
      const pr = EFFECT_PRESETS[d.kind];

      if (w > domWeight) {
        domWeight = w;
        dom = d;
      }
      maxSnow = Math.max(maxSnow, pr.snowCoverBoost * cw);
      maxWet = Math.max(maxWet, pr.wetnessBoost * cw);
      maxHeat = Math.max(maxHeat, pr.heatDryBoost * cw);
      maxHail = Math.max(maxHail, pr.hailSpecksBoost * cw);
      maxWind = Math.max(maxWind, pr.windSwayBoost * cw);
      maxChop = Math.max(maxChop, pr.waterChopBoost * cw);
      maxCloudCover += pr.cloudCoverBoost * (d.allowCloudCanopy ? cw : cw * 0.22);
      maxCloudDark += pr.cloudDarknessBoost * (d.allowCloudCanopy ? cw : cw * 0.2);
      tempShift += pr.tempDeltaC * cw;

      // Authentic sky/lightning exposure strobes!
      if (d.kind === 'thunderstorm' && d.age < 1.25) {
        const pulse = Math.pow(Math.max(0, Math.sin(d.age * 28 + d.seed)), 6);
        const flashMult = d.tier === 'cataclysm' ? 1.15 : 0.78;
        if (pulse * Math.max(w, env * 0.48) * flashMult > flashBoost) {
          flashBoost = pulse * Math.max(w, env * 0.48) * flashMult;
          flashHex = 0xe8f6ff;
        }
      } else if (d.kind === 'meteor_twilight' && d.age > 0.35 && d.age < 2.2) {
        const pulse = Math.pow(Math.max(0, Math.sin(d.age * 11.5 + d.seed)), 8);
        if (pulse * w * 0.85 > flashBoost) {
          flashBoost = pulse * w * 0.85;
          flashHex = 0xff9b48;
        }
      } else if (d.kind === 'solar_flare' && d.age < 1.5) {
        const pulse = Math.sin(Math.min(1, d.age / 1.5) * Math.PI) * 0.65 * w;
        if (pulse > flashBoost) {
          flashBoost = pulse;
          flashHex = 0xfff4ba;
        }
      } else if (d.kind === 'steel_glare' && d.age > 0.25 && d.age < 1.1) {
        const pulse = Math.sin(((d.age - 0.25) / 0.85) * Math.PI) * 0.55 * w;
        if (pulse > flashBoost) {
          flashBoost = pulse;
          flashHex = 0xb8eeff;
        }
      } else if (d.kind === 'heatwave' && d.age < 0.48) {
        const pulse = Math.sin((d.age / 0.48) * Math.PI) * 0.52 * w;
        if (pulse > flashBoost) {
          flashBoost = pulse;
          flashHex = 0xffaa52;
        }
      } else if (d.kind === 'blizzard' && d.age < 0.38) {
        const pulse = Math.sin((d.age / 0.38) * Math.PI) * 0.40 * w;
        if (pulse > flashBoost) {
          flashBoost = pulse;
          flashHex = 0xd2f4ff;
        }
      }
    }

    if (!dom || domWeight < 0.01) {
      snapshot = { ...DEFAULT_SNAPSHOT };
      pPoints.visible = false;
      for (const v of veils) v.mesh.visible = false;
      for (const c of cloudPuffs) c.mesh.visible = false;
      return snapshot;
    }

    const pr = EFFECT_PRESETS[dom.kind];
    const domEnv = evalEnvelope(dom);
    const clampedW = Math.max(0, Math.min(1, domWeight));
    const climateW = Math.max(0, Math.min(1, domEnv * dom.climateScale));
    snapshot = {
      active: true,
      dominantKind: dom.kind,
      labelZh: dom.allowWeatherBanner && clampedW >= 0.24 ? pr.labelZh : null,
      intensity: clampedW,
      skyTintHex: pr.skyTintHex,
      skyTintStrength: Math.min(0.92, pr.skyTintStrength * climateW),
      fogTintHex: pr.fogTintHex,
      fogTintStrength: Math.min(0.94, pr.fogTintStrength * climateW),
      fogRangeMult: 1 + (pr.fogRangeMult - 1) * climateW,
      sunIntensityMult: 1 + (pr.sunIntensityMult - 1) * climateW,
      hemiIntensityMult: 1 + (pr.hemiIntensityMult - 1) * climateW,
      lightTintHex: pr.lightTintHex,
      lightTintStrength: Math.min(0.85, pr.lightTintStrength * climateW),
      skyFlashBoost: flashBoost,
      skyFlashHex: flashHex,
      snowCoverBoost: Math.min(0.95, maxSnow),
      wetnessBoost: Math.min(0.95, maxWet),
      heatDryBoost: Math.min(0.92, maxHeat),
      hailSpecksBoost: Math.min(0.85, maxHail),
      windSwayBoost: Math.min(3.8, maxWind),
      waterChopBoost: Math.min(1.0, maxChop),
      cloudCoverBoost: Math.max(-0.5, Math.min(1.0, maxCloudCover)),
      cloudDarknessBoost: Math.max(-0.5, Math.min(1.0, maxCloudDark)),
      tempDeltaC: Math.round(Math.max(-24, Math.min(18, tempShift))),
    };

    // Advance wide-field 3D volumetric weather particles centered around focusPos (scaled cleanly by move tier)!
    const activeParticleCount = Math.round(PARTICLE_COUNT * Math.max(0, Math.min(1, dom.particleDensity)));
    pGeo.setDrawRange(0, activeParticleCount);
    pPoints.visible = activeParticleCount > 0 && clampedW > 0.04;
    if (pPoints.visible) {
      pPoints.position.set(focusPos.x, focusPos.y - 1.5, focusPos.z);
      pMat.color.setHex(pr.particleColorHex);
      pMat.size = pr.particleSize * (0.82 + climateW * 0.38);
      pMat.opacity = Math.min(0.92, (0.35 + climateW * 0.65) * domEnv * (dom.kind === 'blizzard' ? 0.94 : 0.78));

      const vx = dom.windDirX * pr.particleWindSpeed;
      const vz = dom.windDirZ * pr.particleWindSpeed;
      const vy = -pr.particleFallSpeed;
      const spanXZ = VOL_HALF_XZ * 2;
      for (let i = 0; i < activeParticleCount; i++) {
        const k = i * 3;
        const swirl = Math.sin(nowSec * 3.2 + pSeeds[i]) * (dom.kind === 'blizzard' || dom.kind === 'tempest' ? 2.4 : 0.8);
        let x = pPos[k] + (vx + swirl) * safeDt;
        let y = pPos[k + 1] + vy * safeDt;
        let z = pPos[k + 2] + (vz + Math.cos(nowSec * 2.8 + pSeeds[i]) * 1.4) * safeDt;

        if (x > VOL_HALF_XZ) x -= spanXZ;
        else if (x < -VOL_HALF_XZ) x += spanXZ;
        if (z > VOL_HALF_XZ) z -= spanXZ;
        else if (z < -VOL_HALF_XZ) z += spanXZ;
        if (y < 0) y += VOL_HEIGHT;
        else if (y > VOL_HEIGHT) y -= VOL_HEIGHT;

        pPos[k] = x;
        pPos[k + 1] = y;
        pPos[k + 2] = z;
      }
      (pGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Advance wide-field drifting squall mist / wind-snow curtains (strictly gated by tier `veilDensity`)!
    const veilAlpha = pr.veilOpacity * domEnv * dom.veilDensity;
    if (veilMat instanceof THREE.ShaderMaterial) {
      veilMat.uniforms.uTime.value = nowSec;
      veilMat.uniforms.uOpacity.value = veilAlpha;
      veilMat.uniforms.uColor.value.setHex(pr.veilHex);
      veilMat.uniforms.uSlant.value = dom.kind === 'blizzard' ? 5.8 : dom.kind === 'tempest' ? 1.8 : 3.6;
    } else {
      (veilMat as THREE.MeshBasicMaterial).color.setHex(pr.veilHex);
      (veilMat as THREE.MeshBasicMaterial).opacity = veilAlpha * 0.7;
    }
    const windYaw = Math.atan2(dom.windDirX, dom.windDirZ);
    for (const v of veils) {
      v.mesh.visible = veilAlpha > 0.015;
      if (!v.mesh.visible) continue;
      const drift = Math.sin(nowSec * 1.4 + v.phase) * 3.2;
      v.mesh.position.set(
        focusPos.x + v.offsetX + dom.windDirX * drift,
        focusPos.y + 3.8 + Math.sin(nowSec * 1.9 + v.phase) * 0.65,
        focusPos.z + v.offsetZ + dom.windDirZ * drift,
      );
      v.mesh.rotation.set(0, windYaw + v.rotY, 0);
    }

    // Advance high-altitude rim-lit storm wisps ONLY for true meteorological moves (`dom.allowCloudCanopy`)!
    // Kept strictly high & wide-offset with airy translucent opacity so ground visibility stays 100% unobstructed.
    const showClouds = pr.hasCloudCanopy && dom.allowCloudCanopy && climateW > 0.08;
    cloudMat.color.setHex(pr.cloudCanopyHex);
    cloudMat.emissive.setHex(flashBoost > 0.12 ? flashHex : pr.lightTintHex);
    cloudMat.emissiveIntensity = flashBoost > 0.12 ? 0.55 + flashBoost * 1.15 : 0.34;
    cloudMat.opacity = showClouds ? Math.min(SKILL_CLOUD_CANOPY_MAX_OPACITY, climateW * 0.3) : 0;
    for (let i = 0; i < cloudPuffs.length; i++) {
      const cp = cloudPuffs[i];
      cp.mesh.visible = showClouds;
      if (!showClouds) continue;
      const driftX = Math.sin(nowSec * 0.65 + i * 1.1) * 1.5;
      const driftZ = Math.cos(nowSec * 0.55 + i * 1.3) * 1.5;
      cp.mesh.position.set(focusPos.x + cp.ox + driftX, focusPos.y + cp.oy, focusPos.z + cp.oz + driftZ);
      const puffSc = 0.72 + climateW * 0.32;
      cp.mesh.scale.set(cp.sx * puffSc, cp.sy * puffSc, cp.sz * puffSc);
      cp.mesh.rotation.y = nowSec * 0.15 + i;
    }

    return snapshot;
  };

  const clearAll = () => {
    disturbances.length = 0;
    snapshot = { ...DEFAULT_SNAPSHOT };
    pPoints.visible = false;
    for (const v of veils) v.mesh.visible = false;
    for (const c of cloudPuffs) c.mesh.visible = false;
  };

  const dispose = () => {
    clearAll();
    root.remove(group);
    pGeo.dispose();
    pMat.dispose();
    veilGeo.dispose();
    veilMat.dispose();
    cloudGeo.dispose();
    cloudMat.dispose();
  };

  return {
    group,
    triggerFromSkill,
    tick,
    getSnapshot: () => snapshot,
    clearAll,
    dispose,
  };
}
