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

const BEHAVIOR_EXPLAIN_3D: Record<SkillBehavior3D, string> = {
  sky_strike: '天降定点打击：召唤落雷、陨石或尖岩柱锁定多名高危目标，穿透地形直接命中。',
  nova_ring: '360° 范围清场：以自身为中心展开 3D 冲击波与元素气旋，震退并压制近身敌群。',
  piercing_beam: '高能贯穿光柱：发射 3D 立体激光与穿透弹体，直线贯通多名敌人并附带击退。',
  multi_hit_burst: '高速多段连射：连续倾泻多发高速像素弹幕，高频触发暴击与异常判定。',
  fan_cone: '扇形面状覆盖：朝目标方向展开扇形多弹道扫射，适合清理成群野怪。',
  homing_orb: '空中追踪弹道：发射带微弧追踪转向的能量弹，自动锁定移动中的目标。',
  dash_strike: '近身突袭斩击：近距离挥出 3D 新月斩弧与重击冲锋，远距离释放高速突刺弹。',
  drain_siphon: '吸取回流续航：命中目标后飞出 3D 生命光球回流自身，同步回复施法者与主角体力。',
  splash_bomb: '抛物线爆裂投掷：划出 3D 重力抛物线高抛轰炸，命中目标或落地均触发范围溅射。',
  orbit_guard: '环绕护体刀阵：展开双面斩波与四向护体飞弹，贴身攻防一体。',
  team_heal: '全队生命回复：展开治愈光柱与再生波纹，立即治疗主角与全体随从并开启持续回血。',
  team_atk_buff: '全队攻击增幅：激昂光环与旋风提升全队攻击伤害与暴击率。',
  team_speed_buff: '顺风疾速增益：生成 3D 疾风气旋，提升全队移动速度并显著缩短招式冷却。',
  team_def_screen: '光墙减伤护盾：展开 3D 立体穹顶护盾，大幅降低全队受击伤害并清除近身敌弹。',
  status_control: '强控异常压制：对范围内敌人施加麻痹、催眠、灼伤或剧毒等强力状态控制。',
  debuff_wave: '范围破防削弱：扩散 3D 冲击环令敌群陷入破防易伤（+28% 承伤）与减速状态。',
  taunt_guard: '援护嘲讽护盾：强行吸引附近敌人仇恨锁定自身，同时获得厚重护盾与回血。',
  ally_boost: '队友增幅协同：缩短全体队友剩余冷却并提升队伍综合威力。',
};

const AILMENT_LABELS: Record<SkillAilmentKind, { icon: string; text: string; bg: string }> = {
  paralyze: { icon: '⚡', text: '麻痹（减速+延迟施法）', bg: '#e67700' },
  burn: { icon: '🔥', text: '灼伤（持续烧伤+降攻40%）', bg: '#e8590c' },
  poison: { icon: '☠️', text: '剧毒（持续掉血）', bg: '#9c36b5' },
  sleep: { icon: '💤', text: '沉睡（停止移动与攻击）', bg: '#5c940d' },
  freeze: { icon: '❄️', text: '冰冻减速（大幅缓速）', bg: '#1098ad' },
  weaken: { icon: '🔻', text: '破防易伤（承伤+28%）', bg: '#d9480f' },
  flinch: { icon: '💫', text: '畏缩击退', bg: '#495057' },
  confuse: { icon: '🌀', text: '混乱扰乱', bg: '#7048e8' },
};

const GEN_LABELS: Record<number, string> = {
  1: '第1世代 · 关都',
  2: '第2世代 · 城都',
  3: '第3世代 · 丰缘',
  4: '第4世代 · 神奥',
  5: '第5世代 · 合众',
  6: '第6世代 · 卡洛斯',
  7: '第7世代 · 阿罗拉',
  8: '第8世代 · 伽勒尔',
  9: '第9世代 · 帕底亚',
};

export const SkillDetailModal: React.FC<SkillDetailModalProps> = ({
  skillId,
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

  const isSupport = sk.category === 'support';
  const clsLabel =
    sk.damageClass === 'status' ? '变化辅助' : sk.damageClass === 'physical' ? '物理' : '特殊';
  const clsBg =
    sk.damageClass === 'status' ? '#12b886' : sk.damageClass === 'physical' ? '#e8590c' : '#3b5bdb';
  const powerBars = sk.rawPower > 0 ? Math.max(1, Math.min(10, Math.round((sk.rawPower / 150) * 10))) : 0;
  const cdPace = sk.baseCd <= 1.25 ? '极快' : sk.baseCd <= 2.2 ? '标准' : sk.baseCd <= 4.5 ? '蓄力' : '战术';
  const isStabForPet = Boolean(petContext && sk.element === petContext.element);
  const ownedLearnerCount = ownedSpeciesSet
    ? learners.filter((sp) => ownedSpeciesSet.has(sp)).length
    : 0;
  const previewLearners = learners.slice(0, 15);
  const moreLearners = Math.max(0, learners.length - previewLearners.length);

  return (
    <div
      className="skill-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${sk.name} 招式详情`}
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
            <span className="skill-detail-gen">{GEN_LABELS[sk.generation] ?? `Gen ${sk.generation}`}</span>
            {positionLabel && <span className="skill-detail-pos">{positionLabel}</span>}
          </div>
          <div className="skill-detail-top-ops">
            {onPrev && (
              <button
                type="button"
                className="skill-detail-nav-btn"
                title="上一招 (←)"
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
                title="下一招 (→)"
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
              关闭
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
                <h3>{sk.name}</h3>
                {masteryState && (
                  <em className={`dex-mastery-badge is-${masteryState}`}>
                    {masteryState === 'maxed'
                      ? '★ 已满级'
                      : masteryState === 'seen'
                        ? '已解锁'
                        : '未收录'}
                  </em>
                )}
                {isStabForPet && (
                  <span className="sk-tag" style={{ backgroundColor: '#f59f00', fontSize: 9 }}>
                    本系 +12%
                  </span>
                )}
                {petContext?.isPinned && (
                  <span className="sk-tag" style={{ backgroundColor: '#2f9e44', fontSize: 9 }}>
                    已锁定
                  </span>
                )}
                {petContext?.isBanned && (
                  <span className="sk-tag" style={{ backgroundColor: '#e03131', fontSize: 9 }}>
                    已屏蔽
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
                  <span>{sk.typeLabel}系</span>
                </span>
                <span className="sk-tag" style={{ backgroundColor: clsBg }}>
                  {clsLabel}
                </span>
                <span className="sk-tag" style={{ backgroundColor: '#495057' }}>
                  {sk.tag}
                </span>
                {sk.priority > 0 && (
                  <span className="sk-tag" style={{ backgroundColor: '#f59f00', color: '#161420' }}>
                    ⚡ 先制 +{sk.priority}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live Interactive Pixel-Art Skill Animation Preview Stage */}
          <SkillAnimPreviewStage skillId={skillId} casterSpecies={petContext?.species} />

          {/* Core 4-Metric Combat Grid */}
          <div className="skill-detail-metrics">
            <div className="skill-metric-card">
              <span className="skill-metric-label">原作威力</span>
              <strong className="skill-metric-val">
                {isSupport && sk.rawPower === 0 ? '变化技' : sk.rawPower > 0 ? sk.rawPower : '变动'}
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
                <small className="skill-metric-sub">{isSupport ? '状态 / 战术技' : '按目标/等级结算'}</small>
              )}
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">3D 伤害倍率</span>
              <strong className="skill-metric-val">
                {sk.powerMult > 0 ? `×${sk.powerMult.toFixed(2)}` : '辅助'}
              </strong>
              <small className="skill-metric-sub">
                {tacticsContext && sk.powerMult > 0
                  ? `预估实伤 ${tacticsContext.estDmg}`
                  : isStabForPet && sk.powerMult > 0
                    ? `本系实效 ×${(sk.powerMult * 1.12).toFixed(2)}`
                    : sk.powerMult > 0
                      ? '随精灵攻防成长'
                      : '不直接消耗伤害系数'}
              </small>
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">3D 冷却时间</span>
              <strong className="skill-metric-val">{sk.baseCd}s</strong>
              <small className="skill-metric-sub">节奏：{cdPace}</small>
            </div>

            <div className="skill-metric-card">
              <span className="skill-metric-label">命中 / PP</span>
              <strong className="skill-metric-val">
                {sk.accuracy > 0 ? `${sk.accuracy}%` : '必中'}
              </strong>
              <small className="skill-metric-sub">基础 PP {sk.pp}</small>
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
                  {AILMENT_LABELS[sk.ailment].icon} {AILMENT_LABELS[sk.ailment].text}
                  {sk.ailmentChance ? ` · ${sk.ailmentChance}%` : ''}
                </span>
              )}
              {sk.drainPct && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#2f9e44' }}>
                  💚 生命吸取 {Math.round(sk.drainPct * 100)}% 伤害回血
                </span>
              )}
              {sk.healPct && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#12b886' }}>
                  ✨ 治疗回复 {Math.round(sk.healPct * 100)}% 最大生命
                </span>
              )}
              {sk.critBonus && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#e03131' }}>
                  💥 容易击中要害 +{Math.round(sk.critBonus * 100)}%
                </span>
              )}
              {sk.hitCount && sk.hitCount >= 2 && (
                <span className="skill-fx-pill" style={{ backgroundColor: '#3b5bdb' }}>
                  ⚔️ 多段连击 ×{sk.hitCount}
                </span>
              )}
            </div>
          )}

          {/* Description & 3D Combat Guide */}
          <div className="skill-detail-box">
            <div className="skill-detail-box-head">招式说明</div>
            <p className="skill-detail-desc-txt">{sk.desc}</p>
            <div className="skill-detail-3d-tip">
              <strong>3D 实战形态：</strong>
              <span>{BEHAVIOR_EXPLAIN_3D[sk.behavior]}</span>
            </div>
          </div>

          {/* Official Learnable Species */}
          <div className="skill-detail-box">
            <div className="skill-detail-box-head">
              <span>可习得宝可梦（共 {learners.length} 种）</span>
              {ownedSpeciesSet && ownedSpeciesSet.size > 0 && (
                <small style={{ color: '#2b8a3e', fontWeight: 800 }}>
                  你已拥有 {ownedLearnerCount} 种
                </small>
              )}
            </div>
            {previewLearners.length === 0 ? (
              <p className="skill-detail-desc-txt">通用特殊招式 / 专属活动技能</p>
            ) : (
              <div className="skill-learner-grid">
                {previewLearners.map((sp) => {
                  const spMeta = SPECIES_CATALOG[sp];
                  if (!spMeta) return null;
                  const isOwned = Boolean(ownedSpeciesSet?.has(sp));
                  return (
                    <button
                      key={sp}
                      type="button"
                      className={`skill-learner-chip ${isOwned ? 'is-owned' : ''}`}
                      disabled={!onSelectSpecies}
                      title={`${spMeta.defaultName}${isOwned ? '（已拥有）' : ''}`}
                      onClick={() => {
                        if (!onSelectSpecies) return;
                        sound.play('confirm');
                        onSelectSpecies(sp);
                      }}
                    >
                      <PixelPetSprite species={sp} stage="baby" size={26} pose="idle0" useStatic />
                      <span>{spMeta.defaultName}</span>
                      {isOwned && <em>已有</em>}
                    </button>
                  );
                })}
                {moreLearners > 0 && (
                  <div className="skill-learner-more">+{moreLearners} 种</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Optional Contextual Action Footer (Party Detail Pin/Ban OR 3D Tactics Equip) */}
        {petContext && (
          <div className="skill-detail-footer">
            <span className="skill-detail-footer-hint">
              针对 <strong>{petContext.name}</strong> 配招操作：
            </span>
            <div className="skill-detail-footer-ops">
              <button
                type="button"
                className={`train-op-btn is-pin ${petContext.isPinned ? 'active' : ''}`}
                disabled={petContext.pinDisabled}
                onClick={petContext.onTogglePin}
              >
                {petContext.isPinned ? '✓ 取消锁定' : '锁定必带'}
              </button>
              <button
                type="button"
                className={`train-op-btn is-ban ${petContext.isBanned ? 'active' : ''}`}
                disabled={petContext.banDisabled}
                onClick={petContext.onToggleBan}
              >
                {petContext.isBanned ? '✓ 取消屏蔽' : '屏蔽此招'}
              </button>
            </div>
          </div>
        )}

        {tacticsContext && (
          <div className="skill-detail-footer">
            <span className="skill-detail-footer-hint">
              当前编辑：<strong>招式槽 {tacticsContext.slotIndex + 1}</strong>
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
                  ? `招式 ${tacticsContext.slotIndex + 1} 已装✓`
                  : `装入招式 ${tacticsContext.slotIndex + 1}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
