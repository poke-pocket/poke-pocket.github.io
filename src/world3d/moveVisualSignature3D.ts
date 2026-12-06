import type { PokemonType18, SkillBehavior3D, SkillDamageClass, SurvivorSkillMeta } from '../data/survivorsTactics';

/**
 * Composable Per-Move Visual & Acoustic Signature Resolver (`moveVisualSignature3D`):
 *
 * Gives ALL 865 official Gen 1–Gen 9 Pokémon moves unmistakable move-authentic personality
 * while cleanly reusing our shared 3D physical VFX engines, sculpted organic geometries,
 * FBM shaders, terrain/ecological interactions, and continuous Web Audio streams!
 */

export type MoveSubStyleId =
  | 'default'
  // Cross-type universal signature archetypes
  | 'fang_chomp'
  | 'life_siphon'
  | 'status_weather'
  | 'status_heal'
  | 'status_barrier'
  | 'status_buff'
  | 'status_hex'
  // Fire sub-styles
  | 'fire_blast_kanji'
  | 'volcanic_eruption'
  | 'sacred_flame'
  | 'comet_dash'
  // Water sub-styles
  | 'scald_steam'
  | 'bubble_stream'
  | 'muddy_surge'
  | 'abyssal_pulse'
  // Grass sub-styles
  | 'petal_storm'
  | 'leaf_boomerang'
  | 'timber_smash'
  | 'seed_barrage'
  // Poison sub-styles
  | 'gunk_boulder'
  | 'toxic_stabs'
  | 'acid_mist'
  // Ghost sub-styles
  | 'shadow_ambush'
  | 'astral_barrage'
  // Dark sub-styles
  | 'blade_cleave'
  // Fairy sub-styles
  | 'prism_starburst'
  | 'play_rough_tumble'
  | 'melody_wave'
  // Bug sub-styles
  | 'x_scissor_cleave'
  | 'drill_horn'
  | 'pollen_burst'
  // Steel / Heavy physical sub-styles
  | 'anvil_slam'
  | 'gold_coin_rain'
  | 'rapid_flurry'
  // Normal / Special iconic sub-styles
  | 'nuclear_explosion'
  | 'tri_element_beam'
  | 'star_volley'
  | 'speed_dash';

export type MoveAudioVariantId =
  | 'default'
  | 'chomp'
  | 'siphon'
  | 'status_weather'
  | 'status_heal'
  | 'status_barrier'
  | 'status_buff'
  | 'status_hex'
  | 'coin_rain'
  | 'explosion'
  | 'melody'
  | 'steam';

export interface MoveVisualStyleProfile3D {
  subStyle: MoveSubStyleId;
  /** Optional 3-tone [coreHex, midHex, deepHex] accent override for signature moves (e.g. sakura petals, sacred blue fire, golden coins!) */
  paletteOverride?: readonly [number, number, number];
  /** Scale multiplier derived naturally from move rawPower (0.64 for light pokes -> 1.32 for 150+ ultimates!) */
  powerScale: number;
  /** Duration multiplier derived from move weight / multi-hit count */
  durationScale: number;
  /** Burst count hint for multi-hit / barrage moves (1 for normal, 2..5 for multi-hit) */
  burstWaves: number;
  /** Acoustic sub-variant hint for continuous Web Audio synthesis */
  audioVariant: MoveAudioVariantId;
  /** Short Chinese flavor label shown in Combat Lab telemetry logs */
  styleTagZh: string;
}

export type MoveStyleInput = Partial<
  Pick<
    SurvivorSkillMeta,
    'id' | 'pokemonType' | 'damageClass' | 'category' | 'behavior' | 'rawPower' | 'hitCount' | 'drainPct' | 'healPct' | 'ailment' | 'priority'
  >
> & {
  skillId?: string;
  skillType?: PokemonType18;
};

const WEATHER_MOVE_IDS = new Set(['sunny_day', 'rain_dance', 'sandstorm', 'hail', 'snowscape', 'chilly_reception']);
const HEAL_MOVE_IDS = new Set([
  'heal_bell',
  'synthesis',
  'recover',
  'roost',
  'moonlight',
  'morning_sun',
  'soft_boiled',
  'wish',
  'milk_drink',
  'slack_off',
  'aqua_ring',
  'shore_up',
  'life_dew',
  'jungle_healing',
  'lunar_blessing',
  'floral_healing',
  'rest',
  'aromatherapy',
  'ingrain',
]);
const BARRIER_MOVE_IDS = new Set([
  'protect',
  'protect_barrier',
  'detect',
  'reflect',
  'reflect_screen',
  'light_screen',
  'aurora_veil',
  'safeguard',
  'iron_defense',
  'acid_armor',
  'barrier',
  'cotton_guard',
  'shelter',
  'spiky_shield',
  'kings_shield',
  'baneful_bunker',
  'obstruct',
  'silk_trap',
  'wide_guard',
  'quick_guard',
  'substitute',
]);

const FANG_MOVE_IDS = new Set([
  'crunch',
  'bite',
  'fire_fang',
  'ice_fang',
  'thunder_fang',
  'poison_fang',
  'psychic_fangs',
  'hyper_fang',
  'super_fang',
  'jaw_lock',
  'fishious_rend',
  'bug_bite',
]);

const SIPHON_MOVE_IDS = new Set([
  'giga_drain',
  'mega_drain',
  'absorb',
  'leech_life',
  'draining_kiss',
  'horn_leech',
  'drain_punch',
  'oblivion_wing',
  'parabolic_charge',
  'dream_eater',
  'matcha_gotcha',
  'bitter_blade',
  'strength_sap',
  'leech_seed',
]);

const MELODY_MOVE_IDS = new Set([
  'boomburst',
  'hyper_voice',
  'uproar',
  'disarming_voice',
  'alluring_voice',
  'echoed_voice',
  'round',
  'relic_song',
  'snarl',
  'overdrive',
  'clanging_scales',
  'torch_song',
  'sparkling_aria',
  'chatter',
  'sing',
  'perish_song',
]);

const PETAL_MOVE_IDS = new Set(['petal_dance', 'petal_blizzard', 'flower_trick', 'magical_leaf', 'chloroblast', 'seed_flare']);
const LEAF_BLADE_MOVE_IDS = new Set(['leaf_storm', 'razor_leaf', 'leaf_blade', 'solar_blade', 'leaf_tornado', 'leafage', 'trailblaze']);
const TIMBER_MOVE_IDS = new Set(['wood_hammer', 'ivy_cudgel', 'drum_beating', 'branch_poke', 'grav_apple', 'trop_kick']);
const SEED_MOVE_IDS = new Set(['seed_bomb', 'bullet_seed', 'energy_ball', 'worry_seed', 'sappy_seed', 'apple_acid']);

const ANVIL_SLAM_MOVE_IDS = new Set([
  'gigaton_hammer',
  'heavy_slam',
  'iron_head',
  'meteor_mash',
  'steel_roller',
  'body_slam',
  'double_edge',
  'skull_bash',
  'mega_kick',
  'high_horsepower',
  'headlong_rush',
  'heat_crash',
  'body_press',
  'hammer_arm',
  'ice_hammer',
  'crabhammer',
  'dragon_hammer',
]);

/**
 * Resolves a rich, deterministic, move-specific visual & audio style profile for ANY of the 865 moves.
 * Guarantees two moves in the same type (e.g. Flamethrower vs Fire Blast vs Eruption vs Sacred Fire vs Flare Blitz)
 * look, move, and sound unmistakably distinct while reusing shared 3D engines!
 */
export function resolveMoveStyleProfile3D(input: MoveStyleInput): MoveVisualStyleProfile3D {
  const id = (input.id ?? input.skillId ?? '').toLowerCase();
  const type: PokemonType18 = input.pokemonType ?? input.skillType ?? 'normal';
  const damageClass: SkillDamageClass = input.damageClass ?? (input.category === 'support' ? 'status' : 'special');
  const behavior: SkillBehavior3D | string = input.behavior ?? '';
  const rawPower = input.rawPower ?? (damageClass === 'status' ? 0 : 80);
  const hitCount = Math.max(1, Math.min(5, input.hitCount ?? 1));

  // Scale naturally with move power so 40-power pokes feel crisp/agile and 130–250 ultimates feel colossal!
  const powerScale =
    damageClass === 'status'
      ? 1.0
      : rawPower <= 0
        ? 0.9
        : Math.max(0.64, Math.min(1.36, 0.54 + Math.sqrt(rawPower) * 0.056));
  const durationScale =
    damageClass === 'status'
      ? 1.0
      : Math.max(0.82, Math.min(1.34, 0.78 + (rawPower / 150) * 0.36 + (hitCount > 1 ? 0.14 : 0)));

  // 1. Cross-Type Universal Signatures: Status / Weather / Heal / Barrier / Buff / Hex (all 270 Status moves!)
  if (damageClass === 'status' || input.category === 'support') {
    if (WEATHER_MOVE_IDS.has(id)) {
      const wPal: readonly [number, number, number] =
        id === 'sunny_day'
          ? [0xfff8b0, 0xffb703, 0xe85d04]
          : id === 'rain_dance'
            ? [0xe0f7ff, 0x38bdf8, 0x1d4ed8]
            : id === 'sandstorm'
              ? [0xfef3c7, 0xd4a373, 0x7f5539]
              : [0xffffff, 0xa5f3fc, 0x38bdf8];
      return {
        subStyle: 'status_weather',
        paletteOverride: wPal,
        powerScale: 1.2,
        durationScale: 1.25,
        burstWaves: 1,
        audioVariant: 'status_weather',
        styleTagZh: '天象召唤仪式',
      };
    }
    if (HEAL_MOVE_IDS.has(id) || behavior === 'team_heal' || (input.healPct ?? 0) > 0) {
      return {
        subStyle: 'status_heal',
        paletteOverride: [0xffffff, 0x69db7c, 0x2b8a3e],
        powerScale: 1.05,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh: '生命治愈光环',
      };
    }
    if (BARRIER_MOVE_IDS.has(id) || behavior === 'team_def_screen' || behavior === 'orbit_guard' || behavior === 'taunt_guard') {
      return {
        subStyle: 'status_barrier',
        paletteOverride: [0xe7f5ff, 0x74c0fc, 0x228be6],
        powerScale: 1.05,
        durationScale: 1.0,
        burstWaves: 1,
        audioVariant: 'status_barrier',
        styleTagZh: '晶盾防护结界',
      };
    }
    if (
      behavior === 'status_control' ||
      behavior === 'debuff_wave' ||
      Boolean(input.ailment) ||
      id.includes('toxic') ||
      id.includes('spore') ||
      id.includes('powder') ||
      id.includes('wisp') ||
      id.includes('wave') ||
      id.includes('curse') ||
      id.includes('glare')
    ) {
      return {
        subStyle: 'status_hex',
        paletteOverride:
          id === 'will_o_wisp'
            ? [0xa5f3fc, 0x818cf8, 0x4c1d95]
            : id === 'thunder_wave'
              ? [0xfff9db, 0xffd43b, 0xf08c00]
              : id === 'sleep_powder' || id === 'spore'
                ? [0xe9fac8, 0x8ce99a, 0x40c057]
                : undefined,
        powerScale: 0.98,
        durationScale: 1.0,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: '异常咒印迷雾',
      };
    }
    return {
      subStyle: 'status_buff',
      paletteOverride:
        id === 'swords_dance' || id === 'dragon_dance' || behavior === 'team_atk_buff'
          ? [0xfff3bf, 0xff922b, 0xe8590c]
          : id === 'calm_mind' || id === 'nasty_plot'
            ? [0xf3d9fa, 0xda77f2, 0x7950f2]
            : [0xe7f5ff, 0x66d9e8, 0x15aabf],
      powerScale: 1.08,
      durationScale: 1.05,
      burstWaves: 1,
      audioVariant: 'status_buff',
      styleTagZh: '战意蓄能觉醒',
    };
  }

  // 2. Cross-Type Universal Signatures: Fang/Bite Chomp & Life-Siphon Drain!
  if (FANG_MOVE_IDS.has(id) || id.includes('_fang') || id.includes('bite') || id.includes('crunch')) {
    return {
      subStyle: 'fang_chomp',
      powerScale,
      durationScale: Math.max(0.85, durationScale * 0.92),
      burstWaves: 1,
      audioVariant: 'chomp',
      styleTagZh: '巨颚元素啃咬',
    };
  }
  if (SIPHON_MOVE_IDS.has(id) || behavior === 'drain_siphon' || (input.drainPct ?? 0) > 0) {
    return {
      subStyle: 'life_siphon',
      powerScale,
      durationScale: Math.max(1.0, durationScale * 1.06),
      burstWaves: 1,
      audioVariant: 'siphon',
      styleTagZh: '反向生命虹吸',
    };
  }

  // 3. Fire Iconic Sub-Styles
  if (id === 'fire_blast') {
    return {
      subStyle: 'fire_blast_kanji',
      paletteOverride: [0xfff8c5, 0xff6b1a, 0xc92a2a],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.15,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '「大」字爆炎纹',
    };
  }
  if (id === 'eruption' || id === 'lava_plume' || id === 'overheat' || id === 'burn_up' || id === 'magma_drift') {
    return {
      subStyle: 'volcanic_eruption',
      paletteOverride: [0xfff3b0, 0xff5400, 0x7f1d1d],
      powerScale: Math.max(1.16, powerScale),
      durationScale: 1.2,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '火山熔岩喷泉',
    };
  }
  if (id === 'sacred_fire' || id === 'blue_flare' || id === 'mystical_fire' || id === 'astral_flame') {
    return {
      subStyle: 'sacred_flame',
      paletteOverride: id === 'blue_flare' ? [0xe0f7ff, 0x38bdf8, 0x1d4ed8] : [0xfff9db, 0xff922b, 0x9c36b5],
      powerScale: Math.max(1.08, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '圣焰凤凰彩火',
    };
  }
  if (
    id === 'flare_blitz' ||
    id === 'flame_charge' ||
    id === 'flame_wheel' ||
    id === 'blaze_kick' ||
    id === 'volt_tackle' ||
    id === 'wild_charge' ||
    id === 'brave_bird' ||
    id === 'wave_crash' ||
    id === 'aqua_jet'
  ) {
    return {
      subStyle: 'comet_dash',
      powerScale,
      durationScale: 0.94,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '元素彗星突进',
    };
  }

  // 4. Water Iconic Sub-Styles
  if (id === 'scald' || id === 'steam_eruption') {
    return {
      subStyle: 'scald_steam',
      paletteOverride: [0xffffff, 0x74c0fc, 0x1c7ed6],
      powerScale,
      durationScale: 1.05,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '滚烫蒸汽水柱',
    };
  }
  if (id === 'bubble_beam' || id === 'bubble' || id === 'sparkling_aria') {
    return {
      subStyle: 'bubble_stream',
      paletteOverride: [0xffffff, 0xa5f3fc, 0x38bdf8],
      powerScale,
      durationScale: 1.02,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '虹彩泡沫连弹',
    };
  }
  if (id === 'muddy_water' || id === 'mud_bomb' || id === 'mud_shot') {
    return {
      subStyle: 'muddy_surge',
      paletteOverride: [0xd6ccc2, 0x8d6e63, 0x4e342e],
      powerScale,
      durationScale: 1.05,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '浑浊泥流奔涌',
    };
  }
  if (id === 'origin_pulse' || id === 'water_pulse') {
    return {
      subStyle: 'abyssal_pulse',
      paletteOverride: [0xe0fbff, 0x22d3ee, 0x1e3a8a],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.1,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '深海脉冲波纹',
    };
  }

  // 5. Grass Iconic Sub-Styles
  if (PETAL_MOVE_IDS.has(id) || id.includes('petal') || id.includes('flower')) {
    return {
      subStyle: 'petal_storm',
      paletteOverride: [0xfff0f6, 0xff85c0, 0xd6336c],
      powerScale,
      durationScale: 1.12,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '落英花瓣旋风',
    };
  }
  if (LEAF_BLADE_MOVE_IDS.has(id) || id.includes('leaf')) {
    return {
      subStyle: 'leaf_boomerang',
      paletteOverride: [0xd8f5a2, 0x51cf66, 0x2b8a3e],
      powerScale,
      durationScale: 1.0,
      burstWaves: id === 'leaf_storm' ? 3 : 2,
      audioVariant: 'default',
      styleTagZh: '疾风飞叶刃雨',
    };
  }
  if (TIMBER_MOVE_IDS.has(id)) {
    return {
      subStyle: 'timber_smash',
      paletteOverride: [0xb2f2bb, 0x6b4f35, 0x2b5e2e],
      powerScale: Math.max(1.08, powerScale),
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '巨木重槌砸击',
    };
  }
  if (SEED_MOVE_IDS.has(id) || id.includes('seed')) {
    return {
      subStyle: 'seed_barrage',
      paletteOverride: [0xffe066, 0x82c91e, 0x2b8a3e],
      powerScale,
      durationScale: 1.04,
      burstWaves: Math.max(hitCount, id === 'bullet_seed' ? 4 : 2),
      audioVariant: 'default',
      styleTagZh: '爆裂种子连射',
    };
  }

  // 6. Poison Iconic Sub-Styles
  if (id === 'gunk_shot' || id === 'sludge_bomb') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: [0xa3e635, 0x9b30ff, 0x3b0764],
      powerScale: Math.max(1.08, powerScale),
      durationScale: 1.02,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '巨型污泥抛砸',
    };
  }
  if (id === 'poison_jab' || id === 'cross_poison' || id === 'dire_claw' || id === 'poison_tail' || id === 'poison_sting' || (type === 'poison' && damageClass === 'physical')) {
    return {
      subStyle: 'toxic_stabs',
      paletteOverride: [0xd946ef, 0x84cc16, 0x4c1d95],
      powerScale,
      durationScale: 0.88,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '剧毒十字穿刺',
    };
  }
  if (id === 'acid_spray' || id === 'smog' || id === 'clear_smog' || id === 'belch' || id === 'venoshock' || id === 'acid') {
    return {
      subStyle: 'acid_mist',
      paletteOverride: [0xbef264, 0x84cc16, 0x581c87],
      powerScale,
      durationScale: 1.1,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '腐蚀酸雾喷涌',
    };
  }

  // 7. Ghost Iconic Sub-Styles
  if (id === 'shadow_force' || id === 'phantom_force' || id === 'shadow_claw' || id === 'shadow_sneak' || id === 'spectral_thief' || id === 'shadow_punch' || (type === 'ghost' && damageClass === 'physical')) {
    return {
      subStyle: 'shadow_ambush',
      paletteOverride: [0x99f6ff, 0x6c42f5, 0x16072b],
      powerScale,
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '潜影鬼爪奇袭',
    };
  }
  if (id === 'astral_barrage' || id === 'poltergeist' || id === 'hex' || id === 'ominous_wind' || id === 'spirit_shackle') {
    return {
      subStyle: 'astral_barrage',
      paletteOverride: [0xc4b5fd, 0x7c3aed, 0x1e1b4b],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.15,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '星碎灵潮齐射',
    };
  }

  // 8. Dark Iconic Sub-Styles
  if (
    id === 'night_slash' ||
    id === 'kowtow_cleave' ||
    id === 'throat_chop' ||
    id === 'wicked_blow' ||
    id === 'sucker_punch' ||
    id === 'knock_off' ||
    id === 'foul_play' ||
    id === 'darkest_lariat' ||
    (type === 'dark' && damageClass === 'physical')
  ) {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: [0xff6b9d, 0x9d174d, 0x09040f],
      powerScale,
      durationScale: 0.9,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '暗影疾刃交叉斩',
    };
  }

  // 9. Fairy Iconic Sub-Styles
  if (id === 'dazzling_gleam' || id === 'light_of_ruin' || id === 'misty_explosion' || id === 'fleur_cannon') {
    return {
      subStyle: 'prism_starburst',
      paletteOverride: [0xffffff, 0xffb3d9, 0x9775fa],
      powerScale: Math.max(1.08, powerScale),
      durationScale: 1.08,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '棱镜星爆闪耀',
    };
  }
  if (id === 'play_rough' || id === 'spirit_break' || (type === 'fairy' && damageClass === 'physical')) {
    return {
      subStyle: 'play_rough_tumble',
      paletteOverride: [0xfff3bf, 0xff85c0, 0xda77f2],
      powerScale,
      durationScale: 0.96,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '星云乱撞嬉闹',
    };
  }

  // 10. Sonic / Voice / Melody Moves (across Normal, Fairy, Dragon, Electric, Water, Dark!)
  if (MELODY_MOVE_IDS.has(id) || id.includes('voice') || id.includes('song')) {
    return {
      subStyle: 'melody_wave',
      powerScale,
      durationScale: 1.12,
      burstWaves: 3,
      audioVariant: 'melody',
      styleTagZh: '谐振声波扩散',
    };
  }

  // 11. Bug Iconic Sub-Styles
  if (id === 'x_scissor' || id === 'fury_cutter' || id === 'skitter_smack' || id === 'fell_stinger') {
    return {
      subStyle: 'x_scissor_cleave',
      paletteOverride: [0xe9fac8, 0x82c91e, 0x2b8a3e],
      powerScale,
      durationScale: 0.88,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '十字虫镰交叉剪',
    };
  }
  if (id === 'megahorn' || id === 'lunge' || id === 'first_impression' || id === 'u_turn' || id === 'smart_strike' || id === 'drill_run' || id === 'horn_attack') {
    return {
      subStyle: 'drill_horn',
      powerScale: Math.max(1.05, powerScale),
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '螺旋巨角贯穿',
    };
  }
  if (id === 'pollen_puff' || id === 'silver_wind' || id === 'signal_beam') {
    return {
      subStyle: 'pollen_burst',
      paletteOverride: [0xfff3bf, 0xfcc419, 0x82c91e],
      powerScale,
      durationScale: 1.05,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '金光花粉爆散',
    };
  }

  // 12. Steel & Heavy Overhead Slam / Gold Coin Rain / Rapid Flurry
  if (id === 'make_it_rain' || id === 'pay_day') {
    return {
      subStyle: 'gold_coin_rain',
      paletteOverride: [0xfff9db, 0xffd43b, 0xd97706],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.18,
      burstWaves: 4,
      audioVariant: 'coin_rain',
      styleTagZh: '黄金金币狂潮',
    };
  }
  if (ANVIL_SLAM_MOVE_IDS.has(id) || id.includes('hammer') || id.includes('slam')) {
    return {
      subStyle: 'anvil_slam',
      powerScale: Math.max(1.1, powerScale),
      durationScale: 1.02,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '千钧重锤天降',
    };
  }

  // 13. Normal Iconic Sub-Styles
  if (id === 'explosion' || id === 'self_destruct' || id === 'mind_blown') {
    return {
      subStyle: 'nuclear_explosion',
      paletteOverride: [0xffffff, 0xff922b, 0xc92a2a],
      powerScale: 1.38,
      durationScale: 1.35,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '核爆级冲击蘑菇云',
    };
  }
  if (id === 'tri_attack') {
    return {
      subStyle: 'tri_element_beam',
      paletteOverride: [0xfff3bf, 0xff6b24, 0x38bdf8],
      powerScale: 1.04,
      durationScale: 1.08,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '冰火电三重光束',
    };
  }
  if (id === 'swift_volley' || id === 'swift' || id === 'meteor_beam') {
    return {
      subStyle: 'star_volley',
      paletteOverride: [0xffffff, 0xffe066, 0xf59f00],
      powerScale,
      durationScale: 1.0,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '流星金星齐射',
    };
  }
  if (
    id === 'extreme_speed' ||
    id === 'quick_attack' ||
    id === 'fake_out' ||
    id === 'accelerock' ||
    id === 'mach_punch' ||
    id === 'bullet_punch' ||
    id === 'ice_shard' ||
    (input.priority ?? 0) > 0
  ) {
    return {
      subStyle: id === 'bullet_punch' || id === 'mach_punch' ? 'rapid_flurry' : 'speed_dash',
      powerScale,
      durationScale: 0.84,
      burstWaves: id === 'bullet_punch' || id === 'mach_punch' ? 4 : 1,
      audioVariant: 'default',
      styleTagZh: id === 'bullet_punch' || id === 'mach_punch' ? '疾风拳影连打' : '音速残影闪袭',
    };
  }

  // 14. Generic Multi-Hit / Slash / Dash inference across remaining 800+ moves!
  if (hitCount >= 2 || behavior === 'multi_hit_burst') {
    return {
      subStyle: 'rapid_flurry',
      powerScale,
      durationScale: Math.max(1.02, durationScale),
      burstWaves: Math.max(3, hitCount),
      audioVariant: 'default',
      styleTagZh: `${Math.max(2, hitCount)}段连续猛攻`,
    };
  }
  if (id.includes('slash') || id.includes('claw') || id.includes('cut') || id.includes('blade')) {
    return {
      subStyle: 'blade_cleave',
      powerScale,
      durationScale: 0.9,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '利刃斜掠劈斩',
    };
  }
  if (behavior === 'dash_strike' && damageClass === 'physical') {
    return {
      subStyle: 'comet_dash',
      powerScale,
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '突进冲锋猛撞',
    };
  }

  return {
    subStyle: 'default',
    powerScale,
    durationScale,
    burstWaves: 1,
    audioVariant: 'default',
    styleTagZh: '',
  };
}
