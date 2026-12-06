import type { PokemonElement, SpeciesId } from '../types/pet';
import { SPECIES_CATALOG } from './catalog';
import { EXPANSION_BIOME_POOLS } from './catalog/speciesExpansion';
import { NATIONAL_DEX_BIOME_POOLS } from './catalog/speciesNationalDex';
import {
  AILMENT_ORDER,
  BEHAVIOR_ORDER,
  NATIONAL_MOVE_TUPLES,
  POKEMON_TYPE_18_META,
  TYPE_ID_ORDER,
  type PokemonType18,
  type SkillAilmentKind,
  type SkillBehavior3D,
  type SkillDamageClass,
} from './nationalMovesCatalog';
import { getOfficialMoveIdsForDexNo } from './nationalMoveLearnsets';
export { POKEMON_TYPE_18_META, TYPE_ID_ORDER };
export type { PokemonType18, SkillAilmentKind, SkillBehavior3D, SkillDamageClass };
import { getActiveGeoTerrainOrigin, sampleGeoTerrainHeight3D, subscribeGeoDemLoaded } from './geoTerrain3D';
import {
  HIGHWAY_ROAD_WIDTH_3D,
  getNearestGeoHighwayDist3D,
  getNearestGeoHighwayProjection3D,
} from '../utils/interCityHighwayGraph';
import { generateTownLayout, isOnShanghaiBridgeLocal, type TownStreetSeg } from '../utils/townStreetGen';
import type { BiomeId } from './worldTextures3D';
import { roadSurfaceY, ROAD_WALK_CLEARANCE } from '../world3d/roadKitSurface';
import { renderedTerrainHeight } from '../world3d/renderedTerrain3D';
import { roadSidewalkOuterHalfWidth } from '../world3d/roadKitDimensions';
import { sampleActiveTunnelWalkableHeight3D } from '../world3d/terrainTunnelCarve3D';
import { gradeFoundationHeight, planBuildingFoundation, type FoundationPlan } from '../world3d/buildingFoundation3D';
import { buildUrbanRegion, isUrbanWildTreeExcluded, urbanGroundWeight, type UrbanRegion } from '../world3d/urbanGround3D';
import {
  generateRogueWorldMap,
  getActiveRogueWorldMap3D,
  sampleRogueHeight3D,
  setActiveRogueWorldMap3D,
} from '../world3d/rogueWorldGen3D';
import { sampleActiveTerrainCraterOffset3D } from '../world3d/worldDestructionState3D';
import { sampleActiveWalkableSnowOffset3D } from '../world3d/worldSurfaceAccumulation3D';

export type SurvivorSkillId = string;

export type SurvivorSkillCategory = 'attack' | 'support';

export interface SurvivorSkillMeta {
  id: SurvivorSkillId;
  moveNo: number;
  name: string;
  element: PokemonElement;
  pokemonType: PokemonType18;
  typeLabel: string;
  damageClass: SkillDamageClass;
  category: SurvivorSkillCategory;
  behavior: SkillBehavior3D;
  tag: string;
  desc: string;
  color: string;
  hex: number;
  sprite: string;
  baseCd: number;
  powerMult: number;
  rawPower: number;
  accuracy: number;
  pp: number;
  priority: number;
  generation: number;
  ailment?: SkillAilmentKind;
  ailmentChance?: number;
  drainPct?: number;
  healPct?: number;
  critBonus?: number;
  hitCount?: number;
}

type HandcraftedSkillOverride = {
  id: string;
  name: string;
  element: PokemonElement;
  category: SurvivorSkillCategory;
  tag: string;
  desc: string;
  color: string;
  hex: number;
  sprite: string;
  baseCd: number;
  powerMult: number;
};

const HANDCRAFTED_SKILL_OVERRIDES: Record<string, HandcraftedSkillOverride> = {
  thunderbolt: {
    id: 'thunderbolt',
    name: '十万伏特',
    element: 'electric',
    category: 'attack',
    tag: '落雷',
    desc: '召唤天降金色落雷精准轰击目标',
    color: '#f5b700',
    hex: 0xffe066,
    sprite: '/sprites/skills/thunderbolt.png',
    baseCd: 1.55,
    powerMult: 1.32,
  },
  fireball: {
    id: 'fireball',
    name: '追踪火球',
    element: 'fire',
    category: 'attack',
    tag: '追踪',
    desc: '齐射高速穿透火球轰击敌群',
    color: '#ff5924',
    hex: 0xff5924,
    sprite: '/sprites/skills/fireball.png',
    baseCd: 1.0,
    powerMult: 1.05,
  },
  razor_leaf: {
    id: 'razor_leaf',
    name: '飞叶护盾',
    element: 'grass',
    category: 'attack',
    tag: '环绕',
    desc: '生成 3D 旋转飞叶刀阵护体切割近敌',
    color: '#40c057',
    hex: 0x40c057,
    sprite: '/sprites/skills/razor_leaf.png',
    baseCd: 1.4,
    powerMult: 0.85,
  },
  water_pulse: {
    id: 'water_pulse',
    name: '水之波动',
    element: 'water',
    category: 'attack',
    tag: '击退',
    desc: '释放 360° 蓝色冲击水环清场并击退敌人',
    color: '#339af0',
    hex: 0x4dabf7,
    sprite: '/sprites/skills/water_pulse.png',
    baseCd: 2.05,
    powerMult: 1.0,
  },
  shadow_star: {
    id: 'shadow_star',
    name: '暗影星芒',
    element: 'ghost',
    category: 'attack',
    tag: '散射',
    desc: '向四周发射多向穿透幽灵星弹幕',
    color: '#ae3ec9',
    hex: 0xda77f2,
    sprite: '/sprites/skills/shadow_star.png',
    baseCd: 1.45,
    powerMult: 0.82,
  },
  dragon_pulse: {
    id: 'dragon_pulse',
    name: '龙之脉冲',
    element: 'dragon',
    category: 'attack',
    tag: '重炮',
    desc: '发射巨型穿透龙息弹重创 Boss 与训练师',
    color: '#5c7cfa',
    hex: 0x5c7cfa,
    sprite: '/sprites/skills/dragon_pulse.png',
    baseCd: 1.65,
    powerMult: 1.48,
  },
  swift_volley: {
    id: 'swift_volley',
    name: '电光连射',
    element: 'normal',
    category: 'attack',
    tag: '速射',
    desc: '极速冷却双发星弹持续压制火力',
    color: '#ff922b',
    hex: 0xffa94d,
    sprite: '/sprites/skills/swift_volley.png',
    baseCd: 0.68,
    powerMult: 0.72,
  },
  heal_bell: {
    id: 'heal_bell',
    name: '治愈铃声',
    element: 'fairy',
    category: 'support',
    tag: '治愈',
    desc: '周期回复主角与全队随从生命，缩短倒地休整并震退近敌',
    color: '#20c997',
    hex: 0x63e6be,
    sprite: '/sprites/skills/heal_bell.png',
    baseCd: 6.8,
    powerMult: 0.65,
  },
  ice_beam: {
    id: 'ice_beam',
    name: '急冻光线',
    element: 'water',
    category: 'attack',
    tag: '冰霜',
    desc: '发射极寒贯穿冰晶射线重创直线敌群并减速',
    color: '#15aabf',
    hex: 0x74c0fc,
    sprite: '/sprites/skills/ice_beam.png',
    baseCd: 1.5,
    powerMult: 1.28,
  },
  aura_sphere: {
    id: 'aura_sphere',
    name: '波导功夫弹',
    element: 'normal',
    category: 'attack',
    tag: '格斗',
    desc: '凝聚气功波导弹必中强敌并引发震荡气浪',
    color: '#228be6',
    hex: 0x4dabf7,
    sprite: '/sprites/skills/aura_sphere.png',
    baseCd: 1.32,
    powerMult: 1.38,
  },
  sacred_fire: {
    id: 'sacred_fire',
    name: '神圣之火',
    element: 'fire',
    category: 'attack',
    tag: '圣焰',
    desc: '召唤七彩圣焰天降轰击目标引发范围灼烧',
    color: '#e03131',
    hex: 0xff6b6b,
    sprite: '/sprites/skills/sacred_fire.png',
    baseCd: 1.85,
    powerMult: 1.56,
  },
  earthquake: {
    id: 'earthquake',
    name: '大地岩震',
    element: 'normal',
    category: 'attack',
    tag: '震击',
    desc: '重踏大地掀起 360° 岩石冲击波击退四周敌人',
    color: '#d97724',
    hex: 0xf08c00,
    sprite: '/sprites/skills/earthquake.png',
    baseCd: 2.15,
    powerMult: 1.35,
  },
  psychic_nova: {
    id: 'psychic_nova',
    name: '精神强念',
    element: 'psychic',
    category: 'attack',
    tag: '超能',
    desc: '释放多道粉色念力脉冲穿透敌阵打击高危目标',
    color: '#e64980',
    hex: 0xf783ac,
    sprite: '/sprites/skills/psychic_nova.png',
    baseCd: 1.6,
    powerMult: 1.24,
  },
  moonblast: {
    id: 'moonblast',
    name: '月亮之力',
    element: 'fairy',
    category: 'attack',
    tag: '妖精',
    desc: '召唤月华星辰爆弹重创强敌并微幅回复体力',
    color: '#cc5de8',
    hex: 0xe599f7,
    sprite: '/sprites/skills/moonblast.png',
    baseCd: 1.55,
    powerMult: 1.26,
  },
  dark_ruin: {
    id: 'dark_ruin',
    name: '灾厄暗斩',
    element: 'ghost',
    category: 'attack',
    tag: '恶系',
    desc: '扇形挥出三道穿透暗黑裂空斩撕裂前排敌群',
    color: '#495057',
    hex: 0x862e9c,
    sprite: '/sprites/skills/dark_ruin.png',
    baseCd: 1.68,
    powerMult: 1.44,
  },
  solar_beam: {
    id: 'solar_beam',
    name: '日光束',
    element: 'grass',
    category: 'attack',
    tag: '蓄能',
    desc: '汇聚耀眼翠绿太阳光柱直线贯通全场超高爆发',
    color: '#2f9e44',
    hex: 0x8ce99a,
    sprite: '/sprites/skills/solar_beam.png',
    baseCd: 1.92,
    powerMult: 1.52,
  },
  flamethrower: {
    id: 'flamethrower',
    name: '喷射火焰',
    element: 'fire',
    category: 'attack',
    tag: '烈焰',
    desc: '朝前方扇形倾泻多道灼热火焰柱并附带范围爆燃',
    color: '#fd7e14',
    hex: 0xff6b2b,
    sprite: '/sprites/skills/flamethrower.png',
    baseCd: 1.55,
    powerMult: 1.18,
  },
  hydro_pump: {
    id: 'hydro_pump',
    name: '水炮',
    element: 'water',
    category: 'attack',
    tag: '激流',
    desc: '高压喷射超强贯穿水柱，穿透 6 名敌人并强力击退',
    color: '#1c7ed6',
    hex: 0x339af0,
    sprite: '/sprites/skills/hydro_pump.png',
    baseCd: 1.88,
    powerMult: 1.46,
  },
  blizzard: {
    id: 'blizzard',
    name: '暴风雪',
    element: 'water',
    category: 'attack',
    tag: '冰封',
    desc: '席卷 360° 极寒暴雪重创周围敌群并冰冻减速 3.2 秒',
    color: '#3bc9db',
    hex: 0x99e9f2,
    sprite: '/sprites/skills/blizzard.png',
    baseCd: 2.35,
    powerMult: 1.32,
  },
  iron_defense: {
    id: 'iron_defense',
    name: '铁壁护盾',
    element: 'normal',
    category: 'support',
    tag: '铁壁',
    desc: '肉盾招牌技！开启 4.2 秒铁壁减伤、回复 12% 生命并嘲讽震退周围敌人',
    color: '#4dabf7',
    hex: 0x74c0fc,
    sprite: '/sprites/skills/iron_defense.png',
    baseCd: 5.2,
    powerMult: 0.92,
  },
  giga_drain: {
    id: 'giga_drain',
    name: '终极吸取',
    element: 'grass',
    category: 'attack',
    tag: '吸血',
    desc: '射出翠绿吸取光球，将 28% 伤害转化为自身与主角的生命回复',
    color: '#37b24d',
    hex: 0x69db7c,
    sprite: '/sprites/skills/giga_drain.png',
    baseCd: 1.75,
    powerMult: 1.12,
  },
  draco_meteor: {
    id: 'draco_meteor',
    name: '流星群',
    element: 'dragon',
    category: 'attack',
    tag: '天降',
    desc: '召唤多颗炽热天外流星轰炸敌阵，引发大范围陨石冲击波',
    color: '#4263eb',
    hex: 0x748ffc,
    sprite: '/sprites/skills/draco_meteor.png',
    baseCd: 2.45,
    powerMult: 1.62,
  },
  sludge_bomb: {
    id: 'sludge_bomb',
    name: '污泥炸弹',
    element: 'grass',
    category: 'attack',
    tag: '剧毒',
    desc: '投掷剧毒污泥爆弹溅射范围敌人，附加 4 秒剧毒持续掉血与减速',
    color: '#9c36b5',
    hex: 0xda77f2,
    sprite: '/sprites/skills/sludge_bomb.png',
    baseCd: 1.72,
    powerMult: 1.15,
  },
  stone_edge: {
    id: 'stone_edge',
    name: '尖石攻击',
    element: 'normal',
    category: 'attack',
    tag: '暴击',
    desc: '从敌人脚下突刺锋利岩柱，拥有 45% 高暴击率与强力击退',
    color: '#b07d3b',
    hex: 0xd9a05b,
    sprite: '/sprites/skills/stone_edge.png',
    baseCd: 1.78,
    powerMult: 1.38,
  },
  flash_cannon: {
    id: 'flash_cannon',
    name: '加农光炮',
    element: 'normal',
    category: 'attack',
    tag: '贯通',
    desc: '凝聚银白钢系光能发射高速贯穿炮，连穿 7 名直线敌人',
    color: '#868e96',
    hex: 0xdee2e6,
    sprite: '/sprites/skills/flash_cannon.png',
    baseCd: 1.62,
    powerMult: 1.34,
  },
  brave_bird: {
    id: 'brave_bird',
    name: '勇鸟猛攻',
    element: 'normal',
    category: 'attack',
    tag: '突袭',
    desc: '化作苍穹烈风高速贯穿敌群并在命中点掀起范围气浪击退',
    color: '#1098ad',
    hex: 0x66d9e8,
    sprite: '/sprites/skills/brave_bird.png',
    baseCd: 1.58,
    powerMult: 1.42,
  },
  dazzling_gleam: {
    id: 'dazzling_gleam',
    name: '魔法闪耀',
    element: 'fairy',
    category: 'attack',
    tag: '闪耀',
    desc: '绽放 360° 粉金魔法强光击退全场敌人，并轻柔恢复附近队友体力',
    color: '#f06595',
    hex: 0xffdeeb,
    sprite: '/sprites/skills/dazzling_gleam.png',
    baseCd: 2.15,
    powerMult: 1.16,
  },
  volt_tackle: {
    id: 'volt_tackle',
    name: '伏特攻击',
    element: 'electric',
    category: 'attack',
    tag: '雷冲',
    desc: '全身缠绕高压雷电连锁轰击多体目标，并爆发近身电磁震荡环',
    color: '#fab005',
    hex: 0xffec99,
    sprite: '/sprites/skills/volt_tackle.png',
    baseCd: 1.95,
    powerMult: 1.48,
  },
  close_combat: {
    id: 'close_combat',
    name: '近身战',
    element: 'normal',
    category: 'attack',
    tag: '连打',
    desc: '对近距离目标轰出三连炽烈格斗重击，附带高额击退打断',
    color: '#c92a2a',
    hex: 0xff8787,
    sprite: '/sprites/skills/close_combat.png',
    baseCd: 1.48,
    powerMult: 1.44,
  },
  bug_buzz: {
    id: 'bug_buzz',
    name: '虫鸣',
    element: 'grass',
    category: 'attack',
    tag: '声波',
    desc: '振翅释放双重翠绿共鸣音波环，穿透并震退减速周围敌群',
    color: '#74b816',
    hex: 0xa9e34b,
    sprite: '/sprites/skills/bug_buzz.png',
    baseCd: 1.82,
    powerMult: 1.18,
  },
  hyper_beam: {
    id: 'hyper_beam',
    name: '破坏光线',
    element: 'normal',
    category: 'attack',
    tag: '终极',
    desc: '蓄能轰出毁天灭地的巨型金色破坏光束，贯穿 8 敌并引发爆炸',
    color: '#e8590c',
    hex: 0xffa94d,
    sprite: '/sprites/skills/hyper_beam.png',
    baseCd: 2.35,
    powerMult: 1.72,
  },
  protect_barrier: {
    id: 'protect_barrier',
    name: '守住光墙',
    element: 'psychic',
    category: 'support',
    tag: '护墙',
    desc: '张开绝对守护光墙，瞬间清除 6m 内敌方弹幕、保护全队并回复伤员',
    color: '#20c997',
    hex: 0x96f2d7,
    sprite: '/sprites/skills/protect_barrier.png',
    baseCd: 5.8,
    powerMult: 0.78,
  },
  // === 12 Iconic Pokémon Status / Buff / Debuff / Field Support Skills ===
  thunder_wave: {
    id: 'thunder_wave',
    name: '电磁波',
    element: 'electric',
    category: 'support',
    tag: '麻痹',
    desc: '释放高压电磁脉冲麻痹 8m 内敌群 3.6 秒，移速大降 70% 并延迟其施法',
    color: '#fcc419',
    hex: 0xffe066,
    sprite: '/sprites/skills/thunder_wave.png',
    baseCd: 4.4,
    powerMult: 0,
  },
  tailwind: {
    id: 'tailwind',
    name: '顺风',
    element: 'normal',
    category: 'support',
    tag: '加速',
    desc: '刮起 5.5 秒全队疾风顺风，主角与随从移速 +35%，全队招式冷却加快 22%',
    color: '#15aabf',
    hex: 0x66d9e8,
    sprite: '/sprites/skills/tailwind.png',
    baseCd: 7.2,
    powerMult: 0,
  },
  swords_dance: {
    id: 'swords_dance',
    name: '剑舞',
    element: 'normal',
    category: 'support',
    tag: '增攻',
    desc: '激昂起舞鼓舞士气 5.8 秒，全队攻击力 +35% 且暴击率提升 25%',
    color: '#e03131',
    hex: 0xff8787,
    sprite: '/sprites/skills/swords_dance.png',
    baseCd: 7.5,
    powerMult: 0,
  },
  calm_mind: {
    id: 'calm_mind',
    name: '冥想',
    element: 'psychic',
    category: 'support',
    tag: '冥想',
    desc: '凝神展开念力冥想 6 秒，全队威力 +24%、冷却加快 18% 且受击减伤 18%',
    color: '#ae3ec9',
    hex: 0xda77f2,
    sprite: '/sprites/skills/calm_mind.png',
    baseCd: 7.2,
    powerMult: 0,
  },
  will_o_wisp: {
    id: 'will_o_wisp',
    name: '鬼火',
    element: 'fire',
    category: 'support',
    tag: '灼伤',
    desc: '射出三团幽蓝鬼火灼烧高危敌人 5 秒，持续烧伤掉血并降低敌方攻击力 40%',
    color: '#f76707',
    hex: 0xff922b,
    sprite: '/sprites/skills/will_o_wisp.png',
    baseCd: 4.6,
    powerMult: 0.45,
  },
  synthesis: {
    id: 'synthesis',
    name: '光合作用',
    element: 'grass',
    category: 'support',
    tag: '回血',
    desc: '汲取阳光回复主角与全队生命并开启 5 秒持续再生，晴天白天回复量 ×1.4',
    color: '#2f9e44',
    hex: 0x8ce99a,
    sprite: '/sprites/skills/synthesis.png',
    baseCd: 6.4,
    powerMult: 0,
  },
  aqua_ring: {
    id: 'aqua_ring',
    name: '水流环',
    element: 'water',
    category: 'support',
    tag: '水环',
    desc: '以碧蓝水环守护全队 6 秒，持续回复生命、提供护盾减伤并轻推近敌',
    color: '#1c7ed6',
    hex: 0x74c0fc,
    sprite: '/sprites/skills/aqua_ring.png',
    baseCd: 6.6,
    powerMult: 0,
  },
  reflect_screen: {
    id: 'reflect_screen',
    name: '反射壁',
    element: 'psychic',
    category: 'support',
    tag: '减伤',
    desc: '构筑 6.5 秒光之反射壁垒，令主角与全体随从受到的所有伤害大幅降低 35%',
    color: '#4c6ef5',
    hex: 0x91a7ff,
    sprite: '/sprites/skills/reflect_screen.png',
    baseCd: 7.6,
    powerMult: 0,
  },
  sleep_powder: {
    id: 'sleep_powder',
    name: '催眠粉',
    element: 'grass',
    category: 'support',
    tag: '催眠',
    desc: '朝敌群播撒大片催眠孢子粉，令范围内普通敌人沉睡 3.2 秒停止移动与攻击',
    color: '#5c940d',
    hex: 0xc0eb75,
    sprite: '/sprites/skills/sleep_powder.png',
    baseCd: 5.4,
    powerMult: 0,
  },
  helping_hand: {
    id: 'helping_hand',
    name: '帮助',
    element: 'normal',
    category: 'support',
    tag: '鼓舞',
    desc: '击掌鼓舞全队！立即缩短队友 50% 剩余冷却、4.2 秒伤害 +28% 并加速倒地复活',
    color: '#f06595',
    hex: 0xffdeeb,
    sprite: '/sprites/skills/helping_hand.png',
    baseCd: 5.8,
    powerMult: 0,
  },
  dragon_dance: {
    id: 'dragon_dance',
    name: '龙之舞',
    element: 'dragon',
    category: 'support',
    tag: '龙舞',
    desc: '起舞激发龙脉之力 5.2 秒，同时提升全队攻击 +32%、移速 +35% 并震退近敌',
    color: '#5f3dc4',
    hex: 0xb197fc,
    sprite: '/sprites/skills/dragon_dance.png',
    baseCd: 7.0,
    powerMult: 0,
  },
  follow_me: {
    id: 'follow_me',
    name: '看我嘛',
    element: 'fairy',
    category: 'support',
    tag: '援护',
    desc: '吸引 12m 内全部敌人火力锁定自己 4.5 秒，同时获得强力护盾并回复 16% 血量',
    color: '#d6336c',
    hex: 0xfaa2c1,
    sprite: '/sprites/skills/follow_me.png',
    baseCd: 5.5,
    powerMult: 0,
  },
};

export const HANDCRAFTED_SKILL_IDS = new Set<string>(Object.keys(HANDCRAFTED_SKILL_OVERRIDES));

const CLS_TO_DAMAGE_CLASS: Record<1 | 2 | 3, SkillDamageClass> = {
  1: 'status',
  2: 'physical',
  3: 'special',
};

const SKILL_ICON_FAMILIES = {
  fist: new Set<PokemonType18>(['fire', 'ice', 'electric', 'steel', 'normal', 'ghost', 'poison', 'grass', 'fighting', 'dark', 'dragon', 'rock', 'ground']),
  kick: new Set<PokemonType18>(['fighting', 'fire', 'normal', 'electric', 'dark', 'grass', 'ice', 'steel', 'dragon']),
  claw: new Set<PokemonType18>(['dragon', 'ghost', 'normal', 'steel', 'ground', 'ice', 'poison', 'fire', 'dark', 'bug', 'fighting', 'electric']),
  blade: new Set<PokemonType18>(['grass', 'steel', 'psychic', 'flying', 'fighting', 'bug', 'water', 'fire', 'dark', 'normal', 'electric', 'ghost', 'ice', 'dragon']),
  fang: new Set<PokemonType18>(['dark', 'fire', 'ice', 'electric', 'poison', 'psychic', 'dragon', 'normal', 'bug']),
  beam: new Set<PokemonType18>(['normal', 'electric', 'psychic', 'water', 'dragon', 'bug', 'ghost', 'dark', 'fairy', 'poison', 'fire', 'ice', 'grass', 'steel', 'rock', 'fighting']),
  orb: new Set<PokemonType18>(['electric', 'grass', 'fire', 'water', 'psychic', 'ghost', 'dark', 'fairy', 'steel', 'normal', 'ice', 'rock', 'ground', 'bug', 'fighting', 'poison', 'dragon', 'flying']),
  wave: new Set<PokemonType18>(['water', 'electric', 'fire', 'psychic', 'dark', 'dragon', 'ghost', 'poison', 'ground', 'normal', 'fairy', 'steel', 'ice', 'grass']),
  vortex: new Set<PokemonType18>(['flying', 'fire', 'water', 'ground', 'psychic', 'ghost', 'dark', 'bug', 'grass', 'electric', 'fighting', 'dragon']),
  shield: new Set<PokemonType18>(['psychic', 'ice', 'water', 'grass', 'fire', 'rock', 'normal', 'fairy', 'dragon', 'dark', 'electric', 'fighting', 'steel']),
  wing: new Set<PokemonType18>(['flying', 'steel', 'dragon', 'bug', 'fire', 'fairy', 'dark']),
  pillar: new Set<PokemonType18>(['ice', 'steel', 'poison', 'grass', 'dark', 'electric', 'fire', 'water', 'rock']),
  drop: new Set<PokemonType18>(['water', 'poison', 'ground', 'fire', 'ice']),
  star: new Set<PokemonType18>(['fire', 'normal', 'electric', 'rock', 'psychic', 'stellar', 'dragon', 'ice']),
  meteor: new Set<PokemonType18>(['fire', 'rock', 'steel', 'flying', 'psychic', 'ice']),
  buff: new Set<PokemonType18>(['fire', 'water', 'electric', 'grass', 'psychic', 'dragon', 'steel', 'normal', 'fighting', 'flying', 'fairy', 'dark', 'rock', 'bug', 'ghost', 'ice', 'poison', 'ground']),
  debuff: new Set<PokemonType18>(['dark', 'poison', 'ghost', 'psychic', 'normal', 'ground', 'ice', 'bug', 'fairy', 'steel', 'electric', 'fire', 'water', 'grass', 'fighting', 'flying', 'dragon', 'rock']),
  heal: new Set<PokemonType18>(['grass', 'fairy', 'water', 'normal', 'psychic']),
  crash: new Set<PokemonType18>(['normal', 'fire', 'electric', 'water', 'fighting', 'rock', 'steel', 'ground', 'dragon', 'dark', 'grass', 'ice', 'bug', 'flying']),
  terrain: new Set<PokemonType18>(['electric', 'grass', 'fairy', 'psychic', 'ground', 'ice']),
  aura: new Set<PokemonType18>(['fire', 'electric', 'water', 'grass', 'fighting', 'psychic', 'dragon', 'dark', 'ghost', 'fairy', 'steel', 'normal', 'ice', 'poison', 'flying', 'rock']),
  pulse: new Set<PokemonType18>(['dark', 'dragon', 'water', 'electric', 'psychic', 'fire', 'fairy', 'normal', 'ghost', 'bug', 'ice', 'steel', 'fighting', 'grass', 'poison', 'ground']),
  cross: new Set<PokemonType18>(['fighting', 'bug', 'dark', 'steel', 'fire', 'electric', 'grass', 'psychic', 'dragon', 'normal', 'poison', 'water', 'ghost', 'flying', 'ice', 'rock']),
  barrage: new Set<PokemonType18>(['ice', 'rock', 'fire', 'water', 'electric', 'grass', 'bug', 'fairy', 'dragon', 'normal', 'dark', 'psychic', 'steel', 'poison', 'flying', 'ground']),
  sigil: new Set<PokemonType18>(['psychic', 'ghost', 'dark', 'fairy', 'electric', 'fire', 'ice', 'poison', 'normal', 'dragon', 'grass', 'water', 'steel', 'fighting']),
};

function hashMoveId(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function pickFamilyIcon(
  family: keyof typeof SKILL_ICON_FAMILIES,
  pType: PokemonType18,
  fallbackIcon: string,
): string {
  if (SKILL_ICON_FAMILIES[family].has(pType)) {
    return `/sprites/skills/${family}_${pType}.png`;
  }
  return `/sprites/skills/${fallbackIcon}.png`;
}

/**
 * Picks deterministically from a semantically compatible pool of icons for the move's true type/role
 * so neighboring skills of the same Pokémon & element showcase crisp, diverse pixel silhouettes!
 */
function pickFromTypePool(
  id: string,
  pType: PokemonType18,
  families: ReadonlyArray<keyof typeof SKILL_ICON_FAMILIES>,
  extras: readonly string[] = [],
  fallback = 'orb_normal',
): string {
  const candidates: string[] = [];
  for (const fam of families) {
    if (SKILL_ICON_FAMILIES[fam].has(pType)) {
      candidates.push(`/sprites/skills/${fam}_${pType}.png`);
    }
  }
  for (const ex of extras) {
    const p = `/sprites/skills/${ex}.png`;
    if (!candidates.includes(p)) candidates.push(p);
  }
  if (candidates.length === 0) return `/sprites/skills/${fallback}.png`;
  return candidates[hashMoveId(id) % candidates.length];
}

/**
 * Resolves a crisp 32x32 hand-crafted pixel-art icon in /sprites/skills/ for ALL 865 National Dex moves
 * by matching iconic move identity, Chinese/English semantic cues, 18-type palette, and 3D behavior!
 */
function resolveSkillPixelSprite(
  id: string,
  name: string,
  pType: PokemonType18,
  behavior: SkillBehavior3D,
  damageClass: SkillDamageClass,
  ailment: SkillAilmentKind | undefined,
): string {
  // 1. Iconic bespoke-silhouette move icons (terrains, weather, electric/water/fire/psychic/combat signatures!)
  if (id === 'substitute' || /替身/.test(name)) return '/sprites/skills/substitute_doll.png';
  if (id === 'pay_day' || id === 'make_it_rain' || id === 'happy_hour' || /聚宝|淘金/.test(name)) {
    return '/sprites/skills/gold_coin.png';
  }
  if (/场地/.test(name)) {
    if (pType === 'electric' || /电气/.test(name)) return '/sprites/skills/terrain_electric.png';
    if (pType === 'grass' || /青草/.test(name)) return '/sprites/skills/terrain_grass.png';
    if (pType === 'fairy' || /薄雾/.test(name)) return '/sprites/skills/terrain_fairy.png';
    if (pType === 'psychic' || /精神/.test(name)) return '/sprites/skills/terrain_psychic.png';
    return pickFamilyIcon('terrain', pType, 'terrain_psychic');
  }
  if (/空间|重力/.test(name) || id === 'trick_room' || id === 'magic_room' || id === 'wonder_room') {
    return '/sprites/skills/trick_room.png';
  }
  if (id === 'sunny_day' || id === 'morning_sun' || /大晴天|晨光/.test(name)) return '/sprites/skills/weather_sun.png';
  if (id === 'rain_dance' || /求雨/.test(name)) return '/sprites/skills/weather_rain.png';
  if (id === 'hail' || id === 'snowscape' || id === 'powder_snow' || /冰雹|雪景|细雪/.test(name)) {
    return '/sprites/skills/weather_snow.png';
  }
  if (id === 'sandstorm' || /沙暴/.test(name)) return '/sprites/skills/vortex_ground.png';
  if (id === 'spikes' || id === 'toxic_spikes' || id === 'stealth_rock' || /撒菱|毒菱|隐形岩/.test(name)) {
    return '/sprites/skills/hazard_spikes.png';
  }
  if (/宝石|钻石/.test(name) || id === 'power_gem' || id === 'diamond_storm') return '/sprites/skills/power_gem.png';

  // Electric signature differentiation (eliminates repetitive thunderbolt/thunder_wave stacking!)
  if (id === 'stoked_sparksurfer' || /戏冲浪/.test(name)) return '/sprites/skills/spark_surf.png';
  if (id === 'magnet_rise' || id === 'magnetic_flux' || /磁铁|磁场|电磁飘浮/.test(name)) return '/sprites/skills/magnet_rise.png';
  if (id === 'charge' || id === 'parabolic_charge' || id === 'overdrive' || /^充电$|抛物面充电|破音/.test(name)) {
    return '/sprites/skills/battery_charge.png';
  }
  if (id === 'thunder' || id === 'wildbolt_storm' || /^打雷$|鸣雷风暴/.test(name)) return '/sprites/skills/thunder_cloud.png';
  if (id === '10_000_000_volt_thunderbolt' || /千万伏特/.test(name)) return '/sprites/skills/volt_crown.png';
  if (id === 'catastropika' || /皮卡皮卡必杀击/.test(name)) return '/sprites/skills/crash_electric.png';
  if (id === 'rising_voltage' || /电力上升/.test(name)) return '/sprites/skills/pillar_electric.png';
  if (id === 'wild_charge' || /疯狂伏特/.test(name)) return '/sprites/skills/cross_electric.png';
  if (id === 'volt_switch' || id === 'zippy_zap' || /伏特替换|电电加速/.test(name)) return '/sprites/skills/volt_switch.png';
  if (id === 'discharge' || /^放电$/.test(name)) return '/sprites/skills/volt_surge.png';
  if (id === 'shock_wave' || /电击波/.test(name)) return '/sprites/skills/pulse_electric.png';
  if (id === 'thunder_shock' || /^电击$/.test(name)) return '/sprites/skills/star_electric.png';
  if (id === 'nuzzle' || /蹭蹭脸颊/.test(name)) return '/sprites/skills/aura_electric.png';
  if (id === 'eerie_impulse' || /怪异电波/.test(name)) return '/sprites/skills/debuff_electric.png';

  // Water / Fire / Ice / Ground / Ghost / Psychic bespoke silhouettes
  if (id === 'surf' || id === 'muddy_water' || id === 'liquidation' || /^冲浪$|浊流|水流裂破|波荡/.test(name)) {
    return '/sprites/skills/surf_wave.png';
  }
  if (id === 'waterfall' || id === 'aqua_jet' || id === 'dive' || /攀瀑|水流喷射|潜水|瀑布/.test(name)) {
    return '/sprites/skills/waterfall_rush.png';
  }
  if (/泡沫|泡泡|水枪|冷水/.test(name)) return '/sprites/skills/bubble_cluster.png';
  if (/火焰轮|闪焰|蓄能焰袭|火之誓约/.test(name)) return '/sprites/skills/flame_wheel.png';
  if (/青焰|交错火焰|鬼火/.test(name) && pType === 'fire') {
    return /鬼火/.test(name) ? '/sprites/skills/will_o_wisp.png' : '/sprites/skills/blue_flare.png';
  }
  if (/喷火|熔岩|过热|爆炸烈焰|大爆炸|自爆/.test(name) && pType === 'fire') {
    return '/sprites/skills/eruption_volcano.png';
  }
  if (/火花|烧尽|魔法火焰|燃尽/.test(name)) return '/sprites/skills/ember_sparks.png';
  if (/冰锥|冰砾|冰柱|冷冻干燥|绝对零度|雪矛/.test(name)) return '/sprites/skills/icicle_spear.png';
  if (/挖洞|流沙|潜沙/.test(name)) return '/sprites/skills/dig_burrow.png';
  if (/地裂|断崖|大地之力|千箭|千波/.test(name)) return '/sprites/skills/fissure_crack.png';
  if (/暗影偷袭|潜灵|暗影之骨|惊吓|怨念/.test(name)) return '/sprites/skills/shadow_hand.png';
  if (/汤匙|瞬间移动|预知未来|交换场地/.test(name)) return '/sprites/skills/telekinesis_spoon.png';
  if (/精神强念|精神冲击|幻象|念力|催眠/.test(name) && pType === 'psychic') {
    return /催眠/.test(name) ? '/sprites/skills/rest_zzz.png' : '/sprites/skills/psychic_spiral.png';
  }
  if (/睡觉|怠惰|哈欠|懒惰/.test(name)) return '/sprites/skills/rest_zzz.png';
  if (/祈愿|自我再生|生蛋|偷懒|月光|光合/.test(name)) {
    return /月光/.test(name) ? '/sprites/skills/moonblast.png' : '/sprites/skills/wish_star.png';
  }
  if (/模仿|变身|戏法|互换|扮演|镜面|反射/.test(name) && !/反射壁/.test(name)) {
    return hashMoveId(id) % 2 === 0 ? '/sprites/skills/copy_mirror.png' : pickFamilyIcon('sigil', pType, 'copy_mirror');
  }
  if (/再来一次|接棒|您先请|指挥|鼓掌|加油/.test(name)) return '/sprites/skills/encore_clap.png';
  if (/鬼面|瞪眼|可怕面孔|挑衅|无理取闹|黑眼神|定身/.test(name)) return '/sprites/skills/scary_face.png';

  // 2. Semantic Chinese move-name visual families (always tinted to the move's true 18-type!)
  if (/巴掌|拍落|击掌|拍打/.test(name)) return '/sprites/skills/double_slap.png';
  if (/摔|投掷|地球上投|借力/.test(name)) return '/sprites/skills/martial_throw.png';
  if (/压顶|重磅|压路|重踏|践踏/.test(name)) return '/sprites/skills/body_slam.png';
  if (/十字|交错|圣剑|秘剑/.test(name)) return pickFamilyIcon('cross', pType, 'cross_fighting');
  if (/拳|掌/.test(name)) {
    return pType === 'fighting' && hashMoveId(id) % 2 === 0
      ? '/sprites/skills/close_combat.png'
      : pickFamilyIcon('fist', pType, 'fist_normal');
  }
  if (/踢|踩|踏/.test(name)) return pickFamilyIcon('kick', pType, 'kick_fighting');
  if (/牙|咬|啃|噬/.test(name)) return pickFamilyIcon('fang', pType, 'fang_dark');
  if (/爪|抓|撕|挠/.test(name)) {
    return pickFamilyIcon('claw', pType, 'claw_normal');
  }
  if (/剑|斩|刃|切|剪|刀|劈|镰/.test(name)) {
    return hashMoveId(id) % 3 === 0
      ? pickFamilyIcon('cross', pType, 'blade_normal')
      : pickFamilyIcon('blade', pType, 'blade_normal');
  }
  if (/撞击|冲撞|猛撞|突进|冲锋|舍身/.test(name)) {
    return pickFamilyIcon('crash', pType, 'crash_normal');
  }
  if (/角|钻|突刺|锥/.test(name)) {
    if (pType === 'bug') return '/sprites/skills/bug_sting.png';
    if (pType === 'rock') return '/sprites/skills/stone_edge.png';
    if (pType === 'ground') return '/sprites/skills/fissure_crack.png';
    if (pType === 'ice') return '/sprites/skills/icicle_spear.png';
    return '/sprites/skills/horn_drill.png';
  }
  if (/尾/.test(name)) return '/sprites/skills/tail_whip.png';
  if (/翼|羽|啄|鸟|燕|俯冲/.test(name)) return pickFamilyIcon('wing', pType, 'wing_flying');
  if (/种子/.test(name)) return '/sprites/skills/grass_seed.png';
  if (/花|瓣|芳香/.test(name)) return '/sprites/skills/flower_petal.png';
  if (/藤|鞭|草结/.test(name)) return '/sprites/skills/vine_whip.png';
  if (/叶/.test(name)) return '/sprites/skills/razor_leaf.png';
  if (/粉|孢子|催眠|暗黑洞/.test(name)) return '/sprites/skills/sleep_powder.png';
  if (/网|丝/.test(name)) return '/sprites/skills/silk_web.png';
  if (/针|刺|箭|弹幕/.test(name)) {
    return pType === 'bug' ? '/sprites/skills/bug_sting.png' : pickFamilyIcon('barrage', pType, 'barrage_normal');
  }
  if (/吼|咆哮|刺耳|吵闹|叫|嚎/.test(name)) {
    return damageClass === 'status' ? '/sprites/skills/roar_shout.png' : pickFamilyIcon('pulse', pType, 'roar_shout');
  }
  if (/歌|音|声|唱|鸣|铃|笛/.test(name)) {
    if (pType === 'bug') return '/sprites/skills/bug_buzz.png';
    if (damageClass === 'status' || /歌|唱|铃|笛|魅惑/.test(name)) return '/sprites/skills/sound_note.png';
    return pickFamilyIcon('pulse', pType, 'wave_normal');
  }
  if (/吻|心|魅|撒娇|迷人|天使|嬉闹/.test(name)) return '/sprites/skills/fairy_kiss.png';
  if (/月/.test(name)) return '/sprites/skills/moonblast.png';
  if (/齿轮|金属|铁头|螺旋球/.test(name)) return '/sprites/skills/steel_gear.png';
  if (/光束|光线|光炮|射线|激光|加农|炮/.test(name)) {
    if (pType === 'ice') return '/sprites/skills/ice_beam.png';
    if (pType === 'grass') return '/sprites/skills/solar_beam.png';
    if (pType === 'steel') return '/sprites/skills/flash_cannon.png';
    if (pType === 'water') return '/sprites/skills/hydro_pump.png';
    return pickFamilyIcon('beam', pType, 'beam_normal');
  }
  if (/流星|陨石|彗星/.test(name)) {
    return pType === 'dragon' ? '/sprites/skills/draco_meteor.png' : pickFamilyIcon('meteor', pType, 'meteor_fire');
  }
  if (/剧毒|毒液|毒气|毒/.test(name)) {
    if (damageClass === 'status') return '/sprites/skills/toxic_skull.png';
    return pickFromTypePool(id, pType, ['drop', 'orb', 'pillar'], ['sludge_bomb'], 'sludge_bomb');
  }
  if (/污泥|溶解|酸|泥|滴|喷水|热水/.test(name)) {
    return pickFamilyIcon('drop', pType, 'drop_water');
  }
  if (/眼|凝视|诅咒|祸|怨|黑夜|鬼火|奇异/.test(name)) {
    if (/鬼火|火/.test(name)) return '/sprites/skills/will_o_wisp.png';
    return hashMoveId(id) % 2 === 0 ? '/sprites/skills/ghost_eye.png' : pickFamilyIcon('sigil', pType, 'ghost_eye');
  }
  if (/墙|壁|幕|守住|看穿|盾|护|变硬|缩入|铁壁|屏障/.test(name)) {
    if (pType === 'steel') return '/sprites/skills/iron_defense.png';
    if (pType === 'psychic') return '/sprites/skills/reflect_screen.png';
    return pickFamilyIcon('shield', pType, 'protect_barrier');
  }
  if (/暴风|龙卷|旋风|漩涡|潮旋|热风|吹雪|吹飞|顺风/.test(name)) {
    if (pType === 'ice') return '/sprites/skills/blizzard.png';
    return pickFamilyIcon('vortex', pType, 'vortex_flying');
  }
  if (/星|闪耀|光芒|大字|爆/.test(name)) {
    if (pType === 'fairy') return '/sprites/skills/dazzling_gleam.png';
    if (pType === 'ghost') return '/sprites/skills/shadow_star.png';
    return pickFamilyIcon('star', pType, 'star_normal');
  }
  if (/球|弹|炸弹/.test(name)) {
    if (pType === 'fire') return hashMoveId(id) % 2 === 0 ? '/sprites/skills/fireball.png' : '/sprites/skills/orb_fire.png';
    if (pType === 'fighting') return '/sprites/skills/aura_sphere.png';
    if (pType === 'poison') return '/sprites/skills/sludge_bomb.png';
    if (pType === 'ghost') return '/sprites/skills/shadow_star.png';
    return pickFamilyIcon('orb', pType, 'orb_normal');
  }
  if (/岩|石|崩|落石/.test(name)) {
    return behavior === 'sky_strike' || /崩|落|抛|投/.test(name)
      ? '/sprites/skills/rock_boulder.png'
      : '/sprites/skills/stone_edge.png';
  }
  if (/地震|大地|重踏/.test(name)) return '/sprites/skills/earthquake.png';
  if (/电光|神速|高速|加速|急速|音速|先制/.test(name)) {
    return damageClass === 'physical' && hashMoveId(id) % 2 === 0
      ? pickFamilyIcon('crash', pType, 'speed_dash')
      : '/sprites/skills/speed_dash.png';
  }
  if (/舞/.test(name)) {
    if (pType === 'dragon') return '/sprites/skills/dragon_dance.png';
    if (pType === 'bug') return '/sprites/skills/wing_bug.png';
    if (pType === 'flying') return '/sprites/skills/wing_flying.png';
    return pickFromTypePool(id, pType, ['aura', 'buff', 'vortex'], ['swords_dance'], 'swords_dance');
  }

  // 3. Diverse 3D-Behavior + 18-Type Palette pool routing (zero same-icon flooding!)
  switch (behavior) {
    case 'team_heal':
      return pickFromTypePool(id, pType, ['heal', 'aura'], ['wish_star', 'heal_bell'], 'heal_bell');
    case 'team_atk_buff':
    case 'ally_boost':
      return pickFromTypePool(
        id,
        pType,
        ['buff', 'aura', 'sigil', 'terrain'],
        pType === 'electric' ? ['battery_charge', 'magnet_rise'] : pType === 'normal' ? ['encore_clap', 'wish_star'] : [],
        'buff_normal',
      );
    case 'team_speed_buff':
      return pType === 'flying'
        ? '/sprites/skills/tailwind.png'
        : pickFromTypePool(id, pType, ['buff', 'aura'], ['speed_dash'], 'speed_dash');
    case 'team_def_screen':
      return pickFromTypePool(
        id,
        pType,
        ['shield', 'sigil', 'aura'],
        pType === 'steel' ? ['iron_defense'] : pType === 'psychic' ? ['reflect_screen'] : ['protect_barrier'],
        'protect_barrier',
      );
    case 'taunt_guard':
      return hashMoveId(id) % 2 === 0 ? '/sprites/skills/follow_me.png' : '/sprites/skills/encore_clap.png';
    case 'status_control':
      if (ailment === 'sleep') return hashMoveId(id) % 2 === 0 ? '/sprites/skills/sleep_powder.png' : '/sprites/skills/rest_zzz.png';
      if (ailment === 'paralyze') return '/sprites/skills/thunder_wave.png';
      if (ailment === 'poison') return '/sprites/skills/toxic_skull.png';
      if (ailment === 'burn') return '/sprites/skills/will_o_wisp.png';
      return pickFromTypePool(
        id,
        pType,
        ['sigil', 'debuff', 'aura'],
        pType === 'psychic' ? ['calm_mind', 'psychic_spiral'] : ['ghost_eye', 'scary_face'],
        'ghost_eye',
      );
    case 'debuff_wave':
      return pickFromTypePool(
        id,
        pType,
        ['debuff', 'sigil', 'pulse'],
        pType === 'normal' ? ['scary_face', 'roar_shout'] : pType === 'dark' ? ['scary_face'] : [],
        'debuff_dark',
      );
    case 'sky_strike':
      return pickFromTypePool(
        id,
        pType,
        ['pillar', 'meteor', 'star', 'vortex'],
        pType === 'electric'
          ? ['thunderbolt', 'thunder_cloud', 'volt_crown']
          : pType === 'fire'
            ? ['sacred_fire', 'eruption_volcano']
            : pType === 'dragon'
              ? ['draco_meteor']
              : pType === 'rock'
                ? ['rock_boulder']
                : pType === 'ground'
                  ? ['earthquake', 'fissure_crack']
                  : pType === 'ice'
                    ? ['icicle_spear']
                    : [],
        'meteor_fire',
      );
    case 'piercing_beam':
      return pickFromTypePool(
        id,
        pType,
        ['beam', 'pulse', 'barrage'],
        pType === 'ice'
          ? ['ice_beam']
          : pType === 'grass'
            ? ['solar_beam']
            : pType === 'steel'
              ? ['flash_cannon']
              : pType === 'water'
                ? ['hydro_pump']
                : pType === 'dragon'
                  ? ['dragon_pulse']
                  : [],
        'beam_normal',
      );
    case 'nova_ring':
    case 'orbit_guard':
      return pickFromTypePool(
        id,
        pType,
        ['wave', 'pulse', 'vortex', 'sigil'],
        pType === 'ground'
          ? ['earthquake', 'fissure_crack']
          : pType === 'ice'
            ? ['blizzard']
            : pType === 'bug'
              ? ['bug_buzz']
              : pType === 'fairy'
                ? ['dazzling_gleam']
                : pType === 'water'
                  ? ['water_pulse', 'surf_wave']
                  : pType === 'electric'
                    ? ['volt_surge']
                    : pType === 'fire'
                      ? ['flame_wheel']
                      : [],
        'wave_normal',
      );
    case 'drain_siphon':
      return pickFromTypePool(
        id,
        pType,
        ['heal', 'aura', 'vortex'],
        pType === 'grass' ? ['giga_drain'] : [],
        'giga_drain',
      );
    case 'splash_bomb':
      return pickFromTypePool(
        id,
        pType,
        ['drop', 'orb', 'star', 'meteor'],
        pType === 'poison'
          ? ['sludge_bomb']
          : pType === 'rock'
            ? ['rock_boulder']
            : pType === 'fire'
              ? ['fireball', 'eruption_volcano']
              : pType === 'water'
                ? ['bubble_cluster', 'surf_wave']
                : [],
        'orb_normal',
      );
    case 'dash_strike':
      return pickFromTypePool(
        id,
        pType,
        ['crash', 'cross', 'blade', 'claw', 'fist', 'kick'],
        pType === 'fighting'
          ? ['close_combat', 'martial_throw']
          : pType === 'flying'
            ? ['brave_bird']
            : pType === 'dark'
              ? ['dark_ruin']
              : pType === 'rock'
                ? ['stone_edge']
                : pType === 'electric'
                  ? ['volt_tackle', 'volt_switch']
                  : pType === 'fire'
                    ? ['flame_wheel']
                    : pType === 'water'
                      ? ['waterfall_rush']
                      : pType === 'normal'
                        ? ['body_slam', 'speed_dash']
                        : [],
        'speed_dash',
      );
    case 'multi_hit_burst':
    case 'fan_cone':
      return pickFromTypePool(
        id,
        pType,
        ['barrage', 'star', 'pulse', 'cross'],
        pType === 'fire'
          ? ['flamethrower', 'ember_sparks']
          : pType === 'normal'
            ? ['swift_volley', 'double_slap']
            : pType === 'grass'
              ? ['razor_leaf']
              : pType === 'bug'
                ? ['bug_sting']
                : pType === 'water'
                  ? ['bubble_cluster']
                  : pType === 'ice'
                    ? ['icicle_spear']
                    : pType === 'electric'
                      ? ['volt_surge']
                      : [],
        'swift_volley',
      );
    default:
      return pickFromTypePool(
        id,
        pType,
        ['orb', 'pulse', 'star', 'barrage', 'wave'],
        pType === 'ghost'
          ? ['shadow_star', 'shadow_hand']
          : pType === 'psychic'
            ? ['psychic_nova', 'psychic_spiral']
            : pType === 'electric'
              ? ['volt_surge', 'volt_switch']
              : pType === 'fire'
                ? ['fireball', 'ember_sparks']
                : pType === 'water'
                  ? ['bubble_cluster', 'surf_wave']
                  : [],
        'orb_normal',
      );
  }
}

/** Complete National Dex Move Catalog (all 865 official Gen 1–Gen 9 Pokémon moves, Physical / Special / Status!) */
export const SURVIVOR_SKILLS: Record<SurvivorSkillId, SurvivorSkillMeta> = (() => {
  const map: Record<SurvivorSkillId, SurvivorSkillMeta> = {};
  for (const row of NATIONAL_MOVE_TUPLES) {
    const [
      id, moveNo, name, typeId, cls, behIdx,
      rawPower, accuracy, pp, priority, generation,
      cd, mult, ailCode, ailChance, drain, heal, crit, hits, tag, desc,
    ] = row;
    const pType = TYPE_ID_ORDER[typeId - 1] ?? 'normal';
    const tMeta = POKEMON_TYPE_18_META[pType];
    const damageClass = CLS_TO_DAMAGE_CLASS[cls] ?? 'physical';
    const baseCategory: SurvivorSkillCategory = damageClass === 'status' ? 'support' : 'attack';
    const behavior = BEHAVIOR_ORDER[behIdx] ?? (baseCategory === 'support' ? 'ally_boost' : 'homing_orb');
    const ailment = AILMENT_ORDER[ailCode];
    const ov = HANDCRAFTED_SKILL_OVERRIDES[id];
    map[id] = {
      id,
      moveNo,
      name: ov ? ov.name : name,
      element: ov ? ov.element : tMeta.element,
      pokemonType: pType,
      typeLabel: tMeta.label,
      damageClass,
      category: ov ? ov.category : baseCategory,
      behavior,
      tag: ov ? ov.tag : tag,
      desc: ov ? ov.desc : desc,
      color: ov ? ov.color : tMeta.color,
      hex: ov ? ov.hex : tMeta.hex,
      sprite: ov ? ov.sprite : resolveSkillPixelSprite(id, name, pType, behavior, damageClass, ailment),
      baseCd: ov ? ov.baseCd : cd,
      powerMult: ov ? ov.powerMult : mult,
      rawPower,
      accuracy,
      pp,
      priority,
      generation,
      ailment,
      ailmentChance: ailChance > 0 ? ailChance : undefined,
      drainPct: drain > 0 ? Math.min(0.45, Math.max(0.18, drain / 180)) : undefined,
      healPct: heal > 0 ? Math.min(0.24, Math.max(0.1, heal / 320)) : undefined,
      critBonus: crit > 0 ? Math.min(0.5, 0.25 + crit * 0.15) : undefined,
      hitCount: hits >= 2 ? hits : undefined,
    };
  }
  return map;
})();

export const ALL_SURVIVOR_SKILL_IDS = Object.keys(SURVIVOR_SKILLS) as SurvivorSkillId[];

/**
 * Progressive skill-slot unlock curve per follower level during a 3D run:
 * Lv.1 -> 1 active skill (tactical early game!)
 * Lv.3 -> 2 active skills
 * Lv.5 -> 3 active skills
 * Lv.8+ -> 4 active skills (earned late-run full build!)
 */
export function getUnlockedSkillSlotCount(followerRunLevel: number): number {
  if (followerRunLevel >= 8) return 4;
  if (followerRunLevel >= 5) return 3;
  if (followerRunLevel >= 3) return 2;
  return 1;
}

export function getRequiredLevelForSkillSlot(slotIdx: number): number {
  if (slotIdx <= 0) return 1;
  if (slotIdx === 1) return 3;
  if (slotIdx === 2) return 5;
  return 8;
}

export type PokemonCombatRole = 'tank' | 'bruiser' | 'dps' | 'support';

export interface PokemonCombatRoleMeta {
  id: PokemonCombatRole;
  label: string;
  shortTag: string;
  color: string;
  hex: number;
  hpMult: number;
  armorReduction: number;
  aggroWeight: number;
  tauntRadius: number;
}

export const POKEMON_COMBAT_ROLES: Record<PokemonCombatRole, PokemonCombatRoleMeta> = {
  tank: {
    id: 'tank',
    label: '肉盾前排',
    shortTag: '盾',
    color: '#339af0',
    hex: 0x339af0,
    hpMult: 2.25,
    armorReduction: 0.38,
    aggroWeight: 2.9,
    tauntRadius: 10.5,
  },
  bruiser: {
    id: 'bruiser',
    label: '突进战士',
    shortTag: '战',
    color: '#ff922b',
    hex: 0xff922b,
    hpMult: 1.5,
    armorReduction: 0.2,
    aggroWeight: 1.7,
    tauntRadius: 6.2,
  },
  support: {
    id: 'support',
    label: '辅助守护',
    shortTag: '辅',
    color: '#20c997',
    hex: 0x20c997,
    hpMult: 1.2,
    armorReduction: 0.12,
    aggroWeight: 0.85,
    tauntRadius: 0,
  },
  dps: {
    id: 'dps',
    label: '元素输出',
    shortTag: '攻',
    color: '#f03e3e',
    hex: 0xf03e3e,
    hpMult: 1.0,
    armorReduction: 0.08,
    aggroWeight: 0.8,
    tauntRadius: 0,
  },
};

const PURE_TANK_SPECIES = new Set<string>([
  'munchlax', 'snorlax', 'squirtle', 'bulbasaur', 'onix', 'geodude', 'rhyhorn', 'shellder',
  'chansey', 'lapras', 'slowpoke', 'kangaskhan', 'sandshrew', 'cubone', 'omanyte', 'kabuto',
  'lickitung', 'tangela', 'koffing', 'grimer', 'wooper', 'shuckle', 'skarmory', 'wobbuffet',
  'phanpy', 'pineco', 'slugma', 'swinub', 'miltank', 'aron', 'wailmer', 'torkoal', 'beldum',
  'nosepass', 'duskull', 'spheal', 'relicanth', 'regirock', 'regice', 'registeel', 'turtwig',
  'shieldon', 'hippopotas', 'bronzor', 'bonsly', 'roggenrola', 'ferroseed', 'timburr',
  'tirtouga', 'alolomola', 'druddigon', 'honedge', 'bergmite', 'goomy', 'mareanie', 'mudbray',
  'wimpod', 'sandygast', 'turtonator', 'guzzlord', 'stakataka', 'rookidee', 'rolycoly',
  'applin', 'duraludon', 'nacli', 'cetoddle', 'orthworm', 'tinglu', 'wochien', 'lechonk',
  'fidough', 'klawf', 'greavard', 'dondozo', 'clodsire',
]);

const BRUISER_SPECIES = new Set<string>([
  'machop', 'mankey', 'hitmonlee', 'hitmonchan', 'pinsir', 'scyther', 'tauros', 'growlithe',
  'heracross', 'teddiursa', 'larvitar', 'torchic', 'mudkip', 'makuhita', 'bagon', 'riolu',
  'gible', 'chimchar', 'croagunk', 'tepig', 'scraggy', 'mienfoo', 'axew', 'pawniard',
  'pancham', 'tyrunt', 'hawlucha', 'litten', 'jangmoo', 'kubfu', 'grookey', 'charcadet',
  'mankey', 'fuecoco', 'frigibax', 'chienpao', 'charmander', 'dratini', 'eevee',
]);

const SUPPORT_SPECIES = new Set<string>([
  'clefairy', 'jigglypuff', 'togepi', 'marill', 'hoppip', 'ralts', 'swablu', 'audino',
  'cottonee', 'flabebe', 'sylveon', 'comfey', 'hatenna', 'milcery', 'indeedee', 'tinkatink',
  'happiny', 'mew', 'celebi', 'jirachi', 'manaphy', 'shaymin', 'victini', 'cresselia',
  'blissey', 'bellossom', 'chimecho', 'alomomola', 'spritzee', 'swirlix', 'morelull',
]);

/** Determines authentic combat role (Pure Tank / Bruiser / Support / Ranged DPS) for any of the 1,025 Pokémon! */
export function getPokemonCombatRole(
  species: SpeciesId,
  element: PokemonElement,
  skills?: SurvivorSkillId[],
): PokemonCombatRole {
  const key = String(species);
  if (PURE_TANK_SPECIES.has(key)) return 'tank';
  if (SUPPORT_SPECIES.has(key)) return 'support';
  if (BRUISER_SPECIES.has(key)) return 'bruiser';
  if (skills?.includes('heal_bell') && element === 'fairy') return 'support';
  // Deterministic fallback by element & name hash for all 1,025 National Dex species
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  const mod = Math.abs(h) % 10;
  if (element === 'normal') return mod < 4 ? 'tank' : mod < 7 ? 'bruiser' : 'dps';
  if (element === 'water' || element === 'grass') return mod < 3 ? 'tank' : mod < 5 ? 'support' : 'dps';
  if (element === 'dragon') return mod < 4 ? 'bruiser' : 'dps';
  if (element === 'fairy') return mod < 5 ? 'support' : 'dps';
  if (element === 'fire') return mod < 3 ? 'bruiser' : 'dps';
  return 'dps';
}

/** Universal TMs virtually every Pokémon can learn in main-series lore */
export const UNIVERSAL_TM_SKILLS: SurvivorSkillId[] = ['swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam'];

const OMNI_LEARN_SPECIES = new Set<string>(['mew', 'arceus', 'smeargle', 'mewtwo']);

const ELEMENT_LEARNSET_MAP: Record<PokemonElement, SurvivorSkillId[]> = {
  electric: [
    'thunderbolt', 'volt_tackle', 'thunder_wave',
    'flash_cannon', 'aura_sphere', 'reflect_screen', 'tailwind', 'calm_mind',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  fire: [
    'fireball', 'flamethrower', 'sacred_fire', 'will_o_wisp',
    'solar_beam', 'dragon_pulse', 'earthquake', 'stone_edge', 'close_combat', 'swords_dance', 'tailwind', 'dragon_dance', 'synthesis',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  water: [
    'water_pulse', 'hydro_pump', 'ice_beam', 'blizzard', 'aqua_ring',
    'flash_cannon', 'dragon_pulse', 'earthquake', 'heal_bell', 'reflect_screen', 'calm_mind', 'dragon_dance', 'follow_me',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  grass: [
    'razor_leaf', 'giga_drain', 'solar_beam', 'sludge_bomb', 'bug_buzz', 'synthesis', 'sleep_powder',
    'earthquake', 'heal_bell', 'dazzling_gleam', 'swords_dance', 'tailwind', 'aqua_ring', 'follow_me',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  ghost: [
    'shadow_star', 'dark_ruin', 'sludge_bomb', 'will_o_wisp',
    'psychic_nova', 'dazzling_gleam', 'moonblast', 'calm_mind', 'sleep_powder', 'swords_dance',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  psychic: [
    'psychic_nova', 'protect_barrier', 'calm_mind', 'reflect_screen',
    'aura_sphere', 'moonblast', 'dazzling_gleam', 'shadow_star', 'thunderbolt', 'ice_beam', 'heal_bell', 'thunder_wave', 'will_o_wisp', 'tailwind', 'follow_me',
    'swift_volley', 'helping_hand', 'hyper_beam',
  ],
  fairy: [
    'moonblast', 'dazzling_gleam', 'heal_bell', 'follow_me',
    'protect_barrier', 'psychic_nova', 'solar_beam', 'thunderbolt', 'calm_mind', 'reflect_screen', 'thunder_wave', 'synthesis', 'sleep_powder', 'aqua_ring',
    'swift_volley', 'helping_hand', 'hyper_beam',
  ],
  dragon: [
    'dragon_pulse', 'draco_meteor', 'dragon_dance',
    'flamethrower', 'fireball', 'ice_beam', 'hydro_pump', 'earthquake', 'stone_edge', 'brave_bird', 'tailwind', 'swords_dance', 'thunder_wave',
    'swift_volley', 'protect_barrier', 'helping_hand', 'hyper_beam',
  ],
  normal: [
    'close_combat', 'aura_sphere', 'earthquake', 'stone_edge', 'brave_bird', 'flash_cannon', 'bug_buzz', 'iron_defense', 'tailwind', 'swords_dance', 'helping_hand',
    'heal_bell', 'dark_ruin', 'thunder_wave', 'reflect_screen', 'follow_me', 'dragon_dance',
    'swift_volley', 'protect_barrier', 'hyper_beam',
  ],
};

const learnableSkillCache = new Map<string, SurvivorSkillId[]>();

function parseDexNoInt(dexStr: string | undefined): number {
  if (!dexStr) return 0;
  const n = parseInt(dexStr.replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Returns the authentic official Pokémon learnable skill pool for any of the 1,025 species:
 * - Unions official Gen 1–Gen 9 learnsets across the species' evolutionary line (baby / teen / adult stageDexNos)
 * - Own-element STAB moves & signature handcrafted moves appear first (+12% STAB damage bonus in 3D combat!)
 * - Mythical omni-learners (`mew` / `arceus` / `smeargle` / `mewtwo`) can learn all 865 moves!
 * - Results are cached per (species, role) for O(1) runtime lookups.
 */
export function getLearnableSkillsForPokemon(
  species: SpeciesId,
  element: PokemonElement,
  role?: PokemonCombatRole,
): SurvivorSkillId[] {
  const key = String(species);
  const effRole = role ?? getPokemonCombatRole(species, element);
  const cacheKey = `${key}:${effRole}`;
  const cached = learnableSkillCache.get(cacheKey);
  if (cached) return cached;

  const sortSkills = (list: SurvivorSkillId[]) =>
    list.sort((a, b) => {
      const sa = SURVIVOR_SKILLS[a];
      const sb = SURVIVOR_SKILLS[b];
      const aStab = sa.element === element ? 0 : 1;
      const bStab = sb.element === element ? 0 : 1;
      if (aStab !== bStab) return aStab - bStab;
      const aHand = HANDCRAFTED_SKILL_IDS.has(a) ? 0 : 1;
      const bHand = HANDCRAFTED_SKILL_IDS.has(b) ? 0 : 1;
      if (aHand !== bHand) return aHand - bHand;
      const aScore = sa.category === 'support' ? 85 : sa.rawPower;
      const bScore = sb.category === 'support' ? 85 : sb.rawPower;
      if (bScore !== aScore) return bScore - aScore;
      return sa.moveNo - sb.moveNo;
    });

  if (OMNI_LEARN_SPECIES.has(key)) {
    const allSorted = sortSkills([...ALL_SURVIVOR_SKILL_IDS]);
    learnableSkillCache.set(cacheKey, allSorted);
    return allSorted;
  }

  const spMeta = SPECIES_CATALOG[species];
  const combined = new Set<SurvivorSkillId>();

  if (spMeta) {
    const stageIds = new Set<number>([
      parseDexNoInt(spMeta.dexNo),
      parseDexNoInt(spMeta.stageDexNos?.baby),
      parseDexNoInt(spMeta.stageDexNos?.teen),
      parseDexNoInt(spMeta.stageDexNos?.adult),
    ]);
    for (const dexId of stageIds) {
      if (dexId > 0) {
        for (const mid of getOfficialMoveIdsForDexNo(dexId)) {
          if (SURVIVOR_SKILLS[mid]) combined.add(mid);
        }
      }
    }
  }

  // Fallback for any species without decoded entries
  if (combined.size < 4) {
    for (const sid of ELEMENT_LEARNSET_MAP[element] ?? ELEMENT_LEARNSET_MAP.normal) {
      combined.add(sid);
    }
  }

  // Ensure role-based defensive/support essentials & default 4-skill loadout are always learnable
  if (effRole === 'tank') {
    combined.add('iron_defense');
    combined.add('protect_barrier');
    combined.add('follow_me');
  } else if (effRole === 'support') {
    combined.add('heal_bell');
    combined.add('protect_barrier');
    combined.add('helping_hand');
  }
  for (const d of getDefaultSkillsForElement(element, effRole)) {
    combined.add(d);
  }

  const sorted = sortSkills(Array.from(combined));
  learnableSkillCache.set(cacheKey, sorted);
  return sorted;
}

export function isOmniLearnPokemon(species: SpeciesId): boolean {
  return OMNI_LEARN_SPECIES.has(String(species));
}

let reverseSkillToSpeciesCache: Map<SurvivorSkillId, SpeciesId[]> | null = null;

/** Fast lazy-cached reverse index: which Pokémon species in our Pokédex can learn a given move. */
export function getSpeciesLearningSkill(skillId: SurvivorSkillId): SpeciesId[] {
  if (!reverseSkillToSpeciesCache) {
    const rev = new Map<SurvivorSkillId, SpeciesId[]>();
    const allSpecies = Object.keys(SPECIES_CATALOG) as SpeciesId[];
    for (const sp of allSpecies) {
      if (OMNI_LEARN_SPECIES.has(String(sp))) continue;
      const meta = SPECIES_CATALOG[sp];
      const stageIds = new Set<number>([
        parseDexNoInt(meta.dexNo),
        parseDexNoInt(meta.stageDexNos?.baby),
        parseDexNoInt(meta.stageDexNos?.teen),
        parseDexNoInt(meta.stageDexNos?.adult),
      ]);
      const seenForSp = new Set<string>();
      for (const dexId of stageIds) {
        if (dexId <= 0) continue;
        for (const mid of getOfficialMoveIdsForDexNo(dexId)) {
          if (seenForSp.has(mid)) continue;
          seenForSp.add(mid);
          let arr = rev.get(mid);
          if (!arr) {
            arr = [];
            rev.set(mid, arr);
          }
          arr.push(sp);
        }
      }
    }
    // Always append Mew (omni-learner) at the end if present in catalog
    if (SPECIES_CATALOG.mew) {
      for (const sid of ALL_SURVIVOR_SKILL_IDS) {
        let arr = rev.get(sid);
        if (!arr) {
          arr = [];
          rev.set(sid, arr);
        }
        if (!arr.includes('mew')) arr.push('mew');
      }
    }
    reverseSkillToSpeciesCache = rev;
  }
  return reverseSkillToSpeciesCache.get(skillId) ?? [];
}

export function getDefaultSkillsForElement(
  element: PokemonElement,
  role?: PokemonCombatRole,
): [SurvivorSkillId, SurvivorSkillId, SurvivorSkillId, SurvivorSkillId] {
  if (role === 'tank') {
    switch (element) {
      case 'water':
        return ['iron_defense', 'water_pulse', 'aqua_ring', 'follow_me'];
      case 'grass':
        return ['iron_defense', 'giga_drain', 'synthesis', 'sleep_powder'];
      case 'fire':
        return ['iron_defense', 'flamethrower', 'will_o_wisp', 'follow_me'];
      case 'fairy':
      case 'psychic':
        return ['protect_barrier', 'reflect_screen', 'heal_bell', 'follow_me'];
      case 'dragon':
        return ['iron_defense', 'dragon_pulse', 'dragon_dance', 'draco_meteor'];
      default:
        return ['iron_defense', 'earthquake', 'follow_me', 'reflect_screen'];
    }
  }
  if (role === 'support') {
    switch (element) {
      case 'grass':
        return ['synthesis', 'sleep_powder', 'giga_drain', 'helping_hand'];
      case 'water':
        return ['aqua_ring', 'heal_bell', 'water_pulse', 'reflect_screen'];
      case 'psychic':
        return ['reflect_screen', 'calm_mind', 'psychic_nova', 'helping_hand'];
      case 'electric':
        return ['thunder_wave', 'reflect_screen', 'thunderbolt', 'helping_hand'];
      default:
        return ['heal_bell', 'helping_hand', 'dazzling_gleam', 'follow_me'];
    }
  }
  switch (element) {
    case 'electric':
      return ['thunderbolt', 'volt_tackle', 'thunder_wave', 'tailwind'];
    case 'fire':
      return ['flamethrower', 'fireball', 'will_o_wisp', 'sacred_fire'];
    case 'grass':
      return ['razor_leaf', 'giga_drain', 'sleep_powder', 'synthesis'];
    case 'water':
      return ['water_pulse', 'hydro_pump', 'ice_beam', 'aqua_ring'];
    case 'ghost':
      return ['shadow_star', 'will_o_wisp', 'dark_ruin', 'calm_mind'];
    case 'psychic':
      return ['psychic_nova', 'calm_mind', 'reflect_screen', 'dazzling_gleam'];
    case 'fairy':
      return ['moonblast', 'dazzling_gleam', 'heal_bell', 'follow_me'];
    case 'dragon':
      return ['dragon_pulse', 'dragon_dance', 'draco_meteor', 'tailwind'];
    default:
      return ['close_combat', 'swords_dance', 'tailwind', 'hyper_beam'];
  }
}

export type TargetPriority = 'nearest' | 'highest_hp' | 'lowest_hp' | 'random';
export type FollowerFormation = 'guard' | 'hunt' | 'vanguard';
export type CastCadenceMode = 'auto' | 'salvo' | 'charged';

export interface TacticalConfig {
  targetPriority: TargetPriority;
  formation: FollowerFormation;
  castMode: CastCadenceMode;
  /** When enabled, attacks never drop catchable wild Pokémon below 1 HP so you can safely catch them! */
  mercyMode?: boolean;
}

export const DEFAULT_TACTICAL_CONFIG: TacticalConfig = {
  targetPriority: 'nearest',
  formation: 'guard',
  castMode: 'auto',
  mercyMode: false,
};

export const TARGET_PRIORITY_OPTIONS: { id: TargetPriority; label: string; desc: string }[] = [
  { id: 'nearest', label: '就近索敌', desc: '优先攻击离主角最近的威胁' },
  { id: 'highest_hp', label: '集火精英', desc: '优先锁定 Boss 与敌方训练师' },
  { id: 'lowest_hp', label: '残血收割', desc: '优先补刀低血量目标快速爆经验' },
  { id: 'random', label: '全图压制', desc: '随机覆盖周围敌群扩大清怪面' },
];

export const FORMATION_OPTIONS: { id: FollowerFormation; label: string; desc: string }[] = [
  { id: 'guard', label: '自由随行', desc: '在主角周围自由活动，遇敌自主走位迎战' },
  { id: 'hunt', label: '自主追击', desc: '大范围主动巡猎敌群，激进追击与拉扯' },
  { id: 'vanguard', label: '先锋开路', desc: '在主角前方巡逻并主动拦截迎面敌人' },
];

export const CAST_MODE_OPTIONS: { id: CastCadenceMode; label: string; desc: string }[] = [
  { id: 'auto', label: '自动连发', desc: '各自冷却好即刻施放，火力连绵不绝' },
  { id: 'salvo', label: '齐射爆发', desc: '全队同步齐射，连携伤害 +28%！' },
  { id: 'charged', label: '蓄力重炮', desc: '冷却 +30%，弹幕更大且威力 +42%！' },
];

// =========================================================================
// 3D WORLD SECTOR SAFE ZONES & ROLLING KANTO TERRAIN HEIGHT (Shared + Pure)
// =========================================================================
export const WORLD_SECTOR_SIZE = 76;
export const SAFE_ZONE_3D_RADIUS = 10.5;

export interface SafeZone3D {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export function getSafeZone3DForSector(sx: number, sz: number): SafeZone3D {
  // Initial welcoming 3D Safe Zone visible ahead-right from spawn (0, 0) at (20, -16)!
  if (sx === 0 && sz === 0) {
    return { id: 'sz3d_0_0', x: 20, z: -16, radius: SAFE_ZONE_3D_RADIUS };
  }
  const hash = Math.abs(sx * 92821 + sz * 68917);
  const ox = ((hash % 24) - 12);
  const oz = (((hash >> 4) % 24) - 12);
  return {
    id: `sz3d_${sx}_${sz}`,
    x: sx * WORLD_SECTOR_SIZE + ox,
    z: sz * WORLD_SECTOR_SIZE + oz,
    radius: SAFE_ZONE_3D_RADIUS,
  };
}

export function getNearbySafeZones3D(wx: number, wz: number): SafeZone3D[] {
  const csx = Math.round(wx / WORLD_SECTOR_SIZE);
  const csz = Math.round(wz / WORLD_SECTOR_SIZE);
  const out: SafeZone3D[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      out.push(getSafeZone3DForSector(csx + dx, csz + dz));
    }
  }
  return out;
}

export const TERRACE_CELL = 3.2;
export const TERRACE_STEP_H = 2.0;

/** Smoothly curved organic terraced elevation (broad grand hillsides!) */
export function getTerraceTier3D(wx: number, wz: number): number {
  const h = getTerrainHeight3D(wx, wz);
  return Math.round(h / TERRACE_STEP_H);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iz: number): number {
  // True 32-bit Murmur-style integer hash via Math.imul (strictly uniform [0, 1) — zero float overflow!)
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  // C2-continuous quintic interpolation (eliminates ridge creases & lumpy grid artifacts!)
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/**
 * Dramatic Undulating Rolling Hills & Sweeping Sandstone Terraces:
 * - Rich medium-broad C2-continuous rolling hills (31m primary hills + 16m sunlit knolls + rhythmic ridge waves)
 * - Unmistakable vertical elevation relief right from spawn (-4.6m lush valleys to +12.0m terraced hilltops!)
 * - Upper hillsides slice into crisp 2.0m horizontal sandstone cliff ledges you can scale with Jump
 */
/**
 * Multi-Channel Organic Procedural Geography (Minecraft 1.18+ Continentalness + Ridged Mountains + Domain-Warped Basins):
 * - Rotated 4-octave C2-continuous FBM with Inigo Quilez domain warping -> ZERO circular discs, ZERO grid artifacts!
 * - Organic irregular lakes, coves, peninsulas & winding bays (~16% water)
 * - Gentle rolling plains & gradual hills (~60% traversable meadow/hills)
 * - Sweeping mountain ranges & highland ridges (~24% scenic mountains up to +13.5m)
 */
export const WATER_LEVEL_3D = 0.0;

// Rotated octave matrix (cos/sin of ~37 deg) eliminates all axis-aligned noise artifacts
const OCT_COS = 0.8;
const OCT_SIN = 0.6;

function fbm2D(x: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(px, pz) * 2.0 - 1.0) * amp; // zero-centered [-1, 1]
    norm += amp;
    const nx = (px * OCT_COS - pz * OCT_SIN) * 2.03 + 11.7;
    const nz = (px * OCT_SIN + pz * OCT_COS) * 2.03 - 7.3;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return sum / norm;
}

function ridgedFbm2D(x: number, z: number, octaves: number): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(px, pz) * 2.0 - 1.0; // [-1, 1]
    const ridge = 1.0 - Math.abs(n); // [0, 1], sharp along zero-crossings
    sum += ridge * ridge * amp;
    norm += amp;
    const nx = (px * OCT_COS - pz * OCT_SIN) * 2.05 - 5.1;
    const nz = (px * OCT_SIN + pz * OCT_COS) * 2.05 + 13.4;
    px = nx;
    pz = nz;
    amp *= 0.48;
  }
  return sum / norm; // [0, 1]
}

export interface WorldTownAnchor3D {
  id: string;
  name: string;
  x: number;
  z: number;
  seed: number;
  plazaRadius: number;
  plateauY: number;
  landmarkCityId?: string;
}

/**
 * Iconic real-world cities anchored far apart across the infinite seamless 3D world.
 * Default starting city right north of spawn is 上海市 (with 东方明珠)!
 * getTerrainHeight3D smoothly levels a wide terraced dry plateau (plazaRadius + 18m)
 * around each city so ZERO buildings, streets, or railway tracks ever dangle into lakes!
 */
export const WORLD_TOWNS_3D: WorldTownAnchor3D[] = [
  { id: 'city_shanghai', name: '上海市', x: 0, z: -210, seed: 101, plazaRadius: 162, plateauY: 1.95, landmarkCityId: 'shanghai' },
  { id: 'city_beijing', name: '北京市', x: 0, z: -760, seed: 202, plazaRadius: 162, plateauY: 2.65, landmarkCityId: 'beijing' },
  { id: 'city_guangzhou', name: '广州市', x: 0, z: 420, seed: 303, plazaRadius: 162, plateauY: 1.95, landmarkCityId: 'guangzhou' },
  { id: 'city_tokyo', name: '东京市', x: 620, z: -210, seed: 404, plazaRadius: 162, plateauY: 2.15, landmarkCityId: 'tokyo' },
  { id: 'city_kyoto', name: '京都市', x: -620, z: -210, seed: 505, plazaRadius: 162, plateauY: 2.25, landmarkCityId: 'kyoto' },
];

/** Clean cardinal 4-lane expressways plugging directly into each city's tapered 8->4 lane outer portals (±150m) */
export const WORLD_ROAD_SEGMENTS_3D: [number, number, number, number][] = [
  [0, 14, 0, -60],            // 出发点南郊 -> 上海市南门渐变衔接段
  [0, -360, 0, -610],         // 上海市北门 <-> 北京市南门
  [0, 14, 0, 270],            // 出发点南郊 <-> 广州市北门
  [150, -210, 470, -210],     // 上海市东门 <-> 东京市西门
  [-150, -210, -470, -210],   // 上海市西门 <-> 京都市东门
];

/** Continuous Inter-City High-Speed Rail & Metro Network linking all 5 Major World Cities! */
export const WORLD_RAIL_SEGMENTS_3D: [number, number, number, number][] = [
  [-28, -320, -28, -640],     // 京沪高铁 (上海市 <-> 北京市)
  [-28, -100, -28, 310],      // 沪广高铁 (上海市 <-> 广州市)
  [110, -242, 510, -242],     // 沪东跨海地铁快线 (上海市 <-> 东京市)
  [-110, -242, -510, -242],   // 沪京西快线 (上海市 <-> 京都市)
];

/** Nearest point + perpendicular distance from (px, pz) to segment (ax, az)-(bx, bz) */
function nearestPointOnSeg2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { dist: number; qx: number; qz: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return { dist: Math.hypot(px - ax, pz - az), qx: ax, qz: az };
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const qx = ax + t * vx;
  const qz = az + t * vz;
  return { dist: Math.hypot(px - qx, pz - qz), qx, qz };
}

function getNearestRoadProjection3D(wx: number, wz: number): { dist: number; qx: number; qz: number } {
  let best = { dist: 9999, qx: wx, qz: wz };
  for (let i = 0; i < WORLD_ROAD_SEGMENTS_3D.length; i++) {
    const [ax, az, bx, bz] = WORLD_ROAD_SEGMENTS_3D[i];
    const p = nearestPointOnSeg2D(wx, wz, ax, az, bx, bz);
    if (p.dist < best.dist) best = p;
  }
  return best;
}

export function getNearestRoadDist3D(wx: number, wz: number): number {
  return getNearestRoadProjection3D(wx, wz).dist;
}

export function isOnInterTownRoad3D(wx: number, wz: number, halfWidth = 12.2): boolean {
  return getNearestRoadDist3D(wx, wz) < halfWidth;
}

export const BRIDGE_DECK_Y_3D = WATER_LEVEL_3D + 0.92;
export const MOUNTAIN_TUNNEL_TRIGGER_Y = 5.2;
export const MOUNTAIN_TUNNEL_FLOOR_Y = 4.35;

interface PersistedRogueSeedState {
  seed: { ox: number; oz: number; preferredBiome?: BiomeId } | null;
  version: number;
}
const ROGUE_SEED_GLOBAL_KEY = '__POKE_POCKET_ROGUE_SEED_STATE_V1__';
const gRogueSeed = globalThis as unknown as Record<string, PersistedRogueSeedState | undefined>;
const PERSISTED_ROGUE_SEED: PersistedRogueSeedState =
  gRogueSeed[ROGUE_SEED_GLOBAL_KEY] ??
  (gRogueSeed[ROGUE_SEED_GLOBAL_KEY] = { seed: null, version: 0 });

let activeRogueWildernessSeed: { ox: number; oz: number; preferredBiome?: BiomeId } | null =
  PERSISTED_ROGUE_SEED.seed;
let rogueWildernessSeedVersion = PERSISTED_ROGUE_SEED.version;

export function setRogueWildernessSeed3D(
  seed: { ox: number; oz: number; preferredBiome?: BiomeId } | null,
): void {
  activeRogueWildernessSeed = seed;
  PERSISTED_ROGUE_SEED.seed = seed;
  if (seed) {
    const world = generateRogueWorldMap(seed.ox, seed.oz, seed.preferredBiome ?? null);
    setActiveRogueWorldMap3D(world);
  } else {
    setActiveRogueWorldMap3D(null);
  }
  rogueWildernessSeedVersion += 1;
  PERSISTED_ROGUE_SEED.version = rogueWildernessSeedVersion;
  clearTerrainHeightCache3D();
}

export function isRogueWildernessMode3D(): boolean {
  return activeRogueWildernessSeed !== null || getActiveRogueWorldMap3D() !== null;
}

export function getRogueWildernessSeedVersion3D(): number {
  return rogueWildernessSeedVersion;
}

/** Natural procedural terrain height BEFORE carving mountain tunnel passes (used to detect where tunnels arch over roads!) */
export function getRawNaturalTerrainHeight3D(wx: number, wz: number): number {
  const geoElev = sampleGeoTerrainHeight3D(wx, wz);
  if (geoElev !== null) return geoElev;

  // Physically simulated Random Adventure Mode world (Tectonic Oceans + Mountain Ranges + Priority-Flood Lakes + D8 Rivers!)
  const rogueWorld = getActiveRogueWorldMap3D();
  if (rogueWorld) {
    return sampleRogueHeight3D(rogueWorld, wx, wz);
  }

  // Gentle, broad continental landforms for legacy non-geo fallback
  const qx = fbm2D(wx * 0.0075 + 3.1, wz * 0.0075 - 2.4, 3) * 28.0;
  const qz = fbm2D(wx * 0.0075 - 7.8, wz * 0.0075 + 5.2, 3) * 28.0;
  const sx = wx + qx;
  const sz = wz + qz;

  const cont = fbm2D(sx * 0.009 + 12.4, sz * 0.009 - 8.7, 4) * 2.0;
  const hills = fbm2D(sx * 0.018 - 4.3, sz * 0.018 + 19.1, 3) * 1.35;
  const ridge = ridgedFbm2D(sx * 0.011 + 23.0, sz * 0.011 - 14.5, 4);

  const spawnDist = Math.hypot(wx, wz);
  const spawnDry = 1.0 - smoothstep(14.0, 32.0, spawnDist);

  const lakeMask = 1.0 - smoothstep(-0.68, -0.32, cont);
  const mountainMask = smoothstep(0.26, 0.76, cont);

  let elev =
    1.65 +
    cont * 2.45 +
    hills * 0.85 +
    mountainMask * (ridge * 6.6 + 1.2) -
    lakeMask * 2.4;

  if (elev < 0) elev = Math.max(-2.5, elev * 0.65);

  if (spawnDry > 0) {
    const gentleMeadow = 1.2 + hills * 0.35;
    elev = elev * (1.0 - spawnDry) + Math.max(elev, gentleMeadow) * spawnDry;
  }

  // Pure random wilderness rogue runs have NO real-world city plateaus (Shanghai/Beijing/Tokyo)!
  if (isRogueWildernessMode3D()) {
    return elev;
  }

  for (let i = 0; i < WORLD_TOWNS_3D.length; i++) {
    const t = WORLD_TOWNS_3D[i];
    const d = Math.hypot(wx - t.x, wz - t.z);
    if (d <= 38) {
      return t.plateauY;
    }
    const outerR = t.plazaRadius + 24;
    if (d < outerR) {
      const zoneMask = 1.0 - smoothstep(t.plazaRadius - 6, outerR, d);
      const gentleCitySlope =
        t.plateauY +
        Math.sin((wx - t.x) * 0.0085 + t.seed) * 0.65 +
        Math.cos((wz - t.z) * 0.0085 - t.seed) * 0.65;
      const plazaFlat = 1.0 - smoothstep(38, 56, d);
      const cityTargetY = gentleCitySlope * (1.0 - plazaFlat) + t.plateauY * plazaFlat;
      const dryElev = Math.max(elev, WATER_LEVEL_3D + 0.95);
      const safeElev = elev * (1.0 - zoneMask) + dryElev * zoneMask;
      elev = safeElev * (1.0 - zoneMask * 0.88) + cityTargetY * (zoneMask * 0.88);
    }
  }
  return elev;
}

// ============================================================================
// ACTIVE TOWN STREET, BRIDGE & RAIL SPATIAL INDEX (O(1) 32m Bucket Grid)
// Unifies roadbed terrain grading, 1:1 walkable asphalt/bridge deck height,
// and strict exclusion of wild trees/rocks/signposts from ALL paved roads!
// ============================================================================
interface IndexedTownStreetEntry {
  seg: TownStreetSeg;
  halfW: number;
  walkHalfW: number;
  townCenterX: number;
  townCenterZ: number;
}

interface IndexedRailEntry {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

const TOWN_STREET_GRID_CELL = 32;
const activeStreetBuckets = new Map<string, IndexedTownStreetEntry[]>();
const activeRailBuckets = new Map<string, IndexedRailEntry[]>();
const activeFoundationBuckets = new Map<string, FoundationPlan[]>();
const activeFoundationPlans = new Map<string, FoundationPlan>();
const activeFoundationLotIds = new Set<string>();
const activeUrbanRegions:UrbanRegion[]=[];
export function getBuildingFoundationPlan3D(id:string):FoundationPlan|undefined{return activeFoundationPlans.get(id)}
export function getUrbanRegions3D():readonly UrbanRegion[]{return activeUrbanRegions}
export function urbanGroundWeight3D(x:number,z:number):number{return urbanGroundWeight(activeUrbanRegions,x,z)}
export function isUrbanWildTreeExcluded3D(x:number,z:number):boolean{return isUrbanWildTreeExcluded(activeUrbanRegions,x,z)}

export function registerActiveTownRoadLayouts3D(
  specs: {
    id: string;
    name: string;
    x: number;
    z: number;
    seed: number;
    plazaRadius: number;
    plateauY?: number;
    landmarkCityId?: string;
  }[],
): boolean {
  const previousPlans=new Map(activeFoundationPlans);
  const previousLotIds=new Set(activeFoundationLotIds);
  activeStreetBuckets.clear();
  activeRailBuckets.clear();
  activeFoundationBuckets.clear();activeFoundationPlans.clear();activeFoundationLotIds.clear();activeUrbanRegions.length=0;
  const allLots:ReturnType<typeof generateTownLayout>['lots']=[];

  for (const spec of specs) {
    const layout = generateTownLayout({
      id: spec.id,
      name: spec.name,
      x: spec.x,
      z: spec.z,
      seed: spec.seed,
      plazaRadius: spec.plazaRadius,
      plateauY: spec.plateauY ?? 1.65,
      landmarkCityId: spec.landmarkCityId,
    });
    allLots.push(...layout.lots);
    for(const lot of layout.lots)activeFoundationLotIds.add(lot.id);
    if(spec.landmarkCityId||spec.id.startsWith('city_')||spec.id.startsWith('geo_city_'))activeUrbanRegions.push(buildUrbanRegion(layout,spec.plazaRadius));

    for (const seg of layout.streets) {
      const midDist = Math.hypot((seg.x1 + seg.x2) * 0.5 - spec.x, (seg.z1 + seg.z2) * 0.5 - spec.z);
      if (!seg.isBridge && midDist > 4200) continue;
      const maxWidth = Math.max(seg.width, seg.widthStart ?? seg.width, seg.widthEnd ?? seg.width);
      const halfW = maxWidth * 0.5;
      const walkHalfW = seg.kind==='alley' ? halfW : roadSidewalkOuterHalfWidth(maxWidth);
      const pad = walkHalfW + 10.0;
      const gx0 = Math.floor((Math.min(seg.x1, seg.x2) - pad) / TOWN_STREET_GRID_CELL);
      const gx1 = Math.floor((Math.max(seg.x1, seg.x2) + pad) / TOWN_STREET_GRID_CELL);
      const gz0 = Math.floor((Math.min(seg.z1, seg.z2) - pad) / TOWN_STREET_GRID_CELL);
      const gz1 = Math.floor((Math.max(seg.z1, seg.z2) + pad) / TOWN_STREET_GRID_CELL);
      const entry: IndexedTownStreetEntry = {
        seg,
        halfW,
        walkHalfW,
        townCenterX: spec.x,
        townCenterZ: spec.z,
      };
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const k = `${gx},${gz}`;
          let arr = activeStreetBuckets.get(k);
          if (!arr) {
            arr = [];
            activeStreetBuckets.set(k, arr);
          }
          arr.push(entry);
        }
      }
    }

    for (const rl of layout.rail) {
      const pad = 10.0;
      const gx0 = Math.floor((Math.min(rl.x1, rl.x2) - pad) / TOWN_STREET_GRID_CELL);
      const gx1 = Math.floor((Math.max(rl.x1, rl.x2) + pad) / TOWN_STREET_GRID_CELL);
      const gz0 = Math.floor((Math.min(rl.z1, rl.z2) - pad) / TOWN_STREET_GRID_CELL);
      const gz1 = Math.floor((Math.max(rl.z1, rl.z2) + pad) / TOWN_STREET_GRID_CELL);
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const k = `${gx},${gz}`;
          let arr = activeRailBuckets.get(k);
          if (!arr) {
            arr = [];
            activeRailBuckets.set(k, arr);
          }
          arr.push(rl);
        }
      }
    }
  }

  // First sample unmodified, road-graded terrain for every footprint. Register
  // all plans only afterward so neighboring buildings do not bias sampling.
  clearTerrainHeightCache3D();
  const plans:FoundationPlan[]=[];
  for(const lot of allLots){
    if(getTerrainHeight3D(lot.x,lot.z)<WATER_LEVEL_3D+.2)continue;
    const plan=planBuildingFoundation(lot,getTerrainHeight3D);plan.target=Math.max(WATER_LEVEL_3D+.2,plan.target);plans.push(plan);
  }
  for(const plan of plans){
    activeFoundationPlans.set(plan.id,plan);
    const pad=Math.hypot(plan.halfW,plan.halfD)+plan.padding+plan.transition;
    for(let gx=Math.floor((plan.x-pad)/TOWN_STREET_GRID_CELL);gx<=Math.floor((plan.x+pad)/TOWN_STREET_GRID_CELL);gx++)for(let gz=Math.floor((plan.z-pad)/TOWN_STREET_GRID_CELL);gz<=Math.floor((plan.z+pad)/TOWN_STREET_GRID_CELL);gz++){
      const key=`${gx},${gz}`,list=activeFoundationBuckets.get(key)??[];list.push(plan);activeFoundationBuckets.set(key,list);
    }
  }
  clearTerrainHeightCache3D();
  return [...previousPlans].some(([id,previous])=>{const plan=activeFoundationPlans.get(id);return !plan||previous.mode!==plan.mode||Math.abs(previous.target-plan.target)>.08})||plans.some(plan=>previousLotIds.has(plan.id)&&!previousPlans.has(plan.id));
}

function getNearestTownStreetHit3D(
  wx: number,
  wz: number,
  includeBridges: boolean,
): { entry: IndexedTownStreetEntry; dist: number; qx: number; qz: number; t: number } | null {
  const gx = Math.floor(wx / TOWN_STREET_GRID_CELL);
  const gz = Math.floor(wz / TOWN_STREET_GRID_CELL);
  const bucket = activeStreetBuckets.get(`${gx},${gz}`);
  if (!bucket || bucket.length === 0) return null;

  let best: { entry: IndexedTownStreetEntry; dist: number; qx: number; qz: number; t: number } | null = null;
  let bestClearance = 9999;

  for (let i = 0; i < bucket.length; i++) {
    const e = bucket[i];
    if (!includeBridges && e.seg.isBridge) continue;
    const vx = e.seg.x2 - e.seg.x1;
    const vz = e.seg.z2 - e.seg.z1;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, ((wx - e.seg.x1) * vx + (wz - e.seg.z1) * vz) / lenSq)) : 0;
    const qx = e.seg.x1 + vx * t;
    const qz = e.seg.z1 + vz * t;
    const dist = Math.hypot(wx - qx, wz - qz);
    const clearance = dist - e.walkHalfW;
    if (clearance < bestClearance) {
      bestClearance = clearance;
      best = { entry: e, dist, qx, qz, t };
    }
  }
  return best;
}

/**
 * Returns `true` if `(wx, wz)` falls on or beside ANY paved road, highway, bridge, or railway track
 * — preventing wild trees, rocks, bushes, flowers, mushrooms & random signposts from EVER spawning on roads!
 */
export function isNearAnyRoadOrRailForFlora3D(wx: number, wz: number, extraPad = 0): boolean {
  if (isRogueWildernessMode3D()) return false;
  if (getActiveGeoTerrainOrigin() !== null) {
    if (getNearestGeoHighwayDist3D(wx, wz) < HIGHWAY_ROAD_WIDTH_3D * 0.5 + 6.8 + extraPad) {
      return true;
    }
  } else {
    if (isOnInterTownRoad3D(wx, wz, 15.5 + extraPad)) {
      return true;
    }
    for (let i = 0; i < WORLD_RAIL_SEGMENTS_3D.length; i++) {
      const [ax, az, bx, bz] = WORLD_RAIL_SEGMENTS_3D[i];
      if (nearestPointOnSeg2D(wx, wz, ax, az, bx, bz).dist < 7.5 + extraPad) return true;
    }
  }

  const stHit = getNearestTownStreetHit3D(wx, wz, true);
  if (stHit && stHit.dist < stHit.entry.halfW + 5.6 + extraPad) {
    return true;
  }

  const gx = Math.floor(wx / TOWN_STREET_GRID_CELL);
  const gz = Math.floor(wz / TOWN_STREET_GRID_CELL);
  const rails = activeRailBuckets.get(`${gx},${gz}`);
  if (rails) {
    for (let i = 0; i < rails.length; i++) {
      const r = rails[i];
      if (nearestPointOnSeg2D(wx, wz, r.x1, r.z1, r.x2, r.z2).dist < 7.5 + extraPad) return true;
    }
  }
  return false;
}

// Zero-allocation 131,072-entry direct-mapped spatial height cache (0.5m resolution) — eliminates 37,000+ redundant DEM/river evaluations when shifting terrain chunks!
const TERRAIN_CACHE_MASK = (1 << 17) - 1;
const TERRAIN_CACHE_KX = new Int32Array(1 << 17).fill(0x7fffffff);
const TERRAIN_CACHE_KZ = new Int32Array(1 << 17).fill(0x7fffffff);
const TERRAIN_CACHE_VAL = new Float32Array(1 << 17);

export function clearTerrainHeightCache3D(): void {
  TERRAIN_CACHE_KX.fill(0x7fffffff);
}
const unsubTerrainDemCache = subscribeGeoDemLoaded(clearTerrainHeightCache3D);
const tacticsViteHot = (import.meta as unknown as { hot?: { dispose: (cb: () => void) => void } }).hot;
if (tacticsViteHot) {
  tacticsViteHot.dispose(() => {
    unsubTerrainDemCache();
  });
}

/** Existing terrain and road grading, before any building foundation work. */
export function getTerrainBeforeFoundation3D(wx:number,wz:number):number {
  const sx = Math.round(wx*2)*.5;
  const sz = Math.round(wz*2)*.5;
  let elev = getRawNaturalTerrainHeight3D(sx, sz);
  // Roadbed grading must not fill a river beneath a bridge or a riverbank.
  if (elev <= WATER_LEVEL_3D) return elev;
  if (isRogueWildernessMode3D()) return elev;

  if (getActiveGeoTerrainOrigin() === null) {
    const proj = getNearestRoadProjection3D(sx, sz);
    if (proj.dist < 22.0) {
      let centerElev = getRawNaturalTerrainHeight3D(proj.qx, proj.qz);
      if (centerElev > MOUNTAIN_TUNNEL_FLOOR_Y + 0.35) {
        centerElev = MOUNTAIN_TUNNEL_FLOOR_Y;
      }
      if (centerElev > WATER_LEVEL_3D + 0.15) {
        const gradeBlend = 1.0 - smoothstep(11.6, 22.0, proj.dist);
        elev = elev * (1.0 - gradeBlend) + centerElev * gradeBlend;
      } else if (elev > MOUNTAIN_TUNNEL_FLOOR_Y + 0.35 && proj.dist < 16.5) {
        const cut = 1.0 - smoothstep(10.5, 16.5, proj.dist);
        elev = elev * (1.0 - cut) + MOUNTAIN_TUNNEL_FLOOR_Y * cut;
      }
    }
  } else {
    // 1. Grade Real-Earth Inter-City Highway roadbeds flat side-to-side (so slopes never bury half the road or player!)
    const hwyHalfW = HIGHWAY_ROAD_WIDTH_3D * 0.5;
    const hwyProj = getNearestGeoHighwayProjection3D(sx, sz);
    if (hwyProj && hwyProj.dist < hwyHalfW + 8.5) {
      const centerElev = getRawNaturalTerrainHeight3D(hwyProj.qx, hwyProj.qz);
      if (centerElev > WATER_LEVEL_3D + 0.22) {
        const gradeBlend = 1.0 - smoothstep(hwyHalfW + 1.4, hwyHalfW + 8.5, hwyProj.dist);
        elev = elev * (1.0 - gradeBlend) + centerElev * gradeBlend;
      }
    }
    // 2. Grade Mounted City Street roadbeds flat side-to-side across hills & gentle slopes!
    const stHit = getNearestTownStreetHit3D(sx, sz, false);
    if (stHit && stHit.dist < stHit.entry.halfW + 5.5) {
      const centerElev = getRawNaturalTerrainHeight3D(stHit.qx, stHit.qz);
      if (centerElev > WATER_LEVEL_3D + 0.18) {
        const gradeBlend = 1.0 - smoothstep(stHit.entry.halfW + 0.9, stHit.entry.halfW + 5.5, stHit.dist);
        elev = elev * (1.0 - gradeBlend) + centerElev * gradeBlend;
      }
    }
  }

  return elev;
}

export function getTerrainHeight3D(wx: number, wz: number): number {
  const qxInt = Math.round(wx * 2);
  const qzInt = Math.round(wz * 2);
  const slot = (Math.imul(qxInt, 73856093) ^ Math.imul(qzInt, 19349663)) & TERRAIN_CACHE_MASK;
  if (TERRAIN_CACHE_KX[slot] === qxInt && TERRAIN_CACHE_KZ[slot] === qzInt) {
    return TERRAIN_CACHE_VAL[slot];
  }
  const sx=qxInt*.5,sz=qzInt*.5;
  let elev=getTerrainBeforeFoundation3D(sx,sz);
  // Keep roads and shorelines authoritative, grade only dry ground around a
  // building footprint, and ease the pad into the surrounding heightfield.
  const foundations=activeFoundationBuckets.get(`${Math.floor(sx/TOWN_STREET_GRID_CELL)},${Math.floor(sz/TOWN_STREET_GRID_CELL)}`);
  if(foundations?.length&&elev>WATER_LEVEL_3D+.12){
    const street=getNearestTownStreetHit3D(sx,sz,false);
    const clearance=street?street.dist-street.entry.walkHalfW:Infinity;
    let roadWeight=street?smoothstep(0,1.2,clearance):1;
    const highway=getActiveGeoTerrainOrigin()?getNearestGeoHighwayProjection3D(sx,sz):null;
    const highwayClearance=highway?highway.dist-roadSidewalkOuterHalfWidth(HIGHWAY_ROAD_WIDTH_3D):getActiveGeoTerrainOrigin()?Infinity:getNearestRoadDist3D(sx,sz)-roadSidewalkOuterHalfWidth(22);
    roadWeight=Math.min(roadWeight,smoothstep(0,1.2,highwayClearance))*smoothstep(WATER_LEVEL_3D+.12,WATER_LEVEL_3D+.5,elev);
    elev=gradeFoundationHeight(elev,sx,sz,foundations,roadWeight);
  }
  elev += sampleActiveTerrainCraterOffset3D(sx, sz, elev);

  TERRAIN_CACHE_KX[slot] = qxInt;
  TERRAIN_CACHE_KZ[slot] = qzInt;
  TERRAIN_CACHE_VAL[slot] = elev;
  return elev;
}

/**
 * Shared 1:1 Exact Surface Height for 3D Inter-City Highways & Highway Water Bridges!
 * Used identically by `interCityHighway3D.ts` mesh vertices AND `getWalkableSurfaceHeight3D`
 * so the player NEVER sinks underneath a highway or hits a sudden bridge cliff!
 */
export function getExactHighwayStationDeckY3D(
  centerQx: number,
  centerQz: number,
  dirX: number,
  dirZ: number,
  lateralFrac01: number,
  getGround: (x: number, z: number) => number = getTerrainHeight3D,
): { deckY: number; bridgeBlend: number } {
  const g0 = getGround(centerQx, centerQz);
  const gM14 = getGround(centerQx - dirX * 14.0, centerQz - dirZ * 14.0);
  const gM7 = getGround(centerQx - dirX * 7.0, centerQz - dirZ * 7.0);
  const gP7 = getGround(centerQx + dirX * 7.0, centerQz + dirZ * 7.0);
  const gP14 = getGround(centerQx + dirX * 14.0, centerQz + dirZ * 14.0);
  const minAlong = Math.min(g0, gM14, gM7, gP7, gP14);

  // Smooth 14m approach ramp up onto river/lake highway bridges (zero sudden step!)
  const bridgeBlend = 1.0 - smoothstep(WATER_LEVEL_3D + 0.16, WATER_LEVEL_3D + 0.92, minAlong);
  const onshoreEdgeY = Math.max(WATER_LEVEL_3D + 0.26, g0 + 0.16);
  const bridgeDeckY = Math.max(BRIDGE_DECK_Y_3D, 1.92, onshoreEdgeY);
  const edgeY = onshoreEdgeY + (bridgeDeckY - onshoreEdgeY) * bridgeBlend;
  const crownOffset = 0.035 * (1.0 - Math.max(0, Math.min(1, lateralFrac01)));
  return { deckY: edgeY + crownOffset, bridgeBlend };
}

/**
 * Shared 1:1 Exact Surface Height for City Bridges (`buildModernCityBridge3D`)!
 * Smoothly arches from exact onshore street elevation at `t=0` and `t=1` up to `midDeckY` over the river.
 */
export function computeCityBridgeDeckWorldY3D(
  seg: TownStreetSeg,
  baseY: number,
  tClamped: number,
  getGround: (x: number, z: number) => number = getTerrainHeight3D,
): number {
  const end1Y = roadSurfaceY(seg.x1,seg.z1,getGround,WATER_LEVEL_3D);
  const end2Y = roadSurfaceY(seg.x2,seg.z2,getGround,WATER_LEVEL_3D);
  const linearEndY = end1Y + (end2Y - end1Y) * tClamped;
  const peakDeckY = Math.max(WATER_LEVEL_3D + 0.95, baseY + 0.24, Math.max(end1Y, end2Y) + 0.28);
  const arch = smoothstep(0.0, 0.22, tClamped) * smoothstep(0.0, 0.22, 1.0 - tClamped);
  return linearEndY + (peakDeckY - linearEndY) * arch;
}

/** Match the full road cross-section at both bridge ends, then ease to the deck. */
export function computeCityBridgeSurfaceWorldY3D(seg:TownStreetSeg,baseY:number,t:number,x:number,z:number,getGround:(x:number,z:number)=>number=getTerrainHeight3D):number {
  const along=Math.max(0,Math.min(1,t));
  const blend=smoothstep(0,.22,along)*smoothstep(0,.22,1-along);
  const approach=roadSurfaceY(x,z,getGround,WATER_LEVEL_3D);
  const deck=computeCityBridgeDeckWorldY3D(seg,baseY,along,getGround);
  return approach+(deck-approach)*blend;
}

export interface WalkableStairAndFloorZone3D {
  cx: number;
  cz: number;
  rotY: number;
  baseY: number;
  halfW: number;
  halfD: number;
  upperFloorOffsetY: number; // e.g. 5.0m above baseY
  stairMinX: number;
  stairMaxX: number;
  stairBottomZ: number; // local Z at bottom of stairs (1F)
  stairTopZ: number;    // local Z at top of stairs (2F)
  openingMinX: number;
  openingMaxX: number;
  openingMinZ: number;
  openingMaxZ: number;
  switchback?: import('../world3d/walkInStairPlan3D').SwitchbackStairPlan3D;
  balcony?: {minX:number;maxX:number;minZ:number;maxZ:number};
}

let activeBuildingFloorZones3D: WalkableStairAndFloorZone3D[] = [];
export function setWalkableBuildingFloorZones3D(zones: WalkableStairAndFloorZone3D[]): void {
  activeBuildingFloorZones3D = zones;
}

/**
 * Walkable surface height for Player, Followers & Enemies:
 * - Supports REAL 2-Story Walkable Staircases & 2nd-Floor Slabs when `currentPy` is supplied!
 * - Elevates smoothly onto Bridge Decks over rivers & lakes
 * - Matches paved urban road/plaza thickness so characters ALWAYS stand ON TOP of asphalt & floors!
 */
export function getWalkableSurfaceHeight3D(wx: number, wz: number, currentPy?: number): number {
  // Check real 3D player-carved mountain tunnels first so Red, followers & enemies walk cleanly UNDER mountain roofs!
  const tunnelFloorY = sampleActiveTunnelWalkableHeight3D(wx, wz, currentPy);
  if (tunnelFloorY !== null) {
    return tunnelFloorY;
  }
  // Check 2-Story Building Staircases & 2F Floor Slabs first when entity height `currentPy` is known!
  if (currentPy !== undefined && activeBuildingFloorZones3D.length > 0) {
    for (let i = 0; i < activeBuildingFloorZones3D.length; i++) {
      const z = activeBuildingFloorZones3D[i];
      const dx = wx - z.cx;
      const dz = wz - z.cz;
      if (Math.abs(dx) > z.halfW + 6 && Math.abs(dz) > z.halfD + 6) continue;
      const cos = Math.cos(z.rotY);
      const sin = Math.sin(z.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) > z.halfW || Math.abs(lz) > z.halfD) {
        const b=z.balcony, upper=z.baseY+z.upperFloorOffsetY;
        if(b&&lx>=b.minX&&lx<=b.maxX&&lz>=b.minZ&&lz<=b.maxZ&&currentPy>=upper-1.45)return upper;
        continue;
      }

      const floor1Y = z.baseY + 0.18;
      const floor2Y = z.baseY + z.upperFloorOffsetY;

      // A switchback has overlapping flights on different levels. Select only
      // a surface the actor can actually reach, including its turn landings.
      if (z.switchback) {
        const candidates:number[]=[];
        for (const flight of z.switchback.flights) {
          if(lx<flight.minX||lx>flight.maxX||lz<Math.min(flight.startZ,flight.endZ)-.15||lz>Math.max(flight.startZ,flight.endZ)+.15) continue;
          const t=Math.max(0,Math.min(1,(lz-flight.startZ)/(flight.endZ-flight.startZ)));
          candidates.push(z.baseY+.16+flight.fromY+(flight.toY-flight.fromY)*t);
        }
        for(const landing of z.switchback.landings) {
          if(lx>=landing.minX&&lx<=landing.maxX&&lz>=landing.minZ&&lz<=landing.maxZ) candidates.push(z.baseY+.16+landing.y);
        }
        const reachable=candidates.filter(y=>currentPy>=y-1.0&&currentPy<=y+1.0).sort((a,b)=>Math.abs(a-currentPy)-Math.abs(b-currentPy));
        if(reachable.length) return reachable[0];
      }
      // Legacy straight stairs continue to work for older building zones.
      const zLo = Math.min(z.stairBottomZ, z.stairTopZ);
      const zHi = Math.max(z.stairBottomZ, z.stairTopZ);
      if (!z.switchback && lx >= z.stairMinX && lx <= z.stairMaxX && lz >= zLo - 0.8 && lz <= zHi + 0.8) {
        const span = z.stairTopZ - z.stairBottomZ || 1;
        const t = Math.max(0, Math.min(1, (lz - z.stairBottomZ) / span));
        const rampY = floor1Y + (floor2Y - floor1Y) * t;
        // Engage staircase if entity is within vertical reach of the ramp (so walking *under* high stairs on 1F stays on 1F!)
        if (currentPy >= rampY - 1.35 && currentPy <= floor2Y + 2.5) {
          return rampY;
        }
      }

      // 2. On the 2nd-Floor Slab (excluding the stairwell opening)?
      const inOpening =
        lx > z.openingMinX &&
        lx < z.openingMaxX &&
        lz > z.openingMinZ &&
        lz < z.openingMaxZ;
      if (!inOpening && currentPy >= floor2Y - 1.45) {
        return floor2Y;
      }
      return floor1Y;
    }
  }

  const ground = getTerrainHeight3D(wx, wz) + sampleActiveWalkableSnowOffset3D(wx, wz);
  const activeGeo = getActiveGeoTerrainOrigin();
  const visibleGround = renderedTerrainHeight(wx,wz);
  const visibleOutdoorFloor=(floor:number)=>Math.max(floor,visibleGround===undefined?-Infinity:visibleGround+ROAD_WALK_CLEARANCE);
  // City sidewalks and road tiles share their exact vertex interpolation with
  // the generated road mesh, in both geographic and ordinary game modes.
  const townHit = getNearestTownStreetHit3D(wx, wz, true);
  if (townHit && townHit.dist <= townHit.entry.walkHalfW + 1.5) {
    if (townHit.entry.seg.isBridge) {
      const baseY = getTerrainHeight3D(townHit.entry.townCenterX, townHit.entry.townCenterZ);
      const deck = computeCityBridgeSurfaceWorldY3D(townHit.entry.seg, baseY, townHit.t,wx,wz,getTerrainHeight3D) + .07;
      // A ground-level character beneath an overpass must remain underneath.
      if (deck <= ground + 1) return visibleOutdoorFloor(deck);
      if (currentPy === undefined || currentPy >= deck - 1) return deck;
      const below = getNearestTownStreetHit3D(wx, wz, false);
      if(below&&below.dist<=below.entry.walkHalfW+1.5)return visibleOutdoorFloor(roadSurfaceY(wx,wz,getTerrainHeight3D,WATER_LEVEL_3D)+ROAD_WALK_CLEARANCE);
    } else {
      return visibleOutdoorFloor(roadSurfaceY(wx, wz, getTerrainHeight3D, WATER_LEVEL_3D) + ROAD_WALK_CLEARANCE);
    }
  }
  if (!activeGeo) {
    if (isRogueWildernessMode3D()) {
      return visibleOutdoorFloor(ground);
    }
    const roadDist = getNearestRoadDist3D(wx, wz);
    const roadWalkHalfW = roadSidewalkOuterHalfWidth(22) + .75;
    if (roadDist < roadWalkHalfW && ground < BRIDGE_DECK_Y_3D) {
      if (ground <= WATER_LEVEL_3D + 0.25) {
        return BRIDGE_DECK_Y_3D + 0.06;
      }
      const rampT = 1.0 - smoothstep(WATER_LEVEL_3D + 0.25, BRIDGE_DECK_Y_3D, ground);
      return ground * (1 - rampT) + (BRIDGE_DECK_Y_3D + 0.06) * rampT;
    }
    if (roadDist < roadWalkHalfW) {
      return ground + 0.10;
    }
    for (let i = 0; i < WORLD_TOWNS_3D.length; i++) {
      const t = WORLD_TOWNS_3D[i];
      if (Math.hypot(wx - t.x, wz - t.z) < t.plazaRadius) {
        return visibleOutdoorFloor(ground + 0.14);
      }
    }
  } else {
    // Active Real-Earth Cities + Walkable Inter-City Highway Network (1:1 unified surface height!):
    const geoCityId = activeGeo.startCityId ?? 'shanghai';
    if (isOnShanghaiBridgeLocal(wx, wz, geoCityId)) {
      return Math.max(ground + 0.16, 1.92);
    }

    const hwyHalfW = HIGHWAY_ROAD_WIDTH_3D * 0.5;
    const hwyProj = getNearestGeoHighwayProjection3D(wx, wz);
    if (hwyProj && hwyProj.dist <= roadSidewalkOuterHalfWidth(HIGHWAY_ROAD_WIDTH_3D) + 0.85) {
      const latFrac = Math.min(1, hwyProj.dist / hwyHalfW);
      const { deckY } = getExactHighwayStationDeckY3D(
        hwyProj.qx,
        hwyProj.qz,
        hwyProj.dirX,
        hwyProj.dirZ,
        latFrac,
        getTerrainHeight3D,
      );
      return Math.max(deckY + 0.02, ground >= WATER_LEVEL_3D ? ground + 0.16 : deckY + 0.02);
    }

    // Dry paved city plazas & parks sit flush at ground + 0.16 across dry landmass!
    if (Math.hypot(wx, wz) < 860 && ground >= WATER_LEVEL_3D) {
      return visibleOutdoorFloor(ground + 0.16);
    }
  }
  return ground>=WATER_LEVEL_3D?visibleOutdoorFloor(ground):ground;
}

/** Deterministically discover distinct organic lake centers from the live procedural heightfield! */
function discoverOrganicLakes3D(): { cx: number; cz: number; radius: number }[] {
  const found: { cx: number; cz: number; radius: number }[] = [];
  const step = 12;
  for (let gz = -96; gz <= 96; gz += step) {
    for (let gx = -96; gx <= 96; gx += step) {
      if (Math.hypot(gx, gz) < 22) continue;
      if (getTerrainHeight3D(gx, gz) < WATER_LEVEL_3D - 0.55) {
        if (found.every((f) => Math.hypot(f.cx - gx, f.cz - gz) > 38)) {
          found.push({ cx: gx, cz: gz, radius: 14 });
          if (found.length >= 6) return found;
        }
      }
    }
  }
  return found.length > 0 ? found : [{ cx: -42, cz: -36, radius: 14 }];
}

export const LAKE_BASINS_3D: { cx: number; cz: number; radius: number }[] = discoverOrganicLakes3D();

/** Checks if a world point lies inside natural procedural lake/river water */
export function isInsideLake3D(wx: number, wz: number): boolean {
  return getTerrainHeight3D(wx, wz) < WATER_LEVEL_3D;
}

export type SurvivorsGameMode = 'story' | 'endless';
export type DifficultyId = 'easy' | 'normal' | 'hard' | 'nightmare';

export interface DifficultyMeta {
  id: DifficultyId;
  label: string;
  rewardMult: number;
  enemyHpMult: number;
  enemyDmgMult: number;
  /** Multiplier on wild monster spawn frequency (< 1 = slower/calmer spawns) */
  spawnRateMult: number;
  /** Max concurrent non-boss wild monsters in Rogue mode */
  maxWildCap: number;
  /** Multiplier on enemy & boss attack/projectile cooldown (> 1 = calmer barrage) */
  enemyAttackCdMult: number;
  /** Multiplier on enemy movement & lunge speed */
  enemySpeedMult: number;
  /** Multiplier on Guardian boss wait schedule (> 1 = arrives later) */
  guardianDelayMult: number;
  /** Gentle passive HP/s recovery for trainer & living followers */
  playerRegenPerSec: number;
  desc: string;
  badgeText: string;
}

export const DIFFICULTIES: DifficultyMeta[] = [
  {
    id: 'easy',
    label: '简单',
    rewardMult: 0.9,
    enemyHpMult: 0.52,
    enemyDmgMult: 0.55,
    spawnRateMult: 0.68,
    maxWildCap: 24,
    enemyAttackCdMult: 1.45,
    enemySpeedMult: 0.84,
    guardianDelayMult: 1.45,
    playerRegenPerSec: 2.2,
    desc: '轻松休闲体验 · 敌群血量 -48% / 攻击 -45% / 弹幕稀疏，自带缓慢回血',
    badgeText: '金币经验 ×0.9',
  },
  {
    id: 'normal',
    label: '普通',
    rewardMult: 1.0,
    enemyHpMult: 0.74,
    enemyDmgMult: 0.74,
    spawnRateMult: 0.82,
    maxWildCap: 30,
    enemyAttackCdMult: 1.22,
    enemySpeedMult: 0.92,
    guardianDelayMult: 1.2,
    playerRegenPerSec: 1.1,
    desc: '动态平衡体验 · 按队伍精灵数量与强度自动调节刷怪密度与曲线起点',
    badgeText: '金币经验 ×1',
  },
  {
    id: 'hard',
    label: '困难',
    rewardMult: 1.75,
    enemyHpMult: 1.45,
    enemyDmgMult: 1.38,
    spawnRateMult: 1.15,
    maxWildCap: 44,
    enemyAttackCdMult: 0.92,
    enemySpeedMult: 1.06,
    guardianDelayMult: 0.95,
    playerRegenPerSec: 0,
    desc: '敌群血量 +45% / 攻击 +38% · 精英远程弹幕更密集',
    badgeText: '金币经验 ×1.75',
  },
  {
    id: 'nightmare',
    label: '噩梦',
    rewardMult: 2.5,
    enemyHpMult: 2.35,
    enemyDmgMult: 1.95,
    spawnRateMult: 1.32,
    maxWildCap: 50,
    enemyAttackCdMult: 0.82,
    enemySpeedMult: 1.14,
    guardianDelayMult: 0.88,
    playerRegenPerSec: 0,
    desc: '敌群血量 +135% / 攻击 +95% · 炼狱高压极限试炼',
    badgeText: '金币经验 ×2.5',
  },
];

export interface MapRegionMeta {
  id: BiomeId;
  name: string;
  types: { label: string; color: string }[];
  desc: string;
  headerColor: string;
  targetSec: number;
  wildPool: SpeciesId[];
  guardians: [SpeciesId, SpeciesId, SpeciesId];
  bossSpecies: SpeciesId;
  bossName: string;
  bossTrainerKey: string;
  bossTrainerName: string;
  rewardCoins: number;
}

export const MAP_REGIONS: MapRegionMeta[] = [
  {
    id: 'verdant_forest',
    name: '青翠森林',
    types: [
      { label: '草', color: '#40c057' },
      { label: '虫', color: '#82c91e' },
      { label: '一般', color: '#adb5bd' },
      { label: '飞行', color: '#74c0fc' },
    ],
    desc: '一片生机盎然的茂密阶梯峡谷森林，盘踞着守护森林圣地的野生宝可梦。',
    headerColor: '#37a84f',
    targetSec: 120,
    wildPool: ['bulbasaur', 'caterpie', 'weedle', 'oddish', 'pidgey', 'clefairy', 'scyther', 'meowth', 'eevee', 'jigglypuff', 'pikachu', 'rattata', 'spearow', 'nidoranf', 'paras', 'venonat', 'bellsprout', 'farfetchd', 'exeggcute', 'lickitung', 'tangela', 'pinsir', ...EXPANSION_BIOME_POOLS.verdant_forest, ...NATIONAL_DEX_BIOME_POOLS.verdant_forest],
    guardians: ['bulbasaur', 'oddish', 'scyther'],
    bossSpecies: 'munchlax',
    bossName: '森林守护者·卡比兽',
    bossTrainerKey: 'tr_erika',
    bossTrainerName: '馆主 莉佳',
    rewardCoins: 100,
  },
  {
    id: 'rocky_desert',
    name: '岩石沙漠',
    types: [
      { label: '岩石', color: '#b08968' },
      { label: '地面', color: '#e09f3e' },
      { label: '火', color: '#f76707' },
    ],
    desc: '层叠红岩台地与炙热沙丘，馆主小刚与强韧的沙暴宝可梦在此布阵。',
    headerColor: '#d97724',
    targetSec: 150,
    wildPool: ['geodude', 'sandshrew', 'diglett', 'onix', 'cubone', 'rhyhorn', 'ponyta', 'machop', 'growlithe', 'vulpix', 'charmander', 'ekans', 'mankey', 'doduo', 'hitmonlee', 'hitmonchan', 'kangaskhan', 'tauros', ...EXPANSION_BIOME_POOLS.rocky_desert, ...NATIONAL_DEX_BIOME_POOLS.rocky_desert],
    guardians: ['onix', 'rhyhorn', 'aerodactyl'],
    bossSpecies: 'charmander',
    bossName: '沙丘守护者·喷火龙',
    bossTrainerKey: 'tr_brock',
    bossTrainerName: '馆主 小刚',
    rewardCoins: 140,
  },
  {
    id: 'storm_coast',
    name: '风暴海岸',
    types: [
      { label: '水', color: '#228be6' },
      { label: '电', color: '#f5b700' },
      { label: '飞行', color: '#74c0fc' },
    ],
    desc: '浪潮拍打的海崖与雷暴草坡，水系与电系精英在此轮番突袭。',
    headerColor: '#228be6',
    targetSec: 180,
    wildPool: ['magikarp', 'poliwag', 'slowpoke', 'shellder', 'horsea', 'staryu', 'lapras', 'magnemite', 'electabuzz', 'psyduck', 'squirtle', 'pidgey', 'pikachu', 'tentacool', 'krabby', 'voltorb', 'goldeen', 'vaporeon', 'jolteon', 'omanyte', 'kabuto', ...EXPANSION_BIOME_POOLS.storm_coast, ...NATIONAL_DEX_BIOME_POOLS.storm_coast],
    guardians: ['staryu', 'electabuzz', 'zapdos'],
    bossSpecies: 'squirtle',
    bossName: '海崖守护者·水箭龟',
    bossTrainerKey: 'tr_misty',
    bossTrainerName: '馆主 小霞',
    rewardCoins: 180,
  },
  {
    id: 'sky_glacier',
    name: '天空冰川',
    types: [
      { label: '冰', color: '#3bc9db' },
      { label: '龙', color: '#5c7cfa' },
      { label: '超能', color: '#ae3ec9' },
    ],
    desc: '高耸冰岩阶梯与皑皑雪原，传说冰鸟、龙系与超能强者守护着冰封圣地。',
    headerColor: '#1098ad',
    targetSec: 210,
    wildPool: ['lapras', 'shellder', 'slowpoke', 'abra', 'clefairy', 'chansey', 'porygon', 'aerodactyl', 'dratini', 'gastly', 'vulpix', 'zubat', 'seel', 'drowzee', 'mrmime', 'jynx', 'ditto', ...EXPANSION_BIOME_POOLS.sky_glacier, ...NATIONAL_DEX_BIOME_POOLS.sky_glacier],
    guardians: ['lapras', 'aerodactyl', 'articuno'],
    bossSpecies: 'dratini',
    bossName: '冰川守护者·快龙',
    bossTrainerKey: 'tr_blue',
    bossTrainerName: '劲敌 小茂',
    rewardCoins: 240,
  },
  {
    id: 'cinnabar_isle',
    name: '红莲火山',
    types: [
      { label: '火', color: '#e03131' },
      { label: '幽灵', color: '#7950f2' },
      { label: '超能', color: '#ae3ec9' },
    ],
    desc: '黑曜石熔岩裂谷与赤红天空，传说火焰鸟、超梦与关都顶尖强者的终极试炼场。',
    headerColor: '#c92a2a',
    targetSec: 240,
    wildPool: ['vulpix', 'growlithe', 'ponyta', 'magmar', 'nidoran', 'rhyhorn', 'electabuzz', 'porygon', 'abra', 'machop', 'gastly', 'charmander', 'magikarp', 'dratini', 'grimer', 'koffing', 'flareon', ...EXPANSION_BIOME_POOLS.cinnabar_isle, ...NATIONAL_DEX_BIOME_POOLS.cinnabar_isle],
    guardians: ['magmar', 'moltres', 'mewtwo'],
    bossSpecies: 'mewtwo',
    bossName: '火山终极首领·超梦',
    bossTrainerKey: 'tr_ltsurge',
    bossTrainerName: '馆主 马志士',
    rewardCoins: 300,
  },
];

// Keep STORY_CHAPTERS alias for backwards compatibility with tests
export const STORY_CHAPTERS = MAP_REGIONS.slice(0, 3).map((r, i) => ({
  id: i + 1,
  title: `第${i + 1}章 · ${r.name}`,
  subtitle: r.desc,
  targetSec: r.targetSec,
  bossSpecies: r.bossSpecies,
  bossName: r.bossName,
  bossTrainerKey: r.bossTrainerKey,
  bossTrainerName: r.bossTrainerName,
  rewardCoins: r.rewardCoins,
}));

export interface LiveFollowerSummary {
  id: string;
  sourcePetId?: string;
  species: SpeciesId;
  name: string;
  level: number;
  sprite: string;
  skills: SurvivorSkillId[];
  /** Moves unlocked via starter / level-up rewards during the current run */
  unlockedSkills?: SurvivorSkillId[];
  skillUpgrades?: Partial<Record<SurvivorSkillId, { level: number; summary: string }>>;
}

export interface LiveRunTacticsBridge {
  inBattle: boolean;
  /** When true (Random Adventure without all-moves cheat), Tactics only allows equipping moves rewarded in this run */
  restrictSkillsToUnlocked?: boolean;
  regionName: string;
  diffLabel: string;
  hp: number;
  maxHp: number;
  xp: number;
  xpNeed: number;
  runLevel: number;
  elapsedSec: number;
  kills: number;
  totalDamage: number;
  coins: number;
  baseAtk: number;
  atkMult: number;
  followers: LiveFollowerSummary[];
  tactics: TacticalConfig;
  camPreset: 'wide' | 'close';
  onToggleFollower: (boxPetId: string) => void;
  onSetFollowerSkill: (followerId: string, slot: number, skillId: SurvivorSkillId) => void;
  onChangeTactics: (patch: Partial<TacticalConfig>) => void;
  onChangeCamPreset: (preset: 'wide' | 'close') => void;
  onResumeBattle: () => void;
  onSettleAndExit: () => void;
}

export interface EnemyTrainerSquadMember {
  species: SpeciesId;
  stage?: 'baby' | 'teen' | 'adult';
}

export type WildTrainerFaction = 'rocket' | 'friendly';

export interface EnemyTrainerRosterEntry {
  key: string;
  name: string;
  /** 'rocket' (villain organizations: Rocket / Magma / Aqua / Galactic) attacks on sight; 'friendly' is peaceful until interacted via Tab+E and projects a clear duel zone! */
  faction: WildTrainerFaction;
  /** Villain organization label for ambush alerts (e.g. '火箭队' | '火岩队' | '水舰队' | '银河队') */
  teamLabel?: string;
  /** Preferred biomes where this trainer naturally appears more often (empty = everywhere) */
  biomes?: BiomeId[];
  /** Minimum run elapsed seconds before this trainer enters the wild pool (0 = Stage 1+) */
  minElapsedSec?: number;
  sprite: string;
  guardSpecies: SpeciesId;
  /** Authentic Pokémon team this trainer sends out via Poké Ball throws */
  squad: EnemyTrainerSquadMember[];
  /** How many Pokémon this trainer commands simultaneously on the field */
  maxActive: number;
  isGymLeader?: boolean;
  sendOutQuote: string;
  defeatQuote: string;
  /** Friendly wild trainer greeting when chatting via Tab+E */
  friendlyChatQuote?: string;
  /** Friendly wild trainer gift/help line when exchanging supplies via Tab+E */
  friendlyAidQuote?: string;
}

export const ENEMY_TRAINER_ROSTER: EnemyTrainerRosterEntry[] = [
  // ==================== FACTION 1: VILLAIN ORGANIZATIONS (Attacks on Sight!) ====================
  // 1A. Team Rocket (Kanto — appears across all wildernesses!)
  {
    key: 'tr_rocket_grunt_m',
    name: '火箭队手下',
    faction: 'rocket',
    teamLabel: '火箭队',
    minElapsedSec: 0,
    sprite: '/sprites/people/rocket_m.png',
    guardSpecies: 'ekans',
    squad: [
      { species: 'ekans', stage: 'teen' },
      { species: 'zubat', stage: 'teen' },
      { species: 'koffing', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '站住小鬼！把你的稀有宝可梦通通交出来！',
    defeatQuote: '可恶……火箭队还会卷土重来的！',
  },
  {
    key: 'tr_rocket_grunt_f',
    name: '火箭队女队员',
    faction: 'rocket',
    teamLabel: '火箭队',
    minElapsedSec: 0,
    sprite: '/sprites/people/rocket_f.png',
    guardSpecies: 'meowth',
    squad: [
      { species: 'meowth', stage: 'teen' },
      { species: 'rattata', stage: 'teen' },
      { species: 'ekans', stage: 'adult' },
    ],
    maxActive: 2,
    sendOutQuote: '既然撞见了我们火箭队，就乖乖把宝可梦留下吧！',
    defeatQuote: '呜哇，好讨厌的感觉——！',
  },
  {
    key: 'tr_rocket_exec',
    name: '火箭队精锐干部',
    faction: 'rocket',
    teamLabel: '火箭队',
    minElapsedSec: 120,
    sprite: '/sprites/people/rocket_m.png',
    guardSpecies: 'houndour',
    squad: [
      { species: 'houndour', stage: 'teen' },
      { species: 'sneasel', stage: 'teen' },
      { species: 'koffing', stage: 'adult' },
    ],
    maxActive: 2,
    sendOutQuote: '哼，敢阻挠火箭队行动的家伙，直接碾碎！',
    defeatQuote: '啧……今天先撤退，记着这笔账！',
  },
  {
    key: 'tr_rocket_giovanni',
    name: '火箭队老大 坂木',
    faction: 'rocket',
    teamLabel: '火箭队',
    minElapsedSec: 240,
    sprite: '/sprites/people/giovanni.png',
    guardSpecies: 'rhyhorn',
    squad: [
      { species: 'meowth', stage: 'adult' },
      { species: 'nidoran', stage: 'adult' },
      { species: 'rhyhorn', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '不知天高地厚的小家伙……见识一下火箭队真正的力量吧！',
    defeatQuote: '哼……真是有意思的训练家，这次算你赢了。',
  },

  // 1B. Team Magma (Volcano & Rocky Desert specialists!)
  {
    key: 'tr_magma_grunt_m',
    name: '火岩队手下',
    faction: 'rocket',
    teamLabel: '火岩队',
    biomes: ['cinnabar_isle', 'rocky_desert'],
    minElapsedSec: 35,
    sprite: '/sprites/people/em_magma_m.png',
    guardSpecies: 'houndour',
    squad: [
      { species: 'houndour', stage: 'teen' },
      { species: 'zubat', stage: 'teen' },
      { species: 'vulpix', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '为了扩张大地，别挡在火岩队前面！受招吧！',
    defeatQuote: '唔……居然打乱了火岩队的考察计划！',
  },
  {
    key: 'tr_magma_grunt_f',
    name: '火岩队女队员',
    faction: 'rocket',
    teamLabel: '火岩队',
    biomes: ['cinnabar_isle', 'rocky_desert'],
    minElapsedSec: 55,
    sprite: '/sprites/people/em_magma_f.png',
    guardSpecies: 'growlithe',
    squad: [
      { species: 'growlithe', stage: 'teen' },
      { species: 'grimer', stage: 'teen' },
      { species: 'ponyta', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '闯入火岩队领地的闲杂人等，全部烧成灰吧！',
    defeatQuote: '可恶，快向赤焰松首领汇报！',
  },
  {
    key: 'tr_magma_maxie',
    name: '火岩队首领 赤焰松',
    faction: 'rocket',
    teamLabel: '火岩队',
    biomes: ['cinnabar_isle', 'rocky_desert'],
    minElapsedSec: 220,
    sprite: '/sprites/people/em_maxie.png',
    guardSpecies: 'magmar',
    squad: [
      { species: 'zubat', stage: 'adult' },
      { species: 'magmar', stage: 'adult' },
      { species: 'rhyhorn', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '你阻碍了人类与大地的进化大业……就由我亲自清除你！',
    defeatQuote: '不可思议……你的信念竟如此炽烈。',
  },

  // 1C. Team Aqua (Storm Coast specialists!)
  {
    key: 'tr_aqua_grunt_m',
    name: '水舰队手下',
    faction: 'rocket',
    teamLabel: '水舰队',
    biomes: ['storm_coast'],
    minElapsedSec: 35,
    sprite: '/sprites/people/em_aqua_m.png',
    guardSpecies: 'tentacool',
    squad: [
      { species: 'zubat', stage: 'teen' },
      { species: 'tentacool', stage: 'teen' },
      { species: 'krabby', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '哈哈！这片海岸已经归水舰队接管了，识相的快滚！',
    defeatQuote: '糟糕！被这小子掀翻船了！',
  },
  {
    key: 'tr_aqua_grunt_f',
    name: '水舰队女队员',
    faction: 'rocket',
    teamLabel: '水舰队',
    biomes: ['storm_coast'],
    minElapsedSec: 55,
    sprite: '/sprites/people/em_aqua_f.png',
    guardSpecies: 'horsea',
    squad: [
      { species: 'poliwag', stage: 'teen' },
      { species: 'shellder', stage: 'teen' },
      { species: 'horsea', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '让汹涌的海潮教训教训多管闲事的旅人吧！',
    defeatQuote: '呜……水梧桐大哥不会放过你的！',
  },
  {
    key: 'tr_aqua_archie',
    name: '水舰队首领 水梧桐',
    faction: 'rocket',
    teamLabel: '水舰队',
    biomes: ['storm_coast'],
    minElapsedSec: 220,
    sprite: '/sprites/people/em_archie.png',
    guardSpecies: 'lapras',
    squad: [
      { species: 'zubat', stage: 'adult' },
      { species: 'tentacool', stage: 'adult' },
      { species: 'lapras', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '哈哈哈！敢跟水舰队作对，就尝尝怒海狂涛的滋味吧！',
    defeatQuote: '痛快……没想到这片海上还有你这么硬气的家伙！',
  },

  // 1D. Team Galactic (Sky Glacier & High-Tech specialists!)
  {
    key: 'tr_galactic_grunt_m',
    name: '银河队手下',
    faction: 'rocket',
    teamLabel: '银河队',
    biomes: ['sky_glacier', 'rocky_desert'],
    minElapsedSec: 70,
    sprite: '/sprites/people/pt_galactic_m.png',
    guardSpecies: 'bronzor',
    squad: [
      { species: 'zubat', stage: 'teen' },
      { species: 'bronzor', stage: 'teen' },
      { species: 'murkrow', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '为了银河队的新世界计划，立刻没收你的宝可梦！',
    defeatQuote: '任务失败……请求撤回总部！',
  },
  {
    key: 'tr_galactic_grunt_f',
    name: '银河队女队员',
    faction: 'rocket',
    teamLabel: '银河队',
    biomes: ['sky_glacier', 'verdant_forest'],
    minElapsedSec: 90,
    sprite: '/sprites/people/pt_galactic_f.png',
    guardSpecies: 'sneasel',
    squad: [
      { species: 'sneasel', stage: 'teen' },
      { species: 'bronzor', stage: 'teen' },
      { species: 'gastly', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '别来打扰银河队的能量采集！给我消失！',
    defeatQuote: '怎么可能……你的羁绊能量超出仪器的上限了！',
  },
  {
    key: 'tr_galactic_cyrus',
    name: '银河队老大 赤日',
    faction: 'rocket',
    teamLabel: '银河队',
    biomes: ['sky_glacier'],
    minElapsedSec: 260,
    sprite: '/sprites/people/pt_cyrus.png',
    guardSpecies: 'sneasel',
    squad: [
      { species: 'houndour', stage: 'adult' },
      { species: 'sneasel', stage: 'adult' },
      { species: 'magikarp', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '感情只会造就不完美的世界……我将彻底粉碎你的反抗。',
    defeatQuote: '……心与羁绊的力量，竟然真能凌驾于逻辑之上吗。',
  },

  // ==================== FACTION 2: FRIENDLY WILD TRAINERS (Interactive via Tab+E, Clear-Zone Duels!) ====================
  // 2A. Everyday Outdoor Trainer Classes
  {
    key: 'tr_youngster',
    name: '短裤小子',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 0,
    sprite: '/sprites/trainers/youngster-ow.png',
    guardSpecies: 'meowth',
    squad: [
      { species: 'rattata', stage: 'baby' },
      { species: 'meowth', stage: 'teen' },
    ],
    maxActive: 1,
    sendOutQuote: '太好了！我们来堂堂正正比一场吧，我的搭档可不会输！',
    defeatQuote: '哇啊，我的小队全军覆没了……你真强！',
    friendlyChatQuote: '穿短裤既凉快又方便在草地上奔跑！随时欢迎找我切磋哦！',
    friendlyAidQuote: '出门在外互相照应！这瓶伤药和一点零花钱分你补给一下！',
  },
  {
    key: 'tr_lass',
    name: '迷你裙少女',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 0,
    sprite: '/sprites/trainers/lass-ow.png',
    guardSpecies: 'jigglypuff',
    squad: [
      { species: 'jigglypuff', stage: 'baby' },
      { species: 'vulpix', stage: 'teen' },
    ],
    maxActive: 1,
    sendOutQuote: '拜托你了！让大家看看可爱又厉害的招式！',
    defeatQuote: '输给你了呢，下次一定会赢回来！',
    friendlyChatQuote: '这片原野的风景真美呀，遇到温和的野生宝可梦还可以靠过去歇歇脚呢。',
    friendlyAidQuote: '你的伙伴们辛苦啦，让我帮大家简单擦药恢复一下元气吧！',
  },
  {
    key: 'tr_bug_catcher',
    name: '捕虫少年',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 0,
    sprite: '/sprites/people/bug_catcher.png',
    guardSpecies: 'caterpie',
    squad: [
      { species: 'caterpie', stage: 'teen' },
      { species: 'weedle', stage: 'adult' },
    ],
    maxActive: 1,
    sendOutQuote: '看招！我辛苦养大的虫系拍档可不弱哦！',
    defeatQuote: '唔哇！看来我还要多在森林里修行！',
    friendlyChatQuote: '听说森林里经常有成群结队出现的虫宝可梦，小心别被火箭队盯上了！',
    friendlyAidQuote: '刚才采到几颗新鲜树果，分你一颗补补体力吧！',
  },
  {
    key: 'tr_picnicker',
    name: '野餐少女',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 0,
    sprite: '/sprites/people/picnicker.png',
    guardSpecies: 'clefairy',
    squad: [
      { species: 'pikachu', stage: 'baby' },
      { species: 'clefairy', stage: 'teen' },
    ],
    maxActive: 1,
    sendOutQuote: '野餐后的热身赛开始啦！我会全力以赴的！',
    defeatQuote: '真是一场酣畅淋漓的对战，谢谢你！',
    friendlyChatQuote: '在野外和正规训练家对战时，周围的野生宝可梦都会礼貌退散不会来捣乱哦！',
    friendlyAidQuote: '刚泡好的花草茶和便当，快和你的宝可梦一起补充体力吧！',
  },
  {
    key: 'tr_hiker',
    name: '登山男',
    faction: 'friendly',
    biomes: ['rocky_desert', 'cinnabar_isle'],
    minElapsedSec: 0,
    sprite: '/sprites/people/hiker.png',
    guardSpecies: 'geodude',
    squad: [
      { species: 'geodude', stage: 'teen' },
      { species: 'machop', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '哈哈哈！在大自然里痛快打一场才是男子汉的浪漫！',
    defeatQuote: '痛快！你的实力像大山一样稳健！',
    friendlyChatQuote: '翻山越岭讲究体力分配，看到火岩队和火箭队可要提前做好迎战准备！',
    friendlyAidQuote: '来来来，喝口山泉水恢复体力，顺便把多余的补给分你一份！',
  },
  {
    key: 'tr_fisher',
    name: '垂钓者',
    faction: 'friendly',
    biomes: ['storm_coast'],
    minElapsedSec: 0,
    sprite: '/sprites/people/fisher.png',
    guardSpecies: 'horsea',
    squad: [
      { species: 'magikarp', stage: 'teen' },
      { species: 'poliwag', stage: 'teen' },
      { species: 'horsea', stage: 'teen' },
    ],
    maxActive: 1,
    sendOutQuote: '上钩啦！来看看我刚钓起来的水系大鱼们吧！',
    defeatQuote: '哎呀，鱼线断了！你的水战技巧真厉害！',
    friendlyChatQuote: '海岸边风浪大，水舰队经常在这附近晃悠，钓鱼都不得安生！',
    friendlyAidQuote: '刚煮好的海味热汤，分你和宝可梦暖暖身子补补血！',
  },
  {
    key: 'tr_skier',
    name: '雪原滑雪客',
    faction: 'friendly',
    biomes: ['sky_glacier'],
    minElapsedSec: 35,
    sprite: '/sprites/people/pt_skier_f.png',
    guardSpecies: 'snorunt',
    squad: [
      { species: 'snorunt', stage: 'teen' },
      { species: 'snover', stage: 'teen' },
    ],
    maxActive: 1,
    sendOutQuote: '顺着雪坡冲刺！来一场清冽痛快的冰原对决吧！',
    defeatQuote: '哇啊摔进雪堆里啦！你滑得比我还稳呢！',
    friendlyChatQuote: '高寒雪原里经常能见到会飞的雪翼宝可梦，也有银河队在暗中活动哦。',
    friendlyAidQuote: '这杯热可可和防寒暖贴送给你，旅途注意保暖！',
  },
  {
    key: 'tr_black_belt',
    name: '空手道王',
    faction: 'friendly',
    biomes: ['rocky_desert', 'cinnabar_isle'],
    minElapsedSec: 55,
    sprite: '/sprites/people/black_belt.png',
    guardSpecies: 'machop',
    squad: [
      { species: 'mankey', stage: 'teen' },
      { species: 'machop', stage: 'adult' },
    ],
    maxActive: 2,
    sendOutQuote: '喝啊！以拳交心，让我见识你千锤百炼的战意！',
    defeatQuote: '承让！好凌厉的攻势，我甘拜下风！',
    friendlyChatQuote: '日复一日在荒原里苦修，只为磨砺出与宝可梦心意相通的武道！',
    friendlyAidQuote: '习武之人也懂跌打疗伤，这些活血伤药请务必收下！',
  },
  {
    key: 'tr_psychic',
    name: '超能力者',
    faction: 'friendly',
    biomes: ['verdant_forest', 'sky_glacier'],
    minElapsedSec: 55,
    sprite: '/sprites/people/pt_psychic.png',
    guardSpecies: 'abra',
    squad: [
      { species: 'abra', stage: 'teen' },
      { species: 'drowzee', stage: 'teen' },
      { species: 'ralts', stage: 'teen' },
    ],
    maxActive: 2,
    sendOutQuote: '我早已预见我们会在此交手……来吧，证明你能改写未来！',
    defeatQuote: '不可思议……你打破了我的预知画面！',
    friendlyChatQuote: '温和庇护精灵的心灵波动十分纯净，靠近它们能让狂躁野怪恢复平静。',
    friendlyAidQuote: '让我用温和的冥想波为你和伙伴们抚平伤痛吧。',
  },
  {
    key: 'tr_ace_trainer',
    name: '精英训练家',
    faction: 'friendly',
    minElapsedSec: 110,
    sprite: '/sprites/people/pt_ace_m.png',
    guardSpecies: 'scyther',
    squad: [
      { species: 'shinx', stage: 'adult' },
      { species: 'scyther', stage: 'adult' },
      { species: 'vulpix', stage: 'adult' },
    ],
    maxActive: 2,
    sendOutQuote: '看你的气场也是身经百战的高手，我们来一场高规格较量吧！',
    defeatQuote: '精彩的战术调度！你绝对有挑战道馆馆主与冠军的实力！',
    friendlyChatQuote: '走遍不同生态区能遇到各地的馆主与传奇冠军，记得多调整战术站位！',
    friendlyAidQuote: '同行相惜！这份高规格野外医疗补给包请收好！',
  },

  // 2B. All 8 Kanto Gym Leaders + Rival Blue (Defeating them awards all 8 Kanto Gym Badges!)
  {
    key: 'tr_brock',
    name: '馆主 小刚',
    faction: 'friendly',
    biomes: ['rocky_desert'],
    minElapsedSec: 50,
    sprite: '/sprites/trainers/brock-ow.png',
    guardSpecies: 'onix',
    squad: [
      { species: 'geodude', stage: 'teen' },
      { species: 'rhyhorn', stage: 'teen' },
      { species: 'onix', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '上吧！让他们见识磐石般坚硬的意志！',
    defeatQuote: '你的羁绊击碎了我的岩石防线，你配得上这份荣誉！',
    friendlyChatQuote: '作为培育家兼道馆馆主，我随时乐意接受认真训练家的正式挑战！',
    friendlyAidQuote: '我随身带了特制宝可梦营养餐，帮你和伙伴们恢复状态！',
  },
  {
    key: 'tr_misty',
    name: '馆主 小霞',
    faction: 'friendly',
    biomes: ['storm_coast'],
    minElapsedSec: 70,
    sprite: '/sprites/trainers/misty-ow.png',
    guardSpecies: 'staryu',
    squad: [
      { species: 'psyduck', stage: 'teen' },
      { species: 'staryu', stage: 'teen' },
      { species: 'squirtle', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '全力进攻！像奔腾的波涛一样席卷全场吧！',
    defeatQuote: '唔……居然连我的王牌水系队伍都被击败了！',
    friendlyChatQuote: '水系宝可梦既优雅又有爆发力，要不要和我来场正式对战检验一下？',
    friendlyAidQuote: '看你一路赶路挺累的，这瓶清凉补给就送给你应急吧！',
  },
  {
    key: 'tr_ltsurge',
    name: '馆主 马志士',
    faction: 'friendly',
    biomes: ['storm_coast', 'rocky_desert'],
    minElapsedSec: 95,
    sprite: '/sprites/trainers/ltsurge-ow.png',
    guardSpecies: 'pikachu',
    squad: [
      { species: 'voltorb', stage: 'teen' },
      { species: 'magnemite', stage: 'teen' },
      { species: 'pikachu', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '哈哈！接下这记高压雷霆的洗礼吧！',
    defeatQuote: '漂亮！连我的电击特种小队都被你彻底击溃了！',
    friendlyChatQuote: 'Hey 士兵！想检验雷霆般的配合就来找我正式对决吧！',
    friendlyAidQuote: '战前整备很重要！拿去这批行军伤药，保持满状态！',
  },
  {
    key: 'tr_erika',
    name: '馆主 莉佳',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 110,
    sprite: '/sprites/trainers/erika-ow.png',
    guardSpecies: 'bulbasaur',
    squad: [
      { species: 'oddish', stage: 'teen' },
      { species: 'bellsprout', stage: 'teen' },
      { species: 'bulbasaur', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '请优雅地绽放草木之力吧！',
    defeatQuote: '真是精彩的指挥呢，请收下我的敬意与徽章。',
    friendlyChatQuote: '原野里的花草与宝可梦都在静静呼吸，若是兴致所至，不妨切磋一局？',
    friendlyAidQuote: '这束芳香草药能舒缓旅途疲劳，请收下这份微薄心意。',
  },
  {
    key: 'tr_koga',
    name: '馆主 阿桔',
    faction: 'friendly',
    biomes: ['verdant_forest'],
    minElapsedSec: 135,
    sprite: '/sprites/people/koga.png',
    guardSpecies: 'koffing',
    squad: [
      { species: 'koffing', stage: 'adult' },
      { species: 'venonat', stage: 'adult' },
      { species: 'grimer', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '嚯哈哈！让你见识浅红忍术与剧毒连携的奥义！',
    defeatQuote: '好身手！你已突破我的忍法阵，粉红徽章归你了！',
    friendlyChatQuote: '忍者讲究以静制动，若你想磨炼实战反应，随时向我下战书吧！',
    friendlyAidQuote: '随身带了浅红特制解毒伤药，拿去以备不时之需！',
  },
  {
    key: 'tr_sabrina',
    name: '馆主 娜姿',
    faction: 'friendly',
    biomes: ['verdant_forest', 'sky_glacier'],
    minElapsedSec: 155,
    sprite: '/sprites/people/sabrina.png',
    guardSpecies: 'abra',
    squad: [
      { species: 'abra', stage: 'adult' },
      { species: 'drowzee', stage: 'adult' },
      { species: 'ralts', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '三年前我就预见了你的到来……来检验你的心志吧。',
    defeatQuote: '你对宝可梦的信任超越了超能力本身……金色徽章属于你。',
    friendlyChatQuote: '念力不仅用于战斗，也能感受宝可梦内心的声音。',
    friendlyAidQuote: '我的念力已为你抚平疲惫，继续你的旅程吧。',
  },
  {
    key: 'tr_blaine',
    name: '馆主 夏伯',
    faction: 'friendly',
    biomes: ['cinnabar_isle'],
    minElapsedSec: 175,
    sprite: '/sprites/people/blaine.png',
    guardSpecies: 'magmar',
    squad: [
      { species: 'growlithe', stage: 'adult' },
      { species: 'ponyta', stage: 'adult' },
      { species: 'magmar', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '呜哈哈！准备好迎接红莲火山般滚烫的猜谜热战了吗！',
    defeatQuote: '烧得太旺反被你压制了！深红徽章实至名归！',
    friendlyChatQuote: '哈哈哈，想来红莲岛泡温泉还是跟我来场热血沸腾的对决？',
    friendlyAidQuote: '这罐红莲温泉能量饮能让你和伙伴瞬间恢复干劲！',
  },
  {
    key: 'tr_blue',
    name: '劲敌 小茂',
    faction: 'friendly',
    minElapsedSec: 190,
    sprite: '/sprites/trainers/blue-ow.png',
    guardSpecies: 'eevee',
    squad: [
      { species: 'pidgey', stage: 'teen' },
      { species: 'growlithe', stage: 'teen' },
      { species: 'eevee', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '可别让我太无聊啊！出来迎战吧！',
    defeatQuote: '切……这次算你略胜一筹，下次我可不会大意了！',
    friendlyChatQuote: '哟，这不是老对手嘛！准备好了就随时选「发起对战」，可别退缩啊！',
    friendlyAidQuote: '喂，先把状态补满再跟我打，赢了残血的你可没意思！',
  },

  // 2C. Regional League Champions (Late-Game Pinnacle Duels — award League Champion Badge!)
  {
    key: 'tr_champ_lance',
    name: '关都冠军 渡',
    faction: 'friendly',
    biomes: ['cinnabar_isle', 'sky_glacier'],
    minElapsedSec: 250,
    sprite: '/sprites/people/lance.png',
    guardSpecies: 'dratini',
    squad: [
      { species: 'magikarp', stage: 'adult' },
      { species: 'charmander', stage: 'adult' },
      { species: 'dratini', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '身为龙之使者与联盟冠军，我将全力检验你的羁绊！',
    defeatQuote: '太震撼了！你已经拥有成为真正冠军的器量！',
    friendlyChatQuote: '我正在追查野外作乱的反派组织，若你有余力，不妨与我切磋一番！',
    friendlyAidQuote: '龙系训练家常备的高级伤药，赠你助你一臂之力！',
  },
  {
    key: 'tr_champ_steven',
    name: '丰缘冠军 大吾',
    faction: 'friendly',
    biomes: ['rocky_desert'],
    minElapsedSec: 250,
    sprite: '/sprites/people/em_steven.png',
    guardSpecies: 'beldum',
    squad: [
      { species: 'aron', stage: 'adult' },
      { species: 'beldum', stage: 'adult' },
      { species: 'larvitar', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '究竟谁才是最强、最出色的训练家，让我们用对战来印证吧！',
    defeatQuote: '真是耀眼如稀有宝石般的配合，这场对决我输得心服口服。',
    friendlyChatQuote: '这片荒原的岩层里藏着不少珍稀矿石，闲暇时很适合来一场切磋。',
    friendlyAidQuote: '我随身带了得文公司特制回复药，请收下吧！',
  },
  {
    key: 'tr_champ_cynthia',
    name: '神奥冠军 竹兰',
    faction: 'friendly',
    biomes: ['sky_glacier', 'verdant_forest'],
    minElapsedSec: 270,
    sprite: '/sprites/people/pt_cynthia.png',
    guardSpecies: 'gible',
    squad: [
      { species: 'riolu', stage: 'adult' },
      { species: 'feebas', stage: 'adult' },
      { species: 'gible', stage: 'adult' },
    ],
    maxActive: 2,
    isGymLeader: true,
    sendOutQuote: '只要心怀对宝可梦的爱与敬意，每一场对战都会闪耀光芒——全力上吧！',
    defeatQuote: '多么动人的羁绊……能与你和你的伙伴交手，真是莫大的荣幸！',
    friendlyChatQuote: '听说这片土地流传着关于古老神兽与温和庇护者的神话，真令人着迷呢。',
    friendlyAidQuote: '旅途劳顿，先让我帮你的伙伴们恢复元气吧！',
  },
];
