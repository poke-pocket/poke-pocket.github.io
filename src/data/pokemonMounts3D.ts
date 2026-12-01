import { SPECIES_CATALOG, canPokemonFly, canPokemonSurf, getGrowthStage, getPokemonPhysicalMetrics, getPokemonWorldScale3D } from './catalog';
import { NATURE_CATALOG } from './catalog/naturesAndMetrics';
import type { GrowthStage, NatureId, PetRecord, SpeciesId } from '../types/pet';

export type MountDomain3D = 'land' | 'water' | 'sky';

export type MountTerrainKind3D =
  | 'water'
  | 'snow'
  | 'desert'
  | 'volcano'
  | 'mountain'
  | 'grassland'
  | 'coast'
  | 'road'
  | 'sky';

export interface MountTerrainAffinity3D {
  terrain: MountTerrainKind3D;
  mult: number;
  /** Short Chinese terrain bonus/penalty callout, e.g. '海上疾航 +38%' or '雪地疾滑 +32%' */
  label: string;
  isBonus: boolean;
  isPenalty: boolean;
}

export type MountTraitKind3D =
  | 'blaze_gallop'
  | 'heavy_ram'
  | 'agile_leap'
  | 'swift_stride'
  | 'tidal_surf'
  | 'sky_soar';

export type MountTrailKind3D = 'flame' | 'dust' | 'water' | 'wind' | 'spark' | 'rock';

export type MountPoseKind3D =
  | 'saddle_back'
  | 'belly_cling'
  | 'head_crest'
  | 'wing_back'
  | 'surf_shell';

export interface ActiveMountSpec3D {
  domain: MountDomain3D;
  species: SpeciesId;
  stage: GrowthStage;
  dexId: string;
  name: string;
  spriteUrl: string;
  isShiny: boolean;
  /** If this mount is currently one of the active squad followers, hide its follower mesh while mounted so there is no twin! */
  sourceFollowerId?: string;
  /** True if provided by the Trainer Guild rental whistle when the player hasn't raised a large mount yet */
  isRental?: boolean;
  trait: MountTraitKind3D;
  traitLabel: string;
  pose: MountPoseKind3D;
  trailKind: MountTrailKind3D;
  trailColorHex: number;
  mountScale: number;
  riderOffsetY: number;
  riderOffsetBack: number;
  speedMult: number;
  jumpMult: number;
  /** Extra horizontal leap burst (m/s) applied on jump takeoff for long-jumping ground mounts */
  longJumpBoost: number;
  /** Total jump count before touching ground (1 = standard jump, 2 = mid-air double jump!) */
  maxJumps: number;
  /** Short UI tags highlighting special mount mobility perks (e.g. 二段跳 / 远跳 / 重装撞飞 / 飞行) */
  mobilityTags: string[];
  /** True if this Pokémon can carry the trainer on BOTH land and water (moving noticeably faster on water!) */
  isAmphibious: boolean;
  /** Short Chinese summary of favored terrain(s), e.g. '水陆两栖·海上更快' or '雪地疾滑' */
  favoredTerrainSummary: string;
  climbBonus: number;
  ramPower: number;
  ramKnockback: number;
  nature?: NatureId;
  level?: number;
  /** Human-readable breakdown of speed factors (species / stage / nature / level+IV) */
  speedSummary: string;
}

export interface MountCandidateInput3D {
  id: string;
  species: SpeciesId;
  stage: GrowthStage;
  name?: string;
  level?: number;
  nature?: NatureId;
  spdIv?: number;
  isShiny?: boolean;
  fainted?: boolean;
  isFollower?: boolean;
}

/** Only a select tier of canonical speedsters / pseudo-legendaries / legendaries get high intrinsic speed! */
const SPECIES_MOUNT_SPEED_BIAS: Partial<Record<SpeciesId, number>> = {
  // Rare elite speedsters (the genuine fast mounts!)
  ponyta: 1.24,
  growlithe: 1.22,
  sneasel: 1.18,
  scyther: 1.16,
  dratini: 1.2,
  gible: 1.18,
  bagon: 1.16,
  pidgey: 1.14,
  magikarp: 1.16,
  lapras: 1.12,
  // Normal everyday mounts stay grounded around 0.94..1.04
  riolu: 1.05,
  absol: 1.06,
  pikachu: 1.02,
  eevee: 1.0,
  houndour: 1.04,
  shinx: 1.02,
  staryu: 1.04,
  charmander: 1.04,
  horsea: 0.98,
  squirtle: 0.96,
  bulbasaur: 0.94,
  poliwag: 0.95,
  psyduck: 0.9,
  // Heavy titans & chill cruisers (slower top speed, massive ram stability!)
  larvitar: 0.92,
  rhyhorn: 0.9,
  onix: 0.88,
  geodude: 0.86,
  munchlax: 0.82,
  shellder: 0.84,
};

/** Only true Mach-speed / Dragon / Legendary fully-evolved fliers unlock the supersonic `jet` cruise gear! */
const SUPERSONIC_JET_SPECIES = new Set<string>([
  'dratini',
  'pidgey',
  'gible',
  'bagon',
  'charmander',
  'aerodactyl',
  'articuno',
  'zapdos',
  'moltres',
  'rayquaza',
  'latios',
  'latias',
  'lugia',
  'ho_oh',
]);

const SUPERSONIC_LEGENDARY_SPECIES = new Set<string>([
  'articuno',
  'zapdos',
  'moltres',
  'rayquaza',
  'latios',
  'latias',
  'lugia',
  'ho_oh',
  'aerodactyl',
]);

/** Canonical compact ~1.0–1.15m quadruped/equine/steed species bred for riding despite slightly compact height */
const CANONICAL_COMPACT_MOUNT_SPECIES = new Set<string>([
  'ponyta',
  'rhyhorn',
  'gogoat',
  'skiddo',
  'mudbray',
  'cyclizar',
  'stantler',
  'wyrdeer',
]);

/** Purely helpless/flopping fish species that should not serve as land steeds */
const NON_LAND_AQUATIC_SPECIES = new Set<string>([
  'magikarp',
  'goldeen',
  'feebas',
  'finneon',
  'luvdisc',
  'remoraid',
  'barboach',
  'wishiwashi',
  'qwilfish',
  'basculin',
  'alomomola',
  'bruxish',
  'veluza',
]);

/**
 * Checks whether a Pokémon at the given growth stage has a large, sturdy enough canonical Pokédex body
 * to carry a human trainer! Tiny/lightweight Pokémon (e.g. Pikachu 0.4m/6kg, Eevee 0.3m/6.5kg,
 * Charmander 0.6m/8.5kg, Pidgey 0.3m/1.8kg, Gastly 0.1kg, Munchlax 0.6m) CANNOT be ridden.
 */
export function isPokemonRideableSize3D(
  species: SpeciesId,
  stage: GrowthStage,
  domain?: MountDomain3D,
): boolean {
  const { heightM, weightKg } = getPokemonPhysicalMetrics(species, stage);
  if (weightKg < 28) return false;
  if (heightM < 1.0) return false;
  if (heightM < 1.2) {
    if (domain === 'sky') return false;
    return weightKg >= 55 || CANONICAL_COMPACT_MOUNT_SPECIES.has(species);
  }
  if (domain === 'sky') {
    return heightM >= 1.3 && weightKg >= 35;
  }
  return weightKg >= 35;
}

export function canPokemonLandMount3D(species: SpeciesId, stage: GrowthStage): boolean {
  if (NON_LAND_AQUATIC_SPECIES.has(species) && stage === 'baby') return false;
  return isPokemonRideableSize3D(species, stage, 'land');
}

export function canPokemonSurfMount3D(species: SpeciesId, stage: GrowthStage): boolean {
  return canPokemonSurf(species) && isPokemonRideableSize3D(species, stage, 'water');
}

export function canPokemonFlyMount3D(species: SpeciesId, stage: GrowthStage): boolean {
  return canPokemonFly(species, stage) && isPokemonRideableSize3D(species, stage, 'sky');
}

export function canPokemonJetCruise3D(species: SpeciesId, stage: GrowthStage): boolean {
  if (!canPokemonFlyMount3D(species, stage)) return false;
  if (!SUPERSONIC_JET_SPECIES.has(species)) return false;
  // Pre-evolution babies/teens of Pidgey/Dratini/Charmander fly normally; Mach jet unlocks at adult evolution!
  return SUPERSONIC_LEGENDARY_SPECIES.has(species) || stage === 'adult';
}

const STAGE_SPEED_MULT: Record<GrowthStage, number> = {
  baby: 0.86,
  teen: 0.96,
  adult: 1.05,
};

const STAGE_RAM_MULT: Record<GrowthStage, number> = {
  baby: 0.84,
  teen: 1.0,
  adult: 1.22,
};

const NATURE_MOUNT_MOD: Record<NatureId, { speed: number; jump: number; ram: number; climb: number }> = {
  jolly: { speed: 1.1, jump: 1.08, ram: 1.0, climb: 0.4 },
  timid: { speed: 1.09, jump: 1.06, ram: 0.9, climb: 0.3 },
  naughty: { speed: 1.06, jump: 1.1, ram: 1.06, climb: 0.5 },
  naive: { speed: 1.05, jump: 1.07, ram: 0.96, climb: 0.3 },
  serious: { speed: 1.04, jump: 1.02, ram: 1.04, climb: 0.5 },
  adamant: { speed: 1.03, jump: 1.0, ram: 1.18, climb: 0.4 },
  gentle: { speed: 0.97, jump: 0.98, ram: 0.94, climb: 0 },
  relaxed: { speed: 0.9, jump: 0.94, ram: 1.08, climb: -0.2 },
};

const BLAZE_GALLOP_SPECIES = new Set<string>([
  'ponyta', 'growlithe', 'vulpix', 'houndour', 'charmander', 'entei', 'flareon', 'moltres',
]);

const HEAVY_RAM_SPECIES = new Set<string>([
  'munchlax', 'onix', 'geodude', 'rhyhorn', 'larvitar', 'gible', 'cubone', 'machop', 'tauros', 'kangaskhan', 'aggron',
]);

const AGILE_LEAP_SPECIES = new Set<string>([
  'scyther', 'sneasel', 'absol', 'riolu', 'shinx', 'kangaskhan', 'blaziken', 'torchic',
  'froakie', 'scorbunny', 'chimchar', 'mienfoo', 'buneary', 'ralts', 'zorua', 'zeraora',
  'raikou', 'suicune', 'chienpao', 'koraidon', 'miraidon', 'sawsbuck', 'zebstrika', 'lycanroc',
  'cinderace', 'greninja', 'lucario', 'gallade', 'lopunny', 'breloom', 'mienshao', 'zoroark',
]);

const ICONIC_LAND_PRIORITY = new Set<string>([
  'growlithe', 'ponyta', 'munchlax', 'onix', 'rhyhorn', 'larvitar', 'gible', 'houndour', 'absol', 'riolu', 'scyther', 'tauros', 'kangaskhan',
]);

const ICONIC_WATER_PRIORITY = new Set<string>([
  'lapras', 'magikarp', 'squirtle', 'staryu', 'horsea', 'poliwag', 'shellder',
]);

const STAGE_RANK: Record<GrowthStage, number> = { baby: 1, teen: 2, adult: 3 };

export function resolveMountVisualAndTrait3D(
  species: SpeciesId,
  stage: GrowthStage,
  domain: MountDomain3D,
): Pick<
  ActiveMountSpec3D,
  | 'trait'
  | 'traitLabel'
  | 'pose'
  | 'trailKind'
  | 'trailColorHex'
  | 'mountScale'
  | 'riderOffsetY'
  | 'riderOffsetBack'
  | 'speedMult'
  | 'jumpMult'
  | 'longJumpBoost'
  | 'maxJumps'
  | 'mobilityTags'
  | 'climbBonus'
  | 'ramPower'
  | 'ramKnockback'
> {
  const el: string = SPECIES_CATALOG[species]?.element ?? 'normal';
  const baseWorldScale = getPokemonWorldScale3D(species, stage, 1.0);

  if (domain === 'sky') {
    const isFiery = el === 'fire' || species === 'charmander';
    const isDragon = el === 'dragon' || species === 'dratini' || species === 'bagon' || species === 'gible';
    // Winged PMD flight frames carry wide horizontal wings + frame padding, so boost ~1.24x over canonical worldScale!
    const skyScale = Number(Math.max(4.8, Math.min(8.2, baseWorldScale * 1.24)).toFixed(2));
    return {
      trait: 'sky_soar',
      traitLabel: isFiery ? '烈焰展翼' : isDragon ? '龙翼巡航' : '苍穹滑翔',
      pose: 'wing_back',
      trailKind: isFiery ? 'flame' : 'wind',
      trailColorHex: isFiery ? 0xff922b : isDragon ? 0x66d9e8 : 0xe7f5ff,
      mountScale: skyScale,
      riderOffsetY: Number((skyScale * 0.25).toFixed(2)),
      riderOffsetBack: 0.16,
      speedMult: isDragon ? 1.1 : 1.0,
      jumpMult: 1.25,
      longJumpBoost: 5.2,
      maxJumps: 2,
      mobilityTags: canPokemonJetCruise3D(species, stage) ? ['高空飞行', '极速巡航'] : ['高空飞行'],
      climbBonus: 8.0,
      ramPower: 1.2,
      ramKnockback: 6.0,
    };
  }

  if (domain === 'water') {
    const isShellOrGiant = species === 'lapras' || species === 'squirtle' || species === 'magikarp';
    const waterScale = Number(Math.max(4.4, Math.min(8.2, baseWorldScale * 1.06)).toFixed(2));
    return {
      trait: 'tidal_surf',
      traitLabel: species === 'lapras' ? '冰海稳航' : species === 'magikarp' ? '暴鲤破浪' : '踏浪疾航',
      pose: isShellOrGiant ? 'surf_shell' : 'saddle_back',
      trailKind: 'water',
      trailColorHex: 0x4dabf7,
      mountScale: waterScale,
      riderOffsetY: Number((waterScale * (isShellOrGiant ? 0.25 : 0.27)).toFixed(2)),
      riderOffsetBack: 0.14,
      speedMult: species === 'lapras' || (species === 'magikarp' && stage === 'adult') ? 1.1 : 0.98,
      jumpMult: 1.18,
      longJumpBoost: 4.5,
      maxJumps: 1,
      mobilityTags: ['水面冲浪', '浪跃'],
      climbBonus: 2.0,
      ramPower: 1.15,
      ramKnockback: 7.5,
    };
  }

  // Land mounts: 4 authentic tactile mount archetypes with canonical 3D worldScale sizing!
  const landScale = Number(Math.max(4.0, Math.min(7.8, baseWorldScale * 1.08)).toFixed(2));
  if (HEAVY_RAM_SPECIES.has(species) || el === 'rock' || el === 'steel' || el === 'ground') {
    const isBelly = species === 'munchlax';
    const isCrest = species === 'onix';
    return {
      trait: 'heavy_ram',
      traitLabel: isBelly ? '肚皮霸体撞' : isCrest ? '巨岩顶冠冲' : '铁壁重装撞',
      pose: isBelly ? 'belly_cling' : isCrest ? 'head_crest' : 'saddle_back',
      trailKind: 'rock',
      trailColorHex: 0xd9822b,
      mountScale: landScale,
      riderOffsetY: Number((landScale * (isCrest ? 0.34 : isBelly ? 0.3 : 0.27)).toFixed(2)),
      riderOffsetBack: 0.18,
      speedMult: 0.9,
      jumpMult: 1.06,
      longJumpBoost: 2.4,
      maxJumps: 1,
      mobilityTags: ['重装撞飞', '稳步爬坡'],
      climbBonus: 5.5,
      ramPower: 2.35,
      ramKnockback: 14.5,
    };
  }

  if (BLAZE_GALLOP_SPECIES.has(species) || el === 'fire') {
    const isEliteFireSteed = (species === 'ponyta' || species === 'growlithe') && stage === 'adult';
    return {
      trait: 'blaze_gallop',
      traitLabel: '烈焰踏风驰',
      pose: 'saddle_back',
      trailKind: 'flame',
      trailColorHex: 0xff6b35,
      mountScale: landScale,
      riderOffsetY: Number((landScale * 0.27).toFixed(2)),
      riderOffsetBack: 0.15,
      speedMult: isEliteFireSteed ? 1.16 : 1.04,
      jumpMult: 1.28,
      longJumpBoost: isEliteFireSteed ? 9.4 : 7.6,
      maxJumps: 2,
      mobilityTags: ['二段跳', '烈焰远跳'],
      climbBonus: 5.8,
      ramPower: 1.65,
      ramKnockback: 10.5,
    };
  }

  if (AGILE_LEAP_SPECIES.has(species) || el === 'electric' || el === 'dark' || el === 'fighting' || el === 'psychic') {
    return {
      trait: 'agile_leap',
      traitLabel: el === 'electric' ? '迅雷二段跃' : '灵动二段跃',
      pose: 'saddle_back',
      trailKind: el === 'electric' ? 'spark' : 'dust',
      trailColorHex: el === 'electric' ? 0xffd43b : 0xb2f2bb,
      mountScale: landScale,
      riderOffsetY: Number((landScale * 0.26).toFixed(2)),
      riderOffsetBack: 0.14,
      speedMult: 1.03,
      jumpMult: 1.46,
      longJumpBoost: 9.6,
      maxJumps: 2,
      mobilityTags: ['二段跳', '高跃远跳'],
      climbBonus: 7.2,
      ramPower: 1.25,
      ramKnockback: 8.5,
    };
  }

  return {
    trait: 'swift_stride',
    traitLabel: '旷野远跃驰',
    pose: 'saddle_back',
    trailKind: 'dust',
    trailColorHex: 0xffe066,
    mountScale: landScale,
    riderOffsetY: Number((landScale * 0.27).toFixed(2)),
    riderOffsetBack: 0.14,
    speedMult: 0.98,
    jumpMult: 1.24,
    longJumpBoost: 6.4,
    maxJumps: 1,
    mobilityTags: ['远跳', '疾驰'],
    climbBonus: 5.2,
    ramPower: 1.15,
    ramKnockback: 7.5,
  };
}

function buildMountSpec(
  domain: MountDomain3D,
  species: SpeciesId,
  stage: GrowthStage,
  opts: {
    name?: string;
    level?: number;
    nature?: NatureId;
    spdIv?: number;
    isShiny?: boolean;
    sourceFollowerId?: string;
    isRental?: boolean;
  } = {},
): ActiveMountSpec3D {
  const cat = SPECIES_CATALOG[species];
  const dexId = String(cat?.stageDexNos?.[stage] ?? '025').replace(/^#/, '').replace(/^0+/, '') || '25';
  const name = opts.name || cat?.stageNames?.[stage] || cat?.defaultName || species;
  const spriteUrl = cat?.stageSprites?.[stage]?.static ?? `/sprites/pokemon/${dexId}.png`;
  const visual = resolveMountVisualAndTrait3D(species, stage, domain);

  // Fine-grained individual mount scaling: Species build × Growth Stage × Nature × Level × Speed IV!
  const speciesSpd = SPECIES_MOUNT_SPEED_BIAS[species] ?? 1.0;
  const stageSpd = STAGE_SPEED_MULT[stage];
  const stageRam = STAGE_RAM_MULT[stage];
  const natMod = opts.nature ? NATURE_MOUNT_MOD[opts.nature] : { speed: 1.0, jump: 1.0, ram: 1.0, climb: 0 };
  const lvBonus = 1 + Math.min(0.12, Math.max(0, (opts.level ?? 1) - 1) * 0.004);
  const ivBonus = 1 + Math.min(0.08, Math.max(0, opts.spdIv ?? 15) / 31 * 0.08);

  const finalSpeedMult = Number(
    Math.max(0.72, Math.min(1.85, visual.speedMult * speciesSpd * stageSpd * natMod.speed * lvBonus * ivBonus)).toFixed(2),
  );
  const finalJumpMult = Number(
    Math.max(0.85, Math.min(1.68, visual.jumpMult * natMod.jump)).toFixed(2),
  );
  const finalLongJump = Number(
    Math.max(0, Math.min(13.5, visual.longJumpBoost * natMod.jump)).toFixed(2),
  );
  const finalRamPower = Number((visual.ramPower * stageRam * natMod.ram).toFixed(2));
  const finalClimbBonus = Number(Math.max(1.0, visual.climbBonus + natMod.climb).toFixed(2));
  const isAmphibious = canPokemonLandMount3D(species, stage) && canPokemonSurfMount3D(species, stage);
  const favoredTerrainSummary = describeMountTerrainSpecialty3D(species, stage, domain);
  const natLabel = opts.nature ? `${NATURE_CATALOG[opts.nature]?.name ?? opts.nature}` : '';
  const speedSummary = [natLabel, `速${finalSpeedMult.toFixed(2)}×`, ...visual.mobilityTags.slice(0, 1)].filter(Boolean).join(' · ');

  return {
    domain,
    species,
    stage,
    dexId,
    name,
    spriteUrl,
    isShiny: Boolean(opts.isShiny),
    sourceFollowerId: opts.sourceFollowerId,
    isRental: opts.isRental,
    ...visual,
    isAmphibious,
    favoredTerrainSummary,
    speedMult: finalSpeedMult,
    jumpMult: finalJumpMult,
    longJumpBoost: finalLongJump,
    climbBonus: finalClimbBonus,
    ramPower: finalRamPower,
    nature: opts.nature,
    level: opts.level,
    speedSummary,
  };
}

/**
 * Picks the best large rideable Pokémon mount for Land / Water / Sky from the player's active followers first
 * (seamlessly merging the follower under the trainer!), then owned storage pets.
 * Small Pokémon (e.g. Pikachu, Eevee, Charmander, Pidgey, Munchlax) are strictly excluded.
 */
export function resolveBestMountForDomain3D(params: {
  domain: MountDomain3D;
  followers: MountCandidateInput3D[];
  ownedPets?: PetRecord[];
  preferredSpecies?: SpeciesId | null;
  allowFreeRental?: boolean;
}): ActiveMountSpec3D | null {
  const { domain, followers, ownedPets = [], preferredSpecies, allowFreeRental = false } = params;

  const pool: MountCandidateInput3D[] = [
    ...followers.map((f) => ({ ...f, isFollower: true })),
    ...ownedPets
      .filter((p) => !followers.some((f) => f.id === p.id))
      .map((p) => ({
        id: p.id,
        species: p.species,
        stage: getGrowthStage(p.level ?? 1, p.species),
        name: p.name,
        level: p.level,
        nature: p.nature,
        spdIv: p.ivs?.spd,
        isShiny: p.skin === 'shiny',
        fainted: false,
        isFollower: false,
      })),
  ];

  const isEligible = (c: MountCandidateInput3D): boolean => {
    if (c.fainted) return false;
    if (domain === 'sky') return canPokemonFlyMount3D(c.species, c.stage);
    if (domain === 'water') return canPokemonSurfMount3D(c.species, c.stage);
    return canPokemonLandMount3D(c.species, c.stage);
  };

  const scoreCandidate = (c: MountCandidateInput3D): number => {
    let sc = STAGE_RANK[c.stage] * 40;
    if (c.isFollower) sc += 30;
    if (preferredSpecies && c.species === preferredSpecies) sc += 120;
    if (c.isShiny) sc += 12;
    if (domain === 'land' && ICONIC_LAND_PRIORITY.has(c.species)) sc += 36;
    if (domain === 'water' && ICONIC_WATER_PRIORITY.has(c.species)) sc += 36;
    if (domain === 'sky' && (c.species === 'charmander' || c.species === 'dratini' || c.species === 'pidgey' || c.species === 'bagon')) {
      sc += 34;
    }
    return sc;
  };

  const eligible = pool.filter(isEligible).sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
  if (eligible.length > 0) {
    const best = eligible[0];
    return buildMountSpec(domain, best.species, best.stage, {
      name: best.name,
      level: best.level,
      nature: best.nature,
      spdIv: best.spdIv,
      isShiny: best.isShiny,
      sourceFollowerId: best.isFollower ? best.id : undefined,
      isRental: false,
    });
  }

  // Fallback rental mounts ONLY when explicitly authorized (e.g. debug freeFlight / freeWater cheats)
  if (allowFreeRental && domain === 'land') {
    return buildMountSpec('land', 'ponyta', 'adult', {
      name: '协会烈焰马',
      isRental: true,
    });
  }
  if (allowFreeRental && domain === 'water') {
    return buildMountSpec('water', 'lapras', 'adult', {
      name: '协会拉普拉斯',
      isRental: true,
    });
  }
  if (allowFreeRental && domain === 'sky') {
    return buildMountSpec('sky', 'charmander', 'adult', {
      name: '协会喷火龙',
      isRental: true,
    });
  }
  return null;
}

/**
 * Lists up to 6 distinct LARGE rideable Pokémon options (followers first, then owned box pets)
 * for the long-press Jump mount picker bar. Small Pokémon (Pikachu, Eevee, etc.) are filtered out.
 */
export function listRideableMountOptions3D(params: {
  followers: MountCandidateInput3D[];
  ownedPets?: PetRecord[];
  maxCount?: number;
  allowFreeFlight?: boolean;
  allowFreeWater?: boolean;
}): ActiveMountSpec3D[] {
  const { followers, ownedPets = [], maxCount = 6, allowFreeFlight = false, allowFreeWater = false } = params;
  const rawPool: MountCandidateInput3D[] = [
    ...followers.map((f) => ({ ...f, isFollower: true })),
    ...ownedPets
      .filter((p) => !followers.some((f) => f.id === p.id))
      .map((p) => ({
        id: p.id,
        species: p.species,
        stage: getGrowthStage(p.level ?? 1, p.species),
        name: p.name,
        level: p.level,
        nature: p.nature,
        spdIv: p.ivs?.spd,
        isShiny: p.skin === 'shiny',
        fainted: false,
        isFollower: false,
      })),
  ];

  const out: ActiveMountSpec3D[] = [];
  const seenKeys = new Set<string>();
  for (const c of rawPool) {
    if (c.fainted) continue;
    const domain: MountDomain3D | null = canPokemonFlyMount3D(c.species, c.stage)
      ? 'sky'
      : canPokemonSurfMount3D(c.species, c.stage)
        ? 'water'
        : canPokemonLandMount3D(c.species, c.stage)
          ? 'land'
          : null;
    if (!domain) continue;
    const key = `${c.species}:${c.stage}:${domain}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    out.push(
      buildMountSpec(domain, c.species, c.stage, {
        name: c.name,
        level: c.level,
        nature: c.nature,
        spdIv: c.spdIv,
        isShiny: c.isShiny,
        sourceFollowerId: c.isFollower ? c.id : undefined,
        isRental: false,
      }),
    );
    if (out.length >= maxCount) break;
  }

  if (allowFreeFlight && !out.some((m) => m.domain === 'sky') && out.length < maxCount) {
    out.push(
      buildMountSpec('sky', 'charmander', 'adult', {
        name: '协会喷火龙',
        isRental: true,
      }),
    );
  }
  if (allowFreeWater && !out.some((m) => m.domain === 'water') && out.length < maxCount) {
    out.push(
      buildMountSpec('water', 'lapras', 'adult', {
        name: '协会拉普拉斯',
        isRental: true,
      }),
    );
  }
  return out;
}

/**
 * Evaluates a land/water mount bulldozer ram hit against a regular wild Pokémon when moving fast.
 */
export function evaluateMountRamImpact3D(params: {
  mount: ActiveMountSpec3D;
  moveSpeed: number;
  baseAtk: number;
  isTargetBoss: boolean;
  isTargetTrainer: boolean;
}): { canRam: boolean; dmg: number; knockback: number; stunSec: number; callout: string; color: string } {
  const { mount, moveSpeed, baseAtk, isTargetBoss, isTargetTrainer } = params;
  if (isTargetBoss || isTargetTrainer || moveSpeed < 13.5) {
    return { canRam: false, dmg: 0, knockback: 0, stunSec: 0, callout: '', color: '#ffe066' };
  }
  const dmg = Math.max(12, Math.round(baseAtk * 0.95 * mount.ramPower));
  if (mount.trait === 'heavy_ram') {
    return {
      canRam: true,
      dmg,
      knockback: mount.ramKnockback,
      stunSec: 1.5,
      callout: `💥 ${mount.name} 铁壁撞飞!`,
      color: '#ffa94d',
    };
  }
  if (mount.trait === 'blaze_gallop') {
    return {
      canRam: true,
      dmg,
      knockback: mount.ramKnockback,
      stunSec: 0.9,
      callout: `🔥 ${mount.name} 烈焰踏击!`,
      color: '#ff6b35',
    };
  }
  return {
    canRam: true,
    dmg: Math.round(dmg * 0.8),
    knockback: mount.ramKnockback,
    stunSec: 0.65,
    callout: `💨 ${mount.name} 疾驰撞开!`,
    color: '#ffe066',
  };
}

// ==================== MOUNT & FLIGHT STAMINA SYSTEM ====================
export const BASE_MOUNT_STAMINA = 100;
/** Speed multiplier applied when mount stamina hits 0 (slows mount instead of abruptly dismounting!) */
export const FATIGUED_MOUNT_SPEED_MULT = 0.46;
export const FATIGUED_FLY_SPEED_MULT = 0.44;

export function computeMaxMountStamina3D(labStaminaBonus = 0): number {
  return BASE_MOUNT_STAMINA + Math.max(0, Math.round(labStaminaBonus));
}

export function getMountFatigueSpeedMult3D(params: {
  stamina: number;
  rideMode: 'walk' | 'dash' | 'fly' | 'jet';
  isSurfing: boolean;
  infiniteStamina?: boolean;
}): number {
  if (params.infiniteStamina || params.stamina > 0) return 1.0;
  if (params.rideMode === 'fly' || params.rideMode === 'jet') return FATIGUED_FLY_SPEED_MULT;
  if (params.rideMode === 'dash' || params.isSurfing) return FATIGUED_MOUNT_SPEED_MULT;
  return 1.0;
}

export function stepMountStamina3D(params: {
  stamina: number;
  maxStamina: number;
  rideMode: 'walk' | 'dash' | 'fly' | 'jet';
  isSurfing: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  altitudeAboveGround: number;
  inSafeArea: boolean;
  infiniteStamina?: boolean;
  dt: number;
}): { stamina: number; drainPerSec: number; exhaustedNow: boolean; isFatigued: boolean } {
  const {
    stamina,
    maxStamina,
    rideMode,
    isSurfing,
    isMoving,
    isSprinting,
    altitudeAboveGround,
    inSafeArea,
    infiniteStamina = false,
    dt,
  } = params;

  if (infiniteStamina) {
    return { stamina: maxStamina, drainPerSec: 0, exhaustedNow: false, isFatigued: false };
  }

  const isFlying = rideMode === 'fly' || rideMode === 'jet';
  const isMounted = isFlying || rideMode === 'dash' || isSurfing;

  if (isFlying) {
    // Flight stamina: base hover drain + moving/sprint drain + altitude penalty (higher = faster drain!)
    const baseHover = rideMode === 'jet' ? 9.5 : 4.2;
    const moveDrain = isMoving ? (isSprinting ? 9.2 : 4.5) : 0;
    const altPenalty = Math.min(20, Math.max(0, altitudeAboveGround) * 0.22);
    const drainPerSec = baseHover + moveDrain + altPenalty;
    const next = Math.max(0, stamina - drainPerSec * dt);
    return { stamina: next, drainPerSec, exhaustedNow: stamina > 0 && next <= 0, isFatigued: next <= 0 };
  }

  if (isMounted) {
    // Resting stationary inside Town / Safe Zone gently recovers mount stamina!
    if (inSafeArea && !isMoving && !isSprinting) {
      const recoverRate = 18;
      const next = Math.min(maxStamina, stamina + recoverRate * dt);
      return { stamina: next, drainPerSec: -recoverRate, exhaustedNow: false, isFatigued: next <= 0 };
    }
    // Land / Water mount: gentle idle drain over time, noticeably faster while galloping/sprinting!
    const drainPerSec = isMoving ? (isSprinting ? 8.8 : 5.2) : 1.5;
    const next = Math.max(0, stamina - drainPerSec * dt);
    return { stamina: next, drainPerSec, exhaustedNow: stamina > 0 && next <= 0, isFatigued: next <= 0 };
  }

  // On foot: sprinting lightly uses stamina; walking/standing recovers smoothly (faster in Safe Zone/Town)
  if (isMoving && isSprinting) {
    const drainPerSec = 3.2;
    const next = Math.max(0, stamina - drainPerSec * dt);
    return { stamina: next, drainPerSec, exhaustedNow: false, isFatigued: false };
  }

  const recoverRate = inSafeArea ? 30 : isMoving ? 11.5 : 18.5;
  const next = Math.min(maxStamina, stamina + recoverRate * dt);
  return { stamina: next, drainPerSec: -recoverRate, exhaustedNow: false, isFatigued: false };
}

// ==================== PER-TERRAIN MOUNT SPEED AFFINITY & AMPHIBIOUS BONUS ====================

/** Sea-specialist swimmers that can still lumber onto land (amphibious) but surge dramatically faster once in water! */
const SEA_SPECIALIST_SPECIES = new Set<string>([
  'lapras', 'magikarp', 'horsea', 'shellder', 'staryu', 'tentacool', 'seel', 'wailmer', 'wailord',
  'feebas', 'milotic', 'kyogre', 'carvanha', 'sharpedo', 'spheal', 'walrein', 'mantine', 'dondozo',
  'dracovish', 'arctovish', 'kingdra', 'dewgong', 'cloyster', 'gyarados',
]);

/** Arctic / thick-fur / alpine land Pokémon that excel on snow even without Ice typing */
const SNOW_APT_SPECIES = new Set<string>([
  'sneasel', 'swinub', 'snover', 'cubchoo', 'bergmite', 'amaura', 'lapras', 'seel', 'spheal',
  'articuno', 'kyurem', 'chienpao', 'growlithe', 'munchlax', 'teddiursa', 'stantler', 'wyrdeer', 'sawsbuck',
]);

/** Fast plains/road quadrupeds, bikes & runners */
const PLAINS_ROAD_RUNNER_SPECIES = new Set<string>([
  'ponyta', 'growlithe', 'tauros', 'houndour', 'shinx', 'absol', 'blitzle', 'zebstrika',
  'mudbray', 'mudsdale', 'gogoat', 'cyclizar', 'koraidon', 'miraidon', 'raikou', 'entei', 'suicune',
  'scorbunny', 'cinderace', 'riolu', 'lucario', 'lycanroc', 'sawsbuck', 'pyroar',
]);

function hasSpeciesTypeTag(species: SpeciesId, el: string, zhKeyword: string): boolean {
  const meta = SPECIES_CATALOG[species];
  if (!meta) return false;
  return meta.element === el || Boolean(meta.typeLabel?.includes(zhKeyword));
}

export function resolveMountTerrainKind3D(params: {
  isFlying: boolean;
  isSurfing: boolean;
  biome: string;
  isOnRoad: boolean;
  isSnowWeather: boolean;
  groundElevation: number;
  slope?: number;
}): MountTerrainKind3D {
  if (params.isFlying) return 'sky';
  if (params.isSurfing) return 'water';
  if (params.isSnowWeather || params.biome === 'sky_glacier') return 'snow';
  if (params.biome === 'cinnabar_isle') return 'volcano';
  if (params.biome === 'rocky_desert') return 'desert';
  if (params.isOnRoad) return 'road';
  if (params.biome === 'storm_coast') return 'coast';
  if ((params.slope ?? 0) >= 0.42 || params.groundElevation >= 14) return 'mountain';
  return 'grassland';
}

export function describeMountTerrainSpecialty3D(
  species: SpeciesId,
  stage: GrowthStage,
  domain?: MountDomain3D,
): string {
  const amphibious = canPokemonLandMount3D(species, stage) && canPokemonSurfMount3D(species, stage);
  const isIce = hasSpeciesTypeTag(species, 'ice', '冰') || SNOW_APT_SPECIES.has(species);
  const isWater = hasSpeciesTypeTag(species, 'water', '水');
  const isGroundOrRock =
    hasSpeciesTypeTag(species, 'ground', '地面') || hasSpeciesTypeTag(species, 'rock', '岩石');
  const isFire = hasSpeciesTypeTag(species, 'fire', '火');
  const isGrass = hasSpeciesTypeTag(species, 'grass', '草');
  const isElecOrSteel =
    hasSpeciesTypeTag(species, 'electric', '电') || hasSpeciesTypeTag(species, 'steel', '钢');

  if (domain === 'sky') return isIce ? '苍穹/雪原加速' : '苍穹御风';
  if (amphibious && isIce) return '水陆两栖·海上/雪地加速';
  if (amphibious || isWater) return '水陆两栖·海上更快';
  if (isIce) return '雪地疾滑加速';
  if (isGroundOrRock) return '沙漠/山地加速';
  if (isFire) return '原野/火山加速';
  if (isGrass) return '草原/林野加速';
  if (isElecOrSteel || PLAINS_ROAD_RUNNER_SPECIES.has(species)) return '大道/陆地加速';
  return '陆地稳步疾驰';
}

function fmtPctTag(baseLabel: string, mult: number): string {
  const pct = Math.round((mult - 1) * 100);
  if (pct > 0) return `${baseLabel} +${pct}%`;
  if (pct < 0) return `${baseLabel} ${pct}%`;
  return baseLabel;
}

/**
 * Evaluates a mount's speed multiplier and HUD label on the current 3D terrain.
 * - Amphibious water mounts (Lapras, Blastoise, Gyarados, Swampert, Suicune, etc.) work on BOTH land & sea and surge much faster in water!
 * - Ice / arctic mounts glide fast on snow (`+28%~+32%`), while non-arctic mounts feel mild snow drag (`-12%`).
 * - Ground / Rock mounts excel in desert & mountain terrain; Grass / plains steeds excel on grassland & roads!
 */
export function evaluateMountTerrainAffinity3D(params: {
  species: SpeciesId;
  stage: GrowthStage;
  terrain: MountTerrainKind3D;
  weatherKind?: string;
}): MountTerrainAffinity3D {
  const { species, stage, terrain, weatherKind } = params;
  const isWater = hasSpeciesTypeTag(species, 'water', '水');
  const isIce = hasSpeciesTypeTag(species, 'ice', '冰');
  const isFire = hasSpeciesTypeTag(species, 'fire', '火');
  const isGrass = hasSpeciesTypeTag(species, 'grass', '草');
  const isGround = hasSpeciesTypeTag(species, 'ground', '地面');
  const isRock = hasSpeciesTypeTag(species, 'rock', '岩石');
  const isSteel = hasSpeciesTypeTag(species, 'steel', '钢');
  const isElectric = hasSpeciesTypeTag(species, 'electric', '电');
  const isFighting = hasSpeciesTypeTag(species, 'fighting', '格斗');
  const isDragon = hasSpeciesTypeTag(species, 'dragon', '龙');
  const isFlying = hasSpeciesTypeTag(species, 'flying', '飞行') || canPokemonFly(species, stage);
  const isBugOrFairy =
    hasSpeciesTypeTag(species, 'bug', '虫') || hasSpeciesTypeTag(species, 'fairy', '妖精');
  const isSeaSpecialist = SEA_SPECIALIST_SPECIES.has(species);
  const isSnowApt = isIce || SNOW_APT_SPECIES.has(species);
  const isPlainsRunner = PLAINS_ROAD_RUNNER_SPECIES.has(species);

  const make = (mult: number, baseLabel: string): MountTerrainAffinity3D => ({
    terrain,
    mult: Number(mult.toFixed(2)),
    label: fmtPctTag(baseLabel, mult),
    isBonus: mult > 1.03,
    isPenalty: mult < 0.96,
  });

  if (terrain === 'water') {
    if (isWater && isSeaSpecialist) return make(1.38, '海上疾航');
    if (isWater) return make(1.30, '水陆两栖·海速');
    if (isIce) return make(1.16, '踏冰破浪');
    return make(1.0, '水面航行');
  }

  if (terrain === 'snow') {
    if (isIce) return make(1.32, '雪地疾滑');
    if (isSnowApt) return make(1.16, '踏雪稳行');
    if (isFire) return make(1.04, '暖焰融雪');
    if (isSteel || isRock) return make(0.95, '踏雪缓行');
    return make(0.88, '深雪略滞');
  }

  if (terrain === 'desert') {
    if (isGround || isRock) return make(1.26, '沙海疾驰');
    if (isFire || isSteel) return make(1.14, '热沙适应');
    if (isWater || isIce) return make(0.88, '燥沙略缓');
    return make(0.96, '沙地行进');
  }

  if (terrain === 'volcano') {
    if (isFire) return make(1.30, '烈焰灼驰');
    if (isRock || isGround || isDragon) return make(1.22, '熔岩适应');
    if (isIce || isGrass) return make(0.85, '炽地略缓');
    return make(0.95, '火山行进');
  }

  if (terrain === 'mountain') {
    if (isRock || isGround || isFighting || isSteel) return make(1.24, '山地攀行');
    if (isPlainsRunner || isIce) return make(1.12, '山脊腾跃');
    if (isSeaSpecialist) return make(0.84, '陆行略缓');
    return make(1.0, '山地行进');
  }

  if (terrain === 'coast') {
    if (isWater && isSeaSpecialist) return make(1.12, '临海提速');
    if (isWater || isGround) return make(1.20, '踏滩疾走');
    if (isPlainsRunner) return make(1.10, '海岸驰骋');
    return make(1.0, '海岸行进');
  }

  if (terrain === 'road') {
    if (isSeaSpecialist) return make(0.86, '陆行略缓');
    if (isElectric || isSteel || isPlainsRunner) return make(1.22, '大道全速');
    return make(1.10, '大道提速');
  }

  if (terrain === 'sky') {
    if (weatherKind === 'windy' && (isFlying || isDragon)) return make(1.18, '顺风翱翔');
    if (isFlying || isDragon) return make(1.06, '苍穹御风');
    return make(1.0, '高空巡航');
  }

  // grassland / forest / plains
  if (isSeaSpecialist) return make(0.84, '陆行略缓');
  if (isGrass || isBugOrFairy) return make(1.24, '林野疾奔');
  if (isPlainsRunner || isFire || isElectric) return make(1.18, '原野飞驰');
  if (isWater) return make(1.02, '水陆两栖');
  return make(1.06, '陆地疾行');
}
