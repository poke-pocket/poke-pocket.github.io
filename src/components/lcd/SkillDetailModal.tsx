import React, { useEffect, useMemo } from 'react';
import { SPECIES_CATALOG } from '../../data/catalog';
import {
  POKEMON_TYPE_PIXEL_GRIDS,
  getPokemonTypePixelPalette,
} from '../../data/pokemonTypeIcons';
import {
  SURVIVOR_SKILLS,
  getSpeciesLearningSkill,
  type SkillAilmentKind,
  type SkillBehavior3D,
  type SurvivorSkillId,
} from '../../data/survivorsTactics';
import type { PokemonElement, SpeciesId } from '../../types/pet';
import { type AppLang, trTypeLabel } from '../../data/i18n';
import { trMoveDesc, trMoveName, trMoveTag, trSpeciesName } from '../../data/i18nGame';
import { sound } from '../../utils/sound';
import { PixelGrid, PixelItemImg, PixelPetSprite } from '../PixelSprite';
import { SkillAnimPreviewStage } from './SkillAnimPreviewStage';

export interface SkillDetailPetContext {
  name: string;
  species: SpeciesId;
  element: PokemonElement;
  isPinned: boolean;
  isBanned: boolean;
  pinDisabled: boolean;
  banDisabled: boolean;
  onTogglePin: () => void;
  onToggleBan: () => void;
}

export interface SkillDetailTacticsContext {
  slotIndex: number;
  isEquippedInSlot: boolean;
  estDmg: number;
  onEquip: () => void;
}

export interface SkillDetailModalProps {
  skillId: SurvivorSkillId;
  lang?: AppLang;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
  masteryState?: 'maxed' | 'seen' | 'unseen';
  ownedSpeciesSet?: Set<SpeciesId>;
  onSelectSpecies?: (sp: SpeciesId) => void;
  petContext?: SkillDetailPetContext;
  tacticsContext?: SkillDetailTacticsContext;
}

const BEHAVIOR_EXPLAIN_3D: Record<SkillBehavior3D, { zh: string; en: string; ja: string }> = {
  sky_strike: {
    zh: '天降定点打击：召唤落雷、陨石或尖岩柱锁定多名高危目标，穿透地形直接命中。',
    en: 'Precision Sky Strike: Calls lightning, meteors, or stone pillars onto high-threat targets, bypassing terrain.',
    ja: '上空ピンポイント攻撃：落雷・隕石・岩柱で複数の強敵を地形貫通で直撃。',
  },
  nova_ring: {
    zh: '360° 范围清场：以自身为中心展开 3D 冲击波与元素气旋，震退并压制近身敌群。',
    en: '360° AoE Nova: Unleashes an elemental shockwave ring around the caster to knock back nearby swarms.',
    ja: '360°範囲一掃：自身を中心に衝撃波と気旋を放ち、周囲の敵群を吹き飛ばす。',
  },
  piercing_beam: {
    zh: '高能贯穿光柱：发射 3D 立体激光与穿透弹体，直线贯通多名敌人并附带击退。',
    en: 'Piercing Beam: Fires a high-energy 3D laser beam that pierces through lined-up enemies with knockback.',
    ja: '高出力貫通ビーム：直線上の敵を複数貫通する3Dレーザーを放ちノックバック。',
  },
  multi_hit_burst: {
    zh: '高速多段连射：连续倾泻多发高速像素弹幕，高频触发暴击与异常判定。',
    en: 'Rapid Multi-Hit: Unloads a burst of high-speed projectiles with frequent crit and status triggers.',
    ja: '高速連続射撃：高速弾幕を連続発射し、急所や状態異常を高頻度で誘発。',
  },
  fan_cone: {
    zh: '扇形面状覆盖：朝目标方向展开扇形多弹道扫射，适合清理成群野怪。',
    en: 'Fan Cone Spread: Fires a wide fan of projectiles toward targets, ideal for clearing enemy waves.',
    ja: '扇状広範囲掃射：前方へ扇形に複数弾を放ち、群がる野生ポケモンの掃討に最適。',
  },
  homing_orb: {
    zh: '空中追踪弹道：发射带微弧追踪转向的能量弹，自动锁定移动中的目标。',
    en: 'Homing Energy Orb: Launches curved tracking orbs that lock onto moving targets automatically.',
    ja: '空中追尾弾：移動する敵を自動ロックオンしてカーブ追尾するエネルギー弾。',
  },
  dash_strike: {
    zh: '近身突袭斩击：近距离挥出 3D 新月斩弧与重击冲锋，远距离释放高速突刺弹。',
    en: 'Dash Strike: Slashes close foes with a 3D crescent arc or fires a rapid thrust projectile at range.',
    ja: '近接突撃斬り：至近距離で3D三日月斬撃、遠距離では高速突刺弾を放つ。',
  },
  drain_siphon: {
    zh: '吸取回流续航：命中目标后飞出 3D 生命光球回流自身，同步回复施法者与主角体力。',
    en: 'Life Siphon: Drains glowing vitality orbs back on hit, healing both caster and Trainer.',
    ja: '生命吸収：命中時に光の玉を吸い戻し、自身と主人公のHPを同時に回復。',
  },
  splash_bomb: {
    zh: '抛物线爆裂投掷：划出 3D 重力抛物线高抛轰炸，命中目标或落地均触发范围溅射。',
    en: 'Parabolic Splash Bomb: Lobs an arcing explosive that detonates on impact or landing for AoE splash.',
    ja: '放物線爆撃：重力弧を描いて投擲し、命中または着弾地点で範囲爆発。',
  },
  orbit_guard: {
    zh: '环绕护体刀阵：展开双面斩波与四向护体飞弹，贴身攻防一体。',
    en: 'Orbit Guard: Deploys orbiting blades and 4-way ward shots for simultaneous offense and defense.',
    ja: '周囲守護刃：周囲を旋回する刃と4方向飛弾を展開し攻防一体。',
  },
  team_heal: {
    zh: '全队生命回复：展开治愈光柱与再生波纹，立即治疗主角与全体随从并开启持续回血。',
    en: 'Team Heal: Calls down soothing light pillars to heal Trainer & squad immediately with regen.',
    ja: '全体HP回復：癒やしの光柱で主人公と味方全員を即回復＆持続リジェネ。',
  },
  team_atk_buff: {
    zh: '全队攻击增幅：激昂光环与旋风提升全队攻击伤害与暴击率。',
    en: 'Squad ATK Buff: Inspires the entire squad with boosted attack damage and critical chance.',
    ja: '全体攻撃強化：味方全員の攻撃ダメージと急所率を引き上げるオーラを展開。',
  },
  team_speed_buff: {
    zh: '顺风疾速增益：生成 3D 疾风气旋，提升全队移动速度并显著缩短招式冷却。',
    en: 'Tailwind Haste: Summons a 3D gale boosting squad movement speed and slashing move cooldowns.',
    ja: '追い風加速：3D疾風を巻き起こし、全体の移動速度UP＆技CD短縮。',
  },
  team_def_screen: {
    zh: '光墙减伤护盾：展开 3D 立体穹顶护盾，大幅降低全队受击伤害并清除近身敌弹。',
    en: 'Barrier Dome: Raises a 3D defensive shield reducing damage taken and clearing nearby enemy shots.',
    ja: '光壁バリア：3Dドームを展開し被ダメージ大幅軽減＆周囲の敵弾を消去。',
  },
  status_control: {
    zh: '强控异常压制：对范围内敌人施加麻痹、催眠、灼伤或剧毒等强力状态控制。',
    en: 'Status Control: Inflicts Paralyze, Sleep, Burn, or Poison across nearby enemies.',
    ja: '状態異常制圧：範囲内の敵にまひ・ねむり・やけど・どくなどの異常を付与。',
  },
  debuff_wave: {
    zh: '范围破防削弱：扩散 3D 冲击环令敌群陷入破防易伤（+28% 承伤）与减速状态。',
    en: 'Debuff Wave: Expanding shock ring leaves enemies Vulnerable (+28% DMG taken) and slowed.',
    ja: '範囲防御低下：衝撃環で敵群を脆弱化（被ダメ+28%）＆減速状態にする。',
  },
  taunt_guard: {
    zh: '援护嘲讽护盾：强行吸引附近敌人仇恨锁定自身，同时获得厚重护盾与回血。',
    en: 'Taunt Guard: Draws aggro from nearby foes while gaining a heavy shield and recovery.',
    ja: '挑発ガード：周囲の敵のターゲットを引き付け、厚いシールドと回復を獲得。',
  },
  ally_boost: {
    zh: '队友增幅协同：缩短全体队友剩余冷却并提升队伍综合威力。',
    en: 'Ally Sync Boost: Cuts remaining cooldowns for all allies and amplifies squad firepower.',
    ja: '味方連携強化：味方全員の残りCDを短縮しパーティ全体の威力を強化。',
  },
};

const AILMENT_LABELS: Record<SkillAilmentKind, { icon: string; zh: string; en: string; ja: string; bg: string }> = {
  paralyze: { icon: '⚡', zh: '麻痹（减速+延迟施法）', en: 'Paralyze (Slow + Cast Delay)', ja: 'まひ（減速＋詠唱遅延）', bg: '#e67700' },
  burn: { icon: '🔥', zh: '灼伤（持续烧伤+降攻40%）', en: 'Burn (DoT + -40% ATK)', ja: 'やけど（継続ダメ＋攻撃-40%）', bg: '#e8590c' },
  poison: { icon: '☠️', zh: '剧毒（持续掉血）', en: 'Poison (Damage over Time)', ja: 'どく（継続ダメージ）', bg: '#9c36b5' },
  sleep: { icon: '💤', zh: '沉睡（停止移动与攻击）', en: 'Sleep (Immobilized)', ja: 'ねむり（行動不能）', bg: '#5c940d' },
  freeze: { icon: '❄️', zh: '冰冻减速（大幅缓速）', en: 'Frost Slow (Heavy Slow)', ja: 'こおり（大幅減速）', bg: '#1098ad' },
  weaken: { icon: '🔻', zh: '破防易伤（承伤+28%）', en: 'Def Break (+28% DMG Taken)', ja: '防御低下（被ダメ+28%）', bg: '#d9480f' },
  flinch: { icon: '💫', zh: '畏缩击退', en: 'Flinch & Knockback', ja: 'ひるみ＆ノックバック', bg: '#495057' },
  confuse: { icon: '🌀', zh: '混乱扰乱', en: 'Confuse Disrupt', ja: 'こんらん妨害', bg: '#7048e8' },
};

const GEN_LABELS: Record<number, { zh: string; en: string; ja: string }> = {
  1: { zh: '第1世代 · 关都', en: 'Gen 1 · Kanto', ja: '第1世代・カントー' },
  2: { zh: '第2世代 · 城都', en: 'Gen 2 · Johto', ja: '第2世代・ジョウト' },
  3: { zh: '第3世代 · 丰缘', en: 'Gen 3 · Hoenn', ja: '第3世代・ホウエン' },
  4: { zh: '第4世代 · 神奥', en: 'Gen 4 · Sinnoh', ja: '第4世代・シンオウ' },
  5: { zh: '第5世代 · 合众', en: 'Gen 5 · Unova', ja: '第5世代・イッシュ' },
  6: { zh: '第6世代 · 卡洛斯', en: 'Gen 6 · Kalos', ja: '第6世代・カロス' },
  7: { zh: '第7世代 · 阿罗拉', en: 'Gen 7 · Alola', ja: '第7世代・アローラ' },
  8: { zh: '第8世代 · 伽勒尔', en: 'Gen 8 · Galar', ja: '第8世代・ガラル' },
  9: { zh: '第9世代 · 帕底亚', en: 'Gen 9 · Paldea', ja: '第9世代・パルデア' },
};

export const SkillDetailModal: React.FC<SkillDetailModalProps> = ({
  skillId,
  lang = 'zh',
  onClose,
  onPrev,
  onNext,
  positionLabel,
  masteryState,
  ownedSpeciesSet,
  onSelectSpecies,
  petContext,
  tacticsContext,
}) => {
  const sk = SURVIVOR_SKILLS[skillId];
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        sound.play('cancel');
        onClose();
      } else if (e.key === 'ArrowLeft' && onPrev) {
        e.preventDefault();
        sound.play('cursor');
        onPrev();
      } else if (e.key === 'ArrowRight' && onNext) {
        e.preventDefault();
        sound.play('cursor');
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrev, onNext]);

  const learners = useMemo(() => {
    const raw = getSpeciesLearningSkill(skillId);
    if (!ownedSpeciesSet || ownedSpeciesSet.size === 0) return raw;
    return [...raw].sort((a, b) => {
      const ao = ownedSpeciesSet.has(a) ? 0 : 1;
      const bo = ownedSpeciesSet.has(b) ? 0 : 1;
      return ao - bo;
    });
  }, [skillId, ownedSpeciesSet]);

  if (!sk) return null;

  const moveName = trMoveName(lang, skillId, sk.name);
  const isSupport = sk.category === 'support';
  const clsLabel =
    sk.damageClass === 'status'
      ? l('变化辅助', 'Status', '変化')
      : sk.damageClass === 'physical'
        ? l('物理', 'Physical', '物理')
        : l('特殊', 'Special', '特殊');
  const clsBg =
    sk.damageClass === 'status' ? '#12b886' : sk.damageClass === 'physical' ? '#e8590c' : '#3b5bdb';
  const powerBars = sk.rawPower > 0 ? Math.max(1, Math.min(10, Math.round((sk.rawPower / 150) * 10))) : 0;
  const cdPace =
    sk.baseCd <= 1.25
      ? l('极快', 'Fast', '最速')
      : sk.baseCd <= 2.2
        ? l('标准', 'Standard', '標準')
        : sk.baseCd <= 4.5
          ? l('蓄力', 'Heavy', 'チャージ')
          : l('战术', 'Tactical', '戦術');
  const isStabForPet = Boolean(petContext && sk.element === petContext.element);
  const ownedLearnerCount = ownedSpeciesSet
    ? learners.filter((sp) => ownedSpeciesSet.has(sp)).length
    : 0;
  const previewLearners = learners.slice(0, 15);
  const moreLearners = Math.max(0, learners.length - previewLearners.length);
  const genMeta = GEN_LABELS[sk.generation];
  const genLabel = genMeta ? genMeta[lang] : `Gen ${sk.generation}`;

  return (
    <div
      className="skill-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={l(`${moveName} 招式详情`, `${moveName} Move Details`, `${moveName} 技詳細`)}
      onClick={() => {
        sound.play('cancel');
        onClose();
      }}
    >
      <div
        className="skill-detail-sheet"
        style={{ '--sk-accent': sk.color } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="skill-detail-topbar">
          <div className="skill-detail-top-left">
            <span className="skill-detail-num">#{String(sk.moveNo).padStart(3, '0')}</span>
            <span className="skill-detail-gen">{genLabel}</span>
            {positionLabel && <span className="skill-detail-pos">{positionLabel}</span>}
          </div>
          <div className="skill-detail-top-ops">
            {onPrev && (
              <button
                type="button"
                className="skill-detail-nav-btn"
                title={l('上一招 (←)', 'Previous Move (←)', '前の技 (←)')}
                onClick={() => {
                  sound.play('cursor');
                  onPrev();
                }}
              >
                ‹
              </button>
            )}
            {onNext && (
              <button
                type="button"
                className="skill-detail-nav-btn"
                title={l('下一招 (→)', 'Next Move (→)', '次の技 (→)')}
                onClick={() => {
                  sound.play('cursor');
                  onNext();
                }}
              >
                ›
              </button>
            )}
            <button
              type="button"
              className="lcd-mini-close"
              onClick={() => {
                sound.play('cancel');
                onClose();
              }}
            >
              {l('关闭', 'Close', '閉じる')}
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="skill-detail-body scroll-y">
          {/* Hero Showcase */}
          <div className="skill-detail-hero" style={{ borderLeftColor: sk.color }}>
            <div
              className="skill-detail-hero-ico"
              style={{
                borderColor: sk.color,
                background: `linear-gradient(145deg, ${sk.color}24 0%, #fffdf4 72%)`,
              }}
            >
              <PixelItemImg src={sk.sprite} size={46} />
            </div>
            <div className="skill-detail-hero-info">
              <div className="skill-detail-title-row">
                <h3>{moveName}</h3>
                {masteryState && (
                  <em className={`dex-mastery-badge is-${masteryState}`}>
                    {masteryState === 'maxed'
                      ? l('★ 已满级', '★ MAX', '★ MAX')
                      : masteryState === 'seen'
                        ? l('已解锁', 'Unlocked', '解放済')
                        : l('未收录', 'Unseen', '未登録')}
                  </em>
                )}
                {isStabForPet && (
                  <span className="sk-tag" style={{ backgroundColor: '#f59f00', fontSize: 9 }}>
                    {l('本系 +12%', 'STAB +12%', '一致 +12%')}
                  </span>
                )}
                {petContext?.isPinned && (
                  <span className="sk-tag" style={{ backgroundColor: '#2f9e44', fontSize: 9 }}>
                    {l('已锁定', 'Pinned', '固定中')}
                  </span>
                )}
                {petContext?.isBanned && (
                  <span className="sk-tag" style={{ backgroundColor: '#e03131', fontSize: 9 }}>
                    {l('已屏蔽', 'Banned', '封印中')}
                  </span>
                )}
              </div>
              <div className="skill-detail-badges">
                <span
                  className="sk-tag skill-type-pill"
                  style={{ backgroundColor: sk.color }}
                >
                  <PixelGrid
                    grid={POKEMON_TYPE_PIXEL_GRIDS[sk.pokemonType]}
                    palette={getPokemonTypePixelPalette(sk.pokemonType, sk.color, true)}
                    size={11}
                  />
                  <span>{lang === 'zh' ? `${sk.typeLabel}系` : trTypeLabel(lang, sk.typeLabel)}</span>
                </span>
                <span className="sk-tag" style={{ backgroundColor: clsBg }}>
                  {clsLabel}
                </span>
                <span className="sk-tag" style={{ backgroundColor: '#495057' }}>
                  {trMoveTag(lang, sk.tag)}
                </span>
                {sk.priority > 0 && (
                  <span className="sk-tag" style={{ backgroundColor: '#f59f00', color: '#161420' }}>
                    {l(`⚡ 先制 +${sk.priority}`, `⚡ Priority +${sk.priority}`, `⚡ 先制 +${sk.priority}`)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live Interactive Pixel-Art Skill Animation Preview Stage */}
          <SkillAnimPreviewStage skillId={skillId} casterSpecies={petContext?.species} lang={lang} />

          {/* Core 4-Metric Combat Grid */}
          <div className="skill-detail-metrics">
            <div className="skill-metric-card">
              <span className="skill-metric-label">{l('原作威力', 'Base Power', '原作威力')}</span>
              <strong className="skill-metric-val">
                {isSupport && sk.rawPower === 0
                  ? l('变化技', 'Status', '変化技')
                  : sk.rawPower > 0
                    ? sk.rawPower
                    : l('变动', 'Varies', '変動')}
              </strong>
              {sk.rawPower > 0 ? (
                <div className="skill-power-bar" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={idx < powerBars ? 'is-on' : ''}
                      style={idx < powerBars ? { backgroundColor: sk.color } : undefined}
                    />
                  ))}
                </div>
              ) : (
                <small className="skill-metric-sub">
                  {isSupport
                    ? l('状态 / 战术技', 'Status / Tactical', '状態・戦術技')
                    : l('按目标/等级结算', 'Scales by target/Lv', '対象・Lv依存')}
                </small>
              )}
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">{l('3D 伤害倍率', '3D DMG Mult', '3Dダメージ倍率')}</span>
              <strong className="skill-metric-val">
                {sk.powerMult > 0 ? `×${sk.powerMult.toFixed(2)}` : l('辅助', 'Support', '補助')}
              </strong>
              <small className="skill-metric-sub">
                {tacticsContext && sk.powerMult > 0
                  ? l(`预估实伤 ${tacticsContext.estDmg}`, `Est. DMG ${tacticsContext.estDmg}`, `予測ダメ ${tacticsContext.estDmg}`)
                  : isStabForPet && sk.powerMult > 0
                    ? l(`本系实效 ×${(sk.powerMult * 1.12).toFixed(2)}`, `STAB ×${(sk.powerMult * 1.12).toFixed(2)}`, `一致 ×${(sk.powerMult * 1.12).toFixed(2)}`)
                    : sk.powerMult > 0
                      ? l('随精灵攻防成长', 'Scales with ATK', 'ステータス連動')
                      : l('不直接消耗伤害系数', 'Non-damage utility', '非攻撃サポート')}
              </small>
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">{l('3D 冷却时间', '3D Cooldown', '3Dクールダウン')}</span>
              <strong className="skill-metric-val">{sk.baseCd}s</strong>
              <small className="skill-metric-sub">{l(`节奏：${cdPace}`, `Pace: ${cdPace}`, `テンポ：${cdPace}`)}</small>
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">{l('命中 / PP', 'Acc / PP', '命中 / PP')}</span>
              <strong className="skill-metric-val">
                {sk.accuracy > 0 ? `${sk.accuracy}%` : l('必中', 'Sure', '必中')}
              </strong>
              <small className="skill-metric-sub">{l(`基础 PP ${sk.pp}`, `Base PP ${sk.pp}`, `基本 PP ${sk.pp}`)}</small>
            </div>
          </div>

          {/* Special Effects / Status / Drain / Crit Badges */}
          {(sk.ailment || sk.drainPct || sk.healPct || sk.critBonus || (sk.hitCount && sk.hitCount >= 2)) && (
            <div className="skill-detail-effects">
              {sk.ailment && (
                <span
                  className="skill-fx-pill"
                  style={{ backgroundColor: AILMENT_LABELS[sk.ailment].bg }}
                >
                  {AILMENT_LABELS[sk.ailment].icon} {AILMENT_LABELS[sk.ailment][lang]}
                  {sk.ailmentChance ? ` · ${sk.ailmentChance}%` : ''}
                </span>
              )}
              {sk.drainPct && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#2f9e44' }}>
                  {l(
                    `💚 生命吸取 ${Math.round(sk.drainPct * 100)}% 伤害回血`,
                    `💚 Life Drain: heals ${Math.round(sk.drainPct * 100)}% DMG`,
                    `💚 HP吸収：与ダメの ${Math.round(sk.drainPct * 100)}% 回復`,
                  )}
                </span>
              )}
              {sk.healPct && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#12b886' }}>
                  {l(
                    `✨ 治疗回复 ${Math.round(sk.healPct * 100)}% 最大生命`,
                    `✨ Restores ${Math.round(sk.healPct * 100)}% Max HP`,
                    `✨ 最大HPの ${Math.round(sk.healPct * 100)}% 回復`,
                  )}
                </span>
              )}
              {sk.critBonus && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#e03131' }}>
                  {l(
                    `💥 容易击中要害 +${Math.round(sk.critBonus * 100)}%`,
                    `💥 High Crit Rate +${Math.round(sk.critBonus * 100)}%`,
                    `💥 急所に当たりやすい +${Math.round(sk.critBonus * 100)}%`,
                  )}
                </span>
              )}
              {sk.hitCount && sk.hitCount >= 2 && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#3b5bdb' }}>
                  {l(`⚔️ 多段连击 ×${sk.hitCount}`, `⚔️ Multi-Hit ×${sk.hitCount}`, `⚔️ 連続攻撃 ×${sk.hitCount}`)}
                </span>
              )}
            </div>
          )}

          {/* Description & 3D Combat Guide */}
          <div className="skill-detail-box">
            <div className="skill-detail-box-head">{l('招式说明', 'Move Info', '技の説明')}</div>
            <p className="skill-detail-desc-txt">{trMoveDesc(lang, sk)}</p>
            <div className="skill-detail-3d-tip">
              <strong>{l('3D 实战形态：', '3D Behavior: ', '3Dバトル挙動：')}</strong>
              <span>{BEHAVIOR_EXPLAIN_3D[sk.behavior][lang]}</span>
            </div>
          </div>

          {/* Official Learnable Species */}
          <div className="skill-detail-box">
            <div className="skill-detail-box-head">
              <span>
                {l(
                  `可习得宝可梦（共 ${learners.length} 种）`,
                  `Learnable By (${learners.length} species)`,
                  `覚えるポケモン（全 ${learners.length} 種）`,
                )}
              </span>
              {ownedSpeciesSet && ownedSpeciesSet.size > 0 && (
                <small style={{ color: '#2b8a3e', fontWeight: 800 }}>
                  {l(`你已拥有 ${ownedLearnerCount} 种`, `You own ${ownedLearnerCount}`, `所持 ${ownedLearnerCount} 種`)}
                </small>
              )}
            </div>
            {previewLearners.length === 0 ? (
              <p className="skill-detail-desc-txt">
                {l('通用特殊招式 / 专属活动技能', 'Universal special or signature event move', '汎用特殊技／限定シグネチャー技')}
              </p>
            ) : (
              <div className="skill-learner-grid">
                {previewLearners.map((sp) => {
                  const spMeta = SPECIES_CATALOG[sp];
                  if (!spMeta) return null;
                  const isOwned = Boolean(ownedSpeciesSet?.has(sp));
                  const spLabel = trSpeciesName(lang, spMeta.defaultName);
                  return (
                    <button
                      key={sp}
                      type="button"
                      className={`skill-learner-chip ${isOwned ? 'is-owned' : ''}`}
                      disabled={!onSelectSpecies}
                      title={`${spLabel}${isOwned ? l('（已拥有）', ' (Owned)', '（所持済）') : ''}`}
                      onClick={() => {
                        if (!onSelectSpecies) return;
                        sound.play('confirm');
                        onSelectSpecies(sp);
                      }}
                    >
                      <PixelPetSprite species={sp} stage="baby" size={26} pose="idle0" useStatic />
                      <span>{spLabel}</span>
                      {isOwned && <em>{l('已有', 'Own', '所持')}</em>}
                    </button>
                  );
                })}
                {moreLearners > 0 && (
                  <div className="skill-learner-more">
                    {l(`+${moreLearners} 种`, `+${moreLearners} more`, `ほか +${moreLearners}`)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Optional Contextual Action Footer (Party Detail Pin/Ban OR 3D Tactics Equip) */}
        {petContext && (
          <div className="skill-detail-footer">
            <span className="skill-detail-footer-hint">
              {l('针对', 'Moveset for', '')} <strong>{petContext.name}</strong> {l('配招操作：', ':', 'の技設定：')}
            </span>
            <div className="skill-detail-footer-ops">
              <button
                type="button"
                className={`train-op-btn is-pin ${petContext.isPinned ? 'active' : ''}`}
                disabled={petContext.pinDisabled}
                onClick={petContext.onTogglePin}
              >
                {petContext.isPinned ? l('✓ 取消锁定', '✓ Unpin', '✓ 固定解除') : l('锁定必带', 'Pin Move', '必須固定')}
              </button>
              <button
                type="button"
                className={`train-op-btn is-ban ${petContext.isBanned ? 'active' : ''}`}
                disabled={petContext.banDisabled}
                onClick={petContext.onToggleBan}
              >
                {petContext.isBanned ? l('✓ 取消屏蔽', '✓ Unban', '✓ 封印解除') : l('屏蔽此招', 'Ban Move', '技を封印')}
              </button>
            </div>
          </div>
        )}

        {tacticsContext && (
          <div className="skill-detail-footer">
            <span className="skill-detail-footer-hint">
              {l('当前编辑：', 'Editing: ', '編集中：')}
              <strong>{l(`招式槽 ${tacticsContext.slotIndex + 1}`, `Move Slot ${tacticsContext.slotIndex + 1}`, `技スロット ${tacticsContext.slotIndex + 1}`)}</strong>
            </span>
            <div className="skill-detail-footer-ops">
              <button
                type="button"
                className={`sk-assign-btn ${tacticsContext.isEquippedInSlot ? 'is-on' : ''}`}
                onClick={() => {
                  tacticsContext.onEquip();
                  onClose();
                }}
              >
                {tacticsContext.isEquippedInSlot
                  ? l(`招式 ${tacticsContext.slotIndex + 1} 已装✓`, `Slot ${tacticsContext.slotIndex + 1} Equipped ✓`, `スロット${tacticsContext.slotIndex + 1} 装備中✓`)
                  : l(`装入招式 ${tacticsContext.slotIndex + 1}`, `Equip to Slot ${tacticsContext.slotIndex + 1}`, `スロット${tacticsContext.slotIndex + 1}に装備`)}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
