import { SPECIES_CATALOG } from './catalog';
import type { SpeciesId } from '../types/pet';
import type { BiomeId } from './worldTextures3D';
import type { EnemyTrainerRosterEntry, WildTrainerFaction } from './survivorsTactics';

/** Default sanctuary calm-field radius (meters) around a peaceful interactive wild Pokémon. */
export const SANCTUARY_AURA_RADIUS_3D = 12.5;

/** Default clear-arena radius (meters) projected during an honorable friendly wild trainer duel. */
export const DUEL_CLEAR_ZONE_RADIUS_3D = 15.5;

export interface SanctuarySpeciesEntry {
  species: SpeciesId;
  stage: 'baby' | 'teen' | 'adult';
  /** Minimum run elapsed seconds before this species joins the sanctuary pool (0 = Stage 1+). */
  minElapsedSec: number;
  /** Preferred biomes (empty = spawns anywhere). */
  biomes?: BiomeId[];
  /** Relative selection weight. */
  weight: number;
  /** Warm flavor line when soothed/observed. */
  sootheLine: string;
  observeLine: string;
}

export const SANCTUARY_SPECIES_POOL: SanctuarySpeciesEntry[] = [
  {
    species: 'chansey',
    stage: 'teen',
    minElapsedSec: 0,
    weight: 1.6,
    sootheLine: '吉利蛋递来温热的幸福蛋，散发出的柔和光晕抚平了疲惫，也让追击而来的野生宝可梦纷纷退避！',
    observeLine: '吉利蛋正哼着轻快的旋律守护着这片草地，它周身 12 米内是一片连凶猛野怪都会回避的温和庇护圈。',
  },
  {
    species: 'clefairy',
    stage: 'teen',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'sky_glacier'],
    weight: 1.25,
    sootheLine: '皮皮轻拍翅膀洒下月光星屑，温暖的光环驱散了周围虎视眈眈的野生宝可梦！',
    observeLine: '皮皮微微歪头打量着你，指尖流转着令人安心的妖精微光。',
  },
  {
    species: 'jigglypuff',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'storm_coast'],
    weight: 1.2,
    sootheLine: '胖丁轻轻哼起舒缓的摇篮曲，追击的野生宝可梦听完后打着哈欠纷纷转身离开！',
    observeLine: '胖丁鼓起圆滚滚的脸颊，似乎对和平相处的训练家格外友善。',
  },
  {
    species: 'eevee',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'rocky_desert'],
    weight: 1.3,
    sootheLine: '伊布亲昵地蹭了蹭你的靴边，蓬松的颈毛散发出令周边宝可梦平静下来的暖意！',
    observeLine: '伊布摇着毛茸茸的大尾巴，友善地看着你和你的同行伙伴。',
  },
  {
    species: 'togepi',
    stage: 'baby',
    minElapsedSec: 0,
    weight: 1.25,
    sootheLine: '波克比开心地举起小手，满满的幸福波动迅速扩散，把附近躁动的野怪温柔地请走了！',
    observeLine: '据说善待波克比的人会得到好运，它身边的空气都显得格外宁静。',
  },
  {
    species: 'vulpix',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['cinnabar_isle', 'rocky_desert', 'verdant_forest'],
    weight: 1.05,
    sootheLine: '六尾展开六条柔软的尾羽，温润不灼人的暖光让你恢复了元气，周围野怪也安静退去！',
    observeLine: '六尾优雅地整理着毛发，安静地凝视着过往旅人。',
  },
  {
    species: 'psyduck',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['storm_coast', 'verdant_forest'],
    weight: 1.0,
    sootheLine: '可达鸭呆呆地抱住脑袋放出温和的念力波，意外让所有追过来的野怪晕乎乎地撤退了！',
    observeLine: '可达鸭正歪着脑袋发呆，周围意外地安静祥和。',
  },
  {
    species: 'marill',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['storm_coast', 'verdant_forest'],
    weight: 1.05,
    sootheLine: '玛力露晃动着水蓝色的浮球尾巴洒下清爽水雾，帮你舒缓伤口并劝退了追兵！',
    observeLine: '玛力露敏锐的耳朵正留意着四周动静，守护着这片宁静角落。',
  },
  {
    species: 'munchlax',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'rocky_desert'],
    weight: 1.05,
    sootheLine: '小卡比兽大方地分给你半颗藏在毛里的香甜树果，憨厚的气息让路过野怪都放下了敌意！',
    observeLine: '小卡比兽正悠闲地啃着树果，完全没有攻击意图。',
  },
  {
    species: 'ralts',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'sky_glacier'],
    weight: 1.15,
    sootheLine: '拉鲁拉丝感应到你温和的心意，展开纯净的超能静谧力场，将追击而来的野怪全部安抚退散！',
    observeLine: '拉鲁拉丝头上的红角微微发光，能敏锐感知训练家的善意与敌意。',
  },
  {
    species: 'swablu',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['sky_glacier', 'verdant_forest', 'storm_coast'],
    weight: 1.1,
    sootheLine: '青绵鸟像棉花糖一样轻轻落在肩头梳理羽毛，柔和的清风吹散了周围敌群的战意！',
    observeLine: '青绵鸟蓬松洁白的羽翼在微风中轻扬，带来令人安心的松弛感。',
  },
  {
    species: 'skitty',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'rocky_desert'],
    weight: 0.95,
    sootheLine: '向尾喵追着自己的尾巴转了一圈后乖巧坐下，可爱的气场令周边野怪都不忍打扰！',
    observeLine: '向尾喵正好奇地盯着你的背包挂饰，显得十分温顺。',
  },
  {
    species: 'mareep',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'rocky_desert', 'sky_glacier'],
    weight: 0.95,
    sootheLine: '咩利羊蓬松的羊毛泛起柔和静电微光，安抚了你紧绷的神经，也让追兵知难而退！',
    observeLine: '咩利羊在草坡上慢悠悠地晃动尾巴，散发着平和的田园气息。',
  },
  {
    species: 'chikorita',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'storm_coast'],
    weight: 1.05,
    sootheLine: '菊草叶摇曳头顶的芳香嫩叶，清甜草香瞬间安抚了整片原野，追击的野怪纷纷停步离去！',
    observeLine: '菊草叶头顶的叶片正散发着淡淡的安神香气。',
  },
  {
    species: 'wooloo',
    stage: 'baby',
    minElapsedSec: 0,
    biomes: ['verdant_forest', 'sky_glacier'],
    weight: 1.0,
    sootheLine: '毛辫羊软绵绵地靠过来蹭了蹭你的腿，圆滚滚的温和气场让追击野怪主动避让！',
    observeLine: '毛辫羊正安稳地在草地上打盹，像一团温暖的白云。',
  },
  {
    species: 'chansey',
    stage: 'adult',
    minElapsedSec: 120,
    weight: 1.15,
    sootheLine: '幸福蛋张开温柔双臂，金色治愈波动瞬间充满整片庇护圈，把追击敌群远远劝退！',
    observeLine: '幸福蛋身上散发着强烈的治愈气息，是最可靠的野外庇护者之一。',
  },
  {
    species: 'lapras',
    stage: 'teen',
    minElapsedSec: 120,
    biomes: ['storm_coast', 'sky_glacier'],
    weight: 1.0,
    sootheLine: '拉普拉斯吟唱起悠远清澈的歌声，温和的精神共鸣平息了四周野生宝可梦的焦躁！',
    observeLine: '拉普拉斯温柔地注视着你，它聪慧的目光仿佛能听懂人类的话语。',
  },
  {
    species: 'sylveon',
    stage: 'adult',
    minElapsedSec: 150,
    biomes: ['verdant_forest', 'storm_coast'],
    weight: 1.05,
    sootheLine: '仙子伊布轻舞缎带状触角，释放出平息争斗的温柔波动，追击的野怪立刻放下敌意退场！',
    observeLine: '仙子伊布的缎带轻轻随风飘动，周围所有宝可梦的敌意都在悄然消融。',
  },
  {
    species: 'ralts',
    stage: 'adult',
    minElapsedSec: 180,
    weight: 0.9,
    sootheLine: '沙奈朵优雅抬手撑开翠金守护屏障，不仅治愈了你的伤势，也将周围野怪尽数隔绝退散！',
    observeLine: '沙奈朵以守护之心静立原野，随时准备庇护友善的旅人。',
  },
  {
    species: 'absol',
    stage: 'adult',
    minElapsedSec: 180,
    biomes: ['sky_glacier', 'rocky_desert', 'cinnabar_isle'],
    weight: 0.85,
    sootheLine: '阿勃梭鲁低鸣一声震慑了蠢蠢欲动的野怪，随后平静地向你颔首示意前方安全！',
    observeLine: '阿勃梭鲁并非带来灾厄，它正默默警示旅人并驱散险境中的躁动敌群。',
  },
  {
    species: 'mew',
    stage: 'adult',
    minElapsedSec: 360,
    weight: 0.22,
    sootheLine: '梦幻俏皮地围着你转了一圈，粉色幻光温柔地包裹整支小队，并将周边敌群全部温柔送离！',
    observeLine: '传说中的梦幻正好奇地悬浮在半空嬉戏，遇到它是极难得的幸运！',
  },
  {
    species: 'celebi',
    stage: 'adult',
    minElapsedSec: 360,
    biomes: ['verdant_forest', 'storm_coast'],
    weight: 0.22,
    sootheLine: '时拉比轻振翠翼洒下森林祝福，生机盎然的庇护光环让所有敌意野怪悄然退去！',
    observeLine: '穿梭时光的森林守护神时拉比正静静驻足于此。',
  },
  {
    species: 'jirachi',
    stage: 'adult',
    minElapsedSec: 360,
    biomes: ['sky_glacier', 'rocky_desert'],
    weight: 0.2,
    sootheLine: '基拉祈的许愿签闪耀星辉，一道宁静星环荡开，不仅治愈疲惫也令周遭野怪纷纷离场！',
    observeLine: '千年一醒的基拉祈正眨着清澈眼眸注视着你。',
  },
];

export function pickSanctuarySpecies3D(
  elapsedSec: number,
  biome: BiomeId,
  rng: () => number = Math.random,
): SanctuarySpeciesEntry {
  const validPool = SANCTUARY_SPECIES_POOL.filter(
    (entry) => Boolean(SPECIES_CATALOG[entry.species]) && elapsedSec >= entry.minElapsedSec,
  );
  const candidates = validPool.length > 0 ? validPool : [SANCTUARY_SPECIES_POOL[0]];
  let totalWeight = 0;
  const weighted = candidates.map((entry) => {
    const biomeBoost = !entry.biomes || entry.biomes.length === 0 ? 1.0 : entry.biomes.includes(biome) ? 2.1 : 0.45;
    const w = Math.max(0.05, entry.weight * biomeBoost);
    totalWeight += w;
    return { entry, w };
  });
  let roll = rng() * totalWeight;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) return item.entry;
  }
  return weighted[weighted.length - 1].entry;
}

export function getSanctuaryLines3D(species: SpeciesId, stage: 'baby' | 'teen' | 'adult', spName: string) {
  const exact = SANCTUARY_SPECIES_POOL.find((e) => e.species === species && e.stage === stage);
  const fallback = SANCTUARY_SPECIES_POOL.find((e) => e.species === species);
  const matched = exact ?? fallback;
  return {
    sootheLine:
      matched?.sootheLine ??
      `${spName}温柔地蹭了蹭你，柔和的庇护波动治愈了疲惫，也让追击而来的野生宝可梦纷纷离开！`,
    observeLine:
      matched?.observeLine ??
      `${spName}看起来十分温顺友好，走进它的庇护圈能让追击你的野生宝可梦主动退散。`,
    attackLine: `${spName}警觉地后退半步摆出迎战姿态！现在它已转为可攻击/可收服的野生对战状态！`,
  };
}

export interface ActiveClearZone3D {
  ownerId: number;
  kind: 'sanctuary' | 'trainer_duel';
  x: number;
  z: number;
  radius: number;
  ownerName: string;
}

export interface ClearZoneCandidateEnemy3D {
  id: number;
  x: number;
  z: number;
  hp: number;
  aggroed?: boolean;
  isBoss?: boolean;
  isTrainer?: boolean;
  isTrainerPet?: boolean;
  isStreetDuel?: boolean;
  isSanctuaryFriendly?: boolean;
  knockedOut?: boolean;
  beingCaptured?: boolean;
  fleeTimer?: number;
}

export interface ClearZoneDispelOrder3D {
  enemyId: number;
  fleeFromX: number;
  fleeFromZ: number;
  zoneOwnerId: number;
  zoneKind: 'sanctuary' | 'trainer_duel';
  zoneOwnerName: string;
}

/**
 * Pure aggro-clearing & sanctuary/duel-arena dispel evaluator.
 * - For `sanctuary` zones (peaceful interactive wild Pokémon): activates once the player steps inside `zone.radius`!
 *   Any regular wild Pokémon currently aggroed on the player (or encroaching inside the sanctuary) drops aggro and flees!
 * - For `trainer_duel` zones (active honorable duel with a normal wild trainer): stays active while the player fights
 *   within the duel area, clearing aggroed or encroaching wild Pokémon so wild mobs never interrupt the duel!
 * - Bosses, Trainers, Trainer-owned Pokémon, Street Duelists, and other Sanctuary Pokémon are NEVER dispelled.
 */
export function findClearZoneDispelTargets3D(
  zones: ActiveClearZone3D[],
  playerX: number,
  playerZ: number,
  enemies: ClearZoneCandidateEnemy3D[],
): ClearZoneDispelOrder3D[] {
  if (zones.length === 0 || enemies.length === 0) return [];
  const activeZones = zones.filter((z) => {
    const pDist = Math.hypot(playerX - z.x, playerZ - z.z);
    return z.kind === 'sanctuary' ? pDist <= z.radius + 0.8 : pDist <= z.radius + 7.5;
  });
  if (activeZones.length === 0) return [];

  const orders: ClearZoneDispelOrder3D[] = [];
  for (const en of enemies) {
    if (
      en.hp <= 0 ||
      en.knockedOut ||
      en.beingCaptured ||
      en.isBoss ||
      en.isTrainer ||
      en.isTrainerPet ||
      en.isStreetDuel ||
      en.isSanctuaryFriendly
    ) {
      continue;
    }
    // Find nearest active clear zone that affects this wild Pokémon
    let chosenZone: ActiveClearZone3D | null = null;
    let bestDist = Infinity;
    for (const z of activeZones) {
      const eDist = Math.hypot(en.x - z.x, en.z - z.z);
      const affected = Boolean(en.aggroed) || eDist <= z.radius + 2.2;
      if (affected && eDist < bestDist) {
        bestDist = eDist;
        chosenZone = z;
      }
    }
    if (chosenZone) {
      orders.push({
        enemyId: en.id,
        fleeFromX: chosenZone.x,
        fleeFromZ: chosenZone.z,
        zoneOwnerId: chosenZone.ownerId,
        zoneKind: chosenZone.kind,
        zoneOwnerName: chosenZone.ownerName,
      });
    }
  }
  return orders;
}

/**
 * Pick the next wild trainer from ENEMY_TRAINER_ROSTER with:
 * - Balanced Villain ('rocket': Rocket/Magma/Aqua/Galactic) vs Friendly Wild Trainer alternation,
 * - Stage gating (`elapsedSec >= minElapsedSec`) so Grunts & outdoor travelers appear early while Leaders & Champions arrive later,
 * - Biome weighting (2.4x boost for native biome trainers, e.g. Team Aqua & Fisherman on storm_coast, Team Magma & Blaine on cinnabar_isle),
 * - Duplicate avoidance against currently active trainers.
 */
export function pickNextWildTrainer3D(
  roster: EnemyTrainerRosterEntry[],
  waveIdx: number,
  preferFaction?: WildTrainerFaction,
  opts?: {
    elapsedSec?: number;
    biome?: BiomeId;
    excludeNames?: string[];
    rng?: () => number;
  },
): EnemyTrainerRosterEntry {
  const rockets = roster.filter((t) => t.faction === 'rocket');
  const friendlies = roster.filter((t) => t.faction === 'friendly');
  const wanted: WildTrainerFaction = preferFaction ?? (waveIdx % 2 === 0 ? 'friendly' : 'rocket');
  const factionPool = wanted === 'rocket' ? rockets : friendlies;
  const basePool = factionPool.length > 0 ? factionPool : roster;

  if (!opts) {
    return basePool[Math.floor(waveIdx / 2) % basePool.length] ?? roster[waveIdx % roster.length];
  }

  const elapsedSec = opts.elapsedSec ?? 9999;
  const biome = opts.biome;
  const exclude = new Set(opts.excludeNames ?? []);
  const rng = opts.rng ?? Math.random;

  let eligible = basePool.filter((t) => elapsedSec >= (t.minElapsedSec ?? 0));
  if (eligible.length === 0) eligible = basePool;
  const nonDup = eligible.filter((t) => !exclude.has(t.name));
  if (nonDup.length > 0) eligible = nonDup;

  let totalWeight = 0;
  const weighted = eligible.map((entry) => {
    const biomeBoost = !biome || !entry.biomes || entry.biomes.length === 0
      ? 1.0
      : entry.biomes.includes(biome)
        ? 2.4
        : 0.42;
    // Slight freshness bonus for newly unlocked mid/late trainers so Champions & Leaders feel exciting when unlocked
    const stageBoost = (entry.minElapsedSec ?? 0) >= 120 ? 1.15 : 1.0;
    const w = Math.max(0.05, biomeBoost * stageBoost);
    totalWeight += w;
    return { entry, w };
  });

  let roll = rng() * totalWeight;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) return item.entry;
  }
  return weighted[weighted.length - 1].entry;
}
