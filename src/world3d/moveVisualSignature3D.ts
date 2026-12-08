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
  // Dedicated specialty status visual families (de-homogenized!)
  | 'web_silk_trap'
  | 'spore_powder_cloud'
  | 'spectral_wisp_curse'
  | 'acoustic_status_wave'
  | 'gaze_intimidate_lock'
  | 'charm_heart_aura'
  | 'gale_repel_gust'
  | 'liquid_tar_toxic_splash'
  | 'electric_status_arc'
  | 'ground_hazard_traps'
  | 'psychic_sleep_hypnosis'
  | 'seal_taunt_disrupt'
  | 'swap_trick_mimic'
  | 'phantom_clone_dash'
  | 'spatial_shrink_pulse'
  | 'decoy_substitute_pop'
  | 'armor_shell_fortify'
  | 'wind_speed_surge'
  | 'elemental_dance_ritual'
  | 'martial_power_surge'
  | 'celestial_meditation'
  | 'botanical_growth'
  | 'spatial_room_matrix'
  | 'warp_teleport'
  | 'holo_transform'
  | 'playful_celebrate'
  | 'aqua_heal_ring'
  | 'celestial_heal_beam'
  | 'chime_heal_wave'
  | 'sleep_rest_bubbles'
  | 'cellular_regen'
  // Fire & Elemental sub-styles
  | 'fire_blast_kanji'
  | 'v_emblem_dive'
  | 'volcanic_eruption'
  | 'thermal_supernova'
  | 'sacred_flame'
  | 'comet_dash'
  | 'blazing_orb_bomb'
  | 'flame_wheel_roll'
  | 'whip_lash'
  | 'flame_pillar_ring'
  | 'elemental_heat_sweep'
  | 'fiery_orbit_dance'
  | 'landmine_trap_detonate'
  | 'elemental_fist_barrage'
  | 'artillery_cannon'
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
  | 'seismic_stomp'
  | 'gold_coin_rain'
  | 'rapid_flurry'
  // Electric authentic jagged-arc sub-styles
  | 'sky_lightning_strike'
  | 'electric_arc_nova'
  | 'electric_web_field'
  | 'electric_ball_arc'
  // Normal / Special iconic sub-styles
  | 'nuclear_explosion'
  | 'tri_element_beam'
  | 'star_volley'
  | 'speed_dash'
  // De-homogenized offensive specialty sub-styles (Batch 4)
  | 'martial_kick_arc'
  | 'claw_rake_slash'
  | 'wing_gust_cleave'
  | 'specialty_throw_bomb'
  | 'energy_orb_sphere'
  | 'tail_sweep_slam'
  | 'spectral_tongue_lick'
  | 'karate_palm_chop'
  | 'counter_parry_burst'
  | 'aerial_dive_plunge'
  | 'aquatic_surge_dash'
  | 'martial_throw_slam';

export type MoveZoneAnchorMode3D = 'target' | 'caster_fixed' | 'caster_follow';

export type ElectricArcMotif3D =
  | 'sky_bolt_heavy'
  | 'sky_bolt_rainbow'
  | 'sky_bolt_golden'
  | 'radial_discharge'
  | 'cage_pillars'
  | 'rising_ground_arcs'
  | 'storm_curtain'
  | 'wandering_web'
  | 'terrain_grid'
  | 'ball_corona'
  | 'aura_crackle';

export interface ElectricArcSpec3D {
  /** Core filament radius multiplier (0.36 = fine spark hair, 1.0 = Thunderbolt standard, 1.75 = colossal Bolt Strike) */
  thickness: number;
  /** Plasma halo radius relative to core (1.7 = tight razor arc, 2.6 = roaring thick corona) */
  haloRatio: number;
  /** Lateral jagged zig-zag amplitude multiplier (0.6 = tight coherent rail, 1.0 = classic bolt, 1.5 = wild static) */
  jaggedness: number;
  /** Inner blazing core filament hex */
  coreHex: number;
  /** Outer electric plasma halo hex */
  haloHex: number;
  /** Secondary storm/accent rim hex */
  accentHex: number;
  /** Re-jitter flicker frequency in Hz */
  flickerHz: number;
  /** Structural arc formation motif */
  motif: ElectricArcMotif3D;
}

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

export type MoveCasterMotionKind3D = 'none' | 'dash_through' | 'leap_slam' | 'melee_rush' | 'spin_roll';

export type MoveImpactImpulseMode3D =
  | 'none'
  | 'radial_blast'
  | 'directional_push'
  | 'upward_launch'
  | 'vortex_pull'
  | 'quake_toss';

export interface MoveImpactImpulseProfile3D {
  mode: MoveImpactImpulseMode3D;
  /** Horizontal / radial knockback speed impulse (m/s base before scale boost) */
  strength: number;
  /** Vertical launch impulse (m/s base) */
  lift: number;
  /** Physical blast / shockwave reach in meters */
  radius: number;
  /** Whether physical particles & small orbs are pushed/swirled */
  affectsOrbs: boolean;
  /** Whether Pokémon / NPCs feel knockback or stagger */
  affectsActors: boolean;
}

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
  /** Spatial zone anchor: `'target'` (default projected hit), `'caster_fixed'` (stays at release ground spot), or `'caster_follow'` (follows the casting Pokémon as it moves!) */
  anchorMode?: MoveZoneAnchorMode3D;
  /** Per-move parameterized jagged electric arc tuning (varying thickness, colors, jaggedness & motif!) */
  electricArc?: ElectricArcSpec3D;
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
const WEB_SILK_MOVE_IDS = new Set(['spider_web', 'sticky_web', 'string_shot', 'toxic_thread', 'silk_trap']);
const SPORE_POWDER_MOVE_IDS = new Set([
  'sleep_powder',
  'poison_powder',
  'stun_spore',
  'spore',
  'cotton_spore',
  'rage_powder',
  'powder',
  'magic_powder',
  'poison_gas',
  'corrosive_gas',
  'sweet_scent',
  'spicy_extract',
  'sand_attack',
]);
const SPECTRAL_WISP_MOVE_IDS = new Set([
  'will_o_wisp',
  'confuse_ray',
  'nightmare',
  'curse',
  'spite',
  'memento',
  'trick_or_treat',
  'forests_curse',
  'destiny_bond',
  'grudge',
]);
const ACOUSTIC_STATUS_MOVE_IDS = new Set([
  'sing',
  'perish_song',
  'grass_whistle',
  'growl',
  'roar',
  'noble_roar',
  'screech',
  'supersonic',
  'metal_sound',
  'parting_shot',
  'confide',
  'sleep_talk',
]);
const GAZE_LOCK_MOVE_IDS = new Set([
  'leer',
  'glare',
  'mean_look',
  'scary_face',
  'baby_doll_eyes',
  'tearful_look',
  'fake_tears',
  'foresight',
  'odor_sleuth',
  'miracle_eye',
  'lock_on',
  'mind_reader',
  'laser_focus',
  'block',
  'flash',
  'spotlight',
]);
const CHARM_HEART_MOVE_IDS = new Set([
  'attract',
  'charm',
  'captivate',
  'lovely_kiss',
  'sweet_kiss',
  'flatter',
  'decorate',
  'play_nice',
  'tickle',
  'tail_whip',
]);
const GALE_REPEL_MOVE_IDS = new Set(['whirlwind', 'defog']);
const LIQUID_TAR_TOXIC_MOVE_IDS = new Set([
  'toxic',
  'venom_drench',
  'gastro_acid',
  'soak',
  'tar_shot',
  'octolock',
  'mud_sport',
  'water_sport',
]);
const ELECTRIC_STATUS_MOVE_IDS = new Set([
  'thunder_wave',
  'eerie_impulse',
  'electrify',
  'ion_deluge',
  'charge',
  'magnet_rise',
  'magnetic_flux',
]);
const GROUND_HAZARD_MOVE_IDS = new Set(['spikes', 'toxic_spikes', 'stealth_rock', 'leech_seed', 'worry_seed']);
const PSYCHIC_SLEEP_MOVE_IDS = new Set(['hypnosis', 'yawn', 'dark_void', 'telekinesis', 'kinesis']);
const SEAL_TAUNT_MOVE_IDS = new Set([
  'taunt',
  'swagger',
  'torment',
  'encore',
  'disable',
  'heal_block',
  'embargo',
  'imprison',
  'fairy_lock',
  'quash',
  'topsy_turvy',
  'follow_me',
  'instruct',
]);
const SWAP_TRICK_MOVE_IDS = new Set([
  'trick',
  'switcheroo',
  'skill_swap',
  'power_swap',
  'guard_swap',
  'heart_swap',
  'speed_swap',
  'guard_split',
  'power_split',
  'pain_split',
  'psycho_shift',
  'bestow',
  'after_you',
  'mimic',
  'mirror_move',
  'sketch',
  'role_play',
  'psych_up',
  'nature_power',
  'simple_beam',
  'doodle',
  'stuff_cheeks',
]);
const PHANTOM_CLONE_MOVE_IDS = new Set(['double_team']);
const SPATIAL_SHRINK_MOVE_IDS = new Set(['minimize']);
const DECOY_SUBSTITUTE_MOVE_IDS = new Set(['substitute', 'shed_tail']);
const ARMOR_FORTIFY_MOVE_IDS = new Set([
  'iron_defense',
  'harden',
  'withdraw',
  'defense_curl',
  'acid_armor',
  'amnesia',
  'stockpile',
  'cotton_guard',
  'shelter',
  'defend_order',
  'endure',
]);
const WIND_SPEED_MOVE_IDS = new Set([
  'tailwind',
  'agility',
  'rock_polish',
  'autotomize',
  'shift_gear',
  'gear_up',
  'tidy_up',
  'court_change',
]);
const ELEMENTAL_DANCE_MOVE_IDS = new Set([
  'swords_dance',
  'dragon_dance',
  'quiver_dance',
  'victory_dance',
  'feather_dance',
  'teeter_dance',
  'lunar_dance',
  'clangorous_soul',
  'extreme_evoboost',
  'dragon_cheer',
]);
const MARTIAL_POWER_MOVE_IDS = new Set([
  'bulk_up',
  'work_up',
  'howl',
  'belly_drum',
  'focus_energy',
  'hone_claws',
  'sharpen',
  'coil',
  'shell_smash',
  'no_retreat',
  'coaching',
  'helping_hand',
  'acupressure',
  'fillet_away',
  'take_heart',
  'power_shift',
  'power_trick',
]);
const CELESTIAL_MEDITATION_MOVE_IDS = new Set([
  'calm_mind',
  'meditate',
  'cosmic_power',
  'geomancy',
  'nasty_plot',
  'tail_glow',
]);
const BOTANICAL_GROWTH_MOVE_IDS = new Set(['growth', 'flower_shield', 'grassy_terrain', 'rototiller']);
const SPATIAL_ROOM_MATRIX_MOVE_IDS = new Set(['trick_room', 'wonder_room', 'magic_room', 'gravity', 'psychic_terrain']);
const WARP_TELEPORT_MOVE_IDS = new Set(['teleport', 'baton_pass', 'ally_switch']);
const HOLO_TRANSFORM_MOVE_IDS = new Set(['transform', 'conversion', 'conversion_2', 'camouflage', 'reflect_type']);
const PLAYFUL_CELEBRATE_MOVE_IDS = new Set([
  'splash',
  'celebrate',
  'happy_hour',
  'hold_hands',
  'teatime',
  'metronome',
  'assist',
  'copycat',
  'me_first',
  'snatch',
  'recycle',
  'lucky_chant',
  'entrainment',
]);
const AQUA_HEAL_MOVE_IDS = new Set(['aqua_ring', 'life_dew', 'shore_up', 'purify']);
const CELESTIAL_HEAL_MOVE_IDS = new Set([
  'synthesis',
  'morning_sun',
  'moonlight',
  'lunar_blessing',
  'floral_healing',
  'jungle_healing',
]);
const CHIME_HEAL_MOVE_IDS = new Set(['heal_bell', 'aromatherapy', 'wish', 'healing_wish', 'heal_pulse']);
const SLEEP_REST_MOVE_IDS = new Set(['rest', 'slack_off', 'roost']);
const CELLULAR_REGEN_MOVE_IDS = new Set([
  'recover',
  'soft_boiled',
  'milk_drink',
  'swallow',
  'ingrain',
  'refresh',
  'heal_order',
  'strength_sap',
  'revival_blessing',
]);

export const STATUS_RITUAL_SUB_STYLES: ReadonlySet<MoveSubStyleId> = new Set<MoveSubStyleId>([
  'status_weather',
  'status_heal',
  'status_barrier',
  'status_buff',
  'status_hex',
  'web_silk_trap',
  'spore_powder_cloud',
  'spectral_wisp_curse',
  'acoustic_status_wave',
  'gaze_intimidate_lock',
  'charm_heart_aura',
  'gale_repel_gust',
  'liquid_tar_toxic_splash',
  'electric_status_arc',
  'ground_hazard_traps',
  'psychic_sleep_hypnosis',
  'seal_taunt_disrupt',
  'swap_trick_mimic',
  'phantom_clone_dash',
  'spatial_shrink_pulse',
  'decoy_substitute_pop',
  'armor_shell_fortify',
  'wind_speed_surge',
  'elemental_dance_ritual',
  'martial_power_surge',
  'celestial_meditation',
  'botanical_growth',
  'spatial_room_matrix',
  'warp_teleport',
  'holo_transform',
  'playful_celebrate',
  'aqua_heal_ring',
  'celestial_heal_beam',
  'chime_heal_wave',
  'sleep_rest_bubbles',
  'cellular_regen',
]);

export function isStatusRitualSubStyle(subStyle: MoveSubStyleId): boolean {
  return STATUS_RITUAL_SUB_STYLES.has(subStyle);
}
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
  'wide_guard',
  'quick_guard',
  'substitute',
  'burning_bulwark',
  'mat_block',
  'crafty_shield',
  'endure',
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
const TIMBER_MOVE_IDS = new Set(['wood_hammer', 'ivy_cudgel']);
const SEED_MOVE_IDS = new Set(['seed_bomb', 'bullet_seed', 'worry_seed', 'sappy_seed', 'apple_acid']);

// Batch 4: De-homogenized cross-type offensive specialty families
const MARTIAL_KICK_MOVE_IDS = new Set([
  'double_kick',
  'mega_kick',
  'jump_kick',
  'rolling_kick',
  'low_kick',
  'high_jump_kick',
  'triple_kick',
  'blaze_kick',
  'trop_kick',
  'thunderous_kick',
  'axe_kick',
  'triple_axel',
  'low_sweep',
  'soul_stealing_7_star_strike',
]);
const CLAW_RAKE_MOVE_IDS = new Set(['scratch', 'slash', 'metal_claw', 'crush_claw', 'dragon_claw', 'shadow_claw']);
const WING_GUST_MOVE_IDS = new Set(['wing_attack', 'steel_wing', 'dual_wingbeat', 'esper_wing', 'aerial_ace']);
const SPECIALTY_THROW_BOMB_MOVE_IDS = new Set([
  'egg_bomb',
  'octazooka',
  'sludge',
  'syrup_bomb',
  'present',
  'anchor_shot',
  'malignant_chain',
  'infestation',
  'population_bomb',
  'salt_cure',
  'scorching_sands',
]);
const ENERGY_ORB_SPHERE_MOVE_IDS = new Set([
  'aura_sphere',
  'focus_blast',
  'energy_ball',
  'mist_ball',
  'weather_ball',
  'mirror_shot',
  'magnet_bomb',
  'night_shade',
  'night_daze',
  'psystrike',
  'mystical_power',
  'bitter_malice',
  'infernal_parade',
  'ruination',
  'snipe_shot',
  'shell_side_arm',
]);
const TAIL_SWEEP_SLAM_MOVE_IDS = new Set([
  'iron_tail',
  'aqua_tail',
  'dragon_tail',
  'poison_tail',
  'tail_slap',
  'breaking_swipe',
]);
const KARATE_PALM_CHOP_MOVE_IDS = new Set([
  'pound',
  'karate_chop',
  'cross_chop',
  'brick_break',
  'arm_thrust',
  'wake_up_slap',
  'force_palm',
  'dual_chop',
  'knock_off',
  'smelling_salts',
]);
const COUNTER_PARRY_MOVE_IDS = new Set([
  'counter',
  'reversal',
  'revenge',
  'payback',
  'punishment',
  'retaliate',
  'facade',
]);
const AERIAL_DIVE_MOVE_IDS = new Set([
  'fly',
  'bounce',
  'sky_drop',
  'brave_bird',
  'sky_attack',
  'acrobatics',
  'dragon_ascent',
  'floaty_fall',
  'flying_press',
  'malicious_moonsault',
]);
const AQUATIC_SURGE_MOVE_IDS = new Set([
  'waterfall',
  'dive',
  'aqua_jet',
  'liquidation',
  'wave_crash',
  'flip_turn',
]);
const MARTIAL_THROW_MOVE_IDS = new Set([
  'seismic_toss',
  'vital_throw',
  'storm_throw',
  'circle_throw',
  'submission',
  'body_press',
]);

/**
 * Core handcrafted moves whose dedicated 3D archetype (`fire_jet`, `water_jet`, `ice_spears`,
 * `lightning_strike`, `rock_slide`, `stone_edge`, `tectonic_quake`, `draco_meteor`, `energy_beam`,
 * `psychic_telekinesis`, `spectral_rift_wisp`, `lunar_prism_bloom`, `venom_mire_burst`, `gale_stream`,
 * `wind_vortex`, `elemental_trap_vortex`, `kinetic_strike`, `steel_blade_barrage`, `thorn_vine_surge`)
 * must NEVER be hijacked by generic keyword/behavior fallbacks!
 */
const CORE_HANDCRAFTED_ARCHETYPE_IDS = new Set([
  'flamethrower',
  'hydro_pump',
  'water_gun',
  'surf',
  'splishy_splash',
  'ice_beam',
  'blizzard',
  'thunderbolt',
  'thunder',
  'thunder_shock',
  'shock_wave',
  'volt_switch',
  'pika_papow',
  'earthquake',
  'fissure',
  'magnitude',
  'rock_slide',
  'rock_throw',
  'stone_edge',
  'hurricane',
  'twister',
  'gust',
  'fire_spin',
  'magma_storm',
  'whirlpool',
  'sand_tomb',
  'draco_meteor',
  'flash_cannon',
  'solar_beam',
  'hyper_beam',
  'frenzy_plant',
  'sludge_wave',
  'shadow_star',
  'dark_pulse',
  'moonblast',
  'bug_buzz',
  'behemoth_blade',
  'close_combat',
  'psychic_nova',
  'psychic',
  'confusion',
  'psyshock',
  'giga_impact',
]);

// Strictly genuine hammer / club / cudgel moves that visually summon an overhead hammer/club!
const ANVIL_SLAM_MOVE_IDS = new Set([
  'gigaton_hammer',
  'hammer_arm',
  'ice_hammer',
  'crabhammer',
  'dragon_hammer',
  'bone_club',
  'shadow_bone',
]);

// Heavy stomps, body slams, headbutts, plunges & throws — hammer-FREE crushing shockwave impacts!
const SEISMIC_STOMP_MOVE_IDS = new Set([
  'bulldoze',
  'heavy_slam',
  'iron_head',
  'hard_press',
  'body_slam',
  'double_edge',
  'skull_bash',
  'stomp',
  'stomping_tantrum',
  'strength',
  'high_horsepower',
  'headlong_rush',
  'heat_crash',
  'body_press',
  'grav_apple',
  'head_smash',
  'rock_smash',
  'sky_drop',
  'seismic_toss',
  'vital_throw',
  'submission',
  'circle_throw',
  'storm_throw',
  'superpower',
  'flying_press',
  'supercell_slam',
  'icicle_crash',
  'fly',
  'bounce',
  'headbutt',
  'head_charge',
  'pulverizing_pancake',
  'raging_bull',
  'rock_climb',
  'malicious_moonsault',
  'searing_sunraze_smash',
]);

const FIXED_GROUND_FIELD_IDS = new Set([
  'electric_terrain',
  'grassy_terrain',
  'misty_terrain',
  'psychic_terrain',
  'trick_room',
  'wonder_room',
  'magic_room',
  'gravity',
  'spikes',
  'toxic_spikes',
  'stealth_rock',
  'sticky_web',
  'mud_sport',
  'rototiller',
]);

function hasWordToken(id: string, ...words: string[]): boolean {
  const parts = id.split('_');
  return words.some((w) => parts.includes(w));
}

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

  // 1. Cross-Type Universal Signatures: Status / Weather / Web & Silk / Heal / Barrier / Buff / Hex (all 270 Status moves!)
  if (damageClass === 'status' || input.category === 'support') {
    if (WEB_SILK_MOVE_IDS.has(id)) {
      const isSilkTrap = id === 'silk_trap';
      const isStickyWeb = id === 'sticky_web';
      const isToxicThread = id === 'toxic_thread';
      const isStringShot = id === 'string_shot';
      return {
        subStyle: 'web_silk_trap',
        paletteOverride: isToxicThread
          ? [0xf5d0fe, 0xc026d3, 0xa3e635]
          : isStickyWeb
            ? [0xf8fafc, 0xd9f99d, 0xfbbf24]
            : [0xffffff, 0xe0f7ff, 0x94a3b8],
        powerScale: isStickyWeb || isSilkTrap ? 1.12 : 1.04,
        durationScale: isStickyWeb ? 1.35 : isSilkTrap ? 1.24 : 1.12,
        burstWaves: 1,
        audioVariant: isSilkTrap ? 'status_barrier' : 'status_hex',
        styleTagZh: isSilkTrap
          ? '立体蛛丝护茧'
          : isStickyWeb
            ? '粘滞地网蛛丝'
            : isToxicThread
              ? '剧毒紫丝缠绕'
              : isStringShot
                ? '急射吐丝缠缚'
                : '立体蛛网捕缚',
        anchorMode: isStickyWeb ? 'caster_fixed' : isSilkTrap ? 'caster_follow' : 'target',
      };
    }
    if (SPORE_POWDER_MOVE_IDS.has(id)) {
      const isSand = id === 'sand_attack';
      const isCotton = id === 'cotton_spore';
      const isSleep = id === 'sleep_powder' || id === 'spore';
      const isStun = id === 'stun_spore';
      const isPoison = id === 'poison_powder' || id === 'poison_gas' || id === 'corrosive_gas';
      const isSweet = id === 'sweet_scent' || id === 'magic_powder';
      return {
        subStyle: 'spore_powder_cloud',
        paletteOverride: isSand
          ? [0xfff3bf, 0xe9c46a, 0xa47148]
          : isCotton
            ? [0xffffff, 0xf1f5f9, 0x94a3b8]
            : isSleep
              ? [0xe9fac8, 0x8ce99a, 0x38d9a9]
              : isStun
                ? [0xfff9db, 0xffe066, 0xf59f00]
                : isPoison
                  ? [0xf5d0fe, 0xae3ec9, 0x84cc16]
                  : isSweet
                    ? [0xfff0f6, 0xffb3d9, 0xf06595]
                    : [0xffe3e3, 0xff6b6b, 0xd9480f],
        powerScale: 1.02,
        durationScale: isSand ? 0.96 : 1.08,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isSand
          ? '飞沙迷目扬尘'
          : isCotton
            ? '绵柔棉孢飘散'
            : isSleep
              ? '催眠孢子迷云'
              : isStun
                ? '电芒麻痹花粉'
                : isPoison
                  ? '剧毒酸雾弥漫'
                  : isSweet
                    ? '芬芳花香飘散'
                    : '赤金怒粉扬散',
        anchorMode: 'target',
      };
    }
    if (SPECTRAL_WISP_MOVE_IDS.has(id)) {
      const isWisp = id === 'will_o_wisp' || id === 'confuse_ray' || id === 'trick_or_treat';
      const isPumpkin = id === 'trick_or_treat';
      const isForest = id === 'forests_curse';
      const isBond = id === 'destiny_bond' || id === 'grudge' || id === 'spite';
      return {
        subStyle: 'spectral_wisp_curse',
        paletteOverride: isPumpkin
          ? [0xffedd5, 0xf97316, 0x7c2d12]
          : isForest
            ? [0xd8f5a2, 0x40c057, 0x1b4332]
            : [0xa5f3fc, 0x818cf8, 0x4c1d95],
        powerScale: 1.05,
        durationScale: 1.12,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isPumpkin
          ? '万圣南瓜灵火'
          : isForest
            ? '森灵缠根咒印'
            : isWisp
              ? '幽蓝灵火环舞'
              : isBond
                ? '幽魂锁链牵绊'
                : id === 'curse'
                  ? '诡秘咒钉怨印'
                  : '梦魇幻瞳暗影',
        anchorMode: isBond ? 'caster_follow' : 'target',
      };
    }
    if (ACOUSTIC_STATUS_MOVE_IDS.has(id)) {
      const isMelodic = id === 'sing' || id === 'grass_whistle' || id === 'perish_song' || id === 'sleep_talk';
      const isHarsh = id === 'screech' || id === 'supersonic' || id === 'metal_sound';
      return {
        subStyle: 'acoustic_status_wave',
        paletteOverride:
          id === 'perish_song'
            ? [0xf3e8ff, 0xc084fc, 0x4c1d95]
            : isMelodic
              ? [0xfff0f6, 0xff85c0, 0xf06595]
              : isHarsh
                ? [0xe0f7ff, 0x67e8f9, 0x0284c7]
                : [0xfff3bf, 0xffb703, 0xd9480f],
        powerScale: 1.02,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'melody',
        styleTagZh:
          id === 'perish_song'
            ? '终焉挽歌鸣响'
            : isMelodic
              ? '柔音旋律音符'
              : isHarsh
                ? '刺耳锯齿音波'
                : '震慑咆哮气浪',
        anchorMode: 'target',
      };
    }
    if (GAZE_LOCK_MOVE_IDS.has(id)) {
      const isSpotlight = id === 'spotlight';
      const isFlash = id === 'flash';
      const isReticle =
        id === 'lock_on' || id === 'mind_reader' || id === 'laser_focus' || id === 'foresight' || id === 'odor_sleuth' || id === 'miracle_eye';
      const isTears = id === 'fake_tears' || id === 'tearful_look' || id === 'baby_doll_eyes';
      return {
        subStyle: 'gaze_intimidate_lock',
        paletteOverride: isSpotlight
          ? [0xffffff, 0xfff3bf, 0xffd43b]
          : isFlash
            ? [0xffffff, 0xfff9db, 0xffe066]
            : isReticle
              ? [0xe0f7ff, 0x22d3ee, 0xf43f5e]
              : isTears
                ? [0xe0f2fe, 0x7dd3fc, 0x38bdf8]
                : [0xffe3e3, 0xff4d6d, 0xffb703],
        powerScale: 1.04,
        durationScale: isFlash ? 0.85 : 1.05,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isSpotlight
          ? '天降聚光灯柱'
          : isFlash
            ? '炫目星芒闪光'
            : isReticle
              ? '全息准星锁定'
              : isTears
                ? '晶莹泪光楚瞳'
                : '赤红威慑目光',
        anchorMode: isFlash ? 'caster_fixed' : 'target',
      };
    }
    if (CHARM_HEART_MOVE_IDS.has(id)) {
      return {
        subStyle: 'charm_heart_aura',
        paletteOverride: [0xfff0f6, 0xff6b9d, 0xf06595],
        powerScale: 1.02,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'melody',
        styleTagZh: id === 'decorate' ? '甜彩星礼装饰' : '粉金爱心魅惑',
        anchorMode: 'target',
      };
    }
    if (GALE_REPEL_MOVE_IDS.has(id)) {
      return {
        subStyle: 'gale_repel_gust',
        paletteOverride: id === 'defog' ? [0xffffff, 0xc3fae8, 0x38d9a9] : [0xffffff, 0xe0f7ff, 0x74c0fc],
        powerScale: 1.12,
        durationScale: 1.08,
        burstWaves: 1,
        audioVariant: 'status_weather',
        styleTagZh: id === 'defog' ? '清风散雾扫荡' : '烈风气旋吹飞',
        anchorMode: 'target',
      };
    }
    if (LIQUID_TAR_TOXIC_MOVE_IDS.has(id)) {
      const isSoak = id === 'soak' || id === 'water_sport';
      const isTar = id === 'tar_shot' || id === 'mud_sport';
      const isOcto = id === 'octolock';
      return {
        subStyle: 'liquid_tar_toxic_splash',
        paletteOverride: isSoak
          ? [0xe0f7ff, 0x38bdf8, 0x0284c7]
          : isTar
            ? [0x52525b, 0x27272a, 0x09090b]
            : isOcto
              ? [0xf9a8d4, 0x9d174d, 0x500724]
              : [0xf5d0fe, 0xa855f7, 0x84cc16],
        powerScale: 1.04,
        durationScale: 1.1,
        burstWaves: 1,
        audioVariant: isSoak ? 'steam' : 'status_hex',
        styleTagZh: isSoak
          ? '飞溅水花浸润'
          : isTar
            ? '沸腾黑沥青泼溅'
            : isOcto
              ? '深海触手绞固'
              : '冒泡剧毒酸池',
        anchorMode: id === 'mud_sport' ? 'caster_fixed' : 'target',
      };
    }
    if (ELECTRIC_STATUS_MOVE_IDS.has(id)) {
      const isCasterField = id === 'magnet_rise' || id === 'magnetic_flux' || id === 'charge' || id === 'ion_deluge';
      return {
        subStyle: 'electric_status_arc',
        paletteOverride: [0xfff9db, 0xffe066, 0x22d3ee],
        powerScale: 1.04,
        durationScale: 1.08,
        burstWaves: 1,
        audioVariant: isCasterField ? 'status_buff' : 'status_hex',
        styleTagZh: isCasterField ? '双极电磁浮环' : '分形麻痹电磁波',
        anchorMode: isCasterField ? 'caster_follow' : 'target',
        electricArc: {
          thickness: id === 'thunder_wave' ? 0.44 : 0.56,
          haloRatio: 1.9,
          jaggedness: 1.32,
          coreHex: 0xfff9db,
          haloHex: 0xffe066,
          accentHex: 0x22d3ee,
          flickerHz: 18,
          motif: 'aura_crackle',
        },
      };
    }
    if (GROUND_HAZARD_MOVE_IDS.has(id)) {
      const isSeed = id === 'leech_seed' || id === 'worry_seed';
      const isRock = id === 'stealth_rock';
      const isToxic = id === 'toxic_spikes';
      return {
        subStyle: 'ground_hazard_traps',
        paletteOverride: isSeed
          ? [0xd8f5a2, 0x51cf66, 0x2b8a3e]
          : isRock
            ? [0xe2d4c3, 0xa68a64, 0x5c4b3c]
            : isToxic
              ? [0xd8f5a2, 0xb932d6, 0x4c1d95]
              : [0xf1f5f9, 0x94a3b8, 0x475569],
        powerScale: 1.06,
        durationScale: 1.28,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isSeed
          ? '寄生藤种缠绕'
          : isRock
            ? '隐形浮岩陷阱'
            : isToxic
              ? '剧毒菱刺陷阱'
              : '撒菱铁蒺藜阵',
        anchorMode: isSeed ? 'target' : 'caster_fixed',
      };
    }
    if (PSYCHIC_SLEEP_MOVE_IDS.has(id)) {
      const isYawn = id === 'yawn';
      const isDarkVoid = id === 'dark_void';
      const isLev = id === 'telekinesis' || id === 'kinesis';
      return {
        subStyle: 'psychic_sleep_hypnosis',
        paletteOverride: isDarkVoid
          ? [0xf43f5e, 0x4c1d95, 0x090418]
          : isYawn
            ? [0xffffff, 0xbae6fd, 0xf0abfc]
            : [0xffdeeb, 0xf472b6, 0x67e8f9],
        powerScale: 1.05,
        durationScale: 1.12,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isYawn
          ? '虹彩哈欠梦泡'
          : isDarkVoid
            ? '暗黑深渊黑洞'
            : isLev
              ? '念力浮空光环'
              : '螺旋催眠幻波',
        anchorMode: 'target',
      };
    }
    if (SEAL_TAUNT_MOVE_IDS.has(id)) {
      const isAnger = id === 'taunt' || id === 'swagger' || id === 'torment';
      const isSealX = id === 'disable' || id === 'heal_block' || id === 'embargo' || id === 'imprison';
      const isFairyLock = id === 'fairy_lock';
      return {
        subStyle: 'seal_taunt_disrupt',
        paletteOverride: isAnger
          ? [0xfff3bf, 0xff4d4f, 0x991b1b]
          : isSealX
            ? [0xffe3e3, 0xf43f5e, 0x7c3aed]
            : isFairyLock
              ? [0xfff0f6, 0xfcc2d7, 0xfab005]
              : [0xfff9db, 0xffd43b, 0x38bdf8],
        powerScale: 1.04,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isAnger
          ? '赤焰激怒挑衅'
          : isSealX
            ? '绯红交叉封印'
            : isFairyLock
              ? '妖精金锁禁锢'
              : '号令导引光环',
        anchorMode: id === 'follow_me' || id === 'imprison' ? 'caster_follow' : 'target',
      };
    }
    if (SWAP_TRICK_MOVE_IDS.has(id)) {
      const isBerry = id === 'stuff_cheeks';
      const isSwap =
        id.includes('swap') || id.includes('split') || id === 'trick' || id === 'switcheroo' || id === 'psycho_shift' || id === 'bestow';
      return {
        subStyle: 'swap_trick_mimic',
        paletteOverride: isBerry ? [0xffedd5, 0xfb923c, 0x51cf66] : [0xe0f7ff, 0x38bdf8, 0xf472b6],
        powerScale: 1.02,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh: isBerry ? '丰盛树果大快朵颐' : isSwap ? '双轨光球戏法互换' : '棱镜映照仿效',
        anchorMode: isBerry ? 'caster_follow' : 'target',
      };
    }
    if (PHANTOM_CLONE_MOVE_IDS.has(id)) {
      return {
        subStyle: 'phantom_clone_dash',
        paletteOverride: [0xffffff, 0xa5f3fc, 0x38bdf8],
        powerScale: 1.04,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: '残影高速分身',
        anchorMode: 'caster_follow',
      };
    }
    if (SPATIAL_SHRINK_MOVE_IDS.has(id)) {
      return {
        subStyle: 'spatial_shrink_pulse',
        paletteOverride: [0xffffff, 0xc084fc, 0x7c3aed],
        powerScale: 1.0,
        durationScale: 0.95,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: '空间坍缩微化',
        anchorMode: 'caster_follow',
      };
    }
    if (DECOY_SUBSTITUTE_MOVE_IDS.has(id)) {
      return {
        subStyle: 'decoy_substitute_pop',
        paletteOverride: [0xfef3c7, 0x51cf66, 0x2b8a3e],
        powerScale: 1.08,
        durationScale: 1.25,
        burstWaves: 1,
        audioVariant: 'status_barrier',
        styleTagZh: id === 'shed_tail' ? '断尾替身偶阵' : '烟雾替身玩偶',
        anchorMode: 'caster_fixed',
      };
    }
    if (ARMOR_FORTIFY_MOVE_IDS.has(id)) {
      const isCotton = id === 'cotton_guard';
      const isBees = id === 'defend_order';
      const isAcid = id === 'acid_armor';
      const isChrome = id === 'iron_defense' || id === 'harden' || id === 'shelter';
      return {
        subStyle: 'armor_shell_fortify',
        paletteOverride: isCotton
          ? [0xffffff, 0xf8fafc, 0xdbeafe]
          : isBees
            ? [0xfef08a, 0xfacc15, 0xb45309]
            : isAcid
              ? [0xf5d0fe, 0xc084fc, 0x7e22ce]
              : isChrome
                ? [0xf8fafc, 0x94a3b8, 0x334155]
                : [0xe0f7ff, 0x38bdf8, 0x0284c7],
        powerScale: 1.06,
        durationScale: 1.1,
        burstWaves: 1,
        audioVariant: 'status_barrier',
        styleTagZh: isCotton
          ? '蓬松棉絮护体'
          : isBees
            ? '蜂群护卫指令'
            : isAcid
              ? '液态水银溶化'
              : isChrome
                ? '精钢甲壳硬化'
                : '硬壳旋流护身',
        anchorMode: 'caster_follow',
      };
    }
    if (WIND_SPEED_MOVE_IDS.has(id)) {
      const isGear = id === 'shift_gear' || id === 'gear_up';
      return {
        subStyle: 'wind_speed_surge',
        paletteOverride: isGear
          ? [0xf8fafc, 0x94a3b8, 0xfbbf24]
          : id === 'rock_polish'
            ? [0xffffff, 0xfef08a, 0xd97706]
            : [0xffffff, 0xa5f3fc, 0x38bdf8],
        powerScale: 1.06,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: isGear ? '咬合齿轮换档' : id === 'rock_polish' ? '岩壳抛光提速' : '疾风滑流加速',
        anchorMode: 'caster_follow',
      };
    }
    if (ELEMENTAL_DANCE_MOVE_IDS.has(id)) {
      const isSwords = id === 'swords_dance';
      const isDragon = id === 'dragon_dance' || id === 'clangorous_soul' || id === 'dragon_cheer';
      const isQuiver = id === 'quiver_dance';
      const isFeather = id === 'feather_dance';
      const isLunar = id === 'lunar_dance';
      const isEvo = id === 'extreme_evoboost';
      return {
        subStyle: 'elemental_dance_ritual',
        paletteOverride: isSwords
          ? [0xffffff, 0x7dd3fc, 0xfbbf24]
          : isDragon
            ? [0xfff3bf, 0xff6b24, 0x38bdf8]
            : isQuiver
              ? [0xfff0f6, 0xf472b6, 0x67e8f9]
              : isLunar
                ? [0xffffff, 0xe0f2fe, 0x818cf8]
                : [0xffffff, 0xfde047, 0xff6b6b],
        powerScale: isEvo ? 1.24 : 1.1,
        durationScale: 1.12,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: isSwords
          ? '六刃飞剑环舞'
          : isDragon
            ? '双龙赤蓝旋舞'
            : isQuiver
              ? '幻彩蝶鳞磷舞'
              : isFeather
                ? '雪羽飘散轻舞'
                : isLunar
                  ? '新月星辉祈舞'
                  : isEvo
                    ? '九彩齐聚升华'
                    : '胜利烈焰旋舞',
        anchorMode: 'caster_follow',
      };
    }
    if (MARTIAL_POWER_MOVE_IDS.has(id)) {
      const isShellSmash = id === 'shell_smash';
      const isHone = id === 'hone_claws' || id === 'sharpen';
      const isDrum = id === 'belly_drum';
      const isCoil = id === 'coil';
      return {
        subStyle: 'martial_power_surge',
        paletteOverride: isCoil
          ? [0xd8f5a2, 0xa855f7, 0x2b8a3e]
          : isHone
            ? [0xffffff, 0xe2e8f0, 0x38bdf8]
            : [0xfff3bf, 0xff6b24, 0xc92a2a],
        powerScale: 1.08,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: isShellSmash
          ? '破壳爆裂觉醒'
          : isHone
            ? '利爪寒光磨砺'
            : isDrum
              ? '腹鼓震荡战波'
              : isCoil
                ? '盘蜷蛇灵蓄势'
                : '斗志气焰爆发',
        anchorMode: 'caster_follow',
      };
    }
    if (CELESTIAL_MEDITATION_MOVE_IDS.has(id)) {
      const isGeo = id === 'geomancy';
      const isTailGlow = id === 'tail_glow';
      const isNasty = id === 'nasty_plot';
      return {
        subStyle: 'celestial_meditation',
        paletteOverride: isTailGlow
          ? [0xffffff, 0xfef08a, 0xa3e635]
          : isNasty
            ? [0xf5d0fe, 0xa855f7, 0xf43f5e]
            : isGeo
              ? [0xffffff, 0x38bdf8, 0xf472b6]
              : [0xf3d9fa, 0xe879f9, 0x67e8f9],
        powerScale: isGeo ? 1.2 : 1.08,
        durationScale: 1.12,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: isGeo
          ? '七彩大地光柱'
          : isTailGlow
            ? '萤火星辉耀目'
            : isNasty
              ? '紫电诡计暗涌'
              : '星轨冥想意境',
        anchorMode: 'caster_follow',
      };
    }
    if (BOTANICAL_GROWTH_MOVE_IDS.has(id)) {
      const isField = id === 'grassy_terrain' || id === 'rototiller';
      return {
        subStyle: 'botanical_growth',
        paletteOverride: [0xd8f5a2, 0x51cf66, 0x2b8a3e],
        powerScale: isField ? 1.16 : 1.06,
        durationScale: isField ? 1.28 : 1.08,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: id === 'grassy_terrain' ? '青草繁花场地' : id === 'flower_shield' ? '繁花绽放护环' : '生机藤花萌发',
        anchorMode: isField ? 'caster_fixed' : 'caster_follow',
      };
    }
    if (SPATIAL_ROOM_MATRIX_MOVE_IDS.has(id)) {
      return {
        subStyle: 'spatial_room_matrix',
        paletteOverride: [0xffdeeb, 0xf06595, 0x7950f2],
        powerScale: 1.16,
        durationScale: 1.32,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: id === 'psychic_terrain' ? '霓虹超能场地' : id === 'gravity' ? '重力压制力场' : '异维空间矩阵',
        anchorMode: 'caster_fixed',
      };
    }
    if (WARP_TELEPORT_MOVE_IDS.has(id)) {
      return {
        subStyle: 'warp_teleport',
        paletteOverride: [0xffffff, 0xa5f3fc, 0x22d3ee],
        powerScale: 1.08,
        durationScale: 0.96,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: id === 'baton_pass' ? '接棒跃迁光柱' : '瞬移空间折跃',
        anchorMode: 'caster_follow',
      };
    }
    if (HOLO_TRANSFORM_MOVE_IDS.has(id)) {
      return {
        subStyle: 'holo_transform',
        paletteOverride: [0xffffff, 0x22d3ee, 0xf472b6],
        powerScale: 1.04,
        durationScale: 1.02,
        burstWaves: 1,
        audioVariant: 'status_buff',
        styleTagZh: '全息扫描变身',
        anchorMode: 'caster_follow',
      };
    }
    if (PLAYFUL_CELEBRATE_MOVE_IDS.has(id)) {
      const isSplash = id === 'splash';
      const isCoins = id === 'happy_hour';
      const isMetro = id === 'metronome';
      return {
        subStyle: 'playful_celebrate',
        paletteOverride: isSplash ? [0xffffff, 0x38bdf8, 0x0284c7] : [0xffffff, 0xffd43b, 0xf472b6],
        powerScale: 1.02,
        durationScale: 1.0,
        burstWaves: 1,
        audioVariant: isCoins ? 'coin_rain' : 'melody',
        styleTagZh: isSplash ? '欢腾水花跃起' : isCoins ? '金币漫天欢乐' : isMetro ? '摇摆挥指节拍' : '庆典彩带星雨',
        anchorMode: 'caster_follow',
      };
    }
    if (AQUA_HEAL_MOVE_IDS.has(id)) {
      const isShore = id === 'shore_up';
      return {
        subStyle: 'aqua_heal_ring',
        paletteOverride: isShore ? [0xfff3bf, 0xe9c46a, 0xa47148] : [0xe0f7ff, 0x38bdf8, 0x69db7c],
        powerScale: 1.06,
        durationScale: 1.1,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh: isShore ? '聚沙成丘治愈' : id === 'life_dew' ? '生命露珠甘霖' : '液态水流愈环',
        anchorMode: 'caster_follow',
      };
    }
    if (CELESTIAL_HEAL_MOVE_IDS.has(id)) {
      const isMoon = id === 'moonlight' || id === 'lunar_blessing';
      const isJungle = id === 'jungle_healing';
      const isFloral = id === 'floral_healing' || isJungle;
      return {
        subStyle: 'celestial_heal_beam',
        paletteOverride: isMoon
          ? [0xffffff, 0xbae6fd, 0x818cf8]
          : isJungle
            ? [0xd8f5a2, 0x51cf66, 0xff85c0]
            : isFloral
              ? [0xfff0f6, 0xff85c0, 0x51cf66]
              : [0xffffff, 0xfff3bf, 0x69db7c],
        powerScale: 1.1,
        durationScale: 1.12,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh: isMoon ? '皎洁月华光柱' : isJungle ? '翠蔓繁花丛林愈' : isFloral ? '繁花花环馥郁愈' : '天降金辉光合',
        anchorMode: 'caster_follow',
      };
    }
    if (CHIME_HEAL_MOVE_IDS.has(id)) {
      const isWish = id === 'wish' || id === 'healing_wish';
      return {
        subStyle: 'chime_heal_wave',
        paletteOverride: isWish ? [0xffffff, 0xffe066, 0xfbbf24] : [0xffffff, 0x69db7c, 0xffe066],
        powerScale: 1.08,
        durationScale: 1.1,
        burstWaves: 1,
        audioVariant: 'melody',
        styleTagZh: isWish ? '流星祈愿星辉' : id === 'heal_pulse' ? '治愈心波脉冲' : '金铃清音愈波',
        anchorMode: id === 'heal_pulse' ? 'target' : 'caster_follow',
      };
    }
    if (SLEEP_REST_MOVE_IDS.has(id)) {
      return {
        subStyle: 'sleep_rest_bubbles',
        paletteOverride: id === 'roost' ? [0xffffff, 0xd8f5a2, 0x69db7c] : [0xffffff, 0xbae6fd, 0x38bdf8],
        powerScale: 1.04,
        durationScale: 1.1,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh: id === 'roost' ? '落羽栖息疗愈' : '梦泡泡安眠回复',
        anchorMode: 'caster_follow',
      };
    }
    if (CELLULAR_REGEN_MOVE_IDS.has(id)) {
      const isRev = id === 'revival_blessing';
      return {
        subStyle: 'cellular_regen',
        paletteOverride: isRev ? [0xffffff, 0xffe066, 0xfbbf24] : [0xffffff, 0x69db7c, 0x67e8f9],
        powerScale: isRev ? 1.18 : 1.06,
        durationScale: 1.08,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh:
          id === 'ingrain'
            ? '盘根扎土汲愈'
            : id === 'soft_boiled' || id === 'milk_drink'
              ? '暖光生蛋滋养'
              : isRev
                ? '圣光复生祈祷'
                : '双螺旋生命再生',
        anchorMode: 'caster_follow',
      };
    }
    if (id === 'electric_terrain') {
      return {
        subStyle: 'electric_web_field',
        paletteOverride: [0xfff9db, 0xffe066, 0x22d3ee],
        powerScale: 1.18,
        durationScale: 1.32,
        burstWaves: 1,
        audioVariant: 'status_weather',
        styleTagZh: '固定电气场地网格',
        anchorMode: 'caster_fixed',
        electricArc: {
          thickness: 0.54,
          haloRatio: 1.95,
          jaggedness: 0.88,
          coreHex: 0xfff9db,
          haloHex: 0xffe066,
          accentHex: 0x22d3ee,
          flickerHz: 14,
          motif: 'terrain_grid',
        },
      };
    }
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
        anchorMode: 'caster_fixed',
      };
    }
    if (HEAL_MOVE_IDS.has(id) || behavior === 'team_heal' || (input.healPct ?? 0) > 0) {
      return {
        subStyle: 'status_heal',
        paletteOverride: id === 'shore_up' ? [0xfff3bf, 0xe9c46a, 0xa47148] : [0xffffff, 0x69db7c, 0x2b8a3e],
        powerScale: 1.05,
        durationScale: 1.05,
        burstWaves: 1,
        audioVariant: 'status_heal',
        styleTagZh: id === 'shore_up' ? '聚沙成丘治愈' : '生命治愈光环',
        anchorMode: 'caster_follow',
      };
    }
    if (id === 'mist' || id === 'haze' || id === 'misty_terrain' || id === 'smokescreen' || id === 'aromatic_mist') {
      const mistPal: readonly [number, number, number] =
        id === 'haze' || id === 'smokescreen'
          ? [0xcbd5e1, 0x475569, 0x0f172a]
          : id === 'misty_terrain' || id === 'aromatic_mist'
            ? [0xfff0f6, 0xfcc2d7, 0xd0bfff]
            : [0xffffff, 0xd8f5ff, 0x99d8f5];
      return {
        subStyle: 'status_barrier',
        paletteOverride: mistPal,
        powerScale: 1.12,
        durationScale: 1.35,
        burstWaves: 1,
        audioVariant: 'status_barrier',
        styleTagZh:
          id === 'haze'
            ? '暗影黑雾弥漫'
            : id === 'smokescreen'
              ? '浓烟迷雾遮蔽'
              : id === 'misty_terrain'
                ? '粉雾妖精场地'
                : id === 'aromatic_mist'
                  ? '粉雾芳香弥漫'
                  : '寒霜白雾弥漫',
        anchorMode: 'caster_fixed',
      };
    }
    const NON_BARRIER_STATUS_IDS = new Set(['taunt', 'torment', 'encore', 'rage_powder', 'follow_me', 'spotlight', 'stuff_cheeks']);
    if (!NON_BARRIER_STATUS_IDS.has(id) && (BARRIER_MOVE_IDS.has(id) || behavior === 'team_def_screen' || behavior === 'orbit_guard' || behavior === 'taunt_guard')) {
      const isAurora = id === 'aurora_veil';
      const isCotton = id === 'cotton_guard';
      const isReflect = id === 'reflect' || id === 'reflect_screen';
      const isLightScreen = id === 'light_screen';
      const isTacticalWall = id === 'wide_guard' || id === 'quick_guard' || id === 'mat_block';
      const isSanctuary = id === 'safeguard' || id === 'crafty_shield';
      const isWall = isReflect || isLightScreen || isTacticalWall || isSanctuary;
      const isKingsShield = id === 'kings_shield';
      const isDetect = id === 'detect';
      const isProtect = id === 'protect' || id === 'protect_barrier';
      const isIron = id === 'iron_defense' || id === 'shelter';
      return {
        subStyle: 'status_barrier',
        paletteOverride: isAurora
          ? [0xe0fff4, 0x22d3ee, 0xc084fc]
          : isCotton
            ? [0xffffff, 0xf8fafc, 0xdbeafe]
            : isReflect
              ? [0xf8fcff, 0x99e9f2, 0x5c7cfa]
              : isLightScreen
                ? [0xfff9db, 0xffd43b, 0xf783ac]
                : isTacticalWall
                  ? [0xe7f5ff, 0x38bdf8, 0x1e40af]
                  : isSanctuary
                    ? [0xe6fcf5, 0x63e6be, 0x20c997]
                    : isKingsShield
                      ? [0xfff3bf, 0xfab005, 0x4c1d95]
                      : isDetect
                        ? [0xfff9db, 0xfcc419, 0xe67700]
                        : isProtect
                          ? [0xd3f9d8, 0x38d9a9, 0x0ca678]
                          : isIron
                            ? [0xf1f5f9, 0x94a3b8, 0x334155]
                            : id === 'burning_bulwark'
                              ? [0xfff3bf, 0xff6b24, 0x7f1d1d]
                              : id === 'spiky_shield'
                                ? [0xd8f5a2, 0x51cf66, 0x1b4332]
                                : id === 'baneful_bunker'
                                  ? [0xf3d9fa, 0xbe4bdb, 0x3b0764]
                                  : [0xe7f5ff, 0x74c0fc, 0x3b5bdb],
        powerScale: 1.08,
        durationScale: isAurora ? 1.48 : isWall ? 1.42 : 1.24,
        burstWaves: 1,
        audioVariant: 'status_barrier',
        styleTagZh: isAurora
          ? '璀璨极光天幕'
          : isCotton
            ? '蓬松棉絮护体'
            : isReflect
              ? '镜面棱晶反射壁'
              : isLightScreen
                ? '圣光折射棱镜墙'
                : isTacticalWall
                  ? '重装战术光盾阵'
                  : isSanctuary
                    ? '圣洁翠光守护壁'
                    : isKingsShield
                      ? '王权纹章金盾'
                      : isDetect
                        ? '极意看穿光盾'
                        : isProtect
                          ? '六棱硬光守御盾'
                          : id === 'burning_bulwark'
                            ? '熔岩烈焰壁垒'
                            : id === 'spiky_shield'
                              ? '棘刺重装护盾'
                              : id === 'baneful_bunker'
                                ? '剧毒重甲碉堡'
                                : id === 'magnetic_flux'
                                  ? '磁场电弧护盾'
                                  : '六棱晶面结界',
        // Ground-anchored walls (Reflect, Light Screen, Wide Guard, Safeguard, Aurora Veil) stand firmly planted on the terrain;
        // personal body shields (Protect, Spiky Shield, King's Shield, Burning Bulwark, Cotton Guard) move with the Pokémon!
        anchorMode: isWall || isAurora ? 'caster_fixed' : 'caster_follow',
        electricArc:
          type === 'electric'
            ? {
                thickness: 0.62,
                haloRatio: 2.0,
                jaggedness: 1.15,
                coreHex: 0xffffff,
                haloHex: 0x67e8f9,
                accentHex: 0xffe066,
                flickerHz: 16,
                motif: 'aura_crackle',
              }
            : undefined,
      };
    }
    if (
      NON_BARRIER_STATUS_IDS.has(id) ||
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
              : id === 'sand_attack'
                ? [0xfff3bf, 0xe9c46a, 0xa47148]
                : id === 'rage_powder'
                  ? [0xffe3e3, 0xff6b6b, 0xc92a2a]
                  : id === 'spikes'
                    ? [0xf1f5f9, 0x94a3b8, 0x475569]
                    : id === 'toxic_spikes'
                      ? [0xd8f5a2, 0xb932d6, 0x4c1d95]
                      : id === 'stealth_rock'
                        ? [0xe2d4c3, 0xa68a64, 0x5c4b3c]
                        : id === 'sticky_web'
                          ? [0xf8fafc, 0xd8f5a2, 0x74c69d]
                          : id === 'sleep_powder' || id === 'spore'
                            ? [0xe9fac8, 0x8ce99a, 0x40c057]
                            : undefined,
        powerScale: 0.98,
        durationScale: 1.0,
        burstWaves: 1,
        audioVariant: 'status_hex',
        styleTagZh:
          id === 'thunder_wave'
            ? '细丝麻痹电磁波'
            : id === 'sand_attack'
              ? '飞沙迷目扬尘'
              : id === 'rage_powder'
                ? '赤金愤怒粉尘'
                : id === 'spikes'
                  ? '撒菱铁蒺藜阵'
                  : id === 'toxic_spikes'
                    ? '剧毒菱刺陷阱'
                    : id === 'stealth_rock'
                      ? '隐形浮岩陷阱'
                      : id === 'sticky_web'
                        ? '粘滞蛛网陷阱'
                        : '异常咒印迷雾',
        anchorMode: FIXED_GROUND_FIELD_IDS.has(id) ? 'caster_fixed' : 'target',
        electricArc:
          type === 'electric'
            ? {
                thickness: id === 'thunder_wave' ? 0.42 : 0.5,
                haloRatio: 1.85,
                jaggedness: 1.35,
                coreHex: 0xfff9db,
                haloHex: 0xffd43b,
                accentHex: 0xf08c00,
                flickerHz: 20,
                motif: 'aura_crackle',
              }
            : undefined,
      };
    }
    return {
      subStyle: 'status_buff',
      paletteOverride:
        id === 'grassy_terrain'
          ? [0xd8f5a2, 0x51cf66, 0x2b8a3e]
          : id === 'psychic_terrain' || id === 'trick_room' || id === 'wonder_room' || id === 'magic_room' || id === 'gravity'
            ? [0xffdeeb, 0xf06595, 0x7950f2]
            : id === 'swords_dance' || id === 'dragon_dance' || behavior === 'team_atk_buff'
              ? [0xfff3bf, 0xff922b, 0xe8590c]
              : id === 'calm_mind' || id === 'nasty_plot'
                ? [0xf3d9fa, 0xda77f2, 0x7950f2]
                : id === 'mud_sport' || id === 'rototiller'
                  ? [0xd6ccc2, 0x8d6e63, 0x4e342e]
                  : [0xe7f5ff, 0x66d9e8, 0x15aabf],
      powerScale: 1.08,
      durationScale: 1.05,
      burstWaves: 1,
      audioVariant: 'status_buff',
      styleTagZh:
        id === 'grassy_terrain'
          ? '青草嫩叶场地'
          : id === 'psychic_terrain'
            ? '霓虹超能场地'
            : id === 'trick_room' || id === 'wonder_room' || id === 'magic_room'
              ? '异维空间矩阵'
              : id === 'gravity'
                ? '重力压制力场'
                : id === 'mud_sport'
                  ? '泥浆护体湿地'
                  : id === 'rototiller'
                    ? '翻土耕地沃壤'
                    : type === 'electric'
                      ? '高压蓄电充能'
                      : '战意蓄能觉醒',
      anchorMode: FIXED_GROUND_FIELD_IDS.has(id) ? 'caster_fixed' : 'caster_follow',
      electricArc:
        type === 'electric'
          ? {
              thickness: 0.48,
              haloRatio: 1.9,
              jaggedness: 1.25,
              coreHex: 0xffffff,
              haloHex: 0xffe438,
              accentHex: 0x38bdf8,
              flickerHz: 18,
              motif: 'aura_crackle',
            }
          : undefined,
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
      styleTagZh: id === 'thunder_fang' ? '带电巨颚啃咬' : '巨颚元素啃咬',
      electricArc:
        type === 'electric'
          ? {
              thickness: 0.64,
              haloRatio: 1.95,
              jaggedness: 1.32,
              coreHex: 0xffffff,
              haloHex: 0xffe438,
              accentHex: 0xf59f00,
              flickerHz: 19,
              motif: 'aura_crackle',
            }
          : undefined,
    };
  }
  if (SIPHON_MOVE_IDS.has(id) || behavior === 'drain_siphon' || (input.drainPct ?? 0) > 0) {
    return {
      subStyle: 'life_siphon',
      powerScale,
      durationScale: Math.max(1.0, durationScale * 1.06),
      burstWaves: 1,
      audioVariant: 'siphon',
      styleTagZh: id === 'parabolic_charge' ? '弧线电弧汲能' : '反向生命虹吸',
      anchorMode: id === 'parabolic_charge' ? 'caster_follow' : 'target',
      electricArc:
        type === 'electric'
          ? {
              thickness: 0.68,
              haloRatio: 2.05,
              jaggedness: 1.24,
              coreHex: 0xe0fbff,
              haloHex: 0xffe066,
              accentHex: 0x22d3ee,
              flickerHz: 17,
              motif: 'aura_crackle',
            }
          : undefined,
    };
  }

  // 2B. Batch 4 De-Homogenized Cross-Type Offensive Visual Families
  if (MARTIAL_KICK_MOVE_IDS.has(id)) {
    const isBlaze = id === 'blaze_kick';
    const isTrop = id === 'trop_kick';
    const isIce = id === 'triple_axel';
    const isThunder = id === 'thunderous_kick';
    return {
      subStyle: 'martial_kick_arc',
      paletteOverride: isBlaze
        ? [0xfff3bf, 0xff6b24, 0xc92a2a]
        : isTrop
          ? [0xd8f5a2, 0x51cf66, 0x2b8a3e]
          : isIce
            ? [0xffffff, 0x67e8f9, 0x0284c7]
            : isThunder
              ? [0xfff9db, 0xffb703, 0xe85d04]
              : undefined,
      powerScale,
      durationScale,
      burstWaves: id.includes('triple') ? 3 : id.includes('double') ? 2 : 1,
      audioVariant: 'default',
      styleTagZh: isBlaze
        ? '烈焰回旋蹴击'
        : isTrop
          ? '热带旋风踢击'
          : isIce
            ? '三连冰旋蹴击'
            : isThunder
              ? '雷鸣破空飞踢'
              : '疾风回旋蹴击',
    };
  }
  if (CLAW_RAKE_MOVE_IDS.has(id)) {
    const isMetal = id === 'metal_claw';
    const isDragon = id === 'dragon_claw';
    const isShadow = id === 'shadow_claw';
    return {
      subStyle: 'claw_rake_slash',
      paletteOverride: isMetal
        ? [0xffffff, 0xcbd5e1, 0x475569]
        : isDragon
          ? [0xd8f5a2, 0x51cf66, 0x7c3aed]
          : isShadow
            ? [0xf5d0fe, 0x9333ea, 0x1e1b4b]
            : [0xffffff, 0xfef3c7, 0xd97706],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isMetal ? '精钢三道爪痕' : isDragon ? '龙焰三裂爪击' : isShadow ? '暗影三道爪裂' : '三道利爪撕裂',
    };
  }
  if (WING_GUST_MOVE_IDS.has(id)) {
    const isSteel = id === 'steel_wing';
    const isEsper = id === 'esper_wing';
    return {
      subStyle: 'wing_gust_cleave',
      paletteOverride: isSteel
        ? [0xffffff, 0xe2e8f0, 0x64748b]
        : isEsper
          ? [0xfff0f6, 0xe879f9, 0x7c3aed]
          : [0xffffff, 0xbae6fd, 0x38bdf8],
      powerScale,
      durationScale,
      burstWaves: id === 'dual_wingbeat' ? 2 : 1,
      audioVariant: 'default',
      styleTagZh: isSteel ? '寒光钢翼双斩' : isEsper ? '念光气场羽翼' : '双翼烈风横扫',
    };
  }
  if (SPECIALTY_THROW_BOMB_MOVE_IDS.has(id)) {
    const isEgg = id === 'egg_bomb';
    const isInk = id === 'octazooka';
    const isPresent = id === 'present';
    const isAnchor = id === 'anchor_shot';
    const isChain = id === 'malignant_chain';
    const isSalt = id === 'salt_cure';
    const isInfest = id === 'infestation';
    return {
      subStyle: 'specialty_throw_bomb',
      paletteOverride: isEgg
        ? [0xffffff, 0xfffbeb, 0xf97316]
        : isInk
          ? [0x64748b, 0x1e293b, 0x020617]
          : isPresent
            ? [0xfff3bf, 0xe11d48, 0xfbbf24]
            : isAnchor
              ? [0xe2e8f0, 0x64748b, 0x1e293b]
              : isChain
                ? [0xf5d0fe, 0x9333ea, 0xa3e635]
                : isSalt
                  ? [0xffffff, 0xf1f5f9, 0xbae6fd]
                  : isInfest
                    ? [0xfef08a, 0x65a30d, 0x3f6212]
                    : undefined,
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: isEgg || isPresent ? 'explosion' : 'default',
      styleTagZh: isEgg
        ? '破壳爆裂炸蛋'
        : isInk
          ? '墨汁喷溅桶炮'
          : isPresent
            ? '彩带礼盒惊爆'
            : isAnchor
              ? '锁链铁锚重掷'
              : isChain
                ? '剧毒锁链绞杀'
                : isSalt
                  ? '岩盐结晶腌渍'
                  : isInfest
                    ? '虫群缠绕侵袭'
                    : id === 'syrup_bomb'
                      ? '黏稠糖浆爆裂'
                      : '特制投掷爆弹',
    };
  }
  if (ENERGY_ORB_SPHERE_MOVE_IDS.has(id)) {
    const isSnipe = id === 'snipe_shot';
    const isAura = id === 'aura_sphere' || id === 'focus_blast';
    const isGhost = id === 'night_shade' || id === 'night_daze' || id === 'bitter_malice' || id === 'infernal_parade' || id === 'ruination';
    return {
      subStyle: 'energy_orb_sphere',
      paletteOverride: isSnipe
        ? [0xffffff, 0x38bdf8, 0x0284c7]
        : isAura
          ? [0xe0f7ff, 0x38bdf8, 0x1d4ed8]
          : isGhost
            ? [0xf5d0fe, 0x6366f1, 0x1e1b4b]
            : undefined,
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isSnipe ? '超音速水针狙击' : isAura ? '双环气功波导弹' : isGhost ? '幽影怨念魔球' : '旋环等离子光球',
    };
  }
  if (TAIL_SWEEP_SLAM_MOVE_IDS.has(id)) {
    const isIron = id === 'iron_tail';
    const isAqua = id === 'aqua_tail';
    const isDragon = id === 'dragon_tail' || id === 'breaking_swipe';
    const isPoison = id === 'poison_tail';
    return {
      subStyle: 'tail_sweep_slam',
      paletteOverride: isIron
        ? [0xffffff, 0xe2e8f0, 0x475569]
        : isAqua
          ? [0xe0f7ff, 0x38bdf8, 0x0284c7]
          : isDragon
            ? [0xd8f5a2, 0x34d399, 0x7c3aed]
            : isPoison
              ? [0xf5d0fe, 0xc026d3, 0x581c87]
              : [0xffffff, 0xfef3c7, 0xd97706],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: isAqua ? 'steam' : 'default',
      styleTagZh: isIron ? '寒光钢尾横扫' : isAqua ? '激流水尾重抽' : isDragon ? '巨龙摆尾重击' : isPoison ? '剧毒尾鞭横抽' : '巨尾横扫重抽',
    };
  }
  if (id === 'lick') {
    return {
      subStyle: 'spectral_tongue_lick',
      paletteOverride: [0xffd6e7, 0xf472b6, 0xbe185d],
      powerScale,
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '幽影长舌舔舐',
    };
  }
  if (KARATE_PALM_CHOP_MOVE_IDS.has(id)) {
    const isBrick = id === 'brick_break';
    const isCross = id === 'cross_chop' || id === 'dual_chop';
    const isChop = isBrick || isCross || id === 'karate_chop';
    return {
      subStyle: 'karate_palm_chop',
      paletteOverride: isBrick ? [0xfff3bf, 0xf97316, 0x9b2226] : undefined,
      powerScale,
      durationScale,
      burstWaves: isCross ? 2 : 1,
      audioVariant: 'default',
      styleTagZh: isBrick ? '碎瓦破障手刀' : isCross ? '十字交错劈斩' : isChop ? '凌厉空手劈击' : '震荡掌劲冲击',
    };
  }
  if (COUNTER_PARRY_MOVE_IDS.has(id)) {
    return {
      subStyle: 'counter_parry_burst',
      paletteOverride: [0xfff9db, 0xff4d4f, 0x991b1b],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'counter' ? '蓄势双倍奉还' : '受创蓄能反击波',
    };
  }
  if (AERIAL_DIVE_MOVE_IDS.has(id)) {
    const isEmerald = id === 'dragon_ascent';
    const isBrave = id === 'brave_bird';
    const isSkyAttack = id === 'sky_attack';
    return {
      subStyle: 'aerial_dive_plunge',
      paletteOverride: isEmerald
        ? [0xd8f5a2, 0x34d399, 0xfbbf24]
        : isBrave
          ? [0xe0f7ff, 0x38bdf8, 0xf97316]
          : isSkyAttack
            ? [0xffffff, 0xfde047, 0x38bdf8]
            : undefined,
      powerScale: Math.max(powerScale, isEmerald ? 1.28 : isSkyAttack ? 1.24 : 1.08),
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isEmerald ? '碧穹画龙俯冲' : isBrave ? '青焰勇鸟展翼俯冲' : isSkyAttack ? '神鸟圣光展翼俯冲' : '高空急降重坠',
    };
  }
  if (AQUATIC_SURGE_MOVE_IDS.has(id)) {
    return {
      subStyle: 'aquatic_surge_dash',
      paletteOverride: [0xffffff, 0x38bdf8, 0x0284c7],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: id === 'waterfall' ? '破浪攀瀑激冲' : id === 'aqua_jet' ? '急流水流喷射' : '惊涛破浪水冲',
    };
  }
  if (MARTIAL_THROW_MOVE_IDS.has(id)) {
    return {
      subStyle: 'martial_throw_slam',
      paletteOverride: [0xfff3bf, 0xf97316, 0x991b1b],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'seismic_toss' ? '环穹地球上投' : '过肩抛摔重砸',
    };
  }
  if (id === 'psyblade') {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: [0xfff0f6, 0xe879f9, 0x7c3aed],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '灵能精神剑斩',
    };
  }
  if (id === 'wring_out') {
    return {
      subStyle: 'whip_lash',
      paletteOverride: [0xf1f5f9, 0x94a3b8, 0x475569],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '紧束绞紧抽击',
    };
  }
  if (id === 'signal_beam') {
    return {
      subStyle: 'tri_element_beam',
      paletteOverride: [0xff6b6b, 0x38bdf8, 0x51cf66],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '双频信号光束',
    };
  }
  if (id === 'strange_steam') {
    return {
      subStyle: 'scald_steam',
      paletteOverride: [0xfff0f6, 0xf472b6, 0xc084fc],
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '粉雾妖精蒸汽',
    };
  }

  // 3. Fire & Cross-Type Iconic Sub-Styles (rich distinct silhouettes, palettes & trajectories!)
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
  if (id === 'v_create') {
    return {
      subStyle: 'v_emblem_dive',
      paletteOverride: [0xfff9db, 0xff7b1c, 0xc92a2a],
      powerScale: Math.max(1.26, powerScale),
      durationScale: 1.18,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '「V」字炽焰俯冲',
    };
  }
  if (id === 'eruption' || id === 'magma_drift') {
    return {
      subStyle: 'volcanic_eruption',
      paletteOverride: [0xfff3b0, 0xff5400, 0x7f1d1d],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.2,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '火山熔岩喷泉',
    };
  }
  if (id === 'overheat' || id === 'burn_up') {
    return {
      subStyle: 'thermal_supernova',
      paletteOverride: id === 'burn_up' ? [0xffffff, 0x7ce8ff, 0xf97316] : [0xffffff, 0xffb703, 0xdc2626],
      powerScale: Math.max(1.2, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: id === 'burn_up' ? '白炽燃尽新星' : '过热超新星泄压',
    };
  }
  if (id === 'lava_plume') {
    return {
      subStyle: 'acid_mist',
      paletteOverride: [0xffb703, 0x7c2d12, 0x292524],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '火山黑烟赤焰涌',
      anchorMode: 'caster_follow',
    };
  }
  if (id === 'sacred_fire' || id === 'blue_flare' || id === 'astral_flame') {
    const isBlue = id === 'blue_flare';
    return {
      subStyle: 'sacred_flame',
      paletteOverride: isBlue ? [0xffffff, 0x38bdf8, 0x1d4ed8] : [0xfff9db, 0xff77c8, 0xe8590c],
      powerScale: Math.max(1.14, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isBlue ? '苍蓝青焰巨球' : '凤王圣焰双翼',
    };
  }
  if (id === 'blast_burn' || id === 'fire_pledge' || id === 'inferno' || id === 'burning_jealousy') {
    const pal: readonly [number, number, number] =
      id === 'burning_jealousy'
        ? [0xe9fac8, 0x20c997, 0x7950f2]
        : id === 'inferno'
          ? [0xff922b, 0xb91c1c, 0x1c1917]
          : id === 'fire_pledge'
            ? [0xfff8c5, 0xff922b, 0xd9480f]
            : [0xffffff, 0xff5400, 0x7f1d1d];
    return {
      subStyle: 'flame_pillar_ring',
      paletteOverride: pal,
      powerScale: Math.max(id === 'blast_burn' ? 1.28 : 1.06, powerScale),
      durationScale: id === 'blast_burn' ? 1.22 : 1.08,
      burstWaves: id === 'blast_burn' ? 7 : 5,
      audioVariant: id === 'blast_burn' ? 'explosion' : 'default',
      styleTagZh:
        id === 'burning_jealousy'
          ? '幽绿妒火窜升'
          : id === 'inferno'
            ? '暗红炼狱火柱'
            : id === 'fire_pledge'
              ? '誓约连环火海'
              : '焦土七柱爆裂焰',
    };
  }
  if (id === 'shell_trap') {
    return {
      subStyle: 'landmine_trap_detonate',
      paletteOverride: [0xfff3bf, 0xff5400, 0x7f1d1d],
      powerScale: Math.max(1.22, powerScale),
      durationScale: 1.15,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '爆裂棘壳地雷',
    };
  }
  if (id === 'armor_cannon' || id === 'electro_shot') {
    const isElecRail = id === 'electro_shot';
    return {
      subStyle: 'artillery_cannon',
      paletteOverride: isElecRail ? [0xffffff, 0x38bdf8, 0xfcc419] : [0xfff8c5, 0xff4d24, 0x991b1b],
      powerScale: Math.max(1.2, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isElecRail ? '蓄能电轨光束' : '赤金重炮光束',
      electricArc: isElecRail
        ? {
            thickness: 0.78,
            haloRatio: 2.0,
            jaggedness: 0.65,
            coreHex: 0xffffff,
            haloHex: 0x38bdf8,
            accentHex: 0xfcc419,
            flickerHz: 16,
            motif: 'aura_crackle',
          }
        : undefined,
    };
  }
  // 3b. Electric Iconic Sub-Styles — real jagged 3D electric arcs with per-move thickness, color, jaggedness & zone anchor!
  if (id === 'bolt_strike') {
    return {
      subStyle: 'sky_lightning_strike',
      paletteOverride: [0xe6f8ff, 0x38bdf8, 0x1e1b4b],
      powerScale: Math.max(1.26, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '黑雷天降巨劈',
      anchorMode: 'target',
      electricArc: {
        thickness: 1.72,
        haloRatio: 2.55,
        jaggedness: 1.14,
        coreHex: 0xe6f8ff,
        haloHex: 0x38bdf8,
        accentHex: 0x1e1b4b,
        flickerHz: 11,
        motif: 'sky_bolt_heavy',
      },
    };
  }
  if (id === 'm_10_000_000_volt_thunderbolt') {
    return {
      subStyle: 'sky_lightning_strike',
      paletteOverride: [0xffffff, 0xffe438, 0xec4899],
      powerScale: Math.max(1.34, powerScale),
      durationScale: 1.24,
      burstWaves: 7,
      audioVariant: 'explosion',
      styleTagZh: '七彩千万伏特天雷',
      anchorMode: 'target',
      electricArc: {
        thickness: 1.16,
        haloRatio: 2.32,
        jaggedness: 1.24,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0xec4899,
        flickerHz: 15,
        motif: 'sky_bolt_rainbow',
      },
    };
  }
  if (id === 'gigavolt_havoc') {
    return {
      subStyle: 'sky_lightning_strike',
      paletteOverride: [0xffffff, 0xffd43b, 0xf97316],
      powerScale: Math.max(1.32, powerScale),
      durationScale: 1.22,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '终极狂雷天降',
      anchorMode: 'target',
      electricArc: {
        thickness: 1.85,
        haloRatio: 2.65,
        jaggedness: 1.06,
        coreHex: 0xffffff,
        haloHex: 0xffd43b,
        accentHex: 0xf97316,
        flickerHz: 10,
        motif: 'sky_bolt_golden',
      },
    };
  }
  if (id === 'electroweb') {
    return {
      subStyle: 'electric_web_field',
      paletteOverride: [0xe0fbff, 0x67e8f9, 0xffe066],
      powerScale: Math.max(1.02, powerScale),
      durationScale: 1.38,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '游走粒子电网',
      anchorMode: 'caster_follow',
      electricArc: {
        thickness: 0.42,
        haloRatio: 1.82,
        jaggedness: 1.48,
        coreHex: 0xe0fbff,
        haloHex: 0x67e8f9,
        accentHex: 0xffe066,
        flickerHz: 22,
        motif: 'wandering_web',
      },
    };
  }
  if (id === 'discharge') {
    return {
      subStyle: 'electric_arc_nova',
      paletteOverride: [0xffffff, 0xffe438, 0x38bdf8],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '全向过载电弧',
      anchorMode: 'caster_follow',
      electricArc: {
        thickness: 0.92,
        haloRatio: 2.24,
        jaggedness: 1.34,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0x38bdf8,
        flickerHz: 17,
        motif: 'radial_discharge',
      },
    };
  }
  if (id === 'thunder_cage') {
    return {
      subStyle: 'electric_arc_nova',
      paletteOverride: [0xe0fbff, 0x38bdf8, 0x2563eb],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.32,
      burstWaves: 6,
      audioVariant: 'default',
      styleTagZh: '高压雷电囚笼',
      anchorMode: 'target',
      electricArc: {
        thickness: 0.74,
        haloRatio: 2.0,
        jaggedness: 0.86,
        coreHex: 0xe0fbff,
        haloHex: 0x38bdf8,
        accentHex: 0x2563eb,
        flickerHz: 14,
        motif: 'cage_pillars',
      },
    };
  }
  if (id === 'rising_voltage') {
    return {
      subStyle: 'electric_arc_nova',
      paletteOverride: [0xfff9db, 0xfcc419, 0x15aabf],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.1,
      burstWaves: 5,
      audioVariant: 'default',
      styleTagZh: '大地飙升电柱',
      anchorMode: 'target',
      electricArc: {
        thickness: 1.16,
        haloRatio: 2.34,
        jaggedness: 1.18,
        coreHex: 0xfff9db,
        haloHex: 0xfcc419,
        accentHex: 0x15aabf,
        flickerHz: 15,
        motif: 'rising_ground_arcs',
      },
    };
  }
  if (id === 'wildbolt_storm') {
    return {
      subStyle: 'electric_arc_nova',
      paletteOverride: [0xf3e8ff, 0xa855f7, 0xffe066],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '紫金鸣雷风暴',
      anchorMode: 'target',
      electricArc: {
        thickness: 0.84,
        haloRatio: 2.2,
        jaggedness: 1.42,
        coreHex: 0xf3e8ff,
        haloHex: 0xa855f7,
        accentHex: 0xffe066,
        flickerHz: 18,
        motif: 'storm_curtain',
      },
    };
  }
  if (id === 'zap_cannon' || id === 'electro_ball' || id === 'fusion_bolt') {
    const isCannon = id === 'zap_cannon';
    const isFusion = id === 'fusion_bolt';
    return {
      subStyle: 'electric_ball_arc',
      paletteOverride: isCannon
        ? [0xffffff, 0xffe066, 0x1c7ed6]
        : isFusion
          ? [0xffffff, 0x67e8f9, 0xffe438]
          : [0xffffff, 0xffe438, 0xf59f00],
      powerScale: Math.max(isCannon || isFusion ? 1.18 : 0.96, powerScale),
      durationScale: isCannon ? 1.14 : isFusion ? 1.1 : 0.92,
      burstWaves: 1,
      audioVariant: isCannon ? 'explosion' : 'default',
      styleTagZh: isCannon ? '电磁高压巨炮球' : isFusion ? '交错闪电等离子核' : '疾速跳动电球',
      anchorMode: 'target',
      electricArc: isCannon
        ? {
            thickness: 1.28,
            haloRatio: 2.4,
            jaggedness: 1.22,
            coreHex: 0xffffff,
            haloHex: 0xffe066,
            accentHex: 0x1c7ed6,
            flickerHz: 12,
            motif: 'ball_corona',
          }
        : isFusion
          ? {
              thickness: 1.4,
              haloRatio: 2.48,
              jaggedness: 1.16,
              coreHex: 0xffffff,
              haloHex: 0x67e8f9,
              accentHex: 0xffe438,
              flickerHz: 14,
              motif: 'ball_corona',
            }
          : {
              thickness: 0.62,
              haloRatio: 1.95,
              jaggedness: 1.44,
              coreHex: 0xffffff,
              haloHex: 0xffe438,
              accentHex: 0xf59f00,
              flickerHz: 20,
              motif: 'ball_corona',
            },
    };
  }
  if (id === 'electro_drift') {
    return {
      subStyle: 'comet_dash',
      paletteOverride: [0xffffff, 0x67e8f9, 0x7c3aed],
      powerScale: Math.max(1.16, powerScale),
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '高速电弧漂移突进',
      electricArc: {
        thickness: 0.72,
        haloRatio: 2.0,
        jaggedness: 1.1,
        coreHex: 0xffffff,
        haloHex: 0x67e8f9,
        accentHex: 0x7c3aed,
        flickerHz: 18,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'catastropika') {
    return {
      subStyle: 'comet_dash',
      paletteOverride: [0xffffff, 0xffe438, 0xf59f00],
      powerScale: Math.max(1.26, powerScale),
      durationScale: 1.08,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '超载金雷突进冲锋',
      electricArc: {
        thickness: 1.36,
        haloRatio: 2.45,
        jaggedness: 1.32,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0xf59f00,
        flickerHz: 15,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'stoked_sparksurfer') {
    return {
      subStyle: 'comet_dash',
      paletteOverride: [0xffffff, 0xffe066, 0x22d3ee],
      powerScale: Math.max(1.22, powerScale),
      durationScale: 1.04,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '雷电冲浪极速突进',
      electricArc: {
        thickness: 0.96,
        haloRatio: 2.15,
        jaggedness: 1.05,
        coreHex: 0xffffff,
        haloHex: 0xffe066,
        accentHex: 0x22d3ee,
        flickerHz: 16,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'bolt_beak' || id === 'zing_zap') {
    return {
      subStyle: 'drill_horn',
      paletteOverride: [0xffffff, 0xffe438, 0xf59f00],
      powerScale: Math.max(1.04, powerScale),
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'bolt_beak' ? '高压电喙突刺' : '带电棘刺钻冲',
      electricArc: {
        thickness: id === 'bolt_beak' ? 0.88 : 0.64,
        haloRatio: 2.05,
        jaggedness: 1.28,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0xf59f00,
        flickerHz: 18,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'spark' || id === 'zippy_zap') {
    return {
      subStyle: 'speed_dash',
      paletteOverride: [0xffffff, 0xffe438, 0x62e6ff],
      powerScale: id === 'zippy_zap' ? 1.0 : 0.92,
      durationScale: 0.86,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'zippy_zap' ? '麻麻疾电闪袭' : '电光疾驰闪袭',
      electricArc: {
        thickness: id === 'zippy_zap' ? 0.58 : 0.46,
        haloRatio: 1.85,
        jaggedness: 1.38,
        coreHex: 0xffffff,
        haloHex: 0x7ce8ff,
        accentHex: 0xffe438,
        flickerHz: 21,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'nuzzle') {
    return {
      subStyle: 'play_rough_tumble',
      paletteOverride: [0xfff9db, 0xffe066, 0xff8787],
      powerScale: 0.78,
      durationScale: 0.88,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '萌电贴贴蹭脸',
      electricArc: {
        thickness: 0.34,
        haloRatio: 1.75,
        jaggedness: 1.45,
        coreHex: 0xfff9db,
        haloHex: 0xffe066,
        accentHex: 0xff8787,
        flickerHz: 22,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'buzzy_buzz') {
    return {
      subStyle: 'fiery_orbit_dance',
      paletteOverride: [0xffffff, 0xffe438, 0x38bdf8],
      powerScale,
      durationScale: 1.06,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '环绕麻痹电舞',
      anchorMode: 'caster_follow',
      electricArc: {
        thickness: 0.56,
        haloRatio: 1.95,
        jaggedness: 1.32,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0x38bdf8,
        flickerHz: 19,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'thunderclap') {
    return {
      subStyle: 'sky_lightning_strike',
      paletteOverride: [0xffffff, 0xffe438, 0x38bdf8],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 0.88,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '迅雷疾劈闪击',
      anchorMode: 'target',
      electricArc: {
        thickness: 1.08,
        haloRatio: 2.25,
        jaggedness: 1.38,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0x38bdf8,
        flickerHz: 22,
        motif: 'sky_bolt_golden',
      },
    };
  }
  if (id === 'aura_wheel') {
    return {
      subStyle: 'flame_wheel_roll',
      paletteOverride: [0xffffff, 0xffe438, 0x7c3aed],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '高压电轮滚碾',
      electricArc: {
        thickness: 0.78,
        haloRatio: 2.1,
        jaggedness: 1.32,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0x7c3aed,
        flickerHz: 18,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'double_shock') {
    return {
      subStyle: 'rapid_flurry',
      paletteOverride: [0xffffff, 0xffe438, 0x62e6ff],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 0.96,
      burstWaves: 4,
      audioVariant: 'default',
      styleTagZh: '双段超载电击连打',
      electricArc: {
        thickness: 0.98,
        haloRatio: 2.25,
        jaggedness: 1.36,
        coreHex: 0xffffff,
        haloHex: 0xffe438,
        accentHex: 0x62e6ff,
        flickerHz: 18,
        motif: 'aura_crackle',
      },
    };
  }
  if (id === 'splintered_stormshards') {
    return {
      subStyle: 'flame_pillar_ring',
      paletteOverride: [0xfef3c7, 0xb08968, 0x5c4033],
      powerScale: Math.max(1.28, powerScale),
      durationScale: 1.18,
      burstWaves: 7,
      audioVariant: 'explosion',
      styleTagZh: '岩牙裂石狂潮',
    };
  }
  if (id === 'outrage') {
    return {
      subStyle: 'elemental_fist_barrage',
      paletteOverride: [0xffd080, 0xff4d24, 0x7c3aed],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.08,
      burstWaves: 4,
      audioVariant: 'default',
      styleTagZh: '龙怒狂暴连打',
    };
  }

  // 3c. Ground Iconic Sub-Styles — end the "all Ground moves = Earthquake" monotony!
  if (id === 'thousand_arrows') {
    return {
      subStyle: 'star_volley',
      paletteOverride: [0xe6fcf5, 0x20c997, 0x0b7285],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.08,
      burstWaves: 4,
      audioVariant: 'default',
      styleTagZh: '翡翠千箭齐射',
    };
  }
  if (id === 'thousand_waves') {
    return {
      subStyle: 'abyssal_pulse',
      paletteOverride: [0xd3f9d8, 0x38d9a9, 0x087f5b],
      powerScale: Math.max(1.1, powerScale),
      durationScale: 1.12,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '翡翠千波震荡环',
    };
  }
  if (id === 'precipice_blades') {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: [0xfff3bf, 0xff5400, 0x5c2b1a],
      powerScale: Math.max(1.26, powerScale),
      durationScale: 1.04,
      burstWaves: 3,
      audioVariant: 'explosion',
      styleTagZh: '赤岩断崖巨刃斩',
    };
  }
  if (id === 'sandsear_storm') {
    return {
      subStyle: 'elemental_heat_sweep',
      paletteOverride: [0xfff3bf, 0xf59f00, 0x8d5524],
      powerScale: Math.max(1.14, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '炽热热沙风暴',
    };
  }
  if (id === 'earth_power' || id === 'lands_wrath') {
    const isWrath = id === 'lands_wrath';
    return {
      subStyle: 'flame_pillar_ring',
      paletteOverride: isWrath ? [0xd8f5a2, 0x51cf66, 0x5c4228] : [0xfff3bf, 0xe8892b, 0x6b3e1b],
      powerScale: Math.max(1.1, powerScale),
      durationScale: 1.08,
      burstWaves: 5,
      audioVariant: 'default',
      styleTagZh: isWrath ? '大地神力矩阵柱' : '大地熔能喷柱',
    };
  }
  if (id === 'mud_slap') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: [0xd6ccc2, 0x8d6e63, 0x4e342e],
      powerScale: 0.72,
      durationScale: 0.88,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '泥浆飞溅抛射',
    };
  }
  if (id === 'dig') {
    return {
      subStyle: 'shadow_ambush',
      paletteOverride: [0xffe8b6, 0xb07d4b, 0x4a3219],
      powerScale,
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '潜地破土奇袭',
    };
  }

  // 3d. Ice Iconic Sub-Styles — distinct glacial lance, cold flames, mountain boulders, frost mist & freeze starburst!
  if (id === 'glacial_lance') {
    return {
      subStyle: 'drill_horn',
      paletteOverride: [0xffffff, 0x74e8ff, 0x1d4ed8],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '巨型寒冰雪矛突刺',
    };
  }
  if (id === 'ice_burn') {
    return {
      subStyle: 'sacred_flame',
      paletteOverride: [0xffffff, 0x67e8f9, 0x1e40af],
      powerScale: Math.max(1.26, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '极寒苍焰爆燃',
    };
  }
  if (id === 'freeze_shock' || id === 'sheer_cold') {
    const isShock = id === 'freeze_shock';
    return {
      subStyle: 'thermal_supernova',
      paletteOverride: isShock ? [0xffffff, 0x7ce8ff, 0xffe066] : [0xffffff, 0x38bdf8, 0x0b2545],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.16,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isShock ? '极寒雷冰超新星' : '绝对零度冰封爆',
      electricArc: isShock
        ? {
            thickness: 1.05,
            haloRatio: 2.25,
            jaggedness: 1.28,
            coreHex: 0xffffff,
            haloHex: 0x7ce8ff,
            accentHex: 0xffe066,
            flickerHz: 16,
            motif: 'aura_crackle',
          }
        : undefined,
    };
  }
  if (id === 'mountain_gale') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: [0xffffff, 0xa5f3fc, 0x1d4ed8],
      powerScale: Math.max(1.16, powerScale),
      durationScale: 1.02,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '巨型冰山块抛砸',
    };
  }
  if (id === 'avalanche') {
    return {
      subStyle: 'default',
      paletteOverride: [0xffffff, 0xc5f6fa, 0x3b8fd8],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.08,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '崩塌巨雪滑坡',
    };
  }
  if (id === 'frost_breath') {
    return {
      subStyle: 'acid_mist',
      paletteOverride: [0xffffff, 0xa5f3fc, 0x22b8cf],
      powerScale,
      durationScale: 1.04,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '极寒霜息喷吐',
    };
  }
  if (id === 'freeze_dry') {
    return {
      subStyle: 'prism_starburst',
      paletteOverride: [0xffffff, 0xa5f3fc, 0x15aabf],
      powerScale,
      durationScale: 1.02,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '速冻冰晶星爆',
    };
  }
  if (id === 'powder_snow') {
    return {
      subStyle: 'petal_storm',
      paletteOverride: [0xffffff, 0xd0ebff, 0x74c0fc],
      powerScale: 0.82,
      durationScale: 0.96,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '纷飞细雪旋风',
    };
  }
  // Multi-hit ranged piercing spear / needle / arrow / dart / boulder / boomerang barrages!
  // Prevents ranged projectile moves (`icicle_spear`, `rock_blast`, `pin_missile`, `water_shuriken`, `dragon_darts`, `scale_shot`, `bonemerang`)
  // from wrongly falling into melee `rapid_flurry` slashes!
  if (
    id === 'icicle_spear' ||
    id === 'ice_shard' ||
    id === 'sinister_arrow_raid' ||
    id === 'pin_missile' ||
    id === 'twineedle' ||
    id === 'spike_cannon' ||
    id === 'dragon_darts' ||
    id === 'scale_shot' ||
    id === 'water_shuriken'
  ) {
    const pal: readonly [number, number, number] | undefined =
      id === 'icicle_spear' || id === 'ice_shard'
        ? [0xffffff, 0x74e8ff, 0x1c7ed6]
        : id === 'sinister_arrow_raid'
          ? [0xe9d5ff, 0x7c3aed, 0x1e1b4b]
          : id === 'water_shuriken'
            ? [0xffffff, 0x38bdf8, 0x1d4ed8]
            : id === 'dragon_darts'
              ? [0xd3f9d8, 0x38d9a9, 0x7c3aed]
              : id === 'pin_missile' || id === 'twineedle'
                ? [0xf2ffa8, 0x94d82d, 0x2b8a3e]
                : undefined;
    return {
      subStyle: 'star_volley',
      paletteOverride: pal,
      powerScale: Math.max(0.92, powerScale),
      durationScale: Math.max(1.04, durationScale),
      burstWaves: id === 'sinister_arrow_raid' ? 5 : Math.max(3, hitCount),
      audioVariant: 'default',
      styleTagZh:
        id === 'icicle_spear'
          ? '五连寒冰锥齐射'
          : id === 'ice_shard'
            ? '寒冰碎砾急射'
            : id === 'sinister_arrow_raid'
              ? '遮天暗影箭雨齐射'
          : id === 'water_shuriken'
            ? '飞水手里剑连射'
            : id === 'dragon_darts'
              ? '双发幽灵龙箭'
              : id === 'scale_shot'
                ? '五连龙鳞飞射'
                : '锐刺连发齐射',
    };
  }
  if (id === 'rock_blast' || id === 'barrage') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: id === 'rock_blast' ? [0xe5d5c0, 0x8d7e70, 0x4a3f35] : undefined,
      powerScale: Math.max(0.96, powerScale),
      durationScale: 1.08,
      burstWaves: Math.max(3, hitCount),
      audioVariant: 'default',
      styleTagZh: id === 'rock_blast' ? '五连巨岩连射' : '连环爆弹投掷',
    };
  }
  if (id === 'bonemerang' || id === 'gear_grind') {
    return {
      subStyle: 'leaf_boomerang',
      paletteOverride: id === 'bonemerang' ? [0xfffdf5, 0xd8ad6e, 0x6e4f32] : [0xf4f9ff, 0x94a3b8, 0x334155],
      powerScale: Math.max(0.96, powerScale),
      durationScale: 1.04,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'bonemerang' ? '双段骨镖回旋' : '双段钢齿回旋盘',
    };
  }
  if (id === 'twin_beam') {
    return {
      subStyle: 'artillery_cannon',
      paletteOverride: [0xffdbff, 0xda77f2, 0x5f3dc4],
      powerScale,
      durationScale: 1.06,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '双联念力光束',
    };
  }
  if (id === 'tachyon_cutter' || id === 'triple_kick') {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: id === 'tachyon_cutter' ? [0xffffff, 0x74e8ff, 0x64748b] : undefined,
      powerScale,
      durationScale: 0.96,
      burstWaves: id === 'triple_kick' ? 3 : 2,
      audioVariant: 'default',
      styleTagZh: id === 'tachyon_cutter' ? '双段迅子光刃斩' : '三连旋风劲踢',
    };
  }
  if (id === 'comet_punch' || id === 'arm_thrust' || id === 'double_iron_bash' || id === 'dual_chop') {
    return {
      subStyle: 'elemental_fist_barrage',
      powerScale,
      durationScale: 0.98,
      burstWaves: Math.max(2, hitCount),
      audioVariant: 'default',
      styleTagZh: id === 'double_iron_bash' ? '钢拳重锤双击' : '高速连拳猛打',
    };
  }
  if (id === 'tail_slap') {
    return {
      subStyle: 'whip_lash',
      powerScale,
      durationScale: 0.96,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '五连扫尾拍击',
    };
  }
  if (id === 'triple_dive') {
    return {
      subStyle: 'drill_horn',
      paletteOverride: [0xe0fbff, 0x38bdf8, 0x1d4ed8],
      powerScale,
      durationScale: 1.0,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '水箭三连钻刺',
    };
  }

  // 3e. Psychic Iconic Sub-Styles
  if (id === 'psybeam') {
    return {
      subStyle: 'tri_element_beam',
      paletteOverride: [0xffffff, 0xf06595, 0x74e8ff],
      powerScale,
      durationScale: 1.04,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '彩虹幻象光束',
    };
  }
  if (id === 'psywave' || id === 'eerie_spell') {
    return {
      subStyle: 'melody_wave',
      paletteOverride: [0xffdbff, 0xda77f2, 0x5f3dc4],
      powerScale,
      durationScale: 1.06,
      burstWaves: 3,
      audioVariant: 'melody',
      styleTagZh: id === 'eerie_spell' ? '诡异精神咒音' : '奇异精神谐波',
    };
  }
  if (id === 'future_sight' || id === 'lumina_crash' || id === 'luster_purge') {
    return {
      subStyle: 'prism_starburst',
      paletteOverride: id === 'luster_purge' ? [0xffffff, 0xfff3bf, 0x74c0fc] : [0xffffff, 0xf783ac, 0x7c3aed],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.1,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'future_sight' ? '预知星穹天降爆' : id === 'luster_purge' ? '圣洁白光星爆' : '琉光棱镜爆裂',
    };
  }
  if (id === 'psycho_boost') {
    return {
      subStyle: 'thermal_supernova',
      paletteOverride: [0xffffff, 0xf06595, 0x22d3ee],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '代欧奇希斯超能新星',
    };
  }
  if (id === 'psystrike') {
    return {
      subStyle: 'blazing_orb_bomb',
      paletteOverride: [0xffffff, 0xe599f7, 0x6741d9],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.06,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '超梦具现念力巨球',
    };
  }
  if (id === 'hyperspace_hole') {
    return {
      subStyle: 'shadow_ambush',
      paletteOverride: [0xffe066, 0xc084fc, 0x3b0764],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '异次元空间奇袭',
    };
  }
  if (id === 'genesis_supernova' || id === 'light_that_burns_the_sky' || id === 'doom_desire') {
    const pal: readonly [number, number, number] =
      id === 'light_that_burns_the_sky'
        ? [0xffffff, 0xffe438, 0xff6b24]
        : id === 'doom_desire'
          ? [0xffffff, 0xcbd5e1, 0x38bdf8]
          : [0xffffff, 0xf783ac, 0x7c3aed];
    return {
      subStyle: 'nuclear_explosion',
      paletteOverride: pal,
      powerScale: Math.max(1.3, powerScale),
      durationScale: 1.24,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh:
        id === 'light_that_burns_the_sky'
          ? '焚天炽光终极核爆'
          : id === 'doom_desire'
            ? '破灭星光天降爆'
            : '起源超新星核爆',
    };
  }
  if (id === 'photon_geyser') {
    return {
      subStyle: 'flame_pillar_ring',
      paletteOverride: [0xffffff, 0xffe066, 0x38bdf8],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.12,
      burstWaves: 6,
      audioVariant: 'default',
      styleTagZh: '璀璨光子喷柱',
    };
  }
  if (id === 'freezing_glare' || id === 'roar_of_time' || id === 'eternabeam' || id === 'aeroblast' || id === 'techno_blast' || id === 'menacing_moonraze_maelstrom') {
    const pal: readonly [number, number, number] =
      id === 'roar_of_time'
        ? [0xffffff, 0x38bdf8, 0x312e81]
        : id === 'eternabeam'
          ? [0xffd0ff, 0xe03131, 0x4c1d95]
          : id === 'aeroblast'
            ? [0xffffff, 0x74e8ff, 0x1c7ed6]
            : id === 'menacing_moonraze_maelstrom'
              ? [0xfff9db, 0x818cf8, 0x1e1b4b]
              : [0xe0fbff, 0xc084fc, 0x3b0764];
    return {
      subStyle: 'artillery_cannon',
      paletteOverride: pal,
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.14,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh:
        id === 'roar_of_time'
          ? '时空扭曲咆哮巨炮'
          : id === 'eternabeam'
            ? '无极汰那巨型射线'
            : id === 'aeroblast'
              ? '洛奇亚气旋光炮'
              : id === 'techno_blast'
                ? '高科技属性光炮'
                : id === 'menacing_moonraze_maelstrom'
                  ? '露奈雅拉月华射线'
                  : '寒冽念力凝视射线',
    };
  }
  if (id === 'esper_wing' || id === 'spacial_rend') {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: id === 'spacial_rend' ? [0xffffff, 0xf783ac, 0x5f3dc4] : [0xffdbff, 0xd0bfff, 0x7c3aed],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 0.96,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'spacial_rend' ? '亚空间次元裂斩' : '念力翼刃斩击',
    };
  }
  if (id === 'extrasensory' || id === 'stored_power' || id === 'ancient_power' || id === 'secret_power' || id === 'hidden_power' || id === 'trump_card' || id === 'aqua_step' || id === 'sparkly_swirl') {
    return {
      subStyle: 'fiery_orbit_dance',
      paletteOverride:
        id === 'ancient_power'
          ? [0xfff3bf, 0xd4a373, 0x6b4f35]
          : id === 'aqua_step'
            ? [0xe0fbff, 0x38bdf8, 0x1d4ed8]
            : id === 'sparkly_swirl'
              ? [0xfff0f6, 0xff85c0, 0x74e8ff]
              : undefined,
      powerScale,
      durationScale: 1.06,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh:
        id === 'ancient_power'
          ? '原始灵岩环阵'
          : id === 'aqua_step'
            ? '流水旋步舞踏'
            : id === 'sparkly_swirl'
              ? '星尘亮亮旋风'
              : '念能星环共鸣',
    };
  }

  // 3f. Rock, Dragon, Flying, Water, Steel, Fairy, Fighting, Grass, Dark & Normal Iconic Sub-Styles!
  if (id === 'power_gem' || id === 'judgment' || id === 'tera_blast') {
    return {
      subStyle: 'prism_starburst',
      paletteOverride:
        id === 'power_gem'
          ? [0xffffff, 0xff6b8b, 0xf59f00]
          : id === 'judgment'
            ? [0xffffff, 0xffe438, 0x67e8f9]
            : [0xffffff, 0x74e8ff, 0xf783ac],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.08,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'power_gem' ? '璀璨宝石星爆' : id === 'judgment' ? '阿尔宙斯制裁星爆' : '太晶棱镜光爆',
    };
  }
  if (id === 'bleakwind_storm' || id === 'springtide_storm') {
    const isBleak = id === 'bleakwind_storm';
    return {
      subStyle: 'petal_storm',
      paletteOverride: isBleak ? [0xfef3c7, 0xd97706, 0x92400e] : [0xfff0f6, 0xf472b6, 0xec4899],
      powerScale: Math.max(1.16, powerScale),
      durationScale: 1.14,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: isBleak ? '枯叶寒风风暴' : '阳春落樱风暴',
    };
  }
  if (id === 'synchronoise' || id === 'clangorous_soulblaze') {
    const isDragonSoul = id === 'clangorous_soulblaze';
    return {
      subStyle: 'melody_wave',
      paletteOverride: isDragonSoul ? [0xfffbeb, 0xfbbf24, 0xd97706] : [0xffffff, 0xe879f9, 0x7c3aed],
      powerScale: Math.max(isDragonSoul ? 1.25 : 1.06, powerScale),
      durationScale: 1.08,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: isDragonSoul ? '炽魂龙鳞烈音爆' : '超能同步共振波',
    };
  }
  if (id === 'core_enforcer') {
    return {
      subStyle: 'tri_element_beam',
      paletteOverride: [0xffffff, 0x34d399, 0x0f172a],
      powerScale: Math.max(1.22, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '基格尔德核心射线',
    };
  }
  if (id === 'dragon_energy') {
    return {
      subStyle: 'abyssal_pulse',
      paletteOverride: [0xffffff, 0x60a5fa, 0x7c3aed],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.1,
      burstWaves: 2,
      audioVariant: 'explosion',
      styleTagZh: '巨龙威能冲击波',
    };
  }
  if (id === 'nihil_light') {
    return {
      subStyle: 'prism_starburst',
      paletteOverride: [0xffffff, 0xe879f9, 0x38bdf8],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.1,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '归无圣辉星爆',
    };
  }
  if (id === 'diamond_storm' || id === 'fairy_wind') {
    return {
      subStyle: 'petal_storm',
      paletteOverride: id === 'diamond_storm' ? [0xffffff, 0xfcc2d7, 0x74e8ff] : [0xfff0fa, 0xff8cd6, 0xc084fc],
      powerScale: Math.max(id === 'diamond_storm' ? 1.18 : 0.85, powerScale),
      durationScale: 1.08,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'diamond_storm' ? '万千钻石风暴' : '妖精粉风旋舞',
    };
  }
  if (id === 'rock_tomb' || id === 'water_pledge' || id === 'grass_pledge') {
    return {
      subStyle: 'flame_pillar_ring',
      paletteOverride:
        id === 'rock_tomb'
          ? [0xe5d5c0, 0x8d7e70, 0x3e352f]
          : id === 'water_pledge'
            ? [0xe0fbff, 0x38bdf8, 0x1d4ed8]
            : [0xd8f5a2, 0x51cf66, 0x2b8a3e],
      powerScale,
      durationScale: 1.06,
      burstWaves: 5,
      audioVariant: 'default',
      styleTagZh: id === 'rock_tomb' ? '巨岩柱封锁牢笼' : id === 'water_pledge' ? '誓约连环水柱' : '誓约翠绿草柱',
    };
  }
  if (id === 'rock_wrecker' || id === 'focus_blast' || id === 'present' || id === 'natural_gift') {
    return {
      subStyle: 'blazing_orb_bomb',
      paletteOverride:
        id === 'rock_wrecker'
          ? [0xffe8cc, 0x9c6644, 0x3e2723]
          : id === 'focus_blast'
            ? [0xffffff, 0x74e8ff, 0xff7b36]
            : undefined,
      powerScale: Math.max(id === 'rock_wrecker' || id === 'focus_blast' ? 1.24 : 0.94, powerScale),
      durationScale: 1.08,
      burstWaves: 1,
      audioVariant: id === 'rock_wrecker' ? 'explosion' : 'default',
      styleTagZh:
        id === 'rock_wrecker'
          ? '超巨型岩石加农炮'
          : id === 'focus_blast'
            ? '超高压真气巨弹'
            : '惊喜能量爆弹',
    };
  }
  if (id === 'smack_down' || id === 'fling') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: id === 'smack_down' ? [0xe5d5c0, 0x8d7e70, 0x4a3f35] : undefined,
      powerScale,
      durationScale: 0.95,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'smack_down' ? '精准飞石击落' : '蓄力重物投掷',
    };
  }
  if (id === 'salt_cure') {
    return {
      subStyle: 'pollen_burst',
      paletteOverride: [0xffffff, 0xf1f5f9, 0x94a3b8],
      powerScale: 0.9,
      durationScale: 1.04,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '晶盐结晶喷洒',
    };
  }
  if (id === 'dragon_breath') {
    return {
      subStyle: 'acid_mist',
      paletteOverride: [0xd3f9d8, 0x20c997, 0x1e3a8a],
      powerScale,
      durationScale: 1.04,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '灼翠龙息吐息',
    };
  }
  if (id === 'dragon_pulse' || id === 'terrain_pulse') {
    return {
      subStyle: 'abyssal_pulse',
      paletteOverride: id === 'dragon_pulse' ? [0xf3d9fa, 0x845ef7, 0x3b0764] : undefined,
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.06,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: id === 'dragon_pulse' ? '苍紫龙之脉冲波' : '地形能量脉冲波',
    };
  }
  if (id === 'sky_attack') {
    return {
      subStyle: 'sacred_flame',
      paletteOverride: [0xffffff, 0xffe066, 0x38bdf8],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.14,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '神鸟圣光双翼俯冲',
    };
  }
  if (id === 'dragon_ascent') {
    return {
      subStyle: 'comet_dash',
      paletteOverride: [0xffffff, 0x51cf66, 0xffe066],
      powerScale: Math.max(1.28, powerScale),
      durationScale: 1.12,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '裂空画龙点睛俯冲',
    };
  }
  if (id === 'searing_sunraze_smash') {
    return {
      subStyle: 'seismic_stomp',
      paletteOverride: [0xffffff, 0xffb703, 0xe8590c],
      powerScale: Math.max(1.28, powerScale),
      durationScale: 1.14,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '炽日俯冲震击',
    };
  }
  if (id === 'water_spout') {
    return {
      subStyle: 'volcanic_eruption',
      paletteOverride: [0xffffff, 0x38bdf8, 0x1d4ed8],
      powerScale: Math.max(1.24, powerScale),
      durationScale: 1.18,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: '鲸涌冲天喷水泉',
    };
  }
  if (id === 'oceanic_operetta' || id === 'snore' || id === 'sonic_boom') {
    return {
      subStyle: 'melody_wave',
      paletteOverride: id === 'oceanic_operetta' ? [0xffffff, 0x67e8f9, 0x3b82f6] : undefined,
      powerScale: Math.max(id === 'oceanic_operetta' ? 1.24 : 0.9, powerScale),
      durationScale: 1.12,
      burstWaves: 3,
      audioVariant: 'melody',
      styleTagZh: id === 'oceanic_operetta' ? '海神交响曲水波' : id === 'sonic_boom' ? '超音速冲击波' : '震耳鼾声波',
    };
  }
  if (id === 'clamp' || id === 'vice_grip' || id === 'guillotine' || id === 'crush_grip') {
    return {
      subStyle: 'fang_chomp',
      powerScale: Math.max(id === 'guillotine' ? 1.2 : 0.95, powerScale),
      durationScale: 0.94,
      burstWaves: 1,
      audioVariant: 'chomp',
      styleTagZh: id === 'clamp' ? '巨壳钳咬夹击' : id === 'guillotine' ? '必杀断头巨钳' : '巨钳力压夹击',
    };
  }
  if (id === 'flip_turn' || id === 'grassy_glide' || id === 'tackle' || id === 'return' || id === 'frustration' || id === 'endeavor' || id === 'covet') {
    return {
      subStyle: 'speed_dash',
      powerScale,
      durationScale: 0.86,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'flip_turn' ? '浪影折返闪击' : id === 'grassy_glide' ? '青草极速滑袭' : '疾速冲撞突袭',
    };
  }
  if (id === 'hydro_steam' || id === 'brine') {
    return {
      subStyle: 'scald_steam',
      paletteOverride: [0xffffff, 0x74c0fc, 0x1c7ed6],
      powerScale,
      durationScale: 1.04,
      burstWaves: 1,
      audioVariant: 'steam',
      styleTagZh: id === 'hydro_steam' ? '沸腾水蒸气喷柱' : '高压咸水喷溅',
    };
  }
  if (id === 'chilling_water') {
    return {
      subStyle: 'elemental_heat_sweep',
      paletteOverride: [0xe0fbff, 0x38bdf8, 0x1e40af],
      powerScale: 0.9,
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '冰冷冷水泼扫',
    };
  }
  if (id === 'tera_starstorm') {
    return {
      subStyle: 'star_volley',
      paletteOverride: [0xffffff, 0x74e8ff, 0xf783ac],
      powerScale: Math.max(1.22, powerScale),
      durationScale: 1.12,
      burstWaves: 4,
      audioVariant: 'default',
      styleTagZh: '太晶晶光星群',
    };
  }
  if (id === 'blood_moon') {
    return {
      subStyle: 'thermal_supernova',
      paletteOverride: [0xfff0f0, 0xe03131, 0x450a0a],
      powerScale: Math.max(1.28, powerScale),
      durationScale: 1.18,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '赫月猩红血月爆',
    };
  }
  if (id === 'bind' || id === 'wrap' || id === 'constrict' || id === 'lick' || id === 'grass_knot') {
    return {
      subStyle: 'whip_lash',
      powerScale: Math.max(0.84, powerScale),
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'lick' ? '幽灵长舌突袭' : id === 'grass_knot' ? '地面草结绊摔' : '紧束缠绕抽击',
    };
  }
  if (id === 'pound' || id === 'facade' || id === 'smelling_salts' || id === 'chip_away' || id === 'retaliate' || id === 'hold_back' || id === 'meteor_mash') {
    return {
      subStyle: 'elemental_fist_barrage',
      powerScale,
      durationScale: 0.94,
      burstWaves: id === 'meteor_mash' ? 3 : 2,
      audioVariant: 'default',
      styleTagZh: id === 'meteor_mash' ? '流星彗星重拳' : '近身猛拍连击',
    };
  }
  if (id === 'rage' || id === 'flail' || id === 'struggle' || id === 'thrash' || id === 'veevee_volley') {
    return {
      subStyle: 'play_rough_tumble',
      powerScale,
      durationScale: 0.96,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '狂暴乱撞猛攻',
    };
  }
  if (id === 'hyper_drill' || id === 'meteor_assault') {
    return {
      subStyle: 'drill_horn',
      powerScale: Math.max(1.16, powerScale),
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'meteor_assault' ? '流星巨枪贯刺' : '超高速强力钻冲',
    };
  }
  if (id === 'behemoth_bash') {
    return {
      subStyle: 'comet_dash',
      paletteOverride: [0xffffff, 0x94a3b8, 0xe03131],
      powerScale: Math.max(1.2, powerScale),
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '藏玛然特巨盾猛冲',
    };
  }
  if (id === 'hyperspace_fury') {
    return {
      subStyle: 'rapid_flurry',
      paletteOverride: [0xffe066, 0x9d174d, 0x11051c],
      powerScale: Math.max(1.18, powerScale),
      durationScale: 1.04,
      burstWaves: 5,
      audioVariant: 'default',
      styleTagZh: '六臂异次元狂袭',
    };
  }
  if (id === 'pyro_ball' || id === 'fusion_flare' || id === 'searing_shot' || id === 'fireball' || id === 'flame_burst') {
    const isFusion = id === 'fusion_flare';
    const isMulti = id === 'searing_shot' || id === 'fireball' || id === 'flame_burst';
    return {
      subStyle: 'blazing_orb_bomb',
      paletteOverride: isFusion
        ? [0xffffff, 0x74c0fc, 0xff6b1a]
        : id === 'pyro_ball'
          ? [0xfff9db, 0xff7b1c, 0xc92a2a]
          : [0xfff3bf, 0xff5400, 0xb91c1c],
      powerScale: Math.max(id === 'pyro_ball' ? 1.18 : 1.0, powerScale),
      durationScale: 1.04,
      burstWaves: isMulti ? 3 : 1,
      audioVariant: 'default',
      styleTagZh: isFusion
        ? '双核耀斑火球'
        : id === 'pyro_ball'
          ? '旋转炽焰足球'
          : isMulti
            ? '爆裂火球连弹'
            : '炽炎火球爆破',
    };
  }
  if (id === 'fiery_dance' || id === 'mystical_fire') {
    const isMystic = id === 'mystical_fire';
    return {
      subStyle: 'fiery_orbit_dance',
      paletteOverride: isMystic ? [0xf3d9fa, 0xda77f2, 0x6741d9] : [0xfff3bf, 0xff6b24, 0xd6336c],
      powerScale,
      durationScale: 1.12,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: isMystic ? '紫魅魔导火阵' : '金红蝶翼火舞',
      anchorMode: 'caster_follow',
    };
  }
  if (id === 'heat_wave' || id === 'incinerate' || id === 'icy_wind') {
    const pal: readonly [number, number, number] | undefined =
      id === 'incinerate'
        ? [0xffd43b, 0xe8590c, 0x292524]
        : id === 'heat_wave'
          ? [0xfff8c5, 0xff922b, 0xd9480f]
          : undefined;
    return {
      subStyle: 'elemental_heat_sweep',
      paletteOverride: pal,
      powerScale,
      durationScale: 1.06,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh:
        id === 'incinerate'
          ? '灰烬赤焰焚扫'
          : id === 'heat_wave'
            ? '广域沙漠热浪'
            : '广域元素扫荡波',
    };
  }
  if (id === 'ember') {
    return {
      subStyle: 'star_volley',
      paletteOverride: [0xfff9db, 0xff922b, 0xe8590c],
      powerScale: 0.72,
      durationScale: 0.86,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: '轻巧火星速射',
    };
  }
  if (
    id === 'flame_wheel' ||
    id === 'blazing_torque' ||
    id === 'sizzly_slide' ||
    id === 'rollout' ||
    id === 'steamroller' ||
    id === 'gyro_ball' ||
    id === 'ice_ball' ||
    id === 'spin_out' ||
    id === 'mortal_spin' ||
    id === 'noxious_torque' ||
    id === 'darkest_lariat' ||
    id === 'rapid_spin'
  ) {
    return {
      subStyle: 'flame_wheel_roll',
      powerScale,
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: type === 'fire' ? '高速烈焰火轮' : type === 'poison' ? '高速剧毒旋轮' : '高速旋轮碾压',
    };
  }
  if (
    id === 'fire_lash' ||
    id === 'power_whip' ||
    id === 'vine_whip' ||
    id === 'brutal_swing' ||
    id === 'lash_out' ||
    id === 'aqua_tail' ||
    id === 'dragon_tail' ||
    id === 'iron_tail' ||
    id === 'poison_tail' ||
    id === 'breaking_swipe'
  ) {
    return {
      subStyle: 'whip_lash',
      powerScale,
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: type === 'fire' ? '爆裂烈焰长鞭' : '柔韧甩鞭抽击',
    };
  }
  if (
    id === 'blaze_kick' ||
    id === 'trop_kick' ||
    id === 'triple_axel' ||
    id === 'high_jump_kick' ||
    id === 'low_kick' ||
    id === 'rolling_kick' ||
    id === 'mega_kick' ||
    id === 'axe_kick' ||
    id === 'thunderous_kick' ||
    id === 'jump_kick' ||
    id === 'double_kick'
  ) {
    return {
      subStyle: 'blade_cleave',
      powerScale,
      durationScale: 0.92,
      burstWaves: id === 'triple_axel' ? 3 : 2,
      audioVariant: 'default',
      styleTagZh: id === 'trop_kick' ? '热带回旋劲踢' : type === 'fire' ? '烈焰回旋踢弧' : '回旋劲踢斩弧',
    };
  }
  if (
    id === 'fire_punch' ||
    id === 'ice_punch' ||
    id === 'thunder_punch' ||
    id === 'drain_punch' ||
    id === 'dynamic_punch' ||
    id === 'mega_punch' ||
    id === 'power_up_punch' ||
    id === 'sky_uppercut' ||
    id === 'focus_punch' ||
    id === 'raging_fury' ||
    id === 'temper_flare' ||
    id === 'rage_fist' ||
    id === 'shadow_punch' ||
    id === 'plasma_fists' ||
    id === 'jet_punch' ||
    id === 'wicked_blow' ||
    id === 'sucker_punch' ||
    id === 'knock_off' ||
    id === 'beat_up' ||
    id === 'payback' ||
    id === 'punishment' ||
    id === 'brick_break' ||
    id === 'wake_up_slap' ||
    id === 'revenge' ||
    id === 'counter' ||
    id === 'reversal'
  ) {
    const isPlasma = id === 'plasma_fists';
    return {
      subStyle: 'elemental_fist_barrage',
      paletteOverride: isPlasma ? [0xe0fbff, 0x22d3ee, 0x2563eb] : undefined,
      powerScale,
      durationScale: 0.96,
      burstWaves: id === 'raging_fury' || id === 'beat_up' ? 4 : 3,
      audioVariant: 'default',
      styleTagZh: isPlasma
        ? '等离子电拳轰击'
        : id === 'thunder_punch'
          ? '金雷重拳连打'
          : id === 'raging_fury'
            ? '狂怒赤焰连拳'
            : type === 'fire'
              ? '炽焰重拳轰击'
              : '元素重拳连打',
      electricArc:
        type === 'electric'
          ? isPlasma
            ? {
                thickness: 0.92,
                haloRatio: 2.25,
                jaggedness: 1.18,
                coreHex: 0xe0fbff,
                haloHex: 0x22d3ee,
                accentHex: 0x2563eb,
                flickerHz: 18,
                motif: 'aura_crackle',
              }
            : {
                thickness: 0.72,
                haloRatio: 2.0,
                jaggedness: 1.24,
                coreHex: 0xffffff,
                haloHex: 0xffe438,
                accentHex: 0xf59f00,
                flickerHz: 17,
                motif: 'aura_crackle',
              }
          : undefined,
    };
  }
  if (id === 'flame_charge') {
    return {
      subStyle: 'speed_dash',
      paletteOverride: [0xfff8c5, 0xff922b, 0xe8590c],
      powerScale: 0.86,
      durationScale: 0.85,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '蓄能火影闪袭',
    };
  }
  if (
    id === 'flare_blitz' ||
    id === 'volt_tackle' ||
    id === 'wild_charge' ||
    id === 'brave_bird' ||
    id === 'wave_crash' ||
    id === 'aqua_jet'
  ) {
    return {
      subStyle: 'comet_dash',
      paletteOverride:
        id === 'volt_tackle'
          ? [0xffffff, 0xffe438, 0xf59f00]
          : id === 'wild_charge'
            ? [0xfff9db, 0xffd43b, 0x38bdf8]
            : undefined,
      powerScale,
      durationScale: 0.94,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh:
        id === 'volt_tackle'
          ? '金电彗星猛冲'
          : id === 'wild_charge'
            ? '狂野电弧撞击'
            : '元素彗星突进',
      electricArc:
        id === 'volt_tackle'
          ? {
              thickness: 1.14,
              haloRatio: 2.32,
              jaggedness: 1.18,
              coreHex: 0xfff9db,
              haloHex: 0xffe438,
              accentHex: 0xf59f00,
              flickerHz: 15,
              motif: 'aura_crackle',
            }
          : id === 'wild_charge'
            ? {
                thickness: 0.86,
                haloRatio: 2.1,
                jaggedness: 1.46,
                coreHex: 0xffffff,
                haloHex: 0xffd43b,
                accentHex: 0x38bdf8,
                flickerHz: 20,
                motif: 'aura_crackle',
              }
            : undefined,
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
  if (id === 'muddy_water') {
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
  if (id === 'mud_bomb' || id === 'mud_shot') {
    return {
      subStyle: 'gunk_boulder',
      paletteOverride: [0xd6ccc2, 0x8d6e63, 0x4e342e],
      powerScale,
      durationScale: 1.0,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '厚重泥团抛砸',
    };
  }
  if (id === 'razor_shell') {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: [0xe0fbff, 0x38bdf8, 0x1d4ed8],
      powerScale,
      durationScale: 0.92,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '水刃贝壳斩击',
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
      anchorMode: id === 'petal_dance' ? 'caster_follow' : 'target',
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
  if (id === 'poison_jab' || id === 'cross_poison' || id === 'dire_claw' || id === 'poison_sting' || id === 'barb_barrage') {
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

  // 7. Ghost Iconic Sub-Styles (strict move-authentic split — NO blanket physical-ghost catch-all!)
  if (id === 'shadow_force' || id === 'phantom_force' || id === 'shadow_claw' || id === 'shadow_sneak' || id === 'spectral_thief') {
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
  if (id === 'astral_barrage' || id === 'poltergeist' || id === 'hex' || id === 'ominous_wind' || id === 'spirit_shackle' || id === 'last_respects') {
    return {
      subStyle: 'astral_barrage',
      paletteOverride: [0xc4b5fd, 0x7c3aed, 0x1e1b4b],
      powerScale: Math.max(1.06, powerScale),
      durationScale: 1.15,
      burstWaves: 3,
      audioVariant: 'default',
      styleTagZh: id === 'spirit_shackle' ? '缝影灵箭齐射' : '星碎灵潮齐射',
    };
  }

  // 8. Dark, Flying, Rock, Steel & Fighting Blade / Cleave Moves (NO blanket physical-dark catch-all!)
  if (
    id === 'night_slash' ||
    id === 'kowtow_cleave' ||
    id === 'throat_chop' ||
    id === 'ceaseless_edge' ||
    id === 'sacred_sword' ||
    id === 'secret_sword' ||
    id === 'aerial_ace' ||
    id === 'wing_attack' ||
    id === 'air_cutter' ||
    id === 'dual_wingbeat' ||
    id === 'stone_axe' ||
    id === 'mighty_cleave' ||
    id === 'steel_wing' ||
    id === 'scratch' ||
    id === 'slash' ||
    id === 'crush_claw' ||
    id === 'cut' ||
    id === 'false_swipe' ||
    id === 'razor_wind'
  ) {
    return {
      subStyle: 'blade_cleave',
      paletteOverride: type === 'dark' ? [0xff6b9d, 0x9d174d, 0x09040f] : undefined,
      powerScale,
      durationScale: 0.9,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh:
        type === 'dark'
          ? '暗影疾刃交叉斩'
          : type === 'flying'
            ? '疾风翼刃斜斩'
            : type === 'rock'
              ? '岩斧重劈裂斩'
              : '利刃斜掠劈斩',
    };
  }
  if (id === 'thief' || id === 'pursuit' || id === 'feint_attack' || id === 'foul_play' || id === 'false_surrender') {
    return {
      subStyle: 'shadow_ambush',
      paletteOverride: [0xf06595, 0x702459, 0x11051c],
      powerScale,
      durationScale: 0.9,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '暗影奇袭突刺',
    };
  }

  // 9. Fairy / Psychic / Steel Prism Starburst & Play Rough
  if (
    id === 'dazzling_gleam' ||
    id === 'light_of_ruin' ||
    id === 'misty_explosion' ||
    id === 'fleur_cannon' ||
    id === 'expanding_force' ||
    id === 'mirror_coat' ||
    id === 'glitzy_glow' ||
    id === 'metal_burst'
  ) {
    return {
      subStyle: 'prism_starburst',
      paletteOverride: type === 'fairy' ? [0xffffff, 0xffb3d9, 0x9775fa] : undefined,
      powerScale: Math.max(1.08, powerScale),
      durationScale: 1.08,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '棱镜星爆闪耀',
    };
  }
  if (id === 'play_rough' || id === 'spirit_break' || id === 'lets_snuggle_forever') {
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

  // 10. Sonic / Voice / Melody / Drum Moves (across Normal, Fairy, Grass, Psychic, Dragon, Electric, Water, Dark!)
  if (
    MELODY_MOVE_IDS.has(id) ||
    id === 'drum_beating' ||
    id === 'psychic_noise' ||
    hasWordToken(id, 'voice', 'song', 'noise')
  ) {
    return {
      subStyle: 'melody_wave',
      powerScale,
      durationScale: 1.12,
      burstWaves: 3,
      audioVariant: 'melody',
      styleTagZh:
        id === 'drum_beating'
          ? '震地鼓点声波'
          : id === 'overdrive'
            ? '电吉他破音电波'
            : '谐振声波扩散',
      anchorMode: id === 'overdrive' ? 'caster_follow' : 'target',
      electricArc:
        type === 'electric'
          ? {
              thickness: 0.78,
              haloRatio: 2.15,
              jaggedness: 1.38,
              coreHex: 0xf3e8ff,
              haloHex: 0xffe438,
              accentHex: 0xa855f7,
              flickerHz: 19,
              motif: 'aura_crackle',
            }
          : undefined,
    };
  }

  // 11. Bug & Piercing Horn / Beak / Branch Moves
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
  if (
    id === 'megahorn' ||
    id === 'lunge' ||
    id === 'first_impression' ||
    id === 'u_turn' ||
    id === 'smart_strike' ||
    id === 'drill_run' ||
    id === 'drill_peck' ||
    id === 'peck' ||
    id === 'pluck' ||
    id === 'branch_poke' ||
    id === 'horn_attack' ||
    id === 'horn_drill'
  ) {
    return {
      subStyle: 'drill_horn',
      powerScale: Math.max(1.05, powerScale),
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh:
        type === 'flying'
          ? '高速啄钻突刺'
          : id === 'branch_poke'
            ? '锐枝突刺穿击'
            : '螺旋巨角贯穿',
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
  if (id === 'beak_blast') {
    return {
      subStyle: 'artillery_cannon',
      paletteOverride: [0xfff3bf, 0xff7b1c, 0xb91c1c],
      powerScale: Math.max(1.12, powerScale),
      durationScale: 1.08,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '炙热鸟嘴加农',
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
  if (ANVIL_SLAM_MOVE_IDS.has(id) || hasWordToken(id, 'hammer')) {
    return {
      subStyle: 'anvil_slam',
      powerScale: Math.max(1.1, powerScale),
      durationScale: 1.02,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: id === 'bone_club' || id === 'shadow_bone' ? '巨骨重棒挥砸' : '千钧重锤天降',
    };
  }
  if (SEISMIC_STOMP_MOVE_IDS.has(id) || hasWordToken(id, 'slam')) {
    const isSupercell = id === 'supercell_slam';
    const isIcicle = id === 'icicle_crash';
    return {
      subStyle: 'seismic_stomp',
      paletteOverride: isSupercell
        ? [0xe0fbff, 0xffe066, 0x2563eb]
        : isIcicle
          ? [0xffffff, 0x74e8ff, 0x1d4ed8]
          : undefined,
      powerScale: Math.max(1.06, powerScale),
      durationScale: 0.98,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: isSupercell
        ? '雷暴俯冲震击'
        : isIcicle
          ? '冰柱坠击重砸'
          : id === 'bulldoze' || id === 'stomp'
            ? '重踏震地冲击'
            : id === 'high_horsepower' || id === 'headlong_rush'
              ? '狂奔猛扑震地'
              : id === 'fly' || id === 'bounce' || id === 'sky_drop'
                ? '高空俯冲重压'
                : '泰山压顶震击',
      electricArc:
        type === 'electric'
          ? {
              thickness: 1.15,
              haloRatio: 2.3,
              jaggedness: 1.24,
              coreHex: 0xe0fbff,
              haloHex: 0xffe066,
              accentHex: 0x2563eb,
              flickerHz: 15,
              motif: 'aura_crackle',
            }
          : undefined,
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
    (input.priority ?? 0) > 0
  ) {
    return {
      subStyle: id === 'bullet_punch' || id === 'mach_punch' ? 'rapid_flurry' : 'speed_dash',
      powerScale,
      durationScale: 0.84,
      burstWaves: id === 'bullet_punch' || id === 'mach_punch' ? 4 : 1,
      audioVariant: 'default',
      styleTagZh: id === 'bullet_punch' || id === 'mach_punch' ? '疾风拳影连打' : '音速残影闪袭',
      electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
    };
  }

  // 14. Core Handcrafted Archetype Guard — keep iconic moves on their own bespoke 3D archetype!
  if (CORE_HANDCRAFTED_ARCHETYPE_IDS.has(id)) {
    return {
      subStyle: 'default',
      powerScale,
      durationScale,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '',
      electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
    };
  }

  // 15. Strict Word-Token + Behavior Diversity across ALL remaining national moves!
  // Uses exact word tokens (`hasWordToken`) so e.g. `flash_cannon` or `splishy_splash` NEVER falsely matches `lash`!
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
  if (hasWordToken(id, 'punch', 'fist', 'fists', 'palm', 'chop', 'slap')) {
    return {
      subStyle: 'elemental_fist_barrage',
      powerScale,
      durationScale: 0.92,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '元素重拳连打',
    };
  }
  if (hasWordToken(id, 'whip', 'lash', 'tail')) {
    return {
      subStyle: 'whip_lash',
      powerScale,
      durationScale: 0.92,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '柔韧甩鞭抽击',
    };
  }
  if (hasWordToken(id, 'slash', 'claw', 'cut', 'blade', 'axe', 'cleave', 'cutter')) {
    return {
      subStyle: 'blade_cleave',
      powerScale,
      durationScale: 0.9,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '利刃斜掠劈斩',
      electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
    };
  }
  if (hasWordToken(id, 'kick')) {
    return {
      subStyle: 'elemental_fist_barrage',
      powerScale,
      durationScale: 0.9,
      burstWaves: hitCount >= 2 ? hitCount : 2,
      audioVariant: 'default',
      styleTagZh: '凌空旋踢连击',
      electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
    };
  }
  if (hasWordToken(id, 'cannon', 'beam', 'laser')) {
    return {
      subStyle: 'artillery_cannon',
      powerScale: Math.max(1.05, powerScale),
      durationScale: 1.08,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '蓄能重炮光束',
      electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
    };
  }
  if (hasWordToken(id, 'ball', 'bomb', 'shot', 'orb', 'sphere')) {
    return {
      subStyle: 'blazing_orb_bomb',
      powerScale,
      durationScale: 1.0,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '元素能量球爆破',
    };
  }
  if (hasWordToken(id, 'trap', 'mine')) {
    return {
      subStyle: 'landmine_trap_detonate',
      powerScale,
      durationScale: 1.06,
      burstWaves: 1,
      audioVariant: 'explosion',
      styleTagZh: '陷阱爆裂引爆',
    };
  }
  if (hasWordToken(id, 'dance')) {
    return {
      subStyle: 'fiery_orbit_dance',
      powerScale,
      durationScale: 1.08,
      burstWaves: 2,
      audioVariant: 'default',
      styleTagZh: '元素星火旋舞',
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
  if ((behavior === 'splash_bomb' || behavior === 'homing_orb') && type !== 'electric' && type !== 'rock') {
    return {
      subStyle: 'blazing_orb_bomb',
      powerScale,
      durationScale: 1.0,
      burstWaves: behavior === 'homing_orb' && rawPower <= 60 ? 3 : 1,
      audioVariant: 'default',
      styleTagZh: behavior === 'homing_orb' ? '追踪元素光弹' : '抛物线爆裂弹',
    };
  }
  if (behavior === 'nova_ring' && rawPower >= 95 && type !== 'ground' && type !== 'water' && type !== 'ice' && type !== 'rock' && type !== 'poison') {
    return {
      subStyle: 'flame_pillar_ring',
      powerScale,
      durationScale: 1.08,
      burstWaves: 5,
      audioVariant: 'default',
      styleTagZh: '连环元素柱喷涌',
    };
  }
  if (behavior === 'nova_ring' && rawPower > 0 && type !== 'ground' && type !== 'water' && type !== 'rock') {
    return {
      subStyle: 'elemental_heat_sweep',
      powerScale,
      durationScale: 1.0,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '广域元素冲击波',
    };
  }
  if (behavior === 'orbit_guard') {
    return {
      subStyle: 'flame_wheel_roll',
      powerScale,
      durationScale: 0.96,
      burstWaves: 1,
      audioVariant: 'default',
      styleTagZh: '旋转元素滚轮',
    };
  }

  return {
    subStyle: 'default',
    powerScale,
    durationScale,
    burstWaves: 1,
    audioVariant: 'default',
    styleTagZh: '',
    electricArc: type === 'electric' ? resolveDefaultElectricArcSpec3D(id, rawPower) : undefined,
  };
}

/**
 * Per-move parameterized electric arc profile for core & fallback Electric moves so NO two Electric skills
 * share identical bolt thickness, color palette, or jaggedness!
 */
export function resolveDefaultElectricArcSpec3D(skillId: string, rawPower = 80): ElectricArcSpec3D {
  const id = skillId.toLowerCase();
  if (id === 'thunder') {
    return {
      thickness: 1.48,
      haloRatio: 2.5,
      jaggedness: 1.15,
      coreHex: 0xffffff,
      haloHex: 0x7ce8ff,
      accentHex: 0xffe066,
      flickerHz: 11,
      motif: 'sky_bolt_golden',
    };
  }
  if (id === 'thunderbolt') {
    return {
      thickness: 1.0,
      haloRatio: 2.25,
      jaggedness: 1.0,
      coreHex: 0xffffff,
      haloHex: 0xffe438,
      accentHex: 0xf59f00,
      flickerHz: 14,
      motif: 'aura_crackle',
    };
  }
  if (id === 'thunder_shock') {
    return {
      thickness: 0.5,
      haloRatio: 1.85,
      jaggedness: 1.28,
      coreHex: 0xffffff,
      haloHex: 0xfff066,
      accentHex: 0x7ce8ff,
      flickerHz: 20,
      motif: 'aura_crackle',
    };
  }
  if (id === 'shock_wave') {
    return {
      thickness: 0.68,
      haloRatio: 2.05,
      jaggedness: 1.12,
      coreHex: 0xe0fbff,
      haloHex: 0x38bdf8,
      accentHex: 0xffe438,
      flickerHz: 18,
      motif: 'aura_crackle',
    };
  }
  if (id === 'volt_switch') {
    return {
      thickness: 0.62,
      haloRatio: 1.9,
      jaggedness: 0.82,
      coreHex: 0xffffff,
      haloHex: 0x22d3ee,
      accentHex: 0xffe066,
      flickerHz: 19,
      motif: 'aura_crackle',
    };
  }
  if (id === 'charge_beam') {
    return {
      thickness: 0.58,
      haloRatio: 1.88,
      jaggedness: 0.72,
      coreHex: 0xfff9db,
      haloHex: 0xfcc419,
      accentHex: 0xf97316,
      flickerHz: 16,
      motif: 'aura_crackle',
    };
  }
  if (id === 'pika_papow') {
    return {
      thickness: 1.12,
      haloRatio: 2.35,
      jaggedness: 1.18,
      coreHex: 0xffffff,
      haloHex: 0xffb703,
      accentHex: 0xff6b24,
      flickerHz: 15,
      motif: 'aura_crackle',
    };
  }
  // Deterministic move-power & ID-hashed variation for all remaining Electric moves
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const palettes: readonly (readonly [number, number, number])[] = [
    [0xffffff, 0xffe438, 0xf59f00],
    [0xe0fbff, 0x38bdf8, 0x1d4ed8],
    [0xfff9db, 0xffb703, 0x22d3ee],
    [0xf3e8ff, 0xa855f7, 0xffe066],
    [0xe6fcf5, 0x20c997, 0xffe438],
  ];
  const pal = palettes[Math.abs(h) % palettes.length];
  const pwrT = Math.max(0, Math.min(1, (rawPower - 35) / 105));
  return {
    thickness: Number((0.48 + pwrT * 0.85 + ((Math.abs(h >> 4) % 10) / 10) * 0.16).toFixed(2)),
    haloRatio: Number((1.85 + pwrT * 0.55).toFixed(2)),
    jaggedness: Number((0.88 + ((Math.abs(h >> 8) % 10) / 10) * 0.52).toFixed(2)),
    coreHex: pal[0],
    haloHex: pal[1],
    accentHex: pal[2],
    flickerHz: Math.round(12 + (1 - pwrT) * 9),
    motif: 'aura_crackle',
  };
}

const MELEE_CORE_IDS = new Set([
  'close_combat',
  'behemoth_blade',
  'giga_impact',
  'tackle',
  'take_down',
  'thrash',
  'double_edge',
  'endeavor',
  'retaliate',
  'headbutt',
  'horn_attack',
  'brick_break',
  'cross_chop',
  'iron_tail',
  'aqua_tail',
  'dragon_tail',
  'outrage',
  'flare_blitz',
  'volt_tackle',
  'wild_charge',
  'electro_drift',
  'brave_bird',
  'wave_crash',
  'liquidation',
  'razor_shell',
  'catastropika',
  'stoked_sparksurfer',
  'supercell_slam',
  'trop_kick',
  'blaze_kick',
]);

/**
 * Classifies how the casting Pokémon itself should physically move in 3D when executing a move:
 * - `'dash_through'`: high-speed charge / drift / dive straight into & past the target (`伏特攻击`, `闪电猛冲`, `勇鸟猛攻`, `闪焰冲锋`, `电光一闪`...)
 * - `'leap_slam'`: vault high into the air and slam straight down onto the target (`木槌`, `巨力锤`, `闪电强袭`, `重磅冲撞`, `十万马力`...)
 * - `'spin_roll'`: rapid spinning roll / tumble charge (`火焰轮`, `滚动`, `气场轮`, `嬉闹`, `蹭蹭脸颊`...)
 * - `'melee_rush'`: agile dash up to close quarters, perform melee strike, then spring back (`近身战`, `雷电拳`, `咬碎`, `暗袭要害`, `热带踢`, `十字剪`...)
 * - `'none'`: ranged beams, projectiles, sky calls, weather & status rituals
 */
export function resolveMoveCasterMotion3D(input: MoveStyleInput): MoveCasterMotionKind3D {
  const id = (input.id ?? input.skillId ?? '').toLowerCase();
  const damageClass: SkillDamageClass = input.damageClass ?? (input.category === 'support' ? 'status' : 'special');
  const behavior: SkillBehavior3D | string = input.behavior ?? '';
  if (damageClass === 'status' || input.category === 'support') return 'none';

  const prof = resolveMoveStyleProfile3D(input);
  switch (prof.subStyle) {
    case 'comet_dash':
    case 'speed_dash':
    case 'v_emblem_dive':
    case 'drill_horn':
    case 'wing_gust_cleave':
    case 'aquatic_surge_dash':
      return 'dash_through';
    case 'anvil_slam':
    case 'seismic_stomp':
    case 'timber_smash':
    case 'aerial_dive_plunge':
    case 'martial_throw_slam':
      return 'leap_slam';
    case 'flame_wheel_roll':
    case 'play_rough_tumble':
      return 'spin_roll';
    case 'fang_chomp':
    case 'elemental_fist_barrage':
    case 'x_scissor_cleave':
    case 'toxic_stabs':
    case 'shadow_ambush':
    case 'whip_lash':
    case 'martial_kick_arc':
    case 'claw_rake_slash':
    case 'tail_sweep_slam':
    case 'spectral_tongue_lick':
    case 'karate_palm_chop':
      return 'melee_rush';
    case 'blade_cleave':
      if (
        damageClass === 'special' ||
        id === 'air_slash' ||
        id === 'air_cutter' ||
        id === 'razor_wind' ||
        id === 'precipice_blades' ||
        id === 'spacial_rend' ||
        id === 'psycho_cut' ||
        id === 'tachyon_cutter'
      ) {
        return 'none';
      }
      return 'melee_rush';
    case 'specialty_throw_bomb':
      return 'none';
    case 'rapid_flurry':
      return damageClass === 'physical' ? 'melee_rush' : 'none';
    case 'sky_lightning_strike':
    case 'electric_arc_nova':
    case 'electric_web_field':
    case 'electric_ball_arc':
    case 'flame_pillar_ring':
    case 'volcanic_eruption':
    case 'thermal_supernova':
    case 'nuclear_explosion':
    case 'prism_starburst':
    case 'melody_wave':
    case 'abyssal_pulse':
    case 'blazing_orb_bomb':
    case 'artillery_cannon':
    case 'tri_element_beam':
    case 'star_volley':
    case 'bubble_stream':
    case 'seed_barrage':
    case 'astral_barrage':
    case 'gunk_boulder':
    case 'leaf_boomerang':
    case 'petal_storm':
    case 'pollen_burst':
    case 'acid_mist':
    case 'scald_steam':
    case 'elemental_heat_sweep':
    case 'fiery_orbit_dance':
    case 'landmine_trap_detonate':
    case 'gold_coin_rain':
    case 'sacred_flame':
    case 'fire_blast_kanji':
    case 'muddy_surge':
      return 'none';
    default:
      break;
  }

  if (id === 'fissure' || id === 'sand_tomb' || id === 'avalanche') {
    return 'none';
  }
  if (id === 'giga_impact' || id === 'electro_drift' || id === 'stoked_sparksurfer') {
    return 'dash_through';
  }
  if (id === 'close_combat' || id === 'behemoth_blade' || MELEE_CORE_IDS.has(id)) {
    return 'melee_rush';
  }
  if (damageClass === 'physical' && behavior === 'dash_strike') {
    return 'dash_through';
  }
  if (
    damageClass === 'physical' &&
    behavior !== 'homing_orb' &&
    behavior !== 'piercing_beam' &&
    behavior !== 'sky_strike' &&
    behavior !== 'meteor_drop' &&
    behavior !== 'quake_ring' &&
    behavior !== 'nova_ring' &&
    behavior !== 'splash_bomb' &&
    !hasWordToken(id, 'rock', 'stone', 'seed', 'shot', 'bomb', 'throw', 'slide', 'edge', 'icicle', 'shard', 'arrow', 'shackle', 'darts')
  ) {
    return 'melee_rush';
  }
  return 'none';
}

/**
 * Classifies the physical shockwave / knockback impulse a skill imparts onto nearby Pokémon, NPCs,
 * and physical orbs/particles (`PhysicalParticleField3D` + dynamic arena balls/pickups).
 */
export function resolveMoveImpactImpulse3D(input: MoveStyleInput): MoveImpactImpulseProfile3D {
  const id = (input.id ?? input.skillId ?? '').toLowerCase();
  const type: PokemonType18 = input.pokemonType ?? input.skillType ?? 'normal';
  const damageClass: SkillDamageClass = input.damageClass ?? (input.category === 'support' ? 'status' : 'special');
  const behavior: SkillBehavior3D | string = input.behavior ?? '';
  const rawPower = input.rawPower ?? (damageClass === 'status' ? 0 : 80);
  const pwrFactor = Math.max(0.55, Math.min(1.55, 0.52 + rawPower / 110));
  const prof = resolveMoveStyleProfile3D(input);

  // Status moves generally don't knock back actors, except weather & barrier gusts gently scattering small orbs!
  if (damageClass === 'status' || input.category === 'support') {
    if (prof.subStyle === 'status_weather' || id === 'whirlwind' || id === 'roar' || id === 'tailwind') {
      const pushActors = id === 'whirlwind' || id === 'roar';
      return {
        mode: pushActors ? 'directional_push' : 'radial_blast',
        strength: pushActors ? 11.5 : 4.2,
        lift: pushActors ? 3.2 : 1.8,
        radius: pushActors ? 9.5 : 8.0,
        affectsOrbs: true,
        affectsActors: pushActors,
      };
    }
    if (prof.subStyle === 'status_barrier') {
      const isMistLike =
        id === 'mist' ||
        id === 'haze' ||
        id === 'misty_terrain' ||
        id === 'smokescreen' ||
        id === 'aromatic_mist' ||
        id === 'sand_attack';
      const isDeflectWall =
        id === 'reflect' ||
        id === 'reflect_screen' ||
        id === 'light_screen' ||
        id === 'wide_guard' ||
        id === 'quick_guard' ||
        id === 'mat_block' ||
        id === 'safeguard';
      if (isMistLike) {
        return {
          mode: 'radial_blast',
          strength: 2.2,
          lift: 0.9,
          radius: 4.5,
          affectsOrbs: true,
          affectsActors: false,
        };
      }
      return {
        mode: isDeflectWall ? 'directional_push' : 'radial_blast',
        strength: isDeflectWall ? 9.5 : 7.5,
        lift: isDeflectWall ? 2.2 : 1.8,
        radius: isDeflectWall ? 6.0 : 5.2,
        affectsOrbs: true,
        affectsActors: false,
      };
    }
    return { mode: 'none', strength: 0, lift: 0, radius: 0, affectsOrbs: false, affectsActors: false };
  }

  // Vortex / Suction / Telekinesis pull skills
  if (
    id === 'twister' ||
    id === 'whirlpool' ||
    id === 'fire_spin' ||
    id === 'sand_tomb' ||
    id === 'magma_storm' ||
    prof.subStyle === 'life_siphon'
  ) {
    return {
      mode: 'vortex_pull',
      strength: 8.5 * pwrFactor,
      lift: 3.6,
      radius: 8.8,
      affectsOrbs: true,
      affectsActors: id !== 'giga_drain' && id !== 'absorb',
    };
  }

  // Heavy radial explosions / supernovas / meteors / full-ring discharges
  if (
    prof.subStyle === 'nuclear_explosion' ||
    prof.subStyle === 'thermal_supernova' ||
    prof.subStyle === 'volcanic_eruption' ||
    prof.subStyle === 'landmine_trap_detonate' ||
    prof.subStyle === 'prism_starburst' ||
    prof.subStyle === 'v_emblem_dive' ||
    prof.subStyle === 'melody_wave' ||
    prof.subStyle === 'sky_lightning_strike' ||
    prof.subStyle === 'electric_arc_nova' ||
    id === 'draco_meteor' ||
    id === 'giga_impact' ||
    id === 'discharge' ||
    id === 'hyper_beam' ||
    id === 'boomburst' ||
    (behavior === 'nova_ring' && id !== 'surf' && id !== 'muddy_water' && id !== 'heat_wave' && prof.subStyle !== 'elemental_heat_sweep')
  ) {
    const isNuke = prof.subStyle === 'nuclear_explosion' || id === 'draco_meteor' || id === 'giga_impact';
    return {
      mode: 'radial_blast',
      strength: (isNuke ? 14.5 : 9.4) * pwrFactor,
      lift: (isNuke ? 7.8 : 4.6) * pwrFactor,
      radius: isNuke ? 11.5 : 7.8,
      affectsOrbs: true,
      affectsActors: true,
    };
  }

  // Tectonic quakes / heavy overhead slams / ground eruptions -> toss entities & orbs up and out!
  if (
    prof.subStyle === 'anvil_slam' ||
    prof.subStyle === 'seismic_stomp' ||
    prof.subStyle === 'timber_smash' ||
    prof.subStyle === 'flame_pillar_ring' ||
    id === 'earthquake' ||
    id === 'bulldoze' ||
    id === 'magnitude' ||
    id === 'fissure' ||
    id === 'earth_power' ||
    id === 'stone_edge' ||
    id === 'rock_slide' ||
    id === 'sky_uppercut' ||
    behavior === 'quake_ring' ||
    behavior === 'meteor_drop'
  ) {
    return {
      mode: 'quake_toss',
      strength: 8.8 * pwrFactor,
      lift: 6.8 * pwrFactor,
      radius: id === 'earthquake' ? 11.2 : 7.2,
      affectsOrbs: true,
      affectsActors: true,
    };
  }

  // Strong directional knockback: surf, hurricane, hydro pump, comet dash, melee strikes, throws, heat wave, whip/tail slams!
  if (
    prof.subStyle === 'comet_dash' ||
    prof.subStyle === 'speed_dash' ||
    prof.subStyle === 'drill_horn' ||
    prof.subStyle === 'flame_wheel_roll' ||
    prof.subStyle === 'elemental_fist_barrage' ||
    prof.subStyle === 'elemental_heat_sweep' ||
    prof.subStyle === 'blade_cleave' ||
    prof.subStyle === 'whip_lash' ||
    prof.subStyle === 'blazing_orb_bomb' ||
    prof.subStyle === 'gunk_boulder' ||
    prof.subStyle === 'artillery_cannon' ||
    prof.subStyle === 'muddy_surge' ||
    id === 'surf' ||
    id === 'hydro_pump' ||
    id === 'hurricane' ||
    id === 'gust' ||
    id === 'close_combat' ||
    id === 'dragon_tail' ||
    id === 'circle_throw' ||
    id === 'seismic_toss' ||
    id === 'behemoth_blade' ||
    id === 'flash_cannon' ||
    id === 'solar_beam' ||
    id === 'flamethrower' ||
    type === 'fighting' ||
    type === 'flying' ||
    type === 'water' ||
    damageClass === 'physical'
  ) {
    const isHugePush =
      id === 'surf' ||
      id === 'hurricane' ||
      id === 'hydro_pump' ||
      id === 'dragon_tail' ||
      id === 'circle_throw' ||
      id === 'close_combat' ||
      prof.subStyle === 'comet_dash' ||
      prof.subStyle === 'elemental_heat_sweep';
    return {
      mode: 'directional_push',
      strength: (isHugePush ? 11.6 : 7.4) * pwrFactor,
      lift: (isHugePush ? 4.4 : 2.6) * pwrFactor,
      radius: isHugePush ? 8.2 : 5.8,
      affectsOrbs: true,
      affectsActors: true,
    };
  }

  // Default elemental impact: crisp localized radial pop for orbs & nearby targets
  return {
    mode: 'radial_blast',
    strength: 5.4 * pwrFactor,
    lift: 2.2 * pwrFactor,
    radius: 5.2,
    affectsOrbs: true,
    affectsActors: rawPower >= 60,
  };
}

export interface SkillEntityLabelSetZh {
  noun: string;
  countLabel: string;
  densityLabel: string;
  sizeLabel: string;
}

/**
 * Resolves context-aware Chinese UI labels for per-skill 3D model entity tuning (Count / Density / Size)
 * so selecting `雪矛` shows `雪矛数量 / 雪矛密度 / 雪矛大小`, selecting `流星群` shows `陨石数量 / 陨石密度 / 陨石大小`, etc.!
 */
export function resolveSkillEntityLabelsZh(input: MoveStyleInput): SkillEntityLabelSetZh {
  const id = (input.id ?? input.skillId ?? '').toLowerCase();
  const type: PokemonType18 = input.pokemonType ?? input.skillType ?? 'normal';
  const prof = resolveMoveStyleProfile3D(input);

  const make = (noun: string, countLabel = `${noun}数量`, densityLabel = `${noun}密度`, sizeLabel = `${noun}大小`): SkillEntityLabelSetZh => ({
    noun,
    countLabel,
    densityLabel,
    sizeLabel,
  });

  if (id === 'glacial_lance') return make('雪矛');
  if (id === 'draco_meteor' || id === 'meteor_beam' || id === 'meteor_assault') return make('陨石');
  if (id === 'avalanche') return make('雪崩冰岩', '冰岩数量', '滚落密度', '冰岩大小');
  if (id === 'rock_slide' || id === 'rock_wrecker' || id === 'rock_blast' || id === 'rock_throw' || id === 'smack_down') {
    return make('落岩', '落岩数量', '落岩密度', '落岩大小');
  }
  if (id === 'stone_edge' || id === 'rock_tomb' || id === 'splintered_stormshards' || id === 'precipice_blades') {
    return make('石刺');
  }
  if (id === 'stealth_rock') return make('浮岩', '浮岩数量', '分布密度', '浮岩大小');
  if (id === 'spikes' || id === 'toxic_spikes') return make('菱刺', '菱刺数量', '分布密度', '菱刺大小');
  if (id === 'sticky_web' || id === 'spider_web') return make('蛛丝', '蛛丝数量', '蛛网密度', '蛛网大小');
  if (id === 'silk_trap') return make('丝茧', '丝肋数量', '网结密度', '丝茧大小');
  if (id === 'string_shot' || id === 'toxic_thread') {
    return make(id === 'toxic_thread' ? '毒丝' : '吐丝', '丝束数量', '缠绕密度', '丝束粗细');
  }
  if (prof.subStyle === 'spore_powder_cloud') {
    return make(id === 'cotton_spore' ? '棉孢' : id === 'sand_attack' ? '沙尘' : '孢子粉', '粉团数量', '飘散密度', '粉团大小');
  }
  if (prof.subStyle === 'spectral_wisp_curse') return make('鬼火', '鬼火数量', '环绕密度', '鬼火大小');
  if (prof.subStyle === 'acoustic_status_wave') return make('声波', '波环数量', '波动密度', '波环大小');
  if (prof.subStyle === 'gaze_intimidate_lock') {
    return make(id === 'spotlight' ? '光柱' : id === 'flash' ? '星芒' : '准星', '射线数量', '聚焦密度', '光效大小');
  }
  if (prof.subStyle === 'charm_heart_aura') return make('爱心', '爱心数量', '飘散密度', '爱心大小');
  if (prof.subStyle === 'gale_repel_gust') return make('风带', '风带数量', '气流密度', '风带粗细');
  if (prof.subStyle === 'liquid_tar_toxic_splash') {
    return make(id === 'octolock' ? '触手' : id === 'tar_shot' ? '沥青团' : id === 'soak' ? '水团' : '毒液泡');
  }
  if (prof.subStyle === 'electric_status_arc') return make('电磁环', '电环数量', '放电密度', '电环粗细');
  if (prof.subStyle === 'ground_hazard_traps') {
    return make(id === 'leech_seed' || id === 'worry_seed' ? '藤蔓' : id === 'stealth_rock' ? '浮岩' : '菱刺');
  }
  if (prof.subStyle === 'psychic_sleep_hypnosis') return make(id === 'yawn' ? '梦泡' : '催眠环');
  if (prof.subStyle === 'seal_taunt_disrupt') return make('封印纹', '纹刺数量', '分布密度', '封印大小');
  if (prof.subStyle === 'swap_trick_mimic') return make('戏法光球', '光球数量', '轨迹密度', '光球大小');
  if (prof.subStyle === 'phantom_clone_dash') return make('残影分身', '残影数量', '环绕密度', '残影大小');
  if (prof.subStyle === 'spatial_shrink_pulse') return make('坍缩光环', '光环数量', '收缩密度', '光环大小');
  if (prof.subStyle === 'decoy_substitute_pop') return make('替身玩偶', '烟团数量', '烟雾密度', '玩偶大小');
  if (prof.subStyle === 'armor_shell_fortify') {
    return make(id === 'cotton_guard' ? '棉絮团' : id === 'defend_order' ? '护卫蜂' : '甲壳片');
  }
  if (prof.subStyle === 'wind_speed_surge') return make(id === 'shift_gear' || id === 'gear_up' ? '齿轮' : '风带');
  if (prof.subStyle === 'elemental_dance_ritual') return make(id === 'swords_dance' ? '飞剑' : id === 'feather_dance' ? '雪羽' : '旋舞光带');
  if (prof.subStyle === 'martial_power_surge') return make(id === 'shell_smash' ? '壳片' : '斗气柱');
  if (prof.subStyle === 'celestial_meditation') return make(id === 'geomancy' ? '七彩光柱' : '星轨星辰');
  if (prof.subStyle === 'botanical_growth') return make('藤花', '藤花数量', '分布密度', '藤花大小');
  if (prof.subStyle === 'spatial_room_matrix') return make('超能晶格', '晶格数量', '力场密度', '晶格大小');
  if (prof.subStyle === 'warp_teleport') return make('跃迁光环', '光环数量', '跃迁密度', '光柱粗细');
  if (prof.subStyle === 'holo_transform') return make('全息像素', '像素数量', '扫描密度', '扫描大小');
  if (prof.subStyle === 'playful_celebrate') return make(id === 'splash' ? '水花' : id === 'happy_hour' ? '金币' : '彩带');
  if (prof.subStyle === 'aqua_heal_ring') return make(id === 'shore_up' ? '金沙' : '水愈滴');
  if (prof.subStyle === 'celestial_heal_beam') return make(id === 'moonlight' ? '月华光点' : '金辉光点');
  if (prof.subStyle === 'chime_heal_wave') return make(id === 'wish' || id === 'healing_wish' ? '流星环' : '铃音波环');
  if (prof.subStyle === 'sleep_rest_bubbles') return make(id === 'roost' ? '雪羽' : '梦泡泡');
  if (prof.subStyle === 'cellular_regen') return make(id === 'ingrain' ? '生机根须' : '再生光珠');
  if (id === 'icicle_spear' || id === 'icicle_crash' || id === 'ice_shard' || id === 'blizzard' || id === 'ice_beam' || id === 'sheer_cold' || id === 'mountain_gale') {
    return make(id === 'ice_shard' ? '冰砾' : '冰凌');
  }
  if (id === 'thousand_arrows' || id === 'sinister_arrow_raid' || id === 'pin_missile' || id === 'twineedle' || id === 'spike_cannon' || id === 'dragon_darts' || id === 'scale_shot' || id === 'water_shuriken' || id === 'spirit_shackle') {
    return make(id === 'sinister_arrow_raid' ? '暗影箭' : '飞箭', '飞箭数量', '齐射密度', '飞箭大小');
  }
  if (id === 'make_it_rain' || id === 'pay_day') return make('金币');
  if (id === 'swords_dance') return make('飞剑', '飞剑数量', '环绕密度', '飞剑大小');
  if (id === 'frenzy_plant') return make('荆棘藤蔓', '藤蔓数量', '藤蔓密度', '藤蔓粗细');
  if (id === 'psychic_nova' || id === 'psychic' || id === 'psyshock' || id === 'confusion') return make('念力浮岩', '浮岩数量', '环绕密度', '浮岩大小');
  if (id === 'sludge_wave') return make('毒泥泡', '毒泡数量', '分布密度', '毒泡大小');
  if (id === 'shadow_star' || id === 'shadow_ball') return make('幽魂鬼火', '鬼火数量', '分布密度', '鬼火大小');
  if (id === 'dark_pulse' || id === 'dark_ruin') return make('暗影裂斩', '裂斩数量', '斩击密度', '裂斩大小');
  if (id === 'moonblast') return make('月华光瓣', '光瓣数量', '星光密度', '光瓣大小');
  if (id === 'bug_buzz') return make('虫鸣声波', '虫群数量', '声波密度', '声波大小');
  if (id === 'earthquake' || id === 'fissure' || id === 'magnitude') return make('断层岩块', '岩块数量', '裂谷密度', '裂谷规模');
  if (id === 'flamethrower') return make('烈焰流', '火团数量', '火焰密度', '火柱粗细');
  if (id === 'hydro_pump' || id === 'surf' || id === 'muddy_water') return make('激流巨浪', '浪花数量', '水雾密度', '水浪规模');
  if (id === 'hurricane' || id === 'twister' || id === 'fire_spin' || id === 'magma_storm' || id === 'whirlpool' || id === 'sand_tomb') {
    return make('旋涡流', '风带数量', '旋涡密度', '旋涡大小');
  }
  if (id === 'flash_cannon' || id === 'solar_beam' || id === 'hyper_beam' || prof.subStyle === 'artillery_cannon') {
    return make('光束脉冲', '脉冲环数', '脉冲密度', '光束粗细');
  }
  if (id === 'electroweb' || id === 'electric_terrain') return make('电网电弧', '电弧数量', '电网密度', '电弧粗细');
  if (id === 'zap_cannon' || id === 'electro_ball' || id === 'fusion_bolt') return make('电球', '电弧数量', '放电密度', '电球大小');
  if (type === 'electric' || prof.subStyle === 'sky_lightning_strike' || prof.subStyle === 'electric_arc_nova') {
    return make('闪电电弧', '电弧与分叉数', '电弧密度', '电弧粗细');
  }
  if (prof.subStyle === 'anvil_slam' || prof.subStyle === 'timber_smash') {
    return make(id === 'bone_club' || id === 'shadow_bone' ? '骨棒' : '重锤');
  }
  if (prof.subStyle === 'blade_cleave' || prof.subStyle === 'x_scissor_cleave' || id === 'behemoth_blade') {
    return make('斩刃', '斩刃数量', '斩击密度', '斩刃大小');
  }
  if (prof.subStyle === 'martial_kick_arc') return make('蹴击弧光', '踢击波数', '气浪密度', '弧光大小');
  if (prof.subStyle === 'claw_rake_slash') return make('利爪痕', '爪痕数量', '撕裂密度', '爪痕大小');
  if (prof.subStyle === 'wing_gust_cleave') return make('翼羽', '羽片数量', '风压密度', '翼刃大小');
  if (prof.subStyle === 'specialty_throw_bomb') {
    return make(id === 'salt_cure' ? '盐晶块' : id === 'egg_bomb' ? '蛋壳片' : id === 'octazooka' ? '墨水弹' : id === 'anchor_shot' ? '铁锚' : '投掷体');
  }
  if (prof.subStyle === 'energy_orb_sphere') return make(id === 'snipe_shot' ? '水针弹' : '气功球');
  if (prof.subStyle === 'tail_sweep_slam') return make('重尾弧', '尾浪层数', '挥击密度', '尾弧大小');
  if (prof.subStyle === 'spectral_tongue_lick') return make('灵舌', '电芒数量', '扫掠密度', '灵舌大小');
  if (prof.subStyle === 'karate_palm_chop') return make(id === 'brick_break' ? '碎瓦片' : '掌劲环');
  if (prof.subStyle === 'counter_parry_burst') return make('反击波', '波环数量', '蓄能密度', '反击大小');
  if (prof.subStyle === 'aerial_dive_plunge') return make('俯冲尾流', '尾流条数', '俯冲密度', '冲击规模');
  if (prof.subStyle === 'aquatic_surge_dash') return make('破浪水花', '浪花数量', '水幕密度', '水浪大小');
  if (prof.subStyle === 'martial_throw_slam') return make('投摔气浪', '气浪环数', '砸地密度', '冲击规模');
  if (prof.subStyle === 'flame_pillar_ring' || prof.subStyle === 'volcanic_eruption') {
    return make(type === 'fire' ? '火柱' : type === 'water' ? '水柱' : type === 'rock' ? '岩柱' : '能量柱');
  }
  if (id === 'diamond_storm') return make('钻石');
  if (prof.subStyle === 'petal_storm') return make(id === 'bleakwind_storm' ? '枯叶' : type === 'ice' ? '雪片' : '花瓣');
  if (prof.subStyle === 'leaf_boomerang') return make(id === 'bonemerang' ? '骨镖' : '飞叶');
  if (prof.subStyle === 'bubble_stream') return make('泡沫');
  if (prof.subStyle === 'seed_barrage') return make('种子');
  if (prof.subStyle === 'gunk_boulder' || prof.subStyle === 'blazing_orb_bomb') {
    return make(id.includes('mud') ? '泥团' : type === 'poison' ? '毒团' : '爆弹');
  }
  if (id === 'mist' || id === 'haze' || id === 'misty_terrain' || id === 'smokescreen' || id === 'aromatic_mist' || id === 'sand_attack') {
    return make(id === 'smokescreen' ? '烟雾' : id === 'sand_attack' ? '沙尘' : '雾团', '雾团数量', '雾气密度', '雾团大小');
  }
  if (id === 'cotton_guard') return make('棉絮团', '棉絮数量', '环绕密度', '棉絮大小');
  if (id === 'grassy_terrain') return make('青草叶', '草叶数量', '场地密度', '草叶大小');
  if (id === 'psychic_terrain' || id === 'trick_room' || id === 'wonder_room' || id === 'magic_room' || id === 'gravity') {
    return make('超能晶格', '晶格数量', '力场密度', '晶格大小');
  }
  if (id === 'aurora_veil') {
    return make('极光幕', '极光幕数', '幕布密度', '幕布大小');
  }
  if (prof.subStyle === 'status_barrier') {
    if (id === 'reflect' || id === 'reflect_screen') {
      return make('镜壁', '镜壁片数', '排列密度', '镜壁大小');
    }
    const isWall =
      id === 'light_screen' ||
      id === 'wide_guard' ||
      id === 'quick_guard' ||
      id === 'mat_block' ||
      id === 'safeguard';
    return make(isWall ? '光墙' : '六棱晶盾', isWall ? '光墙片数' : '盾面数量', '排列密度', isWall ? '光墙大小' : '盾面大小');
  }
  if (prof.subStyle === 'life_siphon') {
    return make('吸取光珠', '光珠数量', '吸取密度', '光珠大小');
  }
  if (prof.subStyle === 'fiery_orbit_dance') {
    return make('环绕光羽', '光羽数量', '旋舞密度', '光羽大小');
  }
  if (id === 'giga_impact') return make('冲击波', '气浪环数', '冲击密度', '冲击波大小');
  if (id === 'freeze_shock') return make('雷冰电弧', '电弧数量', '放电密度', '电弧粗细');
  if (prof.subStyle === 'seismic_stomp') return make('震地碎岩', '碎岩数量', '分布密度', '碎岩大小');
  if (prof.subStyle === 'acid_mist' || prof.subStyle === 'scald_steam') return make('烟雾团', '烟团数量', '烟雾密度', '烟团大小');
  if (prof.subStyle === 'elemental_fist_barrage' || prof.subStyle === 'rapid_flurry' || id === 'close_combat') {
    return make('拳影', '连击数量', '连击密度', '拳影大小');
  }
  return make('技能实体', '实体数量', '分布密度', '实体大小');
}
