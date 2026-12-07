import type { PixelIconName } from '../data/pixelIcons';
import type { NationalDexSpeciesId } from './nationalDexSpecies';

export type SpeciesId =
  | 'pikachu'
  | 'charmander'
  | 'bulbasaur'
  | 'squirtle'
  | 'eevee'
  | 'jigglypuff'
  | 'psyduck'
  | 'meowth'
  | 'gastly'
  | 'munchlax'
  | 'dratini'
  | 'mew'
  | 'caterpie'
  | 'pidgey'
  | 'vulpix'
  | 'diglett'
  | 'growlithe'
  | 'abra'
  | 'machop'
  | 'geodude'
  | 'scyther'
  | 'magikarp'
  | 'lapras'
  | 'mewtwo'
  | 'weedle'
  | 'sandshrew'
  | 'nidoran'
  | 'clefairy'
  | 'oddish'
  | 'poliwag'
  | 'ponyta'
  | 'slowpoke'
  | 'magnemite'
  | 'shellder'
  | 'onix'
  | 'cubone'
  | 'rhyhorn'
  | 'chansey'
  | 'horsea'
  | 'staryu'
  | 'electabuzz'
  | 'magmar'
  | 'porygon'
  | 'aerodactyl'
  | 'articuno'
  | 'zapdos'
  | 'moltres'
  | 'rattata'
  | 'spearow'
  | 'ekans'
  | 'nidoranf'
  | 'zubat'
  | 'paras'
  | 'venonat'
  | 'mankey'
  | 'bellsprout'
  | 'tentacool'
  | 'farfetchd'
  | 'doduo'
  | 'seel'
  | 'grimer'
  | 'drowzee'
  | 'krabby'
  | 'voltorb'
  | 'exeggcute'
  | 'hitmonlee'
  | 'hitmonchan'
  | 'lickitung'
  | 'koffing'
  | 'tangela'
  | 'kangaskhan'
  | 'goldeen'
  | 'mrmime'
  | 'jynx'
  | 'pinsir'
  | 'tauros'
  | 'ditto'
  | 'vaporeon'
  | 'jolteon'
  | 'flareon'
  | 'omanyte'
  | 'kabuto'
  | 'hooh'
  | 'spinda'
  | 'chimchar'
  | 'bronzor'
  | 'tepig'
  | 'mienfoo'
  | 'pancham'
  | 'drampa'
  | 'kubfu'
  | 'wochien'
  | 'chienpao'
  | 'tinglu'
  | 'chiyu'
  // Gen 2 (Johto)
  | 'chikorita'
  | 'cyndaquil'
  | 'totodile'
  | 'togepi'
  | 'mareep'
  | 'marill'
  | 'wooper'
  | 'murkrow'
  | 'heracross'
  | 'sneasel'
  | 'teddiursa'
  | 'houndour'
  | 'suicune'
  | 'larvitar'
  | 'lugia'
  | 'celebi'
  // Gen 3 (Hoenn)
  | 'treecko'
  | 'torchic'
  | 'mudkip'
  | 'ralts'
  | 'skitty'
  | 'aron'
  | 'swablu'
  | 'feebas'
  | 'absol'
  | 'snorunt'
  | 'bagon'
  | 'beldum'
  | 'latias'
  | 'latios'
  | 'kyogre'
  | 'groudon'
  | 'rayquaza'
  | 'jirachi'
  // Gen 4 (Sinnoh)
  | 'turtwig'
  | 'piplup'
  | 'shinx'
  | 'buneary'
  | 'gible'
  | 'riolu'
  | 'snover'
  | 'leafeon'
  | 'glaceon'
  | 'rotom'
  | 'dialga'
  | 'palkia'
  | 'darkrai'
  // Gen 5 (Unova)
  | 'snivy'
  | 'oshawott'
  | 'drilbur'
  | 'cottonee'
  | 'zorua'
  | 'minccino'
  | 'litwick'
  | 'axew'
  | 'deino'
  | 'larvesta'
  // Gen 6 (Kalos)
  | 'chespin'
  | 'fennekin'
  | 'froakie'
  | 'sylveon'
  | 'goomy'
  // Gen 7 (Alola)
  | 'rowlet'
  | 'litten'
  | 'popplio'
  | 'mimikyu'
  // Gen 8 (Galar)
  | 'grookey'
  | 'scorbunny'
  | 'sobble'
  | 'rookidee'
  | 'dreepy'
  // Gen 9 (Paldea)
  | 'sprigatito'
  | 'fuecoco'
  | 'quaxly'
  | 'charcadet'
  | 'tinkatink'
  | NationalDexSpeciesId;

export type PokemonElement =
  | 'electric'
  | 'fire'
  | 'grass'
  | 'water'
  | 'normal'
  | 'fairy'
  | 'ghost'
  | 'dragon'
  | 'psychic';

export type RarityTier = 'R' | 'SR' | 'SSR';

export type GachaBoxId = 'normal_box' | 'great_box' | 'master_box';

export type GrowthStage = 'baby' | 'teen' | 'adult';

export type PetMood =
  | 'ecstatic'
  | 'happy'
  | 'normal'
  | 'hungry'
  | 'sleepy'
  | 'dirty'
  | 'sick'
  | 'sleeping';

export type ActionAnim =
  | 'idle'
  | 'happy'
  | 'patting'
  | 'recalling'
  | 'eating'
  | 'bathing'
  | 'playing'
  | 'sleeping'
  | 'medicine'
  | 'levelup';

export type ShellThemeId =
  | 'pikachu_yellow'
  | 'pokeball_red'
  | 'crystal_blue'
  | 'gengar_purple'
  | 'charizard_flame'
  | 'bulbasaur_mint'
  | 'mew_sakura'
  | 'rayquaza_emerald';

export type RoomThemeId =
  | 'pokeball_room'
  | 'premierball_room'
  | 'healball_room'
  | 'greatball_room'
  | 'netball_room'
  | 'nestball_room'
  | 'diveball_room'
  | 'repeatball_room'
  | 'timerball_room'
  | 'quickball_room'
  | 'moonball_room'
  | 'friendball_room'
  | 'ultraball_room'
  | 'duskball_room'
  | 'luxuryball_room'
  | 'masterball_room';

export type AccessoryId =
  | 'none'
  | 'sprout'
  | 'bow'
  | 'charcoal'
  | 'mystic_water'
  | 'magnet'
  | 'silk_scarf'
  | 'scarf'
  | 'metronome'
  | 'shades'
  | 'focus_band'
  | 'quick_claw'
  | 'focus_sash'
  | 'tophat'
  | 'scope_lens'
  | 'everstone'
  | 'bright_powder'
  | 'shell_bell'
  | 'destiny_knot'
  | 'leftovers'
  | 'life_orb'
  | 'crown'
  | 'exp_share'
  | 'amulet_coin'
  | 'lucky_egg'
  | 'assault_vest'
  | 'eviolite'
  | 'choice_band'
  | 'choice_specs'
  | 'rocky_helmet'
  | 'expert_belt'
  | 'weakness_policy'
  | 'dragon_fang'
  | 'spell_tag'
  | 'twisted_spoon'
  | 'never_melt_ice'
  | 'metal_coat';

export type FoodId =
  | 'oran_berry'
  | 'pecha_berry'
  | 'cheri_berry'
  | 'chesto_berry'
  | 'rawst_berry'
  | 'aspear_berry'
  | 'razz_berry'
  | 'leppa_berry'
  | 'sitrus_berry'
  | 'pinap_berry'
  | 'fresh_water'
  | 'soda_pop'
  | 'moomoo_milk'
  | 'lemonade'
  | 'lum_berry'
  | 'pokepuff'
  | 'old_gateau'
  | 'casteliacone'
  | 'curry'
  | 'lumiose_galette'
  | 'big_malasada'
  | 'rage_candy'
  | 'max_honey'
  | 'rare_candy';

export interface CaptureRevealPayload {
  species: SpeciesId;
  name: string;
  sprite: string;
  level: number;
  isShiny: boolean;
  isAlpha?: boolean;
  regionalSkin?: PetSkinId;
  dexId?: number;
  isNewSpecies: boolean;
  dexNo: string;
  typeLabel: string;
  typeColor: string;
  lore: string;
  heightM: number;
  weightKg: number;
  qualityLabel: string;
  qualityColor: string;
}

export type LcdMode =
  | 'home'
  | 'recalled'
  | 'battle'
  | 'survivors'
  | 'tactics'
  | 'menu'
  | 'bag'
  | 'market'
  | 'party'
  | 'squad'
  | 'party_detail'
  | 'pokedex'
  | 'pokedex_detail'
  | 'play_menu'
  | 'game_catch'
  | 'game_peekaboo'
  | 'achievements'
  | 'diary'
  | 'news'
  | 'profile'
  | 'guide'
  | 'feedback'
  | 'capture_result'
  | 'map'
  | 'saves'
  | 'save_conflict'
  | 'settings';

export type NatureId =
  | 'adamant'
  | 'jolly'
  | 'gentle'
  | 'timid'
  | 'relaxed'
  | 'naughty'
  | 'serious'
  | 'naive';

export type TalentId =
  | 'prodigy'
  | 'lucky'
  | 'gourmet'
  | 'sweetheart'
  | 'energetic'
  | 'clean_freak'
  | 'tough'
  | 'shiny_soul';

export interface PetIVs {
  atk: number;
  def: number;
  spd: number;
  charm: number;
}

export type IvRank = 'B' | 'A' | 'S' | 'SS';

export type PetSkinId =
  | 'classic'
  | 'shiny'
  | 'magma'
  | 'blue_flame'
  | 'sakura'
  | 'solar_pharaoh'
  | 'porcelain'
  | 'vermilion_palace'
  | 'jade_emerald'
  | 'ink_wash'
  | 'dunhuang_gold'
  | 'ice_glaze';

export interface PetRecord {
  id: string;
  name: string;
  species: SpeciesId;
  nature?: NatureId;
  talent?: TalentId;
  ivs?: PetIVs;
  createdAt: number;
  lastTickAt: number;
  hunger: number;
  happiness: number;
  cleanliness: number;
  energy: number;
  health: number;
  xp: number;
  level: number;
  isSleeping: boolean;
  isSick: boolean;
  poopCount: number;
  accessory: AccessoryId;
  ballRoom: RoomThemeId;
  totalFeeds: number;
  totalBaths: number;
  totalPlays: number;
  totalPats: number;
  totalCleans: number;
  /** Cumulative bond EXP (0..1000 => Bond Lv.1..Lv.10; 100 per level) */
  bondExp?: number;
  /** Direct training enhancement level in Pet Detail (+6% ATK/HP per level) */
  enhanceLevel?: number;
  /** Pinned Survivor skills guaranteed in 3D runs (slots scale with Level & IV Rank) */
  pinnedSkills?: string[];
  /** Banished Survivor skills excluded from this pet's 3D skill pool (slots scale with Level & IV Rank) */
  bannedSkills?: string[];
  skin?: PetSkinId;
  /** Preferred battle awakening formKey (e.g. 'charizard_mega_x', 'charizard_mega_y', 'charizard_gmax', 'terastal') */
  preferredAwakeningForm?: string;
  /** True when caught as a towering red-eyed Alpha wild Pokémon (keeps permanent giant stature & Alpha badge!) */
  isAlpha?: boolean;
}

export interface DiaryEntry {
  id: string;
  timestamp: number;
  petId: string;
  petName: string;
  badge: string;
  text: string;
}

export interface KeyBindings {
  up: string;
  down: string;
  left: string;
  right: string;
  confirm: string;
  cancel: string;
  menu: string;
  party: string;
}

export type BossHpDisplayMode = 'hp' | 'pct';
export type GraphicsQualityMode = 'high' | 'medium' | 'low';
export type EnemyDisplayMode = 'all' | 'near' | 'very_near' | 'shadow_only';
export type CameraFollowMode = 'hd2d' | 'chase' | 'free' | 'overhead';
export type VehicleInteriorLightMode = 'auto' | 'on' | 'off';

export type PixelStyleCategory =
  | 'buildings'
  | 'terrain'
  | 'flora'
  | 'vfx'
  | 'characters'
  | 'sky';

export const PIXEL_STYLE_CATEGORIES: readonly PixelStyleCategory[] = [
  'buildings',
  'terrain',
  'flora',
  'vfx',
  'characters',
  'sky',
] as const;

export type PixelStyleTierId = 'off' | 'light' | 'standard' | 'ultra';
export type PixelStylePresetId = PixelStyleTierId | 'auto' | 'custom';
export type PixelDitherStyleId = 'off' | 'natural' | 'gba' | 'gbc' | 'ink' | 'neon';
export type PixelOutlineMode = 'off' | 'thin' | 'bold';
export type SplatVfxDensityId = 'off' | 'low' | 'medium' | 'high';

export interface PixelStyleTargets {
  buildings: boolean;
  terrain: boolean;
  flora: boolean;
  vfx: boolean;
  characters: boolean;
  sky: boolean;
}

export type PixelStyleBenchmarkProfileId = 'relaxed' | 'balanced' | 'extreme';

export interface PixelStyleBenchmarkProfile {
  id: PixelStyleBenchmarkProfileId;
  estimatedFps: number;
  config: Omit<PixelStylePrefs, 'lastBenchmark'>;
}

export interface PixelStyleBenchmarkResult {
  testedAt: number;
  score: number; // 0..100
  avgFps: number;
  p95FrameMs: number;
  recommendedTier: PixelStyleTierId;
  gpuLabel: string;
  isMobile: boolean;
  /** Three device-calibrated profiles (轻松 / 标准 / 极限) the user can apply in one click */
  profiles?: Record<PixelStyleBenchmarkProfileId, PixelStyleBenchmarkProfile>;
}

export const PIXEL_STYLE_DEFAULT_SCHEMA_VER = 2;

export interface PixelStylePrefs {
  preset: PixelStylePresetId;
  pixelScale: 1 | 2 | 3 | 4;
  ditherMode: PixelDitherStyleId;
  outlineMode: PixelOutlineMode;
  splatVfxDensity: SplatVfxDensityId;
  /** Enable 3D volumetric point-cloud tree crowns, 3D surface voxel grain & ambient floating sun-motes */
  volumetricSplatWorld?: boolean;
  targets: PixelStyleTargets;
  /** Most recent device stress benchmark result (persisted so Auto mode can seed from it) */
  lastBenchmark?: PixelStyleBenchmarkResult;
  /** Schema version so legacy pre-v2 default `'off'` saves migrate once to default-on without overriding explicit user `'off'` */
  schemaVer?: number;
}

export const PIXEL_STYLE_TIER_PRESETS: Record<PixelStyleTierId, Omit<PixelStylePrefs, 'lastBenchmark'>> = {
  off: {
    preset: 'off',
    pixelScale: 2,
    ditherMode: 'off',
    outlineMode: 'off',
    splatVfxDensity: 'off',
    volumetricSplatWorld: false,
    targets: {
      buildings: false,
      terrain: false,
      flora: false,
      vfx: false,
      characters: false,
      sky: false,
    },
    schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  },
  light: {
    preset: 'light',
    pixelScale: 3,
    ditherMode: 'natural',
    outlineMode: 'thin',
    splatVfxDensity: 'low',
    volumetricSplatWorld: false,
    targets: {
      buildings: true,
      terrain: true,
      flora: false,
      vfx: false,
      characters: false,
      sky: false,
    },
    schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  },
  standard: {
    preset: 'standard',
    pixelScale: 2,
    ditherMode: 'natural',
    outlineMode: 'thin',
    splatVfxDensity: 'medium',
    volumetricSplatWorld: true,
    targets: {
      buildings: true,
      terrain: true,
      flora: true,
      vfx: true,
      characters: false,
      sky: false,
    },
    schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  },
  ultra: {
    preset: 'ultra',
    pixelScale: 2,
    ditherMode: 'gba',
    outlineMode: 'bold',
    splatVfxDensity: 'high',
    volumetricSplatWorld: true,
    targets: {
      buildings: true,
      terrain: true,
      flora: true,
      vfx: true,
      characters: false,
      sky: true,
    },
    schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  },
};

export const DEFAULT_PIXEL_STYLE_PREFS: PixelStylePrefs = {
  preset: 'standard',
  pixelScale: 2,
  ditherMode: 'natural',
  outlineMode: 'thin',
  splatVfxDensity: 'medium',
  volumetricSplatWorld: true,
  targets: {
    buildings: true,
    terrain: true,
    flora: true,
    vfx: true,
    characters: false,
    sky: false,
  },
  schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
};

/** Merge saved partial pixelStyle preferences safely against defaults & preset templates. */
export function normalizePixelStylePrefs(raw?: Partial<PixelStylePrefs> | null): PixelStylePrefs {
  if (!raw) {
    return {
      ...DEFAULT_PIXEL_STYLE_PREFS,
      targets: { ...DEFAULT_PIXEL_STYLE_PREFS.targets },
    };
  }
  const preset: PixelStylePresetId =
    raw.preset === 'off' ||
    raw.preset === 'auto' ||
    raw.preset === 'light' ||
    raw.preset === 'standard' ||
    raw.preset === 'ultra' ||
    raw.preset === 'custom'
      ? raw.preset
      : DEFAULT_PIXEL_STYLE_PREFS.preset;

  const base =
    preset === 'off' || preset === 'light' || preset === 'standard' || preset === 'ultra'
      ? PIXEL_STYLE_TIER_PRESETS[preset]
      : DEFAULT_PIXEL_STYLE_PREFS;

  const scaleVal = raw.pixelScale;
  const pixelScale: 1 | 2 | 3 | 4 =
    scaleVal === 1 || scaleVal === 2 || scaleVal === 3 || scaleVal === 4 ? scaleVal : base.pixelScale;

  const ditherMode: PixelDitherStyleId =
    raw.ditherMode === 'off' ||
    raw.ditherMode === 'natural' ||
    raw.ditherMode === 'gba' ||
    raw.ditherMode === 'gbc' ||
    raw.ditherMode === 'ink' ||
    raw.ditherMode === 'neon'
      ? raw.ditherMode
      : base.ditherMode;

  const outlineMode: PixelOutlineMode =
    raw.outlineMode === 'off' || raw.outlineMode === 'thin' || raw.outlineMode === 'bold'
      ? raw.outlineMode
      : base.outlineMode;

  const splatVfxDensity: SplatVfxDensityId =
    raw.splatVfxDensity === 'off' ||
    raw.splatVfxDensity === 'low' ||
    raw.splatVfxDensity === 'medium' ||
    raw.splatVfxDensity === 'high'
      ? raw.splatVfxDensity
      : base.splatVfxDensity;

  const rawTargets: Partial<PixelStyleTargets> = raw.targets || {};
  const targets: PixelStyleTargets = {
    buildings: typeof rawTargets.buildings === 'boolean' ? rawTargets.buildings : base.targets.buildings,
    terrain: typeof rawTargets.terrain === 'boolean' ? rawTargets.terrain : base.targets.terrain,
    flora: typeof rawTargets.flora === 'boolean' ? rawTargets.flora : base.targets.flora,
    vfx: typeof rawTargets.vfx === 'boolean' ? rawTargets.vfx : base.targets.vfx,
    characters: typeof rawTargets.characters === 'boolean' ? rawTargets.characters : base.targets.characters,
    sky: typeof rawTargets.sky === 'boolean' ? rawTargets.sky : base.targets.sky,
  };

  const volumetricSplatWorld =
    typeof raw.volumetricSplatWorld === 'boolean'
      ? raw.volumetricSplatWorld
      : Boolean(base.volumetricSplatWorld);

  return {
    preset,
    pixelScale,
    ditherMode,
    outlineMode,
    splatVfxDensity,
    volumetricSplatWorld,
    targets,
    lastBenchmark: raw.lastBenchmark,
    ...(typeof raw.schemaVer === 'number' ? { schemaVer: raw.schemaVer } : {}),
  };
}

/**
 * Upgrade persisted saves created before 3D Pixel Style became default-on (`schemaVer < 2`).
 * Explicit user choices (including turning Pixel Style OFF after v2) are always preserved verbatim.
 */
export function migrateLegacyPixelStylePrefs(raw?: Partial<PixelStylePrefs> | null): PixelStylePrefs {
  if (!raw) {
    return {
      ...DEFAULT_PIXEL_STYLE_PREFS,
      targets: { ...DEFAULT_PIXEL_STYLE_PREFS.targets },
      schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
    };
  }
  const hasCurrentSchema =
    typeof raw.schemaVer === 'number' && raw.schemaVer >= PIXEL_STYLE_DEFAULT_SCHEMA_VER;
  if (!hasCurrentSchema && raw.preset === 'off') {
    return {
      ...DEFAULT_PIXEL_STYLE_PREFS,
      targets: { ...DEFAULT_PIXEL_STYLE_PREFS.targets },
      lastBenchmark: raw.lastBenchmark,
      schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
    };
  }
  return {
    ...normalizePixelStylePrefs(raw),
    schemaVer: PIXEL_STYLE_DEFAULT_SCHEMA_VER,
  };
}

/** Resolve effective runtime config for a frame, applying powerSaver/low-quality guardrails and optional Auto-Governor tier. */
export function resolveEffectivePixelStylePrefs(
  prefs: Pick<GamePrefs, 'pixelStyle' | 'powerSaver' | 'graphicsQuality'>,
  autoTier?: PixelStyleTierId,
): PixelStylePrefs {
  const norm = normalizePixelStylePrefs(prefs.pixelStyle);
  let resolved: PixelStylePrefs = norm;

  if (norm.preset === 'off') {
    return {
      ...PIXEL_STYLE_TIER_PRESETS.off,
      lastBenchmark: norm.lastBenchmark,
    };
  }

  if (norm.preset === 'auto') {
    const tier: PixelStyleTierId = autoTier ?? norm.lastBenchmark?.recommendedTier ?? 'standard';
    const tierTemplate = PIXEL_STYLE_TIER_PRESETS[tier];
    resolved = {
      ...tierTemplate,
      preset: 'auto',
      // Preserve user's chosen palette style when in auto mode if they customized it from off!
      ditherMode: tier === 'off' ? 'off' : norm.ditherMode !== 'off' ? norm.ditherMode : tierTemplate.ditherMode,
      lastBenchmark: norm.lastBenchmark,
    };
  } else if (norm.preset === 'light' || norm.preset === 'standard' || norm.preset === 'ultra') {
    resolved = {
      ...PIXEL_STYLE_TIER_PRESETS[norm.preset],
      lastBenchmark: norm.lastBenchmark,
    };
  }

  // Graceful safeguard when powerSaver or low graphicsQuality is enabled
  if (prefs.powerSaver) {
    if (resolved.preset === 'auto') {
      resolved = {
        ...PIXEL_STYLE_TIER_PRESETS.light,
        preset: 'auto',
        splatVfxDensity: 'off',
        outlineMode: 'off',
        lastBenchmark: norm.lastBenchmark,
      };
    } else {
      resolved = {
        ...resolved,
        pixelScale: Math.max(resolved.pixelScale, 3) as 1 | 2 | 3 | 4,
        outlineMode: 'off',
        volumetricSplatWorld: false,
        splatVfxDensity: resolved.splatVfxDensity === 'high' ? 'low' : resolved.splatVfxDensity === 'medium' ? 'low' : resolved.splatVfxDensity,
        targets: { ...resolved.targets },
      };
    }
  } else if (prefs.graphicsQuality === 'low') {
    resolved = {
      ...resolved,
      pixelScale: Math.max(resolved.pixelScale, 3) as 1 | 2 | 3 | 4,
      outlineMode: resolved.outlineMode === 'bold' ? 'thin' : resolved.outlineMode,
      splatVfxDensity: resolved.splatVfxDensity === 'high' ? 'medium' : resolved.splatVfxDensity,
      targets: { ...resolved.targets },
    };
  }

  return resolved;
}

export function hasAnyPixelStyleTarget(targets: PixelStyleTargets): boolean {
  return (
    targets.buildings ||
    targets.terrain ||
    targets.flora ||
    targets.vfx ||
    targets.characters ||
    targets.sky
  );
}

export type AppLanguage = 'zh' | 'en' | 'ja';

export interface GamePrefs {
  language?: AppLanguage;
  // Audio extras
  masterVolume: number; // 0..100
  muteOnBlur: boolean;
  // HUD & Interface
  hudScale: number; // 75..125 (%)
  hudOpacity: number; // 40..100 (%)
  bossBarOpacity: number; // 35..100 (%)
  bossHpMode: BossHpDisplayMode;
  largeBanners: boolean;
  bossAlerts: boolean;
  showDamageNumbers: boolean;
  showComboCounter: boolean;
  // Audio
  ambientEnabled?: boolean;
  ambientVolume?: number; // 0..100
  cryToneMode?: 'warm' | 'cute' | 'raw';
  letsGoVoices?: boolean;
  pikachuCryVariant?: 'soft_voice' | 'letsgo' | 'classic_gba' | 'pichu_cute' | 'original_raw';
  // Graphics & Performance
  graphicsQuality: GraphicsQualityMode;
  powerSaver: boolean;
  fpsLimit: 0 | 30 | 60 | 90 | 120;
  screenShake: boolean;
  shakeIntensity: number; // 0..100 (%)
  vfxOpacity: number; // 20..100 (%)
  playerAttackOpacity: number; // 15..100 (%)
  hidePlayerAttacks: boolean;
  enemyDisplayMode: EnemyDisplayMode;
  reduceFlashes: boolean;
  showFps: boolean;
  /** Ink-Studio inspired per-category 3D pixel-art & point-cloud VFX pipeline settings */
  pixelStyle?: PixelStylePrefs;
  // Minecraft-style World Settings (Difficulty, Mode, Weather Override, Temperature, Peaceful Towns)
  worldDifficulty?: 'easy' | 'normal' | 'hard' | 'nightmare';
  worldDestructionRecovery?: 'slow' | 'normal' | 'fast' | 'permanent';
  worldGameMode?: 'story' | 'endless';
  worldWeatherMode?: 'auto' | 'clear' | 'cloudy' | 'rain' | 'storm' | 'hail' | 'snow' | 'windy';
  worldWeatherIntensity?: 'light' | 'moderate' | 'heavy';
  worldTempMode?: 'auto' | 'manual';
  worldTempC?: number; // -25..45 °C when worldTempMode === 'manual'
  worldSeasonMode?: 'auto' | 'spring' | 'summer' | 'autumn' | 'winter';
  worldTimeMode?: 'auto' | 'cycle' | 'realtime' | 'day' | 'dusk' | 'night' | 'custom';
  vehicleInteriorLights?: VehicleInteriorLightMode;
  worldTimeMinutes?: number; // local civil time, 0..1439
  townPeaceMode?: boolean;
  cameraFollowMode?: CameraFollowMode;
}

export const DEFAULT_GAME_PREFS: GamePrefs = {
  language: 'zh',
  masterVolume: 80,
  ambientEnabled: true,
  ambientVolume: 68,
  muteOnBlur: true,
  cryToneMode: 'warm',
  letsGoVoices: true,
  pikachuCryVariant: 'soft_voice',
  hudScale: 100,
  hudOpacity: 100,
  bossBarOpacity: 100,
  bossHpMode: 'hp',
  largeBanners: true,
  bossAlerts: true,
  showDamageNumbers: true,
  showComboCounter: true,
  graphicsQuality: 'high',
  powerSaver: false,
  fpsLimit: 0,
  screenShake: true,
  shakeIntensity: 100,
  vfxOpacity: 100,
  playerAttackOpacity: 100,
  hidePlayerAttacks: false,
  enemyDisplayMode: 'all',
  reduceFlashes: false,
  showFps: false,
  pixelStyle: {
    ...DEFAULT_PIXEL_STYLE_PREFS,
    targets: { ...DEFAULT_PIXEL_STYLE_PREFS.targets },
  },
  worldDifficulty: 'normal',
  worldDestructionRecovery: 'normal',
  worldGameMode: 'story',
  worldWeatherMode: 'auto',
  worldWeatherIntensity: 'moderate',
  worldTempMode: 'auto',
  worldTempC: 22,
  worldSeasonMode: 'auto',
  worldTimeMode: 'auto',
  vehicleInteriorLights: 'auto',
  worldTimeMinutes: 720,
  townPeaceMode: true,
  cameraFollowMode: 'hd2d',
};

export interface TrainerProfile {
  name: string;
  title: string;
  bio: string;
  badge: string;
}

export const DEFAULT_TRAINER_PROFILE: TrainerProfile = {
  name: '训练家赤红',
  title: '关都新锐训练家',
  bio: '带上伙伴，在阶梯原野开启像素冒险！',
  badge: 'trophy',
};

import type { MetaProgressState } from '../data/metaProgression';

export interface GameSave {
  version: 2;
  coins: number;
  stamina: number;
  maxStamina: number;
  lastStaminaAt: number;
  pets: PetRecord[];
  storedPets?: PetRecord[];
  activePetId: string | null;
  discoveredSpecies: SpeciesId[];
  inventory: Record<FoodId, number>;
  unlockedAccessories: AccessoryId[];
  accessoryStock: Record<AccessoryId, number>;
  unlockedRooms: RoomThemeId[];
  ballStock: Record<RoomThemeId, number>;
  activeRoom: RoomThemeId;
  shellTheme: ShellThemeId;
  showShell: boolean;
  muted: boolean;
  sfxVolume: number;
  bgmEnabled: boolean;
  bgmVolume: number;
  cryEnabled?: boolean;
  cryVolume?: number;
  combatSfxEnabled?: boolean;
  prefs?: Partial<GamePrefs>;
  trainerProfile?: Partial<TrainerProfile>;
  meta?: MetaProgressState;
  keyBindings: KeyBindings;
  unlockedAchievements: string[];
  diary: DiaryEntry[];
  miniGameBestCatch: number;
  miniGameWins: number;
}

export interface FloatingEffect {
  id: string;
  kind: 'heart' | 'sparkle' | 'bubble' | 'coin' | 'xp' | 'crumb' | 'note';
  icon?: PixelIconName;
  text: string;
  x: number;
  y: number;
}
