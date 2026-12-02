import type { AppLang } from './i18n';
import { ACHIEVEMENTS } from './achievements';
import { trAchievement } from './i18nAchievements';
import { trItemLabel, trSpeciesName, trWorldOverlayText } from './i18nGame';
import type { NatureId, TalentId } from '../types/pet';
import type { BondMilestoneDef, MegaFormDef } from './metaProgression';

interface BiPair {
  en: string;
  ja: string;
}

const NATURE_I18N: Record<NatureId, { name: BiPair; perk: BiPair }> = {
  adamant: {
    name: { en: 'Adamant', ja: 'いじっぱり' },
    perk: { en: 'Resolute will · High stamina', ja: '意志が固く元気いっぱい' },
  },
  jolly: {
    name: { en: 'Jolly', ja: 'ようき' },
    perk: { en: 'Bright & upbeat · Loves adventure', ja: '陽気で冒険が大好き' },
  },
  gentle: {
    name: { en: 'Gentle', ja: 'おとなしい' },
    perk: { en: 'Affectionate · Bonds quickly', ja: '甘えん坊でなつきやすい' },
  },
  timid: {
    name: { en: 'Timid', ja: 'おくびょう' },
    perk: { en: 'Sensitive & quick · Loves soft care', ja: '繊細で優しいケアが好き' },
  },
  relaxed: {
    name: { en: 'Relaxed', ja: 'のんき' },
    perk: { en: 'Easygoing · Sleeps soundly', ja: 'のんびり屋でぐっすり眠る' },
  },
  naughty: {
    name: { en: 'Naughty', ja: 'やんちゃ' },
    perk: { en: 'Energetic · Endlessly curious', ja: '元気満々で好奇心旺盛' },
  },
  serious: {
    name: { en: 'Serious', ja: 'まじめ' },
    perk: { en: 'Focused & steady · Dedicated learner', ja: '真面目で特訓に熱心' },
  },
  naive: {
    name: { en: 'Naive', ja: 'むじゃき' },
    perk: { en: 'Innocent foodie · Adores sweet berries', ja: '無邪気で甘い木の実が大好き' },
  },
};

export function trNature<T extends { id: NatureId; name: string; perk: string }>(
  lang: AppLang,
  nature: T,
): T {
  if (lang === 'zh') return nature;
  const e = NATURE_I18N[nature.id];
  if (!e) return nature;
  return { ...nature, name: e.name[lang], perk: e.perk[lang] };
}

const TALENT_I18N: Record<TalentId, { name: BiPair; perk: BiPair }> = {
  prodigy: {
    name: { en: 'Training Prodigy', ja: '特訓の天才' },
    perk: { en: 'EXP Gain +20%', ja: '獲得EXP +20%' },
  },
  lucky: {
    name: { en: 'Lucky Charm', ja: '招きラッキー' },
    perk: { en: 'Coins Earned +25%', ja: '獲得コイン +25%' },
  },
  gourmet: {
    name: { en: 'Hearty Gourmet', ja: '元気グルメ' },
    perk: { en: 'Feeding fullness & mood +20%', ja: 'ごはん満腹・機嫌 +20%' },
  },
  sweetheart: {
    name: { en: 'Sweetheart', ja: '甘え上手' },
    perk: { en: 'Bonus Bond & EXP from petting', ja: 'なでなでの絆＆EXPアップ' },
  },
  energetic: {
    name: { en: 'Perpetual Spark', ja: '無限エネルギー' },
    perk: { en: 'Faster energy recovery · Always lively', ja: '体力回復アップ・元気持続' },
  },
  clean_freak: {
    name: { en: 'Sparkle Lover', ja: 'きれい好き' },
    perk: { en: 'Stays clean · Double bath mood', ja: '汚れにくい・お風呂機嫌2倍' },
  },
  tough: {
    name: { en: 'Iron Vitality', ja: '鉄壁ボディ' },
    perk: { en: 'Resilient health · Rarely sick', ja: '丈夫な体質・病気になりにくい' },
  },
  shiny_soul: {
    name: { en: 'Radiant Potential', ja: 'きらめく才能' },
    perk: { en: 'All-round gift · EXP & Coins +15%', ja: '万能才能・EXP＆コイン +15%' },
  },
};

export function trTalent<T extends { id: TalentId; name: string; perk: string }>(
  lang: AppLang,
  talent: T,
): T {
  if (lang === 'zh') return talent;
  const e = TALENT_I18N[talent.id];
  if (!e) return talent;
  return { ...talent, name: e.name[lang], perk: e.perk[lang] };
}

const BOND_MS_I18N: Record<number, { title: BiPair; perk: BiPair }> = {
  2: {
    title: { en: 'New Pal', ja: 'はじめの絆' },
    perk: { en: 'Unlocks Stage 2 Evo · Base ATK +4%', ja: '1段階進化解放・基礎攻撃 +4%' },
  },
  3: {
    title: { en: 'Trusted', ja: '信頼' },
    perk: { en: 'Full 100% EXP Rate · Max HP +12', ja: 'EXP減衰解除(100%)・最大HP +12' },
  },
  4: {
    title: { en: 'Lively Step', ja: '弾む歩調' },
    perk: { en: 'Unlocks Final Evo · Move SPD +4%', ja: '最終進化解放・移動速度 +4%' },
  },
  5: {
    title: { en: 'Mega Resonance', ja: 'メガ覚醒' },
    perk: { en: 'Unlocks Mega / G-Max Form on Salvo!', ja: '一斉攻撃でメガ／キョダイ形態覚醒！' },
  },
  6: {
    title: { en: 'Synced Combo', ja: '息ぴったり' },
    perk: { en: 'Care EXP +12% · All Move CD -6%', ja: '育成EXP +12%・全技CD -6%' },
  },
  7: {
    title: { en: 'Guardian Heart', ja: '守りの心' },
    perk: { en: 'Damage Taken -4%', ja: '被ダメージ軽減 -4%' },
  },
  8: {
    title: { en: 'Telepathy', ja: '以心伝心' },
    perk: { en: 'Critical Hit Rate +6%', ja: '急所率 +6%' },
  },
  9: {
    title: { en: 'Growing Together', ja: '共に成長' },
    perk: { en: 'Care EXP +25% · Run EXP +8%', ja: '育成EXP +25%・冒険EXP +8%' },
  },
  10: {
    title: { en: 'Soul Partner', ja: 'ソウルパートナー' },
    perk: { en: 'Heart Ribbon · All DMG +15%', ja: 'ハートリボン・全ダメージ +15%' },
  },
};

export function trBondMilestone(lang: AppLang, m: BondMilestoneDef): BondMilestoneDef {
  if (lang === 'zh') return m;
  const e = BOND_MS_I18N[m.level];
  if (!e) return m;
  return { ...m, title: e.title[lang], perkText: e.perk[lang] };
}

export function trMegaFormMeta(
  lang: AppLang,
  mega: MegaFormDef,
  speciesEnName: string,
): { formName: string; badgeLabel: string } {
  if (lang === 'zh') return { formName: mega.formName, badgeLabel: mega.badgeLabel };
  const isGmax = mega.kind === 'gmax';
  if (lang === 'ja') {
    return {
      formName: isGmax ? `キョダイマックス ${speciesEnName}` : `メガ${speciesEnName}`,
      badgeLabel: isGmax ? 'キョダイマックス' : 'メガシンカ',
    };
  }
  return {
    formName: isGmax ? `G-Max ${speciesEnName}` : `Mega ${speciesEnName}`,
    badgeLabel: isGmax ? 'Gigantamax' : 'Mega Evo',
  };
}

export function trBondXpLabel(lang: AppLang, zhLabel: string): string {
  if (lang === 'zh' || !zhLabel) return zhLabel;
  const pctMatch = zhLabel.match(/(\d+%)/);
  const pct = pctMatch ? pctMatch[1] : '100%';
  if (lang === 'ja') return `育成EXP ${pct}`;
  return `Care EXP ${pct}`;
}

export function trEvoHint(lang: AppLang, zhHint: string): string {
  if (lang === 'zh' || !zhHint) return zhHint;
  if (zhHint.includes('已达最终') || zhHint.includes('最终形态') || zhHint.includes('已满')) {
    return lang === 'ja' ? '最終進化' : 'Final Stage';
  }
  const lvMatch = zhHint.match(/Lv\.?\s*(\d+)/i);
  const targetMatch = zhHint.match(/进化为\s*([^\s·!！]+)/);
  if (lvMatch) {
    const lv = lvMatch[1];
    const targetName = targetMatch ? trSpeciesName(lang, targetMatch[1]) : '';
    if (lang === 'ja') {
      return targetName ? `Lv.${lv}で${targetName}に進化` : `Lv.${lv}で進化`;
    }
    return targetName ? `Lv.${lv} → ${targetName}` : `Evolves Lv.${lv}`;
  }
  return trWorldOverlayText(lang, zhHint);
}

export function trStatBarLabel(lang: AppLang, key: string, zhFallback: string): string {
  if (lang === 'zh') return zhFallback;
  const map: Record<string, BiPair> = {
    hunger: { en: 'Fullness', ja: '満腹度' },
    happiness: { en: 'Bond', ja: 'なつき' },
    cleanliness: { en: 'Clean', ja: '清潔' },
    energy: { en: 'Energy', ja: '元気' },
    health: { en: 'Health', ja: '健康' },
  };
  return map[key]?.[lang] ?? zhFallback;
}

export function trSaveSlotLabel(lang: AppLang, rawLabel: string): string {
  if (lang === 'zh' || !rawLabel) return rawLabel;
  const cm = rawLabel.match(/^卡带存档\s*(\d+)$/);
  if (cm) return lang === 'ja' ? `カートリッジ ${cm[1]}` : `Cartridge ${cm[1]}`;
  const m = rawLabel.match(/^存档\s*(\d+)$/);
  if (m) return lang === 'ja' ? `セーブ ${m[1]}` : `Save ${m[1]}`;
  if (rawLabel.startsWith('默认存档')) return lang === 'ja' ? 'デフォルトデータ' : 'Default Save';
  if (rawLabel.startsWith('导入·')) {
    const rest = rawLabel.slice(3);
    return lang === 'ja' ? `インポート・${rest}` : `Imported · ${rest}`;
  }
  return rawLabel;
}

export function trSaveTimestamp(lang: AppLang, zhTs: string): string {
  if (lang === 'zh' || !zhTs) return zhTs;
  if (zhTs === '刚刚') return lang === 'ja' ? 'たった今' : 'Just now';
  const minM = zhTs.match(/^(\d+)\s*分钟前$/);
  if (minM) return lang === 'ja' ? `${minM[1]}分前` : `${minM[1]}m ago`;
  const hrM = zhTs.match(/^(\d+)\s*小时前$/);
  if (hrM) return lang === 'ja' ? `${hrM[1]}時間前` : `${hrM[1]}h ago`;
  const dayM = zhTs.match(/^(\d+)\s*天前$/);
  if (dayM) return lang === 'ja' ? `${dayM[1]}日前` : `${dayM[1]}d ago`;
  return zhTs;
}

export function trSaveReason(lang: AppLang, zhReason: string): string {
  if (lang === 'zh' || !zhReason) return zhReason;
  if (zhReason.includes('导入外部存档')) {
    return lang === 'ja' ? '外部インポート前の自動バックアップ' : 'Auto-backup before external import';
  }
  if (zhReason.includes('恢复备份前')) {
    return lang === 'ja' ? '復元前のスナップショット' : 'Snapshot before backup restore';
  }
  if (zhReason.includes('重置')) {
    return lang === 'ja' ? 'リセット前の自動バックアップ' : 'Auto-backup before slot reset';
  }
  if (zhReason.includes('自动备份')) {
    return lang === 'ja' ? '自動セーフティバックアップ' : 'Automatic Safety Backup';
  }
  return zhReason;
}

const CITY_NAME_I18N: Record<string, BiPair> = {
  真新镇: { en: 'Pallet Town', ja: 'マサラタウン' },
  常磐市: { en: 'Viridian City', ja: 'トキワシティ' },
  尼比市: { en: 'Pewter City', ja: 'ニビシティ' },
  华蓝市: { en: 'Cerulean City', ja: 'ハナダシティ' },
  枯叶市: { en: 'Vermilion City', ja: 'クチバシティ' },
  玉虹市: { en: 'Celadon City', ja: 'タマムシシティ' },
  金黄市: { en: 'Saffron City', ja: 'ヤマブキシティ' },
  上海: { en: 'Shanghai', ja: '上海' },
  北京: { en: 'Beijing', ja: '北京' },
  深圳: { en: 'Shenzhen', ja: '深圳' },
  香港: { en: 'Hong Kong', ja: '香港' },
  广州: { en: 'Guangzhou', ja: '広州' },
  成都: { en: 'Chengdu', ja: '成都' },
  重庆: { en: 'Chongqing', ja: '重慶' },
  杭州: { en: 'Hangzhou', ja: '杭州' },
  台北: { en: 'Taipei', ja: '台北' },
  东京: { en: 'Tokyo', ja: '東京' },
  京都: { en: 'Kyoto', ja: '京都' },
  大阪: { en: 'Osaka', ja: '大阪' },
  札幌: { en: 'Sapporo', ja: '札幌' },
  福冈: { en: 'Fukuoka', ja: '福岡' },
  冲绳: { en: 'Okinawa', ja: '沖縄' },
  首尔: { en: 'Seoul', ja: 'ソウル' },
  未知荒野: { en: 'Unknown Wilds', ja: '未知の荒野' },
  随机荒野: { en: 'Random Wilds', ja: 'ランダム秘境' },
  自由原野: { en: 'Open Wilds', ja: '自由原野' },
  关都原野: { en: 'Kanto Wilds', ja: 'カントー原野' },
  尚未探索: { en: 'Hub Plaza', ja: '拠点広場' },
};

export function trCityName(lang: AppLang, rawCity: string): string {
  if (lang === 'zh' || !rawCity) return rawCity;
  const hit = CITY_NAME_I18N[rawCity.trim()];
  if (hit) return hit[lang];
  let out = rawCity;
  for (const [zh, pair] of Object.entries(CITY_NAME_I18N)) {
    if (out.includes(zh)) {
      out = out.split(zh).join(pair[lang]);
    }
  }
  return out;
}

export function trDefaultTrainerProfile(
  lang: AppLang,
  prof: { name: string; title: string; bio: string },
): { name: string; title: string; bio: string } {
  if (lang === 'zh') return prof;
  const ja = lang === 'ja';
  const name =
    prof.name === '真新镇训练家'
      ? ja ? 'マサラのトレーナー' : 'Pallet Trainer'
      : prof.name === '训练家赤红'
        ? ja ? 'トレーナー レッド' : 'Trainer Red'
        : prof.name;
  const title =
    prof.title === '见习训练师'
      ? ja ? '見習いトレーナー' : 'Rookie Trainer'
      : prof.title === '关都新锐训练家'
        ? ja ? 'カントー新鋭トレーナー' : 'Kanto Rising Ace'
        : prof.title;
  const bio =
    prof.bio === '与像素宝可梦一起探索 3D 阶梯原野与全国图鉴！' ||
    prof.bio === '带上伙伴，在阶梯原野开启像素冒险！'
      ? ja
        ? 'ピクセルポケモンと一緒に3D冒険と全国図鑑を旅しよう！'
        : 'Exploring 3D pixel wilds & completing the National Pokédex!'
      : prof.bio;
  return { name, title, bio };
}

export function trDiaryText(lang: AppLang, zhText: string): string {
  if (lang === 'zh' || !zhText) return zhText;
  const ja = lang === 'ja';
  const achMatch = zhText.match(/解锁成就「([^」]+)」[！!]?\s*获得\s*\+?(\d+)\s*金币/);
  if (achMatch) {
    const zhTitle = achMatch[1];
    const coins = achMatch[2];
    const found = ACHIEVEMENTS.find((a) => a.title === zhTitle);
    const locTitle = found ? trAchievement(lang, found).title : zhTitle;
    return ja
      ? `実績「${locTitle}」達成！+${coins} コイン獲得`
      : `Unlocked "${locTitle}"! Earned +${coins} Coins`;
  }
  const welcomeMatch = zhText.match(/欢迎回来训练家[！!]等了你\s*(\d+)\s*分钟/);
  if (welcomeMatch) {
    const mins = welcomeMatch[1];
    return ja
      ? `おかえりトレーナー！${mins}分待ってたよ～`
      : `Welcome back, Trainer! Waited ${mins}m for you~`;
  }
  const survMatch = zhText.match(/幸存者秘境结算：存活\s*([^，,]+)[，,]击败\s*(\d+)\s*只野生宝可梦[，,]获\s*\+(\d+)\s*金币\s*\/\s*\+(\d+)\s*EXP/);
  if (survMatch) {
    const durRaw = survMatch[1];
    const durEn = durRaw.replace(/分/g, 'm ').replace(/秒/g, 's').trim();
    const durJa = durRaw.replace(/分/g, '分').replace(/秒/g, '秒').trim();
    const kills = survMatch[2];
    const coins = survMatch[3];
    const exp = survMatch[4];
    return ja
      ? `サバイバー秘境結果：生存 ${durJa}、野生${kills}匹撃破、+${coins}G / +${exp} EXP！`
      : `Survivors Run: Survived ${durEn}, KO'd ${kills} wild Pokémon, +${coins}G / +${exp} EXP!`;
  }
  if (zhText.includes('洗了闪闪发亮的泡泡澡')) {
    return ja ? 'ピカピカの泡風呂に入りました！' : 'Enjoyed a sparkling bubble bath!';
  }
  if (zhText.includes('使用伤药治疗')) {
    return ja ? 'きずぐすりでHPが全回復！' : 'Healed to full HP with a Potion!';
  }
  if (zhText.includes('在精灵中心恢复了全队')) {
    return ja ? 'ポケモンセンターで全員のHPを回復！' : 'Restored the whole squad at the Pokémon Center!';
  }
  if (zhText.includes('亲密等级提升至')) {
    const m = zhText.match(/Lv\.(\d+)/);
    return ja
      ? `なつきレベルが Lv.${m?.[1] ?? '?'} にアップ！`
      : `Bond level rose to Lv.${m?.[1] ?? '?'}!`;
  }
  if (zhText.includes('完成了一键全套护理')) {
    return ja ? 'パーティ全員のトータルケアを完了！' : 'Completed full squad care session!';
  }
  if (zhText.includes('一键喂食')) {
    return ja ? 'パーティ全員にごはんをあげました！' : 'Fed berries to the whole squad!';
  }
  if (zhText.includes('一键洗澡')) {
    return ja ? 'パーティ全員をお風呂でピカピカにしました！' : 'Bathed and cleaned the whole squad!';
  }
  if (zhText.includes('温柔安抚了队伍')) {
    return ja ? 'パーティ全員をなでてご機嫌満タン！' : 'Petted the squad to max happiness!';
  }
  if (zhText.includes('补充体力')) {
    return ja ? 'パーティ全員の体力を回復しました！' : 'Rested the squad to full energy!';
  }
  if (zhText.includes('携带了道具')) {
    const m = zhText.match(/「([^」]+)」/);
    const item = m ? trItemLabel(lang, m[1]) : 'item';
    return ja ? `「${item}」を持たせました！` : `Equipped ${item}!`;
  }
  if (zhText.includes('更换球舱为')) {
    const m = zhText.match(/「([^」]+)」/);
    const ball = m ? trItemLabel(lang, m[1]) : 'Poké Ball';
    return ja ? `ボールルームを「${ball}」に変更！` : `Moved into ${ball}!`;
  }
  if (zhText.includes('收服') || zhText.includes('加入') || zhText.includes('唤醒')) {
    return ja ? '新しいパートナーが仲間になりました！' : 'Welcomed a new partner Pokémon!';
  }
  if (zhText.includes('进化')) {
    return ja ? '進化してさらに強くなりました！' : 'Evolved into a stronger form!';
  }
  return trWorldOverlayText(lang, zhText);
}
