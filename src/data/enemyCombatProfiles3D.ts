import type { PokemonElement, SpeciesId } from '../types/pet';
import { SPECIES_CATALOG } from './catalog';
import {
  SURVIVOR_SKILLS,
  getPokemonCombatRole,
  type PokemonType18,
  type SurvivorSkillId,
  type SurvivorSkillMeta,
} from './survivorsTactics';

/** Multi-frame projectile sprite keys in SkillVfxAtlas (explicitly excludes generic red enemyOrb!) */
export type EnemyProjSpriteKey =
  | 'fireball'
  | 'waterWave'
  | 'razorLeaf'
  | 'shadowStar'
  | 'dragonPulse'
  | 'swiftStar'
  | 'iceCrystal'
  | 'rockBoulder'
  | 'fightingFist'
  | 'poisonGlob'
  | 'fairyHeart'
  | 'psychicRing'
  | 'electricOrb'
  | 'windCrescent'
  | 'steelGear'
  | 'bugPulse'
  | 'auraSphere';

export type EnemyDecalKey =
  | 'waterWaveDecal'
  | 'electricRingDecal'
  | 'fireBlastDecal'
  | 'arcaneRingDecal'
  | 'iceFrostDecal'
  | 'groundCraterDecal'
  | 'poisonPoolDecal';

export type EnemyParticleKey =
  | 'emberPuff'
  | 'waterDrop'
  | 'leafPetal'
  | 'electricSpark'
  | 'shadowWisp'
  | 'iceShard'
  | 'heartSpark'
  | 'starGlint';

export type EnemyTelegraphKind =
  | 'thunderbolt'
  | 'crag_slam'
  | 'ice_burst'
  | 'fire_meteor'
  | 'psychic_nova'
  | 'draco_meteor';

export type EnemyLungeStyle = 'tackle' | 'claw' | 'flame' | 'volt' | 'dragon' | 'slam' | 'aerial';

export type EnemyAttackStyle = 'lunge' | 'barrage' | 'lob' | 'telegraph';

export interface EnemyCombatProfile3D {
  archetype:
    | 'striker_lunge'
    | 'heavy_ram'
    | 'ranged_barrage'
    | 'lob_artillery'
    | 'telegraph_caster'
    | 'hybrid_skirmisher';
  primaryStyle: EnemyAttackStyle;
  secondaryStyle?: EnemyAttackStyle;
  /** Probability [0..1] of preferring primaryStyle when both styles are in range */
  primaryWeight: number;
  /** Preferred engagement range for ranged/caster attacks */
  attackRange: number;
  /** Max distance at which a lunge/tackle charge can be initiated */
  lungeRange: number;
  lungeStyle: EnemyLungeStyle;
  lungeSpeedMult: number;
  lungeWindupSec: number;
  lungeDashSec: number;
  lungeDmgMult: number;
  /** Signature projectile sprite key in SkillVfxAtlas (never enemyOrb!) */
  projFramesKey: EnemyProjSpriteKey;
  projSkillId: SurvivorSkillId;
  projColorHex: number;
  projSpeed: number;
  projScale: number;
  projSpiralRate?: number;
  projGravity?: number;
  baseShots: number;
  spreadRad: number;
  telegraphKind?: EnemyTelegraphKind;
  telegraphRadius?: number;
  telegraphDelaySec?: number;
  decalKey: EnemyDecalKey;
  particleKey: EnemyParticleKey;
  cadenceMult: number;
}

const ICE_SPECIES = new Set<string>([
  'lapras', 'shellder', 'seel', 'jynx', 'articuno', 'swinub', 'sneasel', 'delibird',
  'spheal', 'snorunt', 'regice', 'snover', 'glaceon', 'vanillite', 'cubchoo',
  'cryogonal', 'amaura', 'bergmite', 'snom', 'eiscue', 'cetoddle', 'frigibax', 'chienpao',
]);

const ROCK_GROUND_SPECIES = new Set<string>([
  'geodude', 'onix', 'rhyhorn', 'sandshrew', 'diglett', 'cubone', 'omanyte', 'kabuto',
  'bonsly', 'wooper', 'phanpy', 'larvitar', 'nosepass', 'trapinch', 'relicanth',
  'regirock', 'shieldon', 'hippopotas', 'roggenrola', 'drilbur', 'tirtouga', 'tyrunt',
  'mudbray', 'sandygast', 'rolycoly', 'nacli', 'klawf', 'tinglu', 'clodsire',
]);

const STEEL_SPECIES = new Set<string>([
  'magnemite', 'skarmory', 'aron', 'beldum', 'registeel', 'bronzor', 'klink',
  'ferroseed', 'honedge', 'stakataka', 'duraludon', 'tinkatink', 'orthworm',
]);

const POISON_SPECIES = new Set<string>([
  'ekans', 'nidoranf', 'nidoran', 'oddish', 'bellsprout', 'grimer', 'koffing',
  'gulpin', 'stunky', 'trubbish', 'mareanie', 'salandit', 'toxel', 'poipole',
]);

const FIGHTING_SPECIES = new Set<string>([
  'machop', 'mankey', 'hitmonlee', 'hitmonchan', 'makuhita', 'meditite', 'riolu',
  'croagunk', 'timburr', 'scraggy', 'mienfoo', 'pancham', 'hawlucha', 'stufful',
  'kubfu', 'flamigo',
]);

const FLYING_SWOOP_SPECIES = new Set<string>([
  'pidgey', 'spearow', 'zubat', 'farfetchd', 'doduo', 'aerodactyl', 'hoothoot',
  'taillow', 'wingull', 'swablu', 'starly', 'pidove', 'fletchling', 'pikipek',
  'rookidee', 'wattrel', 'zapdos', 'moltres',
]);

const BUG_CLAW_SPECIES = new Set<string>([
  'scyther', 'pinsir', 'heracross', 'nincada', 'wimpod', 'nymble',
]);

const BUG_RANGED_SPECIES = new Set<string>([
  'caterpie', 'weedle', 'paras', 'venonat', 'ledyba', 'spinarak', 'pineco',
  'shuckle', 'wurmple', 'kricketot', 'joltik', 'larvesta', 'combee',
]);

const CLAW_SKIRMISHER_SPECIES = new Set<string>([
  'meowth', 'rattata', 'eevee', 'zigzagoon', 'teddiursa', 'buneary', 'lillipup',
  'absol', 'zorua', 'rockruff', 'sneasel',
]);

const HEAVY_SLAM_SPECIES = new Set<string>([
  'munchlax', 'tauros', 'kangaskhan', 'miltank', 'wailmer',
  'phanpy', 'lechonk', 'dondozo', 'lickitung', 'slakoth',
]);

const FIRE_BRUISER_SPECIES = new Set<string>([
  'charmander', 'growlithe', 'ponyta', 'torchic', 'chimchar', 'tepig', 'litten',
  'charcadet', 'fuecoco', 'houndour', 'darumaka',
]);

const ELECTRIC_DASH_SPECIES = new Set<string>([
  'pikachu', 'electabuzz', 'voltorb', 'shinx', 'blitzle', 'yamper', 'pawmi', 'jolteon',
]);

const WATER_RAM_SPECIES = new Set<string>([
  'magikarp', 'squirtle', 'mudkip', 'totodile', 'buizel', 'oshawott', 'carvanha',
  'basculin', 'wimpod', 'dondozo',
]);

export const COMBAT_PROFILE_SPECIES_SETS: Record<string, ReadonlySet<string>> = {
  ICE_SPECIES,
  ROCK_GROUND_SPECIES,
  STEEL_SPECIES,
  POISON_SPECIES,
  FIGHTING_SPECIES,
  FLYING_SWOOP_SPECIES,
  BUG_CLAW_SPECIES,
  BUG_RANGED_SPECIES,
  CLAW_SKIRMISHER_SPECIES,
  HEAVY_SLAM_SPECIES,
  FIRE_BRUISER_SPECIES,
  ELECTRIC_DASH_SPECIES,
  WATER_RAM_SPECIES,
};

const profileCache = new Map<string, EnemyCombatProfile3D>();

/**
 * Resolves a deterministic, authentic combat archetype & signature move profile for any of the 1,025 Pokémon!
 * Guarantees zero generic red-orb attacks — every species either lunges/tackles/slams, lobs boulders/poisons,
 * calls down telegraphed elemental strikes, or fires its own species-matching pixel projectiles.
 */
export function resolveEnemyCombatProfile3D(
  species: SpeciesId,
  stage: 'baby' | 'teen' | 'adult' = 'baby',
): EnemyCombatProfile3D {
  const key = `${String(species)}:${stage}`;
  const cached = profileCache.get(key);
  if (cached) return cached;

  const spKey = String(species);
  const meta = SPECIES_CATALOG[species];
  const element: PokemonElement = meta?.element ?? 'normal';
  const role = getPokemonCombatRole(species, element);
  const isAdult = stage === 'adult';

  let profile: EnemyCombatProfile3D;

  if (ICE_SPECIES.has(spKey)) {
    profile = {
      archetype: role === 'tank' ? 'heavy_ram' : 'ranged_barrage',
      primaryStyle: 'barrage',
      secondaryStyle: 'telegraph',
      primaryWeight: 0.62,
      attackRange: 16.5,
      lungeRange: 7.5,
      lungeStyle: 'slam',
      lungeSpeedMult: 2.5,
      lungeWindupSec: 0.44,
      lungeDashSec: 0.36,
      lungeDmgMult: 1.18,
      projFramesKey: 'iceCrystal',
      projSkillId: 'ice_beam',
      projColorHex: 0x74c0fc,
      projSpeed: 9.6,
      projScale: 1.32,
      baseShots: isAdult ? 2 : 1,
      spreadRad: 0.22,
      telegraphKind: 'ice_burst',
      telegraphRadius: 1.85,
      telegraphDelaySec: 0.72,
      decalKey: 'iceFrostDecal',
      particleKey: 'iceShard',
      cadenceMult: 1.0,
    };
  } else if (ROCK_GROUND_SPECIES.has(spKey)) {
    const heavyCrag = spKey === 'onix' || spKey === 'rhyhorn' || spKey === 'geodude' || spKey === 'larvitar' || role === 'tank';
    profile = {
      archetype: heavyCrag ? 'heavy_ram' : 'lob_artillery',
      primaryStyle: heavyCrag ? 'lunge' : 'lob',
      secondaryStyle: 'telegraph',
      primaryWeight: 0.56,
      attackRange: 14.5,
      lungeRange: 9.5,
      lungeStyle: 'slam',
      lungeSpeedMult: 2.75,
      lungeWindupSec: 0.48,
      lungeDashSec: 0.4,
      lungeDmgMult: 1.32,
      projFramesKey: 'rockBoulder',
      projSkillId: 'stone_edge',
      projColorHex: 0xc28b42,
      projSpeed: 8.6,
      projScale: 1.36,
      projGravity: 13.5,
      baseShots: 1,
      spreadRad: 0.24,
      telegraphKind: 'crag_slam',
      telegraphRadius: 2.0,
      telegraphDelaySec: 0.74,
      decalKey: 'groundCraterDecal',
      particleKey: 'starGlint',
      cadenceMult: 1.12,
    };
  } else if (STEEL_SPECIES.has(spKey)) {
    profile = {
      archetype: 'hybrid_skirmisher',
      primaryStyle: 'barrage',
      secondaryStyle: 'lunge',
      primaryWeight: 0.58,
      attackRange: 16.0,
      lungeRange: 8.8,
      lungeStyle: 'slam',
      lungeSpeedMult: 2.85,
      lungeWindupSec: 0.42,
      lungeDashSec: 0.36,
      lungeDmgMult: 1.24,
      projFramesKey: 'steelGear',
      projSkillId: 'flash_cannon',
      projColorHex: 0xced4da,
      projSpeed: 10.4,
      projScale: 1.28,
      baseShots: isAdult ? 2 : 1,
      spreadRad: 0.2,
      telegraphKind: 'crag_slam',
      telegraphRadius: 1.85,
      telegraphDelaySec: 0.7,
      decalKey: 'arcaneRingDecal',
      particleKey: 'electricSpark',
      cadenceMult: 0.98,
    };
  } else if (FIGHTING_SPECIES.has(spKey)) {
    const usesAura = spKey === 'riolu' || spKey === 'meditite';
    profile = {
      archetype: 'striker_lunge',
      primaryStyle: 'lunge',
      secondaryStyle: 'barrage',
      primaryWeight: 0.68,
      attackRange: 13.5,
      lungeRange: 10.2,
      lungeStyle: 'claw',
      lungeSpeedMult: 3.05,
      lungeWindupSec: 0.36,
      lungeDashSec: 0.35,
      lungeDmgMult: 1.25,
      projFramesKey: usesAura ? 'auraSphere' : 'fightingFist',
      projSkillId: usesAura ? 'aura_sphere' : 'close_combat',
      projColorHex: usesAura ? 0x4dabf7 : 0xf76707,
      projSpeed: 9.8,
      projScale: 1.32,
      baseShots: 1,
      spreadRad: 0.22,
      decalKey: 'groundCraterDecal',
      particleKey: 'starGlint',
      cadenceMult: 0.88,
    };
  } else if (FLYING_SWOOP_SPECIES.has(spKey)) {
    profile = {
      archetype: 'striker_lunge',
      primaryStyle: 'lunge',
      secondaryStyle: 'barrage',
      primaryWeight: 0.56,
      attackRange: 16.5,
      lungeRange: 11.2,
      lungeStyle: 'aerial',
      lungeSpeedMult: 3.25,
      lungeWindupSec: 0.34,
      lungeDashSec: 0.38,
      lungeDmgMult: 1.15,
      projFramesKey: 'windCrescent',
      projSkillId: 'brave_bird',
      projColorHex: 0x99e9f2,
      projSpeed: 10.6,
      projScale: 1.34,
      baseShots: isAdult ? 2 : 1,
      spreadRad: 0.22,
      decalKey: 'arcaneRingDecal',
      particleKey: 'starGlint',
      cadenceMult: 0.86,
    };
  } else if (BUG_CLAW_SPECIES.has(spKey)) {
    profile = {
      archetype: 'striker_lunge',
      primaryStyle: 'lunge',
      secondaryStyle: 'barrage',
      primaryWeight: 0.72,
      attackRange: 13.0,
      lungeRange: 10.0,
      lungeStyle: 'claw',
      lungeSpeedMult: 3.1,
      lungeWindupSec: 0.34,
      lungeDashSec: 0.34,
      lungeDmgMult: 1.22,
      projFramesKey: 'windCrescent',
      projSkillId: 'bug_buzz',
      projColorHex: 0x94d82d,
      projSpeed: 10.0,
      projScale: 1.26,
      baseShots: 2,
      spreadRad: 0.24,
      decalKey: 'arcaneRingDecal',
      particleKey: 'leafPetal',
      cadenceMult: 0.84,
    };
  } else if (BUG_RANGED_SPECIES.has(spKey)) {
    profile = {
      archetype: 'ranged_barrage',
      primaryStyle: 'barrage',
      secondaryStyle: 'lunge',
      primaryWeight: 0.72,
      attackRange: 14.5,
      lungeRange: 7.5,
      lungeStyle: 'tackle',
      lungeSpeedMult: 2.55,
      lungeWindupSec: 0.38,
      lungeDashSec: 0.32,
      lungeDmgMult: 1.05,
      projFramesKey: 'bugPulse',
      projSkillId: 'bug_buzz',
      projColorHex: 0x82c91e,
      projSpeed: 9.0,
      projScale: 1.24,
      projSpiralRate: 0.28,
      baseShots: 1,
      spreadRad: 0.22,
      decalKey: 'poisonPoolDecal',
      particleKey: 'leafPetal',
      cadenceMult: 0.94,
    };
  } else if (POISON_SPECIES.has(spKey)) {
    profile = {
      archetype: 'lob_artillery',
      primaryStyle: 'lob',
      secondaryStyle: 'barrage',
      primaryWeight: 0.65,
      attackRange: 15.5,
      lungeRange: 7.0,
      lungeStyle: 'tackle',
      lungeSpeedMult: 2.5,
      lungeWindupSec: 0.4,
      lungeDashSec: 0.32,
      lungeDmgMult: 1.1,
      projFramesKey: 'poisonGlob',
      projSkillId: 'sludge_bomb',
      projColorHex: 0xae3ec9,
      projSpeed: 8.4,
      projScale: 1.3,
      projGravity: 12.2,
      baseShots: 1,
      spreadRad: 0.24,
      decalKey: 'poisonPoolDecal',
      particleKey: 'shadowWisp',
      cadenceMult: 1.02,
    };
  } else if (HEAVY_SLAM_SPECIES.has(spKey)) {
    profile = {
      archetype: 'heavy_ram',
      primaryStyle: 'lunge',
      secondaryStyle: 'telegraph',
      primaryWeight: 0.64,
      attackRange: 13.0,
      lungeRange: 9.8,
      lungeStyle: 'slam',
      lungeSpeedMult: 2.75,
      lungeWindupSec: 0.46,
      lungeDashSec: 0.42,
      lungeDmgMult: 1.35,
      projFramesKey: 'rockBoulder',
      projSkillId: 'earthquake',
      projColorHex: 0xe8a85c,
      projSpeed: 8.6,
      projScale: 1.34,
      projGravity: 13.0,
      baseShots: 1,
      spreadRad: 0.24,
      telegraphKind: 'crag_slam',
      telegraphRadius: 2.2,
      telegraphDelaySec: 0.76,
      decalKey: 'groundCraterDecal',
      particleKey: 'starGlint',
      cadenceMult: 1.15,
    };
  } else if (CLAW_SKIRMISHER_SPECIES.has(spKey)) {
    profile = {
      archetype: 'striker_lunge',
      primaryStyle: 'lunge',
      secondaryStyle: 'barrage',
      primaryWeight: 0.68,
      attackRange: 14.5,
      lungeRange: 9.8,
      lungeStyle: 'claw',
      lungeSpeedMult: 3.05,
      lungeWindupSec: 0.34,
      lungeDashSec: 0.34,
      lungeDmgMult: 1.18,
      projFramesKey: 'swiftStar',
      projSkillId: 'swift_volley',
      projColorHex: 0xffd43b,
      projSpeed: 10.2,
      projScale: 1.24,
      baseShots: 2,
      spreadRad: 0.22,
      decalKey: 'arcaneRingDecal',
      particleKey: 'starGlint',
      cadenceMult: 0.85,
    };
  } else {
    // Elemental + Combat-Role fallback covering all 1,025 National Dex Pokémon!
    switch (element) {
      case 'fire': {
        const isFireBruiser = FIRE_BRUISER_SPECIES.has(spKey) || role === 'bruiser';
        profile = {
          archetype: isFireBruiser ? 'hybrid_skirmisher' : 'ranged_barrage',
          primaryStyle: 'barrage',
          secondaryStyle: isFireBruiser ? 'lunge' : 'telegraph',
          primaryWeight: isFireBruiser ? 0.56 : 0.68,
          attackRange: 16.5,
          lungeRange: 9.6,
          lungeStyle: 'flame',
          lungeSpeedMult: 2.95,
          lungeWindupSec: 0.38,
          lungeDashSec: 0.36,
          lungeDmgMult: 1.24,
          projFramesKey: 'fireball',
          projSkillId: 'fireball',
          projColorHex: 0xff5924,
          projSpeed: 9.3,
          projScale: 1.34,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.22,
          telegraphKind: 'fire_meteor',
          telegraphRadius: 1.9,
          telegraphDelaySec: 0.72,
          decalKey: 'fireBlastDecal',
          particleKey: 'emberPuff',
          cadenceMult: 0.96,
        };
        break;
      }
      case 'water': {
        const isWaterRam = WATER_RAM_SPECIES.has(spKey) || role === 'bruiser' || role === 'tank';
        profile = {
          archetype: isWaterRam ? 'hybrid_skirmisher' : 'ranged_barrage',
          primaryStyle: 'barrage',
          secondaryStyle: isWaterRam ? 'lunge' : 'barrage',
          primaryWeight: isWaterRam ? 0.58 : 1.0,
          attackRange: 16.5,
          lungeRange: 9.5,
          lungeStyle: 'tackle',
          lungeSpeedMult: 2.85,
          lungeWindupSec: 0.4,
          lungeDashSec: 0.38,
          lungeDmgMult: 1.2,
          projFramesKey: 'waterWave',
          projSkillId: 'water_pulse',
          projColorHex: 0x339af0,
          projSpeed: 9.0,
          projScale: 1.34,
          projSpiralRate: isWaterRam ? undefined : 0.24,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.24,
          telegraphKind: 'ice_burst',
          telegraphRadius: 1.85,
          telegraphDelaySec: 0.74,
          decalKey: 'waterWaveDecal',
          particleKey: 'waterDrop',
          cadenceMult: 0.98,
        };
        break;
      }
      case 'electric': {
        const isVoltDash = ELECTRIC_DASH_SPECIES.has(spKey) || role === 'bruiser';
        profile = {
          archetype: isVoltDash ? 'hybrid_skirmisher' : 'telegraph_caster',
          primaryStyle: 'telegraph',
          secondaryStyle: isVoltDash ? 'lunge' : 'barrage',
          primaryWeight: 0.52,
          attackRange: 17.0,
          lungeRange: 10.2,
          lungeStyle: 'volt',
          lungeSpeedMult: 3.25,
          lungeWindupSec: 0.34,
          lungeDashSec: 0.34,
          lungeDmgMult: 1.22,
          projFramesKey: 'electricOrb',
          projSkillId: 'thunderbolt',
          projColorHex: 0xffe066,
          projSpeed: 10.4,
          projScale: 1.28,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.22,
          telegraphKind: 'thunderbolt',
          telegraphRadius: 1.78,
          telegraphDelaySec: 0.72,
          decalKey: 'electricRingDecal',
          particleKey: 'electricSpark',
          cadenceMult: 0.9,
        };
        break;
      }
      case 'grass': {
        const isGrassRam = role === 'tank' || role === 'bruiser';
        profile = {
          archetype: isGrassRam ? 'hybrid_skirmisher' : 'ranged_barrage',
          primaryStyle: 'barrage',
          secondaryStyle: isGrassRam ? 'lunge' : 'lob',
          primaryWeight: 0.66,
          attackRange: 16.0,
          lungeRange: 8.6,
          lungeStyle: 'tackle',
          lungeSpeedMult: 2.65,
          lungeWindupSec: 0.42,
          lungeDashSec: 0.36,
          lungeDmgMult: 1.18,
          projFramesKey: 'razorLeaf',
          projSkillId: 'razor_leaf',
          projColorHex: 0x40c057,
          projSpeed: 9.6,
          projScale: 1.26,
          baseShots: 2,
          spreadRad: 0.22,
          decalKey: 'poisonPoolDecal',
          particleKey: 'leafPetal',
          cadenceMult: 0.96,
        };
        break;
      }
      case 'ghost': {
        profile = {
          archetype: 'ranged_barrage',
          primaryStyle: 'barrage',
          secondaryStyle: 'lunge',
          primaryWeight: 0.68,
          attackRange: 16.5,
          lungeRange: 9.4,
          lungeStyle: 'claw',
          lungeSpeedMult: 3.0,
          lungeWindupSec: 0.36,
          lungeDashSec: 0.36,
          lungeDmgMult: 1.16,
          projFramesKey: 'shadowStar',
          projSkillId: 'shadow_star',
          projColorHex: 0xae3ec9,
          projSpeed: 8.8,
          projScale: 1.32,
          projSpiralRate: 0.42,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.24,
          telegraphKind: 'psychic_nova',
          telegraphRadius: 1.9,
          telegraphDelaySec: 0.72,
          decalKey: 'arcaneRingDecal',
          particleKey: 'shadowWisp',
          cadenceMult: 0.94,
        };
        break;
      }
      case 'psychic': {
        profile = {
          archetype: 'telegraph_caster',
          primaryStyle: 'barrage',
          secondaryStyle: 'telegraph',
          primaryWeight: 0.58,
          attackRange: 17.5,
          lungeRange: 7.5,
          lungeStyle: 'tackle',
          lungeSpeedMult: 2.6,
          lungeWindupSec: 0.4,
          lungeDashSec: 0.34,
          lungeDmgMult: 1.1,
          projFramesKey: 'psychicRing',
          projSkillId: 'psychic_nova',
          projColorHex: 0xe64980,
          projSpeed: 9.2,
          projScale: 1.34,
          projSpiralRate: 0.34,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.24,
          telegraphKind: 'psychic_nova',
          telegraphRadius: 2.0,
          telegraphDelaySec: 0.72,
          decalKey: 'arcaneRingDecal',
          particleKey: 'heartSpark',
          cadenceMult: 0.95,
        };
        break;
      }
      case 'dragon': {
        profile = {
          archetype: 'hybrid_skirmisher',
          primaryStyle: 'barrage',
          secondaryStyle: isAdult ? 'telegraph' : 'lunge',
          primaryWeight: 0.54,
          attackRange: 17.5,
          lungeRange: 10.6,
          lungeStyle: 'dragon',
          lungeSpeedMult: 3.15,
          lungeWindupSec: 0.38,
          lungeDashSec: 0.4,
          lungeDmgMult: 1.3,
          projFramesKey: 'dragonPulse',
          projSkillId: 'dragon_pulse',
          projColorHex: 0x5c7cfa,
          projSpeed: 10.2,
          projScale: 1.48,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.22,
          telegraphKind: 'draco_meteor',
          telegraphRadius: 2.1,
          telegraphDelaySec: 0.76,
          decalKey: 'arcaneRingDecal',
          particleKey: 'starGlint',
          cadenceMult: 0.94,
        };
        break;
      }
      case 'fairy': {
        profile = {
          archetype: 'ranged_barrage',
          primaryStyle: 'barrage',
          secondaryStyle: 'telegraph',
          primaryWeight: 0.68,
          attackRange: 16.5,
          lungeRange: 8.2,
          lungeStyle: 'tackle',
          lungeSpeedMult: 2.7,
          lungeWindupSec: 0.38,
          lungeDashSec: 0.34,
          lungeDmgMult: 1.12,
          projFramesKey: 'fairyHeart',
          projSkillId: 'moonblast',
          projColorHex: 0xf06595,
          projSpeed: 9.0,
          projScale: 1.34,
          projSpiralRate: 0.46,
          baseShots: isAdult ? 2 : 1,
          spreadRad: 0.26,
          telegraphKind: 'psychic_nova',
          telegraphRadius: 1.95,
          telegraphDelaySec: 0.72,
          decalKey: 'arcaneRingDecal',
          particleKey: 'heartSpark',
          cadenceMult: 0.94,
        };
        break;
      }
      default: {
        // Normal-type role-aware specialization
        if (role === 'tank') {
          profile = {
            archetype: 'heavy_ram',
            primaryStyle: 'lunge',
            secondaryStyle: 'telegraph',
            primaryWeight: 0.65,
            attackRange: 13.5,
            lungeRange: 9.5,
            lungeStyle: 'slam',
            lungeSpeedMult: 2.7,
            lungeWindupSec: 0.45,
            lungeDashSec: 0.4,
            lungeDmgMult: 1.3,
            projFramesKey: 'rockBoulder',
            projSkillId: 'earthquake',
            projColorHex: 0xc28b42,
            projSpeed: 8.6,
            projScale: 1.3,
            projGravity: 13.0,
            baseShots: 1,
            spreadRad: 0.24,
            telegraphKind: 'crag_slam',
            telegraphRadius: 2.0,
            telegraphDelaySec: 0.74,
            decalKey: 'groundCraterDecal',
            particleKey: 'starGlint',
            cadenceMult: 1.08,
          };
        } else if (role === 'bruiser') {
          profile = {
            archetype: 'striker_lunge',
            primaryStyle: 'lunge',
            secondaryStyle: 'barrage',
            primaryWeight: 0.68,
            attackRange: 14.5,
            lungeRange: 9.8,
            lungeStyle: 'tackle',
            lungeSpeedMult: 3.0,
            lungeWindupSec: 0.36,
            lungeDashSec: 0.35,
            lungeDmgMult: 1.2,
            projFramesKey: 'swiftStar',
            projSkillId: 'swift_volley',
            projColorHex: 0xffd43b,
            projSpeed: 10.0,
            projScale: 1.24,
            baseShots: 2,
            spreadRad: 0.22,
            decalKey: 'arcaneRingDecal',
            particleKey: 'starGlint',
            cadenceMult: 0.88,
          };
        } else {
          profile = {
            archetype: 'ranged_barrage',
            primaryStyle: 'barrage',
            secondaryStyle: 'lunge',
            primaryWeight: 0.66,
            attackRange: 15.5,
            lungeRange: 8.5,
            lungeStyle: 'tackle',
            lungeSpeedMult: 2.75,
            lungeWindupSec: 0.38,
            lungeDashSec: 0.34,
            lungeDmgMult: 1.12,
            projFramesKey: 'swiftStar',
            projSkillId: 'swift_volley',
            projColorHex: 0xffd43b,
            projSpeed: 9.8,
            projScale: 1.24,
            baseShots: 2,
            spreadRad: 0.22,
            decalKey: 'arcaneRingDecal',
            particleKey: 'starGlint',
            cadenceMult: 0.94,
          };
        }
        break;
      }
    }
  }

  profileCache.set(key, profile);
  return profile;
}

/**
 * Selects which signature move style an enemy Pokémon executes given its current distance to target.
 * Guarantees melee/lunge species perform readable charge attacks when in lunge range, while ranged/artillery
 * Pokémon fire species-matching barrages, lobs, or telegraphed area strikes.
 */
export function pickEnemyAttackStyle3D(
  profile: EnemyCombatProfile3D,
  distToTarget: number,
  roll: number,
  hasActiveTelegraph: boolean,
): EnemyAttackStyle {
  const canLunge = distToTarget >= 2.2 && distToTarget <= profile.lungeRange;
  const primary = profile.primaryStyle;
  const secondary = profile.secondaryStyle ?? profile.primaryStyle;

  const usable = (s: EnemyAttackStyle): boolean => {
    if (s === 'lunge') return canLunge;
    if (s === 'telegraph') return !hasActiveTelegraph && Boolean(profile.telegraphKind);
    return true;
  };

  const pOk = usable(primary);
  const sOk = usable(secondary);
  if (pOk && sOk) {
    return roll < profile.primaryWeight ? primary : secondary;
  }
  if (pOk) return primary;
  if (sOk) return secondary;
  return 'barrage';
}

export type BossPatternAction3D = 'signature_fan' | 'signature_nova' | 'signature_lunge' | 'telegraph_cluster';

/**
 * Picks a rotating, species-authentic Boss attack pattern (eliminates generic red/orange orb spam!).
 */
export function pickBossPattern3D(
  profile: EnemyCombatProfile3D,
  attackCount: number,
  distToTarget: number,
  phase2: boolean,
): BossPatternAction3D {
  const slot = attackCount % 3;
  if (slot === 1) return 'signature_fan';
  if (slot === 2) {
    // Melee/Bruiser/Heavy Bosses love a dramatic telegraphed signature charge lunge when in range!
    if (
      (profile.archetype === 'striker_lunge' || profile.archetype === 'heavy_ram' || profile.archetype === 'hybrid_skirmisher') &&
      distToTarget >= 3.2 &&
      distToTarget <= Math.max(12.5, profile.lungeRange * 1.3)
    ) {
      return 'signature_lunge';
    }
    if (profile.telegraphKind) {
      return 'telegraph_cluster';
    }
    return 'signature_nova';
  }
  // Slot 0: Spiral elemental nova (or telegraph cluster in phase 2 if caster!)
  if (phase2 && profile.telegraphKind && attackCount % 6 === 0) {
    return 'telegraph_cluster';
  }
  return 'signature_nova';
}

export type EnemyVfxAttackMode3D =
  | 'telegraph'
  | 'lunge'
  | 'lob'
  | 'barrage'
  | 'boss_fan'
  | 'boss_nova';

export type EnemyVfxPowerTier3D = 'boss' | 'elite' | 'common';

export interface EnemySkillVfxSpec3D {
  skillMeta: SurvivorSkillMeta;
  skillId: SurvivorSkillId;
  skillType: PokemonType18;
  enemyTier: EnemyVfxPowerTier3D;
  areaMult: number;
  rawPower: number;
  heavyImpact: boolean;
  allowTerrain: boolean;
  allowAtmosphere: boolean;
  cameraWeight: number;
}

function lookupSkillSafe(id: string | undefined, fallbackId: SurvivorSkillId): SurvivorSkillMeta {
  if (id && id in SURVIVOR_SKILLS) {
    return SURVIVOR_SKILLS[id as SurvivorSkillId];
  }
  return SURVIVOR_SKILLS[fallbackId] ?? SURVIVOR_SKILLS.swift_volley;
}

/**
 * Unifies Wild Pokémon, Alphas, Bosses & Rival Trainer Pokémon onto the exact same
 * `SURVIVOR_SKILLS` + `physicalSkillVfx` + `worldSkillInteraction3D` pipeline as the player's squad,
 * with clean tiered scaling so Bosses/Elites reshape terrain & weather while common wild mobs stay
 * visually crisp without cluttering the viewport or hijacking the player's camera!
 */
export function resolveEnemySkillVfxSpec3D(input: {
  species: SpeciesId;
  stage?: 'baby' | 'teen' | 'adult';
  profile: EnemyCombatProfile3D;
  mode: EnemyVfxAttackMode3D;
  telegraphKind?: EnemyTelegraphKind;
  lungeStyle?: EnemyLungeStyle;
  isBoss?: boolean;
  isAlpha?: boolean;
  isTrainerPet?: boolean;
  isStreetDuel?: boolean;
  quality?: 'normal' | 'common' | 'uncommon' | 'elite' | 'epic';
  bossPhase2?: boolean;
  distToPlayer?: number;
}): EnemySkillVfxSpec3D {
  const {
    species,
    profile,
    mode,
    telegraphKind,
    lungeStyle,
    isBoss,
    isAlpha,
    isTrainerPet,
    isStreetDuel,
    quality,
    bossPhase2,
    distToPlayer = 12,
  } = input;

  const isBossTier = Boolean(isBoss || isAlpha);
  const isEliteTier =
    !isBossTier &&
    Boolean(isTrainerPet || isStreetDuel || quality === 'epic' || quality === 'elite');
  const enemyTier: EnemyVfxPowerTier3D = isBossTier ? 'boss' : isEliteTier ? 'elite' : 'common';

  const spFallbackId: SurvivorSkillId = profile.projSkillId;
  let skillMeta: SurvivorSkillMeta;

  if (mode === 'telegraph') {
    const kind = telegraphKind ?? profile.telegraphKind ?? 'thunderbolt';
    switch (kind) {
      case 'thunderbolt':
        skillMeta = lookupSkillSafe(isBossTier && bossPhase2 ? 'thunder' : 'thunderbolt', spFallbackId);
        break;
      case 'crag_slam':
        skillMeta = lookupSkillSafe(isBossTier ? 'earthquake' : 'stone_edge', spFallbackId);
        break;
      case 'ice_burst':
        skillMeta = lookupSkillSafe(isBossTier ? 'blizzard' : 'ice_beam', spFallbackId);
        break;
      case 'fire_meteor':
        skillMeta = lookupSkillSafe('fire_blast', spFallbackId);
        break;
      case 'draco_meteor':
        skillMeta = lookupSkillSafe('draco_meteor', spFallbackId);
        break;
      case 'psychic_nova':
      default:
        skillMeta = lookupSkillSafe('psychic_nova', spFallbackId);
        break;
    }
  } else if (mode === 'lunge') {
    const ls = lungeStyle ?? profile.lungeStyle;
    const spEl = SPECIES_CATALOG[species]?.element;
    switch (ls) {
      case 'flame':
        skillMeta = lookupSkillSafe('flare_blitz', spFallbackId);
        break;
      case 'volt':
        skillMeta = lookupSkillSafe('volt_tackle', spFallbackId);
        break;
      case 'dragon':
        skillMeta = lookupSkillSafe('dragon_rush', spFallbackId);
        break;
      case 'slam':
        skillMeta = lookupSkillSafe(isBossTier ? 'giga_impact' : 'heavy_slam', 'body_slam');
        break;
      case 'aerial':
        skillMeta = lookupSkillSafe(isBossTier || isEliteTier ? 'brave_bird' : 'air_slash', spFallbackId);
        break;
      case 'claw': {
        const spKey = String(species);
        if (BUG_CLAW_SPECIES.has(spKey)) skillMeta = lookupSkillSafe('x_scissor', spFallbackId);
        else if (STEEL_SPECIES.has(spKey)) skillMeta = lookupSkillSafe('behemoth_blade', spFallbackId);
        else if (spEl === 'ghost') skillMeta = lookupSkillSafe('shadow_claw', spFallbackId);
        else if (spEl === 'fire') skillMeta = lookupSkillSafe('fire_fang', spFallbackId);
        else if (spEl === 'electric') skillMeta = lookupSkillSafe('thunder_fang', spFallbackId);
        else if (ICE_SPECIES.has(spKey)) skillMeta = lookupSkillSafe('ice_fang', spFallbackId);
        else skillMeta = lookupSkillSafe('crunch', spFallbackId);
        break;
      }
      case 'tackle':
      default:
        skillMeta = lookupSkillSafe('extreme_speed', spFallbackId);
        break;
    }
  } else {
    skillMeta = lookupSkillSafe(profile.projSkillId, 'swift_volley');
  }

  const baseMovePower = skillMeta.rawPower > 0 ? skillMeta.rawPower : Math.round(skillMeta.powerMult * 65);
  const areaMult =
    enemyTier === 'boss'
      ? mode === 'boss_nova' || mode === 'telegraph'
        ? bossPhase2
          ? 1.24
          : 1.12
        : 1.04
      : enemyTier === 'elite'
        ? quality === 'epic'
          ? 0.98
          : 0.88
        : mode === 'telegraph'
          ? 0.76
          : 0.62;

  const rawPower =
    enemyTier === 'boss'
      ? Math.max(76, Math.min(118, Math.round(baseMovePower * (bossPhase2 ? 1.08 : 0.96))))
      : enemyTier === 'elite'
        ? Math.max(54, Math.min(92, Math.round(baseMovePower * 0.8)))
        : Math.max(28, Math.min(54, Math.round(baseMovePower * 0.52)));

  const maxCam = enemyTier === 'boss' ? 0.55 : enemyTier === 'elite' ? 0.28 : 0;
  const distFalloff = Math.max(0, Math.min(1, 1 - Math.max(0, distToPlayer - 3) / 22));
  const cameraWeight = maxCam > 0 ? Math.round(maxCam * distFalloff * 100) / 100 : 0;

  return {
    skillMeta,
    skillId: skillMeta.id,
    skillType: skillMeta.pokemonType,
    enemyTier,
    areaMult,
    rawPower,
    heavyImpact: enemyTier === 'boss' || (enemyTier === 'elite' && (quality === 'epic' || mode === 'telegraph')),
    allowTerrain: enemyTier === 'boss' || enemyTier === 'elite',
    allowAtmosphere: enemyTier === 'boss' || enemyTier === 'elite',
    cameraWeight,
  };
}
