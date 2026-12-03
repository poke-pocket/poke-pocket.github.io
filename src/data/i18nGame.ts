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
  ['[精英]', '[Elite]'],
  ['[光环]', '[Aura]'],
  ['精灵球', 'Poké Ball'],
  ['超级球', 'Great Ball'],
  ['高级球', 'Ultra Ball'],
  ['大师球', 'Master Ball'],
  ['纪念球', 'Premier Ball'],
  ['潜水球', 'Dive Ball'],
  ['先机球', 'Quick Ball'],
  ['豪华球', 'Luxury Ball'],
  ['静电反麻!', 'Static Paralyze!'],
  ['领悟【', 'learns ['],
  ['· 体能特训', '· Training'],
  ['力量头带', 'Muscle Band'],
  ['疾风护符', 'Gale Charm'],
  ['迅捷之靴', 'Swift Boots'],
  ['元气护甲', 'Vitality Vest'],
  ['护符招财', 'Amulet Coin'],
  ['好伤药补给箱', 'Super Potion Pack'],
  ['能量糖果罐', 'Power Candy Jar'],
  ['全队战术充能仪', 'Squad Charge Core'],
  ['全体出战精灵伤害 +12%（可叠加升级）', 'All squad Pokémon DMG +12% (stackable)'],
  ['全体精灵技能冷却 -8%（攻速更快）', 'All squad skill cooldown -8% (faster casts)'],
  ['主角移速 +10% · 战利品吸取范围 +22%', 'Trainer speed +10% · Pickup magnet +22%'],
  ['最大 HP +14% 并立刻回复 18% 生命值', 'Max HP +14% & instantly heal 18% HP'],
  ['本局金币收益 +22% · 拾取磁力 +20%', 'Run coins +22% · Pickup magnet +20%'],
  ['获得 +1 瓶实战好伤药，并立刻回复 18% HP！', '+1 Super Potion charge & instantly restore 18% HP!'],
  ['立刻触发 6 秒全队力量强化（攻击 +35%）并刷新冷却！', 'Trigger 6s Squad Power Boost (ATK +35%) & reset CDs!'],
  ['立刻重置「齐射」与「投球」冷却，随时爆发！', 'Instantly reset Salvo & Poké Ball cooldowns!'],
  ['最大生命值 +24% 并立刻恢复 35% 体力，前排承伤更稳健！', 'Max HP +24% & restore 35% HP immediately!'],
  ['技能伤害 +28%，单发爆发力显著提升！', 'Skill DMG +28% for heavier burst!'],
  ['技能冷却 -16%，出手攻速大幅加快！', 'Skill CD -16% for much faster casts!'],
  ['火力覆盖倍增！', 'double firepower coverage!'],
  ['攻击范围与爆炸/判定体积 +26%，清怪更轻松！', 'AoE & blast radius +26% for faster clears!'],
  ['弹幕穿透目标 +2，且飞行速度提升 +18%！', 'Pierce +2 targets & projectile speed +18%!'],
  ['要害暴击率 +18%，并额外提升 +12% 技能伤害！', 'Crit rate +18% & +12% bonus skill DMG!'],
  ['赋予弹幕智能追踪制导，并提升 +22% 弹道速度！', 'Adds smart homing & +22% projectile speed!'],
  ['命中附带 +8% 生命汲取续航，伤害 +10%！', '+8% lifesteal on hit & +10% DMG!'],
  ['大幅增强击退冲击，范围 +15% 且威力 +12%！', 'Heavy knockback, AoE +15% & power +12%!'],
  ['异常状态触发率 +24%，影响范围 +14%！', 'Status proc +24% & area +14%!'],
  ['治疗、护盾或增益强度 +28%，波及范围 +20%！', 'Heal/shield/buff power +28% & range +20%!'],
  ['每次释放额外 +1 攻击弹幕，', 'Each cast fires +1 extra projectile, '],
  ['每次释放额外 +1 落雷/陨石，', 'Each cast drops +1 extra strike, '],
  ['每次释放额外 +1 激光束，', 'Each cast fires +1 extra beam, '],
  ['每次释放额外 +1 连击段数，', 'Each cast adds +1 extra hit, '],
  ['每次释放额外 +1 爆炸弹，', 'Each cast launches +1 extra bomb, '],
  ['每次释放额外 +1 守护光球，', 'Each cast adds +1 extra orbit orb, '],
  ['仅强化【', 'Upgrades ['],
  ['】：', ']: '],
  ['】', ']'],
  ['【', '['],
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
  ['立即出招!', 'SKILL BURST!'],
  ['烈焰踏击!', 'Blaze Stampede!'],
  ['铁壁撞飞!', 'Heavy Ram!'],
  ['疾驰撞开!', 'Dash Ram!'],
  ['移速/攻速↑', 'SPD & ASPD↑'],
  ['攻击+35%!', 'ATK +35%!'],
  ['威力/减伤↑', 'PWR & DEF↑'],
  ['护盾+再生', 'Shield + Regen'],
  ['全队-35%伤!', 'Team -35% DMG!'],
  ['队友冷却减半!', 'Ally CD -50%!'],
  ['攻速双升!', 'ATK & SPD↑!'],
  ['全队增幅', 'Team Buff'],
  ['削弱×', 'Debuff ×'],
  ['嘲讽×', 'Taunt ×'],
  ['减伤', 'DEF↑'],
  ['速↑', 'SPD↑'],
  ['要害!', 'CRIT!'],
  ['麻痹!', 'PARALYZED!'],
  ['锁血', 'ENDURE'],
  ['太晶爆气', 'Tera Burst'],
  ['海上疾航', 'Ocean Surge'],
  ['水陆两栖·海速', 'Sea Glide'],
  ['踏冰破浪', 'Ice Surf'],
  ['水面航行', 'Water Cruise'],
  ['雪地疾滑', 'Snow Glide'],
  ['踏雪稳行', 'Snow Stride'],
  ['暖焰融雪', 'Warm Melt'],
  ['踏雪缓行', 'Snow Pace'],
  ['深雪略滞', 'Deep Snow'],
  ['沙海疾驰', 'Dune Dash'],
  ['热沙适应', 'Sand Stride'],
  ['燥沙略缓', 'Sand Slow'],
  ['沙地行进', 'Desert Pace'],
  ['烈焰灼驰', 'Magma Dash'],
  ['熔岩适应', 'Lava Stride'],
  ['炽地略缓', 'Heat Slow'],
  ['火山行进', 'Volcano Pace'],
  ['原野飞驰', 'Plains Dash'],
  ['林野疾奔', 'Forest Sprint'],
  ['水陆两栖', 'Amphibious'],
  ['陆地疾行', 'Land Stride'],
  ['陆行略缓', 'Land Slow'],
  ['顺风翱翔', 'Tailwind Soar'],
  ['苍穹御风', 'Sky Glide'],
  ['高空巡航', 'High Cruise'],
  ['大道全速', 'Road Turbo'],
  ['大道提速', 'Road Boost'],
  ['踏滩疾走', 'Beach Dash'],
  ['临海提速', 'Coast Boost'],
  ['海岸驰骋', 'Coast Sprint'],
  ['海岸行进', 'Coast Pace'],
  ['山地攀行', 'Peak Climb'],
  ['山脊腾跃', 'Ridge Leap'],
  ['山地行进', 'Hill Pace'],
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
  ['火山终极Boss·', 'Volcano Apex · '],
  ['火山终极首领·', 'Volcano Apex · '],
  ['森林守护者·', 'Forest Guardian · '],
  ['沙丘守护者·', 'Dune Guardian · '],
  ['海崖守护者·', 'Coast Guardian · '],
  ['冰川守护者·', 'Glacier Guardian · '],
  ['终极Boss·', 'Final Boss · '],
  ['守护者·', 'Guardian · '],
];

const CALLOUT_REPLACEMENTS_JA: [string, string][] = [
  ['精灵球', 'モンスターボール'],
  ['超级球', 'スーパーボール'],
  ['高级球', 'ハイパーボール'],
  ['大师球', 'マスターボール'],
  ['纪念球', 'プレミアボール'],
  ['潜水球', 'ダイブボール'],
  ['先机球', 'クイックボール'],
  ['豪华球', 'ゴージャスボール'],
  ['海上疾航', '海上疾走'],
  ['水陆两栖·海速', '水陸両用・海速'],
  ['踏冰破浪', '氷上波乗り'],
  ['水面航行', '水上クルーズ'],
  ['雪地疾滑', '雪原グライド'],
  ['踏雪稳行', '雪原ストライド'],
  ['暖焰融雪', '暖炎融雪'],
  ['踏雪缓行', '雪原ペース'],
  ['深雪略滞', '深雪減速'],
  ['沙海疾驰', '砂丘ダッシュ'],
  ['热沙适应', '熱砂ストライド'],
  ['燥沙略缓', '砂地減速'],
  ['沙地行进', '砂地ペース'],
  ['烈焰灼驰', 'マグマダッシュ'],
  ['熔岩适应', '溶岩ストライド'],
  ['炽地略缓', '灼熱減速'],
  ['火山行进', '火山ペース'],
  ['原野飞驰', '草原ダッシュ'],
  ['林野疾奔', '森林スプリント'],
  ['水陆两栖', '水陸両用'],
  ['陆地疾行', '陸上ストライド'],
  ['陆行略缓', '陸上減速'],
  ['顺风翱翔', '追い風飛翔'],
  ['苍穹御风', '大空グライド'],
  ['高空巡航', '高空クルーズ'],
  ['大道全速', '大通りターボ'],
  ['大道提速', '大通りブースト'],
  ['踏滩疾走', '浜辺ダッシュ'],
  ['临海提速', '海辺ブースト'],
  ['海岸驰骋', '海岸スプリント'],
  ['海岸行进', '海岸ペース'],
  ['山地攀行', '山道クライム'],
  ['山脊腾跃', '尾根リープ'],
  ['山地行进', '山道ペース'],
  ['[精英]', '[エリート]'],
  ['[光环]', '[オーラ]'],
  ['静电反麻!', 'せいでんき!'],
  ['火山终极Boss·', '火山最終ボス・'],
  ['火山终极首领·', '火山最終ボス・'],
  ['森林守护者·', '森の守護者・'],
  ['沙丘守护者·', '砂丘の守護者・'],
  ['海崖守护者·', '海崖の守護者・'],
  ['冰川守护者·', '氷河の守護者・'],
  ['终极Boss·', '最終ボス・'],
  ['守护者·', '守護者・'],
  ['[E邀请入队]', '[E] 仲間にする'],
  ['[E交互]', '[E] 話す'],
  ['(已战败)', '(敗北)'],
  ['· 可收服', '· 捕獲OK'],
  ['可收服 ', '捕獲OK '],
  ['守护者 ', '守護者 '],
  ['头目', 'オヤブン'],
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

const MOVE_EN_FIXES: Record<string, string> = {
  x_scissor: 'X-Scissor',
  u_turn: 'U-turn',
  v_create: 'V-create',
  will_o_wisp: 'Will-O-Wisp',
  double_edge: 'Double-Edge',
  self_destruct: 'Self-Destruct',
  soft_boiled: 'Soft-Boiled',
  mud_slap: 'Mud-Slap',
  lock_on: 'Lock-On',
  freeze_dry: 'Freeze-Dry',
  power_up_punch: 'Power-Up Punch',
  trick_or_treat: 'Trick-or-Treat',
  baby_doll_eyes: 'Baby-Doll Eyes',
  wake_up_slap: 'Wake-Up Slap',
  multi_attack: 'Multi-Attack',
  forests_curse: "Forest's Curse",
  kings_shield: "King's Shield",
  lands_wrath: "Land's Wrath",
  natures_madness: "Nature's Madness",
  dragon_ascent: 'Dragon Ascent',
  m_10_000_000_volt_thunderbolt: '10,000,000 Volt Thunderbolt',
};

export function trMoveName(lang: AppLang, moveId: string, zhName: string): string {
  if (lang === 'zh' || !moveId) return zhName;
  if (MOVE_EN_FIXES[moveId]) return MOVE_EN_FIXES[moveId];
  const cleanId = moveId.replace(/^m_/, '');
  if (MOVE_EN_FIXES[cleanId]) return MOVE_EN_FIXES[cleanId];
  return snakeToTitleCase(cleanId);
}

const MOVE_TAG_I18N: Record<string, { en: string; ja: string }> = {
  直线弹幕: { en: 'Linear Shot', ja: '直線弾幕' },
  跟踪光弹: { en: 'Homing Orb', ja: '追尾弾' },
  扇形散射: { en: 'Fan Spread', ja: '扇状連射' },
  天降打击: { en: 'Sky Strike', ja: '天降攻撃' },
  范围冲击: { en: 'AoE Nova', ja: '範囲衝撃' },
  贯穿激光: { en: 'Piercing Beam', ja: '貫通ビーム' },
  近身斩击: { en: 'Dash Slash', ja: '突進斬撃' },
  高抛爆破: { en: 'Splash Bomb', ja: '爆裂投擲' },
  连击弹幕: { en: 'Multi-Hit', ja: '連続攻撃' },
  吸取回血: { en: 'Life Drain', ja: 'HP吸収' },
  环绕护体: { en: 'Orbit Guard', ja: '周囲守護' },
  全队治疗: { en: 'Team Heal', ja: '全体回復' },
  攻击增幅: { en: 'ATK Buff', ja: '攻撃強化' },
  顺风加速: { en: 'Speed Buff', ja: '追い風加速' },
  减伤护盾: { en: 'Barrier', ja: '軽減バリア' },
  状态控制: { en: 'Status Control', ja: '状態異常' },
  范围破防: { en: 'Defense Break', ja: '防御低下' },
  嘲讽护盾: { en: 'Taunt Guard', ja: '挑発ガード' },
  队友增幅: { en: 'Ally Boost', ja: '味方支援' },
  属性攻击: { en: 'Elemental', ja: '属性攻撃' },
  强力大招: { en: 'Ultimate', ja: '大技' },
  变化战术: { en: 'Tactical', ja: '変化戦術' },
  先制快攻: { en: 'Priority', ja: '先制技' },
  物理: { en: 'Phys', ja: '物理' },
  特殊: { en: 'Spec', ja: '特殊' },
  变化: { en: 'Stat', ja: '変化' },
  范围: { en: 'AoE', ja: '範囲' },
  必中: { en: 'Sure', ja: '必中' },
  爆裂: { en: 'Blast', ja: '爆裂' },
  落雷: { en: 'Bolt', ja: '落雷' },
  追踪: { en: 'Home', ja: '追尾' },
  环绕: { en: 'Orbit', ja: '周回' },
  击退: { en: 'Push', ja: 'ノック' },
  散射: { en: 'Spray', ja: '拡散' },
  重炮: { en: 'Cannon', ja: '重砲' },
  速射: { en: 'Rapid', ja: '連射' },
  治愈: { en: 'Heal', ja: '回復' },
  冰霜: { en: 'Frost', ja: '氷霜' },
  格斗: { en: 'Fight', ja: '格闘' },
  圣焰: { en: 'Flame', ja: '聖炎' },
  震击: { en: 'Quake', ja: '震撃' },
  超能: { en: 'Psych', ja: '超能' },
  妖精: { en: 'Fairy', ja: '妖精' },
  恶系: { en: 'Dark', ja: '悪' },
  蓄能: { en: 'Charge', ja: '蓄力' },
  烈焰: { en: 'Blaze', ja: '烈炎' },
  激流: { en: 'Surge', ja: '激流' },
  冰封: { en: 'Freeze', ja: '氷結' },
  铁壁: { en: 'Guard', ja: '鉄壁' },
  吸血: { en: 'Drain', ja: '吸収' },
  天降: { en: 'Drop', ja: '落下' },
  剧毒: { en: 'Toxic', ja: '猛毒' },
  暴击: { en: 'Crit', ja: '急所' },
  贯通: { en: 'Pierce', ja: '貫通' },
  突袭: { en: 'Dash', ja: '突撃' },
  闪耀: { en: 'Gleam', ja: '閃光' },
  雷冲: { en: 'Surge', ja: '雷撃' },
  连打: { en: 'Combo', ja: '連打' },
  声波: { en: 'Sonic', ja: '音波' },
  终极: { en: 'Ult', ja: '究極' },
  护墙: { en: 'Wall', ja: '障壁' },
  麻痹: { en: 'Para', ja: '麻痺' },
  加速: { en: 'Haste', ja: '加速' },
  增攻: { en: 'Atk+', ja: '攻撃+' },
  冥想: { en: 'Calm', ja: '瞑想' },
  灼伤: { en: 'Burn', ja: '火傷' },
  回血: { en: 'Heal', ja: '回復' },
  水环: { en: 'Ring', ja: '水環' },
  减伤: { en: 'Armor', ja: '軽減' },
  催眠: { en: 'Sleep', ja: '催眠' },
  鼓舞: { en: 'Cheer', ja: '鼓舞' },
  龙舞: { en: 'Dance', ja: '龍舞' },
  援护: { en: 'Assist', ja: '援護' },
};

export function trMoveTag(lang: AppLang, zhTag: string): string {
  if (lang === 'zh' || !zhTag) return zhTag;
  const hit = MOVE_TAG_I18N[zhTag.trim()];
  if (hit) return hit[lang];
  return trWorldOverlayText(lang, zhTag);
}

export function trMoveDesc(
  lang: AppLang,
  sk: {
    desc: string;
    typeLabel: string;
    damageClass: 'physical' | 'special' | 'status';
    rawPower: number;
    baseCd: number;
    category: string;
    ailment?: string;
    ailmentChance?: number;
    drainPct?: number;
    healPct?: number;
    critBonus?: number;
    hitCount?: number;
    priority?: number;
  },
): string {
  if (lang === 'zh') return sk.desc;
  const tLabel = trTypeLabel(lang, sk.typeLabel);
  const parts: string[] = [];
  if (lang === 'ja') {
    const cls = sk.damageClass === 'physical' ? '物理' : sk.damageClass === 'special' ? '特殊' : '変化';
    parts.push(`${tLabel}タイプの${cls}技`);
    if (sk.rawPower > 0) parts.push(`威力${sk.rawPower}`);
    if (sk.hitCount && sk.hitCount >= 2) parts.push(`${sk.hitCount}回連続攻撃`);
    if (sk.priority && sk.priority > 0) parts.push(`先制+${sk.priority}`);
    if (sk.drainPct) parts.push(`与ダメ${Math.round(sk.drainPct * 100)}%吸収`);
    if (sk.healPct) parts.push(`HP${Math.round(sk.healPct * 100)}%回復`);
    if (sk.critBonus) parts.push(`急所率+${Math.round(sk.critBonus * 100)}%`);
    if (sk.ailment) {
      const aJa: Record<string, string> = {
        paralyze: 'まひ', burn: 'やけど', poison: 'どく', sleep: 'ねむり',
        freeze: 'こおり', weaken: '防御低下', flinch: 'ひるみ', confuse: 'こんらん',
      };
      parts.push(`${aJa[sk.ailment] ?? sk.ailment}付与`);
    }
    return `${parts.join('・')}（CD ${sk.baseCd}秒）`;
  }
  const cls = sk.damageClass === 'physical' ? 'Physical' : sk.damageClass === 'special' ? 'Special' : 'Status';
  if (sk.category === 'support' && sk.rawPower === 0) {
    parts.push(`${tLabel}-type ${cls} move`);
  } else {
    parts.push(`${tLabel}-type ${cls} attack${sk.rawPower > 0 ? ` (Power ${sk.rawPower})` : ''}`);
  }
  if (sk.hitCount && sk.hitCount >= 2) parts.push(`hits ${sk.hitCount}×`);
  if (sk.priority && sk.priority > 0) parts.push(`Priority +${sk.priority}`);
  if (sk.drainPct) parts.push(`drains ${Math.round(sk.drainPct * 100)}% HP`);
  if (sk.healPct) parts.push(`restores ${Math.round(sk.healPct * 100)}% HP`);
  if (sk.critBonus) parts.push(`+${Math.round(sk.critBonus * 100)}% crit`);
  if (sk.ailment) {
    const aEn: Record<string, string> = {
      paralyze: 'Paralyze', burn: 'Burn', poison: 'Poison', sleep: 'Sleep',
      freeze: 'Freeze', weaken: 'Def Break', flinch: 'Flinch', confuse: 'Confuse',
    };
    parts.push(`inflicts ${aEn[sk.ailment] ?? sk.ailment}${sk.ailmentChance ? ` (${sk.ailmentChance}%)` : ''}`);
  }
  return `${parts.join(' · ')} · CD ${sk.baseCd}s.`;
}

const KANTO_EVO_STAGE_EN: Record<string, string> = {
  妙蛙草: 'Ivysaur', 妙蛙花: 'Venusaur', 火恐龙: 'Charmeleon', 喷火龙: 'Charizard',
  卡咪龟: 'Wartortle', 水箭龟: 'Blastoise', 铁甲蛹: 'Metapod', 巴大蝶: 'Butterfree',
  铁壳蛹: 'Kakuna', 大针蜂: 'Beedrill', 比比鸟: 'Pidgeotto', 大比鸟: 'Pidgeot',
  拉达: 'Raticate', 大嘴雀: 'Fearow', 阿柏怪: 'Arbok', 雷丘: 'Raichu',
  穿山王: 'Sandslash', 尼多娜: 'Nidorina', 尼多后: 'Nidoqueen', 尼多力诺: 'Nidorino',
  尼多王: 'Nidoking', 皮可西: 'Clefable', 九尾: 'Ninetales', 胖可丁: 'Wigglytuff',
  大嘴蝠: 'Golbat', 臭臭花: 'Gloom', 霸王花: 'Vileplume', 派拉斯特: 'Parasect',
  摩鲁蛾: 'Venomoth', 三地鼠: 'Dugtrio', 猫老大: 'Persian', 哥达鸭: 'Golduck',
  火爆猴: 'Primeape', 风速狗: 'Arcanine', 蚊香君: 'Poliwhirl', 蚊香泳士: 'Poliwrath',
  勇基拉: 'Kadabra', 胡地: 'Alakazam', 豪力: 'Machoke', 怪力: 'Machamp',
  口呆花: 'Weepinbell', 大食花: 'Victreebel', 毒刺水母: 'Tentacruel', 隆隆石: 'Graveler',
  隆隆岩: 'Golem', 烈焰马: 'Rapidash', 呆壳兽: 'Slowbro', 三合一磁怪: 'Magneton',
  嘟嘟利: 'Dodrio', 白海狮: 'Dewgong', 臭臭泥: 'Muk', 刺甲贝: 'Cloyster',
  鬼斯通: 'Haunter', 耿鬼: 'Gengar', 引梦貘人: 'Hypno', 巨钳蟹: 'Kingler',
  顽皮雷弹: 'Electrode', 椰蛋树: 'Exeggutor', 嘎啦嘎啦: 'Marowak', 双弹瓦斯: 'Weezing',
  钻角犀兽: 'Rhydon', 金鱼王: 'Seaking', 宝石海星: 'Starmie', 暴鲤龙: 'Gyarados',
  多刺菊石兽: 'Omastar', 镰刀盔: 'Kabutops', 卡比兽: 'Snorlax', 哈克龙: 'Dragonair',
  快龙: 'Dragonite',
};

export function trStageName(
  lang: AppLang,
  meta: {
    title: string;
    english: string;
    stageNames: Record<'baby' | 'teen' | 'adult', string>;
    stageDexNos: Record<'baby' | 'teen' | 'adult', string>;
  },
  stage: 'baby' | 'teen' | 'adult',
): string {
  const zh = meta.stageNames[stage];
  if (lang === 'zh') return zh;
  if (KANTO_EVO_STAGE_EN[zh]) return KANTO_EVO_STAGE_EN[zh];
  const baseEn = toTitleCaseSpecies(meta.english);
  if (stage === 'baby' || meta.stageDexNos[stage] === meta.stageDexNos.baby) return baseEn;
  const suffix = stage === 'teen' ? ' II' : ' III';
  return `${baseEn}${suffix}`;
}

export function trSpeciesSummary(
  lang: AppLang,
  meta: {
    title: string;
    english: string;
    dexNo: string;
    rarity: string;
    typeLabel: string;
    trait: string;
    description: string;
    evoLevels: { teen: number; adult: number };
  },
): { trait: string; description: string } {
  if (lang === 'zh') return { trait: meta.trait, description: meta.description };
  const enName = toTitleCaseSpecies(meta.english);
  const tLabel = trTypeLabel(lang, meta.typeLabel);
  if (lang === 'ja') {
    return {
      trait: `${tLabel}タイプ · レア度 ${meta.rarity}`,
      description: `${meta.dexNo} ${enName}。${tLabel}タイプのパートナーポケモン。Lv.${meta.evoLevels.teen} / Lv.${meta.evoLevels.adult}でさらに成長！`,
    };
  }
  return {
    trait: `${tLabel}-Type · ${meta.rarity} Rank`,
    description: `${meta.dexNo} ${enName} — A ${tLabel}-type partner Pokémon that grows stronger in 3D wilds and handheld care.`,
  };
}

export function trSpeciesName(lang: AppLang, zhName: string): string {
  if (lang === 'zh' || !zhName) return zhName;
  if (KANTO_EVO_STAGE_EN[zhName.trim()]) return KANTO_EVO_STAGE_EN[zhName.trim()];
  const { map } = ensureSpeciesMaps();
  return map.get(zhName.trim()) ?? zhName;
}

export function trTrainerName(lang: AppLang, zhName: string): string {
  if (lang === 'zh' || !zhName) return zhName;
  const table = lang === 'ja' ? TRAINER_NAME_JA : TRAINER_NAME_EN;
  return table[zhName.trim()] ?? zhName;
}

const ITEM_EN_FIXES: Record<string, string> = {
  'poke-ball': 'Poké Ball',
  'kings-rock': "King's Rock",
  'exp-share': 'Exp. Share',
  'rage-candy-bar': 'Rage Candy Bar',
  'old-gateau': 'Old Gateau',
  'lumiose-galette': 'Lumiose Galette',
  'big-malasada': 'Big Malasada',
  'moomoo-milk': 'Moomoo Milk',
};

/**
 * Item / berry / held-item / Poké Ball display name for EN & JA modes.
 * The catalogs only carry Chinese names, but every entry points at an official-English sprite slug
 * (e.g. `/sprites/items/oran-berry.png` → "Oran Berry"), so the English name is derived from that.
 */
export function trItemLabel(lang: AppLang, zhName: string, spritePath?: string, idFallback?: string): string {
  if (lang === 'zh' || !zhName) return zhName;
  const base = spritePath
    ? (spritePath.split('/').pop() ?? '').replace(/\.[a-z0-9]+$/i, '')
    : (idFallback ?? '').replace(/_/g, '-');
  if (!base) return zhName;
  if (ITEM_EN_FIXES[base]) return ITEM_EN_FIXES[base];
  return base
    .split('-')
    .filter(Boolean)
    .map((w) => (w === 'poke' ? 'Poké' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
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

  // 3. Translate Pokémon species names & move names (EN) & structured draft unlock descriptions
  if (lang === 'en' && /[\u4e00-\u9fff]/.test(out)) {
    // Handle `解锁第 N 个招式（Type·Class）：...`
    const unlockMatch = out.match(/^解锁第\s*(\d+)\s*个招式（([^·）]+)·([^）]+)）/);
    if (unlockMatch) {
      const slotN = unlockMatch[1];
      const elEn = trTypeLabel('en', unlockMatch[2]);
      const clsRaw = unlockMatch[3];
      const clsEn = clsRaw.includes('物理') ? 'Physical' : clsRaw.includes('特殊') ? 'Special' : 'Support';
      return `Unlock Move Slot #${slotN} (${elEn} · ${clsEn}) — ready for auto-combos!`;
    }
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
  新招入库: 'New Move',
  招式强化: 'Move Up',
  威力强化: 'Power+',
  攻速强化: 'Haste+',
  '弹幕 +1': 'Multi +1',
  范围扩张: 'AoE+',
  穿透贯穿: 'Pierce+',
  会心要害: 'Crit+',
  追踪制导: 'Homing',
  重击震退: 'Knockback',
  异常增幅: 'Status+',
  辅助增幅: 'Support+',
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
  弹幕: 'Multi',
  攻速: 'Haste',
  威力: 'Power',
  范围: 'AoE+',
  穿透: 'Pierce',
  暴击: 'Crit+',
  追踪: 'Homing',
  吸血: 'Drain',
  击退: 'Force',
  异常: 'Status',
  增益: 'Buff+',
  '道具 +1': 'Item +1',
  强化道具: 'Boost',
  战术道具: 'Tactical',
};

const DRAFT_TAG_JA: Record<string, string> = {
  领悟新招: '新しい技',
  新招入库: '新しい技',
  招式强化: '技強化',
  威力强化: '威力+',
  攻速强化: '速攻+',
  '弹幕 +1': '弾数+1',
  范围扩张: '範囲+',
  穿透贯穿: '貫通+',
  会心要害: '急所+',
  追踪制导: '追尾',
  重击震退: '吹飛ばし',
  异常增幅: '状態異常+',
  辅助增幅: '補助+',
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
