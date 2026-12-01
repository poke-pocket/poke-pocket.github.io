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

export type VillainMood3D = 'aggressive' | 'slacking';

/**
 * Rolls whether a wild Villain grunt/executive actually feels like working today!
 * - Boss leaders (Giovanni / Maxie / Archie / Cyrus) are always on-duty ('aggressive').
 * - Rank-and-file grunts & executives have a ~32% chance to spawn in burned-out 'slacking' mode,
 *   venting corporate-drone grievances via Tab+E instead of attacking on sight!
 */
export function rollVillainMood3D(isBossLeader: boolean, rng: () => number = Math.random): VillainMood3D {
  if (isBossLeader) return 'aggressive';
  return rng() < 0.32 ? 'slacking' : 'aggressive';
}

export const VILLAIN_SLACKING_AMBIENT_SIGHS: string[] = [
  '😮‍💨 这破班真不想上…',
  '😮‍💨 巡逻补贴又扣了…',
  '😮‍💨 摸会儿鱼别被干部看见…',
  '😮‍💨 老板天天画大饼…',
  '😮‍💨 下班还有多久啊…',
  '😮‍💨 月底绩效肯定完蛋…',
];

export interface VillainSlackingDialogues {
  ventLine: string;
  coverLine: string;
  forceDuelLine: string;
}

export function getVillainSlackingDialogues3D(
  teamLabel: string | undefined,
  trainerName: string,
  seed = 0,
): VillainSlackingDialogues {
  const org = teamLabel ?? '火箭队';
  const ventByOrg: Record<string, string[]> = {
    火箭队: [
      '嘘——哥们你可千万别喊打喊杀！坂木老大天天开会画大饼说称霸世界，结果我巡逻八小时连瓶好伤药都不给报销！这瓶公费补给送你，咱俩就当没见过行不？',
      '唉……上个月刚被个戴红帽子的十岁小孩打飞，医药费到现在财务还没批！工资就那么点，玩什么命啊？这点组织备用金你拿去花，我再躲树荫下喘口气……',
      '每天穿着全黑制服在大太阳底下站岗，连高温补贴都没有！说好入职配迷你龙，结果发我一只超音蝠还要自己买树果喂……真不想干了！',
    ],
    火岩队: [
      '热死了热死了！赤焰松首领非要扩大大陆，天天让我们穿着厚兜帽在火山口巡逻，中暑了还得自己贴钱买清凉饮料！这些公费物资你拿走吧，我歇会儿……',
      '入职前HR说火岩队前景广阔，入职后天天写火山地质周报、加班挖岩石，我连周末都休不上！哥们你逛你的，我假装在测地温……',
    ],
    水舰队: [
      '天天海边吹咸风淋暴雨，我这膝盖风湿都要犯了！水梧桐老大嗓门大得震耳朵，每次开早会喊口号比出海还累……来，公费树果分你点，别举报我摸鱼！',
      '头巾湿了干、干了湿，说好征服海洋包食宿，结果宿舍漏水连吹风机都不给配！打工人何苦为难打工人，我今天罢工摸鱼了！',
    ],
    银河队: [
      '赤日老大天天做PPT讲什么创造新宇宙，可是新宇宙到底给不给交五险一金啊？！每天加班采集能量到半夜，头顶这锅盖发型我都快秃了……',
      '干部催KPI催得比超音蝠还吵！什么终极理想、宇宙法则，我只想要双休和按时发薪！这点补给你拿去，让我安静发会儿呆吧……',
    ],
  };
  const coverByOrg: Record<string, string[]> = {
    火箭队: [
      '太够意思了老板！等会儿我写巡逻日报就写「原野一切正常，未发现强敌」，祝你一路顺风！',
      '谢谢你帮我保住全勤奖！打工人互帮互助，改天我去宝可梦中心转行当保安请你喝果汁！',
    ],
    火岩队: [
      '懂我的人还是旅人啊！你快去忙吧，我就在这块石头后面继续假装观测岩浆……',
    ],
    水舰队: [
      '够义气兄弟！我就说这片海域风平浪静，绝不给你添半点麻烦！',
    ],
    银河队: [
      '感谢理解！今天的能量监测表我就填「数据正常」交差了，祝你旅途愉快！',
    ],
  };
  const forceDuelLines = [
    `卧槽哥们你怎么不按套路出牌？！干嘛非要戳穿我摸鱼啊……行吧行吧，月底绩效要扣光了，加班就加班！${trainerName}被迫迎战！`,
    '别别别别打脸！本来想和平混到下班的……既然你执意要打，那我就走个流程应付一下好了！出来吧搭档！',
    '打工人连摸鱼的权利都没有吗？！可恶，为了保住我的微薄底薪，拼了！',
  ];
  const vents = ventByOrg[org] ?? ventByOrg['火箭队'];
  const covers = coverByOrg[org] ?? coverByOrg['火箭队'];
  const idx = Math.abs(seed);
  return {
    ventLine: vents[idx % vents.length],
    coverLine: covers[idx % covers.length],
    forceDuelLine: forceDuelLines[idx % forceDuelLines.length],
  };
}

export interface VillainDefeatedDialogues {
  interrogateLine: string;
  comfortLine: string;
  dismissLine: string;
}

export function getVillainDefeatedDialogues3D(
  teamLabel: string | undefined,
  trainerName: string,
  isLeader: boolean,
  seed = 0,
): VillainDefeatedDialogues {
  const org = teamLabel ?? '火箭队';
  const idx = Math.abs(seed);
  if (isLeader) {
    const leaderLines: Record<string, VillainDefeatedDialogues> = {
      火箭队: {
        interrogateLine: '哼……成王败寇，火箭队的计划暂时受挫，这笔行动经费就当作对强者的敬意吧。',
        comfortLine: '辞职？呵……我可是坂木。不过，你确实让我重新审视了训练家与宝可梦之间的羁绊。',
        dismissLine: '记住今天这场胜负，我们总有一天还会再见。',
      },
      火岩队: {
        interrogateLine: '冷静点……火岩队只是为了大地的未来。既然败给了你，这份考察补给归你处置。',
        comfortLine: '或许……我确实把队员们逼得太紧了。我会认真反思火岩队的方向。',
        dismissLine: '就此别过，期待你未来守护这片大地。',
      },
      水舰队: {
        interrogateLine: '哈哈哈！输就是输，我水梧桐从不赖账！这袋航海经费你拿去用吧！',
        comfortLine: '嘿，让大伙儿回去好好休个带薪假也不错！你这家伙还挺讲人情味嘛！',
        dismissLine: '下次在海上遇到，可别手下留情啊！',
      },
      银河队: {
        interrogateLine: '……计算之外的羁绊变量。拿走这些物资吧，我需要重新推演新世界的公式。',
        comfortLine: '……感情与疲惫，真的比绝对秩序更有价值吗？你给了我一个难以反驳的答案。',
        dismissLine: '不必追了，我自己会离开。',
      },
    };
    return leaderLines[org] ?? leaderLines['火箭队'];
  }

  const gruntInterrogate = [
    `别打了别打了！我就是${org}领底薪的临时工，哪知道什么机密啊！身上这点组织报销款全给你，求放过！`,
    `呜哇……打输还要被扣绩效，我太难了！听说前面荒野常有稀有精灵出没，这点公费零花钱也给你当情报费行不行？`,
    `坦白坦白我全坦白！${org}其实内部早就人心涣散了，大家全在偷偷投简历！这些补给归你，别再揍我啦！`,
  ];
  const gruntComfort = [
    `呜呜……你人怎么这么好！其实我早就想辞职去宝可梦中心当后勤了，谢谢你今天把我打醒，我这就回城交辞职信！`,
    `居然还关心我加不加班……比${org}那帮黑心干部强一万倍！这股暖意我都感动了，祝你早日成为冠军！`,
    `说得对，干反派既没五险一金又天天挨电击！不干了不干了，这就改行当正经培育家去！`,
  ];
  const gruntDismiss = [
    `多谢${trainerName}不杀之恩……不对，多谢大侠放我一马！我这就溜了溜了——💨`,
    '好耶不用继续加班啦！溜了溜了，祝你一路顺风！💨',
  ];
  return {
    interrogateLine: gruntInterrogate[idx % gruntInterrogate.length],
    comfortLine: gruntComfort[idx % gruntComfort.length],
    dismissLine: gruntDismiss[idx % gruntDismiss.length],
  };
}
