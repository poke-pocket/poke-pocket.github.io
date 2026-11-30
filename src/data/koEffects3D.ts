import type { PokemonElement } from '../types/pet';
import { SURVIVOR_SKILLS, type PokemonType18, type SurvivorSkillId } from './survivorsTactics';

export type KoElementThemeId =
  | 'fire'
  | 'electric'
  | 'ice'
  | 'water'
  | 'grass_bug'
  | 'psychic_fairy'
  | 'ghost_dark'
  | 'dragon_stellar'
  | 'earth_steel'
  | 'poison'
  | 'wind_fight';

export type KoExitStyle =
  | 'launch_tumble'
  | 'team_rocket_blast'
  | 'shock_jolt_pop'
  | 'elemental_dissolve'
  | 'dizzy_bounce';

export type KoParticleKey =
  | 'emberPuff'
  | 'electricSpark'
  | 'iceShard'
  | 'waterDrop'
  | 'leafPetal'
  | 'heartSpark'
  | 'shadowWisp'
  | 'starGlint'
  | 'koPuff';

export type KoDecalKey =
  | 'fireBlastDecal'
  | 'electricRingDecal'
  | 'iceFrostDecal'
  | 'waterWaveDecal'
  | 'healCircleDecal'
  | 'arcaneRingDecal'
  | 'groundCraterDecal'
  | 'poisonPoolDecal';

export interface KoHitContext {
  skillId?: SurvivorSkillId;
  hitType?: PokemonType18;
  isCrit?: boolean;
  isPhysical?: boolean;
  kbDirX?: number;
  kbDirZ?: number;
}

export interface KoVisualChoreography {
  theme: KoElementThemeId;
  exitStyle: KoExitStyle;
  primaryHex: number;
  accentHex: number;
  primaryParticle: KoParticleKey;
  secondaryParticle: KoParticleKey;
  decalKey: KoDecalKey;
  useSlashBurst: boolean;
  useVortex: boolean;
  useShockwave: boolean;
  useMiniArcs: boolean;
  useIceShards: boolean;
  useAuraColumn: boolean;
  exitDuration: number;
  particleCount: number;
  hitstopSec: number;
}

const ELEMENT_TO_TYPE18: Record<PokemonElement, PokemonType18> = {
  fire: 'fire',
  water: 'water',
  grass: 'grass',
  electric: 'electric',
  psychic: 'psychic',
  ghost: 'ghost',
  dragon: 'dragon',
  fairy: 'fairy',
  normal: 'normal',
};

export function resolveKoElementTheme(params: {
  skillId?: SurvivorSkillId;
  hitType?: PokemonType18;
  targetElement?: PokemonElement;
}): KoElementThemeId {
  const skillType = params.skillId ? SURVIVOR_SKILLS[params.skillId]?.pokemonType : undefined;
  const pType: PokemonType18 =
    params.hitType ??
    skillType ??
    (params.targetElement ? (ELEMENT_TO_TYPE18[params.targetElement] ?? 'normal') : 'normal');

  switch (pType) {
    case 'fire':
      return 'fire';
    case 'electric':
      return 'electric';
    case 'ice':
      return 'ice';
    case 'water':
      return 'water';
    case 'grass':
    case 'bug':
      return 'grass_bug';
    case 'psychic':
    case 'fairy':
      return 'psychic_fairy';
    case 'ghost':
    case 'dark':
      return 'ghost_dark';
    case 'dragon':
    case 'stellar':
      return 'dragon_stellar';
    case 'rock':
    case 'ground':
    case 'steel':
      return 'earth_steel';
    case 'poison':
      return 'poison';
    case 'flying':
    case 'fighting':
    case 'normal':
    default:
      return 'wind_fight';
  }
}

interface ThemeVisualSpec {
  primaryHex: number;
  accentHex: number;
  primaryParticle: KoParticleKey;
  secondaryParticle: KoParticleKey;
  decalKey: KoDecalKey;
  useSlashBurst: boolean;
  useVortex: boolean;
  useShockwave: boolean;
  useMiniArcs: boolean;
  useIceShards: boolean;
  useAuraColumn: boolean;
}

const THEME_SPECS: Record<KoElementThemeId, ThemeVisualSpec> = {
  fire: {
    primaryHex: 0xff6b2b,
    accentHex: 0xffd43b,
    primaryParticle: 'emberPuff',
    secondaryParticle: 'starGlint',
    decalKey: 'fireBlastDecal',
    useSlashBurst: false,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
  electric: {
    primaryHex: 0xffd43b,
    accentHex: 0xfff3bf,
    primaryParticle: 'electricSpark',
    secondaryParticle: 'starGlint',
    decalKey: 'electricRingDecal',
    useSlashBurst: true,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: true,
    useIceShards: false,
    useAuraColumn: false,
  },
  ice: {
    primaryHex: 0x66d9e8,
    accentHex: 0xe3fafc,
    primaryParticle: 'iceShard',
    secondaryParticle: 'starGlint',
    decalKey: 'iceFrostDecal',
    useSlashBurst: false,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: true,
    useAuraColumn: false,
  },
  water: {
    primaryHex: 0x339af0,
    accentHex: 0xa5d8ff,
    primaryParticle: 'waterDrop',
    secondaryParticle: 'starGlint',
    decalKey: 'waterWaveDecal',
    useSlashBurst: false,
    useVortex: true,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
  grass_bug: {
    primaryHex: 0x51cf66,
    accentHex: 0xb2f2bb,
    primaryParticle: 'leafPetal',
    secondaryParticle: 'starGlint',
    decalKey: 'healCircleDecal',
    useSlashBurst: true,
    useVortex: true,
    useShockwave: false,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
  psychic_fairy: {
    primaryHex: 0xf06595,
    accentHex: 0xffdeeb,
    primaryParticle: 'heartSpark',
    secondaryParticle: 'starGlint',
    decalKey: 'arcaneRingDecal',
    useSlashBurst: false,
    useVortex: true,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: true,
  },
  ghost_dark: {
    primaryHex: 0x845ef7,
    accentHex: 0xd0bfff,
    primaryParticle: 'shadowWisp',
    secondaryParticle: 'starGlint',
    decalKey: 'arcaneRingDecal',
    useSlashBurst: false,
    useVortex: true,
    useShockwave: false,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: true,
  },
  dragon_stellar: {
    primaryHex: 0x5c7cfa,
    accentHex: 0xffe066,
    primaryParticle: 'starGlint',
    secondaryParticle: 'emberPuff',
    decalKey: 'arcaneRingDecal',
    useSlashBurst: true,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: true,
  },
  earth_steel: {
    primaryHex: 0xd9822b,
    accentHex: 0xf8f9fa,
    primaryParticle: 'koPuff',
    secondaryParticle: 'starGlint',
    decalKey: 'groundCraterDecal',
    useSlashBurst: true,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
  poison: {
    primaryHex: 0xbe4bdb,
    accentHex: 0xe599f7,
    primaryParticle: 'shadowWisp',
    secondaryParticle: 'waterDrop',
    decalKey: 'poisonPoolDecal',
    useSlashBurst: false,
    useVortex: true,
    useShockwave: false,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
  wind_fight: {
    primaryHex: 0xffa94d,
    accentHex: 0xffe066,
    primaryParticle: 'starGlint',
    secondaryParticle: 'koPuff',
    decalKey: 'groundCraterDecal',
    useSlashBurst: true,
    useVortex: false,
    useShockwave: true,
    useMiniArcs: false,
    useIceShards: false,
    useAuraColumn: false,
  },
};

export function pickKoExitStyle(params: {
  theme: KoElementThemeId;
  isCrit?: boolean;
  isPhysical?: boolean;
  isOverkill?: boolean;
  rng?: () => number;
}): KoExitStyle {
  const { theme, isCrit = false, isPhysical = false, isOverkill = false, rng = Math.random } = params;
  const r = rng();

  // Signature elemental reactions first, with lively variety so consecutive kills never feel identical!
  if (theme === 'electric' || theme === 'ice') {
    if (r < 0.52) return 'shock_jolt_pop';
    if (r < 0.78) return isCrit || isOverkill ? 'team_rocket_blast' : 'launch_tumble';
    return 'elemental_dissolve';
  }
  if (theme === 'ghost_dark' || theme === 'psychic_fairy' || theme === 'poison') {
    if (r < 0.50) return 'elemental_dissolve';
    if (r < 0.76) return 'team_rocket_blast';
    return 'dizzy_bounce';
  }
  if (theme === 'fire' || theme === 'water' || theme === 'grass_bug') {
    if (r < 0.34) return 'elemental_dissolve';
    if (r < 0.64) return 'launch_tumble';
    if (r < 0.84) return 'team_rocket_blast';
    return 'dizzy_bounce';
  }
  if (isCrit || isOverkill) {
    if (r < 0.48) return 'team_rocket_blast';
    if (r < 0.85) return 'launch_tumble';
    return 'dizzy_bounce';
  }
  if (isPhysical || theme === 'earth_steel' || theme === 'wind_fight') {
    if (r < 0.50) return 'launch_tumble';
    if (r < 0.78) return 'dizzy_bounce';
    return 'team_rocket_blast';
  }
  // Dragon / stellar and general fallback
  if (r < 0.40) return 'team_rocket_blast';
  if (r < 0.72) return 'launch_tumble';
  if (r < 0.88) return 'elemental_dissolve';
  return 'dizzy_bounce';
}

export function resolveKoChoreography3D(params: {
  koCtx?: KoHitContext;
  targetElement?: PokemonElement;
  isBoss?: boolean;
  isShiny?: boolean;
  isEliteOrEpic?: boolean;
  isOverkill?: boolean;
  rng?: () => number;
}): KoVisualChoreography {
  const {
    koCtx,
    targetElement,
    isBoss = false,
    isShiny = false,
    isEliteOrEpic = false,
    isOverkill = false,
    rng = Math.random,
  } = params;

  const skillMeta = koCtx?.skillId ? SURVIVOR_SKILLS[koCtx.skillId] : undefined;
  const isPhysical = koCtx?.isPhysical ?? skillMeta?.damageClass === 'physical';
  const theme = resolveKoElementTheme({
    skillId: koCtx?.skillId,
    hitType: koCtx?.hitType,
    targetElement,
  });
  const spec = THEME_SPECS[theme];
  const exitStyle = pickKoExitStyle({
    theme,
    isCrit: koCtx?.isCrit,
    isPhysical,
    isOverkill,
    rng,
  });

  const durationByStyle: Record<KoExitStyle, number> = {
    launch_tumble: 0.62,
    team_rocket_blast: 0.68,
    shock_jolt_pop: 0.56,
    elemental_dissolve: 0.58,
    dizzy_bounce: 0.64,
  };

  const isSpecialTarget = isBoss || isShiny || isEliteOrEpic;
  const particleCount = isBoss ? 14 : isSpecialTarget ? 10 : 7;
  const hitstopSec = isBoss ? 0.07 : isSpecialTarget ? 0.048 : koCtx?.isCrit ? 0.026 : 0;

  return {
    theme,
    exitStyle,
    primaryHex: spec.primaryHex,
    accentHex: isSpecialTarget ? 0xffe066 : spec.accentHex,
    primaryParticle: spec.primaryParticle,
    secondaryParticle: isSpecialTarget ? 'starGlint' : spec.secondaryParticle,
    decalKey: spec.decalKey,
    useSlashBurst: spec.useSlashBurst,
    useVortex: spec.useVortex || isBoss,
    useShockwave: spec.useShockwave || isSpecialTarget,
    useMiniArcs: spec.useMiniArcs,
    useIceShards: spec.useIceShards,
    useAuraColumn: spec.useAuraColumn || isBoss || isShiny,
    exitDuration: durationByStyle[exitStyle],
    particleCount,
    hitstopSec,
  };
}
