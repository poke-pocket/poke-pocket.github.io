import { SPECIES_CATALOG, canPokemonFly, canPokemonSurf, getGrowthStage } from './catalog';
import { NATURE_CATALOG } from './catalog/naturesAndMetrics';
import type { GrowthStage, NatureId, PetRecord, SpeciesId } from '../types/pet';

export type MountDomain3D = 'land' | 'water' | 'sky';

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

export function canPokemonJetCruise3D(species: SpeciesId, stage: GrowthStage): boolean {
  if (!canPokemonFly(species, stage)) return false;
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
  'pikachu', 'eevee', 'scyther', 'sneasel', 'absol', 'riolu', 'shinx', 'meowth', 'mankey', 'ekans', 'espeon', 'umbreon', 'jolteon',
]);

const ICONIC_LAND_PRIORITY = new Set<string>([
  'growlithe', 'ponyta', 'munchlax', 'onix', 'rhyhorn', 'larvitar', 'gible', 'houndour', 'absol', 'riolu', 'eevee', 'scyther',
]);

const ICONIC_WATER_PRIORITY = new Set<string>([
  'lapras', 'magikarp', 'squirtle', 'staryu', 'horsea', 'poliwag', 'vaporeon', 'marill', 'shellder',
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
  | 'climbBonus'
  | 'ramPower'
  | 'ramKnockback'
> {
  const el: string = SPECIES_CATALOG[species]?.element ?? 'normal';

  if (domain === 'sky') {
    const isFiery = el === 'fire' || species === 'charmander';
    const isDragon = el === 'dragon' || species === 'dratini' || species === 'bagon' || species === 'gible';
    return {
      trait: 'sky_soar',
      traitLabel: isFiery ? '烈焰展翼' : isDragon ? '龙翼巡航' : '苍穹滑翔',
      pose: 'wing_back',
      trailKind: isFiery ? 'flame' : 'wind',
      trailColorHex: isFiery ? 0xff922b : isDragon ? 0x66d9e8 : 0xe7f5ff,
      mountScale: stage === 'adult' ? 3.9 : 3.25,
      riderOffsetY: stage === 'adult' ? 1.12 : 0.92,
      riderOffsetBack: 0.16,
      speedMult: isDragon ? 1.1 : 1.0,
      jumpMult: 1.25,
      climbBonus: 8.0,
      ramPower: 1.2,
      ramKnockback: 6.0,
    };
  }

  if (domain === 'water') {
    const isShellOrGiant = species === 'lapras' || species === 'squirtle' || species === 'magikarp';
    return {
      trait: 'tidal_surf',
      traitLabel: species === 'lapras' ? '冰海稳航' : species === 'magikarp' ? '暴鲤破浪' : '踏浪疾航',
      pose: isShellOrGiant ? 'surf_shell' : 'saddle_back',
      trailKind: 'water',
      trailColorHex: 0x4dabf7,
      mountScale: isShellOrGiant ? 3.55 : 3.05,
      riderOffsetY: isShellOrGiant ? 1.08 : 0.88,
      riderOffsetBack: 0.14,
      speedMult: species === 'lapras' || (species === 'magikarp' && stage === 'adult') ? 1.1 : 0.98,
      jumpMult: 1.15,
      climbBonus: 2.0,
      ramPower: 1.15,
      ramKnockback: 7.5,
    };
  }

  // Land mounts: 4 authentic tactile mount archetypes!
  if (HEAVY_RAM_SPECIES.has(species) || el === 'rock' || el === 'steel' || el === 'ground') {
    const isBelly = species === 'munchlax';
    const isCrest = species === 'onix';
    return {
      trait: 'heavy_ram',
      traitLabel: isBelly ? '肚皮霸体撞' : isCrest ? '巨岩顶冠冲' : '铁壁重装撞',
      pose: isBelly ? 'belly_cling' : isCrest ? 'head_crest' : 'saddle_back',
      trailKind: 'rock',
      trailColorHex: 0xd9822b,
      mountScale: stage === 'adult' ? 3.85 : 3.25,
      riderOffsetY: isCrest ? 1.48 : isBelly ? 1.32 : 1.08,
      riderOffsetBack: 0.18,
      speedMult: 0.9,
      jumpMult: 1.05,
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
      mountScale: stage === 'adult' ? 3.45 : 2.95,
      riderOffsetY: stage === 'adult' ? 1.06 : 0.88,
      riderOffsetBack: 0.15,
      speedMult: isEliteFireSteed ? 1.16 : 1.04,
      jumpMult: 1.22,
      climbBonus: 5.8,
      ramPower: 1.65,
      ramKnockback: 10.5,
    };
  }

  if (AGILE_LEAP_SPECIES.has(species) || el === 'electric' || el === 'dark' || el === 'fighting') {
    return {
      trait: 'agile_leap',
      traitLabel: el === 'electric' ? '迅雷腾跃' : '灵动攀跃',
      pose: 'saddle_back',
      trailKind: el === 'electric' ? 'spark' : 'dust',
      trailColorHex: el === 'electric' ? 0xffd43b : 0xb2f2bb,
      mountScale: stage === 'adult' ? 3.15 : 2.8,
      riderOffsetY: stage === 'adult' ? 0.94 : 0.82,
      riderOffsetBack: 0.14,
      speedMult: 1.03,
      jumpMult: 1.42,
      climbBonus: 7.2,
      ramPower: 1.25,
      ramKnockback: 8.5,
    };
  }

  return {
    trait: 'swift_stride',
    traitLabel: '旷野疾驰',
    pose: 'saddle_back',
    trailKind: 'dust',
    trailColorHex: 0xffe066,
    mountScale: stage === 'adult' ? 3.3 : 2.9,
    riderOffsetY: stage === 'adult' ? 1.0 : 0.86,
    riderOffsetBack: 0.14,
    speedMult: 0.98,
    jumpMult: 1.18,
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
    Math.max(0.85, Math.min(1.65, visual.jumpMult * natMod.jump)).toFixed(2),
  );
  const finalRamPower = Number((visual.ramPower * stageRam * natMod.ram).toFixed(2));
  const finalClimbBonus = Number(Math.max(1.0, visual.climbBonus + natMod.climb).toFixed(2));
  const natLabel = opts.nature ? `${NATURE_CATALOG[opts.nature]?.name ?? opts.nature}` : '';
  const speedSummary = [natLabel, `速${finalSpeedMult.toFixed(2)}×`].filter(Boolean).join(' · ');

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
    speedMult: finalSpeedMult,
    jumpMult: finalJumpMult,
    climbBonus: finalClimbBonus,
    ramPower: finalRamPower,
    nature: opts.nature,
    level: opts.level,
    speedSummary,
  };
}

/**
 * Picks the best Pokémon mount for Land / Water / Sky from the player's active followers first (seamlessly merging the follower under the trainer!),
 * then falls back to any owned Pokémon in storage (`ownedPets`), and for Land falls back to a Guild Rental Rapidash if needed.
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
    if (domain === 'sky') return canPokemonFly(c.species, c.stage);
    if (domain === 'water') return canPokemonSurf(c.species);
    // Land: prefer non-tiny aquatic fish; almost all terrestrial species (especially teen/adult) can carry!
    if (c.species === 'magikarp' && c.stage === 'baby') return false;
    return true;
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

  // Fallback rental mounts when free cheat is active OR for basic Land riding so players always have a crisp mount visual!
  if (domain === 'land') {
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
 * Lists up to 6 distinct rideable Pokémon options (followers first, then owned box pets, plus Guild Rental fallback)
 * for the long-press Jump mount picker bar.
 */
export function listRideableMountOptions3D(params: {
  followers: MountCandidateInput3D[];
  ownedPets?: PetRecord[];
  maxCount?: number;
}): ActiveMountSpec3D[] {
  const { followers, ownedPets = [], maxCount = 6 } = params;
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
    if (c.species === 'magikarp' && c.stage === 'baby') continue;
    const domain: MountDomain3D = canPokemonFly(c.species, c.stage)
      ? 'sky'
      : canPokemonSurf(c.species)
        ? 'water'
        : 'land';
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

  if (out.length === 0) {
    out.push(
      buildMountSpec('land', 'ponyta', 'adult', {
        name: '协会烈焰马',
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

export function computeMaxMountStamina3D(labStaminaBonus = 0): number {
  return BASE_MOUNT_STAMINA + Math.max(0, Math.round(labStaminaBonus));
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
}): { stamina: number; drainPerSec: number; exhaustedNow: boolean } {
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
    return { stamina: maxStamina, drainPerSec: 0, exhaustedNow: false };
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
    return { stamina: next, drainPerSec, exhaustedNow: stamina > 0 && next <= 0 };
  }

  if (isMounted) {
    // Land / Water mount: gentle idle drain over time, noticeably faster while galloping/sprinting!
    const drainPerSec = isMoving ? (isSprinting ? 8.8 : 5.2) : 1.8;
    const next = Math.max(0, stamina - drainPerSec * dt);
    return { stamina: next, drainPerSec, exhaustedNow: stamina > 0 && next <= 0 };
  }

  // On foot: sprinting lightly uses stamina; walking/standing recovers smoothly (faster in Safe Zone/Town)
  if (isMoving && isSprinting) {
    const drainPerSec = 3.2;
    const next = Math.max(0, stamina - drainPerSec * dt);
    return { stamina: next, drainPerSec, exhaustedNow: false };
  }

  const recoverRate = inSafeArea ? 30 : isMoving ? 11.5 : 18.5;
  const next = Math.min(maxStamina, stamina + recoverRate * dt);
  return { stamina: next, drainPerSec: -recoverRate, exhaustedNow: false };
}
