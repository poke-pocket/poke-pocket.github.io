import { SPECIES_CATALOG } from './catalog';
import { NATIONAL_MOVE_TUPLES } from './nationalMovesCatalog';
import { type AppLang, trTypeLabel } from './i18n';

let zhToEnSpeciesCache: Map<string, string> | null = null;
let zhSpeciesKeysSorted: string[] | null = null;
let zhToEnMoveCache: Map<string, string> | null = null;
let zhMoveKeysSorted: string[] | null = null;

function snakeToTitleCase(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function ensureMoveMaps(): { map: Map<string, string>; sortedKeys: string[] } {
  if (!zhToEnMoveCache || !zhMoveKeysSorted) {
    const map = new Map<string, string>();
    for (const tuple of NATIONAL_MOVE_TUPLES) {
      const id = tuple[0];
      const zhName = tuple[2];
      if (id && zhName && !map.has(zhName)) {
        map.set(zhName, snakeToTitleCase(id));
      }
    }
    zhToEnMoveCache = map;
    zhMoveKeysSorted = Array.from(map.keys()).sort((a, b) => b.length - a.length);
  }
  return { map: zhToEnMoveCache, sortedKeys: zhMoveKeysSorted };
}

function toTitleCaseSpecies(raw: string): string {
  const s = raw.trim();
  if (!s || s !== s.toUpperCase()) return s;
  return s
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_m, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

function ensureSpeciesMaps(): { map: Map<string, string>; sortedKeys: string[] } {
  if (!zhToEnSpeciesCache || !zhSpeciesKeysSorted) {
    const map = new Map<string, string>();
    for (const sp of Object.values(SPECIES_CATALOG)) {
      if (!sp?.english) continue;
      const en = toTitleCaseSpecies(sp.english);
      if (sp.defaultName) map.set(sp.defaultName, en);
      if (sp.stageNames) {
        for (const stName of Object.values(sp.stageNames)) {
          if (stName) map.set(stName, en);
        }
      }
    }
    zhToEnSpeciesCache = map;
    zhSpeciesKeysSorted = Array.from(map.keys()).sort((a, b) => b.length - a.length);
  }
  return { map: zhToEnSpeciesCache, sortedKeys: zhSpeciesKeysSorted };
}

const TRAINER_NAME_EN: Record<string, string> = {
  火箭队手下: 'Rocket Grunt',
  火箭队女队员: 'Rocket Grunt',
  火箭队精锐干部: 'Rocket Admin',
  '火箭队老大 坂木': 'Boss Giovanni',
  火岩队手下: 'Magma Grunt',
  火岩队女队员: 'Magma Grunt',
  '火岩队首领 赤焰松': 'Leader Maxie',
  水舰队手下: 'Aqua Grunt',
  水舰队女队员: 'Aqua Grunt',
  '水舰队首领 水梧桐': 'Leader Archie',
  银河队手下: 'Galactic Grunt',
  银河队女队员: 'Galactic Grunt',
  '银河队老大 赤日': 'Boss Cyrus',
  短裤小子: 'Youngster',
  迷你裙少女: 'Lass',
  捕虫少年: 'Bug Catcher',
  野餐少女: 'Picnicker',
  登山男: 'Hiker',
  垂钓者: 'Fisherman',
  雪原滑雪客: 'Skier',
  空手道王: 'Black Belt',
  超能力者: 'Psychic',
  精英训练家: 'Ace Trainer',
  '馆主 小刚': 'Leader Brock',
  '馆主 小霞': 'Leader Misty',
  '馆主 马志士': 'Leader Surge',
  '馆主 莉佳': 'Leader Erika',
  '馆主 阿桔': 'Leader Koga',
  '馆主 娜姿': 'Leader Sabrina',
  '馆主 夏伯': 'Leader Blaine',
  '劲敌 小茂': 'Rival Blue',
  '关都冠军 渡': 'Champion Lance',
  '丰缘冠军 大吾': 'Champion Steven',
  '神奥冠军 竹兰': 'Champion Cynthia',
  野外训练家: 'Wild Trainer',
  训练师: 'Trainer',
  火箭队: 'Team Rocket',
  摸鱼队员: 'Slacking Grunt',
  反派: 'Villain',
};

const TRAINER_NAME_JA: Record<string, string> = {
  火箭队手下: 'ロケット団員',
  火箭队女队员: 'ロケット団員',
  火箭队精锐干部: 'ロケット団幹部',
  '火箭队老大 坂木': 'サカキ',
  短裤小子: 'たんパンこぞう',
  迷你裙少女: 'ミニスカート',
  捕虫少年: 'むしとりしょうねん',
  野餐少女: 'ピクニックガール',
  登山男: 'やまおとこ',
  垂钓者: 'つりびと',
  雪原滑雪客: 'スキーヤー',
  空手道王: 'からておう',
  超能力者: 'サイキッカー',
  精英训练家: 'エリートトレーナー',
  '馆主 小刚': 'ジムリーダー タケシ',
  '馆主 小霞': 'ジムリーダー カスミ',
  '馆主 莉佳': 'ジムリーダー エリカ',
  '馆主 夏伯': 'ジムリーダー カツラ',
  '劲敌 小茂': 'ライバル グリーン',
  '关都冠军 渡': 'チャンピオン ワタル',
  '丰缘冠军 大吾': 'チャンピオン ダイゴ',
  '神奥冠军 竹兰': 'チャンピオン シロナ',
  野外训练家: 'トレーナー',
  训练师: 'トレーナー',
};

const CALLOUT_REPLACEMENTS_EN: [string, string][] = [
  ['[E邀请入队]', '[E] Recruit'],
  ['[E交互]', '[E] Talk'],
  ['(击退偷猎队!)', '(Defeat Poachers!)'],
  ['(已战败)', '(Defeated)'],
  ['(摸鱼中)', '(Slacking)'],
  ['· 清场对战', '· Duel'],
  ['[打爆引爆]', '[Detonate]'],
  ['催眠孢子菇', 'Sleep Spore'],
  ['爆裂熔岩果', 'Lava Bomb'],
  ['熔岩爆果', 'Lava Pod'],
  ['火焰爆果', 'Fire Pod'],
  ['寒冰晶簇', 'Frost Crystal'],
  ['雷电引雷柱', 'Thunder Pillar'],
  ['引雷柱', 'Thunder Pillar'],
  ['毒沼花', 'Toxic Bloom'],
  ['精英', 'Elite'],
  ['头目', 'Alpha'],
  ['首领', 'Boss'],
  ['霸主', 'Totem'],
  ['稀有', 'Rare'],
  ['· 可收服', '· Catchable'],
  ['可收服 ', 'Catchable '],
  ['守护者 ', 'Guardian '],
  ['★异色 ', '★Shiny '],
  ['★异色', '★Shiny'],
  ['温和·', 'Gentle · '],
  ['获救·', 'Rescued · '],
  ['求助·', 'Help · '],
  ['[精英]', '[Elite]'],
  ['[头目]', '[Alpha]'],
  ['[首领]', '[Boss]'],
  ['[霸主]', '[Totem]'],
  ['[稀有]', '[Rare]'],
  ['效果绝佳', 'SUPER!'],
  ['效果不好', 'RESIST'],
  ['重击', 'CRIT!'],
  ['暴击', 'CRIT!'],
  ['未命中', 'MISS'],
  ['免疫', 'IMMUNE'],
  ['蹭蹭你~', 'Nuzzle~'],
  ['蹭蹭', 'Nuzzle~'],
  ['好感度+', 'Bond +'],
  ['护盾击破', 'BREAK!'],
  ['太晶爆气', 'TERA BURST!'],
  ['完美闪避', 'PERFECT DODGE!'],
  ['升级!', 'LEVEL UP!'],
  ['进化!', 'EVOLVED!'],
  ['锁血', 'ENDURE'],
  ['吸血', 'DRAIN'],
  ['灼伤', 'BURN'],
  ['麻痹', 'PAR'],
  ['冰冻', 'FRZ'],
  ['中毒', 'PSN'],
  ['睡眠', 'SLP'],
  ['眩晕', 'STUN'],
  ['治疗', 'HEAL'],
  ['护盾', 'SHIELD'],
  ['[弱:', '[Weak:'],
  ['爆炸树果桶', 'Blast Barrel'],
  ['麻痹电柱', 'Shock Pylon'],
  ['冰霜水晶', 'Frost Crystal'],
  ['毒雾蘑菇', 'Spore Shroom'],
];

const CALLOUT_REPLACEMENTS_JA: [string, string][] = [
  ['[E邀请入队]', '[E] 仲間にする'],
  ['[E交互]', '[E] 話す'],
  ['(已战败)', '(敗北)'],
  ['· 可收服', '· 捕獲OK'],
  ['可收服 ', '捕獲OK '],
  ['守护者 ', '守護者 '],
  ['★异色', '★色違い'],
  ['温和·', 'おだやか・'],
  ['效果绝佳', 'ばつぐん!'],
  ['效果不好', 'いまひとつ'],
  ['重击', 'きゅうしょ!'],
  ['暴击', 'きゅうしょ!'],
  ['未命中', 'ミス'],
  ['蹭蹭你~', 'すりすり~'],
  ['[弱:', '[弱点:'],
];

export function trSpeciesName(lang: AppLang, zhName: string): string {
  if (lang !== 'en' || !zhName) return zhName;
  const { map } = ensureSpeciesMaps();
  return map.get(zhName.trim()) ?? zhName;
}

export function trTrainerName(lang: AppLang, zhName: string): string {
  if (lang === 'zh' || !zhName) return zhName;
  const table = lang === 'ja' ? TRAINER_NAME_JA : TRAINER_NAME_EN;
  return table[zhName.trim()] ?? zhName;
}

/**
 * Translates dynamic 3D world labels (off-screen edge indicators, floating combat callouts,
 * enemy/trainer nameplates, and tactical hazard tags) for EN/JA modes cleanly.
 */
export function trWorldOverlayText(lang: AppLang, rawText: string): string {
  if (lang === 'zh' || !rawText) return rawText;
  let out = rawText;

  // 1. Replace trainer titles (longest first)
  const trainerMap = lang === 'ja' ? TRAINER_NAME_JA : TRAINER_NAME_EN;
  for (const [zh, trVal] of Object.entries(trainerMap)) {
    if (out.includes(zh)) {
      out = out.split(zh).join(trVal);
    }
  }

  // 2. Replace structured phrases & combat callouts
  const reps = lang === 'ja' ? CALLOUT_REPLACEMENTS_JA : CALLOUT_REPLACEMENTS_EN;
  for (const [zh, trVal] of reps) {
    if (out.includes(zh)) {
      out = out.split(zh).join(trVal);
    }
  }

  // 3. Translate Pokémon species names & move names (EN) & elemental weakness types inside [Weak:...]
  if (lang === 'en' && /[\u4e00-\u9fff]/.test(out)) {
    const { map: moveMap, sortedKeys: moveKeys } = ensureMoveMaps();
    for (const zhMv of moveKeys) {
      if (out.includes(zhMv)) {
        out = out.split(zhMv).join(moveMap.get(zhMv)!);
        if (!/[\u4e00-\u9fff]/.test(out)) break;
      }
    }
  }
  if (lang === 'en' && /[\u4e00-\u9fff]/.test(out)) {
    const { map, sortedKeys } = ensureSpeciesMaps();
    for (const zhSp of sortedKeys) {
      if (out.includes(zhSp)) {
        out = out.split(zhSp).join(map.get(zhSp)!);
        if (!/[\u4e00-\u9fff]/.test(out)) break;
      }
    }
    // Translate any remaining type names inside `[Weak:火/水]`
    out = out.replace(/\[Weak:([^\]]+)\]/g, (_m, inner: string) => `[Weak:${trTypeLabel('en', inner)}]`);
  }

  return out;
}

const DRAFT_TAG_EN: Record<string, string> = {
  领悟新招: 'New Move',
  招式强化: 'Move Up',
  体能特训: 'Training',
  实战道具: 'Item',
  获取被动: 'New Passive',
  提升被动: 'Passive+',
  新被动: 'NEW',
  生命汲取: 'Lifesteal',
  异常状态: 'Status',
  范围扩增: 'AoE+',
  急速冷却: 'Haste',
  暴击增伤: 'Crit+',
  穿透连射: 'Pierce',
  元素联动: 'Combo',
};

const DRAFT_TAG_JA: Record<string, string> = {
  领悟新招: '新しい技',
  招式强化: '技強化',
  体能特训: '特訓',
  实战道具: 'どうぐ',
  获取被动: 'パッシブ',
  提升被动: 'パッシブ+',
  新被动: 'NEW',
  生命汲取: 'HP吸収',
  异常状态: '状態異常',
};

export function trDraftTag(lang: AppLang, zhTag: string): string {
  if (lang === 'zh' || !zhTag) return zhTag;
  const table = lang === 'ja' ? DRAFT_TAG_JA : DRAFT_TAG_EN;
  if (table[zhTag]) return table[zhTag];
  if (zhTag.startsWith('新招式')) {
    return lang === 'ja' ? zhTag.replace('新招式', '新技') : zhTag.replace('新招式', 'NEW');
  }
  return zhTag;
}
