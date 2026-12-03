import type { AppLang } from './i18n';
import type { GymBadgeId, HeroId, LabUpgradeId, TrainerTagId } from './metaProgression';

interface BiText {
  en: string;
  ja: string;
}

const LAB_UPGRADE_I18N: Record<
  LabUpgradeId,
  { name: BiText; desc: BiText; perLevel: BiText }
> = {
  training: {
    name: { en: 'Training', ja: 'トレーニング' },
    desc: { en: 'Permanently boosts base damage for your trainer and all squad Pokémon.', ja: '主人公と全味方ポケモンの基礎ダメージを永続強化。' },
    perLevel: { en: 'DMG +5% / Lv', ja: 'ダメージ +5% / Lv' },
  },
  vitality: {
    name: { en: 'Vitality', ja: 'タフネス' },
    desc: { en: 'Increases your trainer’s maximum HP during every adventure.', ja: '出撃時の主人公の最大HPを上昇させます。' },
    perLevel: { en: 'Max HP +14 / Lv', ja: '最大HP +14 / Lv' },
  },
  agility: {
    name: { en: 'Agility', ja: 'スピード' },
    desc: { en: 'Boosts movement speed for 3D exploration and dodging attacks.', ja: '3D探索や弾幕回避の移動速度をアップ。' },
    perLevel: { en: 'Speed +2.5% / Lv', ja: '移動速度 +2.5% / Lv' },
  },
  study: {
    name: { en: 'Study', ja: '研究' },
    desc: { en: 'Increases XP gained in runs so your squad evolves faster.', ja: 'バトル中の獲得経験値を増やし、成長を加速。' },
    perLevel: { en: 'XP +6% / Lv', ja: '経験値 +6% / Lv' },
  },
  trade: {
    name: { en: 'Trade', ja: 'トレード' },
    desc: { en: 'Increases Poké Coins earned from drops and clear rewards.', ja: 'フィールド拾得やクリア報酬のコインを増加。' },
    perLevel: { en: 'Coins +10% / Lv', ja: 'コイン +10% / Lv' },
  },
  fortune: {
    name: { en: 'Fortune', ja: 'ラッキー' },
    desc: { en: 'Boosts Star Sand rewards and lucky critical strike chance.', ja: 'ほしのすな報酬倍率とラッキー急所率を上昇。' },
    perLevel: { en: 'Star Sand +8% · Luck +1.5%', ja: 'ほしのすな +8% · 運 +1.5%' },
  },
  magnet: {
    name: { en: 'Magnet', ja: 'マグネット' },
    desc: { en: 'Expands auto-pickup radius for XP gems and Poké Coins.', ja: '経験値ジェムやコインの自動回収範囲を拡大。' },
    perLevel: { en: 'Pickup +0.7m / Lv', ja: '回収範囲 +0.7m / Lv' },
  },
  leftovers: {
    name: { en: 'Leftovers', ja: 'たべのこし' },
    desc: { en: 'Continuously regenerates trainer HP every second in combat.', ja: 'バトル中、主人公のHPを毎秒じわじわ回復。' },
    perLevel: { en: 'Regen +0.5 HP/s', ja: '毎秒 +0.5 HP回復' },
  },
  haste: {
    name: { en: 'Haste', ja: 'クイック' },
    desc: { en: 'Shortens move cooldowns across your entire 6-Pokémon squad.', ja: '全味方ポケモンの技クールダウンを短縮。' },
    perLevel: { en: 'Haste +3% / Lv', ja: '攻撃速度 +3% / Lv' },
  },
  reroll: {
    name: { en: 'Reroll', ja: 'リロール' },
    desc: { en: 'Grants extra free card rerolls on every level-up draft.', ja: 'レベルアップ選択時の無料更新回数を増加。' },
    perLevel: { en: 'Rerolls +1 / Lv', ja: '更新回数 +1 / Lv' },
  },
  squad_cap: {
    name: { en: 'Squad Cap', ja: '編成上限' },
    desc: { en: 'Increases max active follower Pokémon deployed together in 3D.', ja: '3Dフィールドで同時に出撃できる仲間数を拡大。' },
    perLevel: { en: 'Max Squad +1 / Lv', ja: '同時出撃 +1 / Lv' },
  },
  revives: {
    name: { en: 'Focus Sash', ja: 'きあいのタスキ' },
    desc: { en: 'Revives at full HP with a shockwave & brief invulnerability on KO.', ja: 'HP0時に衝撃波と無敵付きでHP全快復活。' },
    perLevel: { en: 'Revives +1 / Lv', ja: '復活回数 +1 / Lv' },
  },
  crit_rate: {
    name: { en: 'Scope Crit', ja: 'きゅうしょ集中' },
    desc: { en: 'Raises critical hit rate for all trainer and squad attacks.', ja: '全味方技の急所（クリティカル）率を上昇。' },
    perLevel: { en: 'Crit +3.5% / Lv', ja: '急所率 +3.5% / Lv' },
  },
  armor: {
    name: { en: 'Rock Armor', ja: 'がんせきアーマー' },
    desc: { en: 'Reduces incoming collision and boss projectile damage by %.', ja: '接触ダメージやボス弾幕ダメージを割合軽減。' },
    perLevel: { en: 'DMG Taken -4% / Lv', ja: '被ダメージ -4% / Lv' },
  },
  catch_master: {
    name: { en: 'Catch Master', ja: '捕獲マスター' },
    desc: { en: 'Boosts Poké Ball catch rate and extends KO’d wild capture window.', ja: 'ボール捕獲率アップ＆気絶ポケモンの捕獲猶予延長。' },
    perLevel: { en: 'Catch +4% · Time +20%', ja: '捕獲 +4% · 猶予 +20%' },
  },
  supply_pack: {
    name: { en: 'Supply Pack', ja: '冒険パック' },
    desc: { en: 'Start each adventure with extra Super Potion charges.', ja: '出撃時の初期きずぐすり所持数を追加。' },
    perLevel: { en: 'Start Potions +1', ja: '初期きずぐすり +1' },
  },
  stamina_max: {
    name: { en: 'Endurance', ja: 'スタミナ特訓' },
    desc: { en: 'Increases max stamina for longer sprinting, riding & sky soaring.', ja: '主人公とライドの最大スタミナを強化。' },
    perLevel: { en: 'Max Stamina +25', ja: '最大スタミナ +25' },
  },
  mega_resonance: {
    name: { en: 'Keystone Resonance', ja: 'キーストーン共鳴' },
    desc: {
      en: 'Boosts Mega, Gigantamax & Terastal damage, extends Squad Awakening duration & lowers cooldown.',
      ja: 'メガ・キョダイ・テラスの真形態ダメージを強化し、覚醒時間を延長・冷却を短縮。',
    },
    perLevel: {
      en: 'Form DMG +6% · +1.5s · CD -5%',
      ja: '真形態ダメ+6%・+1.5秒・CD-5%',
    },
  },
  awakening_slots: {
    name: { en: 'Awakening Slots', ja: '共鳴覚醒枠' },
    desc: {
      en: 'Expands permanent run Awakening slots from Trainer Level-Ups (up to 6/6) and speeds up Bond Tera charge.',
      ja: 'レベルアップ時の常駐覚醒枠を拡張（最大6/6）し、絆テラス充電を加速。',
    },
    perLevel: {
      en: 'Awakening Slot +1 · Bond +15%',
      ja: '常駐覚醒枠 +1・絆充電 +15%',
    },
  },
  alpha_radar: {
    name: { en: 'Alpha Radar', ja: 'オヤブンレーダー' },
    desc: {
      en: 'Boosts wild Alpha encounter rate, catch rate, and permanently strengthens your own Alpha Pokémon in 3D runs.',
      ja: '野生オヤブン出現率と捕獲率を上げ、味方オヤブンの3D火力を永久強化。',
    },
    perLevel: {
      en: 'Alpha Spawn +2.5% · Alpha DMG +6%',
      ja: '出現+2.5%・味方オヤブン+6%',
    },
  },
  trinity_catalyst: {
    name: { en: 'Resonance Catalyst', ja: '時空触媒装置' },
    desc: {
      en: 'Amplifies Keystone Nova, G-Max Stomp, Tera Shatter & Trinity Meteor damage and raises rare Pact card odds.',
      ja: '鍵石余震・キョダイ震地・テラス砕晶・三位一体星隕を強化し、契約カード出現率UP。',
    },
    perLevel: {
      en: 'Form Proc +15% · Pact Rate +8%',
      ja: '形態技+15%・契約率+8%',
    },
  },
};

export function trLabUpgrade(
  lang: AppLang,
  u: { id: LabUpgradeId; name: string; desc: string; perLevelLabel: string },
): { name: string; desc: string; perLevelLabel: string } {
  if (lang === 'zh') return { name: u.name, desc: u.desc, perLevelLabel: u.perLevelLabel };
  const e = LAB_UPGRADE_I18N[u.id];
  if (!e) return { name: u.name, desc: u.desc, perLevelLabel: u.perLevelLabel };
  return { name: e.name[lang], desc: e.desc[lang], perLevelLabel: e.perLevel[lang] };
}

export function trLabEffectSummary(lang: AppLang, id: LabUpgradeId, lv: number, zhFallback: string): string {
  if (lang === 'zh') return zhFallback;
  const n = Math.max(0, lv);
  const ja = lang === 'ja';
  switch (id) {
    case 'training': return ja ? `ダメージ +${n * 5}%` : `DMG +${n * 5}%`;
    case 'vitality': return ja ? `最大HP +${n * 14}` : `Max HP +${n * 14}`;
    case 'agility': return ja ? `移動速度 +${+(n * 2.5).toFixed(1)}%` : `Speed +${+(n * 2.5).toFixed(1)}%`;
    case 'study': return ja ? `経験値 +${n * 6}%` : `XP +${n * 6}%`;
    case 'trade': return ja ? `コイン +${n * 10}%` : `Coins +${n * 10}%`;
    case 'fortune': return ja ? `ほしのすな +${n * 8}% / 運 +${+(n * 1.5).toFixed(1)}%` : `Star Sand +${n * 8}% / Luck +${+(n * 1.5).toFixed(1)}%`;
    case 'magnet': return ja ? `回収 +${+(n * 0.7).toFixed(1)}m` : `Pickup +${+(n * 0.7).toFixed(1)}m`;
    case 'leftovers': return ja ? `再生 +${+(n * 0.5).toFixed(1)} HP/秒` : `Regen +${+(n * 0.5).toFixed(1)} HP/s`;
    case 'haste': return ja ? `攻撃速度 +${n * 3}%` : `Haste +${n * 3}%`;
    case 'reroll': return ja ? `更新回数 +${n}` : `Rerolls +${n}`;
    case 'squad_cap': return ja ? `編成上限 +${n}` : `Squad Cap +${n}`;
    case 'revives': return ja ? `復活回数 +${n}` : `Revives +${n}`;
    case 'crit_rate': return ja ? `急所率 +${+(n * 3.5).toFixed(1)}%` : `Crit +${+(n * 3.5).toFixed(1)}%`;
    case 'armor': return ja ? `被ダメージ -${n * 4}%` : `DMG Taken -${n * 4}%`;
    case 'catch_master': return ja ? `捕獲 +${n * 4}% / 猶予 +${n * 20}%` : `Catch +${n * 4}% / Time +${n * 20}%`;
    case 'supply_pack': return ja ? `初期傷薬 +${n}` : `Potions +${n}`;
    case 'stamina_max': return ja ? `スタミナ +${n * 25}` : `Stamina +${n * 25}`;
    case 'mega_resonance':
      return ja
        ? `真形態 +${n * 6}% / +${+(n * 1.5).toFixed(1)}秒 / CD -${n * 5}%`
        : `Form +${n * 6}% / +${+(n * 1.5).toFixed(1)}s / CD -${n * 5}%`;
    case 'awakening_slots':
      return ja
        ? `覚醒枠 +${n} / 絆充電 +${n * 15}%`
        : `Slots +${n} / Bond +${n * 15}%`;
    case 'alpha_radar':
      return ja
        ? `オヤブン出現 +${+(n * 2.5).toFixed(1)}% / 火力 +${n * 6}%`
        : `Alpha +${+(n * 2.5).toFixed(1)}% / DMG +${n * 6}%`;
    case 'trinity_catalyst':
      return ja
        ? `形態技 +${n * 15}% / 契約率 +${n * 8}%`
        : `Procs +${n * 15}% / Pact +${n * 8}%`;
  }
}

const HERO_I18N: Record<
  HeroId,
  {
    name: BiText;
    bio: BiText;
    evoTitles: [BiText, BiText, BiText];
  }
> = {
  red: {
    name: { en: 'Red', ja: 'レッド' },
    bio: {
      en: 'Passionate rookie trainer who inspires squad burst speed and shockwave Poké Ball throws.',
      ja: '情熱あふれるトレーナー。味方の連撃速度を引き上げ、衝撃ボールで敵を制圧。',
    },
    evoTitles: [
      { en: 'Rookie Trainer', ja: '新人トレーナー' },
      { en: 'Ace Commander', ja: 'エース司令官' },
      { en: 'Living Legend', ja: '伝説のチャンピオン' },
    ],
  },
  misty: {
    name: { en: 'Misty', ja: 'カスミ' },
    bio: {
      en: 'Agile Cerulean Water specialist who sustains the squad with tidal shields and healing waves.',
      ja: '機動と回復を兼ね備えたハナダの水使い。潮汐波と癒やしの水幕を展開。',
    },
    evoTitles: [
      { en: 'Cerulean Leader', ja: 'ハナダジムリーダー' },
      { en: 'Tidecaller', ja: '蒼海の潮使い' },
      { en: 'Spring Sovereign', ja: '聖泉覚醒形態' },
    ],
  },
  brock: {
    name: { en: 'Brock', ja: 'タケシ' },
    bio: {
      en: 'Stalwart Pewter vanguard who shrugs off barrages and shatters hordes with landing quakes.',
      ja: '鉄壁の重装指揮官。弾幕を受け止め、着地岩震で敵の包囲を粉砕。',
    },
    evoTitles: [
      { en: 'Pewter Leader', ja: 'ニビジムリーダー' },
      { en: 'Stone Bastion', ja: '堅岩の守護者' },
      { en: 'Titan Earthshaker', ja: 'タイタン大地覚醒' },
    ],
  },
  blue: {
    name: { en: 'Blue', ja: 'グリーン' },
    bio: {
      en: 'Prodigy rival tactician built for blistering crit chains and boss-slaying burst.',
      ja: '高火力とボス討伐に特化した天才ライバル。高速連撃と急所貫通が武器。',
    },
    evoTitles: [
      { en: 'Kanto Rival', ja: 'カントーの天才ライバル' },
      { en: 'Viridian Tactician', ja: 'トキワの戦術家' },
      { en: 'Apex Challenger', ja: '宿命の終焉形態' },
    ],
  },
};

const HERO_SKILL_I18N: Record<string, { name: BiText; desc: BiText; evolvedName: BiText; evolvedDesc: BiText }> = {
  red_command: {
    name: { en: 'Ace Command', ja: 'エース指令' },
    desc: { en: 'Squad cooldown -4%/Lv and DMG +4%/Lv.', ja: '全味方のCD -4%/Lv・ダメージ +4%/Lv。' },
    evolvedName: { en: 'Champion Aura EX', ja: 'チャンピオン領域・極' },
    evolvedDesc: { en: 'Awakened! Bonus +18% squad DMG and surging crit rate!', ja: '覚醒！味方ダメージさらに+18%、急所率大幅UP！' },
  },
  red_ball_burst: {
    name: { en: 'Shockwave Throw', ja: 'チャージ投球' },
    desc: { en: 'Every 5s, hurl a shockwave Poké Ball at the nearest threat.', ja: '5秒ごとに最寄りの強敵へ衝撃ボールを自動投擲。' },
    evolvedName: { en: 'Master Ball Surge', ja: 'マスターボール衝撃波' },
    evolvedDesc: { en: 'Awakened! Launches 3 piercing Master Balls with AoE blasts!', ja: '覚醒！貫通爆発するマスターボールを3連発！' },
  },
  misty_tide: {
    name: { en: 'Riptide Ring', ja: '激流タイド' },
    desc: { en: 'Periodically unleashes a water ring that damages & knocks back foes.', ja: '定期的に水の衝撃輪を放ち周囲の敵を吹き飛ばす。' },
    evolvedName: { en: 'Abyssal Surge', ja: '海皇ストリーム' },
    evolvedDesc: { en: 'Awakened! Double radius & rapid cooldown clears entire waves!', ja: '覚醒！範囲2倍＆CD大幅短縮で敵群を一掃！' },
  },
  misty_heal: {
    name: { en: 'Healing Veil', ja: '癒やしの水幕' },
    desc: { en: 'Restores 3%/Lv trainer HP every 8s & boosts agility.', ja: '8秒ごとに主人公HPを3%/Lv回復＆機動力UP。' },
    evolvedName: { en: 'Sacred Spring', ja: '聖泉の加護' },
    evolvedDesc: { en: 'Awakened! Double healing plus permanent bonus Max HP!', ja: '覚醒！回復量2倍＆最大HPを永続加算！' },
  },
  brock_armor: {
    name: { en: 'Rockslide Guard', ja: 'いわなだれ障壁' },
    desc: { en: 'Reduces damage taken by 5%/Lv & extends hit invulnerability.', ja: '被ダメージ5%/Lv軽減＆無敵時間を延長。' },
    evolvedName: { en: 'Earth Bulwark', ja: '大地の防壁' },
    evolvedDesc: { en: 'Awakened! 35% damage reduction plus steady HP regeneration!', ja: '覚醒！ダメージ35%軽減＆定期HP回復を獲得！' },
  },
  brock_quake: {
    name: { en: 'Landing Quake', ja: 'ハンマークエイク' },
    desc: { en: 'Every 3D jump landing triggers a rock shockwave around you!', ja: '3Dジャンプ着地ごとに周囲へ岩石衝撃波を発生！' },
    evolvedName: { en: 'Titan Fissure', ja: 'タイタン裂地' },
    evolvedDesc: { en: 'Awakened! Double-radius seismic slam flattens nearby hordes!', ja: '覚醒！2倍範囲の巨大岩震で周囲を一網打尽！' },
  },
  blue_combo: {
    name: { en: 'Double Chain', ja: 'ダブルチェイン' },
    desc: { en: 'Boosts crit combo DMG +6%/Lv and accelerates squad tempo.', ja: '急所連撃ダメージ+6%/Lv＆仲間の行動を加速。' },
    evolvedName: { en: 'Infinite Sync', ja: 'インフィニット連携' },
    evolvedDesc: { en: 'Awakened! Massive crit multiplier & permanent -14% squad CD!', ja: '覚醒！急所倍率急上昇＆全隊CDを永続-14%！' },
  },
  blue_slayer: {
    name: { en: 'Weakness Insight', ja: '弱点看破' },
    desc: { en: 'Deals +10%/Lv bonus damage to trainers and Guardian Bosses.', ja: 'トレーナーと守護者ボスへのダメージ+10%/Lv。' },
    evolvedName: { en: 'Fated Finale', ja: '宿命の終結' },
    evolvedDesc: { en: 'Awakened! +75% boss damage and double Star Sand from bosses!', ja: '覚醒！ボスダメージ+75%＆ボスほしのすな2倍！' },
  },
};

export function trHeroMeta(
  lang: AppLang,
  id: HeroId,
  tier: 0 | 1 | 2,
  fallback: { name: string; bio: string; evoTitle: string },
): { name: string; bio: string; evoTitle: string } {
  if (lang === 'zh') return fallback;
  const h = HERO_I18N[id];
  if (!h) return fallback;
  return {
    name: h.name[lang],
    bio: h.bio[lang],
    evoTitle: h.evoTitles[tier][lang],
  };
}

export function trHeroSkillMeta<
  T extends { id: string; name: string; desc: string; evolvedName: string; evolvedDesc: string },
>(lang: AppLang, sk: T): T {
  if (lang === 'zh') return sk;
  const e = HERO_SKILL_I18N[sk.id];
  if (!e) return sk;
  return {
    ...sk,
    name: e.name[lang],
    desc: e.desc[lang],
    evolvedName: e.evolvedName[lang],
    evolvedDesc: e.evolvedDesc[lang],
  };
}

const TRAINER_TAG_I18N: Record<TrainerTagId, { name: BiText; unlock: BiText; perk: BiText }> = {
  rookie_trainer: {
    name: { en: 'Rookie Trainer', ja: '見習いトレーナー' },
    unlock: { en: 'Unlocked by default', ja: '初期解放' },
    perk: {
      en: 'All HP +8% · ATK +5% · 1 Run Awakening Slot',
      ja: '全HP +8%・攻撃 +5%・常駐覚醒枠 1',
    },
  },
  forest_ranger: {
    name: { en: 'Rising Trainer', ja: '中堅トレーナー' },
    unlock: { en: 'Defeat 60 wild Pokémon total', ja: 'ポケモン累計60体撃破' },
    perk: {
      en: 'Grass/Elec/Normal ATK +16% · 2 Awakening Slots (12s)',
      ja: '草/電/無 攻撃+16%・常駐覚醒枠 2（12秒）',
    },
  },
  gym_challenger: {
    name: { en: 'Ace Challenger', ja: 'エリートトレーナー' },
    unlock: { en: 'Earn any 1 Gym Badge', ja: 'ジムバッジを1個獲得' },
    perk: {
      en: 'Boss DMG +18% · CD -6% · 3 Awakening Slots (+8% Form DMG)',
      ja: 'ボスダメ+18%・CD-6%・常駐覚醒枠 3（真形態+8%）',
    },
  },
  gym_leader: {
    name: { en: 'Vanguard Trainer', ja: 'エーストレーナー' },
    unlock: { en: 'Earn 3 Gym Badges total', ja: 'ジムバッジ累計3個獲得' },
    perk: {
      en: 'All ATK +16% · HP +15% · 4 Awakening Slots (+12% Form DMG)',
      ja: '全攻撃+16%・HP+15%・常駐覚醒枠 4（真形態+12%）',
    },
  },
  elite_four: {
    name: { en: 'Master Trainer', ja: 'マスタートレーナー' },
    unlock: { en: 'Earn 5 Gym Badges total', ja: 'ジムバッジ累計5個獲得' },
    perk: {
      en: 'Fire/Water/Ghost/Dragon +24% · 5 Awakening Slots (+16%)',
      ja: '炎/水/霊/竜+24%・常駐覚醒枠 5（真形態+16%）',
    },
  },
  kanto_champion: {
    name: { en: 'Champion', ja: 'チャンピオン' },
    unlock: { en: 'Earn 6 Gym Badges total', ja: 'ジムバッジ累計6個獲得' },
    perk: {
      en: 'All ATK +28% · HP +25% · Full 6/6 Awakening Slots (+22%)',
      ja: '全攻撃+28%・HP+25%・6/6 全隊常駐覚醒枠（+22%）',
    },
  },
};

export function trTrainerTagMeta<
  T extends { id: TrainerTagId; name: string; unlockText: string; perkText: string },
>(lang: AppLang, tag: T): T {
  if (lang === 'zh') return tag;
  const e = TRAINER_TAG_I18N[tag.id];
  if (!e) return tag;
  return { ...tag, name: e.name[lang], unlockText: e.unlock[lang], perkText: e.perk[lang] };
}

export const GYM_BADGE_I18N: Record<GymBadgeId, { name: BiText; gym: BiText; hint: BiText; perk: BiText }> = {
  boulder_badge: {
    name: { en: 'Boulder Badge', ja: 'グレーバッジ' },
    gym: { en: 'Pewter Gym', ja: 'ニビジム' },
    hint: { en: 'Defeat Gym Leader Brock or clear Verdant Forest', ja: 'タケシ撃破または青翠の森クリア' },
    perk: { en: 'Normal ATK +15% · Squad HP +20', ja: 'ノーマル攻撃+15%・全員HP+20' },
  },
  cascade_badge: {
    name: { en: 'Cascade Badge', ja: 'ブルーバッジ' },
    gym: { en: 'Cerulean Gym', ja: 'ハナダジム' },
    hint: { en: 'Defeat Gym Leader Misty or clear Storm Coast', ja: 'カスミ撃破または嵐の海岸クリア' },
    perk: { en: 'Water/Fairy ATK +18% · CD -6%', ja: '水/フェアリー攻撃+18%・CD -6%' },
  },
  thunder_badge: {
    name: { en: 'Thunder Badge', ja: 'オレンジバッジ' },
    gym: { en: 'Vermilion Gym', ja: 'クチバジム' },
    hint: { en: 'Defeat Lt. Surge or clear Cinnabar Volcano', ja: 'マチス撃破またはグレン火山クリア' },
    perk: { en: 'Electric ATK +22% · Haste +8%', ja: 'でんき攻撃+22%・攻撃速度+8%' },
  },
  rainbow_badge: {
    name: { en: 'Rainbow Badge', ja: 'レインボーバッジ' },
    gym: { en: 'Celadon Gym', ja: 'タマムシジム' },
    hint: { en: 'Defeat Gym Leader Erika or reach 150 total KOs', ja: 'エリカ撃破または累計150体撃破' },
    perk: { en: 'Grass ATK +20% · +0.6 HP/s Regen', ja: 'くさ攻撃+20%・毎秒0.6 HP回復' },
  },
  soul_badge: {
    name: { en: 'Soul Badge', ja: 'ピンクバッジ' },
    gym: { en: 'Fuchsia Gym', ja: 'セキチクジム' },
    hint: { en: 'Catch 12 Pokémon or defeat 200 wild foes', ja: '12体捕獲または野生200体撃破' },
    perk: { en: 'Poison/Dark/Fairy ATK +16% · Crit +3%', ja: '毒/悪/妖攻撃+16%・急所+3%' },
  },
  marsh_badge: {
    name: { en: 'Marsh Badge', ja: 'ゴールドバッジ' },
    gym: { en: 'Saffron Gym', ja: 'ヤマブキジム' },
    hint: { en: 'Register 20 Dex species or finish 5 runs', ja: '図鑑20種登録または5回探索完了' },
    perk: { en: 'Psychic/Ghost ATK +18% · CD -5%', ja: '超/霊攻撃+18%・CD -5%' },
  },
  volcano_badge: {
    name: { en: 'Volcano Badge', ja: 'クリムゾンバッジ' },
    gym: { en: 'Cinnabar Gym', ja: 'グレンジム' },
    hint: { en: 'Clear 2 runs or reach 300 total KOs', ja: '2回クリアまたは累計300体撃破' },
    perk: { en: 'Fire/Dragon ATK +20% · Higher Crit', ja: 'ほのお/ドラゴン攻撃+20%・急所UP' },
  },
  earth_badge: {
    name: { en: 'Earth Badge', ja: 'グリーンバッジ' },
    gym: { en: 'Viridian Gym', ja: 'トキワジム' },
    hint: { en: 'Defeat Rival Blue or clear Sky Glacier', ja: 'ライバルグリーン撃破または天空氷河クリア' },
    perk: { en: 'Ghost/Psychic & All ATK +12% · Coins +15%', ja: '全タイプ攻撃+12%・コイン+15%' },
  },
  shanghai_pearl_badge: {
    name: { en: 'Pearl Spire Badge', ja: '上海パールバッジ' },
    gym: { en: 'Shanghai Lujiazui Gym', ja: '上海陸家嘴ジム' },
    hint: { en: 'Complete the Shanghai World Tour Gym challenge', ja: '上海ツアーのジム挑戦を達成' },
    perk: { en: 'Electric/Steel ATK +14% · SPD +4%', ja: '電/鋼攻撃+14%・速度+4%' },
  },
  beijing_dragon_badge: {
    name: { en: 'Imperial Dragon Badge', ja: '北京金龍バッジ' },
    gym: { en: 'Beijing Taihe Gym', ja: '北京太和ジム' },
    hint: { en: 'Complete the Beijing World Tour Gym challenge', ja: '北京ツアーのジム挑戦を達成' },
    perk: { en: 'Dragon/Fire ATK +16% · Squad HP +15', ja: '竜/炎攻撃+16%・全員HP+15' },
  },
  tokyo_neon_badge: {
    name: { en: 'Neon Tower Badge', ja: '東京ネオンバッジ' },
    gym: { en: 'Tokyo Shibuya Gym', ja: '東京渋谷ジム' },
    hint: { en: 'Complete the Tokyo World Tour Gym challenge', ja: '東京ツアーのジム挑戦を達成' },
    perk: { en: 'Electric/Flying Haste +7% · CD -4%', ja: '電/飛 攻撃速度+7%・CD -4%' },
  },
  kyoto_sakura_badge: {
    name: { en: 'Sakura Shrine Badge', ja: '京都落桜バッジ' },
    gym: { en: 'Kyoto Arashiyama Gym', ja: '京都嵐山ジム' },
    hint: { en: 'Complete the Kyoto World Tour Gym challenge', ja: '京都ツアーのジム挑戦を達成' },
    perk: { en: 'Grass/Fairy ATK +15% · +0.4 HP/s Regen', ja: '草/妖攻撃+15%・毎秒0.4 HP回復' },
  },
  seoul_star_badge: {
    name: { en: 'Han Star Badge', ja: 'ソウル星耀バッジ' },
    gym: { en: 'Seoul Namsan Gym', ja: 'ソウル南山ジム' },
    hint: { en: 'Complete the Seoul World Tour Gym challenge', ja: 'ソウルツアーのジム挑戦を達成' },
    perk: { en: 'Ice/Fighting ATK +16% · Coins +8%', ja: '氷/格攻撃+16%・コイン+8%' },
  },
  taipei_cloud_badge: {
    name: { en: 'Cloud Peak Badge', ja: '台北雲海バッジ' },
    gym: { en: 'Taipei Xinyi Gym', ja: '台北信義ジム' },
    hint: { en: 'Complete the Taipei World Tour Gym challenge', ja: '台北ツアーのジム挑戦を達成' },
    perk: { en: 'Water/Flying ATK +14% · SPD +5%', ja: '水/飛攻撃+14%・速度+5%' },
  },
  shiny_hunter_badge: {
    name: { en: 'Shiny Hunter Badge', ja: '色違いハンターバッジ' },
    gym: { en: 'Shiny Hall of Fame', ja: '色違いコレクション殿堂' },
    hint: { en: 'Catch any wild ★Shiny Pokémon', ja: '野生の★色違いポケモンを捕獲' },
    perk: { en: 'All ATK +8% · Luck & Coins +10%', ja: '全攻撃+8%・運とコイン+10%' },
  },
  dex_professor_badge: {
    name: { en: 'Dex Professor Badge', ja: '図鑑博士バッジ' },
    gym: { en: 'Oak’s Lab Honor', ja: 'オーキド研究所栄誉' },
    hint: { en: 'Register 45+ species in your Pokédex', ja: 'ポケモン図鑑を45種以上登録' },
    perk: { en: 'All ATK +10% · XP Gain +15%', ja: '全攻撃+10%・経験値+15%' },
  },
  league_champion_badge: {
    name: { en: 'Indigo Champion Badge', ja: 'セキエイ王者バッジ' },
    gym: { en: 'Pokémon League Hall', ja: 'ポケモンリーグ殿堂' },
    hint: { en: 'Defeat 10 Bosses & clear all Kanto regions', ja: 'ボス10体撃破＆カントー全エリア制覇' },
    perk: { en: 'All ATK +16% · CD -6% · Coins +12%', ja: '全攻撃+16%・CD -6%・コイン+12%' },
  },
  mega_awakener_badge: {
    name: { en: 'Keystone Awakener Badge', ja: 'キーストーン覚醒バッジ' },
    gym: { en: 'True-Form Resonance Hall', ja: '真形態共鳴殿堂' },
    hint: { en: 'Permanently awaken any partner via a run Level-Up card', ja: 'レベルアップで味方1体を常駐真形態覚醒' },
    perk: { en: 'All ATK +8% · True-Form CD -5%', ja: '全攻撃+8%・真形態CD -5%' },
  },
  trinity_resonance_badge: {
    name: { en: 'Trinity Resonance Badge', ja: '時空三位一体バッジ' },
    gym: { en: 'Kalos · Galar · Paldea Nexus', ja: 'カロス・ガラル・パルデア合鳴' },
    hint: { en: 'Activate Trinity Resonance (Mega + G-Max + Tera together)', ja: 'メガ＋キョダイ＋テラスの三位一体共鳴を発動' },
    perk: { en: 'All ATK +14% · CD -6% · Coins +10%', ja: '全攻撃+14%・CD -6%・コイン+10%' },
  },
  alpha_tamer_badge: {
    name: { en: 'Alpha Tamer Badge', ja: 'オヤブンテイマーバッジ' },
    gym: { en: 'Hisui Alpha Guild', ja: 'ヒスイ・オヤブン協会' },
    hint: { en: 'Catch any wild giant Alpha Pokémon', ja: '野生の巨大オヤブンポケモンを捕獲' },
    perk: { en: 'All ATK +10% · Coins +8%', ja: '全攻撃+10%・コイン+8%' },
  },
};

export function trGymBadgeMeta<
  T extends { id: GymBadgeId; name: string; gymName: string; unlockHint: string; perkText: string },
>(lang: AppLang, b: T): T {
  if (lang === 'zh') return b;
  const e = GYM_BADGE_I18N[b.id];
  if (!e) return b;
  return { ...b, name: e.name[lang], gymName: e.gym[lang], unlockHint: e.hint[lang], perkText: e.perk[lang] };
}

const BOUNTY_TIER_I18N: Record<string, BiText> = {
  简单: { en: 'Easy', ja: '初級' },
  中等: { en: 'Medium', ja: '中級' },
  困难: { en: 'Hard', ja: '上級' },
  坚持不懈: { en: 'Steady', ja: '継続' },
  壮举: { en: 'Feat', ja: '偉業' },
  挑战: { en: 'Challenge', ja: '挑戦' },
};

const BOUNTY_TITLE_I18N: Record<string, { title: BiText; desc: BiText }> = {
  原野巡逻员: {
    title: { en: 'Wilds Patrol', ja: '原野パトロール' },
    desc: { en: 'Defeat 60 wild opponents in 3D adventures.', ja: '3D冒険で野生ポケモンを累計60体撃破。' },
  },
  寻宝猎手: {
    title: { en: 'Treasure Hunter', ja: 'トレジャーハンター' },
    desc: { en: 'Earn 120 Poké Coins from adventures or care.', ja: '冒険や育成でコインを累計120枚獲得。' },
  },
  贴心训练家: {
    title: { en: 'Caring Trainer', ja: 'やさしいトレーナー' },
    desc: { en: 'Feed, interact, or open blind boxes 3 times.', ja: 'お世話・ふれあい・ガチャを累計3回実行。' },
  },
  元素火力网: {
    title: { en: 'Elemental Barrage', ja: 'エレメント火力網' },
    desc: { en: 'Deal 8,000 total damage in 3D battles.', ja: '3Dバトルで累計8,000ダメージを与える。' },
  },
  潜能激发: {
    title: { en: 'Power Awakening', ja: 'ポテンシャル解放' },
    desc: { en: 'Pick 6 upgrade cards during level-up drafts.', ja: 'レベルアップ強化カードを累計6回選択。' },
  },
  精锐清扫: {
    title: { en: 'Elite Sweep', ja: '精鋭掃討' },
    desc: { en: 'Defeat 180 wild foes and trainers total.', ja: '野生・トレーナーを累計180体撃破。' },
  },
  守护者讨伐: {
    title: { en: 'Guardian Slayer', ja: '守護者討伐' },
    desc: { en: 'Defeat 1 Region Guardian or Endless Boss.', ja: 'エリア守護者またはボスを1体撃破。' },
  },
  势不可挡: {
    title: { en: 'Unstoppable', ja: '破竹の勢い' },
    desc: { en: 'Defeat 350 enemy Pokémon total.', ja: '敵ポケモンを累計350体撃破。' },
  },
  完美凯旋: {
    title: { en: 'Flawless Clear', ja: '完全制覇' },
    desc: { en: 'Complete and clear 1 3D story region run.', ja: '3Dエリア討伐を1回クリア。' },
  },
  连胜凯歌: {
    title: { en: 'Victory Streak', ja: '連勝の凱歌' },
    desc: { en: 'Clear 3 3D region runs this week.', ja: '今週3Dエリア討伐を累計3回クリア。' },
  },
  百战之师: {
    title: { en: 'Veteran Squad', ja: '百戦錬磨' },
    desc: { en: 'Defeat 800 enemy Pokémon this week.', ja: '今週敵ポケモンを累計800体撃破。' },
  },
  极限输出王: {
    title: { en: 'Damage Overlord', ja: '限界火力王' },
    desc: { en: 'Deal 45,000 total damage this week.', ja: '今週累計45,000ダメージを与える。' },
  },
  财富大亨: {
    title: { en: 'Coin Tycoon', ja: 'コイン長者' },
    desc: { en: 'Collect 800 Poké Coins this week.', ja: '今週コインを累計800枚獲得。' },
  },
  活传说猎手: {
    title: { en: 'Mythic Hunter', ja: '伝説ハンター' },
    desc: { en: 'Defeat 4 Region Guardian Bosses this week.', ja: '今週守護者ボスを累計4体撃破。' },
  },
  终极成长者: {
    title: { en: 'Master Evolver', ja: '究極の成長' },
    desc: { en: 'Pick 24 level-up upgrades this week.', ja: '今週レベルアップ強化を累計24回選択。' },
  },
};

export function trBountySlot(
  lang: AppLang,
  b: { tierLabel: string; title: string; desc: string },
): { tierLabel: string; title: string; desc: string } {
  if (lang === 'zh') return b;
  const tier = BOUNTY_TIER_I18N[b.tierLabel]?.[lang] ?? b.tierLabel;
  const entry = BOUNTY_TITLE_I18N[b.title];
  return {
    tierLabel: tier,
    title: entry ? entry.title[lang] : b.title,
    desc: entry ? entry.desc[lang] : b.desc,
  };
}

export function trCountdown(lang: AppLang, zhCountdown: string): string {
  if (lang === 'zh') return zhCountdown;
  const hm = zhCountdown.match(/(\d+)\s*小时\s*(\d+)\s*分钟/);
  if (hm) {
    return lang === 'ja' ? `${hm[1]}時間 ${hm[2]}分` : `${hm[1]}h ${hm[2]}m`;
  }
  const dh = zhCountdown.match(/(\d+)\s*天\s*(\d+)\s*小时/);
  if (dh) {
    return lang === 'ja' ? `${dh[1]}日 ${dh[2]}時間` : `${dh[1]}d ${dh[2]}h`;
  }
  return zhCountdown;
}
